import { NextResponse } from "next/server";
import { LiveKitAPI, TrackSource } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEFAULT_SCREEN_SHARE_ROLES = ["fundador", "administrador", "moderador", "profesor"];
const DEFAULT_VOICE_SCREEN_SHARE_ROLES = ["fundador", "administrador", "moderador", "profesor", "docente", "estudiante", "miembro", "colaborador", "colaborador_preicfes"];
const RESERVATION_GRACE_MS = 15_000;

function fail(message: string, status: number, code?: string) {
  return NextResponse.json(
    { success: false, error: message, ...(code ? { code } : {}) },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

function parseRoleList(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const roles = value.filter((item): item is string =>
    typeof item === "string" && /^[a-z][a-z0-9_]{1,31}$/.test(item),
  );
  return roles.length ? Array.from(new Set(roles)) : fallback;
}

function httpLiveKitHost(value: string) {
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
    const [authResult, body] = await Promise.all([
      supabase.auth.getUser(),
      readBodyWithinLimit(request, 2_048),
    ]);
    const { data: { user }, error: authError } = authResult;
    if (authError || !user) return fail("Debes iniciar sesión para cambiar la pantalla compartida.", 401);
    if (body === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

    let payload: { session_id?: unknown; action?: unknown };
    try {
      payload = JSON.parse(body) as typeof payload;
    } catch {
      return fail("El formato de la solicitud no es válido.", 400);
    }

    const sessionId = typeof payload.session_id === "string" ? payload.session_id : "";
    const action = payload.action;
    if (!UUID_PATTERN.test(sessionId) || (action !== "claim" && action !== "release")) {
      return fail("La reunión o la acción no son válidas.", 400);
    }

    const { data: meeting, error: meetingError } = await supabaseAdmin
      .from("community_meeting_sessions")
      .select("id,channel_id,room_name,ended_at,screen_share_user_id,screen_share_claimed_at")
      .eq("id", sessionId)
      .maybeSingle();
    if (meetingError || !meeting || meeting.ended_at) {
      return fail("Esta reunión ya terminó o no está disponible.", 404, "MEETING_SESSION_UNAVAILABLE");
    }

    // RLS remains the authority for whether this user can access the channel.
    const { data: channel, error: channelError } = await supabase
      .from("community_channels")
      .select("id,space_id,is_archived,channel_type")
      .eq("id", meeting.channel_id)
      .eq("is_archived", false)
      .in("channel_type", ["voice", "stage"])
      .maybeSingle();
    if (channelError || !channel) {
      return fail("No tienes acceso a esta sala de reunión.", 404, "MEETING_CHANNEL_UNAVAILABLE");
    }

    if (action === "release") {
      const { error: releaseError } = await supabaseAdmin
        .from("community_meeting_sessions")
        .update({ screen_share_user_id: null, screen_share_claimed_at: null })
        .eq("id", sessionId)
        .eq("screen_share_user_id", user.id)
        .is("ended_at", null);
      if (releaseError) return fail("No se pudo liberar la reserva de pantalla.", 503, "SCREEN_SHARE_RELEASE_FAILED");
      return NextResponse.json({ success: true, released: true }, {
        status: 200,
        headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
      });
    }

    const [
      { data: globalRoleRows, error: globalRoleError },
      { data: spaceRoleRows, error: spaceRoleError },
      { data: isPlatformAdmin, error: platformAdminError },
      { data: settingsRow, error: settingsError },
    ] = await Promise.all([
      supabase.from("community_member_roles").select("role_key").eq("user_id", user.id),
      supabase.from("community_space_member_roles")
        .select("role_key")
        .eq("user_id", user.id)
        .eq("space_id", channel.space_id),
      supabase.rpc("is_current_platform_admin"),
      supabaseAdmin.from("community_voice_channel_settings")
        .select("screen_share_roles")
        .eq("channel_id", channel.id)
        .maybeSingle(),
    ]);
    if (globalRoleError || spaceRoleError || platformAdminError || settingsError) {
      return fail("No se pudieron comprobar tus permisos para compartir pantalla.", 503, "SCREEN_SHARE_PERMISSION_CHECK_FAILED");
    }

    const roleKeys = new Set(
      [...(globalRoleRows ?? []), ...(spaceRoleRows ?? [])]
        .map((row) => row.role_key)
        .filter((role): role is string => typeof role === "string"),
    );
    if (isPlatformAdmin === true) roleKeys.add("fundador");
    // Some legacy community members have baseline access without an explicit role row.
    if (roleKeys.size === 0) roleKeys.add("miembro");
    const allowedRoles = parseRoleList(
      settingsRow?.screen_share_roles,
      channel.channel_type === "voice" ? DEFAULT_VOICE_SCREEN_SHARE_ROLES : DEFAULT_SCREEN_SHARE_ROLES,
    );
    if (!allowedRoles.some((role) => roleKeys.has(role))) {
      return fail("Tu rol no tiene permiso para compartir pantalla en esta sala.", 403, "SCREEN_SHARE_FORBIDDEN");
    }

    const liveKitUrl = process.env.LIVEKIT_URL?.trim() ?? "";
    const apiKey = process.env.LIVEKIT_API_KEY?.trim() ?? "";
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() ?? "";
    if (!liveKitUrl || !apiKey || !apiSecret) {
      return fail("La función de compartir pantalla no está disponible temporalmente. Inténtalo más tarde.", 503, "MEETING_SERVICE_UNAVAILABLE");
    }

    let host = "";
    try {
      host = httpLiveKitHost(liveKitUrl);
    } catch {
      return fail("No se pudo conectar con el servicio de reuniones. Inténtalo más tarde.", 503, "MEETING_SERVICE_UNAVAILABLE");
    }

    const liveKit = new LiveKitAPI({ host, apiKey, secret: apiSecret });
    let liveParticipants;
    try {
      liveParticipants = await liveKit.room.listParticipants(meeting.room_name);
    } catch {
      return fail("No se pudo verificar quién está transmitiendo en esta sala. Inténtalo de nuevo.", 503, "SCREEN_SHARE_STATE_UNAVAILABLE");
    }

    const requester = liveParticipants.find((participant) => participant.identity === user.id);
    if (!requester) {
      return fail("Debes estar conectado a esta llamada para compartir pantalla.", 403, "SCREEN_SHARE_NOT_IN_MEETING");
    }

    const ownerId = meeting.screen_share_user_id as string | null;
    const claimedAt = meeting.screen_share_claimed_at ? Date.parse(meeting.screen_share_claimed_at) : Number.NaN;
    const reservationAge = Number.isFinite(claimedAt) ? Date.now() - claimedAt : Number.POSITIVE_INFINITY;

    if (ownerId) {
      const ownerParticipant = liveParticipants.find((participant) => participant.identity === ownerId);
      const ownerIsPublishing = Boolean(ownerParticipant?.tracks?.some((track) => track.source === TrackSource.SCREEN_SHARE));
      if (ownerId === user.id && ownerIsPublishing) {
        return NextResponse.json({ success: true, already_sharing: true }, {
          status: 200,
          headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
        });
      }
      if (ownerId !== user.id && (ownerIsPublishing || reservationAge < RESERVATION_GRACE_MS)) {
        const ownerName = ownerParticipant?.name || "Otra persona";
        return fail(ownerName + " ya está compartiendo pantalla. Espera a que termine para compartir la tuya.", 409, "SCREEN_SHARE_OCCUPIED");
      }
      if (ownerId === user.id && reservationAge < RESERVATION_GRACE_MS) {
        return fail("Tu pantalla todavía se está preparando. Inténtalo de nuevo en unos segundos.", 409, "SCREEN_SHARE_PENDING");
      }

      // Reclaim abandoned locks only after the server confirms no active LiveKit screen track.
      const { error: staleReleaseError } = await supabaseAdmin
        .from("community_meeting_sessions")
        .update({ screen_share_user_id: null, screen_share_claimed_at: null })
        .eq("id", sessionId)
        .eq("screen_share_user_id", ownerId)
        .is("ended_at", null);
      if (staleReleaseError) {
        return fail("No se pudo liberar una reserva anterior de pantalla.", 503, "SCREEN_SHARE_STALE_LOCK_FAILED");
      }
    }

    // Also protect rooms that still have a screen share from a client connected before this rule.
    const existingRemoteShare = liveParticipants.find((participant) =>
      participant.identity !== user.id
      && participant.tracks?.some((track) => track.source === TrackSource.SCREEN_SHARE),
    );
    if (existingRemoteShare) {
      return fail(
        (existingRemoteShare.name || "Otra persona") + " ya está compartiendo pantalla. Espera a que termine para compartir la tuya.",
        409,
        "SCREEN_SHARE_OCCUPIED",
      );
    }

    // Compare-and-set: only one simultaneous request can move a NULL owner to this user.
    const { data: claimed, error: claimError } = await supabaseAdmin
      .from("community_meeting_sessions")
      .update({
        screen_share_user_id: user.id,
        screen_share_claimed_at: new Date().toISOString(),
      })
      .eq("id", sessionId)
      .is("screen_share_user_id", null)
      .is("ended_at", null)
      .select("id")
      .maybeSingle();
    if (claimError) {
      return fail("No se pudo reservar la pantalla compartida. Inténtalo de nuevo.", 503, "SCREEN_SHARE_CLAIM_FAILED");
    }
    if (!claimed) {
      const { data: current } = await supabaseAdmin
        .from("community_meeting_sessions")
        .select("screen_share_user_id")
        .eq("id", sessionId)
        .maybeSingle();
      const currentOwner = typeof current?.screen_share_user_id === "string"
        ? liveParticipants.find((participant) => participant.identity === current.screen_share_user_id)?.name || "Otra persona"
        : "Otra persona";
      return fail(currentOwner + " ya está compartiendo pantalla. Espera a que termine para compartir la tuya.", 409, "SCREEN_SHARE_OCCUPIED");
    }

    return NextResponse.json({ success: true, reserved: true }, {
      status: 200,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (cause) {
    discardCommunityBackendDiagnostic("[PeakScore Meetings] Screen-share reservation failed.", {
      errorName: cause instanceof Error ? cause.name : "UnknownError",
    });
    return fail("No se pudo completar la operación de pantalla compartida.", 503, "SCREEN_SHARE_UNEXPECTED_ERROR");
  }
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend and moderation diagnostics are intentionally not written to terminal output.
  void _details;
}
