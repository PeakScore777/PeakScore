import { NextResponse } from "next/server";
import { AccessToken, LiveKitAPI, TrackSource, type VideoGrant } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { consumeUserRateLimit, isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GLOBAL_COMMUNITY_SPACE_ID = "00000000-0000-4000-8000-000000000001";
const DEFAULT_SCREEN_SHARE_ROLES = ["fundador", "administrador", "moderador", "profesor"];
const DEFAULT_STAGE_SPEAKER_ROLES = ["fundador", "administrador", "moderador", "profesor", "docente"];
const PREMIUM_MEETING_EFFECT_ROLES = ["fundador", "administrador", "moderador", "profesor"];
const GLOBAL_SOFT_PARTICIPANT_CAP = 90;

type VoiceSettings = {
  max_participants: number;
  screen_share_roles: string[];
  stage_speaker_roles: string[];
};

function fail(message: string, status: number, code?: string) {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}) },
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

async function createMeetingToken(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const [authResult, body] = await Promise.all([
    supabase.auth.getUser(),
    readBodyWithinLimit(request, 2_048),
  ]);
  const { data: { user }, error: authError } = authResult;
  if (authError || !user) return fail("Debes iniciar sesión para entrar a la reunión.", 401);
  if (body === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

  let payload: { channel_id?: unknown };
  try {
    payload = JSON.parse(body) as { channel_id?: unknown };
  } catch {
    return fail("El formato de la solicitud no es válido.", 400);
  }

  const channelId = typeof payload.channel_id === "string" ? payload.channel_id : "";
  if (!UUID_PATTERN.test(channelId)) return fail("El canal no es válido.", 400);

  // RLS is the authority for active membership, space access, private-channel
  // visibility and kicked members. Never replace this with a service-role read.
  const { data: channel, error: channelError } = await supabase
    .from("community_channels")
    .select("id,slug,name,channel_type,space_id,is_private,is_archived")
    .eq("id", channelId)
    .eq("is_archived", false)
    .in("channel_type", ["voice", "stage"])
    .maybeSingle();

  if (channelError || !channel) {
    return fail("No tienes acceso a este canal de reunión o ya no está disponible.", 404);
  }
  // Legacy global channels may still have a null space_id; treat them as global,
  // never as a PreICFES space that would require a non-null space authorization.
  const isGlobalChannel = channel.space_id === null || channel.space_id === GLOBAL_COMMUNITY_SPACE_ID;

  if (process.env.PEAKSCORE_MEETINGS_ENABLED !== "true") {
    return fail(
      "PeakScore Meetings está desactivado. Activa PEAKSCORE_MEETINGS_ENABLED=true después de configurar LiveKit.",
      503,
      "MEETINGS_DISABLED",
    );
  }
  if (process.env.PEAKSCORE_LIVEKIT_FREE_TIER_CONFIRMED !== "true") {
    return fail(
      "Meetings sigue bloqueado hasta confirmar que el proyecto LiveKit utiliza el plan gratuito. No se iniciará ningún servicio de pago automáticamente.",
      503,
      "LIVEKIT_FREE_TIER_NOT_CONFIRMED",
    );
  }

  const liveKitUrl = process.env.LIVEKIT_URL?.trim() ?? "";
  const apiKey = process.env.LIVEKIT_API_KEY?.trim() ?? "";
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() ?? "";
  const missingLiveKitEnv = [
    !liveKitUrl ? "LIVEKIT_URL" : null,
    !apiKey ? "LIVEKIT_API_KEY" : null,
    !apiSecret ? "LIVEKIT_API_SECRET" : null,
  ].filter((key): key is string => Boolean(key));
  if (missingLiveKitEnv.length) {
    return fail(
      "Faltan variables de entorno de LiveKit: " + missingLiveKitEnv.join(", ") + ". Añádelas a .env.local y reinicia Next.js.",
      503,
      "LIVEKIT_ENV_MISSING",
    );
  }

  let host = "";
  try {
    host = httpLiveKitHost(liveKitUrl);
  } catch {
    return fail("LIVEKIT_URL no es válida. Usa la URL ws:// o wss:// entregada por tu proyecto LiveKit.", 503, "LIVEKIT_URL_INVALID");
  }

  const liveKitHostname = new URL(host).hostname;
  const tokenRevocationSupported =
    liveKitHostname === "livekit.cloud"
    || liveKitHostname.endsWith(".livekit.cloud")
    || process.env.LIVEKIT_TOKEN_REVOCATION_CONFIRMED === "true";
  if (!tokenRevocationSupported) {
    return fail(
      "Meetings permanece bloqueado hasta confirmar que LiveKit puede revocar tokens al expulsar participantes. En dominios personalizados o servidores propios, verifica token_revocation y su retención.",
      503,
      "LIVEKIT_TOKEN_REVOCATION_UNCONFIRMED",
    );
  }

  const { data: accessStatus, error: accessStatusError } = await supabase.rpc("get_my_community_access_status");
  if (accessStatusError || !accessStatus || typeof accessStatus !== "object" || Array.isArray(accessStatus)) {
    return fail("No se pudo verificar tu estado de acceso a la comunidad. Inténtalo de nuevo.", 503, "MEETING_ACCESS_STATUS_UNAVAILABLE");
  }
  const restriction = accessStatus as { blocked?: unknown; restriction_type?: unknown; expires_at?: unknown };
  let hasActiveTimeout = restriction.restriction_type === "timeout"
    && typeof restriction.expires_at === "string"
    && Date.parse(restriction.expires_at) > Date.now();
  if (restriction.blocked === true || restriction.restriction_type === "kick" || restriction.restriction_type === "ban") {
    return fail("Tu acceso a las reuniones de la comunidad está restringido.", 403, "MEETING_ACCESS_RESTRICTED");
  }
  if (!isGlobalChannel) {
    const { data: spaceAccessStatus, error: spaceAccessStatusError } = await supabase.rpc(
      "get_my_community_space_access_status",
      { p_space_id: channel.space_id },
    );
    if (spaceAccessStatusError || !spaceAccessStatus || typeof spaceAccessStatus !== "object") {
      return fail("No se pudo verificar tu acceso al espacio PreICFES.", 503, "MEETING_SPACE_ACCESS_STATUS_UNAVAILABLE");
    }
    const spaceRestriction = spaceAccessStatus as { accessible?: unknown; blocked?: unknown; timed_out?: unknown };
    if (spaceRestriction.blocked === true || spaceRestriction.accessible === false) {
      return fail("Tu acceso a este espacio PreICFES está restringido.", 403, "MEETING_SPACE_ACCESS_REVOKED");
    }
    hasActiveTimeout = hasActiveTimeout || spaceRestriction.timed_out === true;
  }

  const tokenRateLimit = await consumeUserRateLimit(supabase, "community-meeting-token");
  if (!tokenRateLimit.allowed) {
    return fail(
      tokenRateLimit.unavailable
        ? "No se pudo verificar el límite de seguridad de reuniones. Inténtalo de nuevo."
        : "Has solicitado demasiadas conexiones en poco tiempo. Espera un minuto antes de volver a intentarlo.",
      tokenRateLimit.unavailable ? 503 : 429,
      tokenRateLimit.unavailable ? "MEETING_TOKEN_RATE_LIMIT_UNAVAILABLE" : "MEETING_TOKEN_RATE_LIMITED",
    );
  }

  const roomName = "peakscore-" + channel.space_id + "-" + channel.id;
  let displayName = (user.user_metadata?.full_name || "Miembro")
    .toString()
    .trim()
    .slice(0, 48) || "Miembro";

  let failureStage: "livekit" | "session" | "token" = "livekit";
  try {
    const liveKit = new LiveKitAPI({ host, apiKey, secret: apiSecret });

    const [
      { data: roleRows },
      { data: spaceRoleRows },
      { data: profile },
      { data: isPlatformAdmin },
      { data: settingsRow },
      rooms,
      { data: activeSession },
    ] = await Promise.all([
      supabase.from("community_member_roles").select("role_key").eq("user_id", user.id),
      // Space-specific staff assignments count only inside the channel's own space.
      supabase.from("community_space_member_roles")
        .select("role_key")
        .eq("user_id", user.id)
        .eq("space_id", channel.space_id),
      supabase.from("community_member_profiles").select("display_name,avatar_path").eq("user_id", user.id).maybeSingle(),
      supabase.rpc("is_current_platform_admin"),
      supabaseAdmin.from("community_voice_channel_settings")
        .select("max_participants,screen_share_roles,stage_speaker_roles")
        .eq("channel_id", channel.id)
        .maybeSingle(),
      liveKit.room.listRooms(),
      supabaseAdmin.from("community_meeting_sessions")
        .select("id,started_at")
        .eq("room_name", roomName)
        .is("ended_at", null)
        .maybeSingle(),
    ]);

    displayName = (profile?.display_name || user.user_metadata?.full_name || "Miembro")
      .toString()
      .trim()
      .slice(0, 48) || "Miembro";

    const roleKeys = new Set(
      [...(roleRows ?? []), ...(spaceRoleRows ?? [])]
        .map((row) => row.role_key)
        .filter((role): role is string => typeof role === "string"),
    );
    if (isPlatformAdmin === true) roleKeys.add("fundador");

    const configuredMaxParticipants = settingsRow?.max_participants;
    const settings: VoiceSettings = {
      max_participants: typeof configuredMaxParticipants === "number" && Number.isInteger(configuredMaxParticipants)
        ? Math.max(2, Math.min(25, configuredMaxParticipants))
        : 25,
      screen_share_roles: parseRoleList(settingsRow?.screen_share_roles, DEFAULT_SCREEN_SHARE_ROLES),
      stage_speaker_roles: parseRoleList(settingsRow?.stage_speaker_roles, DEFAULT_STAGE_SPEAKER_ROLES),
    };

    const isStage = channel.channel_type === "stage";
    // Enforce community timeout in the provider-signed grant, not only in the chat UI.
    // Timed-out members can listen but cannot publish media, share a screen or send soundboard data.
    const canSpeak = !hasActiveTimeout && (!isStage || settings.stage_speaker_roles.some((role) => roleKeys.has(role)));
    const canShareScreen = !hasActiveTimeout && settings.screen_share_roles.some((role) => roleKeys.has(role));
    const canUseCamera = canSpeak;
    const canUsePremiumMeetingEffects = !hasActiveTimeout && PREMIUM_MEETING_EFFECT_ROLES.some((role) => roleKeys.has(role));
    const canUseSoundboard = canUsePremiumMeetingEffects;
    const canUseBackgroundEffects = canUsePremiumMeetingEffects;
    const canModerateParticipants = !hasActiveTimeout && ["fundador", "administrador", "moderador", "profesor"].some((role) => roleKeys.has(role));

    const allowedSources: NonNullable<VideoGrant["canPublishSources"]> = [];
    if (canSpeak) allowedSources.push(TrackSource.MICROPHONE);
    if (canUseCamera) allowedSources.push(TrackSource.CAMERA);
    if (canShareScreen) allowedSources.push(TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO);

    const currentRoom = rooms.find((candidate) => candidate.name === roomName) ?? null;
    const activeParticipants = rooms.reduce((total, candidate) => total + Number(candidate.numParticipants ?? 0), 0);
    if (activeParticipants >= GLOBAL_SOFT_PARTICIPANT_CAP) {
      return fail("Las reuniones alcanzaron el límite de conexiones disponibles. Inténtalo más tarde.", 429);
    }

    let activeRoom = currentRoom;
    if (!activeRoom) {
      try {
        activeRoom = await liveKit.room.createRoom({
          name: roomName,
          // Keep the room alive longer than the 10-minute join-token TTL so
          // a moderation action can still revoke an already-issued room token.
          emptyTimeout: 12 * 60,
          maxParticipants: settings.max_participants,
        });
      } catch {
        const refreshedRooms = await liveKit.room.listRooms();
        activeRoom = refreshedRooms.find((candidate) => candidate.name === roomName) ?? null;
        if (!activeRoom) throw new Error("LiveKit room provisioning failed");
      }
    }

    if (Number(activeRoom.numParticipants ?? 0) >= settings.max_participants) {
      return fail("Esta sala alcanzó su capacidad máxima de " + settings.max_participants + " participantes.", 409);
    }

    failureStage = "session";
    const roomHasParticipants = Number(activeRoom.numParticipants ?? 0) > 0;
    const sessionStartedAt = activeSession?.started_at ? Date.parse(activeSession.started_at) : 0;
    const sessionIsBeingCreatedByAnotherJoin = sessionStartedAt > 0
      && Date.now() - sessionStartedAt < 20_000;
    let meetingSession: { id: string } | null = null;

    if (activeSession?.id && (roomHasParticipants || sessionIsBeingCreatedByAnotherJoin)) {
      meetingSession = { id: activeSession.id };
    } else if (activeSession?.id) {
      await supabaseAdmin.from("community_meeting_sessions")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", activeSession.id)
        .is("ended_at", null);
    }

    if (!meetingSession) {
      const { data: createdSession, error: sessionInsertError } = await supabaseAdmin
        .from("community_meeting_sessions")
        .insert({
          channel_id: channel.id,
          room_name: roomName,
          created_by: user.id,
        })
        .select("id")
        .single();
      if (createdSession?.id) {
        meetingSession = { id: createdSession.id };
      } else {
        const { data: concurrentSession } = await supabaseAdmin
          .from("community_meeting_sessions")
          .select("id")
          .eq("room_name", roomName)
          .is("ended_at", null)
          .maybeSingle();
        if (concurrentSession?.id) meetingSession = { id: concurrentSession.id };
        else if (sessionInsertError) throw new Error("Meeting session could not be created");
      }
    }
    if (!meetingSession) throw new Error("Meeting session is unavailable");

    // Re-check the caller JWT against RLS immediately before signing. A kick/ban
    // committed while the room was being provisioned must not receive a fresh token.
    const { data: finalChannelAccess, error: finalChannelAccessError } = await supabase
      .from("community_channels")
      .select("id")
      .eq("id", channel.id)
      .eq("is_archived", false)
      .maybeSingle();
    if (finalChannelAccessError || !finalChannelAccess) {
      return fail("Tu acceso a esta reunión cambió. Vuelve a cargar la comunidad.", 403, "MEETING_ACCESS_REVOKED");
    }

    // Re-check restrictions after room/session provisioning. A timeout or kick
    // committed while the external LiveKit calls were in flight must not receive
    // a fresh publisher-capable token.
    const { data: finalAccessStatus, error: finalAccessStatusError } = await supabase.rpc("get_my_community_access_status");
    if (
      finalAccessStatusError
      || !finalAccessStatus
      || typeof finalAccessStatus !== "object"
      || Array.isArray(finalAccessStatus)
    ) {
      return fail("No se pudo confirmar tu estado final de acceso. Inténtalo de nuevo.", 503, "MEETING_FINAL_ACCESS_CHECK_UNAVAILABLE");
    }
    const finalRestriction = finalAccessStatus as {
      blocked?: unknown;
      restriction_type?: unknown;
      expires_at?: unknown;
    };
    if (
      finalRestriction.blocked === true
      || finalRestriction.restriction_type === "kick"
      || finalRestriction.restriction_type === "ban"
    ) {
      return fail("Tu acceso a las reuniones de la comunidad fue revocado.", 403, "MEETING_ACCESS_REVOKED");
    }

    const finalGlobalTimeout = finalRestriction.restriction_type === "timeout"
      && typeof finalRestriction.expires_at === "string"
      && Date.parse(finalRestriction.expires_at) > Date.now();
    let finalSpaceTimeout = false;
    if (!isGlobalChannel) {
      const { data: finalSpaceAccess, error: finalSpaceAccessError } = await supabase.rpc(
        "get_my_community_space_access_status",
        { p_space_id: channel.space_id },
      );
      if (
        finalSpaceAccessError
        || !finalSpaceAccess
        || typeof finalSpaceAccess !== "object"
        || Array.isArray(finalSpaceAccess)
      ) {
        return fail("No se pudo confirmar tu acceso final al espacio.", 503, "MEETING_FINAL_SPACE_CHECK_UNAVAILABLE");
      }
      const finalSpaceRestriction = finalSpaceAccess as {
        accessible?: unknown;
        blocked?: unknown;
        timed_out?: unknown;
      };
      if (finalSpaceRestriction.blocked === true || finalSpaceRestriction.accessible === false) {
        return fail("Tu acceso a este espacio fue revocado.", 403, "MEETING_SPACE_ACCESS_REVOKED");
      }
      finalSpaceTimeout = finalSpaceRestriction.timed_out === true;
    }

    const finalHasActiveTimeout = hasActiveTimeout || finalGlobalTimeout || finalSpaceTimeout;

    // Re-read authorization inputs after all external provisioning work. This
    // prevents a role removal or voice-settings change during room creation from
    // leaking the privileges captured by the earlier reads.
    const [
      { data: finalRoleRows, error: finalRoleRowsError },
      { data: finalSpaceRoleRows, error: finalSpaceRoleRowsError },
      { data: finalIsPlatformAdmin, error: finalPlatformAdminError },
      { data: finalSettingsRow, error: finalSettingsError },
    ] = await Promise.all([
      supabase.from("community_member_roles").select("role_key").eq("user_id", user.id),
      supabase.from("community_space_member_roles")
        .select("role_key")
        .eq("user_id", user.id)
        .eq("space_id", channel.space_id),
      supabase.rpc("is_current_platform_admin"),
      supabaseAdmin.from("community_voice_channel_settings")
        .select("max_participants,screen_share_roles,stage_speaker_roles")
        .eq("channel_id", channel.id)
        .maybeSingle(),
    ]);
    if (finalRoleRowsError || finalSpaceRoleRowsError || finalPlatformAdminError || finalSettingsError) {
      return fail("No se pudieron confirmar tus permisos actuales de reunión.", 503, "MEETING_FINAL_PERMISSIONS_UNAVAILABLE");
    }

    const finalRoleKeys = new Set(
      [...(finalRoleRows ?? []), ...(finalSpaceRoleRows ?? [])]
        .map((row) => row.role_key)
        .filter((role): role is string => typeof role === "string"),
    );
    if (finalIsPlatformAdmin === true) finalRoleKeys.add("fundador");

    const finalSettings: VoiceSettings = {
      max_participants: typeof finalSettingsRow?.max_participants === "number" && Number.isInteger(finalSettingsRow.max_participants)
        ? Math.max(2, Math.min(25, finalSettingsRow.max_participants))
        : 25,
      screen_share_roles: parseRoleList(finalSettingsRow?.screen_share_roles, DEFAULT_SCREEN_SHARE_ROLES),
      stage_speaker_roles: parseRoleList(finalSettingsRow?.stage_speaker_roles, DEFAULT_STAGE_SPEAKER_ROLES),
    };

    const finalCanSpeak = !finalHasActiveTimeout
      && (!isStage || finalSettings.stage_speaker_roles.some((role) => finalRoleKeys.has(role)));
    const finalCanUseCamera = finalCanSpeak;
    const finalCanShareScreen = !finalHasActiveTimeout
      && finalSettings.screen_share_roles.some((role) => finalRoleKeys.has(role));
    const finalCanUsePremiumMeetingEffects = !finalHasActiveTimeout
      && PREMIUM_MEETING_EFFECT_ROLES.some((role) => finalRoleKeys.has(role));
    const finalCanUseSoundboard = finalCanUsePremiumMeetingEffects;
    const finalCanUseBackgroundEffects = finalCanUsePremiumMeetingEffects;
    const finalCanModerateParticipants = !finalHasActiveTimeout
      && ["fundador", "administrador", "moderador", "profesor"].some((role) => finalRoleKeys.has(role));

    const finalAllowedSources: NonNullable<VideoGrant["canPublishSources"]> = [];
    if (finalCanSpeak) finalAllowedSources.push(TrackSource.MICROPHONE);
    if (finalCanUseCamera) finalAllowedSources.push(TrackSource.CAMERA);
    if (finalCanShareScreen) finalAllowedSources.push(TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO);

    failureStage = "token";
    const grant: VideoGrant = {
      roomJoin: true,
      room: roomName,
      canSubscribe: true,
      canPublish: finalAllowedSources.length > 0,
      canPublishSources: finalAllowedSources,
      // Only community staff can publish the allowlisted soundboard event IDs.
      canPublishData: finalCanUseSoundboard,
    };
    const accessToken = new AccessToken(apiKey, apiSecret, {
      identity: user.id,
      name: displayName,
      ttl: "10m",
      metadata: JSON.stringify({
        displayName,
        // Match the member/profile API: new accounts without an uploaded avatar
        // still receive PeakScore's configured default avatar instead of an initial.
        avatarUrl: typeof profile?.avatar_path === "string" && profile.avatar_path.length <= 1_024
          ? supabase.storage.from("community-profile-avatars").getPublicUrl(profile.avatar_path).data.publicUrl
          : "/avatars/default-user.png",
      }),
    });
    accessToken.addGrant(grant);

    return NextResponse.json({
      success: true,
      url: liveKitUrl,
      token: await accessToken.toJwt(),
      roomName,
      sessionId: meetingSession.id,
      channel: { id: channel.id, name: channel.name, type: channel.channel_type },
      permissions: {
        canSpeak: finalCanSpeak,
        canUseCamera: finalCanUseCamera,
        canShareScreen: finalCanShareScreen,
        canUseSoundboard: finalCanUseSoundboard,
        canUseBackgroundEffects: finalCanUseBackgroundEffects,
        canModerateParticipants: finalCanModerateParticipants,
        isStageSpeaker: !isStage || finalCanSpeak,
      },
      capacity: { maxParticipants: settings.max_participants },
    }, {
      status: 200,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error("[PeakScore Meetings] Token provisioning failed.", { stage: failureStage, errorName });
    const code = failureStage === "livekit"
      ? "LIVEKIT_PROVIDER_ERROR"
      : failureStage === "session"
        ? "MEETING_SESSION_ERROR"
        : "MEETING_TOKEN_SIGNING_ERROR";
    const message = failureStage === "livekit"
      ? "No se pudo contactar con LiveKit. Verifica LIVEKIT_URL, LIVEKIT_API_KEY y LIVEKIT_API_SECRET en el mismo proyecto."
      : failureStage === "session"
        ? "LiveKit respondió, pero no se pudo crear la sesión de chat de la reunión. Revisa las migraciones de Meetings en Supabase."
        : "LiveKit respondió, pero no se pudo firmar el token de acceso.";
    return fail(message, 503, code);
  }
}


export async function POST(request: Request) {
  try {
    return await createMeetingToken(request);
  } catch (error) {
    // Never serialize Supabase, SDK or infrastructure exception details to the client.
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error("[PeakScore Meetings] Unexpected token route failure.", { errorName });
    return fail("No se pudo preparar la reunión por un error interno. Revisa el registro del servidor.", 503, "MEETING_TOKEN_UNEXPECTED_ERROR");
  }
}
