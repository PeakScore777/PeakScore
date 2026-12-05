"use client";

import "@/app/community-meetings.css";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import SpaceMoonErrorAnimation from "@/components/community/SpaceMoonErrorAnimation";
import { supabase } from "@/lib/supabase/browser";
import type { MeetingDisplayPreferences } from "@/components/community/MeetingMediaSettingsModal";
import { consumeMeetingJoinToken, type MeetingJoinPayload } from "@/lib/community/meeting-join-prefetch";
import {
  playMeetingEventSound,
  preloadMeetingEventSounds,
  primeMeetingEventSoundsForUserGesture,
} from "@/lib/community/meeting-sounds";
import {
  ConnectionState,
  MediaDeviceFailure,
  Room,
  RoomEvent,
  Track,
  ScreenSharePresets,
  createLocalScreenTracks,
  createLocalVideoTrack,
  type LocalVideoTrack,
  type Participant,
} from "livekit-client";
import {
  Camera,
  Coffee,
  CameraOff,
  Check,
  Hand,
  Heart,
  ChevronDown,
  CornerUpLeft,
  LoaderCircle,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  MessageCircle,
  Send,
  X,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Users,
  Volume2,
  Ear,
} from "lucide-react";

type MeetingChannelType = "voice" | "stage";
type SoundId = "race-start" | "race-countdown" | "sad-trombone" | "airhorn" | "cricket" | "applause" | "ba-dum-tss";
type DeviceMenu = "microphone" | "camera" | null;
type MediaPermissionTarget = "microphone" | "camera";
type BackgroundMode = "none" | "cutout" | "blur" | "blur-strong" | "cabana-alpina" | "catedral-gotica" | "dark-academia" | "galeria-de-arte" | "jardin-zen" | "jet-privado" | "estudio-ejecutivo" | "penthouse-nocturno" | "villa-frente-al-mar";
type CameraQualityPreset = "economy" | "balanced" | "high";
type AudioProcessingSettings = {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
};
const DEFAULT_AUDIO_PROCESSING: AudioProcessingSettings = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};
const CAMERA_CAPTURE_PRESETS: Record<CameraQualityPreset, {
  label: string;
  detail: string;
  resolution: { width: number; height: number; frameRate: number };
}> = {
  economy: { label: "Ahorro", detail: "360p · 15 fps", resolution: { width: 640, height: 360, frameRate: 15 } },
  balanced: { label: "Equilibrada", detail: "540p · 24 fps", resolution: { width: 960, height: 540, frameRate: 24 } },
  high: { label: "Alta", detail: "720p · 30 fps", resolution: { width: 1280, height: 720, frameRate: 30 } },
};
type BackgroundProcessorController = {
  switchTo(options:
    | { mode: "disabled" }
    | { mode: "background-blur"; blurRadius: number }
    | { mode: "virtual-background"; imagePath: string }
  ): Promise<void>;
};
const CUTOUT_BACKGROUND_IMAGE = "/images/camera-backgrounds/black-cutout.svg";
const BACKGROUND_OPTIONS: Array<{ id: BackgroundMode; label: string; detail: string; image?: string }> = [
  { id: "none", label: "Original", detail: "Sin efecto" },
  { id: "cutout", label: "Eliminar fondo", detail: "Solo la persona · fondo negro" },
  { id: "blur", label: "Desenfoque", detail: "Suave" },
  { id: "blur-strong", label: "Desenfoque intenso", detail: "Más privacidad" },
  { id: "cabana-alpina", label: "Cabaña alpina", detail: "Montañas nevadas", image: "/images/camera-backgrounds/cabana-alpina.webp" },
  { id: "catedral-gotica", label: "Catedral gótica", detail: "Vitrales y piedra", image: "/images/camera-backgrounds/catedral-gotica.webp" },
  { id: "dark-academia", label: "Dark academia", detail: "Biblioteca clásica", image: "/images/camera-backgrounds/dark-academia.webp" },
  { id: "galeria-de-arte", label: "Galería de arte", detail: "Museo privado", image: "/images/camera-backgrounds/galeria-de-arte.webp" },
  { id: "jardin-zen", label: "Jardín zen", detail: "Jardín japonés", image: "/images/camera-backgrounds/jardin-zen.webp" },
  { id: "jet-privado", label: "Jet privado", detail: "Cabina ejecutiva", image: "/images/camera-backgrounds/jet-privado.webp" },
  { id: "estudio-ejecutivo", label: "Estudio ejecutivo", detail: "Oficina cálida", image: "/images/camera-backgrounds/estudio-ejecutivo.webp" },
  { id: "penthouse-nocturno", label: "Penthouse nocturno", detail: "Ciudad de noche", image: "/images/camera-backgrounds/penthouse-nocturno.webp" },
  { id: "villa-frente-al-mar", label: "Villa frente al mar", detail: "Océano al atardecer", image: "/images/camera-backgrounds/villa-frente-al-mar.webp" },
];
const MEETING_DISPLAY_PREFERENCES_KEY = "peakscore.meetings.display-preferences.v1";
const DEFAULT_MEETING_DISPLAY_PREFERENCES: MeetingDisplayPreferences = {
  mirrorLocalVideo: true,
  hideOwnView: false,
  hideParticipantsWithoutVideo: false,
  showActiveSpeaker: false,
};
const DEFAULT_MEETING_AVATAR = "/avatars/default-user.png";
const MEETING_CONTROLS_IDLE_MS = 2_600;
const MEETING_SOUNDBOARD_TOPIC = "peakscore.meetings.soundboard";
const MEETING_INTERACTION_TOPIC = "peakscore.meetings.interactions";
const QUICK_MEETING_REACTIONS = [
  { emoji: "👏", label: "Aplausos" },
  { emoji: "👍", label: "Me gusta" },
  { emoji: "😂", label: "Risa" },
  { emoji: "😮", label: "Sorpresa" },
  { emoji: "❤️", label: "Apoyo" },
  { emoji: "🎉", label: "Celebrar" },
] as const;
const MEETING_REACTION_PRESETS = [
  { emoji: "✅", label: "Correcto" },
  { emoji: "❌", label: "No" },
  { emoji: "⏪", label: "Volver" },
  { emoji: "⏩", label: "Seguir" },
  { emoji: "☕", label: "Pausa" },
] as const;
const MEETING_REACTION_GRID = [
  "😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😍","🥰","😘",
  "😗","😙","😚","😋","😛","😜","🤪","😝","🤗","🤭","🤫","🤔","🤐","🤨","😐","😑",
  "😶","🙄","😏","😣","😥","😮","😯","😪","😫","🥱","😴","😌","😓","😔","😕","🙁",
  "☹️","😲","😟","😦","😧","😨","😰","😢","😭","😱","😖","😞","😩","😤","😡","😠",
  "🤬","😈","👿","💀","🤡","👻","👽","🤖","👏","🙌","🙏","💪","👋","🫶","✌️","🤞",
  "👌","👍","👎","❤️","💔","🔥","🎉","✨","💯"
] as const;
const MEETING_SKIN_TONES = ["", "🏻", "🏼", "🏽", "🏾", "🏿"] as const;
const MEETING_REACTION_NAMES: Record<string, string> = {
  "😀": "Sonrisa", "😃": "Sonrisa abierta", "😄": "Alegría", "😁": "Gran sonrisa",
  "😆": "Risa", "😅": "Alivio", "😂": "Carcajada", "🤣": "Risa intensa",
  "😊": "Amabilidad", "😇": "Inocencia", "🙂": "Sonrisa leve", "🙃": "Ironía",
  "😉": "Guiño", "😍": "Me encanta", "🥰": "Cariño", "😘": "Beso",
  "😗": "Beso", "😙": "Beso sonriente", "😚": "Beso cariñoso", "😋": "Delicia",
  "😛": "Lengua", "😜": "Broma", "🤪": "Locura", "😝": "Mueca",
  "🤗": "Abrazo", "🤭": "Risa tímida", "🤫": "Silencio", "🤔": "Pensando",
  "🤐": "Sin palabras", "🤨": "Duda", "😐": "Neutral", "😑": "Serio",
  "😶": "Silencio", "🙄": "Ojos en blanco", "😏": "Pícaro", "😣": "Frustración",
  "😥": "Sudor frío", "😮": "Sorpresa", "😯": "Asombro", "😪": "Cansancio",
  "😫": "Agotado", "🥱": "Bostezo", "😴": "Dormido", "😌": "Tranquilo",
  "😓": "Estrés", "😔": "Triste", "😕": "Confundido", "🙁": "Preocupado",
  "☹️": "Descontento", "😲": "Impactado", "😟": "Inquieto", "😦": "Preocupación",
  "😧": "Angustia", "😨": "Miedo", "😰": "Pánico", "😢": "Lágrima",
  "😭": "Llorando", "😱": "Grito", "😖": "Molesto", "😞": "Decepción",
  "😩": "Agotamiento", "😤": "Enfado", "😡": "Enojado", "😠": "Molestia",
  "🤬": "Muy enojado", "😈": "Travieso", "👿": "Diablillo", "💀": "Calavera",
  "🤡": "Payaso", "👻": "Fantasma", "👽": "Extraterrestre", "🤖": "Robot",
  "👏": "Aplausos", "🙌": "Manos arriba", "🙏": "Gracias", "💪": "Fuerza",
  "👋": "Saludo", "🫶": "Apoyo", "✌️": "Paz", "🤞": "Buena suerte",
  "👌": "Perfecto", "👍": "Me gusta", "👎": "No me gusta", "❤️": "Corazón",
  "💔": "Corazón roto", "🔥": "Genial", "🎉": "Celebración", "✨": "Brillo",
  "💯": "Perfecto",
  "✅": "Correcto", "❌": "No", "⏪": "Volver", "⏩": "Seguir", "☕": "Pausa",
};
const getMeetingReactionLabel = (emoji: string) => {
  const baseEmoji = emoji.replace(/[🏻🏼🏽🏾🏿]/g, "");
  return MEETING_REACTION_NAMES[baseEmoji] ?? "Reacción";
};
const MEETING_TONE_EMOJIS = new Set(["👏","🙌","🙏","💪","👋","🫶","✌️","🤞","👌","👍","👎"]);
const isAllowedMeetingReaction = (emoji: string) => {
  const normalized = emoji.replace(/[🏻🏼🏽🏾🏿]/g, "");
  return [...QUICK_MEETING_REACTIONS.map((reaction) => reaction.emoji), ...MEETING_REACTION_PRESETS.map((reaction) => reaction.emoji), ...MEETING_REACTION_GRID].includes(normalized as never);
};
type MeetingInteractionPacket =
  | { type: "reaction"; emoji: string }
  | { type: "presence"; handRaised: boolean; away: boolean };
type MeetingPresenceState = { handRaised: boolean; away: boolean };
type MeetingReactionBurst = { id: string; identity: string; name: string; emoji: string };
type MeetingSound = {
  id: SoundId;
  label: string;
  description: string;
  category: "Inicio y energía" | "Reacciones" | "Silencios";
  source: string;
  fallbackSource?: string;
  creator?: string;
  license?: "CC0" | "CC BY 4.0";
  attributionUrl?: string;
};
const MEETING_SOUNDS: MeetingSound[] = [
  {
    id: "race-start", label: "¡A correr!", description: "Fanfarria de trompeta", category: "Inicio y energía",
    source: "/meetings/sounds/race-start.mp3", fallbackSource: "/community/ban/audio/apocalypse-trumpet.mp3",
    creator: "vintprox", attributionUrl: "https://freesound.org/people/vintprox/sounds/854137/", license: "CC0",
  },
  {
    id: "race-countdown", label: "3, 2, 1, ¡Ya!", description: "Cuenta regresiva de carrera", category: "Inicio y energía",
    source: "/meetings/sounds/race-countdown.mp3", fallbackSource: "/community/ban/audio/apocalypse-trumpet.mp3", creator: "steel2008",
    attributionUrl: "https://freesound.org/people/steel2008/sounds/231277/", license: "CC0",
  },
  {
    id: "airhorn", label: "Airhorn", description: "Golpe corto de bocina", category: "Inicio y energía",
    source: "/meetings/sounds/airhorn.mp3", creator: "neopolitansixth",
    attributionUrl: "https://freesound.org/people/neopolitansixth/sounds/547020/", license: "CC0",
  },
  {
    id: "sad-trombone", label: "Sad Trombone", description: "Meme de trompeta triste · Wah wah", category: "Reacciones",
    source: "https://cdn.freesound.org/previews/175/175409_1326576-hq.mp3", fallbackSource: "https://cdn.freesound.org/previews/362/362206_6629901-hq.mp3",
    creator: "kirbydx", attributionUrl: "https://freesound.org/people/kirbydx/sounds/175409/", license: "CC0",
  },
  {
    id: "applause", label: "Aplausos", description: "Ovación de público", category: "Reacciones",
    source: "/meetings/sounds/applause.mp3", creator: "qubodup",
    attributionUrl: "https://freesound.org/people/qubodup/sounds/182571", license: "CC0",
  },

  {
    id: "ba-dum-tss", label: "Ba-dum-tss", description: "Remate de comedia", category: "Reacciones",
    source: "/meetings/sounds/ba-dum-tss.mp3", creator: "DJczyszy",
    attributionUrl: "https://freesound.org/people/DJczyszy/sounds/431811/", license: "CC0",
  },
  {
    id: "cricket", label: "Grillos", description: "Silencio incómodo", category: "Silencios",
    source: "https://sfxfree.com/audio/fs-69439?v=2.002680", creator: "guitarguy1985",
    attributionUrl: "https://sfxfree.com/sound/fs-69439-awkward-silence-cricket-chirp", license: "CC0",
  },
];
const MEETING_SOUND_CATEGORIES = ["Inicio y energía", "Reacciones", "Silencios"] as const;

const MEETING_SOUND_EMOJI: Record<SoundId, string> = {
  "race-start": "🚀",
  "race-countdown": "⏳",
  "airhorn": "📢",
  "sad-trombone": "🎺",
  "applause": "👏",
  "ba-dum-tss": "🥁",
  "cricket": "🦗",
};
const meetingSoundElements = new Map<SoundId, HTMLAudioElement>();

function isSoundId(value: string): value is SoundId {
  return MEETING_SOUNDS.some((sound) => sound.id === value);
}

function playPeakScoreSound(soundId: SoundId, volume = 1): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Audio is only available in the browser."));
  const sound = MEETING_SOUNDS.find((item) => item.id === soundId);
  if (!sound) return Promise.reject(new Error("Unknown meeting sound."));

  let audio = meetingSoundElements.get(soundId);
  if (!audio) {
    audio = new Audio(sound.source);
    audio.preload = "auto";
    audio.volume = 1;
    meetingSoundElements.set(soundId, audio);
  }

  audio.volume = Math.max(0, Math.min(1, volume));
  audio.pause();
  audio.currentTime = 0;
  return audio.play().then(() => undefined).catch(async (error) => {
    if (!sound.fallbackSource || audio.dataset.fallbackApplied === "true") throw error;
    const fallback = new Audio(sound.fallbackSource);
    fallback.preload = "auto";
    fallback.volume = Math.max(0, Math.min(1, volume));
    fallback.dataset.fallbackApplied = "true";
    meetingSoundElements.set(soundId, fallback);
    await fallback.play();
  });
}

type MeetingChatMessage = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  author_name: string;
  avatar_url: string | null;
  pending?: boolean;
};
type MeetingChatFeedback = {
  tone: "error" | "warning" | "timeout" | "success";
  title: string;
  message: string;
  warningCount?: number;
  warningLimit?: number;
  expiresAt?: string | null;
};
type MeetingDeviceNotice = {
  kind: "camera" | "microphone" | "devices";
  title: string;
  message: string;
};

function formatMeetingCountdown(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) return hours + " h " + minutes + " min";
  if (minutes > 0) return minutes + " min " + remainder + " s";
  return remainder + " s";
}
type Props = {
  channelId: string;
  channelName: string;
  channelType: MeetingChannelType;
  ownDisplayName: string;
  ownAvatarUrl: string | null;
  onOpenMemberProfile: (memberId: string) => void;
  onRoomConnected?: () => void;
  onConnectionFailed?: (message: string) => void;
  onReturnToLobby?: () => void;
  isBackgrounded?: boolean;
  isChannelView?: boolean;
  onReturnToCall?: () => void;
  onMobilePanelActionsChange?: (actions: {
    toggleChat: () => void;
    toggleParticipants: () => void;
    chatOpen: boolean;
    participantsOpen: boolean;
    leave: () => void;
  } | null) => void;
};
type PublishedTrack = {
  id: string;
  track: Track;
  source: Track.Source;
  participant: Participant;
  isLocal: boolean;
};

function getMediaErrorName(cause: unknown, depth = 0): string {
  if (!cause || typeof cause !== "object" || depth > 4) return "";
  const candidate = cause as { name?: unknown; cause?: unknown };
  const name = typeof candidate.name === "string" ? candidate.name : "";
  return name || (candidate.cause !== undefined && candidate.cause !== cause
    ? getMediaErrorName(candidate.cause, depth + 1)
    : "");
}

function isBrowserMediaPermissionDenied(cause: unknown): boolean {
  return ["NotAllowedError", "PermissionDeniedError"].includes(getMediaErrorName(cause));
}

async function getBrowserMediaPermissionState(target: MediaPermissionTarget): Promise<PermissionState | null> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return null;
  try {
    const descriptor = { name: target } as unknown as PermissionDescriptor;
    return (await navigator.permissions.query(descriptor)).state;
  } catch {
    return null;
  }
}

function isBrowserMediaDeviceMissing(cause: unknown): boolean {
  if (!cause || typeof cause !== "object") return false;
  const candidate = cause as { name?: unknown; cause?: unknown };
  const name = typeof candidate.name === "string" ? candidate.name : "";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return true;
  return candidate.cause !== undefined && candidate.cause !== cause
    ? isBrowserMediaDeviceMissing(candidate.cause)
    : false;
}

function mediaDeviceFailureMessage(
  target: MediaPermissionTarget,
  cause: unknown,
  permissionState?: PermissionState | null,
): string {
  const name = getMediaErrorName(cause);
  const failure = MediaDeviceFailure.getFailure(cause as Error);
  if (failure === MediaDeviceFailure.DeviceInUse) {
    return target === "microphone"
      ? "Windows indica que esta entrada está en uso por otra aplicación. PeakScore intentó cambiar a otra entrada disponible, pero no pudo iniciar ninguna. Libera el dispositivo en Windows o selecciona otro micrófono."
      : "Windows indica que esta cámara está en uso por otra aplicación. Libera el dispositivo o selecciona otra cámara.";
  }
  if (failure === MediaDeviceFailure.NotFound || name === "NotFoundError" || name === "DevicesNotFoundError") {
    return target === "microphone"
      ? "Chrome no encuentra un micrófono disponible. Conecta uno o selecciona otra entrada."
      : "Chrome no encuentra una cámara disponible. Conecta una o selecciona otra cámara.";
  }
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
    return target === "microphone"
      ? "Chrome recibió el permiso, pero no pudo abrir esta entrada de audio. Puede estar ocupada, deshabilitada o presentar un fallo temporal. Comprueba el dispositivo en Windows o prueba otra entrada."
      : "El navegador recibió el permiso, pero no pudo abrir esta cámara. Comprueba que esté conectada y que ninguna otra aplicación la esté utilizando.";
  }
  if (failure === MediaDeviceFailure.PermissionDenied || name === "NotAllowedError" || name === "PermissionDeniedError") {
    if (target === "microphone" && permissionState === "granted") {
      return "Chrome ya concede el permiso del micrófono a este sitio, pero Windows o el controlador no pudo abrir la entrada. No cambies el permiso de Chrome: revisa Windows → Configuración → Privacidad y seguridad → Micrófono, activa «Acceso al micrófono» y «Permitir que las aplicaciones de escritorio accedan al micrófono», y cierra otras aplicaciones que puedan estar usando la entrada.";
    }
    return target === "microphone"
      ? "No se pudo abrir el micrófono. Si Chrome ya muestra «Se permite micrófono», conserva ese permiso y revisa el acceso al micrófono en Windows y que otra aplicación no esté ocupando el dispositivo."
      : "No se pudo abrir la cámara. Comprueba el permiso del sitio y el acceso a la cámara en Windows.";
  }
  if (name === "SecurityError") {
    return target === "microphone"
      ? "El navegador tiene bloqueada la captura de audio para esta página. Comprueba que PeakScore esté abierto en una conexión segura y que el micrófono esté habilitado en los permisos del sitio."
      : "El navegador tiene bloqueada la captura de vídeo para esta página. Comprueba que PeakScore esté abierto en una conexión segura y que la cámara esté habilitada en los permisos del sitio.";
  }
  return target === "microphone"
    ? "No se pudo iniciar el micrófono. Comprueba la entrada seleccionada o prueba otra."
    : "No se pudo iniciar la cámara. Comprueba el dispositivo seleccionado o prueba otra cámara.";
}

function isMicrophoneCaptureBusy(cause: unknown): boolean {
  const name = getMediaErrorName(cause);
  return MediaDeviceFailure.getFailure(cause as Error) === MediaDeviceFailure.DeviceInUse
    || ["NotReadableError", "TrackStartError", "AbortError"].includes(name);
}

const MEETING_PARTICIPANT_ACCENTS = [
  "#7187b4",
  "#9279ad",
  "#b17f67",
  "#628f86",
  "#aa7182",
  "#9a8a60",
  "#648ba5",
  "#8a7898",
];

function participantAccent(identity: string) {
  let hash = 0;
  for (let index = 0; index < identity.length; index += 1) {
    hash = (Math.imul(hash, 31) + identity.charCodeAt(index)) | 0;
  }
  return MEETING_PARTICIPANT_ACCENTS[(hash >>> 0) % MEETING_PARTICIPANT_ACCENTS.length];
}

function participantAccentStyle(identity: string, isLocal = false): CSSProperties {
  return { "--meeting-participant-accent": isLocal ? "#a78bfa" : participantAccent(identity) } as CSSProperties;
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "PS";
}

function ScreenShareFrameLoader({ label }: { label: string }) {
  return (
    <div className="ps-meetings-screen-boot" role="status" aria-live="polite" aria-label={label}>
      <span className="ps-meetings-screen-boot-mark" aria-hidden="true">
        <span className="ps-meetings-screen-boot-profile-head"/>
        <span className="ps-meetings-screen-boot-profile-shoulders"/>
      </span>
    </div>
  );
}

