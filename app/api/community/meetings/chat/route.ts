import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { LiveKitAPI } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { consumeUserRateLimit, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { moderateKeruvMessageWithGemini } from "@/lib/community/keruv-gemini";
import { registerRafaelGeminiSignal } from "@/lib/community/rafael-gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number, code?: string, details?: Record<string, unknown>) {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}), ...(details ?? {}) },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

async function authorizeSession(sessionId: string) {
  const supabase = await createClient();
  // Auth verification and the opaque session lookup are independent. Start both
  // together; do not reveal session state unless the caller is authenticated.
  const [authResult, meetingResult] = await Promise.all([
    supabase.auth.getUser(),
    supabaseAdmin
      .from("community_meeting_sessions")
      .select("id,channel_id,room_name,ended_at")
      .eq("id", sessionId)
      .maybeSingle(),
  ]);
  const { data: { user }, error: authError } = authResult;
  if (authError || !user) return { error: fail("Debes iniciar sesión.", 401) } as const;

  const { data: meeting, error: meetingError } = meetingResult;
  if (meetingError || !meeting || meeting.ended_at) {
    return { error: fail("Esta conversación de reunión ya terminó.", 404) } as const;
  }

  // Use the member JWT and RLS for channel visibility, private-space access and kicks.
  const { data: channel, error: channelError } = await supabase
    .from("community_channels")
    .select("id,channel_type,space_id,is_archived")
    .eq("id", meeting.channel_id)
    .eq("is_archived", false)
    .in("channel_type", ["voice", "stage"])
    .maybeSingle();
  if (channelError || !channel) {
    return { error: fail("No tienes acceso a esta conversación de reunión.", 404) } as const;
  }

  return { supabase, user, meeting, channel } as const;
}

type MeetingModerationFeedback = {
  recorded: boolean;
  category: string | null;
  severity: "moderate" | "high";
  warning_count: number | null;
  warning_limit: 3;
  timeout_applied: boolean;
  duration_minutes: number | null;
  expires_at: string | null;
};

function safeModerationFeedback(value: unknown): MeetingModerationFeedback | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  const rawCount = result.warning_count;
  const rawDuration = result.duration_minutes;
  const rawExpiry = result.expires_at;
  const rawCategory = result.category;
  return {
    recorded: result.recorded === true,
    category: typeof rawCategory === "string" ? rawCategory.slice(0, 48) : null,
    severity: result.severity === "high" ? "high" : "moderate",
    warning_count: typeof rawCount === "number" && Number.isFinite(rawCount)
      ? Math.max(0, Math.min(100, Math.floor(rawCount)))
      : null,
    warning_limit: 3,
    timeout_applied: result.timeout_applied === true,
    duration_minutes: typeof rawDuration === "number" && Number.isFinite(rawDuration)
      ? Math.max(1, Math.min(10_080, Math.floor(rawDuration)))
      : null,
    expires_at: typeof rawExpiry === "string" ? rawExpiry : null,
  };
}

async function currentRestriction(supabase: Awaited<ReturnType<typeof createClient>>, spaceId: string | null) {
  const isGlobalCommunity = spaceId === "00000000-0000-4000-8000-000000000001" || spaceId === null;
  // These access guards are independent. Run them together, then preserve the
  // original precedence so parallel checks never weaken an active restriction.
  const [accessResult, urgentResult, raidResult] = await Promise.all([
    supabase.rpc("get_my_community_access_status"),
    isGlobalCommunity
      ? supabase.rpc("get_my_miguel_global_hold")
      : Promise.resolve({ data: null, error: null }),
    isGlobalCommunity
      ? supabase.rpc("get_my_miguel_raid_hold")
      : Promise.resolve({ data: null, error: null }),
  ]);
  const access = accessResult.data;
  if (access && typeof access === "object") {
    const state = access as { restriction_type?: unknown; expires_at?: unknown; reason?: unknown };
    if (state.restriction_type === "timeout" && typeof state.expires_at === "string"
      && Date.parse(state.expires_at) > Date.now()) {
      return {
        code: "COMMUNITY_TIMEOUT_ACTIVE",
        expires_at: state.expires_at,
        message: "Tu chat está pausado temporalmente. Podrás volver a escribir cuando termine el temporizador.",
      };
    }
    if (state.restriction_type === "ban" || state.restriction_type === "kick") {
      return { code: "COMMUNITY_ACCESS_RESTRICTED", expires_at: null, message: "Tu participación está restringida." };
    }
  }

  const urgent = urgentResult.data;
  if (urgent && typeof urgent === "object") {
    const state = urgent as { active?: unknown; expires_at?: unknown };
    if (state.active === true) {
      return {
        code: "MIGUEL_URGENT_GLOBAL_HOLD",
        expires_at: typeof state.expires_at === "string" ? state.expires_at : null,
        message: "Tu participación está pausada temporalmente por seguridad.",
      };
    }
  }

  const raid = raidResult.data;
  if (raid && typeof raid === "object") {
    const state = raid as { active?: unknown; expires_at?: unknown };
    if (state.active === true) {
      return {
        code: "COMMUNITY_RAID_NEW_MEMBER_HOLD",
        expires_at: typeof state.expires_at === "string" ? state.expires_at : null,
        message: "Tu participación está pausada temporalmente mientras se contiene una actividad de incorporación sospechosa.",
      };
    }
  }
  return null;
}

