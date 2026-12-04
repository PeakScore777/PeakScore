import { LiveKitAPI } from "livekit-server-sdk";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type LiveKitRevocationStatus = "completed" | "pending" | "not_configured";

/**
 * Removes one member only from rooms whose encoded space ID matches the
 * restriction scope. Global Community and each PreICFES space therefore
 * have independent revocation boundaries.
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

    const liveKit = new LiveKitAPI({
      host: hostUrl.toString().replace(/\\/$/, ""),
      apiKey,
      secret: apiSecret,
    });
    const roomPrefix = "peakscore-" + spaceId + "-";
    const rooms = await liveKit.room.listRooms();
    const spaceRooms = rooms.filter((room) => {
      if (typeof room.name !== "string" || !room.name.startsWith(roomPrefix)) return false;
      return UUID_PATTERN.test(room.name.slice(roomPrefix.length));
    });
    const revocations = await Promise.allSettled(
      spaceRooms.map(async (room) => {
        const participants = await liveKit.room.listParticipants(room.name);
        if (!participants.some((participant) => participant.identity === targetUserId)) return;
        await liveKit.room.removeParticipant(room.name, targetUserId);
      }),
    );
    return revocations.some((result) => result.status === "rejected") ? "pending" : "completed";
  } catch (error) {
    console.warn("[Community security] Scoped LiveKit revocation did not fully complete.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return "pending";
  }
}