const VideoSurface = memo(function VideoSurface({
  track,
  muted = false,
  onFirstFrame,
  showFrameLoader = false,
}: {
  track: Track;
  muted?: boolean;
  onFirstFrame?: () => void;
  showFrameLoader?: boolean;
}) {
  const elementRef = useRef<HTMLVideoElement>(null);
  const [hasVideoFrame, setHasVideoFrame] = useState(false);
  const mediaStreamTrack = track.mediaStreamTrack;
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    type VideoFrameElement = HTMLVideoElement & {
      requestVideoFrameCallback?: (callback: (now: number, metadata: unknown) => void) => number;
      cancelVideoFrameCallback?: (handle: number) => void;
    };

    const video = element as VideoFrameElement;
    let firstFrameReported = false;
    let pollHandle: number | null = null;
    let videoFrameHandle: number | null = null;

    const stopFrameWatchers = () => {
      if (pollHandle !== null) {
        window.clearInterval(pollHandle);
        pollHandle = null;
      }
      if (videoFrameHandle !== null) {
        video.cancelVideoFrameCallback?.(videoFrameHandle);
        videoFrameHandle = null;
      }
    };

    const reportFirstFrame = (): boolean => {
      if (firstFrameReported) return true;
      if (element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
        || element.videoWidth <= 0 || element.videoHeight <= 0) return false;

      firstFrameReported = true;
      setHasVideoFrame(true);
      stopFrameWatchers();
      onFirstFrame?.();
      return true;
    };

    const requestNextVideoFrame = () => {
      if (firstFrameReported || !video.requestVideoFrameCallback) return;
      videoFrameHandle = video.requestVideoFrameCallback(() => {
        videoFrameHandle = null;
        if (!reportFirstFrame()) requestNextVideoFrame();
      });
    };

    const onMediaReady = () => {
      if (!reportFirstFrame()) requestNextVideoFrame();
    };

    setHasVideoFrame(false);
    element.addEventListener("loadedmetadata", onMediaReady);
    element.addEventListener("loadeddata", onMediaReady);
    element.addEventListener("canplay", onMediaReady);
    element.addEventListener("playing", onMediaReady);
    element.addEventListener("resize", onMediaReady);

    track.attach(element);
    void element.play().then(onMediaReady).catch(() => undefined);
    onMediaReady();

    // requestVideoFrameCallback is the most reliable signal, while this low-rate
    // fallback covers browsers that do not expose it or delay media events.
    requestNextVideoFrame();
    pollHandle = window.setInterval(reportFirstFrame, 160);

    return () => {
      stopFrameWatchers();
      element.removeEventListener("loadedmetadata", onMediaReady);
      element.removeEventListener("loadeddata", onMediaReady);
      element.removeEventListener("canplay", onMediaReady);
      element.removeEventListener("playing", onMediaReady);
      element.removeEventListener("resize", onMediaReady);
      track.detach(element);
      element.pause();
      element.srcObject = null;
    };
  }, [track, mediaStreamTrack, onFirstFrame]);

  return (
    <>
      <video ref={elementRef} autoPlay playsInline muted={muted} className="ps-meetings-video-surface"/>
      {showFrameLoader && !hasVideoFrame ? <ScreenShareFrameLoader label="Recibiendo imagen…"/> : null}
    </>
  );
});

const AudioSurface = memo(function AudioSurface({ track, volume = 1 }: { track: Track; volume?: number }) {
  const elementRef = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    track.attach(element);
    void element.play().catch(() => undefined);
    return () => { track.detach(element); };
  }, [track]);
  useEffect(() => {
    if (elementRef.current) elementRef.current.volume = Math.max(0, Math.min(1, volume));
  }, [volume]);
  return <audio ref={elementRef} autoPlay className="ps-meetings-audio-surface"/>;
});

function mergeMeetingChatMessage(current: MeetingChatMessage[], incoming: MeetingChatMessage) {
  const exists = current.some((message) => message.id === incoming.id);
  const next = exists
    ? current.map((message) => message.id === incoming.id ? incoming : message)
    : [...current, incoming];
  return next
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .slice(-60);
}

function participantAvatarUrl(participant: Participant): string {
  if (!participant.metadata) return DEFAULT_MEETING_AVATAR;
  try {
    const metadata = JSON.parse(participant.metadata) as { avatarUrl?: unknown };
    return typeof metadata.avatarUrl === "string" && metadata.avatarUrl.trim()
      ? metadata.avatarUrl.trim()
      : DEFAULT_MEETING_AVATAR;
  } catch {
    return DEFAULT_MEETING_AVATAR;
  }
}

const ParticipantAvatar = memo(function ParticipantAvatar({
  name,
  speaking = false,
  avatarUrl,
  identity,
  isLocal = false,
}: {
  name: string;
  speaking?: boolean;
  avatarUrl?: string | null;
  identity?: string;
  isLocal?: boolean;
}) {
  const stableIdentity = identity || name;
  return (
    <div
      className={"ps-meetings-avatar" + (speaking ? " is-speaking" : "")}
      style={participantAccentStyle(stableIdentity, isLocal)}
      aria-label={name}
    >
      {avatarUrl
        ? <Image src={avatarUrl} alt="" width={96} height={96} unoptimized className="ps-meetings-avatar-image"/>
        : <span>{initials(name)}</span>}
    </div>
  );
});

