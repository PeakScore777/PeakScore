export type MeetingEventSoundId =
  | "member-join"
  | "member-leave"
  | "interface-click"
  | "microphone-on"
  | "microphone-off"
  | "camera-on"
  | "camera-off";

const SOUND_SOURCES: Record<MeetingEventSoundId, string> = {
  // The compressed MP3 versions are already in public/meetings/sounds.
  // Keep presence cues tiny so a cold client can decode them before the next arrival.
  "member-join": "/meetings/sounds/meeting-join.mp3",
  "member-leave": "/meetings/sounds/meeting-leave.mp3",
  "interface-click": "/meetings/sounds/meeting-click.wav",
  "microphone-on": "/meetings/sounds/meeting-mic-on.mp3",
  "microphone-off": "/meetings/sounds/meeting-mic-off.mp3",
  "camera-on": "/meetings/sounds/meeting-camera-on.mp3",
  "camera-off": "/meetings/sounds/meeting-camera-off.mp3",
};

const SOUND_VOLUMES: Record<MeetingEventSoundId, number> = {
  // Presence cues need to stand out clearly over the quiet interface sounds.
  "member-join": 0.42,
  "member-leave": 0.36,
  "interface-click": 0.22,
  "microphone-on": 0.11,
  "microphone-off": 0.10,
  "camera-on": 0.10,
  "camera-off": 0.10,
};

const SOUND_IDS = Object.keys(SOUND_SOURCES) as MeetingEventSoundId[];
let audioContext: AudioContext | null = null;
const decodedSounds = new Map<MeetingEventSoundId, Promise<AudioBuffer>>();

function getMeetingAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return null;
  if (!audioContext || audioContext.state === "closed") {
    audioContext = new window.AudioContext({ latencyHint: "interactive" });
    decodedSounds.clear();
  }
  return audioContext;
}

function loadMeetingSound(context: AudioContext, soundId: MeetingEventSoundId): Promise<AudioBuffer> {
  const cached = decodedSounds.get(soundId);
  if (cached) return cached;

  const pending = fetch(SOUND_SOURCES[soundId], { cache: "force-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("Meeting sound request failed: " + response.status);
      return response.arrayBuffer();
    })
    .then((audioData) => context.decodeAudioData(audioData.slice(0)));

  decodedSounds.set(soundId, pending);
  void pending.catch(() => {
    if (decodedSounds.get(soundId) === pending) decodedSounds.delete(soundId);
  });
  return pending;
}

/** Pre-fetch and decode the tiny local MP3s; this does not play or unlock sound. */
export function preloadMeetingEventSounds(): void {
  const context = getMeetingAudioContext();
  if (!context) return;
  for (const soundId of SOUND_IDS) void loadMeetingSound(context, soundId).catch(() => undefined);
}

/**
 * Must be called synchronously from a real pointer/click/keyboard gesture.
 * Resuming Web Audio here lets later async LiveKit callbacks play the event cue.
 */
export function primeMeetingEventSoundsForUserGesture(exceptSoundId?: MeetingEventSoundId): void {
  const context = getMeetingAudioContext();
  if (!context) return;
  if (context.state !== "running") void context.resume().catch(() => undefined);
  for (const soundId of SOUND_IDS) {
    if (soundId === exceptSoundId) continue;
    void loadMeetingSound(context, soundId).catch(() => undefined);
  }
}

/** Plays one preloaded local cue through Web Audio, independent of LiveKit remote audio. */
export async function playMeetingEventSound(soundId: MeetingEventSoundId): Promise<boolean> {
  const context = getMeetingAudioContext();
  if (!context) return false;

  try {
    if (context.state !== "running") await context.resume();
    const buffer = await loadMeetingSound(context, soundId);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.setValueAtTime(SOUND_VOLUMES[soundId], context.currentTime);
    source.connect(gain);
    gain.connect(context.destination);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(context.currentTime);
    return true;
  } catch {
    return false;
  }
}
