import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { consumeUserRateLimit, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";
import { registerRafaelGeminiSignal } from "@/lib/community/rafael-gemini";
import { moderateKeruvMessageWithGemini } from "@/lib/community/keruv-gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number, code?: string, details?: Record<string, unknown>) {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}), ...(details ?? {}) },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}


function keruvBlockCopy(key: string) {
  if (key === "protection_adult_content") return "KÉRUV bloqueó un enlace de contenido pornográfico o para adultos para proteger a la comunidad.";
  if (key === "protection_ai_content") return "KÉRUV revisó el mensaje antes de publicarlo y bloqueó contenido que incumple las normas de seguridad.";
  if (key === "protection_suspicious_link") return "KÉRUV detectó un enlace sospechoso y evitó que se publicara.";
  if (key === "protection_mass_mention") return "KÉRUV bloqueó una mención masiva no autorizada.";
  if (key === "protection_external_link") return "KÉRUV bloqueó el enlace: no se permite compartir enlaces externos en los canales de la comunidad."
  if (key === "protection_duplicate") return "KÉRUV detectó un mensaje duplicado y protegió el canal.";
  if (key === "protection_repeated_content") return "KÉRUV detectó contenido repetido dentro de un mismo mensaje y protegió el canal.";
  if (key === "protection_phone_number") return "KÉRUV bloqueó la publicación de un número de teléfono para proteger la privacidad de los miembros.";
  return "KÉRUV limitó temporalmente los envíos de esta cuenta por actividad acelerada. Espera un momento antes de volver a escribir.";
}

async function recordKeruvBlockedAttempt(
  userId: string,
  channelId: string,
  messageId: string,
  category: string,
  label: string,
) {
  const { error } = await supabaseAdmin.rpc("register_keruv_blocked_attempt", {
    p_user_id: userId,
    p_channel_id: channelId,
    p_message_id: messageId,
    p_category: category,
    p_label: label,
  });
  if (error) console.warn("[KÉRUV] Could not register shared Rafael warning.", { code: error.code ?? "unknown" });
}

function mapKeruvWarningCategory(category: string) {
  if (category === "adult_content" || category === "sexual_harassment") return "sexual_harassment";
  if (category === "vulgarity") return "vulgarity";
  if (category === "harassment") return "harassment";
  if (category === "hate_speech") return "hate_speech";
  if (category === "threat") return "threat";
  if (category === "dangerous_link") return "link_sharing";
  if (category === "private_information" || category === "doxxing") return "private_information";
  if (category === "illegal_activity" || category === "scam") return "illegal_activity";
  return "personal_attack";
}

async function publishKeruvNotice(channelId: string, key: string) {
  const since = new Date(Date.now() - 15_000).toISOString();
  const { data: recent } = await supabaseAdmin.from("community_bot_messages")
    .select("id").eq("channel_id", channelId).eq("bot_key", "keruv")
    .eq("command_key", key).gt("created_at", since).limit(1).maybeSingle();
  if (recent) return;
  const { error } = await supabaseAdmin.from("community_bot_messages").insert({
    channel_id: channelId, bot_key: "keruv", command_key: key, body: keruvBlockCopy(key),
  });
  if (error) console.error("[KÉRUV] Could not publish protection notice.", { code: error.code ?? null });
}

async function createCommunityMessage(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const rawBody = await readBodyWithinLimit(request, 8_192);
  if (rawBody === null) return fail("La solicitud no es válida o supera el tamaño permitido.", 413);

  let payload: { channel_id?: unknown; body?: unknown; reply_to_message_id?: unknown };
  try { payload = JSON.parse(rawBody); }
  catch { return fail("El formato de la solicitud no es válido.", 400); }

  const channelId = typeof payload.channel_id === "string" ? payload.channel_id : "";
  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const replyId = payload.reply_to_message_id == null ? null
    : typeof payload.reply_to_message_id === "string" ? payload.reply_to_message_id : "";
  if (!UUID_PATTERN.test(channelId) || !body || body.length > 2_000) return fail("El canal o el mensaje no son válidos.", 400);
  if (replyId !== null && !UUID_PATTERN.test(replyId)) return fail("La respuesta citada no es válida.", 400);

  // Resolve the destination before checking moderation: global restrictions
  // must not leak into a separate PreICFES space.
  const { data: targetChannel, error: targetChannelError } = await supabase
    .from("community_channels")
    .select("id,space_id")
    .eq("id", channelId)
    .maybeSingle();
  if (targetChannelError || !targetChannel) {
    return fail("No tienes acceso a ese canal o no se pudo verificar su espacio.", targetChannelError ? 503 : 403);
  }
  const scopedSpaceId = targetChannel.space_id
    && targetChannel.space_id !== "00000000-0000-4000-8000-000000000001"
    ? targetChannel.space_id
    : null;

  if (scopedSpaceId) {
    const { data: scopedStatus, error: scopedStatusError } = await supabase.rpc(
      "get_my_community_space_access_status",
      { p_space_id: scopedSpaceId },
    );
    if (scopedStatusError || !scopedStatus || typeof scopedStatus !== "object") {
      return fail("No se pudo verificar tu acceso a este espacio. Inténtalo de nuevo.", 503, "COMMUNITY_SPACE_STATUS_UNAVAILABLE");
    }
    const status = scopedStatus as {
      accessible?: unknown;
      blocked?: unknown;
      timed_out?: unknown;
      reason?: unknown;
      expires_at?: unknown;
    };
    if (status.accessible === false || status.blocked === true) {
      return fail("Tu acceso a este espacio está restringido.", 403, "COMMUNITY_SPACE_ACCESS_REVOKED");
    }
    if (status.timed_out === true && typeof status.expires_at === "string" && Date.parse(status.expires_at) > Date.now()) {
      return fail(
        "RAFAEL te silenció temporalmente en este espacio. Podrás volver a escribir cuando termine la cuenta regresiva.",
        423,
        "COMMUNITY_TIMEOUT_ACTIVE",
        {
          timeout: {
            space_id: scopedSpaceId,
            expires_at: status.expires_at,
            reason: typeof status.reason === "string" ? status.reason : "Silencio temporal aplicado en este espacio.",
          },
        },
      );
    }
  } else {
    const { data: accessStatus, error: accessStatusError } = await supabase.rpc("get_my_community_access_status");
    if (accessStatusError || !accessStatus || typeof accessStatus !== "object") {
      return fail("No se pudo verificar tu acceso a PeakScore Community. Inténtalo de nuevo.", 503, "COMMUNITY_STATUS_UNAVAILABLE");
    }
    const status = accessStatus as { blocked?: unknown; restriction_type?: unknown; expires_at?: unknown; reason?: unknown };
    if (status.blocked === true) {
      return fail("Tu acceso a PeakScore Community está restringido.", 403, "COMMUNITY_ACCESS_REVOKED");
    }
    if (status.restriction_type === "timeout" && typeof status.expires_at === "string" && Date.parse(status.expires_at) > Date.now()) {
      return fail(
        "RAFAEL te silenció temporalmente. Podrás volver a escribir cuando termine la cuenta regresiva.",
        423,
        "COMMUNITY_TIMEOUT_ACTIVE",
        {
          timeout: {
            expires_at: status.expires_at,
            reason: typeof status.reason === "string" ? status.reason : "Silencio temporal aplicado por RAFAEL.",
          },
        },
      );
    }
  }

  const aiReviewLimit = await consumeUserRateLimit(supabase, "community-message-ai-review");
  if (aiReviewLimit.unavailable) {
    return fail("La protección de revisión de mensajes no está disponible. Inténtalo de nuevo.", 503, "COMMUNITY_AI_RATE_LIMIT_UNAVAILABLE");
  }
  if (!aiReviewLimit.allowed) {
    return NextResponse.json(
      { error: "Has enviado demasiados mensajes en poco tiempo. Espera un minuto antes de volver a intentarlo." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } },
    );
  }

  const attemptId = randomUUID();
  const keruvReview = await moderateKeruvMessageWithGemini({
    userId: user.id,
    channelId,
    body,
  });
  if (keruvReview.status === "blocked") {
    const noticeKey = keruvReview.category === "adult_content"
      ? "protection_adult_content"
      : "protection_ai_content";
    await recordKeruvBlockedAttempt(user.id, channelId, attemptId,
      mapKeruvWarningCategory(keruvReview.category),
      keruvReview.reason ?? "Incumplimiento contextual detectado por KÉRUV");
    await publishKeruvNotice(channelId, noticeKey);
    return fail(
      keruvReview.category === "adult_content"
        ? "KÉRUV bloqueó este enlace porque dirige a contenido pornográfico o para adultos."
        : "KÉRUV bloqueó este mensaje antes de publicarlo porque detectó contenido que incumple las normas de seguridad.",
      422,
      "KERUV_AI_CONTENT",
    );
  }

  const insertPayload: { id: string; channel_id: string; author_id: string; body: string; reply_to_message_id?: string } = {
    id: attemptId,
    channel_id: channelId, author_id: user.id, body,
  };
  if (replyId) insertPayload.reply_to_message_id = replyId;

  const { data: row, error } = await supabase.from("community_messages")
    .insert(insertPayload)
    .select("id,channel_id,author_id,body,created_at,edited_at").single();

  if (error || !row) {
    const { data: urgentHoldAfterModeration } = await supabase.rpc("get_my_miguel_global_hold");
    const urgentStatus = urgentHoldAfterModeration && typeof urgentHoldAfterModeration === "object"
      ? urgentHoldAfterModeration as { active?: unknown; expires_at?: unknown; reason?: unknown }
      : null;
    if (urgentStatus?.active === true && typeof urgentStatus.expires_at === "string") {
      return fail(
        "MIGUEL aplicó una contención urgente tras la revisión de seguridad de RAFAEL. Tu participación en PeakScore Community volverá a habilitarse al terminar el temporizador.",
        423,
        "MIGUEL_URGENT_GLOBAL_HOLD",
        { urgent_hold: { expires_at: urgentStatus.expires_at, reason: typeof urgentStatus.reason === "string" ? urgentStatus.reason : null } },
      );
    }
    const message = error?.message ?? "";
    if (message.includes("MIGUEL_URGENT_GLOBAL_HOLD")) {
      const { data: urgentHold } = await supabase.rpc("get_my_miguel_global_hold");
      const hold = urgentHold && typeof urgentHold === "object"
        ? urgentHold as { expires_at?: unknown; reason?: unknown }
        : null;
      return fail(
        "MIGUEL aplicó una contención urgente por una señal grave de seguridad. Tu participación en PeakScore Community volverá a habilitarse al terminar el temporizador.",
        423,
        "MIGUEL_URGENT_GLOBAL_HOLD",
        {
          urgent_hold: {
            expires_at: typeof hold?.expires_at === "string" ? hold.expires_at : null,
            reason: typeof hold?.reason === "string" ? hold.reason : null,
          },
        },
      );
    }
    const slowmodeMatch = message.match(/COMMUNITY_CHANNEL_SLOWMODE:(\d{1,5})/);
    if (slowmodeMatch) {
      const retryAfterSeconds = Math.max(1, Math.min(21600, Number(slowmodeMatch[1]) || 1));
      return fail(
        "Este canal tiene modo lento. Podrás enviar otro mensaje en " + retryAfterSeconds + " segundos.",
        429,
        "COMMUNITY_CHANNEL_SLOWMODE",
        { retry_after_seconds: retryAfterSeconds },
      );
    }
    if (message.includes("MIGUEL_RAID_NEW_MEMBER_HOLD")) {
      const { data: raidHold } = await supabase.rpc("get_my_miguel_raid_hold");
      const hold = raidHold && typeof raidHold === "object"
        ? raidHold as { expires_at?: unknown }
        : null;
      return fail(
        "MIGUEL activó una protección temporal por actividad sospechosa de incorporación. Las cuentas recién creadas podrán participar cuando termine la contención.",
        423,
        "COMMUNITY_RAID_NEW_MEMBER_HOLD",
        {
          raid_hold: {
            expires_at: typeof hold?.expires_at === "string" ? hold.expires_at : null,
          },
        },
      );
    }
    if (message.includes("COMMUNITY_TIMEOUT_ACTIVE")) {
      const { data: currentAccess } = await supabase.rpc("get_my_community_access_status");
      const timeout = currentAccess && typeof currentAccess === "object"
        ? currentAccess as { expires_at?: unknown; reason?: unknown }
        : null;
      return fail(
        "RAFAEL mantiene activo tu silencio temporal. El chat volverá a habilitarse al terminar el temporizador.",
        423,
        "COMMUNITY_TIMEOUT_ACTIVE",
        {
          timeout: {
            expires_at: typeof timeout?.expires_at === "string" ? timeout.expires_at : null,
            reason: typeof timeout?.reason === "string" ? timeout.reason : "Silencio temporal aplicado por RAFAEL.",
          },
        },
      );
    }
    const suppressedByKeruv = !row && error?.code === "PGRST116";
    let triggerNoticeKey: string | null = null;
    if (suppressedByKeruv) {
      const { data: notice } = await supabaseAdmin.from("community_bot_messages")
        .select("command_key")
        .eq("channel_id", channelId)
        .eq("bot_key", "keruv")
        .contains("metadata", { source_message_id: insertPayload.id })
        .limit(1)
        .maybeSingle();
      triggerNoticeKey = typeof notice?.command_key === "string" ? notice.command_key : null;
    }
    const key = triggerNoticeKey
      ?? (suppressedByKeruv ? "protection_ai_content"
      : message.includes("KERUV_ADULT_CONTENT") ? "protection_adult_content"
      : message.includes("KERUV_SUSPICIOUS_LINK") ? "protection_suspicious_link"
      : message.includes("KERUV_MASS_MENTION") ? "protection_mass_mention"
      : message.includes("KERUV_EXTERNAL_LINK") ? "protection_external_link"
      : message.includes("KERUV_DUPLICATE_MESSAGE") ? "protection_duplicate"
      : message.includes("KERUV_REPEATED_CONTENT") ? "protection_repeated_content"
      : message.includes("KERUV_PHONE_NUMBER") ? "protection_phone_number"
      : message.includes("Community rate limit reached.") ? "protection_rate_limit"
      : null);
    if (key) {
      if (!suppressedByKeruv) {
        const warningCategory = key === "protection_adult_content" ? "sexual_harassment"
          : key === "protection_vulgarity" ? "vulgarity"
          : key === "protection_phone_number" ? "private_information"
          : key === "protection_external_link" || key === "protection_suspicious_link" ? "link_sharing"
          : "personal_attack";
        await recordKeruvBlockedAttempt(user.id, channelId, attemptId, warningCategory, keruvBlockCopy(key));
        await publishKeruvNotice(channelId, key);
      }
      return fail(
        key === "protection_vulgarity" ? "KÉRUV bloqueó esta grosería, insulto o juego de palabras ofensivo."
          : key === "protection_adult_content" ? "KÉRUV bloqueó el contenido pornográfico o la solicitud íntima."
          : key === "protection_ai_content" ? "KÉRUV bloqueó este mensaje tras revisar su contexto."
          : key === "protection_suspicious_link" || key === "protection_external_link" ? "KÉRUV bloqueó el enlace: no se permite compartir enlaces externos en la comunidad."
          : key === "protection_phone_number" ? "KÉRUV bloqueó este número o dato de contacto privado."
          : key === "protection_mass_mention" ? "KÉRUV bloqueó una mención masiva no autorizada."
          : key === "protection_duplicate" ? "KÉRUV detectó un mensaje repetido. Espera unos segundos."
          : key === "protection_repeated_content" ? "KÉRUV detectó contenido repetido dentro del mensaje."
          : "KÉRUV limitó temporalmente tus envíos por actividad acelerada.",
        key === "protection_ai_content" || key === "protection_vulgarity" || key === "protection_adult_content" || key === "protection_suspicious_link" || key === "protection_external_link" || key === "protection_phone_number" ? 422 : 400,
        key,
      );
    }
    const phone = /tel[eé]fono|phone verification|verify your phone/i.test(message);
    return fail(
      phone ? "Debes verificar tu identidad por teléfono antes de poder enviar mensajes en este servidor."
        : error?.code === "42501" || /row-level security/i.test(message)
          ? "No tienes permiso para publicar en este canal. Comprueba los requisitos de acceso del servidor."
          : error?.code === "22023" ? "El mensaje supera los límites permitidos."
          : "No se pudo enviar el mensaje. Inténtalo de nuevo.",
      error?.code === "42501" ? 403 : error?.code === "22023" ? 400 : 503,
    );
  }
  // Deterministic Rafael rules run during INSERT. Gemini is scheduled after
  // the response so chat latency never depends on the external model.
  after(() => registerRafaelGeminiSignal({
    messageId: row.id,
    userId: user.id,
    channelId: row.channel_id,
    body: row.body,
  }));

  return NextResponse.json({ message: row }, { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

async function deleteCommunityMessage(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const messageId = new URL(request.url).searchParams.get("message_id") ?? "";
  if (!UUID_PATTERN.test(messageId)) return fail("El mensaje no es válido.", 400);

  let { data: message, error: readError } = await supabase
    .from("community_messages")
    .select("id,author_id,attachment_path")
    .eq("id", messageId)
    .maybeSingle();

  if (readError && ["42703", "PGRST204", "PGRST200"].includes(readError.code ?? "")) {
    const legacy = await supabase.from("community_messages")
      .select("id,author_id")
      .eq("id", messageId)
      .maybeSingle();
    message = legacy.data ? { ...legacy.data, attachment_path: null } : null;
    readError = legacy.error;
  }

  if (readError) return fail("No se pudo comprobar el mensaje.", 503);
  if (!message) return fail("El mensaje ya no existe o no está disponible.", 404);
  if (message.author_id !== user.id) return fail("Solo puedes eliminar tus propios mensajes.", 403);

  const { error: deleteError } = await supabase
    .from("community_messages")
    .delete()
    .eq("id", messageId);

  if (deleteError) {
    return fail(
      deleteError.code === "42501"
        ? "No tienes permiso para eliminar este mensaje."
        : "No se pudo eliminar el mensaje.",
      deleteError.code === "42501" ? 403 : 503,
    );
  }

  // The bucket is private and uses user-id-prefixed paths. Remove the object
  // only after the RLS-checked row deletion succeeds.
  let attachmentCleanup = "not_needed";
  const attachmentPath = message.attachment_path;
  if (attachmentPath && attachmentPath.startsWith(user.id + "/")) {
    const { error: cleanupError } = await supabaseAdmin.storage
      .from("community-attachments")
      .remove([attachmentPath]);
    if (cleanupError) {
      attachmentCleanup = "pending";
      console.error("[community-message-delete] Private attachment cleanup failed.", {
        code: cleanupError.name,
      });
    } else {
      attachmentCleanup = "removed";
    }
  }

  return NextResponse.json(
    { deleted: true, attachmentCleanup },
    { status: 200, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}


export async function POST(request: Request) {
  try {
    return await createCommunityMessage(request);
  } catch {
    // Supabase, moderation-provider and infrastructure exceptions remain server-side.
    return fail("No se pudo enviar el mensaje. Inténtalo de nuevo.", 503);
  }
}

export async function DELETE(request: Request) {
  try {
    return await deleteCommunityMessage(request);
  } catch {
    return fail("No se pudo eliminar el mensaje. Inténtalo de nuevo.", 503);
  }
}