export default function CommunityMeetingRoom({
  channelId,
  channelName,
  channelType,
  ownDisplayName,
  ownAvatarUrl,
  onOpenMemberProfile,
  onRoomConnected,
  onConnectionFailed,
  onReturnToLobby,
  isBackgrounded = false,
  isChannelView = false,
  onReturnToCall,
  onMobilePanelActionsChange,
}: Props) {
  const [room, setRoom] = useState<Room | null>(null);
  const roomRef = useRef<Room | null>(null);
  const disconnectingRoomsRef = useRef(new WeakSet<Room>());
  const disconnectRoomSafely = useCallback(async (targetRoom: Room | null) => {
    if (!targetRoom || disconnectingRoomsRef.current.has(targetRoom)) return;
    disconnectingRoomsRef.current.add(targetRoom);
    try {
      await targetRoom.disconnect();
    } catch {
      // A room can already be leaving when LiveKit finishes a reconnect attempt.
      // Treat that teardown as idempotent instead of issuing another leave request.
    }
  }, []);
  const [permissions, setPermissions] = useState<MeetingJoinPayload["permissions"]>(undefined);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected" | "reconnecting">("idle");
  const [connectionConfirmed, setConnectionConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [mediaPermissionDialog, setMediaPermissionDialog] = useState<MediaPermissionTarget | null>(null);
  const [mediaPermissionHint, setMediaPermissionHint] = useState("");
  const [permissionRetryBusy, setPermissionRetryBusy] = useState(false);
  const [hasLeftMeeting, setHasLeftMeeting] = useState(false);
  const [roomRevision, setRoomRevision] = useState(0);
  const [audioUnlocked, setAudioUnlocked] = useState(true);
  const [busyControl, setBusyControl] = useState<"mic" | "camera" | "screen" | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const reactionPanelRef = useRef<HTMLElement | null>(null);
  const reactionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [allReactionsOpen, setAllReactionsOpen] = useState(false);
  const [reactionToneIndex, setReactionToneIndex] = useState(0);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [mobileSheetDismissing, setMobileSheetDismissing] = useState<"participants" | "chat" | null>(null);
  const mobileSheetDragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastAt: number;
    velocityY: number;
    panel: HTMLElement;
    expanded: boolean;
    dragging: boolean;
  } | null>(null);
  const [meetingPresence, setMeetingPresence] = useState<Record<string, MeetingPresenceState>>({});
  const [meetingReactionBursts, setMeetingReactionBursts] = useState<MeetingReactionBurst[]>([]);
  const meetingReactionTimersRef = useRef<Map<string, number>>(new Map());
  const [chatMessages, setChatMessages] = useState<MeetingChatMessage[]>([]);
  const [meetingSessionId, setMeetingSessionId] = useState<string | null>(null);
  const meetingSessionIdRef = useRef<string | null>(null);
  const [chatMuted, setChatMuted] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const chatSendingRef = useRef(false);
  const [chatFeedback, setChatFeedback] = useState<MeetingChatFeedback | null>(null);
  const [chatClockNow, setChatClockNow] = useState(() => Date.now());
  const [chatUnread, setChatUnread] = useState(0);
  const chatOpenRef = useRef(false);
  const chatHistoryLoadedRef = useRef(false);
  const chatHistoryRef = useRef<HTMLDivElement | null>(null);
  const chatFeedbackExpiresAt = chatFeedback?.expiresAt ?? null;
  const chatFeedbackExpiresAtMs = chatFeedbackExpiresAt ? Date.parse(chatFeedbackExpiresAt) : Number.NaN;
  const chatRemainingSeconds = Number.isFinite(chatFeedbackExpiresAtMs)
    ? Math.max(0, Math.ceil((chatFeedbackExpiresAtMs - chatClockNow) / 1000))
    : 0;
  const [deviceMenu, setDeviceMenu] = useState<DeviceMenu>(null);
  const mountDeviceMenu = (content: ReactNode): ReactNode => {
    if (typeof document === "undefined") return content;
    // Device panels live under body on every platform, never inside the flex
    // dock. Opening either menu therefore cannot change the width of its group
    // or move the microphone/camera controls.
    return createPortal(content, document.body);
  };
  const [soundboardOpen, setSoundboardOpen] = useState(false);
  const soundboardWrapRef = useRef<HTMLDivElement | null>(null);
  const [recentSoundIds, setRecentSoundIds] = useState<SoundId[]>([]);
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>("none");
  const [backgroundBusy, setBackgroundBusy] = useState(false);
  const [cameraPreviewTrack, setCameraPreviewTrack] = useState<LocalVideoTrack | null>(null);
  const [cameraPreviewBusy, setCameraPreviewBusy] = useState(false);
  const [cameraPreviewError, setCameraPreviewError] = useState("");
  const cameraPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraPreviewTrackRef = useRef<LocalVideoTrack | null>(null);
  const cameraPreviewProcessorRef = useRef<BackgroundProcessorController | null>(null);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [deviceNotice, setDeviceNotice] = useState<MeetingDeviceNotice | null>(null);
  const [participantMediaBusy, setParticipantMediaBusy] = useState<Record<string, boolean>>({});
  const [participantMediaError, setParticipantMediaError] = useState("");
  const deviceNoticeTimerRef = useRef<number | null>(null);
  const [speakerVolume, setSpeakerVolume] = useState(100);
  const [audioProcessing, setAudioProcessing] = useState<AudioProcessingSettings>(DEFAULT_AUDIO_PROCESSING);
  const audioProcessingRef = useRef<AudioProcessingSettings>(DEFAULT_AUDIO_PROCESSING);
  const [cameraQuality, setCameraQuality] = useState<CameraQualityPreset>("balanced");
  const cameraQualityRef = useRef<CameraQualityPreset>("balanced");
  const [displayPreferences, setDisplayPreferences] = useState<MeetingDisplayPreferences>(DEFAULT_MEETING_DISPLAY_PREFERENCES);
  const [displayPreferencesLoaded, setDisplayPreferencesLoaded] = useState(false);
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [activeAudioInput, setActiveAudioInput] = useState("");
  const [activeAudioOutput, setActiveAudioOutput] = useState("");
  const [activeVideoInput, setActiveVideoInput] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isScreenShareStarting, setIsScreenShareStarting] = useState(false);
  const [focusedScreenShareId, setFocusedScreenShareId] = useState<string | null>(null);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const cameraStartAtRef = useRef<number | null>(null);
  const cameraFirstFrameTimeoutRef = useRef<number | null>(null);
  const pendingCameraEffectRef = useRef<BackgroundMode>("none");
  const pendingCameraEffectTimerRef = useRef<number | null>(null);
  const screenShareStartAtRef = useRef<number | null>(null);
  const screenShareFirstFrameTimeoutRef = useRef<number | null>(null);
  const meetingShellRef = useRef<HTMLElement | null>(null);
  const backgroundedWindowDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    left: number;
    top: number;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);
  const controlsHideTimerRef = useRef<number | null>(null);
  const controlsHoveringRef = useRef(false);
  const backgroundProcessorRef = useRef<BackgroundProcessorController | null>(null);
  const processedCameraTrackRef = useRef<LocalVideoTrack | null>(null);
  const lastSoundSentAtRef = useRef(0);

  useEffect(() => {
    preloadMeetingEventSounds();
  }, []);

  useEffect(() => {
    let storedPreferences: MeetingDisplayPreferences | null = null;
    try {
      const stored = window.localStorage.getItem(MEETING_DISPLAY_PREFERENCES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<MeetingDisplayPreferences>;
        storedPreferences = {
          mirrorLocalVideo: typeof parsed.mirrorLocalVideo === "boolean" ? parsed.mirrorLocalVideo : DEFAULT_MEETING_DISPLAY_PREFERENCES.mirrorLocalVideo,
          hideOwnView: typeof parsed.hideOwnView === "boolean" ? parsed.hideOwnView : DEFAULT_MEETING_DISPLAY_PREFERENCES.hideOwnView,
          hideParticipantsWithoutVideo: typeof parsed.hideParticipantsWithoutVideo === "boolean" ? parsed.hideParticipantsWithoutVideo : DEFAULT_MEETING_DISPLAY_PREFERENCES.hideParticipantsWithoutVideo,
          showActiveSpeaker: typeof parsed.showActiveSpeaker === "boolean" ? parsed.showActiveSpeaker : DEFAULT_MEETING_DISPLAY_PREFERENCES.showActiveSpeaker,
        };
      }
    } catch {
      // Invalid or unavailable browser storage must not block a meeting.
    }
    const frame = window.requestAnimationFrame(() => {
      if (storedPreferences) setDisplayPreferences(storedPreferences);
      setDisplayPreferencesLoaded(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!displayPreferencesLoaded) return;
    try {
      window.localStorage.setItem(MEETING_DISPLAY_PREFERENCES_KEY, JSON.stringify(displayPreferences));
    } catch {
      // Preferences remain usable for the current meeting if storage is blocked.
    }
  }, [displayPreferences, displayPreferencesLoaded]);

  const showMeetingReaction = useCallback((identity: string, name: string, emoji: string) => {
    const id = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    setMeetingReactionBursts((current) => [...current.slice(-7), { id, identity, name, emoji }]);
    const timer = window.setTimeout(() => {
      setMeetingReactionBursts((current) => current.filter((reaction) => reaction.id !== id));
      meetingReactionTimersRef.current.delete(id);
    }, 3_200);
    meetingReactionTimersRef.current.set(id, timer);
  }, []);

  useEffect(() => () => {
    meetingReactionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    meetingReactionTimersRef.current.clear();
  }, []);

  const handleMeetingInteraction = useCallback((payload: Uint8Array, participant: Participant | undefined) => {
    if (!participant) return;
    let packet: MeetingInteractionPacket | null = null;
    try {
      packet = JSON.parse(new TextDecoder().decode(payload)) as MeetingInteractionPacket;
    } catch {
      return;
    }
    if (!packet || typeof packet !== "object") return;
    if (packet.type === "reaction") {
      if (typeof packet.emoji !== "string" || !isAllowedMeetingReaction(packet.emoji)) return;
      showMeetingReaction(participant.identity, participant.name || participant.identity, packet.emoji);
      return;
    }
    if (packet.type === "presence"
      && typeof packet.handRaised === "boolean"
      && typeof packet.away === "boolean") {
      setMeetingPresence((current) => ({
        ...current,
        [participant.identity]: { handRaised: packet.handRaised, away: packet.away },
      }));
    }
  }, [showMeetingReaction]);

  const publishMeetingInteraction = useCallback(async (packet: MeetingInteractionPacket) => {
    if (!room || status !== "connected") return false;
    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify(packet)),
        { topic: MEETING_INTERACTION_TOPIC, reliable: true },
      );
      return true;
    } catch {
      setError("No se pudo compartir la interacción con la sala. Comprueba tu conexión.");
      return false;
    }
  }, [room, status]);

  const currentLocalPresence = room ? meetingPresence[room.localParticipant.identity] : undefined;

  const sendMeetingReaction = useCallback(async (emoji: string) => {
    if (!room || !isAllowedMeetingReaction(emoji)) return;
    showMeetingReaction(room.localParticipant.identity, ownDisplayName, emoji);
    await publishMeetingInteraction({ type: "reaction", emoji });
  }, [room, ownDisplayName, publishMeetingInteraction, showMeetingReaction]);

  const toggleMeetingHand = useCallback(async () => {
    if (!room) return;
    const identity = room.localParticipant.identity;
    const previous = meetingPresence[identity] ?? { handRaised: false, away: false };
    const next = { ...previous, handRaised: !previous.handRaised };
    setMeetingPresence((current) => ({ ...current, [identity]: next }));
    await publishMeetingInteraction({ type: "presence", ...next });
  }, [room, meetingPresence, publishMeetingInteraction]);

  const toggleMeetingAway = useCallback(async () => {
    if (!room) return;
    const identity = room.localParticipant.identity;
    const previous = meetingPresence[identity] ?? { handRaised: false, away: false };
    const next = { ...previous, away: !previous.away };
    setMeetingPresence((current) => ({ ...current, [identity]: next }));
    await publishMeetingInteraction({ type: "presence", ...next });
  }, [room, meetingPresence, publishMeetingInteraction]);

  const formatMeetingReaction = useCallback((emoji: string) => (
    MEETING_TONE_EMOJIS.has(emoji)
      ? emoji + MEETING_SKIN_TONES[reactionToneIndex]
      : emoji
  ), [reactionToneIndex]);

  useEffect(() => {
    if (!reactionsOpen) return;
    const dismissOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (reactionPanelRef.current?.contains(target) || reactionTriggerRef.current?.contains(target)) return;
      setReactionsOpen(false);
      setAllReactionsOpen(false);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setReactionsOpen(false);
      setAllReactionsOpen(false);
    };
    document.addEventListener("pointerdown", dismissOnOutsidePointer, true);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOnOutsidePointer, true);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [reactionsOpen]);

  const toggleReactionsPanel = useCallback(() => {
    void playMeetingEventSound("interface-click");
    setReactionsOpen((open) => !open);
    setAllReactionsOpen(false);
    setParticipantsOpen(false);
    setChatOpen(false);
    chatOpenRef.current = false;
    setMobileSheetExpanded(false);
    setMobileSheetDismissing(null);
    setDeviceMenu(null);
    setMoreMenuOpen(false);
    setSoundboardOpen(false);
  }, []);

  const resetMobileMeetingSheetDrag = useCallback(() => {
    const drag = mobileSheetDragRef.current;
    if (drag) {
      drag.panel.classList.remove("is-dragging");
      drag.panel.style.setProperty("--ps-meetings-sheet-drag-y", "0px");
    }
    mobileSheetDragRef.current = null;
  }, []);

  const closeMobileMeetingSheet = useCallback((panel: "participants" | "chat") => {
    if (panel === "participants") setParticipantsOpen(false);
    else {
      setChatOpen(false);
      chatOpenRef.current = false;
    }
    setMobileSheetExpanded(false);
    resetMobileMeetingSheetDrag();
  }, [resetMobileMeetingSheetDrag]);

  const outsideMeetingStateRef = useRef({
    soundboardOpen,
    deviceMenu,
    moreMenuOpen,
    chatOpen,
    participantsOpen,
    closeMobileMeetingSheet,
  });
  useEffect(() => {
    outsideMeetingStateRef.current = {
      soundboardOpen,
      deviceMenu,
      moreMenuOpen,
      chatOpen,
      participantsOpen,
      closeMobileMeetingSheet,
    };
  }, [soundboardOpen, deviceMenu, moreMenuOpen, chatOpen, participantsOpen, closeMobileMeetingSheet]);

  // Dismiss device, sound and More popovers when clicking outside on every
  // platform. A ref keeps the listener current while the dependency tuple
  // stays fixed, including during Next.js Fast Refresh.
  useEffect(() => {
    const handleOutsideMeetingPointer = (event: PointerEvent) => {
      const current = outsideMeetingStateRef.current;
      if (!current.soundboardOpen && current.deviceMenu === null && !current.moreMenuOpen
        && !current.chatOpen && !current.participantsOpen) return;

      const eventPath = typeof event.composedPath === "function" ? event.composedPath() : [];
      const protectedSelectors = [
        ".ps-meetings-sound-wrap",
        ".ps-meetings-device-menu",
        ".ps-meetings-device-chevron",
        ".ps-meetings-more-menu",
        ".ps-meetings-more-wrap",
        ".ps-meetings-chat-panel",
        ".ps-meetings-participants",
        ".ps-meetings-mobile-actions",
        ".community-meeting-mobile-header-actions",
        "[data-meeting-panel]",
        ".ps-meetings-fullscreen-actions > button",
        '.ps-meetings-control-group > button[aria-label*="chat" i]',
        '.ps-meetings-control-group > button[aria-label*="participante" i]',
      ];
      const tappedProtectedArea = eventPath.some((entry) => {
        if (!(entry instanceof Element)) return false;
        return protectedSelectors.some((selector) => entry.matches(selector) || entry.closest(selector));
      });
      if (tappedProtectedArea) return;

      if (current.soundboardOpen) setSoundboardOpen(false);
      if (current.deviceMenu !== null) setDeviceMenu(null);
      if (current.moreMenuOpen) setMoreMenuOpen(false);
      if (current.chatOpen) current.closeMobileMeetingSheet("chat");
      if (current.participantsOpen) current.closeMobileMeetingSheet("participants");
    };

    document.addEventListener("pointerdown", handleOutsideMeetingPointer, true);
    return () => document.removeEventListener("pointerdown", handleOutsideMeetingPointer, true);
  }, [
    soundboardOpen,
    deviceMenu !== null,
    moreMenuOpen || chatOpen || participantsOpen,
    closeMobileMeetingSheet,
  ]);

  const handleMobileSheetPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    const panel = event.currentTarget.parentElement;
    if (!panel) return;
    resetMobileMeetingSheetDrag();
    mobileSheetDragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastAt: performance.now(),
      velocityY: 0,
      panel,
      expanded: mobileSheetExpanded,
      dragging: false,
    };
    panel.classList.add("is-entered");
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      mobileSheetDragRef.current = null;
    }
  }, [mobileSheetExpanded, resetMobileMeetingSheetDrag]);

  const handleMobileSheetPointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = mobileSheetDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaY = event.clientY - drag.startY;
    // A handle gesture is vertical-only. Let taps and horizontal movement pass through.
    if (!drag.dragging) {
      if (deltaY < 4) return;
      drag.dragging = true;
      drag.panel.classList.add("is-entered", "is-dragging");
    }

    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastAt);
    const sampleVelocity = (event.clientY - drag.lastY) / elapsed;
    drag.velocityY = drag.velocityY * 0.65 + sampleVelocity * 0.35;
    drag.lastY = event.clientY;
    drag.lastAt = now;

    // Follow the finger one-to-one; no intermediate parked/snap state.
    const visualDelta = Math.max(0, Math.min(drag.panel.clientHeight + 32, deltaY));
    drag.panel.style.setProperty("--ps-meetings-sheet-drag-y", visualDelta + "px");
    if (event.cancelable) event.preventDefault();
  }, []);

  const handleMobileSheetPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>, panel: "participants" | "chat") => {
    const drag = mobileSheetDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaY = event.clientY - drag.startY;
    const elapsed = Math.max(1, performance.now() - drag.lastAt);
    const velocityY = drag.velocityY * 0.7 + ((event.clientY - drag.lastY) / elapsed) * 0.3;
    const wasDragging = drag.dragging;
    mobileSheetDragRef.current = null;

    if (!wasDragging) {
      drag.panel.classList.remove("is-dragging");
      drag.panel.style.setProperty("--ps-meetings-sheet-drag-y", "0px");
      return;
    }

    const dismissDistance = Math.max(76, Math.min(132, drag.panel.clientHeight * 0.18));
    const dismissByDistance = deltaY >= dismissDistance;
    const dismissByFlick = deltaY > 24 && velocityY >= 0.65;

    drag.panel.classList.remove("is-dragging");
    if (dismissByDistance || dismissByFlick) {
      // Let React close/unmount after the off-screen transition has completed.
      setMobileSheetDismissing(panel);
      setMobileSheetExpanded(false);
      return;
    }

    drag.panel.classList.add("is-entered");
    drag.panel.style.setProperty("--ps-meetings-sheet-drag-y", "0px");
    if (deltaY < -50 || velocityY < -0.45) setMobileSheetExpanded(true);
  }, []);

  const clearDeviceNoticeTimer = useCallback(() => {
    if (deviceNoticeTimerRef.current !== null) {
      window.clearTimeout(deviceNoticeTimerRef.current);
      deviceNoticeTimerRef.current = null;
    }
  }, []);

  const showDeviceNotice = useCallback((notice: MeetingDeviceNotice) => {
    clearDeviceNoticeTimer();
    setDeviceNotice(notice);
    deviceNoticeTimerRef.current = window.setTimeout(() => {
      setDeviceNotice(null);
      deviceNoticeTimerRef.current = null;
    }, 5_000);
  }, [clearDeviceNoticeTimer]);

  useEffect(() => () => clearDeviceNoticeTimer(), [clearDeviceNoticeTimer]);

  useEffect(() => {
    if (!mediaPermissionDialog) return;
    const handlePermissionDialogKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMediaPermissionDialog(null);
    };
    window.addEventListener("keydown", handlePermissionDialogKeydown);
    return () => window.removeEventListener("keydown", handlePermissionDialogKeydown);
  }, [mediaPermissionDialog]);

  useEffect(() => {
    if (!error || !/micrófono|entrada de audio|captura de audio/i.test(error)) return;
    const handleDeviceErrorKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setError("");
    };
    window.addEventListener("keydown", handleDeviceErrorKeydown);
    return () => window.removeEventListener("keydown", handleDeviceErrorKeydown);
  }, [error]);

  const clearControlsHideTimer = useCallback(() => {
    if (controlsHideTimerRef.current !== null) {
      window.clearTimeout(controlsHideTimerRef.current);
      controlsHideTimerRef.current = null;
    }
  }, []);

  const scheduleControlsHide = useCallback(() => {
    clearControlsHideTimer();
    if (status !== "connected" && status !== "reconnecting") return;
    if (typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches) {
      setControlsVisible(true);
      return;
    }
    if (controlsHoveringRef.current || deviceMenu || soundboardOpen || moreMenuOpen || reactionsOpen) {
      setControlsVisible(true);
      return;
    }
    controlsHideTimerRef.current = window.setTimeout(() => {
      if (!controlsHoveringRef.current) setControlsVisible(false);
      controlsHideTimerRef.current = null;
    }, MEETING_CONTROLS_IDLE_MS);
  }, [clearControlsHideTimer, status, deviceMenu, soundboardOpen, moreMenuOpen, reactionsOpen]);

  const revealMeetingControls = useCallback(() => {
    setControlsVisible(true);
    scheduleControlsHide();
  }, [scheduleControlsHide]);

  const handleMeetingSurfacePointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const isTouchLayout = window.matchMedia("(hover: none), (pointer: coarse), (max-width: 760px)").matches;
    if (!isTouchLayout) {
      revealMeetingControls();
      return;
    }

    const target = event.target;
    if (target instanceof Element) {
      const protectedSurface = target.closest([
        ".ps-meetings-controlbar",
        ".ps-meetings-device-menu",
        ".ps-meetings-sound-menu",
        ".ps-meetings-more-menu",
        ".ps-meetings-reaction-panel",
        ".ps-meetings-chat-panel",
        ".ps-meetings-participants",
        ".ps-meetings-mobile-sheet-backdrop",
        ".ps-meetings-mobile-actions",
        ".community-meeting-mobile-header-actions",
        ".ps-meetings-fullscreen-actions",
        "[data-meeting-panel]",
      ].join(","));
      if (protectedSurface) return;
    }

    // A tap that dismisses an open panel must not also toggle the control dock.
    if (reactionsOpen || deviceMenu !== null || soundboardOpen || moreMenuOpen || chatOpen || participantsOpen) return;

    clearControlsHideTimer();
    setControlsVisible((visible) => !visible);
  }, [
    clearControlsHideTimer,
    revealMeetingControls,
    reactionsOpen,
    deviceMenu,
    soundboardOpen,
    moreMenuOpen,
    chatOpen,
    participantsOpen,
  ]);

  const handleBackgroundedWindowPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (!isBackgrounded || isFullscreen || event.button !== 0
      || window.matchMedia("(max-width: 760px), (pointer: coarse)").matches) return;
    const target = event.target;
    // The return action must remain a normal button, never a drag handle.
    if (target instanceof Element && target.closest("button")) return;
    const shell = meetingShellRef.current;
    if (!shell) return;
    const rect = shell.getBoundingClientRect();
    backgroundedWindowDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; the header's pointer events still work without it.
    }
  }, [isBackgrounded, isFullscreen]);

  const handleBackgroundedWindowPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const drag = backgroundedWindowDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 3) return;
    drag.moved = true;
    const shell = meetingShellRef.current;
    if (!shell) return;
    const maxLeft = Math.max(8, window.innerWidth - drag.width - 8);
    const maxTop = Math.max(8, window.innerHeight - drag.height - 8);
    const left = Math.min(maxLeft, Math.max(8, drag.left + deltaX));
    const top = Math.min(maxTop, Math.max(8, drag.top + deltaY));
    shell.style.setProperty("right", "auto", "important");
    shell.style.setProperty("bottom", "auto", "important");
    shell.style.setProperty("left", Math.round(left) + "px", "important");
    shell.style.setProperty("top", Math.round(top) + "px", "important");
    event.preventDefault();
  }, []);

  const handleBackgroundedWindowPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const drag = backgroundedWindowDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    backgroundedWindowDragRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // The pointer may already have been released by the browser.
    }
  }, []);

  useEffect(() => {
    if (isBackgrounded) return;
    backgroundedWindowDragRef.current = null;
    const shell = meetingShellRef.current;
    if (!shell) return;
    ["left", "top", "right", "bottom"].forEach((property) => shell.style.removeProperty(property));
  }, [isBackgrounded]);

  const handleControlbarPointerEnter = useCallback(() => {
    controlsHoveringRef.current = true;
    clearControlsHideTimer();
    setControlsVisible(true);
  }, [clearControlsHideTimer]);

  const handleControlbarPointerLeave = useCallback(() => {
    controlsHoveringRef.current = false;
    scheduleControlsHide();
  }, [scheduleControlsHide]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (status === "connected" || status === "reconnecting") {
        setControlsVisible(true);
        scheduleControlsHide();
      } else {
        clearControlsHideTimer();
        setControlsVisible(true);
      }
    });
    return () => {
      window.cancelAnimationFrame(frame);
      clearControlsHideTimer();
    };
  }, [status, scheduleControlsHide, clearControlsHideTimer]);

  const mountedRef = useRef(true);
  const connectAttemptRef = useRef(0);
  const connectionInFlightRef = useRef(false);
  const participantSoundsReadyRef = useRef(false);
  // Do not classify the room's initial participant sync as live arrivals.
  // This flips only after Room.connect() has completed successfully.
  const initialParticipantSyncCompletedRef = useRef(false);
  const knownParticipantIdentitiesRef = useRef(new Set<string>());
  const previousChannelIdRef = useRef(channelId);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      connectAttemptRef.current += 1;
      connectionInFlightRef.current = false;
      participantSoundsReadyRef.current = false;
      initialParticipantSyncCompletedRef.current = false;
      knownParticipantIdentitiesRef.current.clear();
      if (screenShareFirstFrameTimeoutRef.current !== null) {
        window.clearTimeout(screenShareFirstFrameTimeoutRef.current);
        screenShareFirstFrameTimeoutRef.current = null;
      }
      screenShareStartAtRef.current = null;
      const currentRoom = roomRef.current;
      roomRef.current = null;
      if (currentRoom) void disconnectRoomSafely(currentRoom);
    };
  }, [disconnectRoomSafely]);

  const refreshRoom = useCallback(() => {
    if (mountedRef.current) setRoomRevision((value) => value + 1);
  }, []);

  const setParticipantMedia = useCallback(async (
    targetUserId: string,
    media: "microphone" | "camera",
    enabled: boolean,
  ) => {
    const sessionId = meetingSessionIdRef.current;
    if (!room || !sessionId || permissions?.canModerateParticipants !== true
      || targetUserId === room.localParticipant.identity) return;

    const actionKey = targetUserId + ":" + media;
    setParticipantMediaBusy((current) => ({ ...current, [actionKey]: true }));
    setParticipantMediaError("");
    try {
      const response = await fetch("/api/community/meetings/participant-media", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          target_user_id: targetUserId,
          media,
          enabled,
        }),
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(payload?.error || "No se pudo cambiar el dispositivo del participante.");
      }
      refreshRoom();
    } catch (cause) {
      setParticipantMediaError(cause instanceof Error
        ? cause.message
        : "No se pudo cambiar el dispositivo del participante.");
    } finally {
      setParticipantMediaBusy((current) => {
        const next = { ...current };
        delete next[actionKey];
        return next;
      });
    }
  }, [room, permissions?.canModerateParticipants, refreshRoom]);

  const handleMediaPermissionFailure = useCallback(async (target: MediaPermissionTarget, cause: unknown) => {
    if (!isBrowserMediaPermissionDenied(cause)) return false;
    const permissionState = await getBrowserMediaPermissionState(target);
    if (permissionState === "denied" || permissionState === "prompt") {
      setError("");
      setMediaPermissionHint(permissionState === "denied"
        ? "Chrome o Windows rechazó la apertura del dispositivo. Como el permiso de localhost puede aparecer como permitido, no lo cambies a permanente: comprueba que Windows permita el acceso al " + (target === "microphone" ? "micrófono" : "cámara") + " y que ninguna otra aplicación esté ocupándolo. Después pulsa «Solicitar una vez»."
        : "Pulsa «Reintentar». PeakScore solicitará el acceso directamente a Chrome y podrás aceptar el permiso desde el aviso del navegador.");
      setMediaPermissionDialog(target);
    } else {
      setMediaPermissionDialog(null);
      setMediaPermissionHint("");
      setError(mediaDeviceFailureMessage(target, cause, permissionState));
    }
    return true;
  }, []);

  const updateScreenShareReservation = useCallback(async (
    action: "claim" | "release",
    sessionId = meetingSessionIdRef.current,
  ) => {
    if (!sessionId) throw new Error("La sesión de reunión ya no está disponible.");
    const response = await fetch("/api/community/meetings/screen-share", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, action }),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) throw new Error(payload?.error || "No se pudo reservar la pantalla compartida.");
    return payload;
  }, []);

  const releaseScreenShareReservation = useCallback(async (sessionId = meetingSessionIdRef.current) => {
    if (!sessionId) return;
    try {
      await updateScreenShareReservation("release", sessionId);
    } catch {
      // An abandoned reservation is reclaimed only after the server verifies LiveKit.
    }
  }, [updateScreenShareReservation]);

  const applyAudioProcessing = useCallback(async (requestedSettings: AudioProcessingSettings) => {
    const previousSettings = audioProcessingRef.current;
    const supported = typeof navigator !== "undefined" && navigator.mediaDevices?.getSupportedConstraints
      ? navigator.mediaDevices.getSupportedConstraints()
      : null;
    const nextApplied = { ...requestedSettings };
    const constraints: Partial<AudioProcessingSettings> = {};
    let unsupportedSetting = false;
    (Object.keys(requestedSettings) as Array<keyof AudioProcessingSettings>).forEach((key) => {
      if (supported && supported[key] !== true) {
        nextApplied[key] = previousSettings[key];
        unsupportedSetting = true;
      } else {
        constraints[key] = requestedSettings[key];
      }
    });
    const audioTrack = room?.localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack;
    try {
      const nextSettings: Partial<AudioProcessingSettings> = constraints;
      if (room && audioTrack && room.localParticipant.isMicrophoneEnabled && Object.keys(nextSettings).length > 0) {
        await audioTrack.applyConstraints(nextSettings);
      }
      audioProcessingRef.current = nextApplied;
      setAudioProcessing(nextApplied);
      if (unsupportedSetting) setError("Este navegador o dispositivo no admite uno de los filtros seleccionados. Los demás ajustes compatibles sí se aplicaron.");
      refreshRoom();
    } catch {
      audioProcessingRef.current = previousSettings;
      setAudioProcessing(previousSettings);
      setError("No se pudo aplicar el procesamiento solicitado. Se conservaron los ajustes anteriores del micrófono.");
    }
  }, [room, refreshRoom]);

  const applyCameraQuality = useCallback(async (preset: CameraQualityPreset) => {
    const previousPreset = cameraQualityRef.current;
    cameraQualityRef.current = preset;
    setCameraQuality(preset);
    const cameraTrack = room?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
    const previewTrack = cameraPreviewTrackRef.current;
    const liveCameraEnabled = Boolean(room?.localParticipant.isCameraEnabled);
    if ((!cameraTrack || !liveCameraEnabled) && !previewTrack) return;
    try {
      if (cameraTrack && liveCameraEnabled) {
        await cameraTrack.restartTrack({ resolution: CAMERA_CAPTURE_PRESETS[preset].resolution });
      }
      if (previewTrack) {
        await previewTrack.restartTrack({ resolution: CAMERA_CAPTURE_PRESETS[preset].resolution });
      }
      refreshRoom();
    } catch {
      cameraQualityRef.current = previousPreset;
      setCameraQuality(previousPreset);
      setError("No se pudo cambiar la calidad de la cámara. Vuelve a intentarlo con otra resolución.");
    }
  }, [room, refreshRoom]);

  const connect = useCallback(async () => {
    if (roomRef.current || connectionInFlightRef.current) return;
    connectionInFlightRef.current = true;
    const attemptId = ++connectAttemptRef.current;
    const isCurrentAttempt = () =>
      mountedRef.current && connectAttemptRef.current === attemptId;
    let connectingRoom: Room | null = null;
    setStatus("connecting");
    setConnectionConfirmed(false);
    setHasLeftMeeting(false);
    setError("");
    participantSoundsReadyRef.current = false;
    initialParticipantSyncCompletedRef.current = false;
    knownParticipantIdentitiesRef.current.clear();

    let connectionFailureMessage = "No pudimos conectar con la sala. Comprueba tu conexión e inténtalo de nuevo.";
    try {
      const joinResult = await consumeMeetingJoinToken(channelId);
      const payload = joinResult.payload;
      if (!joinResult.ok || !payload?.success || !payload.url || !payload.token || !payload.permissions || !payload.sessionId) {
        // The browser's offline state must win over a stale 401/auth payload.
        // Supabase can report a missing session when its auth refresh cannot reach
        // the network; that does not mean the signed-in user was actually logged out.
        const browserIsOffline = typeof navigator !== "undefined" && navigator.onLine === false;
        const networkIsUnavailable = browserIsOffline
          || joinResult.status === 0
          || payload?.code === "COMMUNITY_NETWORK_UNAVAILABLE";
        connectionFailureMessage = networkIsUnavailable
          ? "No hay conexión a Internet. Comprueba tu conexión e inténtalo de nuevo."
          : payload?.error || (
              payload?.code === "LIVEKIT_ENV_MISSING"
                ? "Faltan las credenciales de LiveKit en .env.local. Reinicia Next.js después de guardarlas."
                : "No se pudo preparar el acceso a la sala. Revisa la configuración de Meetings."
            );
        throw new Error("MEETING_CONNECTION_UNAVAILABLE");
      }
      if (!isCurrentAttempt()) return;
      meetingSessionIdRef.current = payload.sessionId;
      setMeetingSessionId(payload.sessionId);
      setChatMessages([]);
      setChatUnread(0);
      setChatMuted(false);
      chatHistoryLoadedRef.current = false;

      participantSoundsReadyRef.current = false;
      knownParticipantIdentitiesRef.current = new Set<string>();
      connectingRoom = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { resolution: CAMERA_CAPTURE_PRESETS[cameraQualityRef.current].resolution },
        audioCaptureDefaults: audioProcessingRef.current,
      });
      roomRef.current = connectingRoom;
      const activeRoom = connectingRoom;
      const handleDisconnected = () => {
        participantSoundsReadyRef.current = false;
        initialParticipantSyncCompletedRef.current = false;
        knownParticipantIdentitiesRef.current.clear();
        if (roomRef.current !== activeRoom) return;
        roomRef.current = null;
        if (mountedRef.current) {
          setRoom(null);
          setPermissions(undefined);
          setStatus("idle");
          const disconnectMessage = "Se perdió la conexión con la sala. Comprueba tu conexión a Internet e inténtalo de nuevo.";
          setError(disconnectMessage);
          onConnectionFailed?.(disconnectMessage);
          refreshRoom();
        }
      };
      activeRoom
        .on(RoomEvent.TrackSubscribed, refreshRoom)
        .on(RoomEvent.TrackUnsubscribed, refreshRoom)
        .on(RoomEvent.TrackMuted, refreshRoom)
        .on(RoomEvent.TrackUnmuted, refreshRoom)
        .on(RoomEvent.TrackPublished, refreshRoom)
        .on(RoomEvent.TrackUnpublished, refreshRoom)
        .on(RoomEvent.LocalTrackPublished, (publication) => {
          if (publication.source === Track.Source.ScreenShare) {
            const startedAt = screenShareStartAtRef.current;
            if (startedAt !== null && process.env.NODE_ENV !== "production") {
              console.info("[PeakScore Meetings] Screen share published", {
                clickToPublishMs: Math.round(performance.now() - startedAt),
              });
            }
            // Keep the watchdog active until VideoSurface confirms decoded pixels.
            setIsScreenShareStarting(true);
          }
          refreshRoom();
        })
        .on(RoomEvent.LocalTrackUnpublished, (publication) => {
          if (publication.source === Track.Source.ScreenShare) {
            setIsScreenShareStarting(false);
            screenShareStartAtRef.current = null;
            if (screenShareFirstFrameTimeoutRef.current !== null) {
              window.clearTimeout(screenShareFirstFrameTimeoutRef.current);
              screenShareFirstFrameTimeoutRef.current = null;
            }
            void releaseScreenShareReservation();
          }
          refreshRoom();
        })
        .on(RoomEvent.ParticipantConnected, (participant) => {
          const isNewParticipant = !knownParticipantIdentitiesRef.current.has(participant.identity);
          knownParticipantIdentitiesRef.current.add(participant.identity);
          if (!participant.isLocal && isNewParticipant && participantSoundsReadyRef.current) {
            void playMeetingEventSound("member-join");
          }
          refreshRoom();
        })
        .on(RoomEvent.ParticipantDisconnected, (participant) => {
          const wasKnownParticipant = knownParticipantIdentitiesRef.current.delete(participant.identity);
          if (!participant.isLocal && wasKnownParticipant && participantSoundsReadyRef.current) {
            void playMeetingEventSound("member-leave");
          }
          setMeetingPresence((current) => {
            if (!current[participant.identity]) return current;
            const next = { ...current };
            delete next[participant.identity];
            return next;
          });
          setMeetingReactionBursts((current) => current.filter((reaction) => reaction.identity !== participant.identity));
          refreshRoom();
        })
        .on(RoomEvent.ActiveSpeakersChanged, refreshRoom)
        .on(RoomEvent.ConnectionQualityChanged, refreshRoom)
        .on(RoomEvent.ParticipantNameChanged, refreshRoom)
        .on(RoomEvent.ParticipantMetadataChanged, refreshRoom)
        .on(RoomEvent.ParticipantAttributesChanged, refreshRoom)
        .on(RoomEvent.ParticipantPermissionsChanged, refreshRoom)
        .on(RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
          if (topic === MEETING_SOUNDBOARD_TOPIC) {
            const soundId = new TextDecoder().decode(payload);
            if (!isSoundId(soundId)) return;
            void playPeakScoreSound(soundId, 1).catch(() => {
              if (mountedRef.current) setAudioUnlocked(false);
            });
            return;
          }
          if (topic === MEETING_INTERACTION_TOPIC) handleMeetingInteraction(payload, participant);
        })
        .on(RoomEvent.AudioPlaybackStatusChanged, () => {
          if (!isCurrentAttempt()) return;
          setAudioUnlocked(activeRoom.canPlaybackAudio);
        })
        .on(RoomEvent.ConnectionStateChanged, (connectionState) => {
          if (!isCurrentAttempt()) return;
          if (connectionState === ConnectionState.Reconnecting) {
            participantSoundsReadyRef.current = false;
            setStatus("reconnecting");
          } else if (
            connectionState === ConnectionState.Connected
            && initialParticipantSyncCompletedRef.current
          ) {
            // After a reconnect, take a fresh baseline before announcing arrivals.
            // During the very first connect, Room.connect() below owns that baseline.
            knownParticipantIdentitiesRef.current = new Set(
              Array.from(activeRoom.remoteParticipants.values()).map((participant) => participant.identity),
            );
            participantSoundsReadyRef.current = true;
          }
          refreshRoom();
        })
        .on(RoomEvent.Disconnected, handleDisconnected);

      // prepareConnection must be in flight before the click whenever possible.
      // Keep it as a best-effort warmup; do not await it before starting connect.
      const prepareStartedAt = Date.now();
      let prepareDurationMs: number | null = null;
      const preparePromise = activeRoom.prepareConnection(payload.url, payload.token)
        .catch(() => undefined)
        .finally(() => {
          prepareDurationMs = Date.now() - prepareStartedAt;
        });
      if (!isCurrentAttempt() || roomRef.current !== activeRoom) {
        await disconnectRoomSafely(activeRoom);
        return;
      }

      const liveKitConnectStartedAt = Date.now();
      // Start the LiveKit handshake immediately; DNS/TLS preparation runs in parallel.
      await activeRoom.connect(payload.url, payload.token, { autoSubscribe: true });
      void preparePromise;

      // Mark the room ready only after LiveKit has completed its first participant
      // sync. Any ParticipantConnected events emitted during initial hydration are
      // included in this baseline and must not sound as if those people just arrived.
      knownParticipantIdentitiesRef.current = new Set(
        Array.from(activeRoom.remoteParticipants.values()).map((participant) => participant.identity),
      );
      initialParticipantSyncCompletedRef.current = true;
      participantSoundsReadyRef.current = true;

      const liveKitConnectDurationMs = Date.now() - liveKitConnectStartedAt;
      if (!isCurrentAttempt() || roomRef.current !== activeRoom) {
        await disconnectRoomSafely(activeRoom);
        return;
      }

      setRoom(activeRoom);
      setPermissions(payload.permissions);
      setConnectionConfirmed(true);
      setStatus("connected");
      setAudioUnlocked(false);
      // Only replace the lobby once LiveKit has confirmed the room connection.
      onRoomConnected?.();
      if (process.env.NODE_ENV !== "production") {
        console.info("[PeakScore Meetings] Join timing", {
          clickToConnectedMs: Date.now() - joinResult.startedAt,
          tokenRequestMs: joinResult.durationMs,
          prepareConnectionMs: prepareDurationMs,
          liveKitConnectMs: liveKitConnectDurationMs,
        });
      }
      refreshRoom();
    } catch {
      if (connectingRoom) {
        if (roomRef.current === connectingRoom) roomRef.current = null;
        await disconnectRoomSafely(connectingRoom);
      }
      if (isCurrentAttempt()) {
        const failedSessionId = meetingSessionIdRef.current;
        meetingSessionIdRef.current = null;
        setMeetingSessionId(null);
        chatHistoryLoadedRef.current = false;
        setChatMessages([]);
        setStatus("idle");
        setError(connectionFailureMessage);
        onConnectionFailed?.(connectionFailureMessage);
        if (failedSessionId) {
          void fetch("/api/community/meetings/chat", {
            method: "DELETE",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session_id: failedSessionId }),
          }).catch(() => undefined);
        }
      }
    } finally {
      if (connectAttemptRef.current === attemptId) {
        connectionInFlightRef.current = false;
      }
    }
  }, [channelId, refreshRoom, handleMeetingInteraction, disconnectRoomSafely, releaseScreenShareReservation, onRoomConnected, onConnectionFailed]);

  // Enter the selected voice/stage channel as soon as its room component mounts.
  // Microphone and camera remain disabled until the user explicitly enables them.
  useEffect(() => {
    if (!channelId) return;
    // The room code and auth token are prefetched from the lobby. Start LiveKit
    // as soon as this component mounts; do not spend an extra animation frame.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Mounting this room intentionally starts its LiveKit session immediately.
    void connect();
  }, [channelId, connect]);

  const disconnect = useCallback(async () => {
    connectAttemptRef.current += 1;
    connectionInFlightRef.current = false;
    // Prevent room teardown from sounding like every remote participant left.
    participantSoundsReadyRef.current = false;
    initialParticipantSyncCompletedRef.current = false;
    knownParticipantIdentitiesRef.current.clear();
    const currentRoom = roomRef.current;
    const closingSessionId = meetingSessionIdRef.current;
    meetingSessionIdRef.current = null;
    setMeetingSessionId(null);
    chatHistoryLoadedRef.current = false;
    setChatMessages([]);
    setChatDraft("");
    setChatUnread(0);
    setChatOpen(false);
    chatOpenRef.current = false;
    setReactionsOpen(false);
    setAllReactionsOpen(false);
    setParticipantsOpen(false);
    setMobileSheetExpanded(false);
    setMeetingPresence({});
    setMeetingReactionBursts([]);
    meetingReactionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    meetingReactionTimersRef.current.clear();
    setChatMuted(false);
    roomRef.current = null;
    setRoom(null);
    setPermissions(undefined);
    setStatus("idle");
    setBusyControl(null);
    setDeviceMenu(null);
    setSoundboardOpen(false);
    setMoreMenuOpen(false);
    backgroundProcessorRef.current = null;
    processedCameraTrackRef.current = null;
    if (currentRoom) await disconnectRoomSafely(currentRoom);
    if (closingSessionId) {
      await releaseScreenShareReservation(closingSessionId);
      void fetch("/api/community/meetings/chat", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: closingSessionId }),
      }).catch(() => undefined);
    }
  }, [disconnectRoomSafely, releaseScreenShareReservation]);

  const leaveMeeting = useCallback(() => {
    primeMeetingEventSoundsForUserGesture();
    void playMeetingEventSound("member-leave");
    // Start teardown immediately, then return the parent to the blue voice lobby.
    void disconnect();
    if (onReturnToLobby) {
      setHasLeftMeeting(false);
      onReturnToLobby();
    } else {
      setHasLeftMeeting(true);
    }
  }, [disconnect, onReturnToLobby]);

  useEffect(() => {
    if (previousChannelIdRef.current === channelId) return;
    previousChannelIdRef.current = channelId;
    void disconnect();
  }, [channelId, disconnect]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  // LiveKit mutates participant collections in place. Rebuild these projections
  // only when room events bump roomRevision, not when a menu or sheet is toggled.
  const participants = useMemo(
    () => room ? [room.localParticipant, ...Array.from(room.remoteParticipants.values())] : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- LiveKit mutates participant maps in place; roomRevision is the explicit invalidation signal.
    [room, roomRevision],
  );

  const publishedTracks = useMemo<PublishedTrack[]>(
    () => participants.flatMap((participant) =>
      participant.getTrackPublications().flatMap((publication) => {
        const track = publication.track;
        if (!track) return [];
        return [{
          id: publication.trackSid,
          track,
          source: publication.source,
          participant,
          isLocal: participant.isLocal,
        }];
      }),
    ),
    [participants],
  );

  const screenShare = useMemo(
    () => publishedTracks.find((item) => item.source === Track.Source.ScreenShare && item.track.kind === Track.Kind.Video),
    [publishedTracks],
  );
  const screenShareFocused = Boolean(screenShare && focusedScreenShareId === screenShare.id);
  const cameraTracks = useMemo(
    () => publishedTracks.filter((item) =>
      item.source === Track.Source.Camera
      && item.track.kind === Track.Kind.Video
      && item.participant.isCameraEnabled
      && !item.track.isMuted
    ),
    [publishedTracks],
  );
  const remoteAudioTracks = useMemo(
    () => publishedTracks.filter((item) => !item.isLocal && item.track.kind === Track.Kind.Audio),
    [publishedTracks],
  );
  const galleryParticipants = useMemo(
    () => participants.filter((participant) => {
      // The minimized desktop dock is a personal self-view, not a second
      // participant gallery. Keep the local profile visible regardless of
      // personal gallery filters while the full room still honours them.
      if (isBackgrounded) return participant.isLocal;
      if (displayPreferences.hideOwnView && participant.isLocal) return false;
      if (displayPreferences.hideParticipantsWithoutVideo && !cameraTracks.some((item) => item.participant.identity === participant.identity)) return false;
      return true;
    }),
    [participants, isBackgrounded, displayPreferences.hideOwnView, displayPreferences.hideParticipantsWithoutVideo, cameraTracks],
  );

  // The floating dock always uses the single-profile composition.
  const galleryLayout = useMemo(() => (
    isBackgrounded
      ? "is-single"
      : participants.length <= 1
        ? (galleryParticipants.length <= 1 ? "is-single" : "is-small-group")
        : participants.length <= 4
          ? (galleryParticipants.length <= 1 ? "is-single" : "is-small-group")
          : participants.length <= 9
            ? (galleryParticipants.length <= 4 ? "is-small-group" : "is-gallery")
            : (galleryParticipants.length <= 4 ? "is-small-group" : galleryParticipants.length <= 9 ? "is-gallery" : "is-large-gallery")
  ), [isBackgrounded, participants.length, galleryParticipants.length]);


  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (!chatOpen) return;
    const frame = window.requestAnimationFrame(() => setChatUnread(0));
    return () => window.cancelAnimationFrame(frame);
  }, [chatOpen]);

  useEffect(() => {
    chatHistoryLoadedRef.current = false;
    const frame = window.requestAnimationFrame(() => {
      setChatMessages([]);
      setChatFeedback(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [channelId]);

  // Subscribe immediately for unread counts, but do not download history until
  // the member opens the chat panel. This keeps room connection startup lighter.
  useEffect(() => {
    if (!meetingSessionId) return;
    let active = true;
    const addMessage = (message: MeetingChatMessage) => {
      if (!active) return;
      setChatMessages((current) => mergeMeetingChatMessage(current, message));
    };

    const historyChannel = supabase.channel("peakscore-meeting-chat-" + meetingSessionId);
    historyChannel
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "community_meeting_messages",
        filter: "session_id=eq." + meetingSessionId,
      }, async (event) => {
        const row = event.new as {
          id?: unknown;
          author_id?: unknown;
          body?: unknown;
          created_at?: unknown;
          session_id?: unknown;
        };
        if (
          row.session_id !== meetingSessionId
          || typeof row.id !== "string"
          || typeof row.author_id !== "string"
          || typeof row.body !== "string"
          || typeof row.created_at !== "string"
        ) return;

        const currentRoom = roomRef.current;
        const localId = currentRoom?.localParticipant.identity ?? "";
        const liveParticipant = currentRoom
          ? [currentRoom.localParticipant, ...Array.from(currentRoom.remoteParticipants.values())]
              .find((participant) => participant.identity === row.author_id)
          : undefined;
        let authorName = liveParticipant?.isLocal
          ? ownDisplayName
          : liveParticipant?.name || "Miembro";
        let avatarUrl = liveParticipant?.isLocal
          ? (ownAvatarUrl || DEFAULT_MEETING_AVATAR)
          : liveParticipant ? participantAvatarUrl(liveParticipant) : null;

        if (!liveParticipant && row.author_id !== localId) {
          const { data: profile } = await supabase
            .from("community_member_profiles")
            .select("display_name,avatar_path")
            .eq("user_id", row.author_id)
            .maybeSingle();
          if (profile?.display_name) authorName = profile.display_name;
          if (profile?.avatar_path) {
            avatarUrl = supabase.storage
              .from("community-profile-avatars")
              .getPublicUrl(profile.avatar_path).data.publicUrl;
          }
        }
        if (!active) return;

        addMessage({
          id: row.id,
          author_id: row.author_id,
          body: row.body,
          created_at: row.created_at,
          author_name: authorName,
          avatar_url: avatarUrl || (row.author_id === localId ? (ownAvatarUrl || DEFAULT_MEETING_AVATAR) : DEFAULT_MEETING_AVATAR),
        });
        if (row.author_id !== localId && !chatOpenRef.current) {
          setChatUnread((count) => Math.min(99, count + 1));
        }
      })
      .on("postgres_changes", {
        event: "DELETE",
        schema: "public",
        table: "community_meeting_messages",
      }, (event) => {
        const oldRow = event.old as { id?: unknown; session_id?: unknown };
        if (typeof oldRow.id !== "string") return;
        setChatMessages((current) => current.filter((message) => message.id !== oldRow.id));
      })
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(historyChannel);
    };
  }, [meetingSessionId, ownDisplayName, ownAvatarUrl]);

  useEffect(() => {
    if (!chatFeedbackExpiresAt || !Number.isFinite(chatFeedbackExpiresAtMs)) return;
    const tick = () => {
      const now = Date.now();
      setChatClockNow(now);
      if (chatFeedbackExpiresAtMs <= now) {
        setChatMuted(false);
        setChatFeedback({
          tone: "success",
          title: "Silencio finalizado",
          message: "El temporizador terminó. Ya puedes volver a escribir en esta sala.",
        });
      }
    };
    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [chatFeedbackExpiresAt, chatFeedbackExpiresAtMs]);

  useEffect(() => {
    if (!chatOpen || !meetingSessionId || chatHistoryLoadedRef.current) return;
    let active = true;
    setChatFeedback(null);

    const loadChatHistory = async () => {
      const response = await fetch(
        "/api/community/meetings/chat?session_id=" + encodeURIComponent(meetingSessionId),
        { credentials: "same-origin", cache: "no-store" },
      );
      const payload = await response.json().catch(() => null) as {
        messages?: MeetingChatMessage[];
        restriction?: { code?: string; expires_at?: string | null } | null;
      } | null;
      if (!active) return;
      if (!response.ok || !payload?.messages) {
        setChatFeedback({
          tone: "error",
          title: "No se pudo cargar la conversación",
          message: "El historial no está disponible ahora. Cierra y vuelve a abrir el chat para intentarlo de nuevo.",
        });
        return;
      }
      setChatMessages((current) => {
        const merged = [...current];
        payload.messages!.forEach((message) => {
          if (!merged.some((item) => item.id === message.id)) merged.push(message);
        });
        return merged.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).slice(-60);
      });
      setChatMuted(Boolean(payload.restriction));
      if (payload.restriction) {
        const isTimeout = payload.restriction.code === "COMMUNITY_TIMEOUT_ACTIVE";
        setChatFeedback({
          tone: "timeout",
          title: isTimeout ? "Silencio temporal activo" : "Acceso al chat restringido",
          message: isTimeout
            ? "Tu participación está pausada hasta que finalice el temporizador."
            : "No puedes enviar mensajes en esta sala mientras siga activa la restricción.",
          expiresAt: payload.restriction.expires_at ?? null,
        });
      }
      chatHistoryLoadedRef.current = true;
    };

    void loadChatHistory().catch(() => {
      if (!active) return;
      setChatFeedback({
        tone: "error",
        title: "No se pudo cargar la conversación",
        message: "Comprueba tu conexión e inténtalo de nuevo.",
      });
    });
    return () => { active = false; };
  }, [chatOpen, meetingSessionId]);

  // Keep the conversation pinned to the latest message, like a live-stream chat.
  // Scroll the history container itself (not scrollIntoView, which can move the whole page).
  useEffect(() => {
    if (!chatOpen) return;
    const frame = window.requestAnimationFrame(() => {
      const history = chatHistoryRef.current;
      if (!history) return;
      history.scrollTop = history.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [chatOpen, chatMessages]);

  const sendMeetingChat = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = chatDraft.trim();
    if (!body || !meetingSessionId || chatMuted || chatSendingRef.current) return;
    chatSendingRef.current = true;
    setChatSending(true);
    const optimisticId = "pending:" + window.crypto.randomUUID();
    const optimisticMessage: MeetingChatMessage = {
      id: optimisticId,
      author_id: room?.localParticipant.identity ?? "local",
      body,
      created_at: new Date().toISOString(),
      author_name: ownDisplayName,
      avatar_url: ownAvatarUrl || DEFAULT_MEETING_AVATAR,
      pending: true,
    };
    setChatFeedback(null);
    setChatMessages((current) => mergeMeetingChatMessage(current, optimisticMessage));
    setChatDraft("");
    try {
      const response = await fetch("/api/community/meetings/chat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: meetingSessionId, body }),
      });
      const payload = await response.json().catch(() => null) as {
        message?: MeetingChatMessage;
        code?: string;
        error?: string;
        restriction?: { expires_at?: string | null };
        moderation?: {
          bot?: string;
          recorded?: boolean;
          category?: string | null;
          severity?: "moderate" | "high";
          warning_count?: number | null;
          warning_limit?: number;
          timeout_applied?: boolean;
          duration_minutes?: number | null;
          expires_at?: string | null;
        };
      } | null;
      if (!response.ok || !payload?.message) {
        setChatMessages((current) => current.filter((message) => message.id !== optimisticId));
        setChatDraft(body);
        if (response.status === 503 && /revisi[oó]n de seguridad/i.test(payload?.error ?? "")) {
          setChatFeedback({
            tone: "error",
            title: "La revisión está temporalmente indisponible",
            message: "Tu mensaje no se publicó porque no pudimos completar la comprobación de seguridad. Espera un momento antes de volver a intentarlo; este error técnico no cuenta como una falta.",
          });
        } else if (response.status === 423) {
          const moderation = payload?.moderation;
          const isAutomatedTimeout = moderation?.timeout_applied === true;
          setChatMuted(true);
          setChatFeedback({
            tone: "timeout",
            title: isAutomatedTimeout ? "Silencio temporal aplicado" : "Silencio temporal activo",
            message: isAutomatedTimeout
              ? "Se alcanzó el límite de faltas moderadas. Tu participación queda pausada hasta que termine el temporizador."
              : "Tu participación en esta sala está pausada hasta que finalice la medida.",
            warningCount: typeof moderation?.warning_count === "number" ? moderation.warning_count : undefined,
            warningLimit: moderation?.warning_limit ?? 3,
            expiresAt: payload?.restriction?.expires_at ?? moderation?.expires_at ?? null,
          });
        } else if (response.status === 422 && payload?.moderation) {
          const moderation = payload.moderation;
          if (moderation.severity === "high") {
            setChatFeedback({
              tone: "error",
              title: "Mensaje remitido a revisión prioritaria",
              message: "El mensaje fue retenido y remitido a revisión prioritaria. Este tipo de caso no suma faltas ordinarias.",
            });
          } else if (moderation.recorded === true && typeof moderation.warning_count === "number") {
            const warningCount = moderation.warning_count;
            setChatFeedback({
              tone: "warning",
              title: "Incumplimiento de normas detectado",
              message: warningCount >= 3
                ? "La falta quedó registrada. Revisa el estado de tu cuenta antes de volver a participar."
                : "El mensaje fue retenido antes de publicarse. Evita repetir la conducta para no recibir un silencio temporal.",
              warningCount,
              warningLimit: moderation.warning_limit ?? 3,
            });
          } else {
            setChatFeedback({
              tone: "warning",
              title: "Mensaje detenido",
              message: "El mensaje fue retenido antes de publicarse.",
            });
          }
        } else {
          setChatFeedback({
            tone: "error",
            title: "No se pudo enviar el mensaje",
            message: payload?.error || "El mensaje no salió de la sala. Inténtalo de nuevo en un momento.",
          });
        }
        return;
      }
      setChatMessages((current) => mergeMeetingChatMessage(current.filter((message) => message.id !== optimisticId), {
        ...payload.message!, pending: false,
      }));
      setChatFeedback(null);
    } catch {
      setChatMessages((current) => current.filter((message) => message.id !== optimisticId));
      setChatDraft(body);
      setChatFeedback({
        tone: "error",
        title: "Conexión interrumpida",
        message: "El mensaje no salió de la sala. Comprueba tu conexión antes de volver a enviarlo.",
      });
    } finally {
      chatSendingRef.current = false;
      setChatSending(false);
    }
  }, [meetingSessionId, chatMuted, chatDraft, ownDisplayName, ownAvatarUrl, room]);

  const toggleChatPanel = useCallback(() => {
    void playMeetingEventSound("interface-click");
    const next = !chatOpenRef.current;
    chatOpenRef.current = next;
    setChatOpen(next);
    setMobileSheetExpanded(false);
    if (next) {
      setParticipantsOpen(false);
      setReactionsOpen(false);
      setChatUnread(0);
    }
    setDeviceMenu(null);
    setMoreMenuOpen(false);
    setSoundboardOpen(false);
  }, []);

  const toggleParticipantsPanel = useCallback(() => {
    void playMeetingEventSound("interface-click");
    const next = !participantsOpen;
    setParticipantsOpen(next);
    setMobileSheetExpanded(false);
    setMobileSheetDismissing(null);
    if (next) {
      chatOpenRef.current = false;
      setChatOpen(false);
      setReactionsOpen(false);
    }
    setDeviceMenu(null);
    setMoreMenuOpen(false);
    setSoundboardOpen(false);
  }, [participantsOpen]);

  // Expose the real panel actions so the mobile community header can own the
  // two shortcuts. The meeting remains the single source of panel state.
  useEffect(() => {
    onMobilePanelActionsChange?.({
      toggleChat: toggleChatPanel,
      toggleParticipants: toggleParticipantsPanel,
      chatOpen,
      participantsOpen,
      leave: leaveMeeting,
    });
  }, [onMobilePanelActionsChange, toggleChatPanel, toggleParticipantsPanel, chatOpen, participantsOpen, leaveMeeting]);

  useEffect(() => () => onMobilePanelActionsChange?.(null), [onMobilePanelActionsChange]);

  const tryAlternateMicrophone = useCallback(async (failedDeviceId: string) => {
    if (!room) return false;
    const devices = await Room.getLocalDevices("audioinput", false).catch(() => [] as MediaDeviceInfo[]);
    const candidates = devices.filter((device) => device.deviceId && device.deviceId !== failedDeviceId);

    for (const device of candidates) {
      try {
        const switched = await room.switchActiveDevice("audioinput", device.deviceId);
        if (!switched) continue;
        await room.localParticipant.setMicrophoneEnabled(true, {
          ...audioProcessingRef.current,
          deviceId: { exact: device.deviceId },
        });
        setActiveAudioInput(device.deviceId);
        setError("");
        setMediaPermissionDialog(null);
        showDeviceNotice({
          kind: "microphone",
          title: "Entrada de audio cambiada",
          message: "PeakScore activó otra entrada porque el micrófono anterior no estaba disponible.",
        });
        void playMeetingEventSound("microphone-on");
        refreshRoom();
        return true;
      } catch {
        // Keep trying the remaining inputs; one unavailable device must not stop recovery.
      }
    }
    return false;
  }, [room, refreshRoom, showDeviceNotice]);

  const retryMicrophoneAfterPermissionGrant = useCallback(async (preferredDeviceId: string) => {
    if (!room || room.localParticipant.isMicrophoneEnabled) return Boolean(room?.localParticipant.isMicrophoneEnabled);
    const devices = await Room.getLocalDevices("audioinput", false).catch(() => [] as MediaDeviceInfo[]);
    const candidates = [...new Set([
      preferredDeviceId,
      ...devices.map((device) => device.deviceId),
    ].filter(Boolean))];
    const attempts = candidates.length ? [...candidates, ""] : [""];
    for (const deviceId of attempts) {
      try {
        await room.localParticipant.setMicrophoneEnabled(true, {
          ...audioProcessingRef.current,
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        });
        setActiveAudioInput(deviceId || room.getActiveDevice("audioinput") || "");
        setError("");
        setMediaPermissionDialog(null);
        refreshRoom();
        showDeviceNotice({
          kind: "microphone",
          title: "Micrófono conectado",
          message: "El permiso se confirmó y la entrada de audio ya está activa.",
        });
        void playMeetingEventSound("microphone-on");
        return true;
      } catch {
        // A one-time browser grant can settle after the first capture promise. Retry once per input.
      }
    }
    return false;
  }, [room, refreshRoom, showDeviceNotice]);

  const toggleMicrophone = useCallback(async (preferredDeviceId?: string) => {
    if (!room || !permissions?.canSpeak || busyControl) return;
    primeMeetingEventSoundsForUserGesture();
    void room.startAudio()
      .then(() => setAudioUnlocked(true))
      .catch(() => setAudioUnlocked(false));
    setBusyControl("mic");
    setError("");
    setMediaPermissionDialog(null);
    clearDeviceNoticeTimer();
    setDeviceNotice(null);
    try {
      const currentlyEnabled = room.localParticipant.isMicrophoneEnabled;
      await room.localParticipant.setMicrophoneEnabled(
        !currentlyEnabled,
        {
          ...audioProcessingRef.current,
          ...(preferredDeviceId ? { deviceId: { exact: preferredDeviceId } } : {}),
        },
      );
      void playMeetingEventSound(currentlyEnabled ? "microphone-off" : "microphone-on");
      setError("");
      refreshRoom();
    } catch (cause) {
      // The caught error belongs to this exact attempt. LiveKit's lastMicrophoneError
      // can still contain a previous failure, so only use it as a fallback.
      const previousLiveKitError = room.localParticipant.lastMicrophoneError;
      const captureFailure = cause ?? previousLiveKitError;
      const failure = MediaDeviceFailure.getFailure(captureFailure as Error);
      const selectedDeviceId = activeAudioInput || room.getActiveDevice("audioinput") || "";

      if (process.env.NODE_ENV !== "production") {
        console.warn("[PeakScore Meetings] Microphone capture failed", {
          currentErrorName: getMediaErrorName(cause),
          previousLiveKitErrorName: getMediaErrorName(previousLiveKitError),
          failure,
          selectedDeviceConfigured: Boolean(selectedDeviceId),
        });
      }

      if (!room.localParticipant.isMicrophoneEnabled && isBrowserMediaPermissionDenied(captureFailure)) {
        const permissionState = await getBrowserMediaPermissionState("microphone");
        if (permissionState === "denied" || permissionState === "prompt") {
          setMediaPermissionHint(permissionState === "denied"
            ? "Chrome o Windows rechazó la apertura del micrófono. Como localhost puede aparecer como permitido en Chrome, no cambies el permiso a permanente: comprueba el acceso al micrófono en Privacidad de Windows y cierra otras aplicaciones que puedan estar usando la entrada. Después pulsa «Solicitar una vez»."
            : "Pulsa «Solicitar una vez». Chrome te mostrará su propio aviso y podrás permitir el micrófono solo esta vez.");
          setMediaPermissionDialog("microphone");
          return;
        }
        if (permissionState === "granted") {
          if (await retryMicrophoneAfterPermissionGrant(selectedDeviceId)) return;
          const retryLiveKitError = room.localParticipant.lastMicrophoneError;
          const latestCaptureFailure = retryLiveKitError && retryLiveKitError !== previousLiveKitError
            ? retryLiveKitError
            : captureFailure;
          if (isMicrophoneCaptureBusy(latestCaptureFailure) && await tryAlternateMicrophone(selectedDeviceId)) return;
          setError(mediaDeviceFailureMessage("microphone", latestCaptureFailure, permissionState));
          return;
        }
      }

      if (!room.localParticipant.isMicrophoneEnabled
        && (failure === MediaDeviceFailure.DeviceInUse || isMicrophoneCaptureBusy(captureFailure))) {
        if (await tryAlternateMicrophone(selectedDeviceId)) return;
        setError(mediaDeviceFailureMessage("microphone", captureFailure));
        return;
      }

      if (await handleMediaPermissionFailure("microphone", captureFailure)) return;
      if (isBrowserMediaDeviceMissing(captureFailure)) {
        showDeviceNotice({
          kind: "microphone",
          title: "Micrófono no disponible",
          message: "No encontramos un micrófono conectado. Revisa el dispositivo e inténtalo de nuevo.",
        });
      } else {
        setError(mediaDeviceFailureMessage("microphone", captureFailure));
      }
    } finally {
      setBusyControl(null);
    }
  }, [room, permissions?.canSpeak, busyControl, activeAudioInput, refreshRoom, showDeviceNotice, handleMediaPermissionFailure, clearDeviceNoticeTimer, tryAlternateMicrophone, retryMicrophoneAfterPermissionGrant]);

  const applyPreviewBackgroundEffect = useCallback(async (mode: BackgroundMode) => {
    const previewTrack = cameraPreviewTrackRef.current;
    if (!previewTrack) return;

    if (mode === "none") {
      await cameraPreviewProcessorRef.current?.switchTo({ mode: "disabled" });
      return;
    }

    const {
      BackgroundProcessor,
      supportsBackgroundProcessors,
      supportsModernBackgroundProcessors,
    } = await import("@livekit/track-processors");
    if (!supportsBackgroundProcessors() || !supportsModernBackgroundProcessors()) {
      throw new Error("Este navegador no admite la vista previa con efectos de fondo.");
    }

    if (!cameraPreviewProcessorRef.current) {
      const processor = BackgroundProcessor({
        mode: "disabled",
        maxFps: 20,
        maskBlending: "alpha",
        alphaRange: [0.05, 0.45],
        temporalSmoothing: false,
        segmenterOptions: { delegate: "GPU" },
      });
      await previewTrack.setProcessor(processor);
      cameraPreviewProcessorRef.current = processor as BackgroundProcessorController;
    }

    if (mode === "blur" || mode === "blur-strong") {
      await cameraPreviewProcessorRef.current.switchTo({
        mode: "background-blur",
        blurRadius: mode === "blur" ? 14 : 28,
      });
      return;
    }

    const imagePath = mode === "cutout"
      ? CUTOUT_BACKGROUND_IMAGE
      : BACKGROUND_OPTIONS.find((option) => option.id === mode)?.image;
    if (!imagePath) throw new Error("El fondo seleccionado no está disponible.");
    await cameraPreviewProcessorRef.current.switchTo({ mode: "virtual-background", imagePath });
  }, []);

  const stopCameraPreview = useCallback(() => {
    const previewTrack = cameraPreviewTrackRef.current;
    cameraPreviewTrackRef.current = null;
    cameraPreviewProcessorRef.current = null;
    setCameraPreviewTrack(null);
    setCameraPreviewError("");
    if (!previewTrack) return;

    // Release the physical camera immediately. The compositor cleanup is
    // non-blocking so the live camera can acquire the device on the same click.
    previewTrack.stop();
    void previewTrack.stopProcessor().catch(() => undefined);
  }, []);

  const startCameraPreview = useCallback(async () => {
    if (!room || !permissions?.canUseCamera || cameraPreviewBusy || busyControl !== null || backgroundBusy
      || cameraPreviewTrackRef.current || room.localParticipant.isCameraEnabled) return;

    setCameraPreviewBusy(true);
    setCameraPreviewError("");
    setError("");
    let previewTrack: LocalVideoTrack | null = null;
    try {
      previewTrack = await createLocalVideoTrack({
        deviceId: activeVideoInput || undefined,
        resolution: CAMERA_CAPTURE_PRESETS[cameraQualityRef.current].resolution,
      });
      cameraPreviewTrackRef.current = previewTrack;
      setCameraPreviewTrack(previewTrack);
      if (backgroundMode !== "none") {
        await applyPreviewBackgroundEffect(backgroundMode);
      }
    } catch (cause) {
      if (previewTrack) {
        await previewTrack.stopProcessor().catch(() => undefined);
        previewTrack.stop();
      }
      cameraPreviewTrackRef.current = null;
      cameraPreviewProcessorRef.current = null;
      setCameraPreviewTrack(null);
      if (await handleMediaPermissionFailure("camera", cause)) return;
      setCameraPreviewError(isBrowserMediaDeviceMissing(cause)
        ? "No encontramos la cámara seleccionada."
        : cause instanceof Error ? cause.message : "No se pudo iniciar la vista previa.");
    } finally {
      setCameraPreviewBusy(false);
    }
  }, [room, permissions?.canUseCamera, cameraPreviewBusy, busyControl, backgroundBusy, activeVideoInput, backgroundMode, applyPreviewBackgroundEffect, handleMediaPermissionFailure]);

  useEffect(() => {
    const video = cameraPreviewVideoRef.current;
    if (!video || !cameraPreviewTrack) return;
    const attached = cameraPreviewTrack.attach(video) as HTMLVideoElement;
    attached.muted = true;
    attached.autoplay = true;
    attached.playsInline = true;
    void attached.play().catch(() => {
      setCameraPreviewError("El navegador bloqueó la reproducción de la vista previa.");
    });
    return () => {
      cameraPreviewTrack.detach(video);
    };
  }, [cameraPreviewTrack]);

  useEffect(() => {
    if (deviceMenu === "camera" || !cameraPreviewTrack) return;
    // Defer teardown by one frame so this effect never causes a synchronous
    // state update while the menu transition is being committed.
    const frame = window.requestAnimationFrame(() => stopCameraPreview());
    return () => window.cancelAnimationFrame(frame);
  }, [deviceMenu, cameraPreviewTrack, stopCameraPreview]);

  useEffect(() => () => {
    if (cameraFirstFrameTimeoutRef.current !== null) {
      window.clearTimeout(cameraFirstFrameTimeoutRef.current);
      cameraFirstFrameTimeoutRef.current = null;
    }
    if (pendingCameraEffectTimerRef.current !== null) {
      window.clearTimeout(pendingCameraEffectTimerRef.current);
      pendingCameraEffectTimerRef.current = null;
    }
    const previewTrack = cameraPreviewTrackRef.current;
    cameraPreviewTrackRef.current = null;
    cameraPreviewProcessorRef.current = null;
    if (previewTrack) {
      previewTrack.stop();
      void previewTrack.stopProcessor().catch(() => undefined);
    }
  }, []);

  const applyBackgroundEffect = useCallback(async (mode: BackgroundMode) => {
    const isVirtualBackground = mode !== "none" && mode !== "cutout" && mode !== "blur" && mode !== "blur-strong";
    const canApplyEffect = permissions?.canUseCamera
      && (!isVirtualBackground || permissions.canUseBackgroundEffects);
    if (!room || !canApplyEffect || backgroundBusy) return;
    setBackgroundBusy(true);
    setError("");
    try {
      // While the live camera is off, choosing an effect must only prepare it
      // in the private preview; never publish video implicitly.
      if (!room.localParticipant.isCameraEnabled) {
        if (cameraPreviewTrackRef.current) {
          await applyPreviewBackgroundEffect(mode);
        }
        setBackgroundMode(mode);
        refreshRoom();
        return;
      }

      if (mode === "none") {
        const currentTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
        if (currentTrack && backgroundProcessorRef.current && processedCameraTrackRef.current === currentTrack) {
          // Keep the processor attached and switch it to passthrough. Disabled mode
          // skips segmentation entirely and avoids destroying/rebuilding the GPU pipeline.
          await backgroundProcessorRef.current.switchTo({ mode: "disabled" });
        }
        setBackgroundMode("none");
        setDeviceMenu(null);
        refreshRoom();
        return;
      }

      let cameraTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
      // LiveKit publishes the newly enabled camera asynchronously on some browsers.
      // Wait briefly for its publication instead of leaving the tile on a black frame.
      for (let attempt = 0; !cameraTrack && attempt < 8; attempt += 1) {
        await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        cameraTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
      }
      if (!cameraTrack) throw new Error("La cámara se encendió, pero su pista de vídeo todavía no está disponible.");

      // Load MediaPipe only after an authorized member explicitly selects a background effect.
      const {
        BackgroundProcessor,
        supportsBackgroundProcessors,
        supportsModernBackgroundProcessors,
      } = await import("@livekit/track-processors");

      if (!supportsBackgroundProcessors()) {
        throw new Error("Este navegador no admite los efectos de fondo de vídeo.");
      }
      // Avoid the canvas fallback on modest computers: it can consume excessive CPU.
      if (!supportsModernBackgroundProcessors()) {
        throw new Error("Para proteger el rendimiento de este equipo, el desenfoque requiere el modo de vídeo moderno del navegador.");
      }

      // Camera-off can be requested while the effect module is loading.
      if (!room.localParticipant.isCameraEnabled
        || room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack !== cameraTrack) {
        return;
      }

      if (processedCameraTrackRef.current !== cameraTrack || !backgroundProcessorRef.current) {
        const previousTrack = processedCameraTrackRef.current;
        if (previousTrack && previousTrack !== cameraTrack) {
          await previousTrack.stopProcessor().catch(() => undefined);
        }
        const processor = BackgroundProcessor({
          mode: "disabled",
          // 20 fps reduces the visible delay on quick hand movement without
          // forcing the 30 fps segmentation load onto modest CPUs.
          maxFps: 20,
          // Keep softer arm/hand pixels in the foreground instead of discarding
          // them when the segmentation model is less confident at the edges.
          maskBlending: "alpha",
          alphaRange: [0.05, 0.45],
          // Avoid trails when hands or arms move quickly.
          temporalSmoothing: false,
          segmenterOptions: { delegate: "GPU" },
        });
        await cameraTrack.setProcessor(processor);
        if (!room.localParticipant.isCameraEnabled
          || room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack !== cameraTrack) {
          await cameraTrack.stopProcessor().catch(() => undefined);
          return;
        }
        backgroundProcessorRef.current = processor as BackgroundProcessorController;
        processedCameraTrackRef.current = cameraTrack;
      }

      const processor = backgroundProcessorRef.current;
      if (!processor) throw new Error("No se pudo iniciar el procesador de vídeo.");

      if (mode === "blur" || mode === "blur-strong") {
        await processor.switchTo({ mode: "background-blur", blurRadius: mode === "blur" ? 14 : 28 });
      } else {
        const imagePath = mode === "cutout"
          ? CUTOUT_BACKGROUND_IMAGE
          : BACKGROUND_OPTIONS.find((option) => option.id === mode)?.image;
        if (!imagePath) throw new Error("El fondo seleccionado no está disponible.");
        await processor.switchTo({ mode: "virtual-background", imagePath });
      }

      setBackgroundMode(mode);
      setDeviceMenu(null);
      refreshRoom();
    } catch (cause) {
      setIsCameraStarting(false);
      cameraStartAtRef.current = null;
      if (await handleMediaPermissionFailure("camera", cause)) return;
      const failedTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
      if (failedTrack && backgroundProcessorRef.current && processedCameraTrackRef.current === failedTrack) {
        // Never leave a failed compositor attached to the published camera.
        await failedTrack.stopProcessor().catch(() => undefined);
      }
      backgroundProcessorRef.current = null;
      processedCameraTrackRef.current = null;
      setBackgroundMode("none");
      refreshRoom();
      setError("No se pudo completar el recorte. La cámara sigue disponible con vídeo normal.");
    } finally {
      setBackgroundBusy(false);
    }
  }, [room, permissions, backgroundBusy, refreshRoom, handleMediaPermissionFailure, applyPreviewBackgroundEffect]);

  const handleCameraFirstFrame = useCallback(() => {
    const startedAt = cameraStartAtRef.current;
    if (cameraFirstFrameTimeoutRef.current !== null) {
      window.clearTimeout(cameraFirstFrameTimeoutRef.current);
      cameraFirstFrameTimeoutRef.current = null;
    }
    setIsCameraStarting(false);
    if (startedAt !== null) {
      cameraStartAtRef.current = null;
      if (process.env.NODE_ENV !== "production") {
        console.info("[PeakScore Meetings] Camera first frame", {
          clickToFirstFrameMs: Math.round(performance.now() - startedAt),
        });
      }
    }

    // Let the first live frame reach the tile before booting segmentation. This
    // keeps camera-on responsive and avoids holding the button spinner for GPU setup.
    const pendingEffect = pendingCameraEffectRef.current;
    if (pendingEffect !== "none") {
      pendingCameraEffectRef.current = "none";
      if (pendingCameraEffectTimerRef.current !== null) {
        window.clearTimeout(pendingCameraEffectTimerRef.current);
        pendingCameraEffectTimerRef.current = null;
      }
      window.requestAnimationFrame(() => {
        void applyBackgroundEffect(pendingEffect);
      });
    }
  }, [applyBackgroundEffect]);

  const handleScreenShareFirstFrame = useCallback(() => {
    const startedAt = screenShareStartAtRef.current;
    if (screenShareFirstFrameTimeoutRef.current !== null) {
      window.clearTimeout(screenShareFirstFrameTimeoutRef.current);
      screenShareFirstFrameTimeoutRef.current = null;
    }
    screenShareStartAtRef.current = null;
    setIsScreenShareStarting(false);
    if (startedAt !== null && process.env.NODE_ENV !== "production") {
      console.info("[PeakScore Meetings] Screen-share first frame", {
        clickToFirstFrameMs: Math.round(performance.now() - startedAt),
      });
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    if (!room || !permissions?.canUseCamera || busyControl) return;
    const nextEnabled = !room.localParticipant.isCameraEnabled;
    // Never let segmentation setup delay the explicit camera-off action.
    if (nextEnabled && backgroundBusy) return;
    primeMeetingEventSoundsForUserGesture();
    void room.startAudio()
      .then(() => setAudioUnlocked(true))
      .catch(() => setAudioUnlocked(false));
    setBusyControl("camera");
    setError("");
    setMediaPermissionDialog(null);
    try {
      if (!nextEnabled) {
        const cameraStopStartedAt = performance.now();
        cameraStartAtRef.current = null;
        pendingCameraEffectRef.current = "none";
        if (cameraFirstFrameTimeoutRef.current !== null) {
          window.clearTimeout(cameraFirstFrameTimeoutRef.current);
          cameraFirstFrameTimeoutRef.current = null;
        }
        if (pendingCameraEffectTimerRef.current !== null) {
          window.clearTimeout(pendingCameraEffectTimerRef.current);
          pendingCameraEffectTimerRef.current = null;
        }
        setIsCameraStarting(false);
        // Shut down the GPU pipeline before LiveKit unpublishes/stops the camera.
        // Dropping only the refs left the old processor attached to a dead track.
        const currentTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
        const processor = backgroundProcessorRef.current;
        if (currentTrack && processor && processedCameraTrackRef.current === currentTrack) {
          await processor.switchTo({ mode: "disabled" }).catch(() => undefined);
          await currentTrack.stopProcessor().catch(() => undefined);
        }
        await room.localParticipant.setCameraEnabled(false);
        void playMeetingEventSound("camera-off");
        if (process.env.NODE_ENV !== "production") {
          console.info("[PeakScore Meetings] Camera stopped", {
            clickToStopMs: Math.round(performance.now() - cameraStopStartedAt),
          });
        }
        backgroundProcessorRef.current = null;
        processedCameraTrackRef.current = null;
      } else {
        // Release the private preview device before LiveKit publishes the camera.
        await stopCameraPreview();
        pendingCameraEffectRef.current = backgroundMode;
        cameraStartAtRef.current = performance.now();
        setIsCameraStarting(true);
        if (cameraFirstFrameTimeoutRef.current !== null) {
          window.clearTimeout(cameraFirstFrameTimeoutRef.current);
        }
        cameraFirstFrameTimeoutRef.current = window.setTimeout(() => {
          cameraFirstFrameTimeoutRef.current = null;
          cameraStartAtRef.current = null;
          setIsCameraStarting(false);
        }, 1800);
        await room.localParticipant.setCameraEnabled(true, {
          resolution: CAMERA_CAPTURE_PRESETS[cameraQualityRef.current].resolution,
        });
        void playMeetingEventSound("camera-on");
        refreshRoom();

        // A hidden-self tile has no VideoSurface first-frame callback. Use a
        // short fallback so the selected effect still activates without delaying
        // camera publication or waiting for the user to reveal their own tile.
        if (pendingCameraEffectRef.current !== "none") {
          const queuedMode = pendingCameraEffectRef.current;
          pendingCameraEffectTimerRef.current = window.setTimeout(() => {
            pendingCameraEffectTimerRef.current = null;
            if (!room.localParticipant.isCameraEnabled
              || pendingCameraEffectRef.current === "none") return;
            pendingCameraEffectRef.current = "none";
            if (cameraFirstFrameTimeoutRef.current !== null) {
              window.clearTimeout(cameraFirstFrameTimeoutRef.current);
              cameraFirstFrameTimeoutRef.current = null;
            }
            cameraStartAtRef.current = null;
            setIsCameraStarting(false);
            void applyBackgroundEffect(queuedMode);
          }, 850);
        }
      }
      refreshRoom();
    } catch (cause) {
      cameraStartAtRef.current = null;
      pendingCameraEffectRef.current = "none";
      if (cameraFirstFrameTimeoutRef.current !== null) {
        window.clearTimeout(cameraFirstFrameTimeoutRef.current);
        cameraFirstFrameTimeoutRef.current = null;
      }
      if (pendingCameraEffectTimerRef.current !== null) {
        window.clearTimeout(pendingCameraEffectTimerRef.current);
        pendingCameraEffectTimerRef.current = null;
      }
      setIsCameraStarting(false);
      if (await handleMediaPermissionFailure("camera", cause)) return;
      if (isBrowserMediaDeviceMissing(cause)) {
        showDeviceNotice({
          kind: "camera",
          title: "Cámara no disponible",
          message: "No encontramos una cámara conectada. Conecta una o revisa los permisos del navegador.",
        });
      } else {
        // If a processor failed during re-enable, leave a usable raw camera rather
        // than keeping the participant tile black.
        const failedTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
        if (failedTrack && backgroundProcessorRef.current && processedCameraTrackRef.current === failedTrack) {
          await failedTrack.stopProcessor().catch(() => undefined);
        }
        backgroundProcessorRef.current = null;
        processedCameraTrackRef.current = null;
        setBackgroundMode("none");
        setError(mediaDeviceFailureMessage("camera", cause));
      }
      refreshRoom();
    } finally {
      setBusyControl(null);
    }
  }, [room, permissions, busyControl, backgroundBusy, backgroundMode, applyBackgroundEffect, stopCameraPreview, refreshRoom, showDeviceNotice, handleMediaPermissionFailure]);

  const retryMediaPermission = useCallback(async (target: MediaPermissionTarget) => {
    if (!room || permissionRetryBusy || busyControl !== null) return;
    primeMeetingEventSoundsForUserGesture();
    setPermissionRetryBusy(true);
    setMediaPermissionHint("");
    setError("");
    try {
      setMediaPermissionDialog(null);
      if (target === "microphone") {
        if (room.localParticipant.isMicrophoneEnabled) return;
        await toggleMicrophone(activeAudioInput || undefined);
      } else {
        if (room.localParticipant.isCameraEnabled) return;
        await toggleCamera();
      }
    } finally {
      setPermissionRetryBusy(false);
    }
  }, [room, permissionRetryBusy, busyControl, activeAudioInput, toggleMicrophone, toggleCamera]);

  const toggleScreenShare = useCallback(async () => {
    const participant = room?.localParticipant;
    if (!room || !participant || !permissions?.canShareScreen || busyControl) return;
    const shouldStartSharing = !participant.isScreenShareEnabled;
    void playMeetingEventSound("interface-click");
    setBusyControl("screen");
    setError("");

    let capturedScreenTracks: Awaited<ReturnType<typeof createLocalScreenTracks>> = [];
    let reservationAcquired = false;
    if (shouldStartSharing) {
      // Invoke getDisplayMedia first: the native browser picker requires the
      // user's direct click activation and must precede all network requests.
      screenShareStartAtRef.current = performance.now();
      setIsScreenShareStarting(true);
    } else {
      setIsScreenShareStarting(false);
      screenShareStartAtRef.current = null;
      if (screenShareFirstFrameTimeoutRef.current !== null) {
        window.clearTimeout(screenShareFirstFrameTimeoutRef.current);
        screenShareFirstFrameTimeoutRef.current = null;
      }
    }

    const operationStartedAt = performance.now();
    try {
      if (shouldStartSharing) {
        capturedScreenTracks = await createLocalScreenTracks({
          audio: false,
          systemAudio: "exclude",
          resolution: ScreenSharePresets.h720fps15.resolution,
        });
        const screenVideoTrack = capturedScreenTracks.find((track) => track.kind === Track.Kind.Video);
        if (!screenVideoTrack) throw new Error("El navegador no entregó una pista de vídeo de pantalla.");

        // Server-side compare-and-set; competing presenters are rejected before publication.
        await updateScreenShareReservation("claim");
        reservationAcquired = true;
        if (screenShareFirstFrameTimeoutRef.current !== null) {
          window.clearTimeout(screenShareFirstFrameTimeoutRef.current);
        }
        screenShareFirstFrameTimeoutRef.current = window.setTimeout(() => {
          screenShareFirstFrameTimeoutRef.current = null;
          screenShareStartAtRef.current = null;
          setIsScreenShareStarting(false);
          setError("No se pudo publicar la pantalla. Vuelve a elegir la fuente e inténtalo de nuevo.");
          void participant.setScreenShareEnabled(false).catch(() => undefined);
          void releaseScreenShareReservation();
        }, 18000);
        await participant.publishTrack(screenVideoTrack, { source: Track.Source.ScreenShare });
      } else {
        await participant.setScreenShareEnabled(false);
        await releaseScreenShareReservation();
        if (process.env.NODE_ENV !== "production") {
          console.info("[PeakScore Meetings] Screen share stopped", {
            clickToStopMs: Math.round(performance.now() - operationStartedAt),
          });
        }
      }
      refreshRoom();
    } catch (cause) {
      const errorName = getMediaErrorName(cause);
      setIsScreenShareStarting(false);
      screenShareStartAtRef.current = null;
      if (screenShareFirstFrameTimeoutRef.current !== null) {
        window.clearTimeout(screenShareFirstFrameTimeoutRef.current);
        screenShareFirstFrameTimeoutRef.current = null;
      }
      if (reservationAcquired) {
        await participant.setScreenShareEnabled(false).catch(() => undefined);
        await releaseScreenShareReservation();
      }
      capturedScreenTracks.forEach((track) => {
        try { track.stop(); } catch { /* The browser may already have stopped the source. */ }
      });
      if (errorName !== "NotAllowedError" && errorName !== "AbortError") {
        setError(cause instanceof Error
          ? cause.message
          : "No se pudo compartir la pantalla. Comprueba los permisos del navegador y vuelve a intentarlo.");
      }
    } finally {
      setBusyControl(null);
    }
  }, [room, permissions?.canShareScreen, busyControl, refreshRoom, updateScreenShareReservation, releaseScreenShareReservation]);

  const deviceInventoryFreshAtRef = useRef<{ microphone: number; camera: number }>({
    microphone: 0,
    camera: 0,
  });

  const refreshMeetingDevices = useCallback(async (menu: Exclude<DeviceMenu, null>) => {
    if (!room) return false;
    setDevicesLoading(true);
    try {
      if (menu === "microphone") {
        const [inputs, outputs] = await Promise.all([
          Room.getLocalDevices("audioinput", false),
          Room.getLocalDevices("audiooutput", false),
        ]);
        setAudioInputs(inputs);
        setAudioOutputs(outputs);
        setActiveAudioInput(room.getActiveDevice("audioinput") ?? "");
        setActiveAudioOutput(room.getActiveDevice("audiooutput") ?? "");
        deviceInventoryFreshAtRef.current.microphone = Date.now();
        return inputs.length === 0;
      }

      const cameras = await Room.getLocalDevices("videoinput", false);
      setVideoInputs(cameras);
      setActiveVideoInput(room.getActiveDevice("videoinput") ?? "");
      deviceInventoryFreshAtRef.current.camera = Date.now();
      return cameras.length === 0;
    } finally {
      setDevicesLoading(false);
    }
  }, [room]);

  // Warm the device inventory in the background as soon as the room is live.
  // AV menus can then open immediately without waiting for enumerateDevices.
  useEffect(() => {
    if (!room || status !== "connected") return;
    let active = true;
    const warmDeviceInventory = async () => {
      try {
        const [inputs, outputs, cameras] = await Promise.all([
          Room.getLocalDevices("audioinput", false),
          Room.getLocalDevices("audiooutput", false),
          Room.getLocalDevices("videoinput", false),
        ]);
        if (!active) return;
        setAudioInputs(inputs);
        setAudioOutputs(outputs);
        setVideoInputs(cameras);
        setActiveAudioInput(room.getActiveDevice("audioinput") ?? "");
        setActiveAudioOutput(room.getActiveDevice("audiooutput") ?? "");
        setActiveVideoInput(room.getActiveDevice("videoinput") ?? "");
        const warmedAt = Date.now();
        deviceInventoryFreshAtRef.current.microphone = warmedAt;
        deviceInventoryFreshAtRef.current.camera = warmedAt;
      } catch {
        // The first explicit menu open will retry when the browser is ready.
      }
    };
    void warmDeviceInventory();
    return () => { active = false; };
  }, [room, status]);

  // Listen even while menus are closed so newly connected devices invalidate the cache.
  useEffect(() => {
    if (!room) return;
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const handleDeviceChange = () => {
      deviceInventoryFreshAtRef.current.microphone = 0;
      deviceInventoryFreshAtRef.current.camera = 0;
      if (deviceMenu) void refreshMeetingDevices(deviceMenu).catch(() => undefined);
    };
    mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => mediaDevices.removeEventListener("devicechange", handleDeviceChange);
  }, [room, deviceMenu, refreshMeetingDevices]);

  const openDeviceMenu = useCallback(async (menu: Exclude<DeviceMenu, null>) => {
    if (deviceMenu === menu) {
      setDeviceMenu(null);
      return;
    }

    // A device dropdown replaces the mobile chat/participant sheet, never layers below it.
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) {
      if (chatOpenRef.current) {
        chatOpenRef.current = false;
        setChatOpen(false);
      }
      if (participantsOpen) setParticipantsOpen(false);
      setMobileSheetExpanded(false);
      setMobileSheetDismissing(null);
      resetMobileMeetingSheetDrag();
      setReactionsOpen(false);
      setAllReactionsOpen(false);
    }

    clearDeviceNoticeTimer();
    setDeviceNotice(null);
    setDeviceMenu(menu);
    setSoundboardOpen(false);
    setMoreMenuOpen(false);
    if (!room) return;

    // Reuse a just-read inventory when the user opens/closes menus quickly.
    // The short TTL keeps hot-plugged devices from remaining stale.
    const inventoryAge = Date.now() - deviceInventoryFreshAtRef.current[menu];
    const inventoryIsFresh = inventoryAge >= 0 && inventoryAge < 60_000;
    if (!inventoryIsFresh) {
      try {
        const noDevices = await refreshMeetingDevices(menu);
        if (noDevices && menu === "camera") {
          setDeviceMenu(null);
          showDeviceNotice({
            kind: "camera",
            title: "Cámara no disponible",
            message: "No encontramos una cámara conectada. Conecta una o revisa los permisos del navegador.",
          });
        } else if (noDevices && menu === "microphone") {
          showDeviceNotice({
            kind: "microphone",
            title: "Micrófono no disponible",
            message: "No encontramos un micrófono conectado. Revisa el dispositivo y sus permisos.",
          });
        }
      } catch (cause) {
        setDeviceMenu(null);
        if (await handleMediaPermissionFailure(menu, cause)) return;
        if (isBrowserMediaDeviceMissing(cause)) {
          showDeviceNotice({
            kind: menu === "camera" ? "camera" : "microphone",
            title: menu === "camera" ? "Cámara no disponible" : "Micrófono no disponible",
            message: menu === "camera"
              ? "No encontramos una cámara conectada. Conecta una o revisa los permisos del navegador."
              : "No encontramos un micrófono conectado. Revisa el dispositivo y sus permisos.",
          });
        } else {
          showDeviceNotice({
            kind: "devices",
            title: "No se pudieron consultar los dispositivos",
            message: "Comprueba que sigan conectados y vuelve a intentarlo.",
          });
        }
      }
      return;
    }

    const noCachedDevices = menu === "camera" ? videoInputs.length === 0 : audioInputs.length === 0;
    if (noCachedDevices) {
      if (menu === "camera") setDeviceMenu(null);
      showDeviceNotice({
        kind: menu === "camera" ? "camera" : "microphone",
        title: menu === "camera" ? "Cámara no disponible" : "Micrófono no disponible",
        message: menu === "camera"
          ? "No encontramos una cámara conectada. Conecta una o revisa los permisos del navegador."
          : "No encontramos un micrófono conectado. Revisa el dispositivo y sus permisos.",
      });
    }
  }, [room, deviceMenu, participantsOpen, clearDeviceNoticeTimer, showDeviceNotice, handleMediaPermissionFailure, resetMobileMeetingSheetDrag, refreshMeetingDevices, videoInputs.length, audioInputs.length]);

  const selectMeetingDevice = useCallback(async (kind: MediaDeviceKind, deviceId: string) => {
    if (!room || !deviceId) return;
    try {
      const switched = await room.switchActiveDevice(kind, deviceId);
      if (!switched) {
        setError(kind === "audiooutput"
          ? "Este navegador no permite cambiar la salida de audio desde la página."
          : "No se pudo cambiar el dispositivo seleccionado.");
        return;
      }
      if (kind === "audioinput") setActiveAudioInput(deviceId);
      else if (kind === "audiooutput") setActiveAudioOutput(deviceId);
      else if (kind === "videoinput") setActiveVideoInput(deviceId);
      setDeviceMenu(null);
      refreshRoom();
    } catch (cause) {
      if (kind !== "audiooutput" && await handleMediaPermissionFailure(kind === "audioinput" ? "microphone" : "camera", cause)) return;
      setError("No se pudo cambiar el dispositivo. Comprueba que siga conectado al equipo.");
    }
  }, [room, refreshRoom, handleMediaPermissionFailure]);

  const playSoundboard = useCallback(async (soundId: SoundId) => {
    if (!room || status !== "connected" || !permissions?.canUseSoundboard) return;
    const now = Date.now();
    if (now - lastSoundSentAtRef.current < 850) return;
    lastSoundSentAtRef.current = now;
    setRecentSoundIds((current) => [soundId, ...current.filter((id) => id !== soundId)].slice(0, 4));
    try {
      // Start local playback in the click gesture, but do not let browser autoplay
      // restrictions prevent the effect from being shared with other participants.
      const localPlayback = playPeakScoreSound(soundId, 1).then(() => true).catch(() => false);
      await room.localParticipant.publishData(
        new TextEncoder().encode(soundId),
        { topic: MEETING_SOUNDBOARD_TOPIC, reliable: false },
      );
      if (!(await localPlayback)) setAudioUnlocked(false);
      setSoundboardOpen(false);
    } catch {
      setError("No se pudo compartir el efecto. Inténtalo de nuevo.");
    }
  }, [room, status, permissions?.canUseSoundboard]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await meetingShellRef.current?.requestFullscreen();
    } catch {
      setError("No se pudo activar pantalla completa en este navegador.");
    }
  }, []);

  const filteredMeetingSounds = MEETING_SOUNDS;
  const recentMeetingSounds = recentSoundIds.map((id) => MEETING_SOUNDS.find((sound) => sound.id === id)).filter((sound): sound is MeetingSound => Boolean(sound));
  const microphoneEnabled = room?.localParticipant.isMicrophoneEnabled ?? false;
  const cameraEnabled = room?.localParticipant.isCameraEnabled ?? false;
  const screenShareEnabled = room?.localParticipant.isScreenShareEnabled ?? false;
  const screenShareTakenByAnother = Boolean(screenShare && !screenShare.isLocal);
  const isLocalSpeaking = room?.localParticipant.isSpeaking ?? false;
  const isStage = channelType === "stage";
  const canSpeak = permissions?.canSpeak === true;

  const meetingRoomSurface = (
    <>
    <section
      ref={meetingShellRef}
      className={"ps-meetings-room" + (isStage ? " is-stage" : " is-voice") + (isFullscreen ? " is-fullscreen" : "") + (isBackgrounded && !isFullscreen ? " is-backgrounded" : "") + (isChannelView && !isFullscreen ? " is-channel-view" : "") + (!connectionConfirmed && !error && !hasLeftMeeting ? " is-joining" : "")}
      aria-label={isStage ? "Escenario de reunión" : "Sala de voz"}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") revealMeetingControls();
      }}
      onPointerDown={handleMeetingSurfacePointerDown}
      onFocusCapture={() => setControlsVisible(true)}
    >
      {isBackgrounded && (status === "connected" || status === "reconnecting") && (
        <header
          className="ps-meetings-backgrounded-header"
          onPointerDown={handleBackgroundedWindowPointerDown}
          onPointerMove={handleBackgroundedWindowPointerMove}
          onPointerUp={handleBackgroundedWindowPointerUp}
          onPointerCancel={handleBackgroundedWindowPointerUp}
          aria-label="Ventana de llamada; arrastra para moverla"
        >
          <div className="ps-meetings-backgrounded-title">
            <strong>{channelName}</strong>
          </div>
          <button type="button" className="ps-meetings-backgrounded-return" onClick={onReturnToCall} aria-label="Volver a la sala de voz" title="Volver a la sala">
            <CornerUpLeft size={24} strokeWidth={2.2} aria-hidden="true"/>
          </button>
        </header>
      )}
      {isFullscreen && (status === "connected" || status === "reconnecting") && (
        <header className={"ps-meetings-fullscreen-topbar" + (!controlsVisible ? " is-hidden" : "")}>
          <div className="ps-meetings-fullscreen-brand">
            <span className="ps-meetings-fullscreen-rec-mark" role="img" aria-label="Indicador visual REC; no hay grabación activa" title="Indicador visual de sesión: esta sala no está grabando"><span className="ps-meetings-fullscreen-rec-bracket" aria-hidden="true">[</span><span className="ps-meetings-fullscreen-rec-dot" aria-hidden="true"/><span>REC</span><span className="ps-meetings-fullscreen-rec-bracket" aria-hidden="true">]</span></span>
            <span className="ps-meetings-fullscreen-live-label">EN VIVO</span>
            <span className="ps-meetings-fullscreen-divider"/>
            <strong>{channelName}</strong>
          </div>
          <div className="ps-meetings-fullscreen-actions">
            <button type="button" data-tooltip={participantsOpen ? "Ocultar participantes" : "Ver participantes"} onClick={toggleParticipantsPanel} aria-label={participantsOpen ? "Ocultar participantes" : "Mostrar participantes"}>
              <Users size={17}/><span>{participants.length}</span>
            </button>
            <button type="button" className={chatOpen ? "is-selected" : ""} onClick={toggleChatPanel} aria-label="Abrir chat de la reunión" data-tooltip="Abrir chat de la reunión">
              <MessageCircle size={17}/><span>Chat</span>{chatUnread > 0 && <i>{chatUnread}</i>}
            </button>
            <button type="button" onClick={() => void toggleFullscreen()} aria-label="Salir de pantalla completa" data-tooltip="Salir de pantalla completa">
              <Minimize2 size={17}/>
            </button>
          </div>
        </header>
      )}
      {error && (status === "connected" || status === "reconnecting") && (
        /micrófono|entrada de audio|captura de audio/i.test(error) ? (
          <div className="ps-meetings-device-error-backdrop" role="presentation"
            onMouseDown={(event) => { if (event.target === event.currentTarget) setError(""); }}>
            <section className="ps-meetings-device-error-dialog" role="dialog" aria-modal="true"
              aria-labelledby="ps-meetings-device-error-title" aria-describedby="ps-meetings-device-error-description">
              <button type="button" className="ps-meetings-device-error-close" aria-label="Cerrar diálogo"
                onClick={() => setError("")}>×</button>
              <h2 id="ps-meetings-device-error-title">No se pudo activar el micrófono</h2>
              <p id="ps-meetings-device-error-description">{error}</p>
              <div className="ps-meetings-device-error-actions">
                <button type="button" className="ps-meetings-device-error-secondary"
                  onClick={() => { setError(""); void openDeviceMenu("microphone"); }}>Cambiar dispositivo</button>
                <button type="button" className="ps-meetings-device-error-primary"
                  onClick={() => { setError(""); void retryMediaPermission("microphone"); }}
                  disabled={permissionRetryBusy || busyControl !== null}>
                  {permissionRetryBusy ? "Abriendo micrófono…" : "Reintentar micrófono"}
                </button>
              </div>
            </section>
          </div>
        ) : (
          <aside className="ps-meetings-error ps-meetings-error-card" role="alert" aria-live="polite">
            <span className="ps-meetings-error-copy">
              <strong>No se pudo completar la acción</strong>
              <small>{error}</small>
            </span>
            <button type="button" className="ps-meetings-error-dismiss" aria-label="Cerrar aviso"
              onClick={() => setError("")}>×</button>
          </aside>
        )
      )}

      {status !== "connected" && status !== "reconnecting" ? (
        hasLeftMeeting || error ? (
          <div className={"ps-meetings-connecting" + (error && !hasLeftMeeting ? " is-error-state" : "")} role="status" aria-live="polite">
            {hasLeftMeeting ? (
              <>
                <p>Has salido de la sala.</p>
                <button type="button" className="ps-meetings-retry" onClick={() => void connect()}>
                  Volver a entrar
                </button>
              </>
            ) : (
              <section className="ps-meetings-connection-error" aria-labelledby="ps-meetings-connection-error-title">
                <div className="ps-meetings-connection-visual">
                  <SpaceMoonErrorAnimation className="ps-meetings-connection-moon-art"/>
                </div>
                <div className="ps-meetings-connection-copy">
                  <h2 id="ps-meetings-connection-error-title">No logramos conectar con la sala.</h2>
                  <p>{error}</p>
                  <div className="ps-meetings-connection-error-actions">
                    <button type="button" className="ps-meetings-retry" onClick={() => void connect()}>Volver a conectar</button>
                    <button type="button" className="ps-meetings-connection-exit" onClick={leaveMeeting}>Salir de la sala</button>
                  </div>
                </div>
              </section>
            )}
          </div>
        ) : null
      ) : (
        <>
          <header className="ps-meetings-mobile-topbar" aria-label="Controles de la reunión">
            <div className="ps-meetings-mobile-heading">
              <strong>{channelName || "Reunión de PeakScore"}</strong>
              <span className="ps-meetings-mobile-state">
                <span
                  className="ps-meetings-fullscreen-rec-mark ps-meetings-mobile-rec-mark"
                  role="img"
                  aria-label="Indicador visual REC de la sala; no hay grabación activa"
                  title="Indicador visual de sesión: esta sala no está grabando"
                >
                  <span className="ps-meetings-fullscreen-rec-bracket" aria-hidden="true">[</span>
                  <span className="ps-meetings-fullscreen-rec-dot" aria-hidden="true"/>
                  <span>REC</span>
                  <span className="ps-meetings-fullscreen-rec-bracket" aria-hidden="true">]</span>
                </span>
                <b>·</b> {participants.length} {participants.length === 1 ? "participante" : "participantes"}
              </span>
            </div>
            <div className="ps-meetings-mobile-actions">
              <button
                type="button"
                className={participantsOpen ? "is-active" : ""}
                onClick={toggleParticipantsPanel}
                aria-label={participantsOpen ? "Ocultar participantes" : "Mostrar participantes"}
                aria-expanded={participantsOpen}
                title="Participantes"
              >
                <Users size={19}/>
                <span>{participants.length}</span>
              </button>
              <button
                type="button"
                className={chatOpen ? "is-active" : ""}
                onClick={toggleChatPanel}
                aria-label={chatOpen ? "Cerrar chat" : "Abrir chat"}
                aria-expanded={chatOpen}
                title="Chat de la reunión"
              >
                <MessageCircle size={19}/>
                {chatUnread > 0 && <i>{chatUnread > 99 ? "99+" : chatUnread}</i>}
              </button>
            </div>
          </header>
          {(participantsOpen || chatOpen) && (
            <button
              type="button"
              className="ps-meetings-mobile-sheet-backdrop"
              aria-label="Cerrar panel"
              onClick={() => closeMobileMeetingSheet(participantsOpen ? "participants" : "chat")}
            />
          )}
          <div className={"ps-meetings-content" + (participantsOpen ? "" : " has-hidden-participants")}>
            <div className={"ps-meetings-stage" + (!isBackgrounded && screenShareFocused ? " has-focused-screen-share" : "")}>
              {!isBackgrounded && (screenShare || isScreenShareStarting) ? (
                <div
                  className={"ps-meetings-screen-share" + (screenShareFocused ? " is-focused" : "")}
                  aria-busy={isScreenShareStarting}
                  role={screenShare && !screenShare.isLocal ? "button" : undefined}
                  tabIndex={screenShare && !screenShare.isLocal ? 0 : undefined}
                  aria-pressed={screenShare && !screenShare.isLocal ? screenShareFocused : undefined}
                  aria-label={screenShare && !screenShare.isLocal
                    ? (screenShareFocused ? "Volver a mostrar participantes" : "Ampliar pantalla compartida")
                    : undefined}
                  onClick={screenShare && !screenShare.isLocal
                    ? () => setFocusedScreenShareId((current) => current === screenShare?.id ? null : (screenShare?.id ?? null))
                    : undefined}
                  onKeyDown={screenShare && !screenShare.isLocal ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setFocusedScreenShareId((current) => current === screenShare?.id ? null : (screenShare?.id ?? null));
                    }
                  } : undefined}
                >
                  {screenShare ? (
                    <VideoSurface
                      key={screenShare.id}
                      track={screenShare.track}
                      muted={screenShare.isLocal}
                      onFirstFrame={screenShare.isLocal ? handleScreenShareFirstFrame : undefined}
                      showFrameLoader
                    />
                  ) : (
                    <ScreenShareFrameLoader label="Preparando pantalla…"/>
                  )}
                  {screenShare ? (
                    <span className="ps-meetings-stream-label">
                      <MonitorUp size={13}/> Pantalla de {screenShare.participant.name || "Participante"}
                      {!screenShare.isLocal ? (screenShareFocused ? " · Haz clic para volver" : " · Haz clic para ampliar") : ""}
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className={"ps-meetings-participant-grid " + galleryLayout} data-participant-count={isBackgrounded ? galleryParticipants.length : participants.length} data-visible-participant-count={galleryParticipants.length}>
                  {galleryParticipants.length === 0 ? (
                    <div className="ps-meetings-gallery-empty">No hay mosaicos visibles con los filtros actuales.</div>
                  ) : galleryParticipants.map((participant) => {
                    if (!isBackgrounded && displayPreferences.hideOwnView && participant.isLocal) return null;
                    if (!isBackgrounded && displayPreferences.hideParticipantsWithoutVideo && !cameraTracks.some((item) => item.participant.identity === participant.identity)) return null;
                    const cameraTrack = cameraTracks.find((item) => item.participant.identity === participant.identity);
                    const presence = meetingPresence[participant.identity];
                    const participantReactions = meetingReactionBursts.filter((reaction) => reaction.identity === participant.identity);
                    return (
                      <article
                        className={"ps-meetings-camera-tile" + (cameraTrack ? " has-video" : " is-audio-only") + (displayPreferences.showActiveSpeaker && participant.isSpeaking ? " is-speaking" : "") + (participant.isLocal ? " is-local" : "") + (participant.isLocal && displayPreferences.mirrorLocalVideo ? " is-mirrored" : "")}
                        key={participant.identity}
                        data-participant-identity={participant.identity}
                        style={participantAccentStyle(participant.identity, participant.isLocal)}
                        aria-label={(participant.isLocal ? ownDisplayName : (participant.name || participant.identity)) + (cameraTrack ? ", cámara activa" : ", cámara apagada") + (participant.isLocal && !microphoneEnabled ? ", micrófono silenciado" : "")}
                      >
                        {cameraTrack ? (
                          <VideoSurface
                            track={cameraTrack.track}
                            muted={cameraTrack.isLocal}
                            onFirstFrame={cameraTrack.isLocal ? handleCameraFirstFrame : undefined}
                            showFrameLoader={cameraTrack.isLocal && isCameraStarting}
                          />
                        ) : (
                          <div className="ps-meetings-participant-placeholder">
                            <ParticipantAvatar
                              name={participant.isLocal ? ownDisplayName : (participant.name || participant.identity)}
                              speaking={participant.isSpeaking}
                              avatarUrl={participant.isLocal ? (ownAvatarUrl || participantAvatarUrl(participant)) : participantAvatarUrl(participant)}
                              identity={participant.identity}
                              isLocal={participant.isLocal}
                            />
                            {participant.isLocal && isCameraStarting ? <ScreenShareFrameLoader label="Iniciando cámara…"/> : null}
                          </div>
                        )}
                        <span
                          className={"ps-meetings-camera-name" + (participant.isLocal ? " is-local" + (!microphoneEnabled ? " is-muted" : "") : "")}
                          title={participant.isLocal && !microphoneEnabled ? "Tu micrófono está silenciado" : undefined}
                        >
                          {participant.isLocal && !microphoneEnabled && <MicOff size={14} className="ps-meetings-camera-muted-icon" aria-hidden="true"/>}
                          <span className="ps-meetings-camera-name-text">
                            {participant.isLocal ? ownDisplayName : (participant.name || participant.identity)}{participant.isLocal ? " · Tú" : displayPreferences.showActiveSpeaker && participant.isSpeaking ? " · Hablando" : ""}
                          </span>
                        </span>
                        {(presence?.handRaised || presence?.away) && (
                          <div className="ps-meetings-participant-presence" aria-label={presence.away ? "Volverá enseguida" : "Mano levantada"}>
                            {presence.handRaised && <span><Hand size={13}/></span>}
                            {presence.away && <span className="is-away"><Coffee size={13}/> BRB</span>}
                          </div>
                        )}
                        {participantReactions.length > 0 && (
                          <div className="ps-meetings-reaction-bursts" aria-live="polite">
                            {participantReactions.map((reaction) => (
                              <span className="ps-meetings-reaction-burst" key={reaction.id} aria-label={reaction.name + " reaccionó " + reaction.emoji}>
                                {reaction.emoji}
                              </span>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
              {screenShare && !screenShareFocused && participants.some((participant) => !(displayPreferences.hideOwnView && participant.isLocal)) && (
                <div className="ps-meetings-mini-grid">
                  {participants.filter((participant) => !(displayPreferences.hideOwnView && participant.isLocal)).map((participant) => {
                    const cameraTrack = cameraTracks.find((item) => item.participant.identity === participant.identity);
                    const displayName = participant.isLocal ? ownDisplayName : (participant.name || participant.identity);
                    const avatarUrl = participant.isLocal
                      ? (ownAvatarUrl || participantAvatarUrl(participant))
                      : participantAvatarUrl(participant);
                    return (
                      <article className={"ps-meetings-mini-tile" + (cameraTrack ? " has-video" : " is-audio-only")} key={participant.identity}>
                        {cameraTrack ? (
                          <VideoSurface
                            track={cameraTrack.track}
                            muted={cameraTrack.isLocal}
                            onFirstFrame={cameraTrack.isLocal ? handleCameraFirstFrame : undefined}
                          />
                        ) : (
                          <div className="ps-meetings-mini-placeholder">
                            <ParticipantAvatar
                              name={displayName}
                              speaking={participant.isSpeaking}
                              avatarUrl={avatarUrl}
                              identity={participant.identity}
                              isLocal={participant.isLocal}
                            />
                          </div>
                        )}
                        <span>{displayName}{participant.isLocal ? " · Tú" : ""}</span>
                      </article>
                    );
                  })}
                </div>
              )}
              {!screenShare && participants.length === 0 && (
                <div className="ps-meetings-empty-stage">
                  <div className="ps-meetings-empty-orbit"><Volume2 size={30}/></div>
                  <h3>{isStage ? "Escenario abierto" : "Estás conectado"}</h3>
                  <p>Esperando a los demás participantes.</p>
                </div>
              )}
            </div>

            {participantsOpen && !screenShareFocused && (
              <aside className={"ps-meetings-participants" + (mobileSheetExpanded ? " is-expanded" : "") + (mobileSheetDismissing === "participants" ? " is-dismissing" : "")} aria-label="Participantes de la reunión" onAnimationEnd={(event) => { if (event.target === event.currentTarget) event.currentTarget.classList.add("is-entered"); }} onTransitionEnd={(event) => { if (event.target === event.currentTarget && event.propertyName === "transform" && mobileSheetDismissing === "participants") { setParticipantsOpen(false); setMobileSheetDismissing(null); resetMobileMeetingSheetDrag(); } }}>
                <div
                  className="ps-meetings-sheet-grabber"
                  onPointerDown={handleMobileSheetPointerDown}
                  onPointerMove={handleMobileSheetPointerMove}
                  onPointerUp={(event) => handleMobileSheetPointerUp(event, "participants")}
                  onPointerCancel={resetMobileMeetingSheetDrag}
                  aria-hidden="true"
                ><span/></div>
                <header>
                  <span>Participantes</span><strong>{participants.length}</strong>
                  <button type="button" onClick={() => closeMobileMeetingSheet("participants")} aria-label="Cerrar participantes"><X size={17}/></button>
                </header>
                {participantMediaError && (
                  <p className="ps-meetings-participant-control-error" role="alert">{participantMediaError}</p>
                )}
                <div className="ps-meetings-participant-list">
                  {participants.map((participant) => {
                    const displayName = participant.isLocal
                      ? ownDisplayName
                      : (participant.name || participant.identity);
                    const avatarUrl = participant.isLocal
                      ? (ownAvatarUrl || participantAvatarUrl(participant))
                      : participantAvatarUrl(participant);
                    const cameraIsEnabled = participant.isCameraEnabled;
                    const participantMicrophoneEnabled = participant.isMicrophoneEnabled;
                    const microphoneTrackPublished = Boolean(participant.getTrackPublication(Track.Source.Microphone));
                    const cameraTrackPublished = Boolean(participant.getTrackPublication(Track.Source.Camera));
                    const canManageParticipant = permissions?.canModerateParticipants === true && !participant.isLocal;
                    const microphoneActionKey = participant.identity + ":microphone";
                    const cameraActionKey = participant.identity + ":camera";
                    const microphoneBusy = participantMediaBusy[microphoneActionKey] === true;
                    const cameraBusy = participantMediaBusy[cameraActionKey] === true;
                    return (
                      <div className="ps-meetings-participant" key={participant.identity}>
                        <button
                          type="button"
                          className="ps-meetings-participant-profile"
                          onClick={() => onOpenMemberProfile(participant.identity)}
                          aria-label={"Abrir perfil de " + displayName}
                        >
                          <ParticipantAvatar name={displayName} speaking={participant.isSpeaking} avatarUrl={avatarUrl} identity={participant.identity}/>
                          <span className="ps-meetings-participant-name">
                            <strong>{displayName}{participant.isLocal ? " · Tú" : ""}</strong>
                            <small>{participant.isSpeaking ? "Hablando" : participant.isLocal ? "Tu dispositivo" : "En la sala"}</small>
                          </span>
                        </button>
                        <div className="ps-meetings-participant-media-controls">
                          {canManageParticipant ? (
                            <>
                              <button
                                type="button"
                                className={"ps-meetings-participant-media-control" + (participantMicrophoneEnabled ? "" : " is-muted") + (!microphoneTrackPublished ? " is-unavailable" : "")}
                                onClick={() => void setParticipantMedia(participant.identity, "microphone", !participantMicrophoneEnabled)}
                                disabled={microphoneBusy || !microphoneTrackPublished}
                                aria-label={(participantMicrophoneEnabled ? "Silenciar" : "Activar") + " micrófono de " + displayName}
                                title={microphoneTrackPublished
                                  ? (participantMicrophoneEnabled ? "Silenciar" : "Activar") + " micrófono"
                                  : "El miembro debe iniciar su micrófono primero"}
                              >
                                {microphoneBusy
                                  ? <LoaderCircle size={15} className="ps-meetings-spinner"/>
                                  : participantMicrophoneEnabled ? <Mic size={15}/> : <MicOff size={15}/>}
                              </button>
                              <button
                                type="button"
                                className={"ps-meetings-participant-media-control" + (cameraIsEnabled ? "" : " is-muted") + (!cameraTrackPublished ? " is-unavailable" : "")}
                                onClick={() => void setParticipantMedia(participant.identity, "camera", !cameraIsEnabled)}
                                disabled={cameraBusy || !cameraTrackPublished}
                                aria-label={(cameraIsEnabled ? "Desactivar" : "Activar") + " cámara de " + displayName}
                                title={cameraTrackPublished
                                  ? (cameraIsEnabled ? "Desactivar" : "Activar") + " cámara"
                                  : "El miembro debe iniciar su cámara primero"}
                              >
                                {cameraBusy
                                  ? <LoaderCircle size={15} className="ps-meetings-spinner"/>
                                  : cameraIsEnabled ? <Camera size={15}/> : <CameraOff size={15}/>}
                              </button>
                            </>
                          ) : (
                            <>
                              <span className={"ps-meetings-participant-media-state" + (participantMicrophoneEnabled ? "" : " is-muted")} title={participantMicrophoneEnabled ? "Micrófono activo" : "Micrófono silenciado"}>
                                {participantMicrophoneEnabled ? <Mic size={14}/> : <MicOff size={14}/>}
                              </span>
                              <span className={"ps-meetings-participant-media-state" + (cameraIsEnabled ? "" : " is-muted")} title={cameraIsEnabled ? "Cámara activa" : "Cámara apagada"}>
                                {cameraIsEnabled ? <Camera size={14}/> : <CameraOff size={14}/>}
                              </span>
                            </>
                          )}
                          {meetingPresence[participant.identity]?.handRaised && <span className="ps-meetings-roster-status" title="Mano levantada"><Hand size={13}/></span>}
                          {meetingPresence[participant.identity]?.away && <span className="ps-meetings-roster-status is-away" title="Vuelvo enseguida"><Coffee size={13}/></span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {isStage && <p className="ps-meetings-stage-note">Los asistentes escuchan. Los ponentes se habilitan según los permisos de PeakScore.</p>}
              </aside>
            )}
          </div>


          {chatOpen && (
            <aside className={"ps-meetings-chat-panel" + (mobileSheetExpanded ? " is-expanded" : "") + (mobileSheetDismissing === "chat" ? " is-dismissing" : "")} aria-label="Chat de la reunión" onAnimationEnd={(event) => { if (event.target === event.currentTarget) event.currentTarget.classList.add("is-entered"); }} onTransitionEnd={(event) => { if (event.target === event.currentTarget && event.propertyName === "transform" && mobileSheetDismissing === "chat") { setChatOpen(false); chatOpenRef.current = false; setMobileSheetDismissing(null); resetMobileMeetingSheetDrag(); } }}>
              <div
                className="ps-meetings-sheet-grabber"
                onPointerDown={handleMobileSheetPointerDown}
                onPointerMove={handleMobileSheetPointerMove}
                onPointerUp={(event) => handleMobileSheetPointerUp(event, "chat")}
                onPointerCancel={resetMobileMeetingSheetDrag}
                aria-hidden="true"
              ><span/></div>
              <header className="ps-meetings-chat-header">
                <span className="ps-meetings-chat-header-icon"><MessageCircle size={18}/></span>
                <h3>Reunión de {ownDisplayName}</h3>
                <button type="button" onClick={() => closeMobileMeetingSheet("chat")} aria-label="Cerrar chat"><X size={19}/></button>
              </header>

              <div ref={chatHistoryRef} className="ps-meetings-chat-history" role="log" aria-live="polite" aria-relevant="additions">
                <p className="ps-meetings-chat-intro">
                  Los mensajes enviados aquí se comparten con todos los participantes de la reunión.
                </p>
                {chatMessages.map((message) => (
                  <article
                    key={message.id}
                    className={"ps-meetings-chat-message" + (message.author_id === room?.localParticipant.identity ? " is-own" : "")}
                  >
                    <ParticipantAvatar name={message.author_name} avatarUrl={message.avatar_url} identity={message.author_id}/>
                    <div className="ps-meetings-chat-message-content">
                      <div className="ps-meetings-chat-message-meta">
                        <strong>{message.author_name}</strong>
                        {message.pending ? <small className="ps-meetings-chat-pending">Enviando…</small> : <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>}
                      </div>
                      <p>{message.body}</p>
                    </div>
                  </article>
                ))}
              </div>

              {chatFeedback && (
                <div className={"ps-meetings-chat-feedback is-" + chatFeedback.tone} role="alert" aria-live="polite">
                  <div className="ps-meetings-chat-feedback-content">
                    <span className="ps-meetings-chat-feedback-eyebrow">
                      {chatFeedback.tone === "timeout"
                        ? "SUSPENSIÓN TEMPORAL"
                        : chatFeedback.tone === "warning"
                          ? "AVISO DE MODERACIÓN"
                          : chatFeedback.tone === "success"
                            ? "ACCESO RESTABLECIDO"
                            : "AVISO DE LA SALA"}
                    </span>
                    <div className="ps-meetings-chat-feedback-heading">
                      <strong>{chatFeedback.title}</strong>
                    </div>
                    <p>{chatFeedback.message}</p>
                    {typeof chatFeedback.warningCount === "number" && (
                      <div className="ps-meetings-chat-strikes">
                        <span>Faltas verificadas</span>
                        <div
                          className="ps-meetings-chat-strikes-track"
                          role="progressbar"
                          aria-label="Advertencias verificadas"
                          aria-valuemin={0}
                          aria-valuemax={chatFeedback.warningLimit ?? 3}
                          aria-valuenow={Math.min(chatFeedback.warningLimit ?? 3, chatFeedback.warningCount)}
                        >
                          <span style={{ width: (Math.min(chatFeedback.warningLimit ?? 3, chatFeedback.warningCount) / (chatFeedback.warningLimit ?? 3)) * 100 + "%" }}/>
                        </div>
                        <strong>{Math.min(chatFeedback.warningLimit ?? 3, chatFeedback.warningCount)}/{chatFeedback.warningLimit ?? 3}</strong>
                      </div>
                    )}
                    {chatFeedback.tone === "timeout" && chatRemainingSeconds > 0 && (
                      <div className="ps-meetings-chat-feedback-timer">
                        <span>Tiempo restante</span>
                        <strong>{formatMeetingCountdown(chatRemainingSeconds)}</strong>
                      </div>
                    )}
                  </div>
                </div>
              )}



              <div className="ps-meetings-chat-recipient">
                <span>A:</span>
                <span className="ps-meetings-chat-recipient-pill">Chat de grupo de la reunión</span>
              </div>

              <form className="ps-meetings-chat-composer" onSubmit={sendMeetingChat}>
                <div className="ps-meetings-chat-editor">
                  <textarea
                    value={chatDraft}
                    onChange={(event) => setChatDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Escriba el mensaje aquí..."
                    aria-label="Escribir mensaje para la reunión"
                    maxLength={2000}
                    rows={2}
                    disabled={!meetingSessionId || chatMuted}
                    aria-busy={chatSending}
                  />
                  <button type="submit" disabled={!chatDraft.trim() || !meetingSessionId || chatMuted || chatSending} aria-label={chatSending ? "Enviando mensaje" : "Enviar mensaje"} title={chatSending ? "Enviando…" : "Enviar mensaje"}>
                    {chatSending ? <LoaderCircle size={16} className="ps-meetings-chat-send-spinner"/> : <Send size={17}/>}
                  </button>
                </div>
              </form>
            </aside>
          )}
          {deviceNotice && (
            <div className={"ps-meetings-device-notice is-" + deviceNotice.kind} role="status" aria-live="polite">
              <span className="ps-meetings-device-notice-icon" aria-hidden="true">
                {deviceNotice.kind === "camera"
                  ? <CameraOff size={17}/>
                  : deviceNotice.kind === "microphone"
                    ? <MicOff size={17}/>
                    : <Volume2 size={17}/>}
              </span>
              <span className="ps-meetings-device-notice-copy">
                <strong>{deviceNotice.title}</strong>
                <small>{deviceNotice.message}</small>
              </span>
            </div>
          )}
          <div
            className={"ps-meetings-controlbar" + (!controlsVisible ? " is-hidden" : "")}
            onPointerEnter={handleControlbarPointerEnter}
            onPointerLeave={handleControlbarPointerLeave}
            onFocusCapture={() => setControlsVisible(true)}
            aria-hidden={!controlsVisible}
          >
            <div className="ps-meetings-controls">
              <div className="ps-meetings-control-group ps-meetings-device-wrap" data-mobile-av-control="microphone">
                <div className={"ps-meetings-split-control" + (microphoneEnabled ? " is-enabled" : " is-muted")}>
                  <button type="button" className={"ps-meetings-control" + (microphoneEnabled ? " is-active" : " is-muted") + (microphoneEnabled && isLocalSpeaking ? " is-speaking" : "")}
                    data-tooltip={!canSpeak ? "Solo los ponentes pueden activar el micrófono" : microphoneEnabled ? (isLocalSpeaking ? "Estás hablando" : "Silenciar micrófono") : "Activar micrófono"}
                    onClick={() => void toggleMicrophone()} disabled={!canSpeak || busyControl !== null}
                    aria-label={canSpeak ? (microphoneEnabled ? "Silenciar micrófono" : "Activar micrófono") : "Solo los ponentes pueden activar el micrófono"}>
                    {busyControl === "mic" ? <LoaderCircle size={19} className="ps-meetings-spinner"/> : microphoneEnabled ? <Mic size={19}/> : <MicOff size={19}/>}
                  </button>
                  <button type="button" className="ps-meetings-device-chevron" onClick={() => void openDeviceMenu("microphone")}
                    aria-label="Opciones de micrófono y altavoces" data-tooltip="Elegir entrada y salida de audio" aria-expanded={deviceMenu === "microphone"}>
                    <ChevronDown size={14}/>
                  </button>
                </div>
                <small>{microphoneEnabled ? "Silenciar" : "Cancelar silencio"}</small>
                {deviceMenu === "microphone" && mountDeviceMenu(
                  <div className="ps-meetings-device-menu ps-meetings-device-menu-portal ps-meetings-device-menu-mobile-portal" role="dialog" aria-label="Dispositivos de audio">
                    <div className="ps-meetings-device-menu-mobile-head">
                      <strong>Audio y dispositivos</strong>
                      <button type="button" onClick={() => setDeviceMenu(null)} aria-label="Cerrar opciones de audio"><X size={17}/></button>
                    </div>
                    <header>Dispositivo de entrada</header>
                    {devicesLoading ? <p className="ps-meetings-menu-empty">Buscando dispositivos…</p> : audioInputs.length ? audioInputs.map((device,index) => (
                      <button type="button" key={device.deviceId || "audio-in-"+index}
                        className={"ps-meetings-device-option" + (activeAudioInput === device.deviceId ? " is-selected" : "")}
                        onClick={() => void selectMeetingDevice("audioinput",device.deviceId)}
                        aria-pressed={activeAudioInput === device.deviceId}>
                        <span>{device.label || "Micrófono " +(index+1)}</span>
                        {activeAudioInput === device.deviceId && <Check size={14}/>}
                      </button>
                    )) : null}
                    <header className="is-separated">Dispositivo de salida</header>
                    {audioOutputs.length ? audioOutputs.map((device,index) => (
                      <button type="button" key={device.deviceId || "audio-out-"+index}
                        className={"ps-meetings-device-option" + (activeAudioOutput === device.deviceId ? " is-selected" : "")}
                        onClick={() => void selectMeetingDevice("audiooutput",device.deviceId)}
                        aria-pressed={activeAudioOutput === device.deviceId}>
                        <span>{device.label || "Salida de audio " +(index+1)}</span>
                        {activeAudioOutput === device.deviceId && <Check size={14}/>}
                      </button>
                    )) : <p className="ps-meetings-menu-empty">La salida se controla desde el navegador o el sistema.</p>}
                    <label className="ps-meetings-volume-control">
                      <span>Volumen de salida <strong>{speakerVolume}%</strong></span>
                      <input type="range" min="0" max="100" step="1" value={speakerVolume}
                        style={{ "--ps-volume-progress": speakerVolume + "%" } as CSSProperties}
                        onChange={(event) => setSpeakerVolume(Number(event.target.value))}/>
                    </label>
                    <header className="is-separated">Optimización de audio</header>
                    <p className="ps-meetings-setting-note">Perfiles rápidos para adaptar el micrófono a reuniones o contenido multimedia.</p>
                    <div className="ps-meetings-audio-presets">
                      <button
                        type="button"
                        className={Object.values(audioProcessing).every(Boolean) ? "is-selected" : ""}
                        onClick={() => void applyAudioProcessing(DEFAULT_AUDIO_PROCESSING)}
                        aria-pressed={Object.values(audioProcessing).every(Boolean)}
                      >Voz clara</button>
                      <button
                        type="button"
                        className={Object.values(audioProcessing).every((enabled) => !enabled) ? "is-selected" : ""}
                        onClick={() => void applyAudioProcessing({ echoCancellation: false, noiseSuppression: false, autoGainControl: false })}
                        aria-pressed={Object.values(audioProcessing).every((enabled) => !enabled)}
                      >Streaming / música</button>
                    </div>
                    <p className="ps-meetings-setting-note">El audio original conserva música y sonidos ambientales. Usa auriculares para evitar el retorno.</p>
                    <label className="ps-meetings-setting-row">
                      <span><strong>Cancelación de eco</strong><small>Evita que el sonido de los altavoces vuelva al micrófono.</small></span>
                      <input type="checkbox" checked={audioProcessing.echoCancellation}
                        onChange={(event) => void applyAudioProcessing({ ...audioProcessing, echoCancellation: event.target.checked })}/>
                    </label>
                    <label className="ps-meetings-setting-row">
                      <span><strong>Supresión de ruido</strong><small>Filtra teclado, ventiladores y ruido ambiente cuando el navegador lo admite.</small></span>
                      <input type="checkbox" checked={audioProcessing.noiseSuppression}
                        onChange={(event) => void applyAudioProcessing({ ...audioProcessing, noiseSuppression: event.target.checked })}/>
                    </label>
                    <label className="ps-meetings-setting-row">
                      <span><strong>Ganancia automática</strong><small>Compensa las variaciones del volumen de tu voz.</small></span>
                      <input type="checkbox" checked={audioProcessing.autoGainControl}
                        onChange={(event) => void applyAudioProcessing({ ...audioProcessing, autoGainControl: event.target.checked })}/>
                    </label>
                  </div>
                )}
              </div>

              <div className="ps-meetings-control-group ps-meetings-device-wrap" data-mobile-av-control="camera">
                <div className={"ps-meetings-split-control" + (cameraEnabled ? " is-enabled" : " is-camera-off")}>
                  <button type="button" className={"ps-meetings-control" + (cameraEnabled ? " is-active is-camera-on" : " is-camera-off")}
                    data-tooltip={!permissions?.canUseCamera ? "La cámara no está habilitada en este canal" : cameraEnabled ? "Apagar cámara" : "Iniciar cámara"}
                    onClick={() => void toggleCamera()} disabled={!permissions?.canUseCamera || busyControl !== null}
                    aria-label={permissions?.canUseCamera ? (cameraEnabled ? "Apagar cámara" : "Encender cámara") : "La cámara no está habilitada en este canal"}>
                    {busyControl === "camera" ? <LoaderCircle size={19} className="ps-meetings-spinner"/> : cameraEnabled ? <Camera size={19}/> : <CameraOff size={19}/>}
                  </button>
                  <button type="button" className="ps-meetings-device-chevron" onClick={() => void openDeviceMenu("camera")}
                    aria-label="Opciones de cámara" data-tooltip="Elegir cámara y calidad" aria-expanded={deviceMenu === "camera"}>
                    <ChevronDown size={14}/>
                  </button>
                </div>
                <small>Video</small>
                {deviceMenu === "camera" && mountDeviceMenu(
                  <div className="ps-meetings-device-menu ps-meetings-device-menu-portal ps-meetings-device-menu-mobile-portal" role="dialog" aria-label="Dispositivos de cámara">
                    <div className="ps-meetings-device-menu-mobile-head">
                      <strong>Cámara y efectos</strong>
                      <button type="button" onClick={() => setDeviceMenu(null)} aria-label="Cerrar opciones de cámara"><X size={17}/></button>
                    </div>
                    <header>Cámara</header>
                    {!cameraEnabled && (
                      <section className="ps-meetings-camera-preview-card" aria-label="Prueba de vídeo">
                        <div className={"ps-meetings-camera-preview-stage" + (cameraPreviewTrack ? " has-preview" : "")}>
                          {cameraPreviewTrack ? (
                            <video
                              ref={cameraPreviewVideoRef}
                              autoPlay
                              muted
                              playsInline
                              aria-label="Vista previa privada de la cámara"
                            />
                          ) : (
                            <div className="ps-meetings-camera-preview-placeholder">
                              <Camera size={23}/>
                              <strong>Vista previa de cámara</strong>
                              <small>Comprueba el encuadre y tus efectos antes de salir en vivo.</small>
                            </div>
                          )}
                        </div>
                        <div className="ps-meetings-camera-preview-footer">
                          <span>
                            <strong>Prueba de vídeo</strong>
                            <small>Solo tú puedes verla. No se transmite a la sala.</small>
                          </span>
                          <button
                            type="button"
                            onClick={() => cameraPreviewTrack ? void stopCameraPreview() : void startCameraPreview()}
                            disabled={cameraPreviewBusy || busyControl !== null || backgroundBusy}
                          >
                            {cameraPreviewBusy
                              ? <><LoaderCircle size={14} className="ps-meetings-spinner"/> Preparando…</>
                              : cameraPreviewTrack ? "Detener prueba" : "Probar vídeo"}
                          </button>
                        </div>
                        {cameraPreviewError && <p className="ps-meetings-camera-preview-error" role="alert">{cameraPreviewError}</p>}
                      </section>
                    )}
                    {devicesLoading ? <p className="ps-meetings-menu-empty">Buscando cámaras…</p> : videoInputs.length ? videoInputs.map((device,index) => (
                      <button type="button" key={device.deviceId || "video-"+index}
                        className={"ps-meetings-device-option" + (activeVideoInput === device.deviceId ? " is-selected" : "")}
                        onClick={() => void selectMeetingDevice("videoinput",device.deviceId)}
                        aria-pressed={activeVideoInput === device.deviceId}>
                        <span>{device.label || "Cámara " +(index+1)}</span>
                        {activeVideoInput === device.deviceId && <Check size={14}/>}
                      </button>
                    )) : null}
                    <header className="is-separated">Calidad de cámara</header>
                    <div className="ps-meetings-camera-quality-grid">
                      {(["economy", "balanced", "high"] as CameraQualityPreset[]).map((preset) => {
                        const option = CAMERA_CAPTURE_PRESETS[preset];
                        return (
                          <button
                            type="button"
                            key={preset}
                            className={"ps-meetings-camera-quality-option" + (cameraQuality === preset ? " is-selected" : "")}
                            onClick={() => void applyCameraQuality(preset)}
                            aria-pressed={cameraQuality === preset}
                          >
                            <strong>{option.label}</strong>
                            <small>{option.detail}</small>
                          </button>
                        );
                      })}
                    </div>
                    {permissions?.canUseCamera && (
                      <>
                        <header className="is-separated">Fondo y efectos</header>
                        <div className="ps-meetings-effect-toggle-row">
                          <span className="ps-meetings-effect-toggle-copy">
                            <strong>Eliminar mi fondo</strong>
                            <small>Recorte de persona · fondo negro</small>
                          </span>
                          <button
                            type="button"
                            role="switch"
                            className={"ps-meetings-effect-switch" + (backgroundMode === "cutout" ? " is-on" : "")}
                            aria-checked={backgroundMode === "cutout"}
                            aria-label="Eliminar mi fondo"
                            disabled={backgroundBusy}
                            onClick={() => void applyBackgroundEffect(backgroundMode === "cutout" ? "none" : "cutout")}
                          ><span/></button>
                        </div>
                        {(["blur", "blur-strong"] as const).map((mode) => {
                          const option = BACKGROUND_OPTIONS.find((item) => item.id === mode)!;
                          const selected = backgroundMode === mode;
                          return (
                            <div className="ps-meetings-effect-toggle-row" key={mode}>
                              <span className="ps-meetings-effect-toggle-copy">
                                <strong>{option.label}</strong>
                                <small>{option.detail}</small>
                              </span>
                              <button
                                type="button"
                                role="switch"
                                className={"ps-meetings-effect-switch" + (selected ? " is-on" : "")}
                                aria-checked={selected}
                                aria-label={option.label}
                                disabled={backgroundBusy}
                                onClick={() => void applyBackgroundEffect(selected ? "none" : mode)}
                              ><span/></button>
                            </div>
                          );
                        })}
                        {backgroundBusy && <p className="ps-meetings-menu-empty">Preparando efecto de cámara…</p>}
                        <div className="ps-meetings-background-grid">
                          {BACKGROUND_OPTIONS.filter((option) => Boolean(option.image && permissions?.canUseBackgroundEffects)).map((option) => (
                            <button
                              type="button"
                              key={option.id}
                              className={"ps-meetings-background-option" + (backgroundMode === option.id ? " is-selected" : "")}
                              onClick={() => void applyBackgroundEffect(option.id)}
                              disabled={backgroundBusy}
                              aria-pressed={backgroundMode === option.id}
                            >
                              {option.image && <span className="ps-meetings-background-library-preview" style={{ backgroundImage: "url(" + option.image + ")" }} />}
                              <span className="ps-meetings-effect-option-copy">
                                <strong>{option.label}</strong>
                                <small>{option.detail}</small>
                              </span>
                              {backgroundMode === option.id && <Check size={16} aria-hidden="true"/>}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {permissions?.canShareScreen && (
                <div className="ps-meetings-control-group">
                  <button type="button" className={"ps-meetings-control" + (screenShareEnabled ? " is-active is-sharing" : "")}
                    data-tooltip={screenShareTakenByAnother
                      ? (screenShare?.participant.name || "Otra persona") + " está compartiendo pantalla"
                      : screenShareEnabled ? "Dejar de compartir" : "Compartir pantalla"}
                    onClick={() => void toggleScreenShare()} disabled={busyControl !== null || screenShareTakenByAnother}
                    aria-label={screenShareTakenByAnother
                      ? "Otra persona está compartiendo pantalla"
                      : screenShareEnabled ? "Dejar de compartir pantalla" : "Compartir pantalla"}>
                    {busyControl === "screen" || isScreenShareStarting ? <LoaderCircle size={19} className="ps-meetings-spinner"/> : <MonitorUp size={19}/>}
                  </button>
                  <small>{screenShareEnabled ? "Dejar de compartir" : "Compartir"}</small>
                </div>
              )}

              <div className="ps-meetings-control-group">
                <button type="button" className={"ps-meetings-control" + (chatOpen ? " is-active" : "")}
                  data-tooltip={chatOpen ? "Cerrar chat de la reunión" : "Abrir chat de la reunión"}
                  onClick={toggleChatPanel}
                  aria-label={chatOpen ? "Cerrar chat" : "Abrir chat"}
                  aria-expanded={chatOpen}>
                  <MessageCircle size={19}/>
                  {chatUnread > 0 && <span className="ps-meetings-control-count">{chatUnread}</span>}
                </button>
                <small>Chat</small>
              </div>

              <div className="ps-meetings-control-group ps-meetings-reaction-control">
                <button ref={reactionTriggerRef} type="button" className={"ps-meetings-control" + (reactionsOpen ? " is-active" : "")}
                  data-tooltip="Reacciones"
                  onClick={toggleReactionsPanel}
                  aria-label={reactionsOpen ? "Cerrar reacciones" : "Abrir reacciones"}
                  aria-expanded={reactionsOpen}>
                  <Heart size={19}/>
                </button>
                <small>React</small>
              </div>

              <div className="ps-meetings-control-group">
                <button type="button" className={"ps-meetings-control" + (participantsOpen ? " is-active" : "")}
                  data-tooltip="Participantes"
                  onClick={toggleParticipantsPanel}
                  aria-label={participantsOpen ? "Ocultar participantes" : "Mostrar participantes"}
                  aria-expanded={participantsOpen}>
                  <Users size={19}/>
                  <span className="ps-meetings-control-count">{participants.length}</span>
                </button>
                <small>Participantes</small>
              </div>

              {permissions?.canUseSoundboard && (
              <div ref={soundboardWrapRef} className="ps-meetings-control-group ps-meetings-sound-wrap">
                <button type="button" className={"ps-meetings-control" + (soundboardOpen ? " is-active" : "")}
                  data-tooltip={soundboardOpen ? "Cerrar biblioteca de sonidos" : "Abrir biblioteca de sonidos"}
                  onClick={() => { setSoundboardOpen((open) => !open); setDeviceMenu(null); setMoreMenuOpen(false); }}
                  aria-label="Abrir soundboard" aria-expanded={soundboardOpen}>
                  <Ear size={19}/>
                </button>
                <small>Sonidos</small>
                {soundboardOpen && (
                  <div className="ps-meetings-sound-menu" role="dialog" aria-label="Soundboard de PeakScore">
                    <div className="ps-meetings-sound-heading is-minimal">
                      <button type="button" onClick={() => setSoundboardOpen(false)} aria-label="Cerrar sonidos"><X size={17}/></button>
                    </div>
                    {recentMeetingSounds.length > 0 && (
                      <section className="ps-meetings-sound-section">
                        <h4>Usados recientemente</h4>
                        <div className="ps-meetings-sound-grid is-recent">
                          {recentMeetingSounds.map((sound) => (
                            <button type="button" key={"recent-"+sound.id} onClick={() => void playSoundboard(sound.id)} title={sound.description}>
                              <span className="ps-meetings-sound-icon">
                                <span className={"ps-meetings-sound-emoji is-" + sound.id} aria-hidden="true">{MEETING_SOUND_EMOJI[sound.id]}</span>
                              </span>
                              <strong>{sound.label}</strong>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                    <section className="ps-meetings-sound-section">
                      <h4>Biblioteca de sonidos</h4>
                      {MEETING_SOUND_CATEGORIES.map((category) => {
                        const sounds = filteredMeetingSounds.filter((sound) => sound.category === category);
                        if (!sounds.length) return null;
                        return (
                          <div className="ps-meetings-sound-category" key={category}>
                            <h5>{category}</h5>
                            <div className="ps-meetings-sound-grid">
                              {sounds.map((sound) => (
                                <button type="button" key={sound.id} onClick={() => void playSoundboard(sound.id)} title={sound.description} aria-label={"Reproducir " + sound.label}>
                                  <span className="ps-meetings-sound-icon">
                                    <span className={"ps-meetings-sound-emoji is-" + sound.id} aria-hidden="true">{MEETING_SOUND_EMOJI[sound.id]}</span>
                                  </span>
                                  <strong>{sound.label}</strong><small>{sound.description}</small>
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </section>
                  </div>
                )}
              </div>

              )}

              <div className="ps-meetings-control-group ps-meetings-more-wrap">
                <button type="button" className={"ps-meetings-control" + (moreMenuOpen ? " is-active" : "")}
                  data-tooltip={moreMenuOpen ? "Cerrar opciones" : "Más opciones de la reunión"}
                  onClick={() => setMoreMenuOpen((open) => !open)}
                  aria-label="Más opciones de reunión" aria-expanded={moreMenuOpen}>
                  <MoreHorizontal size={20}/>
                </button>
                <small>Más</small>
                {moreMenuOpen && (
                  <div className="ps-meetings-more-menu" role="menu">
                    <button type="button" className="ps-meetings-mobile-hide-fullscreen" role="menuitem" onClick={() => { void toggleFullscreen(); setMoreMenuOpen(false); }}>
                      {isFullscreen ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}
                      {isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
                    </button>
                    {!audioUnlocked && (
                      <button type="button" role="menuitem" onClick={() => {
                        // This click unlocks remote meeting playback; it must not
                        // impersonate a microphone-on event cue.
                        void room?.startAudio()
                          .then(() => setAudioUnlocked(true))
                          .catch(() => setAudioUnlocked(false));
                        setMoreMenuOpen(false);
                      }}>
                        <Volume2 size={15}/>Activar audio de la reunión
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="ps-meetings-control-group">
                <button type="button" className="ps-meetings-control ps-meetings-leave" data-tooltip="Salir de la reunión" onClick={leaveMeeting} aria-label="Salir de la reunión">
                  <PhoneOff size={19}/>
                </button>
                <small>Salir</small>
              </div>
            </div>

          </div>
          {reactionsOpen && (
            <aside ref={reactionPanelRef} className="ps-meetings-reaction-panel" aria-label="Reacciones de la reunión">
              <div className="ps-meetings-reaction-quick" aria-label="Reacciones rápidas">
                {QUICK_MEETING_REACTIONS.map(({ emoji, label }) => (
                  <button type="button" className="ps-meetings-reaction-option" key={emoji}
                    onClick={() => void sendMeetingReaction(formatMeetingReaction(emoji))}
                    aria-label={"Enviar " + label} data-reaction-label={label}>
                    <span className="ps-meetings-reaction-option-emoji">{formatMeetingReaction(emoji)}</span>
                    <small>{label}</small>
                  </button>
                ))}
                <button type="button" className={"ps-meetings-reaction-option is-catalog" + (allReactionsOpen ? " is-selected" : "")}
                  onClick={() => setAllReactionsOpen((open) => !open)}
                  aria-label={allReactionsOpen ? "Cerrar catálogo de gestos" : "Ver todos los gestos"}
                  data-reaction-label={allReactionsOpen ? "Cerrar catálogo" : "Todos"}>
                  <MoreHorizontal size={19}/>
                  <small>{allReactionsOpen ? "Cerrar" : "Todos"}</small>
                </button>
              </div>
              <div className="ps-meetings-reaction-presets" aria-label="Señales rápidas">
                {MEETING_REACTION_PRESETS.map(({ emoji, label }) => (
                  <button type="button" className="ps-meetings-reaction-option" key={emoji}
                    onClick={() => void sendMeetingReaction(emoji)}
                    aria-label={"Enviar señal: " + label} data-reaction-label={label}>
                    <span className="ps-meetings-reaction-option-emoji">{emoji}</span>
                    <small>{label === "Correcto" ? "De acuerdo" : label === "Volver" ? "Repetir" : label === "Seguir" ? "Continuar" : label}</small>
                  </button>
                ))}
              </div>
              {allReactionsOpen && (
                <div className="ps-meetings-reaction-grid" aria-label="Catálogo completo de gestos">
                  {MEETING_REACTION_GRID.map((emoji, index) => (
                    <button type="button" key={emoji + "-" + index}
                      onClick={() => void sendMeetingReaction(formatMeetingReaction(emoji))}
                      aria-label={"Enviar " + getMeetingReactionLabel(emoji)}
                      data-reaction-label={getMeetingReactionLabel(emoji)}>
                      {formatMeetingReaction(emoji)}
                    </button>
                  ))}
                </div>
              )}
              <div className="ps-meetings-reaction-actions">
                <button type="button" className={currentLocalPresence?.handRaised ? "is-selected" : ""} onClick={() => void toggleMeetingHand()} aria-pressed={Boolean(currentLocalPresence?.handRaised)}>
                  <Hand size={17}/><span>{currentLocalPresence?.handRaised ? "Retirar la mano" : "Pedir turno"}</span>
                </button>
                <button type="button" className={currentLocalPresence?.away ? "is-selected" : ""} onClick={() => void toggleMeetingAway()} aria-pressed={Boolean(currentLocalPresence?.away)}>
                  <Coffee size={17}/><span>{currentLocalPresence?.away ? "Ya estoy aquí" : "Tomar una pausa"}</span>
                </button>
              </div>
              <button type="button" className="ps-meetings-reaction-tone" onClick={() => setReactionToneIndex((index) => (index + 1) % MEETING_SKIN_TONES.length)}>
                <span>{formatMeetingReaction("👋")}</span> Tono de piel
              </button>
            </aside>
          )}
          <div className="ps-meetings-audio-renderers" aria-hidden="true">
            {remoteAudioTracks.map((item) => <AudioSurface key={item.id} track={item.track} volume={speakerVolume / 100}/>)}
          </div>
        </>
      )}
    </section>

      {mediaPermissionDialog && (
        <div
          className="ps-meetings-permission-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) { setMediaPermissionDialog(null); setMediaPermissionHint(""); }
          }}
        >
          <section
            className="ps-meetings-permission-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ps-meetings-permission-title"
            aria-describedby="ps-meetings-permission-description"
          >
            <button
              type="button"
              className="ps-meetings-permission-close"
              onClick={() => { setMediaPermissionDialog(null); setMediaPermissionHint(""); }}
              aria-label="Cerrar aviso"
            >
              ×
            </button>
            <p className="ps-meetings-permission-eyebrow">PERMISOS DEL DISPOSITIVO</p>
            <h2 id="ps-meetings-permission-title">
              Solicitar acceso al {mediaPermissionDialog === "microphone" ? "micrófono" : "cámara"}
            </h2>
            <p id="ps-meetings-permission-description" aria-live="polite">
              {mediaPermissionHint || ("PeakScore solicitará acceso a " + (mediaPermissionDialog === "microphone" ? "tu micrófono" : "tu cámara") + " solo cuando pulses «Solicitar una vez».")}
            </p>
            <div className="ps-meetings-permission-steps">
              <strong>Cómo habilitarlo</strong>
              <ol>
                <li>La captura se solicita directamente a LiveKit; PeakScore no abre una segunda captura de prueba ni mantiene un permiso permanente.</li>
                <li>Si Chrome muestra «Se permite {mediaPermissionDialog === "microphone" ? "micrófono" : "cámara"}», deja ese permiso como está. Si muestra «Bloquear», cámbialo a «Preguntar».</li>
                <li>Revisa Windows → Configuración → Privacidad y seguridad → {mediaPermissionDialog === "microphone" ? "Micrófono" : "Cámara"} y permite el acceso a aplicaciones de escritorio. Cierra otras apps que puedan ocupar el dispositivo.</li>
                <li>Vuelve a PeakScore y pulsa «Solicitar una vez». Si Chrome pregunta, puedes elegir «Permitir esta vez» cuando esté disponible.</li>
              </ol>
            </div>
            <div className="ps-meetings-permission-actions">
              <button
                type="button"
                className="ps-meetings-permission-secondary"
                onClick={() => {
                  const target = mediaPermissionDialog;
                  setMediaPermissionDialog(null);
                  setMediaPermissionHint("");
                  void openDeviceMenu(target);
                }}
              >
                Elegir dispositivo
              </button>
              <button
                type="button"
                className="ps-meetings-permission-primary"
                onClick={() => {
                  const target = mediaPermissionDialog;
                  if (target) void retryMediaPermission(target);
                }}
                disabled={permissionRetryBusy || busyControl !== null}
              >
                {permissionRetryBusy ? "Comprobando…" : "Reintentar"}
              </button>
            </div>
            <p className="ps-meetings-permission-footnote">
              PeakScore nunca activa el micrófono ni la cámara sin una acción tuya.
            </p>
          </section>
        </div>
      )}
    </>
  );
  // The minimized desktop call must escape the chat column's stacking and
  // clipping contexts, while the active room keeps its original layout.
  return isBackgrounded && typeof document !== "undefined"
    ? createPortal(meetingRoomSurface, document.body)
    : meetingRoomSurface;
}
