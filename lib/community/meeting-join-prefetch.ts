"use client";

export type MeetingJoinPayload = {
  success: boolean;
  error?: string;
  code?: string;
  url?: string;
  token?: string;
  roomName?: string;
  channel?: { id: string; name: string; type: "voice" | "stage" };
  permissions?: {
    canSpeak: boolean;
    canUseCamera: boolean;
    canShareScreen: boolean;
    canUseSoundboard: boolean;
    canUseBackgroundEffects: boolean;
    canModerateParticipants: boolean;
    isStageSpeaker: boolean;
  };
  capacity?: { maxParticipants: number };
  sessionId?: string;
};

export type MeetingJoinTokenResult = {
  ok: boolean;
  status: number;
  payload: MeetingJoinPayload | null;
  startedAt: number;
  durationMs: number;
};

type PendingJoinToken = {
  startedAt: number;
  promise: Promise<MeetingJoinTokenResult>;
};

const MAX_PREFETCH_AGE_MS = 45_000;
const pendingJoinTokens = new Map<string, PendingJoinToken>();

function startJoinTokenRequest(channelId: string): PendingJoinToken {
  const startedAt = Date.now();
  const promise = fetch("/api/community/meetings/token", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel_id: channelId }),
  }).then(async (response): Promise<MeetingJoinTokenResult> => {
    const payload = await response.json().catch(() => null) as MeetingJoinPayload | null;
    return {
      ok: response.ok,
      status: response.status,
      payload,
      startedAt,
      durationMs: Date.now() - startedAt,
    };
  }).catch((): MeetingJoinTokenResult => ({
    ok: false,
    status: 0,
    payload: null,
    startedAt,
    durationMs: Date.now() - startedAt,
  }));

  return { startedAt, promise };
}

/**
 * Start the authenticated token request on the user's explicit room selection.
 * The VC component consumes the same promise after its dynamic chunk mounts,
 * so code loading and server-side access preparation happen in parallel.
 */
export function prefetchMeetingJoinToken(channelId: string): void {
  if (!channelId || pendingJoinTokens.has(channelId)) return;
  pendingJoinTokens.set(channelId, startJoinTokenRequest(channelId));
}

/** Consume a one-use prefetched token or request a fresh one for retries. */
export function consumeMeetingJoinToken(channelId: string): Promise<MeetingJoinTokenResult> {
  const pending = pendingJoinTokens.get(channelId);
  pendingJoinTokens.delete(channelId);

  if (pending && Date.now() - pending.startedAt <= MAX_PREFETCH_AGE_MS) {
    return pending.promise;
  }

  return startJoinTokenRequest(channelId).promise;
}