async function loadMeetingChat(sessionId: string, channelId: string) {
  const { data, error } = await supabaseAdmin
    .from("community_meeting_messages")
    .select("id,author_id,body,created_at")
    .eq("session_id", sessionId)
    .eq("channel_id", channelId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(60);
  if (error) throw error;

  const rows = (data ?? []).slice().reverse();
  const authorIds = Array.from(new Set(rows.map((row) => row.author_id)));
  const { data: profiles, error: profileError } = authorIds.length
    ? await supabaseAdmin.from("community_member_profiles")
        .select("user_id,display_name,avatar_path")
        .in("user_id", authorIds)
    : { data: [], error: null };
  if (profileError) throw profileError;

  const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  return rows.map((row) => {
    const profile = profileById.get(row.author_id);
    const avatar = profile?.avatar_path
      ? supabaseAdmin.storage.from("community-profile-avatars").getPublicUrl(profile.avatar_path).data.publicUrl
      : "/avatars/default-user.png";
    return {
      ...row,
      author_name: profile?.display_name || "Miembro",
      avatar_url: avatar,
    };
  });
}

export async function GET(request: Request) {
  try {
    const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";
    if (!UUID_PATTERN.test(sessionId)) return fail("La sesión de reunión no es válida.", 400);
    const authorized = await authorizeSession(sessionId);
    if ("error" in authorized) return authorized.error;
    const messages = await loadMeetingChat(sessionId, authorized.meeting.channel_id);
    const restriction = await currentRestriction(authorized.supabase, authorized.channel.space_id);
    return NextResponse.json({
      messages,
      restriction: restriction ? { code: restriction.code, expires_at: restriction.expires_at } : null,
    }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return fail("No se pudo cargar el chat de la reunión.", 503);
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
    const rawBody = await readBodyWithinLimit(request, 8_192);
    if (rawBody === null) return fail("La solicitud no es válida o supera el tamaño permitido.", 413);

    let payload: { session_id?: unknown; body?: unknown };
    try { payload = JSON.parse(rawBody); }
    catch { return fail("El formato de la solicitud no es válido.", 400); }

    const sessionId = typeof payload.session_id === "string" ? payload.session_id : "";
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (!UUID_PATTERN.test(sessionId) || !body || body.length > 2_000) {
      return fail("La sesión o el mensaje no son válidos.", 400);
    }

    const authorized = await authorizeSession(sessionId);
    if ("error" in authorized) return authorized.error;
    // The caller's display metadata is not part of authorization. Resolve it
    // alongside the independent permission and restriction checks, not after
    // moderation, so it never extends the send critical path.
    const [sendPermissionResult, restriction, profileResult] = await Promise.all([
      authorized.supabase.rpc(
        "can_send_community_meeting_message",
        { p_channel_id: authorized.meeting.channel_id },
      ),
      currentRestriction(authorized.supabase, authorized.channel.space_id),
      supabaseAdmin.from("community_member_profiles")
        .select("display_name,avatar_path")
        .eq("user_id", authorized.user.id)
        .maybeSingle(),
    ]);
    const { data: canSend, error: sendPermissionError } = sendPermissionResult;
    if (sendPermissionError || canSend !== true) {
      return fail("No tienes permiso para escribir en el chat de esta reunión.", 403, "MEETING_CHAT_SEND_FORBIDDEN");
    }
    if (restriction) {
      return fail(restriction.message, 423, restriction.code, { restriction: { expires_at: restriction.expires_at } });
    }

    if (/(^|[^[:alnum:]_])@everyone([^[:alnum:]_]|$)/i.test(body)) {
      const { data: canMentionEveryone, error: everyonePermissionError } = await supabaseAdmin.rpc(
        "can_use_community_meeting_everyone",
        { p_user_id: authorized.user.id },
      );
      if (everyonePermissionError) {
        console.error("[meeting-chat] @everyone permission check failed.", { code: everyonePermissionError.code ?? "unknown" });
        return fail("No se pudo comprobar el permiso para mencionar a toda la comunidad.", 503);
      }
      if (canMentionEveryone !== true) {
        return fail(
          "Solo el Founder o un administrador de la comunidad pueden utilizar @everyone.",
          403,
          "COMMUNITY_EVERYONE_MENTION_FORBIDDEN",
        );
      }
    }

    const messageId = randomUUID();
    const deterministic = await supabaseAdmin.rpc("moderate_community_meeting_message", {
      p_session_id: sessionId,
      p_message_id: messageId,
      p_user_id: authorized.user.id,
      p_body: body,
    });
    if (deterministic.error) {
      console.error("[meeting-chat] Deterministic moderation could not complete.", { code: deterministic.error.code ?? "unknown" });
      return fail("No se pudo completar la revisión de seguridad. Inténtalo de nuevo.", 503);
    }
    if ((deterministic.data as { blocked?: unknown } | null)?.blocked === true) {
      const moderation = safeModerationFeedback(deterministic.data);
      const updatedRestriction = await currentRestriction(authorized.supabase, authorized.channel.space_id);
      if (updatedRestriction || moderation?.timeout_applied) {
        const expiresAt = updatedRestriction?.expires_at ?? moderation?.expires_at ?? null;
        return fail(
          "Se aplicó un silencio temporal por reincidencia. El chat permanecerá pausado hasta que termine el temporizador.",
          423,
          updatedRestriction?.code ?? "COMMUNITY_TIMEOUT_ACTIVE",
          {
            restriction: { expires_at: expiresAt },
            moderation,
          },
        );
      }
      return fail(
        moderation?.severity === "high"
          ? "El mensaje fue detenido y remitido a revisión prioritaria."
          : "El mensaje fue retenido antes de publicarse.",
        422,
        "MEETING_MESSAGE_BLOCKED",
        { moderation },
      );
    }

    const aiReviewLimit = await consumeUserRateLimit(authorized.supabase, "community-message-ai-review");
    if (aiReviewLimit.unavailable) {
      return fail("La protección de revisión de mensajes no está disponible. Inténtalo de nuevo.", 503, "COMMUNITY_AI_RATE_LIMIT_UNAVAILABLE");
    }
    if (!aiReviewLimit.allowed) {
      return NextResponse.json(
        { error: "Has enviado demasiados mensajes en poco tiempo. Espera un minuto antes de volver a intentarlo." },
        { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } },
      );
    }

    const keruvReview = await moderateKeruvMessageWithGemini({
      userId: authorized.user.id,
      channelId: authorized.meeting.channel_id,
      meetingSessionId: sessionId,
      body,
    });
    if (keruvReview.status === "blocked") {
      const recorded = await supabaseAdmin.rpc("record_community_meeting_moderation_attempt", {
        p_session_id: sessionId,
        p_message_id: messageId,
        p_user_id: authorized.user.id,
        p_category: keruvReview.category,
        p_label: keruvReview.reason,
      });
      if (recorded.error) {
        console.error("[meeting-chat] KÉRUV block could not be persisted.", { code: recorded.error.code ?? "unknown" });
        return fail("No se pudo completar la revisión de seguridad. Inténtalo de nuevo.", 503);
      }
      const moderation = safeModerationFeedback(recorded.data);
      const updatedRestriction = await currentRestriction(authorized.supabase, authorized.channel.space_id);
      if (updatedRestriction || moderation?.timeout_applied) {
        const expiresAt = updatedRestriction?.expires_at ?? moderation?.expires_at ?? null;
        return fail(
          "Se aplicó un silencio temporal por reincidencia. El chat permanecerá pausado hasta que termine el temporizador.",
          423,
          updatedRestriction?.code ?? "COMMUNITY_TIMEOUT_ACTIVE",
          {
            restriction: { expires_at: expiresAt },
            moderation,
          },
        );
      }
      return fail(
        moderation?.severity === "high"
          ? "El mensaje fue detenido y remitido a revisión prioritaria."
          : "El mensaje fue retenido antes de publicarse.",
        422,
        "MEETING_MESSAGE_BLOCKED",
        { moderation },
      );
    }

    // Rate-limit consumption and INSERT run in one atomic database function,
    // cutting one network round-trip while keeping the shared 12/minute guard.
    const { data: createdRows, error: createError } = await supabaseAdmin.rpc(
      "create_community_meeting_message",
      {
        p_session_id: sessionId,
        p_channel_id: authorized.meeting.channel_id,
        p_message_id: messageId,
        p_user_id: authorized.user.id,
        p_body: body,
      },
    );
    if (createError) {
      console.error("[meeting-chat] Atomic message insert failed.", { code: createError.code ?? "unknown" });
      const updatedRestriction = await currentRestriction(authorized.supabase, authorized.channel.space_id);
      if (updatedRestriction) {
        return fail(updatedRestriction.message, 423, updatedRestriction.code, {
          restriction: { expires_at: updatedRestriction.expires_at },
        });
      }
      return fail("No se pudo enviar el mensaje. Inténtalo de nuevo.", 503);
    }
    const created = Array.isArray(createdRows) ? createdRows[0] : null;
    if (created?.rate_limit_allowed !== true) {
      return fail(
        "Has alcanzado el límite de 12 mensajes por minuto. Espera un momento antes de volver a escribir.",
        429,
        "COMMUNITY_RATE_LIMIT",
        { retry_after_seconds: 60 },
      );
    }
    if (!created?.message_id || !created.message_created_at) {
      return fail("No se pudo enviar el mensaje. Inténtalo de nuevo.", 503);
    }

    const row = {
      id: created.message_id,
      session_id: created.message_session_id,
      channel_id: created.message_channel_id,
      author_id: created.message_author_id,
      body: created.message_body,
      created_at: created.message_created_at,
    };
    const profile = profileResult;
    const avatarUrl = profile.data?.avatar_path
      ? supabaseAdmin.storage.from("community-profile-avatars").getPublicUrl(profile.data.avatar_path).data.publicUrl
      : "/avatars/default-user.png";

    after(() => registerRafaelGeminiSignal({
      messageId: row.id,
      userId: authorized.user.id,
      channelId: row.channel_id,
      meetingSessionId: sessionId,
      body: row.body,
    }));

    return NextResponse.json({
      message: {
        ...row,
        author_name: profile.data?.display_name || "Miembro",
        avatar_url: avatarUrl,
      },
    }, {
      status: 201,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return fail("No se pudo enviar el mensaje. Inténtalo de nuevo.", 503);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
    const rawBody = await readBodyWithinLimit(request, 2_048);
    if (rawBody === null) return fail("La solicitud no es válida.", 400);
    let payload: { session_id?: unknown };
    try { payload = JSON.parse(rawBody); }
    catch { return fail("El formato de la solicitud no es válido.", 400); }
    const sessionId = typeof payload.session_id === "string" ? payload.session_id : "";
    if (!UUID_PATTERN.test(sessionId)) return fail("La sesión no es válida.", 400);

    const authorized = await authorizeSession(sessionId);
    if ("error" in authorized) return authorized.error;
    const apiKey = process.env.LIVEKIT_API_KEY?.trim() ?? "";
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() ?? "";
    const liveKitUrl = process.env.LIVEKIT_URL?.trim() ?? "";
    if (!apiKey || !apiSecret || !liveKitUrl) return NextResponse.json({ closed: false });
    const host = new URL(liveKitUrl.replace(/^wss:/, "https:").replace(/^ws:/, "http:")).toString().replace(/\/$/, "");
    const liveKit = new LiveKitAPI({ host, apiKey, secret: apiSecret });
    const participants = await liveKit.room.listParticipants(authorized.meeting.room_name);
    if (participants.length === 0) {
      await supabaseAdmin.from("community_meeting_sessions")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", sessionId)
        .is("ended_at", null);
      return NextResponse.json({ closed: true });
    }
    return NextResponse.json({ closed: false });
  } catch {
    // A future token request also closes an old session after LiveKit reports zero participants.
    return NextResponse.json({ closed: false });
  }
}
