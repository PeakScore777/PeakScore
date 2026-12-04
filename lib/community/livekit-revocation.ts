import { LiveKitAPI } from "livekit-server-sdk";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type LiveKitRevocationStatus = "completed" | "pending" | "not_configured";

/**
 * Removes one member only from rooms whose encoded space ID matches the
 * restriction scope. Explicit token cutoffs also revoke credentials for
 * participants who have already left (or have not joined yet) on LiveKit Cloud.
 */
export async function disconnectCommunitySpaceParticipant(
  targetUserId: string,
  spaceId: string,
): Promise<LiveKitRevocationStatus> {
  if (!UUID_PATTERN.test(targetUserId) || !UUID_PATTERN.test(spaceId)) return "pending";

  const liveKitUrl = process.env.LIVEKIT_URL?.trim() ?? "";
  const apiKey = process.env.LIVEKIT_API_KEY?.trim() ?? "";
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() ?? "";
  if (!liveKitUrl && !apiKey && !apiSecret) return "not_configured";
  if (!liveKitUrl || !apiKey || !apiSecret) return "pending";

  try {
    const hostUrl = new URL(liveKitUrl);
    if (hostUrl.protocol === "wss:") hostUrl.protocol = "https:";
    else if (hostUrl.protocol === "ws:") hostUrl.protocol = "http:";
    if (hostUrl.protocol !== "https:" && hostUrl.protocol !== "http:") return "pending";

    // LiveKit Cloud enables token revocation on RemoveParticipant.
    // Stock self-hosted LiveKit does not invalidate old tokens on removal.
    // A custom/self-hosted endpoint is accepted only when an operator has
    // independently tested a server-side revocation implementation.
    const tokenRevocationSupported =
      hostUrl.hostname === "livekit.cloud"
      || hostUrl.hostname.endsWith(".livekit.cloud")
      || process.env.LIVEKIT_TOKEN_REVOCATION_CONFIRMED === "true";

    const liveKit = new LiveKitAPI({
      host: hostUrl.toString().replace(/\/$/, ""),
      apiKey,
      secret: apiSecret,
    });
    const roomPrefix = "peakscore-" + spaceId + "-";
    const roomPrefixes = spaceId === "00000000-0000-4000-8000-000000000001"
      ? [roomPrefix, "peakscore-null-"]
      : [roomPrefix];
    const rooms = await liveKit.room.listRooms();
    const spaceRooms = rooms.filter((room) => {
      if (typeof room.name !== "string") return false;
      const matchingPrefix = roomPrefixes.find((prefix) => room.name.startsWith(prefix));
      return matchingPrefix !== undefined
        && UUID_PATTERN.test(room.name.slice(matchingPrefix.length));
    });

    // A token can outlive an empty room. If no room is present, we cannot
    // prove that its old room-scoped credential was revoked; fail closed.
    if (spaceRooms.length === 0) return "pending";

    // LiveKit expects a Unix timestamp in seconds. Adding one second rejects
    // tokens minted in the same second as the moderation action as well.
    const revokeTokenTs = BigInt(Math.floor(Date.now() / 1_000) + 1);
    const revocations = await Promise.allSettled(
      spaceRooms.map((room) =>
        liveKit.room.removeParticipant(room.name, targetUserId, { revokeTokenTs }),
      ),
    );

    if (revocations.some((result) => result.status === "rejected")) return "pending";
    return tokenRevocationSupported ? "completed" : "pending";
  } catch (error) {
    console.warn("[Community security] Scoped LiveKit revocation did not fully complete.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return "pending";
  }
}

/**
 * Global bans and kicks revoke a member from every PeakScore room, including
 * PreICFES rooms. Room names must match the exact server-owned
 * peakscore-<space UUID>-<channel UUID> namespace (or the legacy global
 * peakscore-null-<channel UUID> namespace); unrelated LiveKit rooms are never
 * touched.
 */
export async function disconnectCommunityParticipantEverywhere(
  targetUserId: string,
): Promise<LiveKitRevocationStatus> {
  if (!UUID_PATTERN.test(targetUserId)) return "pending";

  const liveKitUrl = process.env.LIVEKIT_URL?.trim() ?? "";
  const apiKey = process.env.LIVEKIT_API_KEY?.trim() ?? "";
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() ?? "";
  if (!liveKitUrl && !apiKey && !apiSecret) return "not_configured";
  if (!liveKitUrl || !apiKey || !apiSecret) return "pending";

  try {
    const hostUrl = new URL(liveKitUrl);
    if (hostUrl.protocol === "wss:") hostUrl.protocol = "https:";
    else if (hostUrl.protocol === "ws:") hostUrl.protocol = "http:";
    if (hostUrl.protocol !== "https:" && hostUrl.protocol !== "http:") return "pending";

    const tokenRevocationSupported =
      hostUrl.hostname === "livekit.cloud"
      || hostUrl.hostname.endsWith(".livekit.cloud")
      || process.env.LIVEKIT_TOKEN_REVOCATION_CONFIRMED === "true";

    const liveKit = new LiveKitAPI({
      host: hostUrl.toString().replace(/\/$/, ""),
      apiKey,
      secret: apiSecret,
    });
    const rooms = await liveKit.room.listRooms();
    const communityRoomPattern = /^peakscore-(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|null)-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const communityRooms = rooms.filter((room) =>
      typeof room.name === "string" && communityRoomPattern.test(room.name)
    );

    // A participant token can remain usable when no room currently exists.
    // Without a room to revoke against, report pending rather than claiming
    // that a global ban has invalidated every outstanding credential.
    if (communityRooms.length === 0) return "pending";

    const revokeTokenTs = BigInt(Math.floor(Date.now() / 1_000) + 1);
    for (let offset = 0; offset < communityRooms.length; offset += 25) {
      const batch = communityRooms.slice(offset, offset + 25);
      const results = await Promise.allSettled(
        batch.map((room) =>
          liveKit.room.removeParticipant(room.name, targetUserId, { revokeTokenTs })
        ),
      );
      if (results.some((result) => result.status === "rejected")) return "pending";
    }

    return tokenRevocationSupported ? "completed" : "pending";
  } catch (error) {
    console.warn("[Community security] Global LiveKit revocation did not fully complete.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return "pending";
  }
}

