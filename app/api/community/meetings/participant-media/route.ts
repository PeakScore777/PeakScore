import { NextResponse } from "next/server";
import { LiveKitAPI, TrackSource } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { consumeUserRateLimit, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MEETING_STAFF_ROLES = ["fundador", "administrador", "moderador", "profesor"];

function fail(message: string, status: number, code?: string) {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}) },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

function liveKitHttpHost(value: string) {
  const url = new URL(value);
  if (url.protocol === "wss:") url.protocol = "https:";
  else if (url.protocol === "ws:") url.protocol = "http:";
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("LIVEKIT_URL must use ws:// or wss://");
  }
  return url.toString().replace(/\/$/, "");
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return fail("Debes iniciar sesión para moderar la reunión.", 401);

    const body = await readBodyWithinLimit(request, 2_048);
    if (body === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

    let payload: {
      session_id?: unknown;
      target_user_id?: unknown;
      media?: unknown;
      enabled?: unknown;
    };
    try {
      payload = JSON.parse(body) as typeof payload;
    } catch {
      return fail("El formato de la solicitud no es válido.", 400);
    }

    const sessionId = typeof payload.session_id === "string" ? payload.session_id : "";
    const targetUserId = typeof payload.target_user_id === "string" ? payload.target_user_id : "";
    const media = payload.media;
    const enabled = payload.enabled;
    if (!UUID_PATTERN.test(sessionId) || !UUID_PATTERN.test(targetUserId)
      || (media !== "microphone" && media !== "camera")
      || typeof enabled !== "boolean") {
      return fail("El participante o el dispositivo no son válidos.", 400);
    }
    if (targetUserId === user.id) {
      return fail("No puedes cambiar tus propios dispositivos desde el panel de moderación.", 403);
    }

    // Session metadata is service-role only; member/channel visibility still uses the caller JWT below.
    const { data: meeting, error: meetingError } = await supabaseAdmin
      .from("community_meeting_sessions")
      .select("id,channel_id,room_name,ended_at")
      .eq("id", sessionId)
      .maybeSingle();
    if (meetingError || !meeting || meeting.ended_at) {
      return fail("Esta reunión ya terminó o no está disponible.", 404, "MEETING_SESSION_UNAVAILABLE");
    }

    const { data: channel, error: channelError } = await supabase
      .from("community_channels")
      .select("id,space_id,channel_type,is_archived")
      .eq("id", meeting.channel_id)
      .eq("is_archived", false)
      .in("channel_type", ["voice", "stage"])
      .maybeSingle();
    if (channelError || !channel) {
      return fail("No tienes acceso a esta sala de reunión.", 404, "MEETING_CHANNEL_UNAVAILABLE");
    }
    const expectedRoomName = "peakscore-" + channel.space_id + "-" + channel.id;
    const { data: accessStatus, error: accessStatusError } = await supabase.rpc("get_my_community_access_status");
    if (accessStatusError || !accessStatus || typeof accessStatus !== "object" || Array.isArray(accessStatus)) {
      return fail("No se pudo verificar tu estado de acceso a la comunidad.", 503, "MEETING_ACCESS_STATUS_UNAVAILABLE");
    }
    const restriction = accessStatus as { blocked?: unknown; restriction_type?: unknown; expires_at?: unknown };
    const hasActiveTimeout = restriction.restriction_type === "timeout"
      && typeof restriction.expires_at === "string"
      && Date.parse(restriction.expires_at) > Date.now();
    if (restriction.blocked === true || restriction.restriction_type === "kick" || restriction.restriction_type === "ban" || hasActiveTimeout) {
      return fail("Tu estado de acceso no permite moderar los dispositivos de esta reunión.", 403, "MEETING_MODERATION_ACCESS_RESTRICTED");
    }
    if (channel.space_id !== "00000000-0000-4000-8000-000000000001") {
      const { data: spaceAccessStatus, error: spaceAccessStatusError } = await supabase.rpc(
        "get_my_community_space_access_status",
        { p_space_id: channel.space_id },
      );
      if (spaceAccessStatusError || !spaceAccessStatus || typeof spaceAccessStatus !== "object") {
        return fail("No se pudo verificar tu acceso al espacio PreICFES.", 503, "MEETING_SPACE_ACCESS_STATUS_UNAVAILABLE");
      }
      const spaceRestriction = spaceAccessStatus as { blocked?: unknown; timed_out?: unknown };
      if (spaceRestriction.blocked === true || spaceRestriction.timed_out === true) {
        return fail("Tu estado de acceso no permite moderar esta reunión PreICFES.", 403, "MEETING_SPACE_MODERATION_ACCESS_RESTRICTED");
      }
    }

    if (meeting.room_name !== expectedRoomName) {
      return fail("La sesión no corresponde a esta sala.", 409, "MEETING_ROOM_MISMATCH");
    }

    const [
      { data: globalRoleRows, error: globalRoleError },
      { data: spaceRoleRows, error: spaceRoleError },
      { data: isPlatformAdmin, error: platformAdminError },
    ] = await Promise.all([
      supabase.from("community_member_roles").select("role_key").eq("user_id", user.id),
      supabase.from("community_space_member_roles")
        .select("role_key")
        .eq("user_id", user.id)
        .eq("space_id", channel.space_id),
      supabase.rpc("is_current_platform_admin"),
    ]);
    if (globalRoleError || spaceRoleError || platformAdminError) {
      return fail("No se pudieron verificar tus permisos de moderación.", 503, "MEETING_ROLE_CHECK_FAILED");
    }
    const actorRoles = new Set(
      [...(globalRoleRows ?? []), ...(spaceRoleRows ?? [])]
        .map((row) => row.role_key)
        .filter((role): role is string => typeof role === "string"),
    );
    if (isPlatformAdmin === true) actorRoles.add("fundador");
    if (!MEETING_STAFF_ROLES.some((role) => actorRoles.has(role))) {
      return fail("Solo el Founder, administradores, moderadores y profesores pueden gestionar los dispositivos de la sala.", 403, "MEETING_MEDIA_MODERATION_FORBIDDEN");
    }

    const liveKitUrl = process.env.LIVEKIT_URL?.trim() ?? "";
    const apiKey = process.env.LIVEKIT_API_KEY?.trim() ?? "";
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() ?? "";
    if (!liveKitUrl || !apiKey || !apiSecret) {
      return fail("LiveKit no está configurado en este entorno.", 503, "LIVEKIT_ENV_MISSING");
    }

    const moderationRateLimit = await consumeUserRateLimit(supabase, "community-meeting-media");
    if (!moderationRateLimit.allowed) {
      return fail(
        moderationRateLimit.unavailable
          ? "No se pudo verificar el límite de seguridad de reuniones. Inténtalo de nuevo."
          : "Has realizado demasiados cambios de dispositivos en poco tiempo. Espera un minuto.",
        moderationRateLimit.unavailable ? 503 : 429,
        moderationRateLimit.unavailable ? "MEETING_MEDIA_RATE_LIMIT_UNAVAILABLE" : "MEETING_MEDIA_RATE_LIMITED",
      );
    }

    const liveKit = new LiveKitAPI({ host: liveKitHttpHost(liveKitUrl), apiKey, secret: apiSecret });
    let participant;
    try {
      participant = await liveKit.room.getParticipant(meeting.room_name, targetUserId);
    } catch {
      return fail("Ese miembro ya no está conectado a la reunión.", 404, "MEETING_PARTICIPANT_NOT_FOUND");
    }

    const source = media === "microphone" ? TrackSource.MICROPHONE : TrackSource.CAMERA;
    const track = (participant.tracks ?? []).find((candidate) => candidate.source === source);
    if (!track?.sid) {
      return fail(
        media === "microphone"
          ? "El miembro debe iniciar su micrófono desde su dispositivo antes de que se pueda gestionar aquí."
          : "El miembro debe iniciar su cámara desde su dispositivo antes de que se pueda gestionar aquí.",
        409,
        "MEETING_MEDIA_TRACK_NOT_PUBLISHED",
      );
    }

    try {
      await liveKit.room.mutePublishedTrack(meeting.room_name, targetUserId, track.sid, !enabled);
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message.toLowerCase() : "";
      if (enabled && /unmute|permission|not allowed|disabled|forbidden/.test(detail)) {
        return fail(
          "LiveKit no permite reactivar pistas remotamente en la configuración actual. Activa «Admins can remotely unmute tracks» en los ajustes del proyecto LiveKit para habilitar esta función.",
          409,
          "LIVEKIT_REMOTE_UNMUTE_DISABLED",
        );
      }
      console.error("[PeakScore Meetings] Remote media moderation failed.", {
        media,
        enabled,
        errorName: cause instanceof Error ? cause.name : "UnknownError",
      });
      return fail("No se pudo cambiar el estado del dispositivo del participante.", 503, "MEETING_MEDIA_UPDATE_FAILED");
    }

    return NextResponse.json({ success: true, media, enabled, target_user_id: targetUserId }, {
      status: 200,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (cause) {
    console.error("[PeakScore Meetings] Participant media route failed.", {
      errorName: cause instanceof Error ? cause.name : "UnknownError",
    });
    return fail("No se pudo completar la acción de moderación.", 503, "MEETING_MEDIA_UNEXPECTED_ERROR");
  }
}
