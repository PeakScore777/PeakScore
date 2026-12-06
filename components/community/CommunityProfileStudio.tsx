"use client";

import "@/app/community-editor-global.css";
import "@/app/community-name-editor.css";
import "@/app/community-profile-status-preview.css";
import Image from "next/image";
import CommunityNameplateCatalog from "@/components/community/CommunityNameplateCatalog";
import CommunityNameplateMedia, { type CommunityNameplateAsset } from "@/components/community/CommunityNameplateMedia";
import { PencilLoader } from "@/components/loading-ui/pencil-loader";
import { displayNameColorForEffect } from "@/components/community/display-name-color";
import { normalizeFuzzyTextSettings, type FuzzyTextSettings } from "@/components/community/fuzzy-text-settings";
import { createPortal } from "react-dom";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import {
  Camera, Check, Film, ImagePlus, Pencil,
  LoaderCircle, Plus, Save, Smile, Trash2, Type, Undo2, X,
} from "lucide-react";

type PlateStyle = "classic" | "grid" | "arcade" | "signal";
type DisplayNameStyle = "classic" | "tempo" | "sakura" | "jellybean" | "modern" | "medieval" | "8bit" | "vampyre" | "monkey-bars" | "mainframe" | "headbang" | "journal" | "display" | "editorial" | "elegant" | "geometric" | "retro" | "handwritten" | "signature" | "techno" | "rounded" | "stencil" | "discord-display" | "creator-sans" | "stream-mono" | "street-block" | "action-condensed" | "cyber-racer" | "epic-rpg";
type DisplayNameFontCategory = "core" | "editorial" | "gaming" | "artistic";
type DisplayNameEffect = "plain" | "gradient" | "gradient-flow" | "neon" | "toon" | "pop" | "gummy" | "prism" | "chromaflow";
type DisplayNameAnimation = "decrypt" | "shuffle-blur" | "shuffle-flip" | "shuffle" | "inkline" | "halo-signal" | "domino-flow" | "mistfall" | "depth-lift";
type DisplayNameColor = "default" | "pink" | "green" | "blue" | "purple" | "magenta" | "red" | "gold" | "coral" | "salmon" | "orange" | "amber" | "yellow" | "lime" | "emerald" | "mint" | "teal" | "cyan" | "sky" | "ice" | "indigo" | "violet" | "lavender" | "fuchsia" | "plum" | "crimson" | "peach" | "periwinkle" | "orchid" | "silver" | "white" | "black" | "gray" | "brown" | "cream" | "custom-gradient";
type AvatarFrame = "none" | "solar" | "violet" | "cyan" | "ember";
type PickerKind = "avatarFrame" | "avatarDecoration" | "profileFrame" | "profileEffect" | "plate" | "nameStyle";
type AvatarDecorationId = "none" | "bloom" | "electric" | "glitch";
type ProfileFrameId = "none" | "obsidian" | "lunar" | "crimson" | "aurora";
type ProfileEffectId = "none" | "aurora" | "embers" | "starlight" | "scanline";
type StatusDuration = "30m" | "1h" | "4h" | "1d" | "1w" | "never";

type PosterCollectionItem = {
  id: string;
  title: string;
  url: string;
  thumbnailUrl?: string | null;
  contentType: "video/mp4" | "video/webm";
  fileSizeBytes: number;
};

async function createPosterThumbnail(file: File): Promise<File | null> {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return null;
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objectUrl;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("thumbnail-timeout")), 1900);
      const cleanup = () => {
        window.clearTimeout(timeout);
        video.removeEventListener("loadeddata", onReady);
        video.removeEventListener("error", onError);
      };
      const onReady = () => { cleanup(); resolve(); };
      const onError = () => { cleanup(); reject(new Error("thumbnail-decode")); };
      video.addEventListener("loadeddata", onReady, { once: true });
      video.addEventListener("error", onError, { once: true });
      video.load();
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) onReady();
    });
    const sourceWidth = video.videoWidth || 640;
    const sourceHeight = video.videoHeight || 360;
    const scale = Math.min(1, 640 / sourceWidth, 360 / sourceHeight);
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return null;
    context.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78));
    if (!blob || blob.size <= 0 || blob.size > 450 * 1024) return null;
    return new File([blob], "banner-preview.jpg", { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    // Thumbnail generation is an enhancement only. Never block a valid MP4 upload.
    return null;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

type CommunityIdentity = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  bannerUrl?: string | null;
  bannerType?: "image" | "video";
  bannerPreviewUrl?: string | null;
  bannerPosterId?: string | null;
  cardColor?: string;
  themeColorSecondary?: string;
  plateStyle?: PlateStyle;
  displayNameStyle?: DisplayNameStyle;
  displayNameEffect?: DisplayNameEffect;
  displayNameAnimation?: DisplayNameAnimation;
  displayNameFuzzySettings?: FuzzyTextSettings;
  displayNameColor?: DisplayNameColor;
  displayNameGradientStart?: string;
  displayNameGradientEnd?: string;
  displayNamePrismColors?: string[];
  accentColor?: string;
  avatarFrame?: AvatarFrame;
  avatarDecorationId?: AvatarDecorationId;
  profileFrameId?: ProfileFrameId;
  profileEffectId?: ProfileEffectId;
  nameplate?: CommunityNameplateAsset | null;
  statusExpiresAt?: string | null;
  memberNumber?: number | null;
  accountName?: string | null;
  pronouns?: string;
  statusText: string;
  about: string;
  joinedAt: string;
  roles: { roleKey: string; label: string; badgeColor: string }[];
  isOwnProfile: boolean;
  appearanceReady?: boolean;
};

const DEFAULT_COMMUNITY_AVATAR = "/avatars/default-user.png";
const DEFAULT_COMMUNITY_BANNER = "/images/profile/default-new-member-banner.png";

type Props = {
  userId: string;
  initialProfile: CommunityIdentity;
  onClose: () => void;
  onSaved: (profileUpdate?: Partial<CommunityIdentity>) => void;
  onNameplateEquipped?: (plate: CommunityNameplateAsset | null) => void;
  isOnline: boolean;
  surfaceMode?: "light" | "dark";
};

/* From Uiverse.io by abrahamcalsin - https://uiverse.io/abrahamcalsin/serious-turkey-52
 * MIT License, Copyright (c) abrahamcalsin (Abraham Calsin)
 */
function CommunityAvatarApplySpinner() {
  return (
    <span className="ps-community-avatar-apply-dot-spinner" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <span key={index} className="ps-community-avatar-apply-dot-spinner__dot"/>
      ))}
    </span>
  );
}
const COMMUNITY_PROFILE_ROLE_ICON_PATHS: Record<string, string> = {
  fundador: "/images/community/roles/founder.png",
  administrador: "/images/community/roles/admin.png",
  moderador: "/images/community/roles/moderator.png",
  profesor: "/images/community/roles/professor.png",
  docente: "/images/community/roles/professor.png",
  miembro: "/images/community/roles/miembro.png",
};


const FRAMES: { id: AvatarFrame; label: string; description: string }[] = [
  { id: "none", label: "Ninguno", description: "Avatar limpio" },
  { id: "solar", label: "Solar", description: "Borde cálido" },
  { id: "violet", label: "Prisma", description: "Violeta sutil" },
  { id: "cyan", label: "Pulse", description: "Azul frío" },
  { id: "ember", label: "Ember", description: "Rojo intenso" },
];

const PLATES: { id: PlateStyle; label: string; description: string }[] = [
  { id: "classic", label: "Clásica", description: "Limpia y discreta" },
  { id: "grid", label: "Pixel Grid", description: "Retícula GameCode" },
  { id: "arcade", label: "Arcade", description: "Acento verde lima" },
  { id: "signal", label: "Signal", description: "Línea técnica" },
];

const STATUS_EMOJI_CATEGORIES = ["Todos", "Frecuentes", "Caritas", "Gestos", "Naturaleza", "Objetos", "Símbolos"] as const;
const STATUS_EMOJI_ITEMS: { emoji: string; name: string; category: typeof STATUS_EMOJI_CATEGORIES[number] }[] = [
  { emoji: "😀", name: "cara feliz sonrisa", category: "Caritas" }, { emoji: "😃", name: "cara sonrisa", category: "Caritas" },
  { emoji: "😄", name: "risa feliz", category: "Caritas" }, { emoji: "😁", name: "sonrisa dientes", category: "Caritas" },
  { emoji: "😆", name: "reir", category: "Caritas" }, { emoji: "😅", name: "sudor risa", category: "Caritas" },
  { emoji: "😂", name: "llorar risa", category: "Frecuentes" }, { emoji: "🤣", name: "rodar risa", category: "Caritas" },
  { emoji: "🥹", name: "emocionado lagrimas", category: "Caritas" }, { emoji: "😊", name: "sonrojado", category: "Caritas" },
  { emoji: "😍", name: "enamorado ojos corazon", category: "Frecuentes" }, { emoji: "🥰", name: "amor corazones", category: "Caritas" },
  { emoji: "😘", name: "beso", category: "Caritas" }, { emoji: "😎", name: "genial gafas", category: "Frecuentes" },
  { emoji: "🤔", name: "pensando", category: "Frecuentes" }, { emoji: "🙄", name: "ojos arriba", category: "Caritas" },
  { emoji: "🥳", name: "fiesta celebracion", category: "Frecuentes" }, { emoji: "😭", name: "llorar", category: "Frecuentes" },
  { emoji: "😴", name: "dormido sueño", category: "Caritas" }, { emoji: "😡", name: "enojado", category: "Caritas" },
  { emoji: "💀", name: "calavera", category: "Frecuentes" }, { emoji: "🤯", name: "explosion cabeza", category: "Caritas" },
  { emoji: "🥶", name: "frio", category: "Caritas" }, { emoji: "🤩", name: "estrellas", category: "Caritas" },
  { emoji: "👋", name: "saludo mano", category: "Gestos" }, { emoji: "🙌", name: "celebrar manos", category: "Frecuentes" },
  { emoji: "👏", name: "aplausos", category: "Gestos" }, { emoji: "👍", name: "pulgar arriba", category: "Gestos" },
  { emoji: "👎", name: "pulgar abajo", category: "Gestos" }, { emoji: "🤝", name: "acuerdo manos", category: "Gestos" },
  { emoji: "🙏", name: "gracias por favor", category: "Gestos" }, { emoji: "💪", name: "fuerza", category: "Gestos" },
  { emoji: "🫡", name: "saludo militar", category: "Gestos" }, { emoji: "🫶", name: "corazon manos", category: "Gestos" },
  { emoji: "❤️", name: "corazon rojo amor", category: "Frecuentes" }, { emoji: "💚", name: "corazon verde", category: "Gestos" },
  { emoji: "💙", name: "corazon azul", category: "Gestos" }, { emoji: "💜", name: "corazon morado", category: "Gestos" },
  { emoji: "🔥", name: "fuego caliente", category: "Frecuentes" }, { emoji: "✨", name: "brillos estrellas", category: "Frecuentes" },
  { emoji: "⭐", name: "estrella", category: "Símbolos" }, { emoji: "⚡", name: "rayo energia", category: "Frecuentes" },
  { emoji: "🌈", name: "arcoiris", category: "Naturaleza" }, { emoji: "☀️", name: "sol", category: "Naturaleza" },
  { emoji: "🌙", name: "luna noche", category: "Frecuentes" }, { emoji: "🌧️", name: "lluvia", category: "Naturaleza" },
  { emoji: "🌸", name: "flor cerezo", category: "Naturaleza" }, { emoji: "🌻", name: "girasol", category: "Naturaleza" },
  { emoji: "🍀", name: "trébol suerte", category: "Naturaleza" }, { emoji: "🌊", name: "ola mar", category: "Naturaleza" },
  { emoji: "☕", name: "cafe", category: "Frecuentes" }, { emoji: "🍕", name: "pizza", category: "Objetos" },
  { emoji: "🍔", name: "hamburguesa", category: "Objetos" }, { emoji: "🎂", name: "cumpleaños pastel", category: "Objetos" },
  { emoji: "🎮", name: "videojuego mando", category: "Frecuentes" }, { emoji: "🎧", name: "audifonos musica", category: "Frecuentes" },
  { emoji: "🎵", name: "nota musica", category: "Objetos" }, { emoji: "🎬", name: "cine pelicula", category: "Objetos" },
  { emoji: "📚", name: "libros estudiar", category: "Objetos" }, { emoji: "💻", name: "computador", category: "Objetos" },
  { emoji: "📱", name: "telefono", category: "Objetos" }, { emoji: "🚀", name: "cohete espacio", category: "Frecuentes" },
  { emoji: "🏆", name: "trofeo premio", category: "Objetos" }, { emoji: "🎯", name: "objetivo diana", category: "Objetos" },
  { emoji: "👀", name: "ojos mirar", category: "Frecuentes" }, { emoji: "💯", name: "cien perfecto", category: "Frecuentes" },
  { emoji: "💤", name: "dormir", category: "Símbolos" }, { emoji: "❗", name: "exclamacion", category: "Símbolos" },
  { emoji: "❓", name: "pregunta", category: "Símbolos" }, { emoji: "✅", name: "correcto check", category: "Símbolos" },
  { emoji: "❌", name: "incorrecto equis", category: "Símbolos" }, { emoji: "🔔", name: "campana", category: "Objetos" },
  { emoji: "🎉", name: "fiesta confeti", category: "Objetos" }, { emoji: "💎", name: "diamante", category: "Objetos" },
];

const DISPLAY_NAME_STYLES: { id: DisplayNameStyle; label: string; sample: string; description: string }[] = [
  { id: "classic", label: "Clásica", sample: "Aa", description: "Sans limpia y equilibrada" },
  { id: "tempo", label: "Tempo", sample: "Aa", description: "Serif contemporánea con carácter" },
  { id: "sakura", label: "Sakura", sample: "Aa", description: "Display expresiva y juguetona" },
  { id: "jellybean", label: "Jellybean", sample: "Aa", description: "Redondeada y contundente" },
  { id: "modern", label: "Modern", sample: "Aa", description: "Geométrica y contemporánea" },
  { id: "medieval", label: "Medieval", sample: "Aa", description: "Blackletter ornamental" },
  { id: "8bit", label: "8Bit", sample: "Aa", description: "Pixel art de videojuego" },
  { id: "vampyre", label: "Vampyre", sample: "Aa", description: "Horror tipográfico" },
  { id: "monkey-bars", label: "Monkey Bars", sample: "Aa", description: "Manuscrita espontánea" },
  { id: "mainframe", label: "Mainframe", sample: "Aa", description: "Tecnológica y monoespaciada" },
  { id: "headbang", label: "Headbang", sample: "Aa", description: "Rock pesado y angular" },
  { id: "journal", label: "Journal", sample: "Aa", description: "Caligrafía cercana" },
  { id: "display", label: "Display", sample: "Aa", description: "Condensada de alto impacto" },
  { id: "editorial", label: "Editorial", sample: "Aa", description: "Serif de revista" },
  { id: "elegant", label: "Elegante", sample: "Aa", description: "Contraste fino y sofisticado" },
  { id: "geometric", label: "Geométrica", sample: "Aa", description: "Minimalista y precisa" },
  { id: "retro", label: "Retro", sample: "Aa", description: "Volumen arcade vintage" },
  { id: "handwritten", label: "Marker", sample: "Aa", description: "Trazo manual con energía" },
  { id: "signature", label: "Firma", sample: "Aa", description: "Cursiva fluida" },
  { id: "techno", label: "Techno", sample: "Aa", description: "Futurista de formas circulares" },
  { id: "rounded", label: "Rounded", sample: "Aa", description: "Display redondeada y sólida" },
  { id: "stencil", label: "Stencil", sample: "Aa", description: "Corte industrial" },
  { id: "discord-display", label: "Archivo Display", sample: "Aa", description: "Sans contemporánea de alto impacto, basada en Archivo" },
  { id: "creator-sans", label: "Creator Sans", sample: "Aa", description: "DM Sans · alternativa geométrica al estilo Roobert" },
  { id: "stream-mono", label: "Stream Mono", sample: "Aa", description: "IBM Plex Mono · precisión para perfiles gamer y tech" },
  { id: "street-block", label: "Street Block", sample: "Aa", description: "Bungee · rótulo urbano contundente para una estética open-world, sin copiar logotipos de videojuegos" },
  { id: "action-condensed", label: "Action Condensed", sample: "Aa", description: "Teko · display condensada de alto impacto para una estética de acción y carreras" },
  { id: "cyber-racer", label: "Cyber Racer", sample: "Aa", description: "Oxanium · geometría angular inspirada en HUD, ciencia ficción y videojuegos futuristas" },
  { id: "epic-rpg", label: "Epic RPG", sample: "Aa", description: "Cinzel · inscripción épica para nombres de fantasía, aventura y RPG" },

];

const DISPLAY_NAME_FONT_CATEGORIES: { id: DisplayNameFontCategory; label: string; fonts: DisplayNameStyle[] }[] = [
  { id: "core", label: "Esenciales", fonts: ["classic", "modern", "geometric", "rounded", "creator-sans", "discord-display", "stream-mono"] },
  { id: "editorial", label: "Editoriales", fonts: ["tempo", "editorial", "elegant", "journal", "signature", "handwritten", "monkey-bars"] },
  { id: "gaming", label: "Gaming", fonts: ["8bit", "mainframe", "headbang", "retro", "techno", "display", "stencil", "street-block", "action-condensed", "cyber-racer", "epic-rpg"] },
  { id: "artistic", label: "Artísticas", fonts: ["sakura", "jellybean", "medieval", "vampyre"] },
];

const DISPLAY_NAME_EFFECTS: { id: DisplayNameEffect; label: string; description: string }[] = [
  { id: "plain", label: "Tinta", description: "Acabado editorial limpio, con contraste y peso tipográfico" },
  { id: "gradient", label: "Aurora", description: "Luz cromática que atraviesa el nombre en un ciclo continuo" },
  { id: "gradient-flow", label: "Gradient Flow", description: "Espectro cromático fluido que recorre el nombre continuamente" },
  { id: "neon", label: "Neón", description: "Halo de luz con respiración y núcleo brillante" },
  { id: "toon", label: "Cromo", description: "Letras con volumen, borde pulido y reflejo móvil" },
  { id: "pop", label: "Rebote", description: "Movimiento elástico muy sutil con sombra dimensional" },
  { id: "gummy", label: "Gloss", description: "Superficie translúcida con brillo líquido en movimiento" },
  { id: "prism", label: "Prisma", description: "Iridescencia multicolor con refracción lenta" },
  { id: "chromaflow", label: "Chromaflow", description: "Degradado espectral multicolor que fluye continuamente de izquierda a derecha" },
];

type DisplayNameColorMode = "single" | "gradient" | "spectrum" | "automatic";
const DISPLAY_NAME_EFFECT_COLOR_MODE: Record<DisplayNameEffect, DisplayNameColorMode> = {
  plain: "single",
  gradient: "gradient",
  neon: "single",
  toon: "automatic",
  pop: "single",
  gummy: "spectrum",
  prism: "spectrum",
  chromaflow: "automatic",
  "gradient-flow": "automatic",
};
const DISPLAY_NAME_ANIMATIONS: { id: DisplayNameAnimation; label: string; description: string; hint: string }[] = [
  { id: "decrypt", label: "Hacking Decode", description: "Glifos hexadecimales cambian mientras el nombre se descifra carácter por carácter", hint: "Descifrado hexadecimal" },
  { id: "inkline", label: "Inkline", description: "El contorno dibuja cada letra y después el relleno aparece con un barrido limpio", hint: "Trazo dibujado · relleno progresivo" },
  { id: "halo-signal", label: "Halo Signal", description: "Letras que se encienden en orden variable con brillo violeta y destellos controlados", hint: "Destello violeta · secuencia aleatoria" },
  { id: "domino-flow", label: "Domino Flow", description: "Las letras caen en cadena como fichas de dominó y se reconstruyen en su posición", hint: "Caída escalonada · reconstrucción" },
  { id: "mistfall", label: "Mistfall", description: "El nombre se descompone en partículas luminosas y vuelve a condensarse", hint: "Dispersión de partículas · condensación" },
  { id: "depth-lift", label: "Depth Lift", description: "Volumen 3D con sombra profunda que se extiende al pasar el cursor", hint: "Profundidad 3D · hover" },
  { id: "shuffle-blur", label: "Blur Cascade", description: "Caracteres que ascienden entre dígitos y símbolos con desenfoque progresivo", hint: "Blur · vertical · 1,5 s" },
  { id: "shuffle-flip", label: "Flip Roll", description: "Caracteres alfabéticos que giran en cascada hacia abajo", hint: "Flip · vertical · 1,1 s" },
  { id: "shuffle", label: "Classic Slide", description: "Deslizamiento horizontal alternado, limpio y preciso", hint: "Slide · derecha · 0,35 s" },
];
const DISPLAY_NAME_COLORS: { id: DisplayNameColor; label: string; value: string }[] = [
  { id: "default", label: "Automático", value: "currentColor" },
  { id: "pink", label: "Rosa", value: "#F06AA8" },
  { id: "coral", label: "Coral", value: "#FB7185" },
  { id: "salmon", label: "Salmón", value: "#F97373" },
  { id: "red", label: "Rojo", value: "#E46E79" },
  { id: "crimson", label: "Carmesí", value: "#DC4568" },
  { id: "orange", label: "Naranja", value: "#F97316" },
  { id: "peach", label: "Melocotón", value: "#FDBA74" },
  { id: "amber", label: "Ámbar", value: "#F59E0B" },
  { id: "gold", label: "Dorado", value: "#D8B875" },
  { id: "yellow", label: "Amarillo", value: "#EAB308" },
  { id: "lime", label: "Lima", value: "#A3E635" },
  { id: "green", label: "Verde jade", value: "#55CFA3" },
  { id: "emerald", label: "Esmeralda", value: "#10B981" },
  { id: "mint", label: "Menta", value: "#6EE7B7" },
  { id: "teal", label: "Turquesa", value: "#14B8A6" },
  { id: "cyan", label: "Cian", value: "#06B6D4" },
  { id: "ice", label: "Hielo", value: "#67E8F9" },
  { id: "sky", label: "Celeste", value: "#38BDF8" },
  { id: "blue", label: "Azul", value: "#63A9F5" },
  { id: "indigo", label: "Índigo", value: "#6366F1" },
  { id: "periwinkle", label: "Azul lavanda", value: "#818CF8" },
  { id: "violet", label: "Violeta", value: "#8B5CF6" },
  { id: "purple", label: "Morado", value: "#A88AF2" },
  { id: "lavender", label: "Lavanda", value: "#C4B5FD" },
  { id: "orchid", label: "Orquídea", value: "#C084FC" },
  { id: "plum", label: "Ciruela", value: "#A855F7" },
  { id: "magenta", label: "Fucsia", value: "#D96BCB" },
  { id: "fuchsia", label: "Frambuesa", value: "#E879F9" },
  { id: "silver", label: "Plata", value: "#CBD5E1" },
  { id: "white", label: "Blanco", value: "#F8FAFC" },
  { id: "black", label: "Negro", value: "#000000" },
  { id: "gray", label: "Gris", value: "#94A3B8" },
  { id: "brown", label: "Marrón", value: "#C58B50" },
  { id: "cream", label: "Marfil", value: "#FFF7E6" },
  { id: "custom-gradient", label: "Degradado guardado", value: "linear-gradient(90deg,#B86BFF,#4E9BFF)" },
];
const DEFAULT_DISPLAY_NAME_PRISM_COLORS = ["#FF9C45", "#36E58C", "#FFE05D", "#E84ABF", "#686BFF"];
const DISPLAY_NAME_GRADIENT_PRESETS = [
  { id: "sunset", label: "Atardecer", start: "#FF8058", end: "#F44791" },
  { id: "ocean", label: "Océano", start: "#32D6D0", end: "#4476F5" },
  { id: "cosmic", label: "Cósmico", start: "#A65CFF", end: "#F06BCA" },
  { id: "citrus", label: "Cítrico", start: "#F5D64E", end: "#4DD99A" },
  { id: "ember", label: "Brasas", start: "#FFB347", end: "#ED3E61" },
  { id: "ice", label: "Glaciar", start: "#8DE7F2", end: "#727BFF" },
  { id: "rose", label: "Rosa", start: "#FF8DBA", end: "#A775F5" },
];
const DISPLAY_NAME_SPECTRUM_PRESETS = [
  { id: "candy", label: "Caramelo", colors: ["#FF9CCB", "#FFD0A7", "#FFF0A6", "#9DE8D3", "#9FC8FF"] },
  { id: "electric", label: "Eléctrico", colors: ["#FF8D38", "#FFE34D", "#55E58B", "#39B8F4", "#B15CFF"] },
  { id: "berry", label: "Frutos rojos", colors: ["#F66CA9", "#B56BFF", "#6B83FF", "#F08ACB", "#FFB6D8"] },
  { id: "pastel", label: "Pastel", colors: ["#FFC8DE", "#F5C8FF", "#D3C9FF", "#B9E7FF", "#BFF4DC"] },
  { id: "tropical", label: "Tropical", colors: ["#FFAB53", "#F7E55A", "#55DF9A", "#42CBE0", "#A77BFA"] },
];
const AVATAR_DECORATIONS: { id: AvatarDecorationId; label: string; description: string }[] = [
  { id: "none", label: "Ninguna", description: "Avatar sin decoración" },
  { id: "bloom", label: "Bloom", description: "Destellos suaves alrededor del avatar" },
  { id: "electric", label: "Electric", description: "Trazos eléctricos animados" },
  { id: "glitch", label: "Glitch", description: "Desplazamiento digital sutil" },
];
const PROFILE_FRAMES: { id: ProfileFrameId; label: string; description: string }[] = [
  { id: "none", label: "Ninguno", description: "Tarjeta limpia" },
  { id: "obsidian", label: "Obsidiana", description: "Contorno oscuro de precisión" },
  { id: "lunar", label: "Lunar", description: "Marco plateado" },
  { id: "crimson", label: "Crimson", description: "Acento rojo profundo" },
  { id: "aurora", label: "Aurora", description: "Borde iridiscente" },
];
const PROFILE_EFFECTS: { id: ProfileEffectId; label: string; description: string }[] = [
  { id: "none", label: "Ninguno", description: "Sin animación de fondo" },
  { id: "aurora", label: "Aurora", description: "Luz en movimiento" },
  { id: "embers", label: "Brasas", description: "Partículas cálidas flotantes" },
  { id: "starlight", label: "Starlight", description: "Destellos estelares" },
  { id: "scanline", label: "Scanline", description: "Barrido digital" },
];
const DEFAULT_ACCENT = "#3987FF";
const DEFAULT_FRAME: AvatarFrame = "none";
const DEFAULT_CARD = "#B7D7C3";
const DEFAULT_THEME_SECONDARY = "#8FB9A6";
function safeColor(value?: string) {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : DEFAULT_CARD;
}

function safeDisplayNamePrismColors(value?: string[] | null): string[] {
  if (!Array.isArray(value) || value.length !== 5) return [...DEFAULT_DISPLAY_NAME_PRISM_COLORS];
  const colors = value.map((color) => typeof color === "string" ? color.trim() : "");
  return colors.every((color) => /^#[0-9a-f]{6}$/i.test(color))
    ? colors
    : [...DEFAULT_DISPLAY_NAME_PRISM_COLORS];
}

/** Convert a hex colour into the HSV values used by the profile banner picker. */
function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = safeColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

/** Convert HSV values back to a normalized six-digit hex colour. */
function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((Number.isFinite(h) ? h : 0) % 360 + 360) % 360;
  const saturation = Math.max(0, Math.min(1, Number.isFinite(s) ? s : 0));
  const value = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const chroma = value * saturation;
  const section = hue / 60;
  const x = chroma * (1 - Math.abs((section % 2) - 1));
  const rgb = section < 1 ? [chroma, x, 0]
    : section < 2 ? [x, chroma, 0]
    : section < 3 ? [0, chroma, x]
    : section < 4 ? [0, x, chroma]
    : section < 5 ? [x, 0, chroma]
    : [chroma, 0, x];
  const match = value - chroma;
  return "#" + rgb.map((channel) =>
    Math.round((channel + match) * 255).toString(16).padStart(2, "0")
  ).join("").toUpperCase();
}
function themeLuminance(hex: string) {
  const clean = safeColor(hex).slice(1);
  const channels = [0, 2, 4].map((index) => parseInt(clean.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrastRatio(first: string, second: string) {
  const a = themeLuminance(first);
  const b = themeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}
function readableThemeText(hex: string, secondHex = hex) {
  // Pick one shared foreground that maximizes the worst contrast across the
  // entire two-colour profile gradient, rather than choosing per colour stop.
  const samples = Array.from({ length: 9 }, (_, index) =>
    blendThemeColors(hex, secondHex, index / 8)
  );
  const lightInk = "#F7F8FA";
  const darkInk = "#17191F";
  const lightWorst = Math.min(...samples.map((sample) => contrastRatio(lightInk, sample)));
  const darkWorst = Math.min(...samples.map((sample) => contrastRatio(darkInk, sample)));
  return lightWorst >= darkWorst ? lightInk : darkInk;
}
function blendThemeColors(first: string, second: string, amount = 0.5) {
  const a = safeColor(first).slice(1);
  const b = safeColor(second).slice(1);
  const channels = [0, 2, 4].map((index) => {
    const av = parseInt(a.slice(index, index + 2), 16);
    const bv = parseInt(b.slice(index, index + 2), 16);
    return Math.round(av * (1 - amount) + bv * amount).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('');
}
function safeAccent(value?: string) {
  return value && /^#[0-9a-f]{6}$/i.test(value)
    ? value.toUpperCase()
    : DEFAULT_ACCENT;
}
function safeFrame(value?: string): AvatarFrame {
  return FRAMES.some((item) => item.id === value) ? value as AvatarFrame : DEFAULT_FRAME;
}
function safePlate(value?: string): PlateStyle {
  return value === "grid" || value === "arcade" || value === "signal" ? value : "classic";
}
function safeDisplayNameStyle(value?: string): DisplayNameStyle {
  return DISPLAY_NAME_STYLES.some((item) => item.id === value) ? value as DisplayNameStyle : "classic";
}
function safeDisplayNameEffect(value?: string): DisplayNameEffect {
  return DISPLAY_NAME_EFFECTS.some((item) => item.id === value) ? value as DisplayNameEffect : "plain";
}
function safeDisplayNameAnimation(value?: string): DisplayNameAnimation {
  return DISPLAY_NAME_ANIMATIONS.some((item) => item.id === value) ? value as DisplayNameAnimation : "decrypt";
}
function safeDisplayNameColor(value?: string): DisplayNameColor {
  return DISPLAY_NAME_COLORS.some((item) => item.id === value)
    ? value as DisplayNameColor
    : "white";
}

function accountTag(value?: string | null) {
  const clean = typeof value === "string" ? value.trim().replace(/^@+/, "") : "";
  return clean;
}

function DisplayNameMotionPreview({ value, animation, className = "", style, tag = "span" }: {
  value: string;
  animation: DisplayNameAnimation;
  className?: string;
  style?: CSSProperties;
  tag?: "strong" | "span" | "h2" | "h3";
}) {
  const Tag = tag;
  // Apply one complete typeface to the entire original string. CSS selects
  // mixed-case families; no character is split or rewritten.
  void animation;
  return <Tag className={className} style={style}>{value}</Tag>;
}

/** Limit status by visible graphemes, so emoji and joined emoji count as one character. */
function limitStatusText(value: string, limit = 60): string {
  const IntlWithSegmenter = Intl as unknown as {
    Segmenter?: new (locale?: string, options?: { granularity: "grapheme" }) => {
      segment: (input: string) => Iterable<{ segment: string }>;
    };
  };
  if (IntlWithSegmenter.Segmenter) {
    const segmenter = new IntlWithSegmenter.Segmenter("es", { granularity: "grapheme" });
    return Array.from(segmenter.segment(value), (part) => part.segment).slice(0, limit).join("");
  }
  return Array.from(value).slice(0, limit).join("");
}

function PosterCollectionVideoPreview({
  src,
  poster,
  eager = false,
  onReady,
}: {
  src: string;
  poster?: string;
  eager?: boolean;
  onReady?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const shouldLoadVideo = eager || isNearViewport;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || eager) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = window.requestAnimationFrame(() => setIsNearViewport(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const scrollRoot = video.closest<HTMLElement>(".ps-community-poster-collection-grid");
    const observer = new IntersectionObserver((entries) => {
      setIsNearViewport(entries.some((entry) => entry.isIntersecting));
    }, { root: scrollRoot, rootMargin: "180px 0px", threshold: 0.01 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [eager, src]);

  return (
    <>
      <video
        ref={videoRef}
        src={shouldLoadVideo ? src : undefined}
        poster={poster}
        muted
        playsInline
        preload={shouldLoadVideo ? "auto" : "none"}
        disablePictureInPicture
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          video.pause();
          if (Number.isFinite(video.duration) && video.duration > 0.08) {
            try { video.currentTime = 0.08; } catch {
              // If the browser cannot seek yet, onLoadedData will accept its first frame.
            }
          }
        }}
        onLoadedData={(event) => {
          const video = event.currentTarget;
          video.pause();
          setFailed(false);
          onReady?.();
        }}
        onSeeked={(event) => {
          event.currentTarget.pause();
          setFailed(false);
          onReady?.();
        }} 
        onCanPlay={(event) => {
          if (!event.currentTarget.seeking) event.currentTarget.pause();
        }}
        onError={() => { setFailed(true); onReady?.(); }}
        aria-label="Miniatura estática del banner"
      />
      {failed && <span className="ps-community-poster-video-error" role="status">No se pudo cargar la miniatura</span>}
    </>
  );
}

const CommunityBiographyEditor = memo(function CommunityBiographyEditor({ value, onCommit }: { value: string; onCommit: (nextValue: string) => void }) {
  const countRef = useRef<HTMLElement | null>(null);

  return (
    <section className="ps-community-editor-preview-about">
      <div className="ps-community-editor-preview-about-heading">
        <span>Biografía</span>
        <small ref={countRef}>{value.length}/256</small>
      </div>
      <textarea
        className="ps-community-editor-bio-inline is-editing"
        defaultValue={value}
        maxLength={256}
        rows={1}
        autoFocus
        onInput={(event) => {
          const length = event.currentTarget.value.length;
          if (countRef.current) countRef.current.textContent = length + "/256";
        }}
        onBlur={(event) => onCommit(event.currentTarget.value)}
        placeholder="Cuéntanos un poco sobre ti…"
        aria-label="Biografía del perfil"
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
      />
    </section>
  );
});

export default function CommunityProfileStudio({ userId, initialProfile, onClose, onSaved, onNameplateEquipped, isOnline, surfaceMode = "dark" }: Props) {
  const [portalReady, setPortalReady] = useState(false);
  const [closeConfirmationOpen, setCloseConfirmationOpen] = useState(false);
  const editorDialogRef = useRef<HTMLDivElement | null>(null);
  const editorShakeAnimationRef = useRef<Animation | null>(null);
  const closeDirtyRef = useRef(false);
  const [profile, setProfile] = useState(initialProfile);
  const [savedSnapshot, setSavedSnapshot] = useState(initialProfile);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);
  const [pendingBannerPreviewUrl, setPendingBannerPreviewUrl] = useState<string | null>(null);
  const [pendingPosterId, setPendingPosterId] = useState<string | null>(null);
  const [nameplate, setNameplate] = useState<CommunityNameplateAsset | null>(initialProfile.nameplate ?? null);
  const [displayName, setDisplayName] = useState(initialProfile.displayName ?? "");
  const [pronouns, setPronouns] = useState(initialProfile.pronouns ?? "");
  const [status, setStatus] = useState(limitStatusText(initialProfile.statusText ?? ""));
  const [about, setAbout] = useState(initialProfile.about ?? "");
  const [aboutEditing, setAboutEditing] = useState(false);
  const commitBiography = useCallback((nextValue: string) => {
    setAbout(nextValue);
    setAboutEditing(false);
  }, []);
  const [cardColor, setCardColor] = useState(safeColor(initialProfile.cardColor));
  const [themeColorSecondary, setThemeColorSecondary] = useState(safeColor(initialProfile.themeColorSecondary ?? DEFAULT_THEME_SECONDARY));
  const [cardColorDraft, setCardColorDraft] = useState(safeColor(initialProfile.cardColor).slice(1));
  const [cardHue, setCardHue] = useState(hexToHsv(safeColor(initialProfile.cardColor)).h);
  const [colorPickerOpen, setColorPickerOpen] = useState(true);
  const [activeThemeStop, setActiveThemeStop] = useState<"top" | "bottom">("top");
  const activeThemeColor = activeThemeStop === "top" ? cardColor : themeColorSecondary;
  const [plateStyle, setPlateStyle] = useState<PlateStyle>(safePlate(initialProfile.plateStyle));
  const [displayNameStyle, setDisplayNameStyle] = useState<DisplayNameStyle>(safeDisplayNameStyle(initialProfile.displayNameStyle));
  const [displayNameEffect, setDisplayNameEffect] = useState<DisplayNameEffect>(safeDisplayNameEffect(initialProfile.displayNameEffect));
  const [displayNameAnimation, setDisplayNameAnimation] = useState<DisplayNameAnimation>(safeDisplayNameAnimation(initialProfile.displayNameAnimation));
  const [displayNameColor, setDisplayNameColor] = useState<DisplayNameColor>(safeDisplayNameColor(initialProfile.displayNameColor));
  const [displayNameGradientStart, setDisplayNameGradientStart] = useState(initialProfile.displayNameGradientStart ?? "#B86BFF");
  const [displayNameGradientEnd, setDisplayNameGradientEnd] = useState(initialProfile.displayNameGradientEnd ?? "#4E9BFF");
  const [draftDisplayNameGradientStart, setDraftDisplayNameGradientStart] = useState(initialProfile.displayNameGradientStart ?? "#B86BFF");
  const [draftDisplayNameGradientEnd, setDraftDisplayNameGradientEnd] = useState(initialProfile.displayNameGradientEnd ?? "#4E9BFF");
  const [displayNamePrismColors, setDisplayNamePrismColors] = useState<string[]>(safeDisplayNamePrismColors(initialProfile.displayNamePrismColors));
  const [draftDisplayNamePrismColors, setDraftDisplayNamePrismColors] = useState<string[]>(safeDisplayNamePrismColors(initialProfile.displayNamePrismColors));
  const [draftDisplayNameEffect, setDraftDisplayNameEffect] = useState<DisplayNameEffect>(safeDisplayNameEffect(initialProfile.displayNameEffect));
  const [draftDisplayNameAnimation, setDraftDisplayNameAnimation] = useState<DisplayNameAnimation>(safeDisplayNameAnimation(initialProfile.displayNameAnimation));
  const [displayNameFuzzySettings, setDisplayNameFuzzySettings] = useState<FuzzyTextSettings>(normalizeFuzzyTextSettings(initialProfile.displayNameFuzzySettings));
  const [draftDisplayNameFuzzySettings, setDraftDisplayNameFuzzySettings] = useState<FuzzyTextSettings>(normalizeFuzzyTextSettings(initialProfile.displayNameFuzzySettings));
  const [draftDisplayNameColor, setDraftDisplayNameColor] = useState<DisplayNameColor>(safeDisplayNameColor(initialProfile.displayNameColor));
  const draftDisplayNameColorMode = DISPLAY_NAME_EFFECT_COLOR_MODE[draftDisplayNameEffect];
  const accentColor = DEFAULT_ACCENT;
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrame>(safeFrame(initialProfile.avatarFrame));
  const [avatarDecorationId, setAvatarDecorationId] = useState<AvatarDecorationId>(initialProfile.avatarDecorationId ?? "none");
  const [profileFrameId, setProfileFrameId] = useState<ProfileFrameId>(initialProfile.profileFrameId ?? "none");
  const [profileEffectId, setProfileEffectId] = useState<ProfileEffectId>(initialProfile.profileEffectId ?? "none");
  const [statusExpiresAt, setStatusExpiresAt] = useState<string | null>(initialProfile.statusExpiresAt ?? null);
  const [statusDuration, setStatusDuration] = useState<StatusDuration>("never");
  const [statusEditorOpen, setStatusEditorOpen] = useState(false);
  const [statusDraft, setStatusDraft] = useState(limitStatusText(initialProfile.statusText ?? ""));
  const [statusEmojiOpen, setStatusEmojiOpen] = useState(false);
  const [statusEmojiCategory, setStatusEmojiCategory] = useState<(typeof STATUS_EMOJI_CATEGORIES)[number]>("Todos");
  const [statusDurationOpen, setStatusDurationOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [bannerPickerOpen, setBannerPickerOpen] = useState(false);
  const [nameplateCatalogOpen, setNameplateCatalogOpen] = useState(false);
  const [posterCollectionOpen, setPosterCollectionOpen] = useState(false);
  const [posterCollectionTarget, setPosterCollectionTarget] = useState<"banner" | null>(null);

  const [posterCollectionItems, setPosterCollectionItems] = useState<PosterCollectionItem[]>([]);
  const [activePosterId, setActivePosterId] = useState<string | null>(null);
  const [posterCollectionCanManage, setPosterCollectionCanManage] = useState(false);
  const [posterCollectionLoading, setPosterCollectionLoading] = useState(false);
  const [posterCollectionLoaded, setPosterCollectionLoaded] = useState(false);
  const [posterCollectionLoadUnavailable, setPosterCollectionLoadUnavailable] = useState(false);
  const [posterCollectionRetryKey, setPosterCollectionRetryKey] = useState(0);
  const [posterCollectionBusy, setPosterCollectionBusy] = useState(false);
  const posterCollectionRequestRef = useRef(0);
  const posterPreviewReadyIdsRef = useRef<Set<string>>(new Set());
  const posterPreviewPendingIdsRef = useRef<Set<string>>(new Set());
  const posterPreviewWaitTimeoutRef = useRef<number | null>(null);
  const posterPreviewWaitResolveRef = useRef<(() => void) | null>(null);
  const [posterCollectionError, setPosterCollectionError] = useState("");
  const [posterTitleDraft, setPosterTitleDraft] = useState("");
  const [posterFileName, setPosterFileName] = useState("");
  const [posterThumbnailFile, setPosterThumbnailFile] = useState<File | null>(null);
  const [posterThumbnailLoading, setPosterThumbnailLoading] = useState(false);
  const posterThumbnailRequestRef = useRef(0);
  const [posterUploadOpen, setPosterUploadOpen] = useState(false);
  const [applyingPosterId, setApplyingPosterId] = useState<string | null>(null);
  const [avatarCropFile, setAvatarCropFile] = useState<File | null>(null);
  const [avatarCropUrl, setAvatarCropUrl] = useState<string | null>(null);
  const [avatarCropApplying, setAvatarCropApplying] = useState(false);
  const [avatarCropZoom, setAvatarCropZoom] = useState(1);
  const [avatarCropX, setAvatarCropX] = useState(50);
  const [avatarCropY, setAvatarCropY] = useState(50);
  const avatarCropDragRef = useRef<{ pointerId: number; startX: number; startY: number; cropX: number; cropY: number } | null>(null);
  const [appearancePicker, setAppearancePicker] = useState<PickerKind | null>(null);
  const [draftAvatarFrame, setDraftAvatarFrame] = useState<AvatarFrame>(safeFrame(initialProfile.avatarFrame));
  const [draftDecorationId, setDraftDecorationId] = useState<AvatarDecorationId>(initialProfile.avatarDecorationId ?? "none");
  const [draftProfileFrameId, setDraftProfileFrameId] = useState<ProfileFrameId>(initialProfile.profileFrameId ?? "none");
  const [draftProfileEffectId, setDraftProfileEffectId] = useState<ProfileEffectId>(initialProfile.profileEffectId ?? "none");
  const [draftPlate, setDraftPlate] = useState<PlateStyle>(safePlate(initialProfile.plateStyle));
  const [draftDisplayNameStyle, setDraftDisplayNameStyle] = useState<DisplayNameStyle>(safeDisplayNameStyle(initialProfile.displayNameStyle));
  const [draftDisplayNameFontCategory, setDraftDisplayNameFontCategory] = useState<DisplayNameFontCategory>(
    DISPLAY_NAME_FONT_CATEGORIES.find((category) => category.fonts.includes(safeDisplayNameStyle(initialProfile.displayNameStyle)))?.id ?? "core"
  );
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<"avatar" | "banner" | null>(null);
  const [deleting] = useState<"avatar" | "banner" | null>(null);
  const [deleteConfirmKind, setDeleteConfirmKind] = useState<"avatar" | "banner" | null>(null);
  const [deleteConfirmError, setDeleteConfirmError] = useState("");
  const [bannerDeleteCountdown, setBannerDeleteCountdown] = useState<number | null>(null);
  const [bannerDeleteStatus, setBannerDeleteStatus] = useState<"idle" | "deleting" | "deleted">("idle");
  const [posterDeleteCountdownId, setPosterDeleteCountdownId] = useState<string | null>(null);
  const [posterDeleteCountdown, setPosterDeleteCountdown] = useState<number | null>(null);
  const [posterDeleteStatusId, setPosterDeleteStatusId] = useState<string | null>(null);
  const [posterDeleteStatus, setPosterDeleteStatus] = useState<"idle" | "deleting" | "deleted">("idle");
  const [error, setError] = useState("");
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerImageInput = useRef<HTMLInputElement>(null);
  const posterCollectionFileInput = useRef<HTMLInputElement>(null);
  const bannerDeleteSuccessTimerRef = useRef<number | null>(null);
  const posterDeleteSuccessTimerRef = useRef<number | null>(null);
  const pronounsTextareaRef = useRef<HTMLTextAreaElement>(null);
  const cardColorControlRef = useRef<HTMLDivElement>(null);
  const settingsSidebarRef = useRef<HTMLElement>(null);
  const avatarMenuAnchorRef = useRef<HTMLDivElement>(null);
  const appearanceModalRef = useRef<HTMLElement>(null);
  const statusModalRef = useRef<HTMLElement>(null);
  const statusEmojiFieldRef = useRef<HTMLDivElement>(null);
  const statusDurationRef = useRef<HTMLDivElement>(null);
  const statusInputRef = useRef<HTMLInputElement>(null);
  const avatarCropModalRef = useRef<HTMLElement>(null);
  const previewBodyRef = useRef<HTMLDivElement>(null);
  const previewScrollbarRef = useRef<HTMLDivElement>(null);
  const previewScrollbarThumbRef = useRef<HTMLSpanElement>(null);
  const previewScrollbarDragRef = useRef<{ pointerId: number; grabOffset: number } | null>(null);

  const closeAvatarCrop = useCallback((force = false) => {
    if (!force && (avatarCropApplying || uploading === "avatar")) return;
    avatarCropDragRef.current = null;
    setAvatarCropFile(null);
    setAvatarCropUrl(null);
    setAvatarCropZoom(1);
    setAvatarCropX(50);
    setAvatarCropY(50);
  }, [avatarCropApplying, uploading]);

  useEffect(() => {
    return () => {
      if (avatarCropUrl) URL.revokeObjectURL(avatarCropUrl);
    };
  }, [avatarCropUrl]);

  useEffect(() => {
    return () => {
      if (pendingBannerPreviewUrl) URL.revokeObjectURL(pendingBannerPreviewUrl);
    };
  }, [pendingBannerPreviewUrl]);

  useEffect(() => {
    if (bannerDeleteCountdown === null || bannerDeleteStatus !== "idle") return;

    if (bannerDeleteCountdown > 0) {
      const timeout = window.setTimeout(() => {
        setBannerDeleteCountdown((current) => current === null ? null : Math.max(0, current - 1));
      }, 1000);
      return () => window.clearTimeout(timeout);
    }

    const timeout = window.setTimeout(() => {
      setBannerDeleteStatus("deleting");
      void removeAsset("banner").then((removed) => {
        if (!removed) {
          setBannerDeleteStatus("idle");
          setBannerDeleteCountdown(null);
          return;
        }

        setBannerDeleteStatus("deleted");
        bannerDeleteSuccessTimerRef.current = window.setTimeout(() => {
          setBannerDeleteStatus("idle");
          setBannerDeleteCountdown(null);
          bannerDeleteSuccessTimerRef.current = null;
        }, 1800);
      });
    }, 0);
    return () => window.clearTimeout(timeout);
  // The removal command is invoked only once, when the visible countdown reaches zero.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bannerDeleteCountdown, bannerDeleteStatus]);

  useEffect(() => {
    if (!posterDeleteCountdownId || posterDeleteCountdown === null || posterDeleteStatus !== "idle") return;

    if (posterDeleteCountdown > 0) {
      const timeout = window.setTimeout(() => {
        setPosterDeleteCountdown((current) => current === null ? null : Math.max(0, current - 1));
      }, 1000);
      return () => window.clearTimeout(timeout);
    }

    const posterId = posterDeleteCountdownId;
    const timeout = window.setTimeout(() => {
      setPosterDeleteStatusId(posterId);
      setPosterDeleteStatus("deleting");
      void removePosterCollectionItem(posterId);
    }, 0);
    return () => window.clearTimeout(timeout);
  // The selected poster ID remains stable for this countdown; deletion runs once at zero.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posterDeleteCountdownId, posterDeleteCountdown, posterDeleteStatus]);

  useEffect(() => {
    return () => {
      if (posterDeleteSuccessTimerRef.current !== null) {
        window.clearTimeout(posterDeleteSuccessTimerRef.current);
      }
    };
  }, []);


  useEffect(() => {
    return () => {
      if (bannerDeleteSuccessTimerRef.current !== null) {
        window.clearTimeout(bannerDeleteSuccessTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const body = previewBodyRef.current;
    const track = previewScrollbarRef.current;
    const thumb = previewScrollbarThumbRef.current;
    if (!portalReady || !body || !track || !thumb) return;

    const syncScrollbar = () => {
      const maxScroll = Math.max(0, body.scrollHeight - body.clientHeight);
      const trackHeight = track.clientHeight;
      if (maxScroll <= 1 || trackHeight <= 0) {
        track.style.display = "none";
        return;
      }

      track.style.display = "block";
      const thumbHeight = Math.max(30, Math.min(trackHeight, trackHeight * body.clientHeight / body.scrollHeight));
      const thumbTravel = Math.max(1, trackHeight - thumbHeight);
      const thumbTop = (body.scrollTop / maxScroll) * thumbTravel;
      thumb.style.height = thumbHeight + "px";
      thumb.style.top = thumbTop + "px";
      track.setAttribute("aria-valuemax", String(Math.round(maxScroll)));
      track.setAttribute("aria-valuenow", String(Math.round(body.scrollTop)));
    };

    const getMaxScroll = () => Math.max(0, body.scrollHeight - body.clientHeight);
    const moveThumbToPointer = (clientY: number) => {
      const drag = previewScrollbarDragRef.current;
      if (!drag) return;
      const rect = track.getBoundingClientRect();
      const thumbHeight = thumb.getBoundingClientRect().height;
      const travel = Math.max(1, rect.height - thumbHeight);
      const top = Math.min(travel, Math.max(0, clientY - rect.top - drag.grabOffset));
      body.scrollTop = (top / travel) * getMaxScroll();
    };

    const onPointerDown = (event: PointerEvent) => {
      const thumbRect = thumb.getBoundingClientRect();
      const onThumb = event.target instanceof Element && event.target.closest(".ps-community-preview-scrollbar-thumb");
      const grabOffset = onThumb
        ? Math.min(thumbRect.height, Math.max(0, event.clientY - thumbRect.top))
        : thumbRect.height / 2;
      previewScrollbarDragRef.current = { pointerId: event.pointerId, grabOffset };
      track.setPointerCapture(event.pointerId);
      moveThumbToPointer(event.clientY);
      event.preventDefault();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (previewScrollbarDragRef.current?.pointerId !== event.pointerId) return;
      moveThumbToPointer(event.clientY);
    };
    const onPointerEnd = (event: PointerEvent) => {
      if (previewScrollbarDragRef.current?.pointerId !== event.pointerId) return;
      previewScrollbarDragRef.current = null;
      if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") body.scrollTop += 40;
      else if (event.key === "ArrowUp") body.scrollTop -= 40;
      else if (event.key === "PageDown") body.scrollTop += body.clientHeight * 0.9;
      else if (event.key === "PageUp") body.scrollTop -= body.clientHeight * 0.9;
      else if (event.key === "Home") body.scrollTop = 0;
      else if (event.key === "End") body.scrollTop = body.scrollHeight;
      else return;
      event.preventDefault();
    };

    syncScrollbar();
    body.addEventListener("scroll", syncScrollbar, { passive: true });
    window.addEventListener("resize", syncScrollbar);
    track.addEventListener("pointerdown", onPointerDown);
    track.addEventListener("pointermove", onPointerMove);
    track.addEventListener("pointerup", onPointerEnd);
    track.addEventListener("pointercancel", onPointerEnd);
    track.addEventListener("keydown", onKeyDown);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncScrollbar) : null;
    observer?.observe(body);
    Array.from(body.children).forEach((child) => observer?.observe(child));

    return () => {
      body.removeEventListener("scroll", syncScrollbar);
      window.removeEventListener("resize", syncScrollbar);
      track.removeEventListener("pointerdown", onPointerDown);
      track.removeEventListener("pointermove", onPointerMove);
      track.removeEventListener("pointerup", onPointerEnd);
      track.removeEventListener("pointercancel", onPointerEnd);
      track.removeEventListener("keydown", onKeyDown);
      observer?.disconnect();
    };
  }, [portalReady]);


  useEffect(() => {
    if (!posterCollectionOpen) return;
    let cancelled = false;
    const requestId = ++posterCollectionRequestRef.current;
    const loadStartedAt = performance.now();
    const controller = new AbortController();
    const requestTimeout = window.setTimeout(() => controller.abort(), 2400);

    const loadCollection = async () => {
      try {
        const response = await fetch("/api/community/poster-collection", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null) as {
          posters?: PosterCollectionItem[];
          canManage?: boolean;
          activePosterId?: string | null;
          error?: string;
        } | null;
        if (cancelled || requestId !== posterCollectionRequestRef.current) return;
        if (!response.ok || !payload) throw new Error(payload?.error ?? "No se pudo cargar la colección.");

        const posters = Array.isArray(payload.posters) ? payload.posters : [];
        const firstScreenIds = posters.slice(0, 4).map((poster) => poster.id)
          .filter((id) => !posterPreviewReadyIdsRef.current.has(id));
        posterPreviewPendingIdsRef.current = new Set(firstScreenIds);
        const remainingPreviewMs = Math.max(0, 2300 - (performance.now() - loadStartedAt));
        let firstFramesReady: Promise<void> | null = null;
        if (firstScreenIds.length > 0 && remainingPreviewMs > 0) {
          firstFramesReady = new Promise<void>((resolve) => {
            posterPreviewWaitResolveRef.current = resolve;
            posterPreviewWaitTimeoutRef.current = window.setTimeout(() => {
              posterPreviewWaitTimeoutRef.current = null;
              posterPreviewPendingIdsRef.current.clear();
              posterPreviewWaitResolveRef.current = null;
              resolve();
            }, remainingPreviewMs);
          });
        }
        setPosterCollectionItems(posters);
        setPosterCollectionCanManage(payload.canManage === true);
        setActivePosterId(payload.activePosterId ?? null);
        setPosterCollectionLoaded(true);
        setPosterCollectionLoadUnavailable(false);
        if (firstFramesReady) await firstFramesReady;
      } catch {
        if (!cancelled && requestId === posterCollectionRequestRef.current) {
          // A catalogue read is a loading state, not a user-facing profile error.
          setPosterCollectionError("");
          setPosterCollectionLoadUnavailable(true);
        }
      } finally {
        window.clearTimeout(requestTimeout);
        if (posterPreviewWaitTimeoutRef.current !== null) {
          window.clearTimeout(posterPreviewWaitTimeoutRef.current);
          posterPreviewWaitTimeoutRef.current = null;
        }
        posterPreviewPendingIdsRef.current.clear();
        posterPreviewWaitResolveRef.current = null;
        if (!cancelled && requestId === posterCollectionRequestRef.current) {
          setPosterCollectionLoading(false);
        }
      }
    };

    void loadCollection();
    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(requestTimeout);
      if (posterPreviewWaitTimeoutRef.current !== null) {
        window.clearTimeout(posterPreviewWaitTimeoutRef.current);
        posterPreviewWaitTimeoutRef.current = null;
      }
      posterPreviewPendingIdsRef.current.clear();
      posterPreviewWaitResolveRef.current?.();
      posterPreviewWaitResolveRef.current = null;
      posterCollectionRequestRef.current += 1;
    };
  }, [posterCollectionOpen, posterCollectionRetryKey]);

  useLayoutEffect(() => {
    const field = pronounsTextareaRef.current;
    if (!field) return;
    field.style.height = "0px";
    field.style.height = Math.max(field.scrollHeight, 26) + "px";
  }, [pronouns]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Wait for hydration before mounting the full-screen studio into document.body.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPortalReady(true);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (deleteConfirmKind) { if (!deleting) { setDeleteConfirmKind(null); setDeleteConfirmError(""); } return; }
      if (closeConfirmationOpen) { setCloseConfirmationOpen(false); return; }
      if (nameplateCatalogOpen) { setNameplateCatalogOpen(false); return; }
      if (posterCollectionOpen) {
        if (applyingPosterId) {
          event.preventDefault();
          return;
        }
        setPosterCollectionOpen(false);
        setPosterCollectionTarget(null);
        return;
      }
      if (bannerPickerOpen) { setBannerPickerOpen(false); return; }
      if (avatarCropUrl) {
        closeAvatarCrop();
        return;
      }
      if (statusEditorOpen) {
        setStatusEditorOpen(false);
        return;
      }
      if (appearancePicker) {
        setAppearancePicker(null);
        return;
      }
      if (colorPickerOpen) {
        setColorPickerOpen(false);
        return;
      }
      if (avatarMenuOpen) {
        setAvatarMenuOpen(false);
        return;
      }
      if (!busy && !uploading && !deleting) {
        if (closeDirtyRef.current) setCloseConfirmationOpen(true);
        else onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, busy, uploading, deleting, deleteConfirmKind, closeConfirmationOpen, appearancePicker, nameplateCatalogOpen, statusEditorOpen, avatarCropUrl, bannerPickerOpen, posterCollectionOpen, applyingPosterId, colorPickerOpen, avatarMenuOpen, closeAvatarCrop]);

  useEffect(() => {
    if (!appearancePicker) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    const previousOverscrollBehavior = root.style.overscrollBehavior;
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    return () => {
      root.style.overflow = previousOverflow;
      root.style.overscrollBehavior = previousOverscrollBehavior;
    };
  }, [appearancePicker]);

  useEffect(() => {
    if (!avatarMenuOpen && !statusEditorOpen && !appearancePicker && !avatarCropUrl) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;

      // Capture phase makes dismissal reliable even when a child control stops bubbling.
      const eventPath = event.composedPath();
      if (avatarMenuOpen && !avatarMenuAnchorRef.current?.contains(target)) setAvatarMenuOpen(false);
      if (statusEditorOpen && !statusModalRef.current?.contains(target)) setStatusEditorOpen(false);
      if (statusEmojiOpen && !statusEmojiFieldRef.current?.contains(target)) setStatusEmojiOpen(false);
      if (statusDurationOpen && !statusDurationRef.current?.contains(target)) setStatusDurationOpen(false);
      if (avatarCropUrl && !avatarCropModalRef.current?.contains(target)) closeAvatarCrop();
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    return () => document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
  }, [avatarMenuOpen, statusEditorOpen, statusEmojiOpen, statusDurationOpen, appearancePicker, avatarCropUrl, closeAvatarCrop]);

  // Prefer the freshly resolved canonical handle prop over the editor's initial
  // local snapshot. This lets the @handle appear even when the profile request
  // finishes after the editor has already mounted.
  const profileAccountName = accountTag(initialProfile.accountName) || accountTag(profile.accountName);

  const joinedAt = new Date(profile.joinedAt);
  const joinedLabel = Number.isNaN(joinedAt.getTime())
    ? "Fecha no disponible"
    : joinedAt.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
  const canSave = profile.isOwnProfile && !busy && !uploading && !deleting;
  const hasCustomAvatar = Boolean(profile.avatarUrl && profile.avatarUrl !== DEFAULT_COMMUNITY_AVATAR);
  const hasPickerChanges = appearancePicker === "avatarFrame" ? draftAvatarFrame !== avatarFrame
    : appearancePicker === "avatarDecoration" ? draftDecorationId !== avatarDecorationId
    : appearancePicker === "profileFrame" ? draftProfileFrameId !== profileFrameId
    : appearancePicker === "profileEffect" ? draftProfileEffectId !== profileEffectId
    : appearancePicker === "plate" ? draftPlate !== plateStyle
    : appearancePicker === "nameStyle" ? draftDisplayNameStyle !== displayNameStyle || draftDisplayNameEffect !== displayNameEffect || draftDisplayNameAnimation !== displayNameAnimation || JSON.stringify(draftDisplayNameFuzzySettings) !== JSON.stringify(displayNameFuzzySettings) || draftDisplayNameColor !== displayNameColor || draftDisplayNameGradientStart !== displayNameGradientStart || draftDisplayNameGradientEnd !== displayNameGradientEnd || JSON.stringify(draftDisplayNamePrismColors) !== JSON.stringify(displayNamePrismColors) : false;
  const hasUnsavedChanges = profile.avatarUrl !== (savedSnapshot.avatarUrl ?? null)
    || displayName !== (savedSnapshot.displayName ?? "")
    || pronouns !== (savedSnapshot.pronouns ?? "")
    || status !== (savedSnapshot.statusText ?? "")
    || about !== (savedSnapshot.about ?? "")
    || cardColor !== safeColor(savedSnapshot.cardColor)
    || themeColorSecondary !== safeColor(savedSnapshot.themeColorSecondary ?? DEFAULT_THEME_SECONDARY)
    || plateStyle !== safePlate(savedSnapshot.plateStyle)
    || displayNameStyle !== safeDisplayNameStyle(savedSnapshot.displayNameStyle)
    || displayNameEffect !== safeDisplayNameEffect(savedSnapshot.displayNameEffect)
    || displayNameAnimation !== safeDisplayNameAnimation(savedSnapshot.displayNameAnimation)
    || JSON.stringify(displayNameFuzzySettings) !== JSON.stringify(normalizeFuzzyTextSettings(savedSnapshot.displayNameFuzzySettings))
    || displayNameColor !== safeDisplayNameColor(savedSnapshot.displayNameColor)
    || displayNameGradientStart !== (savedSnapshot.displayNameGradientStart ?? "#B86BFF")
    || displayNameGradientEnd !== (savedSnapshot.displayNameGradientEnd ?? "#4E9BFF")
    || JSON.stringify(displayNamePrismColors) !== JSON.stringify(safeDisplayNamePrismColors(savedSnapshot.displayNamePrismColors))
    || avatarFrame !== safeFrame(savedSnapshot.avatarFrame)
    || avatarDecorationId !== (savedSnapshot.avatarDecorationId ?? "none")
    || profileFrameId !== (savedSnapshot.profileFrameId ?? "none")
    || profileEffectId !== (savedSnapshot.profileEffectId ?? "none")
    || statusExpiresAt !== (savedSnapshot.statusExpiresAt ?? null)
    || profile.bannerUrl !== (savedSnapshot.bannerUrl ?? null)
    || profile.bannerType !== (savedSnapshot.bannerType ?? "image")
    || pendingAvatarFile !== null
    || pendingBannerFile !== null
    || pendingPosterId !== null
    || nameplate?.id !== savedSnapshot.nameplate?.id;
  const hasPendingCloseChanges = hasUnsavedChanges || hasPickerChanges;

  useLayoutEffect(() => {
    // Sync after commit so Escape always reads the latest draft without mutating refs during render.
    closeDirtyRef.current = hasPendingCloseChanges;
  }, [hasPendingCloseChanges]);
  function requestEditorClose() {
    if (busy || uploading || deleting) return;
    if (hasPendingCloseChanges) {
      setCloseConfirmationOpen(true);
      const dialog = editorDialogRef.current;
      if (dialog && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // Discord-like error nudge: quick, short, straight-line directional
        // jolts. Each attempt picks a slightly different path, then snaps home.
        // Only the independent translate property animates; size/layout never change.
        editorShakeAnimationRef.current?.cancel();
        const shakePaths: Array<Array<[number, number]>> = [
          [[0, 0], [6, 3], [-10, -9], [5, 0], [-7, 2], [0, 0]],
          [[0, 0], [-3, 5], [2, 3], [4, 9], [1, 7], [3, 4], [0, 0]],
          [[0, 0], [-7, -5], [-5, 1], [-8, 10], [3, 7], [0, 0]],
          [[0, 0], [-4, -1], [-9, 7], [-7, 4], [-1, 8], [-6, -7], [0, 0]],
        ];
        const shakePath = shakePaths[Math.floor(Math.random() * shakePaths.length)];
        editorShakeAnimationRef.current = dialog.animate(
          shakePath.map(([x, y], index) => ({
            translate: `${x}px ${y}px`,
            offset: index / (shakePath.length - 1),
          })),
          { duration: 380, easing: "linear", fill: "none" },
        );
      }
    } else {
      onClose();
    }
  }

  const profileThemeInk = readableThemeText(cardColor, themeColorSecondary);
  const previewStyle = {
    "--editor-accent": accentColor,
    "--editor-card": safeColor(cardColor),
    "--editor-theme-text": profileThemeInk,
    "--editor-theme-body-text": profileThemeInk,
    "--editor-theme-bottom-text": profileThemeInk,
        "--status-theme-text": profileThemeInk,
      } as CSSProperties;

  function updateCardColor(nextColor: string) {
    if (!/^#[0-9a-f]{6}$/i.test(nextColor)) return;
    const normalized = nextColor.toUpperCase();
    setCardColor(normalized);
    setCardColorDraft(normalized.slice(1));
    setCardHue(hexToHsv(normalized).h);
  }

  function updateActiveThemeColor(nextColor: string) {
    if (!/^#[0-9a-f]{6}$/i.test(nextColor)) return;
    const normalized = nextColor.toUpperCase();
    if (activeThemeStop === "top") {
      updateCardColor(normalized);
      return;
    }
    setThemeColorSecondary(normalized);
    setCardColorDraft(normalized.slice(1));
    setCardHue(hexToHsv(normalized).h);
  }

  function updateCardColorFromPlane(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const saturation = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const value = 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    updateActiveThemeColor(hsvToHex(cardHue, saturation, value));
  }

  function updateCardHue(nextHue: number) {
    const hsv = hexToHsv(activeThemeColor);
    setCardHue(nextHue);
    updateActiveThemeColor(hsvToHex(nextHue, hsv.s, hsv.v));
  }

  function openThemeColorPicker(stop: "top" | "bottom") {
    setActiveThemeStop(stop);
    const color = stop === "top" ? cardColor : themeColorSecondary;
    setCardHue(hexToHsv(color).h);
    setCardColorDraft(color.slice(1));
    setColorPickerOpen(true);
  }

  function toggleThemeColorPicker(stop: "top" | "bottom") {
    if (colorPickerOpen && activeThemeStop === stop) {
      setColorPickerOpen(false);
      return;
    }
    openThemeColorPicker(stop);
  }



  function updateProfileHoverPreview(
    target: HTMLButtonElement,
    kind: "frame" | "effect",
    id: ProfileFrameId | ProfileEffectId,
    isHovering: boolean,
  ) {
    const preview = target
      .closest(".ps-community-picker-modal")
      ?.querySelector<HTMLElement>(".ps-community-picker-card-preview");
    if (!preview) return;
    const selectedId = kind === "frame" ? draftProfileFrameId : draftProfileEffectId;
    const previewId = isHovering ? id : selectedId;
    preview.className = "ps-community-picker-card-preview is-profile-" + kind + "-" + previewId + (isHovering ? " is-hover-preview" : "");
  }

  function openAppearancePicker(kind: PickerKind) {
    setDraftAvatarFrame(avatarFrame);
    setDraftDecorationId(avatarDecorationId);
    setDraftProfileFrameId(profileFrameId);
    setDraftProfileEffectId(profileEffectId);
    setDraftPlate(plateStyle);
    setDraftDisplayNameStyle(displayNameStyle);
    setDraftDisplayNameEffect(displayNameEffect);
    setDraftDisplayNameAnimation(displayNameAnimation);
    setDraftDisplayNameFuzzySettings(normalizeFuzzyTextSettings(displayNameFuzzySettings));
    setDraftDisplayNameColor(displayNameColor);
    setDraftDisplayNameGradientStart(displayNameGradientStart);
    setDraftDisplayNameGradientEnd(displayNameGradientEnd);
    setDraftDisplayNamePrismColors(displayNamePrismColors.slice());
    setAppearancePicker(kind);
    setAvatarMenuOpen(false);
    setError("");
  }

  function applyAppearancePicker() {
    if (appearancePicker === "avatarFrame") setAvatarFrame(draftAvatarFrame);
    if (appearancePicker === "avatarDecoration") setAvatarDecorationId(draftDecorationId);
    if (appearancePicker === "profileFrame") setProfileFrameId(draftProfileFrameId);
    if (appearancePicker === "profileEffect") setProfileEffectId(draftProfileEffectId);
    if (appearancePicker === "plate") setPlateStyle(draftPlate);
    if (appearancePicker === "nameStyle") { setDisplayNameStyle(draftDisplayNameStyle); setDisplayNameEffect(draftDisplayNameEffect); setDisplayNameAnimation(draftDisplayNameAnimation); setDisplayNameFuzzySettings(draftDisplayNameFuzzySettings); setDisplayNameColor(draftDisplayNameColor); setDisplayNameGradientStart(draftDisplayNameGradientStart); setDisplayNameGradientEnd(draftDisplayNameGradientEnd); setDisplayNamePrismColors(draftDisplayNamePrismColors); }
    setAppearancePicker(null);
  }

  function handlePosterPreviewReady(id: string) {
    posterPreviewReadyIdsRef.current.add(id);
    posterPreviewPendingIdsRef.current.delete(id);
    if (posterPreviewPendingIdsRef.current.size > 0) return;
    if (posterPreviewWaitTimeoutRef.current !== null) {
      window.clearTimeout(posterPreviewWaitTimeoutRef.current);
      posterPreviewWaitTimeoutRef.current = null;
    }
    const resolve = posterPreviewWaitResolveRef.current;
    posterPreviewWaitResolveRef.current = null;
    resolve?.();
  }

  function openPosterCollection() {
    setBannerPickerOpen(false);
    setPosterCollectionTarget("banner");
    setPosterCollectionError("");
    setPosterCollectionItems([]);
    posterPreviewReadyIdsRef.current.clear();
    posterPreviewPendingIdsRef.current.clear();
    if (posterPreviewWaitTimeoutRef.current !== null) {
      window.clearTimeout(posterPreviewWaitTimeoutRef.current);
      posterPreviewWaitTimeoutRef.current = null;
    }
    posterPreviewWaitResolveRef.current?.();
    posterPreviewWaitResolveRef.current = null;
    setPosterCollectionCanManage(false);
    setActivePosterId(null);
    setPosterCollectionLoaded(false);
    setPosterCollectionLoadUnavailable(false);
    setPosterCollectionLoading(true);
    setPosterUploadOpen(false);
    setPosterCollectionOpen(true);
  }

  async function refreshPosterCollection() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2400);
    try {
      const response = await fetch("/api/community/poster-collection", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null) as {
        posters?: PosterCollectionItem[];
        canManage?: boolean;
        activePosterId?: string | null;
        error?: string;
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo actualizar la colección.");
      setPosterCollectionItems(Array.isArray(payload?.posters) ? payload.posters : []);
      setPosterCollectionCanManage(payload?.canManage === true);
      setActivePosterId(payload?.activePosterId ?? null);
      setPosterCollectionLoaded(true);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function publishPosterCollectionItem() {
    const file = posterCollectionFileInput.current?.files?.[0] ?? null;
    const title = posterTitleDraft.trim();
    if (!posterCollectionCanManage) {
      setPosterCollectionError("Solo el administrador puede publicar banners.");
      return;
    }
    if (title.length < 2 || title.length > 36) {
      setPosterCollectionError("Escribe un nombre de entre 2 y 36 caracteres.");
      return;
    }
    if (!file || !["video/mp4", "video/webm"].includes(file.type) || file.size <= 0 || file.size > 20 * 1024 * 1024) {
      setPosterCollectionError("Selecciona un video MP4 o WebM de máximo 20 MB.");
      return;
    }

    setPosterCollectionBusy(true);
    setPosterCollectionError("");
    try {
      const form = new FormData();
      form.set("title", title);
      form.set("file", file);
      if (posterThumbnailFile) form.set("thumbnail", posterThumbnailFile);
      const response = await fetch("/api/community/poster-collection", {
        method: "POST",
        credentials: "same-origin",
        body: form,
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo publicar el banner.");
      setPosterTitleDraft("");
      setPosterFileName("");
      setPosterThumbnailFile(null);
      setPosterThumbnailLoading(false);
      if (posterCollectionFileInput.current) posterCollectionFileInput.current.value = "";
      await refreshPosterCollection();
    } catch (cause) {
      setPosterCollectionError(cause instanceof Error ? cause.message : "No se pudo publicar el banner.");
    } finally {
      setPosterCollectionBusy(false);
    }
  }

  async function removePosterCollectionItem(id: string) {
    if (!posterCollectionCanManage || posterCollectionBusy) {
      setPosterDeleteStatus("idle");
      setPosterDeleteStatusId(null);
      setPosterDeleteCountdownId(null);
      setPosterDeleteCountdown(null);
      return;
    }
    setPosterCollectionBusy(true);
    setPosterCollectionError("");
    try {
      const response = await fetch("/api/community/poster-collection", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo retirar el banner.");

      setPosterDeleteStatus("deleted");
      posterDeleteSuccessTimerRef.current = window.setTimeout(() => {
        setPosterCollectionItems((current) => current.filter((poster) => poster.id !== id));
        setActivePosterId((current) => current === id ? null : current);
        setPosterDeleteStatus("idle");
        setPosterDeleteStatusId(null);
        setPosterDeleteCountdownId(null);
        setPosterDeleteCountdown(null);
        posterDeleteSuccessTimerRef.current = null;
      }, 1500);
    } catch (cause) {
      setPosterCollectionError(cause instanceof Error ? cause.message : "No se pudo retirar el banner.");
      setPosterDeleteStatus("idle");
      setPosterDeleteStatusId(null);
      setPosterDeleteCountdownId(null);
      setPosterDeleteCountdown(null);
    } finally {
      setPosterCollectionBusy(false);
    }
  }

  function togglePosterCollectionRemoval(id: string) {
    if (posterDeleteCountdownId === id && posterDeleteStatus === "idle") {
      setPosterDeleteCountdownId(null);
      setPosterDeleteCountdown(null);
      return;
    }
    if (!posterCollectionCanManage || posterCollectionBusy || applyingPosterId || posterDeleteStatus !== "idle" || bannerDeleteCountdown !== null || bannerDeleteStatus !== "idle") return;
    if (posterDeleteCountdownId && posterDeleteCountdownId !== id) return;
    setPosterCollectionError("");
    setPosterDeleteCountdownId(id);
    setPosterDeleteCountdown(10);
  }

  async function applyPosterCollectionItem(poster: PosterCollectionItem) {
    if (!profile.isOwnProfile || applyingPosterId || posterCollectionBusy || activePosterId === poster.id || pendingPosterId === poster.id) return;

    // Stage the catalogue selection. Supabase is updated only from the main Save action.
    setProfile((current) => ({ ...current, bannerUrl: poster.url, bannerType: "video" }));
    setPendingPosterId(poster.id);
    setPendingBannerFile(null);
    setPendingBannerPreviewUrl(null);
    setActivePosterId(poster.id);
    setPosterCollectionOpen(false);
    setPosterCollectionTarget(null);
    setPosterCollectionError("");
    setApplyingPosterId(null);
  }

  function handleAvatarFileSelection(file: File | null) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Selecciona una imagen PNG, JPG o WebP.");
      return;
    }
    setAvatarCropFile(file);
    setAvatarCropZoom(1);
    setAvatarCropX(50);
    setAvatarCropY(50);
    setAvatarCropUrl(URL.createObjectURL(file));
  }

  function handleBannerFileSelection(file: File | null) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setError("Selecciona una imagen PNG, JPG o WebP de máximo 8 MB.");
      clearAssetInputs("banner");
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setPendingBannerFile(file);
    setPendingBannerPreviewUrl(previewUrl);
    setPendingPosterId(null);
    setActivePosterId(null);
    setProfile((current) => ({ ...current, bannerUrl: previewUrl, bannerType: "image" }));
    setBannerPickerOpen(false);
    setError("");
  }

  function handleAvatarCropPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    avatarCropDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      cropX: avatarCropX,
      cropY: avatarCropY,
    };
  }

  function handleAvatarCropPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = avatarCropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const deltaX = ((event.clientX - drag.startX) / bounds.width) * 100;
    const deltaY = ((event.clientY - drag.startY) / bounds.height) * 100;
    setAvatarCropX(Math.max(0, Math.min(100, drag.cropX - deltaX)));
    setAvatarCropY(Math.max(0, Math.min(100, drag.cropY - deltaY)));
  }

  function handleAvatarCropPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (avatarCropDragRef.current?.pointerId === event.pointerId) avatarCropDragRef.current = null;
  }

  async function confirmAvatarCrop() {
    if (!avatarCropUrl || !avatarCropFile || avatarCropApplying || uploading) return;
    setAvatarCropApplying(true);
    setError("");
    try {
      const image = new window.Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("No se pudo abrir la imagen para recortarla."));
        image.src = avatarCropUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar el recorte del avatar.");

      const scale = Math.max(512 / image.naturalWidth, 512 / image.naturalHeight) * avatarCropZoom;
      const drawnWidth = image.naturalWidth * scale;
      const drawnHeight = image.naturalHeight * scale;
      const left = -(drawnWidth - 512) * (avatarCropX / 100);
      const top = -(drawnHeight - 512) * (avatarCropY / 100);
      context.drawImage(image, left, top, drawnWidth, drawnHeight);

      // WebP keeps the 512px avatar crisp while substantially reducing the upload and local preview size.
      let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
      if (!blob) blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("No se pudo preparar el recorte del avatar.");

      const mimeType = blob.type || "image/png";
      const extension = mimeType === "image/webp" ? "webp" : "png";
      const previewDataUrl = canvas.toDataURL(mimeType, 0.9);
      const cropped = new File([blob], "peakscore-avatar." + extension, {
        type: mimeType,
        lastModified: Date.now(),
      });

      // Keep the crop as a local draft. The actual upload waits for the main Save action.
      setPendingAvatarFile(cropped);
      setProfile((current) => ({ ...current, avatarUrl: previewDataUrl }));
      setError("");
      closeAvatarCrop(true);
    } catch {
      setError("No se pudo preparar el recorte. Prueba con otra imagen.");
    } finally {
      setAvatarCropApplying(false);
    }
  }

  function openStatusEditor() {
    setStatusDraft(limitStatusText(status));
    const expiration = statusExpiresAt ? new Date(statusExpiresAt).getTime() : 0;
    const remaining = expiration - Date.now();
    if (!expiration || remaining <= 0) setStatusDuration("never");
    else if (remaining <= 45 * 60 * 1000) setStatusDuration("30m");
    else if (remaining <= 2 * 60 * 60 * 1000) setStatusDuration("1h");
    else if (remaining <= 5 * 60 * 60 * 1000) setStatusDuration("4h");
    else if (remaining <= 30 * 60 * 60 * 1000) setStatusDuration("1d");
    else if (remaining <= 8 * 24 * 60 * 60 * 1000) setStatusDuration("1w");
    else setStatusDuration("never");
    setStatusEmojiOpen(false);
    setStatusDurationOpen(false);
    setStatusEditorOpen(true);
  }

  function applyStatusDraft() {
    const nextStatus = limitStatusText(statusDraft.trim(), 60);
    setStatusDraft(nextStatus);
    setStatus(nextStatus);
    const now = new Date();
    if (statusDuration === "30m") now.setMinutes(now.getMinutes() + 30);
    else if (statusDuration === "1h") now.setHours(now.getHours() + 1);
    else if (statusDuration === "4h") now.setHours(now.getHours() + 4);
    else if (statusDuration === "1d") now.setDate(now.getDate() + 1);
    else if (statusDuration === "1w") now.setDate(now.getDate() + 7);
    setStatusExpiresAt(statusDuration === "never" || !nextStatus ? null : now.toISOString());
    setStatusEmojiOpen(false);
    setStatusDurationOpen(false);
    setStatusEditorOpen(false);
  }

  function insertStatusEmoji(emoji: string) {
    const input = statusInputRef.current;
    const start = input?.selectionStart ?? statusDraft.length;
    const end = input?.selectionEnd ?? statusDraft.length;
    const next = limitStatusText(statusDraft.slice(0, start) + emoji + statusDraft.slice(end), 60);
    setStatusDraft(next);
    setStatusEmojiOpen(false);
    requestAnimationFrame(() => {
      const field = statusInputRef.current;
      if (!field) return;
      const cursor = Math.min(start + emoji.length, next.length);
      field.focus();
      field.setSelectionRange(cursor, cursor);
    });
  }

  function statusExpiryLabel(duration: StatusDuration, option = false) {
    const target = new Date();
    const clock = (date: Date) => date.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false });
    if (duration === "30m") target.setMinutes(target.getMinutes() + 30);
    else if (duration === "1h") target.setHours(target.getHours() + 1);
    else if (duration === "4h") target.setHours(target.getHours() + 4);
    else if (duration === "1d") target.setDate(target.getDate() + 1);
    else if (duration === "1w") target.setDate(target.getDate() + 7);
    if (duration === "never") return option ? "No borrar" : "No borrar estado";
    const time = clock(target);
    if (duration === "30m") return option ? `30 minutos (${time})` : "Borrar en 30 minutos";
    if (duration === "1h") return option ? `1 hora (${time})` : "Borrar en 1 hora";
    if (duration === "4h") return option ? `4 horas (${time})` : "Borrar en 4 horas";
    if (duration === "1d") return option ? `24 horas (mañana a la(s) ${time})` : `Borrar mañana a la(s) ${time}`;
    return option ? `1 semana (${target.toLocaleDateString("es-CO", { day: "numeric", month: "short" })})` : "Borrar en 1 semana";
  }

  function discardChanges() {
    setError("");
    setPendingAvatarFile(null);
    setPendingBannerFile(null);
    setPendingBannerPreviewUrl(null);
    setPendingPosterId(null);
    setActivePosterId(null);
    setNameplate(savedSnapshot.nameplate ?? null);
    setDeleteConfirmKind(null);
    setDisplayName(savedSnapshot.displayName ?? "");
    setPronouns(savedSnapshot.pronouns ?? "");
    setStatus(limitStatusText(savedSnapshot.statusText ?? "", 60));
    setStatusDraft(limitStatusText(savedSnapshot.statusText ?? "", 60));
    setStatusExpiresAt(savedSnapshot.statusExpiresAt ?? null);
    setAbout(savedSnapshot.about ?? "");
    setAboutEditing(false);
    updateCardColor(safeColor(savedSnapshot.cardColor));
    setThemeColorSecondary(safeColor(savedSnapshot.themeColorSecondary ?? DEFAULT_THEME_SECONDARY));
    setPlateStyle(safePlate(savedSnapshot.plateStyle));
    setDraftPlate(safePlate(savedSnapshot.plateStyle));
    setDisplayNameStyle(safeDisplayNameStyle(savedSnapshot.displayNameStyle));
    setDraftDisplayNameStyle(safeDisplayNameStyle(savedSnapshot.displayNameStyle));
    setDisplayNameEffect(safeDisplayNameEffect(savedSnapshot.displayNameEffect));
    setDraftDisplayNameEffect(safeDisplayNameEffect(savedSnapshot.displayNameEffect));
    setDisplayNameAnimation(safeDisplayNameAnimation(savedSnapshot.displayNameAnimation));
    setDraftDisplayNameAnimation(safeDisplayNameAnimation(savedSnapshot.displayNameAnimation));
    setDisplayNameFuzzySettings(normalizeFuzzyTextSettings(savedSnapshot.displayNameFuzzySettings));
    setDraftDisplayNameFuzzySettings(normalizeFuzzyTextSettings(savedSnapshot.displayNameFuzzySettings));
    setDisplayNameColor(safeDisplayNameColor(savedSnapshot.displayNameColor));
    setDraftDisplayNameColor(safeDisplayNameColor(savedSnapshot.displayNameColor));
    setDisplayNameGradientStart(savedSnapshot.displayNameGradientStart ?? "#B86BFF");
    setDraftDisplayNameGradientStart(savedSnapshot.displayNameGradientStart ?? "#B86BFF");
    setDisplayNameGradientEnd(savedSnapshot.displayNameGradientEnd ?? "#4E9BFF");
    setDraftDisplayNameGradientEnd(savedSnapshot.displayNameGradientEnd ?? "#4E9BFF");
    setDisplayNamePrismColors(safeDisplayNamePrismColors(savedSnapshot.displayNamePrismColors));
    setDraftDisplayNamePrismColors(safeDisplayNamePrismColors(savedSnapshot.displayNamePrismColors));
    setDraftDisplayNameFontCategory(DISPLAY_NAME_FONT_CATEGORIES.find((category) => category.fonts.includes(safeDisplayNameStyle(savedSnapshot.displayNameStyle)))?.id ?? "core");
    setAvatarFrame(safeFrame(savedSnapshot.avatarFrame));
    setDraftAvatarFrame(safeFrame(savedSnapshot.avatarFrame));
    setAvatarDecorationId(savedSnapshot.avatarDecorationId ?? "none");
    setDraftDecorationId(savedSnapshot.avatarDecorationId ?? "none");
    setProfileFrameId(savedSnapshot.profileFrameId ?? "none");
    setDraftProfileFrameId(savedSnapshot.profileFrameId ?? "none");
    setProfileEffectId(savedSnapshot.profileEffectId ?? "none");
    setDraftProfileEffectId(savedSnapshot.profileEffectId ?? "none");
    setProfile(savedSnapshot);
    setError("");
  }

  async function saveProfile() {
    if (!canSave) return;
    const removeAvatarDraft = profile.avatarUrl === null
      && Boolean(savedSnapshot.avatarUrl && savedSnapshot.avatarUrl !== DEFAULT_COMMUNITY_AVATAR);
    const removeBannerDraft = profile.bannerUrl === null && Boolean(savedSnapshot.bannerUrl);
    const selectedNameplateId = nameplate?.id ?? null;
    const savedNameplateId = savedSnapshot.nameplate?.id ?? null;
    const nameplateChanged = selectedNameplateId !== savedNameplateId;

    setBusy(true);
    setError("");
    try {
      let nextAvatarUrl = profile.avatarUrl;
      let nextBannerUrl = profile.bannerUrl;
      let nextBannerType = profile.bannerType ?? "image";

      // Image selection and cropping are drafts. Upload only after the user presses Save.
      if (pendingAvatarFile) {
        const uploadedAvatarUrl = await uploadAsset("avatar", pendingAvatarFile, true);
        if (!uploadedAvatarUrl) throw new Error("No se pudo guardar el nuevo avatar.");
        nextAvatarUrl = uploadedAvatarUrl;
        setPendingAvatarFile(null);
      }

      if (pendingPosterId) {
        const posterResponse = await fetch("/api/community/poster-collection/apply", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: pendingPosterId }),
        });
        const posterPayload = await posterResponse.json().catch(() => null) as {
          bannerUrl?: string;
          bannerType?: "video";
          bannerPreviewUrl?: string | null;
          persisted?: boolean;
          posterId?: string;
          error?: string;
        } | null;
        if (!posterResponse.ok || !posterPayload?.bannerUrl || posterPayload.persisted !== true) {
          throw new Error(posterPayload?.error ?? "No se pudo guardar el banner seleccionado.");
        }
        nextBannerUrl = posterPayload.bannerUrl;
        nextBannerType = posterPayload.bannerType === "video" ? "video" : "image";
        const nextBannerPreviewUrl = posterPayload.bannerPreviewUrl ?? null;
        const nextBannerPosterId = posterPayload.posterId ?? pendingPosterId;
        setProfile((current) => ({ ...current, bannerUrl: nextBannerUrl, bannerType: nextBannerType, bannerPreviewUrl: nextBannerPreviewUrl, bannerPosterId: nextBannerPosterId }));
        setSavedSnapshot((current) => ({ ...current, bannerUrl: nextBannerUrl, bannerType: nextBannerType, bannerPreviewUrl: nextBannerPreviewUrl, bannerPosterId: nextBannerPosterId }));
        setPendingPosterId(null);
        setPendingBannerPreviewUrl(null);
        setActivePosterId(posterPayload.posterId ?? pendingPosterId);
        onSaved({ bannerUrl: nextBannerUrl, bannerType: nextBannerType, bannerPreviewUrl: nextBannerPreviewUrl, bannerPosterId: nextBannerPosterId });
      } else if (pendingBannerFile) {
        const uploadedBannerUrl = await uploadAsset("banner", pendingBannerFile, true);
        if (!uploadedBannerUrl) throw new Error("No se pudo guardar el nuevo banner.");
        nextBannerUrl = uploadedBannerUrl;
        nextBannerType = "image";
        setPendingBannerFile(null);
        setPendingBannerPreviewUrl(null);
      } else if (removeBannerDraft) {
        const removeResponse = await fetch("/api/community/profile/" + userId, {
          method: "DELETE",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "banner" }),
        });
        const removePayload = await removeResponse.json().catch(() => null) as { error?: string } | null;
        if (!removeResponse.ok) throw new Error(removePayload?.error ?? "No se pudo retirar el banner.");
        nextBannerUrl = null;
        nextBannerType = "image";
        setProfile((current) => ({ ...current, bannerUrl: null, bannerType: "image" }));
        setSavedSnapshot((current) => ({ ...current, bannerUrl: null, bannerType: "image" }));
        setPendingBannerFile(null);
        setPendingBannerPreviewUrl(null);
        setPendingPosterId(null);
        setActivePosterId(null);
        onSaved({ bannerUrl: null, bannerType: "image" });
      }

      const response = await fetch("/api/community/profile/" + userId, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          pronouns: pronouns.trim(),
          statusText: status.trim(),
          about: about.trim(),
          cardColor,
          themeColorSecondary,
          plateStyle,
          displayNameStyle,
          displayNameEffect,
          displayNameAnimation,
          displayNameFuzzySettings,
          displayNameColor,
          displayNameGradientStart,
          displayNameGradientEnd,
          displayNamePrismColors,
          accentColor,
          avatarFrame,
          avatarDecorationId,
          profileFrameId,
          profileEffectId,
          statusExpiresAt: status.trim() ? statusExpiresAt : null,
          removeAvatar: removeAvatarDraft,
        }),
      });
      const payload = await response.json().catch(() => null) as {
        error?: string;
        appearanceSaved?: boolean;
        avatarRemoved?: boolean;
        avatarCleanupPending?: boolean;
        profile?: Partial<CommunityIdentity>;
      } | null;

      if (!response.ok || !payload?.profile) {
        throw new Error(payload?.error ?? "No se pudieron guardar los cambios.");
      }

      const updated: CommunityIdentity = {
        ...profile,
        ...payload.profile,
        avatarUrl: removeAvatarDraft && payload.avatarRemoved ? null : nextAvatarUrl,
        bannerUrl: nextBannerUrl,
        bannerType: nextBannerType,
        nameplate,
        displayName: payload.profile.displayName ?? displayName.trim(),
        pronouns: payload.profile.pronouns ?? pronouns.trim(),
        statusText: payload.profile.statusText ?? status.trim(),
        about: payload.profile.about ?? about.trim(),
        cardColor: payload.appearanceSaved === false ? cardColor : payload.profile.cardColor ?? cardColor,
        themeColorSecondary: payload.profile.themeColorSecondary ?? themeColorSecondary,
        plateStyle: payload.appearanceSaved === false ? plateStyle : safePlate(payload.profile.plateStyle ?? plateStyle),
        displayNameStyle: payload.profile.displayNameStyle ? safeDisplayNameStyle(payload.profile.displayNameStyle) : displayNameStyle,
        displayNameEffect: payload.profile.displayNameEffect ? safeDisplayNameEffect(payload.profile.displayNameEffect) : displayNameEffect,
        displayNameAnimation: payload.profile.displayNameAnimation ? safeDisplayNameAnimation(payload.profile.displayNameAnimation) : displayNameAnimation,
        displayNameFuzzySettings: normalizeFuzzyTextSettings(payload.profile.displayNameFuzzySettings ?? displayNameFuzzySettings),
        displayNameColor: payload.profile.displayNameColor ? safeDisplayNameColor(payload.profile.displayNameColor) : displayNameColor,
        displayNameGradientStart: payload.profile.displayNameGradientStart ?? displayNameGradientStart,
        displayNameGradientEnd: payload.profile.displayNameGradientEnd ?? displayNameGradientEnd,
        displayNamePrismColors: safeDisplayNamePrismColors(payload.profile.displayNamePrismColors ?? displayNamePrismColors),
        accentColor: payload.appearanceSaved === false ? accentColor : safeAccent(payload.profile.accentColor ?? accentColor),
        avatarFrame: payload.appearanceSaved === false ? avatarFrame : safeFrame(payload.profile.avatarFrame ?? avatarFrame),
      };

      setDisplayName(updated.displayName);
      setProfile(updated);
      if (payload.appearanceSaved === false) {
        setSavedSnapshot((current) => ({
          ...current,
          displayName: updated.displayName,
          pronouns: updated.pronouns,
          statusText: updated.statusText,
          statusExpiresAt: updated.statusExpiresAt,
          about: updated.about,
          avatarUrl: updated.avatarUrl,
          bannerUrl: updated.bannerUrl,
          bannerType: updated.bannerType,
        }));
      } else {
        setSavedSnapshot((current) => ({
          ...updated,
          // A cosmetic is committed separately below. Keep the saved version until that call succeeds.
          nameplate: nameplateChanged ? current.nameplate ?? null : nameplate,
        }));
      }

      updateCardColor(updated.cardColor ?? cardColor);
      setPlateStyle(safePlate(updated.plateStyle));
      setDisplayNameStyle(safeDisplayNameStyle(updated.displayNameStyle));
      setDisplayNameEffect(safeDisplayNameEffect(updated.displayNameEffect));
      setDisplayNameAnimation(safeDisplayNameAnimation(updated.displayNameAnimation));
      setDraftDisplayNameAnimation(safeDisplayNameAnimation(updated.displayNameAnimation));
      setDisplayNameFuzzySettings(normalizeFuzzyTextSettings(updated.displayNameFuzzySettings));
      setDraftDisplayNameFuzzySettings(normalizeFuzzyTextSettings(updated.displayNameFuzzySettings));
      setDisplayNameColor(safeDisplayNameColor(updated.displayNameColor));
      setDisplayNameGradientStart(updated.displayNameGradientStart ?? "#B86BFF");
      setDisplayNameGradientEnd(updated.displayNameGradientEnd ?? "#4E9BFF");
      setDisplayNamePrismColors(safeDisplayNamePrismColors(updated.displayNamePrismColors));
      setAvatarFrame(safeFrame(updated.avatarFrame));
      setAvatarDecorationId(updated.avatarDecorationId ?? "none");
      setProfileFrameId(updated.profileFrameId ?? "none");
      setProfileEffectId(updated.profileEffectId ?? "none");
      setStatusExpiresAt(updated.statusExpiresAt ?? null);

      // Publish the successful profile PATCH immediately so the roster, chat and cache
      // stay in sync without forcing a second profile load or a hard browser refresh.
      onSaved({
        ...updated,
        ...(nameplateChanged ? { nameplate: savedSnapshot.nameplate ?? null } : {}),
      });

      if (nameplateChanged) {
        const cosmeticResponse = await fetch("/api/profile/cosmetics", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nameplate
            ? { action: "equip", cosmeticId: nameplate.id, slot: "nameplate", unlockIfFree: true }
            : { action: "unequip", slot: "nameplate" }),
        });
        const cosmeticPayload = await cosmeticResponse.json().catch(() => null) as { error?: string } | null;
        if (!cosmeticResponse.ok) {
          throw new Error(cosmeticPayload?.error ?? "El perfil se guardó, pero no se pudo aplicar la firma visual.");
        }
        setSavedSnapshot((current) => ({ ...current, nameplate }));
        onNameplateEquipped?.(nameplate);
      }

      if (payload.appearanceSaved !== false) {
        if (removeAvatarDraft && payload.avatarRemoved) onSaved({ avatarUrl: null });
        if (removeAvatarDraft && payload.avatarCleanupPending) {
          setError("El avatar se quitó del perfil, pero la limpieza del archivo quedó pendiente.");
        }
        const shouldCloseAfterSave = closeConfirmationOpen;
        setCloseConfirmationOpen(false);
        if (shouldCloseAfterSave) onClose();
      } else {
        setError(payload.error ?? "El perfil se guardó, pero no se pudo guardar toda la apariencia. Inténtalo de nuevo.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar los cambios.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadAsset(
    kind: "avatar" | "banner",
    file: File | null,
    fromSave = false,
  ): Promise<string | null> {
    if (!file || !profile.isOwnProfile || (busy && !fromSave) || uploading || deleting) return null;
    const maxBytes = kind === "avatar" ? 5 * 1024 * 1024 : 8 * 1024 * 1024;
    const allowedTypes = kind === "avatar"
      ? ["image/png", "image/jpeg", "image/webp", "image/gif"]
      : ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type) || file.size <= 0 || file.size > maxBytes) {
      setError(kind === "avatar"
        ? "Selecciona una imagen PNG, JPG, WebP o GIF de máximo 5 MB."
        : "Selecciona una imagen PNG, JPG o WebP de máximo 8 MB.");
      clearAssetInputs(kind);
      return null;
    }

    setUploading(kind);
    setError("");
    try {
      const form = new FormData();
      form.set("kind", kind);
      form.set("file", file);
      const response = await fetch("/api/community/profile/" + userId, {
        method: "POST",
        credentials: "same-origin",
        body: form,
      });
      const payload = await response.json().catch(() => null) as {
        error?: string; avatarUrl?: string; bannerUrl?: string; animated?: boolean;
      } | null;
      const nextUrl = kind === "avatar" ? payload?.avatarUrl : payload?.bannerUrl;
      if (!response.ok || !nextUrl) throw new Error(payload?.error ?? "No se pudo actualizar la imagen.");

      if (kind === "avatar") {
        setProfile((current) => ({ ...current, avatarUrl: nextUrl }));
        setSavedSnapshot((current) => ({ ...current, avatarUrl: nextUrl }));
        onSaved({ avatarUrl: nextUrl });
      } else {
        setProfile((current) => ({ ...current, bannerUrl: nextUrl, bannerType: "image" }));
        setSavedSnapshot((current) => ({ ...current, bannerUrl: nextUrl, bannerType: "image" }));
        setActivePosterId(null);
        onSaved({ bannerUrl: nextUrl, bannerType: "image" });
      }
      return nextUrl;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar la imagen.");
      return null;
    } finally {
      setUploading(null);
      clearAssetInputs(kind);
    }
  }

  function clearAssetInputs(kind: "avatar" | "banner") {
    if (kind === "avatar") {
      if (avatarInput.current) avatarInput.current.value = "";
    } else {
      if (bannerImageInput.current) bannerImageInput.current.value = "";
    }
  }

  function requestRemoveAsset(kind: "avatar" | "banner") {
    if (!profile.isOwnProfile || busy || uploading || deleting || applyingPosterId) return;
    if (kind === "avatar") {
      if (!hasCustomAvatar) return;
      // Stage the removal locally. The existing Save / Reset bar owns persistence.
      setProfile((current) => ({ ...current, avatarUrl: null }));
      setError("");
      setDeleteConfirmError("");
      return;
    }
    setDeleteConfirmError("");
    setDeleteConfirmKind("banner");
  }

  function toggleBannerDeleteCountdown() {
    if (bannerDeleteCountdown !== null && bannerDeleteStatus === "idle") {
      setBannerDeleteCountdown(null);
      return;
    }
    if (!profile.isOwnProfile || !profile.bannerUrl || busy || uploading || deleting || applyingPosterId || posterCollectionBusy || bannerDeleteStatus !== "idle" || posterDeleteCountdownId || posterDeleteStatus !== "idle") return;
    setPosterCollectionError("");
    setBannerDeleteCountdown(10);
  }

  async function removeAsset(kind: "avatar" | "banner"): Promise<boolean> {
    if (!profile.isOwnProfile || busy || uploading || deleting || applyingPosterId) return false;

    // Removal is a draft too; the server is changed only after Save.
    if (kind === "avatar") {
      setPendingAvatarFile(null);
      setProfile((current) => ({ ...current, avatarUrl: null }));
    } else {
      setPendingBannerFile(null);
      setPendingBannerPreviewUrl(null);
      setPendingPosterId(null);
      setActivePosterId(null);
      setProfile((current) => ({ ...current, bannerUrl: null, bannerType: "image" }));
    }
    setDeleteConfirmKind(null);
    setDeleteConfirmError("");
    setPosterCollectionError("");
    setError("");
    return true;
  }

  async function confirmRemoveAsset() {
    if (!deleteConfirmKind || deleting) return;
    await removeAsset(deleteConfirmKind);
  }


  const handlePickerScrollbarPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const nearScrollbarEdge = bounds.right - event.clientX <= 18 && event.clientX >= bounds.left;
    const nextVisibility = nearScrollbarEdge ? "true" : "false";
    if (event.currentTarget.dataset.scrollbarVisible !== nextVisibility) {
      event.currentTarget.dataset.scrollbarVisible = nextVisibility;
    }
  };

  if (!portalReady) return null;

  return createPortal(
    <div
      className="ps-community-editor-overlay"
      data-surface-mode={surfaceMode}
      data-close-confirming={closeConfirmationOpen ? "true" : undefined}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestEditorClose();
      }}
    >
    <div
      ref={editorDialogRef}
      className="ps-community-editor-v2"
      data-surface-mode={surfaceMode}
      data-close-confirming={closeConfirmationOpen ? "true" : undefined}
      style={previewStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ps-community-editor-title"
    >
      <main className="ps-community-editor-main">
        <header className="ps-community-editor-header">
          <div>
            <h1 id="ps-community-editor-title">Editar perfil</h1>
          </div>
          <div className="ps-community-editor-header-actions">
            <button type="button" className="ps-community-editor-close" onClick={requestEditorClose} aria-label="Cerrar editor">
              <X size={19}/>
            </button>
          </div>
        </header>

        {(error || !profile.appearanceReady) && (
          <div className="ps-community-editor-feedback-stack">
            {error && <div className="ps-community-editor-feedback is-error" role="alert">{error}</div>}
            {!profile.appearanceReady && (
              <div className="ps-community-editor-feedback is-pending" role="status">
                Para guardar la apariencia, la firma visual y la apariencia del nombre, aplica las migraciones de identidad comunitaria de esta rama en Supabase.
              </div>
            )}
          </div>
        )}

        <div className="ps-community-editor-workspace ps-community-editor-workspace-discord">
          <aside ref={settingsSidebarRef} className="ps-community-editor-settings-sidebar" aria-label="Ajustes del perfil">

            <section className="ps-community-editor-settings-section">
              <div className="ps-community-editor-settings-section-title">Avatar</div>
              <div className="ps-community-editor-avatar-tiles is-avatar-only">
                <button
                  type="button"
                  className="ps-community-editor-avatar-tile"
                  onClick={() => avatarInput.current?.click()}
                  aria-label="Cambiar avatar"
                >
                  <span className="ps-community-editor-avatar-tile-image">
                    {profile.avatarUrl
                      ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="70px"/>
                      : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                  </span>
                  <small>Avatar</small>
                </button>
              </div>
            </section>

            <section className="ps-community-editor-settings-section">
              <div className="ps-community-editor-settings-section-title">Tema del perfil</div>
              <div ref={cardColorControlRef} className="ps-community-editor-theme-picker-anchor">
                <div className="ps-community-editor-theme-stop-list">
                  <button
                    type="button"
                    className={"ps-community-editor-theme-stop" + (activeThemeStop === "top" ? " is-active" : "")}
                    onClick={() => openThemeColorPicker("top")}
                    aria-label="Editar color superior del perfil"
                    aria-pressed={colorPickerOpen && activeThemeStop === "top"}
                  >
                    <span className="ps-community-editor-theme-stop-swatch" style={{ backgroundColor: cardColor }} aria-hidden="true"/>
                    <span>Arriba</span>
                    <small>{cardColor.toUpperCase()}</small>
                  </button>
                  <button
                    type="button"
                    className={"ps-community-editor-theme-stop" + (activeThemeStop === "bottom" ? " is-active" : "")}
                    onClick={() => toggleThemeColorPicker("bottom")}
                    aria-label="Editar color inferior del perfil"
                    aria-pressed={colorPickerOpen && activeThemeStop === "bottom"}
                  >
                    <span className="ps-community-editor-theme-stop-swatch" style={{ backgroundColor: themeColorSecondary }} aria-hidden="true"/>
                    <span>Abajo</span>
                    <small>{themeColorSecondary.toUpperCase()}</small>
                  </button>
                </div>
                {colorPickerOpen && (
                  <div className="ps-community-color-picker ps-community-editor-sidebar-color-picker" role="dialog" aria-label={"Selector de color " + (activeThemeStop === "top" ? "superior" : "inferior")}>
                    <div
                      className="ps-community-color-picker-plane"
                      style={{ backgroundColor: "hsl(" + cardHue + " 100% 50%)" }}
                      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); updateCardColorFromPlane(event); }}
                      onPointerMove={(event) => { if (event.buttons === 1) updateCardColorFromPlane(event); }}
                      role="application"
                      aria-label="Elegir saturación e intensidad del color"
                    >
                      <span
                        className="ps-community-color-picker-cursor"
                        style={{ left: (hexToHsv(activeThemeColor).s * 100) + "%", top: ((1 - hexToHsv(activeThemeColor).v) * 100) + "%" }}
                      />
                    </div>
                    <label className="ps-community-color-picker-hue-wrap" aria-label="Espectro de colores">
                      <input
                        className="ps-community-color-picker-hue"
                        aria-label="Tono"
                        type="range"
                        min="0"
                        max="360"
                        value={cardHue}
                        onChange={(event) => updateCardHue(Number(event.target.value))}
                      />
                    </label>
                    <label className="ps-community-color-picker-hex">
                      <span className="ps-community-color-picker-value-swatch" style={{ backgroundColor: activeThemeColor }} aria-hidden="true"/>
                      <span>#</span>
                      <input
                        value={cardColorDraft}
                        maxLength={6}
                        aria-label="Código hexadecimal"
                        inputMode="text"
                        onChange={(event) => {
                          const next = event.target.value.replace(/[^0-9a-f]/gi, "").slice(0, 6).toUpperCase();
                          setCardColorDraft(next);
                          if (next.length === 6) updateActiveThemeColor("#" + next);
                        }}
                        onBlur={() => setCardColorDraft(activeThemeColor.slice(1))}
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>

            <section className="ps-community-editor-settings-section">
              <div className="ps-community-editor-settings-section-title">Firma visual</div>
              <button
                type="button"
                className={"ps-community-editor-nameplate-tile is-plate-" + plateStyle + (nameplate?.assetUrl ? " has-equipped-nameplate" : "")}
                onClick={() => setNameplateCatalogOpen(true)}
                aria-label="Cambiar firma visual"
              >
                {nameplate?.assetUrl && /\.(mp4|webm)(?:[?#].*)?$/i.test(nameplate.assetUrl) && (
                  <span className="ps-community-editor-nameplate-background" aria-hidden="true">
                    <CommunityNameplateMedia src={nameplate.assetUrl} title={nameplate.name} compact metadata={nameplate.metadata}/>
                  </span>
                )}
                <span className="ps-community-editor-nameplate-avatar">
                  {profile.avatarUrl
                    ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="30px"/>
                    : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                </span>
                <span className="ps-community-editor-nameplate-copy">
                  <span
                    className={"ps-community-name-render community-member-nameplate community-member-name-render ps-community-name-static is-plate-" + plateStyle + " is-name-style-" + displayNameStyle + " effect-" + displayNameEffect + " color-" + displayNameColorForEffect(displayNameEffect, displayNameColor)}
                    style={{
                      "--name-gradient-start": displayNameGradientStart,
                      "--name-gradient-end": displayNameGradientEnd,
                      "--name-prism-gradient": "linear-gradient(90deg," + displayNamePrismColors.join(",") + ")",
                      "--name-solid-color": displayNameColor === "custom-gradient" ? displayNameGradientStart : displayNameColor === "default" ? profileThemeInk : DISPLAY_NAME_COLORS.find((item) => item.id === displayNameColor)?.value ?? profileThemeInk,
                      position: "relative",
                      zIndex: 1,
                    } as CSSProperties}
                  >
                    {displayName || "Tu nombre"}
                  </span>
                </span>
              </button>
            </section>
            {nameplateCatalogOpen && (
              <CommunityNameplateCatalog
                displayName={displayName || "Tu nombre"}
                accountName={profileAccountName}
                initialEquippedPlate={nameplate}
                deferEquip
                onClose={() => setNameplateCatalogOpen(false)}
                onEquipped={(plate) => {
                  setNameplate(plate);
                  if (!plate) {
                    // Removing the equipped signature restores the neutral name style.
                    // The profile's selected background colours are intentionally untouched.
                    setDisplayNameStyle("classic");
                    setDraftDisplayNameStyle("classic");
                    setDisplayNameEffect("plain");
                    setDraftDisplayNameEffect("plain");
                    setDisplayNameAnimation("decrypt");
                    setDraftDisplayNameAnimation("decrypt");
                    setDisplayNameFuzzySettings(normalizeFuzzyTextSettings(undefined));
                    setDraftDisplayNameFuzzySettings(normalizeFuzzyTextSettings(undefined));
                    setDisplayNameColor("default");
                    setDraftDisplayNameColor("default");
                    setDisplayNameGradientStart("#B86BFF");
                    setDraftDisplayNameGradientStart("#B86BFF");
                    setDisplayNameGradientEnd("#4E9BFF");
                    setDraftDisplayNameGradientEnd("#4E9BFF");
                    setDisplayNamePrismColors(safeDisplayNamePrismColors());
                    setDraftDisplayNamePrismColors(safeDisplayNamePrismColors());
                    setDraftDisplayNameFontCategory("core");
                  }
                  setNameplateCatalogOpen(false);
                }}
              />
            )}

            <section className="ps-community-editor-settings-section ps-community-editor-banner-decoration-section">
              <div className="ps-community-editor-settings-section-title">Decorar banner del perfil</div>
              <div className="ps-community-editor-banner-tools">
                <button
                  type="button"
                  className="ps-community-editor-banner-current ps-community-editor-banner-current-is-preview"
                  onClick={openPosterCollection}
                  disabled={Boolean(uploading) || busy}
                  aria-label="Elegir banner del perfil"
                >
                  <span className="ps-community-editor-banner-current-preview">
                    {profile.bannerUrl && profile.bannerType === "video" ? (
                      <video
                        src={profile.bannerUrl}
                        muted
                        playsInline
                        preload="metadata"
                        disablePictureInPicture
                        onLoadedMetadata={(event) => {
                          const video = event.currentTarget;
                          video.pause();
                          if (Number.isFinite(video.duration) && video.duration > 0.08) {
                            try { video.currentTime = 0.08; } catch { /* Wait for the first frame to be seekable. */ }
                          }
                        }}
                        onLoadedData={(event) => event.currentTarget.pause()}
                        aria-label="Vista previa del banner actual"
                      />
                    ) : (
                      <Image
                        src={profile.bannerUrl || DEFAULT_COMMUNITY_BANNER}
                        alt=""
                        fill
                        unoptimized
                        sizes="240px"
                      />
                    )}
                  </span>
                </button>
              </div>
            </section>

            <section className="ps-community-editor-settings-section ps-community-editor-name-style-section">
              <div className="ps-community-editor-settings-section-title">Apariencia del nombre</div>
              <button type="button" className={"ps-community-editor-name-style-preview is-plate-" + plateStyle + " is-name-style-" + displayNameStyle + " effect-" + displayNameEffect + " color-" + displayNameColorForEffect(displayNameEffect, displayNameColor)} onClick={() => openAppearancePicker("nameStyle")} aria-label="Cambiar estilo del nombre">
                <strong>{displayName || "Tu nombre"}</strong><Type size={15}/>
              </button>
            </section>



            <input ref={avatarInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { handleAvatarFileSelection(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }}/>
            <input ref={bannerImageInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { handleBannerFileSelection(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }}/>

          </aside>

          <section className="ps-community-editor-preview-column" aria-label="Vista previa del perfil">
            <div className="ps-community-editor-preview-frame" style={{ position: "relative" }}>
              <article
                className={"ps-community-profile-dialog ps-community-profile-live-card ps-community-editor-preview-card is-plate-" + plateStyle}
                style={{ "--editor-accent": accentColor, "--editor-card": cardColor, "--status-theme": cardColor, "--status-theme-secondary": themeColorSecondary, "--editor-theme-gradient": "linear-gradient(180deg, " + cardColor + ", " + themeColorSecondary + ")", "--editor-banner-background": "#20242D", "--editor-theme-text": profileThemeInk, "--editor-theme-body-text": profileThemeInk, "--editor-theme-bottom-text": profileThemeInk, } as CSSProperties}
              >
                <div className="ps-community-editor-banner-anchor">
                  <div className="ps-community-editor-preview-banner has-user-banner" style={{ backgroundColor: "#20242D" }}>
                    {profile.bannerType === "video" ? (
                      <video
                        key={profile.bannerUrl || "profile-banner-video"}
                        src={profile.bannerUrl || undefined}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="auto"
                        disablePictureInPicture
                        aria-hidden="true"
                        className="ps-community-profile-default-banner-art"
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                        onLoadedMetadata={(event) => {
                          const video = event.currentTarget;
                          video.muted = true;
                          video.defaultMuted = true;
                          video.volume = 0;
                          void video.play().catch(() => undefined);
                        }}
                        onCanPlay={(event) => {
                          const video = event.currentTarget;
                          video.muted = true;
                          video.defaultMuted = true;
                          video.volume = 0;
                          if (video.paused) void video.play().catch(() => undefined);
                        }}
                        onVolumeChange={(event) => {
                          const video = event.currentTarget;
                          if (!video.muted || video.volume !== 0) {
                            video.muted = true;
                            video.volume = 0;
                          }
                        }}
                      />
                    ) : (
                      <Image
                        src={profile.bannerUrl || DEFAULT_COMMUNITY_BANNER}
                        alt=""
                        fill
                        unoptimized
                        sizes="458px"
                        className="ps-community-profile-default-banner-art"
                      />
                    )}
                  </div>

                <div className="ps-community-editor-preview-avatar-row">
                    <div className="ps-community-editor-preview-avatar-anchor" ref={avatarMenuAnchorRef}>
                      <button type="button" className="ps-community-editor-preview-avatar-trigger" onClick={() => setAvatarMenuOpen((open) => !open)} aria-expanded={avatarMenuOpen} aria-label="Cambiar avatar">
                        <span className={"ps-community-editor-preview-avatar frame-" + avatarFrame}>
                          {profile.avatarUrl
                            ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="96px"/>
                            : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="96px"/>}
                          <i
                            className={"ps-community-editor-presence-dot " + (isOnline ? "is-online" : "is-offline")}
                            role="img"
                            aria-label={isOnline ? "En línea" : "Desconectado"}
                          />
                        </span>
                      </button>
                      {avatarMenuOpen && (
                        <div className="ps-community-editor-avatar-menu ps-community-editor-avatar-menu-preview" role="menu" aria-label="Opciones del avatar">
                          <button type="button" role="menuitem" onClick={() => {
                            setAvatarMenuOpen(false);
                            avatarInput.current?.click();
                          }}>
                            <Camera size={15}/> Cambiar avatar
                          </button>
                          {hasCustomAvatar && (
                            <button type="button" role="menuitem" className="is-danger" onClick={() => { setAvatarMenuOpen(false); requestRemoveAsset("avatar"); }} disabled={Boolean(deleting) || busy}>
                              <Trash2 size={15}/> Eliminar avatar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <button type="button" className={"ps-community-note-bubble status-note-discord" + (status ? " has-status" : " is-empty")} onClick={openStatusEditor} aria-label={status ? "Editar estado personalizado" : "Añadir estado personalizado"}>
                      {!status && <Plus size={13} aria-hidden="true"/>}
                      <span className="ps-community-note-bubble-text">{status || "Añadir estado"}</span>
                      <Pencil size={11} className="ps-community-note-bubble-edit" aria-hidden="true"/>
                    </button>
                  </div>
                </div>
                <div
                  id="ps-community-editor-preview-scroll-content"
                  ref={previewBodyRef}
                  className="ps-community-editor-preview-body"
                >
                                        <input
                    id="ps-community-display-name-inline"
                    className={"ps-community-editor-preview-name-input ps-community-profile-name is-plate-" + plateStyle + " is-name-style-" + displayNameStyle + " effect-" + displayNameEffect + " color-" + displayNameColorForEffect(displayNameEffect, displayNameColor)}
                    value={displayName}
                    size={Math.max(2, Math.min(11, displayName.length + 1))}
                    maxLength={11}
                    minLength={2}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => {
                      setDisplayName(event.target.value.slice(0, 11));
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
                      if (event.key === "Escape") { setDisplayName(savedSnapshot.displayName ?? ""); event.currentTarget.blur(); }
                    }}
                    placeholder="Tu nombre"
                    aria-label="Nombre en la comunidad. Máximo 11 caracteres."
                    style={{
                      "--name-gradient-start": displayNameGradientStart,
                      "--name-gradient-end": displayNameGradientEnd,
                      "--name-prism-gradient": "linear-gradient(90deg," + displayNamePrismColors.join(",") + ")",
                      "--name-solid-color": displayNameColor === "custom-gradient" ? displayNameGradientStart : displayNameColor === "default" ? profileThemeInk : DISPLAY_NAME_COLORS.find((item) => item.id === displayNameColor)?.value ?? profileThemeInk,
                      position: "relative",
                      zIndex: 1,
                      backgroundColor: "transparent",
                    } as CSSProperties}
                  />
                    
                  <div className="ps-community-editor-preview-identity-line">
                    {profileAccountName && (
                      <>
                        <span className="ps-community-editor-preview-tag ps-community-profile-account-handle">{"@" + profileAccountName}</span>
                      </>
                    )}
                    {Boolean(pronouns.trim()) && (
                      <textarea
                        ref={pronounsTextareaRef}
                        className="ps-community-editor-preview-pronouns"
                        value={pronouns}
                        maxLength={24}
                        rows={1}
                        wrap="soft"
                        spellCheck={false}
                        onChange={(event) => setPronouns(event.target.value)}
                        aria-label="Editar pronombres"
                      />
                    )}
                  </div>
                  {aboutEditing ? (
                    <CommunityBiographyEditor value={about} onCommit={commitBiography}/>
                  ) : (
                    <section className="ps-community-editor-preview-about">
                      <div className="ps-community-editor-preview-about-heading">
                        <span>Biografía</span><small>{about.length}/256</small>
                      </div>
                      <button
                        type="button"
                        className="ps-community-editor-bio-display"
                        onClick={() => setAboutEditing(true)}
                        aria-label="Editar biografía"
                      >
                        {about || <span>Cuéntanos un poco sobre ti…</span>}
                      </button>
                    </section>
                  )}
                  {profile.roles.length > 0 && (
                    <section className="ps-community-profile-role-section" aria-label="Roles de comunidad">
                      <div className="ps-community-editor-preview-about-heading"><span>Roles</span></div>
                      <div className="ps-community-profile-role-list">
                        {profile.roles.map((role) => (
                          <span key={role.roleKey} className="ps-community-profile-role-item" style={{
                            "--role-color": /^#[0-9a-f]{6}$/i.test(role.badgeColor) ? role.badgeColor : accentColor,
                          } as CSSProperties}>
                            <Image
                              src={COMMUNITY_PROFILE_ROLE_ICON_PATHS[role.roleKey] ?? COMMUNITY_PROFILE_ROLE_ICON_PATHS.miembro}
                              alt=""
                              aria-hidden="true"
                              width={18}
                              height={18}
                              className="ps-community-profile-role-icon"
                            />
                            <span>{role.label}</span>
                          </span>
                        ))}
                      </div>
                    </section>
                  )}
                  <section className="ps-community-editor-preview-meta">
                    <span>MIEMBRO DESDE</span>
                    <strong>{joinedLabel}</strong>
                  </section>
                </div>

              </article>
            </div>
            <div
              ref={previewScrollbarRef}
              className="ps-community-preview-scrollbar"
              role="scrollbar"
              aria-label="Desplazar vista previa del perfil"
              aria-controls="ps-community-editor-preview-scroll-content"
              aria-orientation="vertical"
              aria-valuemin={0}
              aria-valuemax={0}
              aria-valuenow={0}
              tabIndex={0}
            >
              <span ref={previewScrollbarThumbRef} className="ps-community-preview-scrollbar-thumb"/>
            </div>
        {(hasUnsavedChanges || hasPickerChanges) && (
          <div className={"ps-community-editor-savebar" + (closeConfirmationOpen ? " is-close-warning" : "")} role="status" aria-live="polite">
            <span>¡No te olvides de guardar los cambios!</span>
            <div>
              <button type="button" className="is-secondary" onClick={() => {
                discardChanges();
                setCloseConfirmationOpen(false);
              }} disabled={busy || Boolean(uploading) || Boolean(deleting)}>
                Restablecer
              </button>
              <button type="button" className="is-primary" onClick={() => void saveProfile()} disabled={!canSave || !hasUnsavedChanges} aria-label="Guardar cambios">
                {busy ? <LoaderCircle size={15} className="ps-community-editor-save-spinner" aria-hidden="true"/> : <Save size={15}/>}
                {busy ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        )}
          </section>
        </div>
      </main>

      {appearancePicker && createPortal((
        <div className="ps-community-picker-overlay">
          <section ref={appearanceModalRef} id={appearancePicker === "nameStyle" ? "ps-community-name-style-picker" : undefined} className={"ps-community-picker-modal" + (appearancePicker === "nameStyle" ? " is-name-style-modal" + (surfaceMode === "light" ? " is-theme-light" : "") : "")} role="dialog" aria-modal="true" aria-labelledby="ps-community-picker-title">
            <header className="ps-community-picker-header">
              <div>
                {appearancePicker !== "nameStyle" && <span>PEAKSCORE / COSMÉTICOS DE COMUNIDAD</span>}
                <h2 id="ps-community-picker-title">
                  {appearancePicker === "avatarFrame" ? "Cambiar marco de avatar"
                    : appearancePicker === "avatarDecoration" ? "Cambiar decoración de avatar"
                    : appearancePicker === "profileFrame" ? "Cambiar marco de perfil"
                    : appearancePicker === "profileEffect" ? "Cambiar efecto de perfil"
                    : appearancePicker === "nameStyle" ? "Apariencia del nombre"
                    : "Cambiar firma visual"}
                </h2>
                <p className={appearancePicker === "nameStyle" ? "is-empty" : ""}>
                  {appearancePicker === "avatarFrame" ? "Elige el contorno que rodea tu imagen de perfil."
                    : appearancePicker === "avatarDecoration" ? "Elige el detalle animado que acompaña tu avatar."
                    : appearancePicker === "profileFrame" ? "Elige el contorno que rodea la tarjeta completa."
                    : appearancePicker === "profileEffect" ? "Elige el ambiente animado que se reproduce en el perfil."
                    : appearancePicker === "nameStyle" ? ""
                    : "Elige la firma visual que acompaña tu nombre en la comunidad."}
                </p>
              </div>
              <button type="button" onClick={() => setAppearancePicker(null)} aria-label="Cerrar selector"><X size={19}/></button>
            </header>

            <div className="ps-community-picker-layout">
              <div
                className="ps-community-picker-collection"
                tabIndex={0}
                aria-label="Opciones de estilo y color"
                onPointerMove={handlePickerScrollbarPointerMove}
                onPointerLeave={(event) => { event.currentTarget.dataset.scrollbarVisible = "false"; }}
              >
                {appearancePicker !== "nameStyle" && <div className="ps-community-picker-collection-heading">
                  <strong>
                    {appearancePicker === "avatarFrame" ? "Marcos de avatar"
                      : appearancePicker === "avatarDecoration" ? "Decoraciones de avatar"
                      : appearancePicker === "profileFrame" ? "Marcos de perfil"
                      : appearancePicker === "profileEffect" ? "Efectos animados"
                      : "Firmas visuales"}
                  </strong>
                  <span>Opciones disponibles</span>
                </div>}

                {appearancePicker === "avatarFrame" && (
                  <div className="ps-community-picker-items is-frames">
                    {FRAMES.map((item) => (
                      <button key={item.id} type="button"
                        className={"ps-community-picker-item" + (draftAvatarFrame === item.id ? " is-selected" : "")}
                        onClick={() => setDraftAvatarFrame(item.id)} aria-pressed={draftAvatarFrame === item.id}>
                        <span className={"ps-community-picker-avatar-large ps-community-picker-avatar-small frame-" + item.id}>
                          {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="56px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="56px"/>}
                        </span>
                        <strong>{item.label}</strong><small>{item.description}</small>
                        {draftAvatarFrame === item.id && <i><Check size={12}/></i>}
                        <em>{avatarFrame === item.id ? "EQUIPADO" : draftAvatarFrame === item.id ? "SELECCIONADO" : ""}</em>
                      </button>
                    ))}
                  </div>
                )}

                {appearancePicker === "avatarDecoration" && (
                  <div className="ps-community-picker-items is-frames">
                    {AVATAR_DECORATIONS.map((item) => (
                      <button key={item.id} type="button"
                        className={"ps-community-picker-item" + (draftDecorationId === item.id ? " is-selected" : "")}
                        onClick={() => setDraftDecorationId(item.id)} aria-pressed={draftDecorationId === item.id}>
                        <span className={"ps-community-picker-avatar-decoration is-decoration-" + item.id}>
                          {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="58px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                        </span>
                        <strong>{item.label}</strong><small>{item.description}</small>
                        {draftDecorationId === item.id && <i><Check size={12}/></i>}
                        <em>{avatarDecorationId === item.id ? "EQUIPADO" : draftDecorationId === item.id ? "SELECCIONADO" : ""}</em>
                      </button>
                    ))}
                  </div>
                )}

                {appearancePicker === "profileFrame" && (
                  <div className="ps-community-picker-items is-frames">
                    {PROFILE_FRAMES.map((item) => (
                      <button key={item.id} type="button"
                        className={"ps-community-picker-item" + (draftProfileFrameId === item.id ? " is-selected" : "")}
                        onClick={() => setDraftProfileFrameId(item.id)}
                        onMouseEnter={(event) => updateProfileHoverPreview(event.currentTarget, "frame", item.id, true)}
                        onMouseLeave={(event) => updateProfileHoverPreview(event.currentTarget, "frame", item.id, false)}
                        onFocus={(event) => updateProfileHoverPreview(event.currentTarget, "frame", item.id, true)}
                        onBlur={(event) => updateProfileHoverPreview(event.currentTarget, "frame", item.id, false)}
                        aria-pressed={draftProfileFrameId === item.id}>
                        <span className={"ps-community-picker-mini-profile is-profile-frame-" + item.id} aria-hidden="true">
                          <span className="ps-community-picker-mini-banner" style={{ backgroundColor: cardColor }}/>
                          <span className="ps-community-picker-mini-avatar">
                            {profile.avatarUrl
                              ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="28px"/>
                              : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                          </span>
                          <span className="ps-community-picker-mini-name">{displayName || "Tu nombre"}</span>
                          <span className="ps-community-picker-mini-border"/>
                        </span>
                        <strong>{item.label}</strong><small>{item.description}</small>
                        {draftProfileFrameId === item.id && <i><Check size={12}/></i>}
                        <em>{profileFrameId === item.id ? "EQUIPADO" : draftProfileFrameId === item.id ? "SELECCIONADO" : ""}</em>
                      </button>
                    ))}
                  </div>
                )}

                {appearancePicker === "profileEffect" && (
                  <div className="ps-community-picker-items is-frames">
                    {PROFILE_EFFECTS.map((item) => (
                      <button key={item.id} type="button"
                        className={"ps-community-picker-item" + (draftProfileEffectId === item.id ? " is-selected" : "")}
                        onClick={() => setDraftProfileEffectId(item.id)}
                        onMouseEnter={(event) => updateProfileHoverPreview(event.currentTarget, "effect", item.id, true)}
                        onMouseLeave={(event) => updateProfileHoverPreview(event.currentTarget, "effect", item.id, false)}
                        onFocus={(event) => updateProfileHoverPreview(event.currentTarget, "effect", item.id, true)}
                        onBlur={(event) => updateProfileHoverPreview(event.currentTarget, "effect", item.id, false)}
                        aria-pressed={draftProfileEffectId === item.id}>
                        <span className={"ps-community-picker-mini-profile is-effect is-profile-effect-" + item.id} aria-hidden="true">
                          <span className="ps-community-picker-mini-banner" style={{ backgroundColor: cardColor }}/>
                          <span className="ps-community-picker-mini-avatar">
                            {profile.avatarUrl
                              ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="28px"/>
                              : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                          </span>
                          <span className="ps-community-picker-mini-name">{displayName || "Tu nombre"}</span>
                          <span className="ps-community-picker-mini-art">
                            <Image src="/profile-cosmetics/effects/starfall.svg" alt="" fill unoptimized sizes="95px"/>
                            <Image src="/profile-cosmetics/effects/pixel-burst.svg" alt="" fill unoptimized sizes="95px"/>
                          </span>
                        </span>
                        <strong>{item.label}</strong><small>{item.description}</small>
                        {draftProfileEffectId === item.id && <i><Check size={12}/></i>}
                        <em>{profileEffectId === item.id ? "EQUIPADO" : draftProfileEffectId === item.id ? "SELECCIONADO" : ""}</em>
                      </button>
                    ))}
                  </div>
                )}

                {appearancePicker === "nameStyle" && (
                  <div className="ps-community-name-style-controls">
                    <section className="ps-community-name-style-group">
                      <div className="ps-community-name-style-heading">Tipografías <span>{DISPLAY_NAME_STYLES.length} ESTILOS</span></div>
                      <div className="ps-community-name-font-categories" role="group" aria-label="Familias tipográficas">
                        {DISPLAY_NAME_FONT_CATEGORIES.map((category) => (
                          <button key={category.id} type="button"
                            className={"ps-community-name-font-category" + (draftDisplayNameFontCategory === category.id ? " is-selected" : "")}
                            onClick={() => setDraftDisplayNameFontCategory(category.id)}
                            aria-pressed={draftDisplayNameFontCategory === category.id}>
                            <span>{category.label}</span>
                            <small>{category.fonts.length}</small>
                          </button>
                        ))}
                      </div>
                      <div className="ps-community-name-font-grid">
                        {DISPLAY_NAME_STYLES.filter((item) => DISPLAY_NAME_FONT_CATEGORIES.find((category) => category.id === draftDisplayNameFontCategory)?.fonts.includes(item.id)).map((item) => (
                          <button key={item.id} type="button"
                            className={"ps-community-name-font-option is-name-style-" + item.id + (draftDisplayNameStyle === item.id ? " is-selected" : "")}
                            title={item.label + " · " + item.description}
                            aria-label={item.label + ". " + item.description}
                            onClick={() => setDraftDisplayNameStyle(item.id)} aria-pressed={draftDisplayNameStyle === item.id}>
                            <span className="ps-community-name-font-specimen" aria-label="Aa">{item.sample}</span>
                            <small className="ps-community-name-font-label">{item.label}</small>
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="ps-community-name-style-group ps-community-name-color-style-group">
                      <div className="ps-community-name-style-heading">
                        Color de letra
                        <span>{draftDisplayNameColorMode === "single" ? "TONO" : draftDisplayNameColorMode === "gradient" ? "DEGRADADO" : draftDisplayNameColorMode === "spectrum" ? "ESPECTRO" : "AUTOMÁTICO"}</span>
                      </div>
                      {draftDisplayNameColorMode === "single" && (
                        <>
                          <div className="ps-community-name-preset-grid ps-community-name-color-grid" role="group" aria-label="Paleta de colores de letra">
                            {DISPLAY_NAME_COLORS.filter((item) => !["default", "custom-gradient"].includes(item.id)).map((item) => (
                              <button key={item.id} type="button"
                                className={"ps-community-name-preset-swatch" + (draftDisplayNameColor === item.id ? " is-selected" : "")}
                                style={{ background: item.value }}
                                aria-label={item.label} aria-pressed={draftDisplayNameColor === item.id} title={item.label}
                                onClick={() => setDraftDisplayNameColor(item.id)}
                              />
                            ))}
                          </div>
                        </>
                      )}
                      {draftDisplayNameColorMode === "gradient" && (
                        <>
                          <div className="ps-community-name-preset-grid" role="group" aria-label="Degradados de letra">
                            {DISPLAY_NAME_GRADIENT_PRESETS.map((preset) => {
                              const selected = draftDisplayNameGradientStart.toUpperCase() === preset.start && draftDisplayNameGradientEnd.toUpperCase() === preset.end;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  className={"ps-community-name-preset-swatch" + (selected ? " is-selected" : "")}
                                  style={{ background: "linear-gradient(110deg," + preset.start + "," + preset.end + ")" }}
                                  aria-label={preset.label}
                                  aria-pressed={selected}
                                  title={preset.label}
                                  onClick={() => {
                                    setDraftDisplayNameColor("custom-gradient");
                                    setDraftDisplayNameGradientStart(preset.start);
                                    setDraftDisplayNameGradientEnd(preset.end);
                                  }}
                                />
                              );
                            })}
                          </div>

                        </>
                      )}
                      {draftDisplayNameColorMode === "spectrum" && (
                        <div className="ps-community-name-spectrum-presets ps-community-name-prism-editor" role="group" aria-label="Paletas de letra">
                          {DISPLAY_NAME_SPECTRUM_PRESETS.map((preset) => {
                            const selected = JSON.stringify(draftDisplayNamePrismColors) === JSON.stringify(preset.colors);
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                className={"ps-community-name-spectrum-swatch" + (selected ? " is-selected" : "")}
                                style={{ background: "linear-gradient(90deg," + preset.colors.join(",") + ")" }}
                                aria-label={preset.label}
                                aria-pressed={selected}
                                title={preset.label}
                                onClick={() => setDraftDisplayNamePrismColors(preset.colors.slice())}
                              />
                            );
                          })}
                        </div>
                      )}
                      {draftDisplayNameColorMode === "automatic" && (
                        <p className="ps-community-name-color-auto-note">Este acabado administra su propia paleta para mantener el reflejo y los colores sincronizados.</p>
                      )}
                    </section>


                  </div>
                )}

                {appearancePicker === "plate" && (
                  <div className="ps-community-picker-items is-plates">
                    {PLATES.map((item) => (
                      <button key={item.id} type="button"
                        className={"ps-community-picker-item is-plate-item" + (draftPlate === item.id ? " is-selected" : "")}
                        onClick={() => setDraftPlate(item.id)} aria-pressed={draftPlate === item.id}>
                        <span className={"ps-community-picker-member-option is-plate-" + item.id}>
                          <span className="ps-community-picker-member-avatar">
                            {profile.avatarUrl
                              ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="34px"/>
                              : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                          </span>
                          <span className="ps-community-picker-member-copy">
                            <strong className={"ps-community-picker-member-name is-plate-" + item.id + " is-name-style-" + displayNameStyle + " effect-" + displayNameEffect + " color-" + displayNameColorForEffect(displayNameEffect, displayNameColor)}>{displayName || "Tu nombre"}</strong>
                            <small>{profile.roles[0]?.label ?? "Miembro"}</small>
                          </span>
                        </span>
                        <strong>{item.label}</strong><small>{item.description}</small>
                        {draftPlate === item.id && <i><Check size={12}/></i>}
                        <em>{plateStyle === item.id ? "EQUIPADO" : draftPlate === item.id ? "SELECCIONADO" : ""}</em>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <aside
                className="ps-community-picker-preview"
                tabIndex={0}
                aria-label="Vistas previas del nombre"
                onPointerMove={handlePickerScrollbarPointerMove}
                onPointerLeave={(event) => { event.currentTarget.dataset.scrollbarVisible = "false"; }}
              >
                {appearancePicker !== "nameStyle" && <span className="ps-community-picker-preview-eyebrow">VISTA PREVIA</span>}
                {appearancePicker === "avatarFrame" && (
                  <div className="ps-community-picker-frame-stage">
                    <div className={"ps-community-picker-avatar-large frame-" + draftAvatarFrame}>
                      {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="128px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                    </div>
                    <strong>{displayName || "Tu nombre"}</strong><small>{profileAccountName}</small>
                  </div>
                )}
                {appearancePicker === "avatarDecoration" && (
                  <div className="ps-community-picker-frame-stage">
                    <div className={"ps-community-picker-avatar-large is-decoration-" + draftDecorationId}>
                      {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="128px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                    </div>
                    <strong>{displayName || "Tu nombre"}</strong><small>{profileAccountName}</small>
                  </div>
                )}
                {appearancePicker === "profileFrame" && (
                  <article className={"ps-community-picker-card-preview is-profile-frame-" + draftProfileFrameId}>
                    <div className="ps-community-picker-card-preview-banner" style={{ backgroundColor: cardColor }}/>
                    <div className="ps-community-picker-card-preview-body">
                      <span className="ps-community-picker-card-preview-avatar">
                        {profile.avatarUrl
                          ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="64px"/>
                          : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                      </span>
                      <strong>{displayName || "Tu nombre"}</strong>
                      <small>{profileAccountName}</small>
                      <span>PERFIL DE COMUNIDAD</span>
                    </div>
                  </article>
                )}
                {appearancePicker === "profileEffect" && (
                  <article className={"ps-community-picker-card-preview is-profile-effect-" + draftProfileEffectId}>
                    <div className="ps-community-picker-card-preview-banner" style={{ backgroundColor: cardColor }}/>
                    <div className="ps-community-picker-card-preview-body">
                      <span className="ps-community-picker-card-preview-avatar">
                        {profile.avatarUrl
                          ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="64px"/>
                          : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                      </span>
                      <strong>{displayName || "Tu nombre"}</strong>
                      <small>{profileAccountName}</small>
                      <span>VISTA PREVIA DEL EFECTO</span>
                    </div>
                    <span className="ps-community-picker-card-preview-art" aria-hidden="true">
                      <Image src="/profile-cosmetics/effects/starfall.svg" alt="" fill unoptimized sizes="320px"/>
                      <Image src="/profile-cosmetics/effects/pixel-burst.svg" alt="" fill unoptimized sizes="320px"/>
                    </span>
                  </article>
                )}
                {appearancePicker === "nameStyle" && (
                  <div className={"ps-community-name-preview-stage" + (surfaceMode === "light" ? " is-theme-light" : "")} data-name-contrast={draftDisplayNameColor === "white" || draftDisplayNameColor === "black" ? draftDisplayNameColor : "theme"} style={{ "--status-theme-text": profileThemeInk, "--editor-theme-text": profileThemeInk, } as CSSProperties}>
                    <section className="ps-community-name-preview-profile-view">
                      <div className="ps-community-name-context-label">PERFIL</div>
                      <article className="ps-community-name-style-profile-preview"
                        aria-live="polite"
                        style={{
                          "--status-theme": cardColor,
                          "--status-theme-secondary": themeColorSecondary,
                          "--status-theme-text": profileThemeInk,
                                                    "--status-banner-image": profile.bannerUrl ? "url(" + profile.bannerUrl + ")" : "none",
                          "--name-gradient-start": draftDisplayNameGradientStart,
                          "--name-gradient-end": draftDisplayNameGradientEnd,
                          "--name-prism-gradient": "linear-gradient(90deg," + draftDisplayNamePrismColors.join(",") + ")",
                          "--name-solid-color": draftDisplayNameColor === "custom-gradient" ? draftDisplayNameGradientStart : draftDisplayNameColor === "default" ? profileThemeInk : DISPLAY_NAME_COLORS.find((item) => item.id === draftDisplayNameColor)?.value ?? profileThemeInk,
                        } as CSSProperties}>
                        {profile.bannerUrl && profile.bannerType === "video" && (
                          <video
                            key={"name-style-banner-" + profile.bannerUrl}
                            src={profile.bannerUrl}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="auto"
                            disablePictureInPicture
                            aria-hidden="true"
                            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "126px", objectFit: "cover", objectPosition: "center", zIndex: 0, pointerEvents: "none" }}
                            onLoadedMetadata={(event) => {
                              const video = event.currentTarget;
                              video.muted = true;
                              video.defaultMuted = true;
                              video.volume = 0;
                              void video.play().catch(() => undefined);
                            }}
                            onCanPlay={(event) => {
                              const video = event.currentTarget;
                              video.muted = true;
                              video.defaultMuted = true;
                              video.volume = 0;
                              if (video.paused) void video.play().catch(() => undefined);
                            }}
                          />
                        )}
                        <div className={"ps-community-status-preview-avatar ps-community-editor-preview-avatar frame-" + avatarFrame}>
                          {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="104px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                          <i className={"ps-community-editor-presence-dot " + (isOnline ? "is-online" : "is-offline")}/>
                        </div>
                        <div className="ps-community-name-style-profile-copy">
                          <DisplayNameMotionPreview tag="strong" value={displayName || "Tu nombre"}
                            animation={draftDisplayNameAnimation}
                            className={"ps-community-name-render ps-community-profile-name is-name-style-" + draftDisplayNameStyle + " effect-" + draftDisplayNameEffect + " color-" + displayNameColorForEffect(draftDisplayNameEffect, draftDisplayNameColor)}
                            style={{ "--name-gradient-start": draftDisplayNameGradientStart, "--name-gradient-end": draftDisplayNameGradientEnd, "--name-prism-gradient": "linear-gradient(90deg," + draftDisplayNamePrismColors.join(",") + ")", "--name-solid-color": draftDisplayNameColor === "default" ? profileThemeInk : draftDisplayNameColor === "custom-gradient" ? draftDisplayNameGradientStart : DISPLAY_NAME_COLORS.find((item) => item.id === draftDisplayNameColor)?.value ?? profileThemeInk } as CSSProperties}
                          />
                        </div>
                      </article>
                    </section>
                    <section className="ps-community-name-preview-members-view">
                      <div className="ps-community-name-context-label">MIEMBROS DE LA COMUNIDAD</div>
                      <div className="ps-community-name-community-shell">
                        <div className="ps-community-name-community-channel"><span className="ps-community-name-channel-hash">#</span> general</div>
                        <div className="ps-community-name-members-title">MIEMBROS — 1</div>
                        <div className="ps-community-name-member-row">
                          <span className={"ps-community-name-member-avatar frame-" + avatarFrame}>
                            {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="40px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                          </span>
                          <div className="ps-community-name-member-copy">
                            <DisplayNameMotionPreview tag="strong" value={displayName || "Tu nombre"}
                              animation={draftDisplayNameAnimation}
                              className={"ps-community-name-render community-member-nameplate is-name-style-" + draftDisplayNameStyle + " effect-" + draftDisplayNameEffect + " color-" + displayNameColorForEffect(draftDisplayNameEffect, draftDisplayNameColor)}
                              style={{ "--name-gradient-start": draftDisplayNameGradientStart, "--name-gradient-end": draftDisplayNameGradientEnd, "--name-prism-gradient": "linear-gradient(90deg," + draftDisplayNamePrismColors.join(",") + ")", "--name-solid-color": draftDisplayNameColor === "custom-gradient" ? draftDisplayNameGradientStart : DISPLAY_NAME_COLORS.find((item) => item.id === draftDisplayNameColor)?.value ?? profileThemeInk } as CSSProperties}
                            />
                          </div>
                        </div>
                      </div>
                    </section>
                    <section className="ps-community-name-preview-chat-view">
                      <div className="ps-community-name-context-label">CHAT</div>
                      <div className="ps-community-name-chat-message">
                        <span className="ps-community-name-chat-avatar">
                          {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="42px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                        </span>
                        <div className="ps-community-name-chat-content">
                          <div className="ps-community-name-chat-meta">
                            <DisplayNameMotionPreview tag="strong" value={displayName || "Tu nombre"}
                              animation={draftDisplayNameAnimation}
                              className={"ps-community-name-render community-chat-author is-name-style-" + draftDisplayNameStyle + " effect-" + draftDisplayNameEffect + " color-" + displayNameColorForEffect(draftDisplayNameEffect, draftDisplayNameColor)}
                              style={{
                                "--name-gradient-start": draftDisplayNameGradientStart,
                                "--name-gradient-end": draftDisplayNameGradientEnd,
                                "--name-prism-gradient": "linear-gradient(90deg," + draftDisplayNamePrismColors.join(",") + ")",
                                "--name-solid-color": draftDisplayNameColor === "default" ? profileThemeInk : draftDisplayNameColor === "custom-gradient" ? draftDisplayNameGradientStart : DISPLAY_NAME_COLORS.find((item) => item.id === draftDisplayNameColor)?.value ?? profileThemeInk,
                              } as CSSProperties}
                            />
                          </div>
                          <p>Así se verá tu nombre al participar en la conversación.</p>
                        </div>
                      </div>
                    </section>
                    
                  </div>
                )}
                {appearancePicker !== "nameStyle" && <div className="ps-community-picker-selection">
                  <span>SELECCIÓN ACTUAL</span>
                  <strong>
                    {appearancePicker === "avatarFrame" ? FRAMES.find((item) => item.id === draftAvatarFrame)?.label
                      : appearancePicker === "avatarDecoration" ? AVATAR_DECORATIONS.find((item) => item.id === draftDecorationId)?.label
                      : appearancePicker === "profileFrame" ? PROFILE_FRAMES.find((item) => item.id === draftProfileFrameId)?.label
                      : appearancePicker === "profileEffect" ? PROFILE_EFFECTS.find((item) => item.id === draftProfileEffectId)?.label
                      : PLATES.find((item) => item.id === draftPlate)?.label}
                  </strong>
                  <p>
                    {appearancePicker === "avatarFrame" ? FRAMES.find((item) => item.id === draftAvatarFrame)?.description
                      : appearancePicker === "avatarDecoration" ? AVATAR_DECORATIONS.find((item) => item.id === draftDecorationId)?.description
                      : appearancePicker === "profileFrame" ? PROFILE_FRAMES.find((item) => item.id === draftProfileFrameId)?.description
                      : appearancePicker === "profileEffect" ? PROFILE_EFFECTS.find((item) => item.id === draftProfileEffectId)?.description
                      : PLATES.find((item) => item.id === draftPlate)?.description}
                  </p>
                </div>}
              </aside>
            </div>

            <footer className={"ps-community-picker-footer" + (appearancePicker === "nameStyle" ? " is-name-style-footer" : "")}>
              <button type="button" className="is-quiet" onClick={() => setAppearancePicker(null)}>Cancelar</button>
              <button type="button" className="is-primary" onClick={applyAppearancePicker} disabled={!hasPickerChanges}>
                {hasPickerChanges ? "Aplicar" : "Ya equipado"}
              </button>
            </footer>
          </section>
        </div>
      ), document.body)}

      {bannerPickerOpen && createPortal((
        <div className="ps-community-avatar-picker-overlay ps-community-banner-picker-overlay" onPointerDown={(event) => {
          if (event.target === event.currentTarget) setBannerPickerOpen(false);
        }}>
          <section className="ps-community-avatar-picker-modal" role="dialog" aria-modal="true" aria-labelledby="ps-community-banner-picker-title">
            <header>
              <div><h2 id="ps-community-banner-picker-title">Decorar banner de perfil</h2><p>Sube una imagen o consulta tu colección de banners.</p></div>
              <button type="button" onClick={() => setBannerPickerOpen(false)} aria-label="Cerrar selector"><X size={19}/></button>
            </header>
            <div className="ps-community-avatar-picker-options">
              <button type="button" className="is-image-choice" onClick={() => bannerImageInput.current?.click()} disabled={Boolean(uploading)}>
                <span className="ps-community-avatar-choice-art">{profile.bannerType === "video" ? <Film size={28}/> : profile.bannerUrl ? <span className="ps-community-banner-choice-thumbnail" style={{ backgroundImage: "url(" + profile.bannerUrl + ")" }}/> : <ImagePlus size={28}/>}</span>
                <span className="ps-community-avatar-choice-copy"><strong>Subir imagen</strong><small>PNG, JPG o WebP</small></span>
              </button>
              {profile.bannerUrl && (
                <button type="button" className="is-image-choice" onClick={openPosterCollection} disabled={Boolean(uploading) || Boolean(deleting) || busy}>
                  <span className="ps-community-avatar-choice-art"><Trash2 size={25}/></span>
                  <span className="ps-community-avatar-choice-copy"><strong>Quitar banner</strong><small>Abre la colección para confirmar o cancelar</small></span>
                </button>
              )}
              <button type="button" className="is-collection-choice" onClick={openPosterCollection} disabled={Boolean(uploading)}>
                <span className="ps-community-avatar-choice-art is-collection-art"><Film size={28}/></span>
                <span className="ps-community-avatar-choice-copy"><strong>Ver colección de banners</strong><small>Explora tus banners guardados</small></span>
              </button>
            </div>
            {uploading === "banner" && <div className="ps-community-avatar-picker-progress"><LoaderCircle size={15}/> Actualizando banner…</div>}
            <footer><button type="button" onClick={() => setBannerPickerOpen(false)}>Cancelar</button></footer>
          </section>
        </div>
      ), document.body)}
      {posterCollectionOpen && createPortal((
        <div className="ps-community-avatar-picker-overlay ps-community-poster-collection-overlay" onPointerDown={(event) => {
          if (event.target === event.currentTarget && !applyingPosterId) {
            if (bannerDeleteStatus === "idle") setBannerDeleteCountdown(null);
            if (posterDeleteStatus === "idle") { setPosterDeleteCountdownId(null); setPosterDeleteCountdown(null); }
            setPosterCollectionOpen(false);
            setPosterCollectionTarget(null);
          }
        }}>
          <section className="ps-community-avatar-picker-modal ps-community-poster-collection-modal" role="dialog" aria-modal="true" aria-labelledby="ps-community-poster-collection-title">
            <header className="ps-community-poster-collection-header">
              <div><h2 id="ps-community-poster-collection-title">Elegir banner</h2></div>
              <div className="ps-community-poster-header-actions">
                {posterCollectionCanManage && (
                  <button
                    type="button"
                    className="ps-community-poster-add-trigger"
                    onClick={() => setPosterUploadOpen((current) => !current)}
                    aria-expanded={posterUploadOpen}
                  >
                    <Plus size={16}/>{posterUploadOpen ? "Cerrar carga" : "Subir banner"}
                  </button>
                )}
                <button type="button" disabled={Boolean(applyingPosterId)} onClick={() => {
                  if (applyingPosterId) return;
                  if (bannerDeleteStatus === "idle") setBannerDeleteCountdown(null);
                  if (posterDeleteStatus === "idle") { setPosterDeleteCountdownId(null); setPosterDeleteCountdown(null); }
                  setPosterCollectionOpen(false);
                  setPosterCollectionTarget(null);
                }} aria-label="Cerrar colección"><X size={20}/></button>
              </div>
            </header>
            {posterCollectionCanManage && posterUploadOpen && (
              <div className="ps-community-poster-admin-panel">
                <div className="ps-community-poster-admin-fields">
                  <input
                    type="text"
                    value={posterTitleDraft}
                    maxLength={36}
                    onChange={(event) => setPosterTitleDraft(event.target.value)}
                    placeholder="Nombre del banner"
                    aria-label="Nombre del banner"
                    disabled={posterCollectionBusy}
                  />
                  <input
                    ref={posterCollectionFileInput}
                    type="file"
                    accept="video/mp4,video/webm,.mp4,.webm"
                    hidden
                    onChange={(event) => {
                      const selectedFile = event.target.files?.[0] ?? null;
                      setPosterFileName(selectedFile?.name ?? "");
                      setPosterThumbnailFile(null);
                      const requestId = ++posterThumbnailRequestRef.current;
                      if (!selectedFile) {
                        setPosterThumbnailLoading(false);
                        return;
                      }
                      setPosterThumbnailLoading(true);
                      void createPosterThumbnail(selectedFile).then((thumbnail) => {
                        if (requestId !== posterThumbnailRequestRef.current) return;
                        setPosterThumbnailFile(thumbnail);
                      }).finally(() => {
                        if (requestId === posterThumbnailRequestRef.current) setPosterThumbnailLoading(false);
                      });
                    }}
                  />
                  <button type="button" className="ps-community-poster-file-button" onClick={() => posterCollectionFileInput.current?.click()} disabled={posterCollectionBusy}>
                    <Film size={16}/>{posterTitleDraft.trim() || posterFileName || "Elegir video"}
                  </button>
                  <button type="button" className="ps-community-poster-publish-button" onClick={() => void publishPosterCollectionItem()} disabled={posterCollectionBusy || posterThumbnailLoading || !posterFileName || posterTitleDraft.trim().length < 2}>
                    {posterCollectionBusy ? <LoaderCircle size={15} className="animate-spin"/> : <Plus size={16}/>}
                    Publicar
                  </button>
                </div>
                <small className="ps-community-poster-admin-hint">{posterThumbnailLoading ? "Preparando miniatura ligera…" : posterThumbnailFile ? "Miniatura optimizada · carga rápida" : "MP4 o WebM · máximo 20 MB"}</small>
              </div>
            )}
            {posterCollectionError && <p className="ps-community-poster-error" role="alert">{posterCollectionError}</p>}
            <div className="ps-community-poster-collection-content">
              {posterCollectionItems.length > 0 && (
                <div className={"ps-community-poster-grid ps-community-poster-collection-grid" + (posterCollectionLoading ? " is-preparing" : "")}>
                  {posterCollectionItems.map((poster, index) => (
                    <article
                      key={poster.id}
                      className={
                        "ps-community-poster-card"
                        + (posterDeleteStatusId === poster.id && posterDeleteStatus === "deleted" ? " is-delete-success" : "")
                      }
                    >
                      <button
                        type="button"
                        className="ps-community-poster-tile"
                        onClick={() => void applyPosterCollectionItem(poster)}
                        disabled={Boolean(applyingPosterId) || activePosterId === poster.id || posterCollectionBusy || Boolean(posterDeleteCountdownId) || posterDeleteStatus !== "idle" || posterCollectionTarget !== "banner"}
                        aria-label={activePosterId === poster.id ? "Banner en uso: " + poster.title : "Aplicar banner " + poster.title}
                      >
                        <PosterCollectionVideoPreview
                          src={poster.url}
                          poster={poster.thumbnailUrl ?? undefined}
                          eager={index < 4}
                          onReady={index < 4 ? () => handlePosterPreviewReady(poster.id) : undefined}
                        />
                        {applyingPosterId === poster.id
                          ? <span className="ps-community-poster-applying"><LoaderCircle size={17} className="animate-spin"/> Aplicando…</span>
                          : activePosterId === poster.id
                            ? <span className="ps-community-nameplate-equipped" role="img" aria-label="Banner en uso" title="Banner en uso" style={{ position: "absolute", zIndex: 3, top: 9, left: 9, display: "grid", placeItems: "center", width: 28, minWidth: 28, height: 28, minHeight: 28, padding: 0, border: "2px solid #102319", borderRadius: "50%", background: "#25a56b", color: "#fff", boxShadow: "0 0 0 1px rgba(126,238,169,.78), 0 3px 10px rgba(0,0,0,.42)" }}><Check size={15} strokeWidth={3}/></span>
                            : null}
                      </button>
                      {posterCollectionCanManage && (
                        <button
                          type="button"
                          className={
                            "ps-community-poster-remove"
                            + (posterDeleteCountdownId === poster.id ? " is-counting" : "")
                            + (posterDeleteStatusId === poster.id && posterDeleteStatus === "deleting" ? " is-deleting" : "")
                            + (posterDeleteStatusId === poster.id && posterDeleteStatus === "deleted" ? " is-deleted" : "")
                          }
                          onClick={() => togglePosterCollectionRemoval(poster.id)}
                          disabled={
                            posterCollectionBusy
                            || Boolean(applyingPosterId)
                            || (Boolean(posterDeleteCountdownId) && posterDeleteCountdownId !== poster.id)
                            || (posterDeleteStatusId === poster.id && posterDeleteStatus !== "idle")
                            || bannerDeleteCountdown !== null
                            || bannerDeleteStatus !== "idle"
                          }
                          aria-live="polite"
                          aria-label={
                            posterDeleteCountdownId === poster.id && posterDeleteCountdown !== null
                              ? "Cancelar eliminación de " + poster.title + ", quedan " + posterDeleteCountdown + " segundos"
                              : posterDeleteStatusId === poster.id && posterDeleteStatus === "deleted"
                                ? "Banner eliminado"
                                : "Eliminar " + poster.title + " de la colección"
                          }
                        >
                          {posterDeleteStatusId === poster.id && posterDeleteStatus === "deleting" ? (
                            <span className="ps-community-poster-delete-dot" aria-hidden="true"/>
                          ) : posterDeleteStatusId === poster.id && posterDeleteStatus === "deleted" ? (
                            <span className="ps-community-poster-delete-icon is-success"><Check size={16} strokeWidth={2.5}/></span>
                          ) : posterDeleteCountdownId === poster.id ? (
                            <span className="ps-community-poster-delete-icon is-undo"><Undo2 size={16} strokeWidth={2.3}/></span>
                          ) : null}
                          <span className="ps-community-poster-remove-label">
                            {posterDeleteCountdownId === poster.id
                              ? "Cancel deletion"
                              : posterDeleteStatusId === poster.id && posterDeleteStatus === "deleting"
                                ? "Deleting"
                                : posterDeleteStatusId === poster.id && posterDeleteStatus === "deleted"
                                  ? "Deleted"
                                  : "Delete"}
                          </span>
                          {posterDeleteCountdownId === poster.id && posterDeleteCountdown !== null && (
                            <span key={posterDeleteCountdown} className="ps-community-poster-delete-count">{posterDeleteCountdown}</span>
                          )}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
              {posterCollectionLoading && (
                <div className="ps-community-poster-collection-empty ps-community-poster-collection-loading" role="status" aria-live="polite">
                  <PencilLoader className="ps-community-pencil-loader" style={{ width: "8rem", height: "8rem", color: "#E8EBF2" }} aria-hidden="true"/>
                  <strong>Preparando banners</strong>
                  <span>Estamos cargando tu colección</span>
                </div>
              )}
              {!posterCollectionLoading && posterCollectionLoadUnavailable && posterCollectionItems.length === 0 && (
                <div className="ps-community-poster-collection-empty ps-community-collection-connection-error" role="alert" aria-live="assertive">
                  <Film size={34} aria-hidden="true"/>
                  <strong>Error de conexión</strong>
                  <span>No se pudo cargar la colección de banners.</span>
                  <button
                    type="button"
                    className="ps-community-poster-back"
                    onClick={() => {
                      setPosterCollectionError("");
                      setPosterCollectionLoadUnavailable(false);
                      setPosterCollectionLoading(true);
                      setPosterCollectionRetryKey((current) => current + 1);
                    }}
                  >
                    <Undo2 size={15}/> Reintentar
                  </button>
                </div>
              )}
              {!posterCollectionLoading && !posterCollectionLoadUnavailable && posterCollectionItems.length === 0 && (
                <div className="ps-community-poster-collection-empty" role="status">
                  <Film size={30}/>
                  <strong>La colección está vacía</strong>
                  <p>{posterCollectionCanManage ? "Pulsa «Subir banner» para publicar el primer diseño." : "Todavía no hay banners publicados. Vuelve cuando el administrador agregue contenido."}</p>
                </div>
              )}
            </div>
            <footer>
              {(profile.bannerUrl || bannerDeleteCountdown !== null || bannerDeleteStatus !== "idle") && (
                <button
                  type="button"
                  className={"ps-community-poster-clear-banner ps-community-delete3d" + (bannerDeleteCountdown !== null ? " is-counting" : "") + (bannerDeleteStatus === "deleting" ? " is-deleting" : "") + (bannerDeleteStatus === "deleted" ? " is-deleted" : "")}
                  onClick={toggleBannerDeleteCountdown}
                  disabled={
                    !profile.isOwnProfile
                    || (!profile.bannerUrl && bannerDeleteStatus !== "deleted")
                    || Boolean(uploading)
                    || Boolean(deleting)
                    || busy
                    || Boolean(applyingPosterId)
                    || posterCollectionBusy
                    || bannerDeleteStatus === "deleting"
                    || bannerDeleteStatus === "deleted"
                    || Boolean(posterDeleteCountdownId)
                    || posterDeleteStatus !== "idle"
                  }
                  aria-live="polite"
                  aria-label={
                    bannerDeleteCountdown !== null
                      ? "Cancelar eliminación del banner, quedan " + bannerDeleteCountdown + " segundos"
                      : bannerDeleteStatus === "deleted" ? "Banner eliminado" : "Borrar banner del perfil"
                  }
                >
                  <span className="ps-community-delete3d-top">
                    {bannerDeleteStatus === "deleting" ? (
                      <span className="ps-community-poster-delete-dot" aria-hidden="true"/>
                    ) : bannerDeleteStatus === "deleted" ? (
                      <span className="ps-community-poster-delete-icon is-success"><Check size={16} strokeWidth={2.5}/></span>
                    ) : bannerDeleteCountdown !== null ? (
                      <span className="ps-community-poster-delete-icon is-undo"><Undo2 size={16} strokeWidth={2.3}/></span>
                    ) : (
                      <Trash2 size={15}/>
                    )}
                    <span className="ps-community-poster-remove-label">
                      {bannerDeleteStatus === "deleting"
                        ? "Deleting"
                        : bannerDeleteStatus === "deleted"
                          ? "Deleted"
                          : bannerDeleteCountdown !== null
                            ? "Cancel deletion"
                            : "Delete"}
                    </span>
                    {bannerDeleteCountdown !== null && (
                      <span key={bannerDeleteCountdown} className="ps-community-poster-delete-count">{bannerDeleteCountdown}</span>
                    )}
                  </span>
                  <span className="ps-community-delete3d-bottom" aria-hidden="true"/>
                  <span className="ps-community-delete3d-base" aria-hidden="true"/>
                </button>
              )}
              <button
                type="button"
                className="ps-community-poster-back"
                disabled={Boolean(applyingPosterId)}
                onClick={() => {
                  if (applyingPosterId) return;
                  if (bannerDeleteStatus === "idle") setBannerDeleteCountdown(null);
                  if (posterDeleteStatus === "idle") { setPosterDeleteCountdownId(null); setPosterDeleteCountdown(null); }
                  setPosterCollectionOpen(false);
                  setPosterCollectionTarget(null);
                }}
              >
                Volver
              </button>
            </footer>
          </section>
        </div>
      ), document.body)}
      {deleteConfirmKind && createPortal((
        <div
          className="ps-community-delete-confirm-overlay"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setDeleteConfirmKind(null);
              setDeleteConfirmError("");
            }
          }}
        >
          <section
            className="ps-community-delete-confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ps-community-delete-confirm-title"
            aria-describedby="ps-community-delete-confirm-description"
          >
            <button
              type="button"
              className="ps-community-delete-confirm-close"
              onClick={() => { if (!deleting) { setDeleteConfirmKind(null); setDeleteConfirmError(""); } }}
              aria-label="Cerrar confirmación"
              disabled={Boolean(deleting)}
            >
              <X size={18}/>
            </button>
            <div className="ps-community-delete-confirm-icon"><Trash2 size={23}/></div>
            <div className="ps-community-delete-confirm-kicker">CONFIRMACIÓN DE ELIMINACIÓN</div>
            <h2 id="ps-community-delete-confirm-title">
              {deleteConfirmKind === "banner" ? "Eliminar banner" : "Eliminar avatar"}
            </h2>
            <p id="ps-community-delete-confirm-description">
              {deleteConfirmKind === "banner"
                ? "El banner dejará de mostrarse en tu perfil."
                : "Tu perfil volverá a mostrar el avatar predeterminado."}
            </p>
            {deleteConfirmKind === "banner" && (
              <div className="ps-community-delete-confirm-preview">
                {profile.bannerType === "video" ? (
                  <span className="ps-community-delete-confirm-video"><Film size={17}/> Banner animado actual</span>
                ) : profile.bannerUrl ? (
                  <Image src={profile.bannerUrl} alt="Banner actual del perfil" fill unoptimized sizes="360px"/>
                ) : (
                  <span>Banner actual</span>
                )}
              </div>
            )}
            <div className="ps-community-delete-confirm-note">
              {deleteConfirmKind === "banner"
                ? "Tus banners guardados en la colección no se eliminarán."
                : "Esta acción solo quitará la foto de tu perfil."}
            </div>
            {deleteConfirmError && <div className="ps-community-delete-confirm-error" role="alert">{deleteConfirmError}</div>}
            <footer>
              <button
                type="button"
                className="ps-community-delete-confirm-cancel"
                onClick={() => { setDeleteConfirmKind(null); setDeleteConfirmError(""); }}
                disabled={Boolean(deleting)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="ps-community-delete-confirm-submit"
                onClick={() => void confirmRemoveAsset()}
                disabled={Boolean(deleting)}
              >
                {deleting ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={15}/>}
                {deleting ? "Eliminando…" : deleteConfirmKind === "banner" ? "Eliminar banner" : "Eliminar avatar"}
              </button>
            </footer>
          </section>
        </div>
      ), document.body)}
      {avatarCropUrl && (
        <div className="ps-community-avatar-crop-overlay" onPointerDown={(event) => {
          if (event.target === event.currentTarget && !avatarCropApplying && uploading !== "avatar") closeAvatarCrop();
        }}>
          <section
            ref={avatarCropModalRef}
            className="ps-community-avatar-crop-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ps-community-avatar-crop-title"
            aria-busy={avatarCropApplying || uploading === "avatar"}
          >
            <header>
              <div><h2 id="ps-community-avatar-crop-title">Ajustar avatar</h2><p>Arrastra la imagen para encuadrarla.</p></div>
              <button type="button" onClick={() => closeAvatarCrop()} aria-label="Cerrar recorte" disabled={avatarCropApplying || uploading === "avatar"}><X size={18}/></button>
            </header>
            <div
              className="ps-community-avatar-crop-stage"
              onPointerDown={handleAvatarCropPointerDown}
              onPointerMove={handleAvatarCropPointerMove}
              onPointerUp={handleAvatarCropPointerUp}
              onPointerCancel={handleAvatarCropPointerUp}
            >
              <Image src={avatarCropUrl} alt="Vista previa del recorte" fill unoptimized sizes="320px" draggable={false} style={{
                transform: "scale(" + avatarCropZoom + ")",
                transformOrigin: avatarCropX + "% " + avatarCropY + "%",
              }}/>
              <span/>
            </div>
            <div className="ps-community-avatar-crop-controls">
              <label><span>Zoom</span><input type="range" min="1" max="3" step="0.05" value={avatarCropZoom} disabled={avatarCropApplying || uploading === "avatar"} onChange={(event) => setAvatarCropZoom(Number(event.target.value))}/></label>
            </div>
            <footer>
              <button type="button" onClick={() => closeAvatarCrop()} disabled={avatarCropApplying || uploading === "avatar"}>Cancelar</button>
              <button type="button" className="is-primary" onClick={() => void confirmAvatarCrop()} disabled={avatarCropApplying || uploading === "avatar"}>
                {avatarCropApplying || uploading === "avatar" ? "Aplicando…" : "Aplicar"}
              </button>
            </footer>
            {(avatarCropApplying || uploading === "avatar") && (
              <div className="ps-community-avatar-applying-overlay" role="status" aria-live="polite">
                <CommunityAvatarApplySpinner/>
                <strong>Aplicando avatar</strong>
                <span>Preparando y guardando tu foto…</span>
              </div>
            )}
          </section>
        </div>
      )}

      {statusEditorOpen && createPortal((
        <div className="ps-community-avatar-picker-overlay ps-community-poster-collection-overlay ps-community-status-overlay" onPointerDown={(event) => {
          if (event.target === event.currentTarget) setStatusEditorOpen(false);
        }}>
          <section ref={statusModalRef} className="ps-community-status-modal" role="dialog" aria-modal="true" aria-labelledby="ps-community-status-title">
            <header>
              <h2 id="ps-community-status-title">Establecer estado</h2>
              <button type="button" onClick={() => setStatusEditorOpen(false)} aria-label="Cerrar"><X size={20}/></button>
            </header>

            <div className="ps-community-status-profile-preview" aria-live="polite" style={{ "--status-theme": cardColor, "--status-theme-secondary": themeColorSecondary, "--status-theme-text": profileThemeInk, "--status-banner-image": profile.bannerUrl && profile.bannerType !== "video" ? "url(" + profile.bannerUrl + ")" : "none", "--name-gradient-start": displayNameGradientStart, "--name-gradient-end": displayNameGradientEnd, "--name-prism-gradient": "linear-gradient(90deg," + displayNamePrismColors.join(",") + ")" } as CSSProperties}>
              {profile.bannerUrl && profile.bannerType === "video" && (
                <video
                  key={profile.bannerUrl}
                  src={profile.bannerUrl}
                  autoPlay muted loop playsInline preload="auto"
                  disablePictureInPicture aria-hidden="true"
                  className="ps-community-status-preview-poster"
                />
              )}
              <div className={"ps-community-status-preview-avatar ps-community-editor-preview-avatar frame-" + avatarFrame}>
                {profile.avatarUrl ? <Image src={profile.avatarUrl} alt="" fill unoptimized sizes="64px"/> : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="128px"/>}
                <i className={"ps-community-editor-presence-dot " + (isOnline ? "is-online" : "is-offline")}/>
              </div>
              <div className="ps-community-status-preview-bubble-wrap">
                
                <div className="ps-community-status-bubble status-note-discord">
                  <span className="ps-community-status-bubble-text">
                    {statusDraft.trim() || <span className="ps-community-status-placeholder">¿Qué ganas de...</span>}
                  </span>
                </div>
              </div>
            </div>

            <div ref={statusEmojiFieldRef} className="ps-community-status-field">
              <label htmlFor="ps-community-status-input">Estado</label>
              <div className="ps-community-status-input-wrap">
                <button type="button" className="ps-community-status-emoji-trigger" aria-label="Añadir emoji" aria-controls="ps-community-status-emoji-picker" aria-expanded={statusEmojiOpen} onClick={() => setStatusEmojiOpen((value) => !value)}><Smile size={20}/></button>
                <input id="ps-community-status-input" ref={statusInputRef} autoFocus maxLength={60} value={statusDraft} onChange={(event) => setStatusDraft(limitStatusText(event.target.value, 60))} onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    applyStatusDraft();
                  }
                  if (event.key === "Escape") setStatusEmojiOpen(false);
                }} placeholder="¿Qué ganas de..." aria-label="Estado (máximo 60 caracteres)"/>
                {statusDraft && <button type="button" className="ps-community-status-clear-input" aria-label="Borrar texto" onClick={() => { setStatusDraft(""); statusInputRef.current?.focus(); }}><X size={15}/></button>}
              </div>
              {statusEmojiOpen && (
                <div id="ps-community-status-emoji-picker" className="ps-community-status-emoji-picker" role="group" aria-label="Selector de emojis" onPointerDown={(event) => event.stopPropagation()}>
                  <div className="ps-community-status-emoji-categories">
                    {STATUS_EMOJI_CATEGORIES.map((category) => (
                      <button type="button" key={category} className={statusEmojiCategory === category ? "is-active" : ""} onClick={() => setStatusEmojiCategory(category)}>{category}</button>
                    ))}
                  </div>
                  <div className="ps-community-status-emoji-picker-heading">{statusEmojiCategory === "Todos" ? "Todos los emojis" : statusEmojiCategory === "Frecuentes" ? "Usados frecuentemente" : statusEmojiCategory}</div>
                  <div
                    className="ps-community-status-emoji-scroll"
                    role="region"
                    aria-label="Lista de emojis"
                    tabIndex={0}
                    onWheel={(event) => event.stopPropagation()}
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    <div className="ps-community-status-emoji-grid">
                      {STATUS_EMOJI_ITEMS.filter((item) => statusEmojiCategory === "Todos" || item.category === statusEmojiCategory).map((item) => (
                        <button type="button" key={item.emoji} onClick={() => insertStatusEmoji(item.emoji)} aria-label={`Insertar ${item.name}`} title={item.name}>{item.emoji}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div ref={statusDurationRef} className="ps-community-status-expiry">
              <button type="button" className="ps-community-status-expiry-trigger" aria-expanded={statusDurationOpen} onClick={() => { setStatusDurationOpen((value) => !value); setStatusEmojiOpen(false); }}>
                <span>{statusExpiryLabel(statusDuration)}</span>
              </button>
              {statusDurationOpen && (
                <div className="ps-community-status-expiry-menu" role="listbox" aria-label="Borrar estado después de">
                  <div className="ps-community-status-expiry-heading">Borrar después de</div>
                  {(["1d","4h","1h","30m","1w","never"] as StatusDuration[]).map((duration) => (
                    <button type="button" role="option" aria-selected={statusDuration === duration} className={statusDuration === duration ? "is-selected" : ""} key={duration} onClick={() => { setStatusDuration(duration); setStatusDurationOpen(false); }}>
                      <span>{statusExpiryLabel(duration, true)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <footer>
              {(status || statusDraft) ? (
                <button type="button" className="is-clear" onClick={() => { setStatusDraft(""); setStatus(""); setStatusExpiresAt(null); setStatusEmojiOpen(false); setStatusDurationOpen(false); setStatusEditorOpen(false); }}>Borrar estado</button>
              ) : <span className="ps-community-status-footer-spacer"/>}
              <button type="button" className="is-save" onClick={applyStatusDraft} disabled={busy}>Guardar</button>
            </footer>
          </section>
        </div>
      ), document.body)}

<style jsx global>{`
/* Emoji picker: scroll only the emoji list, never the page behind the status modal.
   Keep the scrollbar transparent until the pointer enters the scroll area. */
.ps-community-status-emoji-scroll {
  flex:1 1 auto!important;
  min-width:0!important;
  min-height:0!important;
  max-height:min(22vh,190px)!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  overscroll-behavior:contain!important;
  -webkit-overflow-scrolling:touch!important;
  scrollbar-width:none!important;
  -ms-overflow-style:none!important;
  padding-right:3px!important;
}
.ps-community-status-emoji-scroll::-webkit-scrollbar {
  width:7px!important;
  height:7px!important;
}
.ps-community-status-emoji-scroll::-webkit-scrollbar-track {
  background:transparent!important;
}
.ps-community-status-emoji-scroll::-webkit-scrollbar-thumb {
  border:2px solid transparent!important;
  border-radius:999px!important;
  background:transparent!important;
  background-clip:padding-box!important;
}
.ps-community-status-emoji-scroll:hover {
  scrollbar-width:thin!important;
  scrollbar-color:#68717e transparent!important;
}
.ps-community-status-emoji-scroll:hover::-webkit-scrollbar-thumb {
  background:#68717e!important;
  background-clip:padding-box!important;
}
.ps-community-status-emoji-scroll:focus-visible {
  outline:1px solid rgb(88 101 242 / 55%)!important;
  outline-offset:-1px!important;
}

/* Avatar cropper: use the same full-viewport modal treatment as the avatar picker.
   The editor shell must disappear while the crop controls are open. */
.ps-community-editor-overlay:has(.ps-community-avatar-crop-overlay) {
  position:fixed!important;
  inset:0!important;
  display:block!important;
  width:100vw!important;
  height:100dvh!important;
  min-width:0!important;
  min-height:0!important;
  margin:0!important;
  padding:0!important;
  overflow:visible!important;
  border:0!important;
  outline:0!important;
  box-shadow:none!important;
  background:rgb(4 6 9 / 76%)!important;
  -webkit-backdrop-filter:blur(9px)!important;
  backdrop-filter:blur(9px)!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-crop-overlay) {
  position:fixed!important;
  inset:0!important;
  display:block!important;
  width:100vw!important;
  height:100dvh!important;
  min-width:0!important;
  min-height:0!important;
  max-width:none!important;
  max-height:none!important;
  margin:0!important;
  padding:0!important;
  overflow:visible!important;
  background:transparent!important;
  border:0!important;
  outline:0!important;
  box-shadow:none!important;
  filter:none!important;
  backdrop-filter:none!important;
  -webkit-backdrop-filter:none!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-crop-overlay)::before,
.ps-community-editor-v2:has(> .ps-community-avatar-crop-overlay)::after {
  display:none!important;
  content:none!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-crop-overlay) > .ps-community-editor-main {
  display:none!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-crop-overlay) > .ps-community-avatar-crop-overlay {
  position:absolute!important;
  inset:0!important;
  z-index:2147483000!important;
  display:grid!important;
  place-items:center!important;
  box-sizing:border-box!important;
  width:100%!important;
  height:100%!important;
  min-width:0!important;
  min-height:0!important;
  margin:0!important;
  padding:20px!important;
  overflow:auto!important;
  background:transparent!important;
  -webkit-backdrop-filter:none!important;
  backdrop-filter:none!important;
  visibility:visible!important;
  pointer-events:auto!important;
}

/* Avatar chooser: remove the editor's extra transparent frame while preserving
   the full-page dim and blur behind the chooser. */
.ps-community-editor-overlay:has(.ps-community-avatar-picker-overlay:not(.ps-community-banner-picker-overlay)) {
  background:rgb(4 6 9 / 76%)!important;
  -webkit-backdrop-filter:blur(9px)!important;
  backdrop-filter:blur(9px)!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-picker-overlay:not(.ps-community-banner-picker-overlay)) {
  position:fixed!important;
  inset:0!important;
  display:block!important;
  width:100vw!important;
  height:100dvh!important;
  min-width:0!important;
  min-height:0!important;
  max-width:none!important;
  max-height:none!important;
  margin:0!important;
  padding:0!important;
  overflow:visible!important;
  background:transparent!important;
  border:0!important;
  outline:0!important;
  box-shadow:none!important;
  filter:none!important;
  backdrop-filter:none!important;
  -webkit-backdrop-filter:none!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-picker-overlay:not(.ps-community-banner-picker-overlay))::before,
.ps-community-editor-v2:has(> .ps-community-avatar-picker-overlay:not(.ps-community-banner-picker-overlay))::after {
  display:none!important;
  content:none!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-picker-overlay:not(.ps-community-banner-picker-overlay)) > .ps-community-editor-main {
  display:none!important;
}
.ps-community-editor-v2:has(> .ps-community-avatar-picker-overlay:not(.ps-community-banner-picker-overlay)) > .ps-community-avatar-picker-overlay {
  position:absolute!important;
  inset:0!important;
  z-index:2147483000!important;
  display:grid!important;
  place-items:center!important;
  box-sizing:border-box!important;
  width:100%!important;
  height:100%!important;
  min-width:0!important;
  min-height:0!important;
  margin:0!important;
  padding:20px!important;
  overflow:auto!important;
  background:transparent!important;
  -webkit-backdrop-filter:none!important;
  backdrop-filter:none!important;
}
.ps-community-avatar-picker-options.is-avatar-actions {
  grid-template-columns:repeat(2,minmax(0,1fr))!important;
}
.ps-community-avatar-picker-options.is-avatar-actions.is-single {
  grid-template-columns:minmax(0,1fr)!important;
}
.ps-community-avatar-picker-options.is-avatar-actions > .is-danger-choice {
  border-color:rgb(237 119 125 / 34%)!important;
}
.ps-community-avatar-picker-options.is-avatar-actions > .is-danger-choice:hover {
  border-color:#ed777d!important;
  background:linear-gradient(180deg,#35292d,#2d2529)!important;
}
.ps-community-avatar-picker-options.is-avatar-actions > .is-danger-choice .ps-community-avatar-choice-art {
  border-color:rgb(237 119 125 / 34%)!important;
  color:#ed777d!important;
}
.ps-community-avatar-picker-error {
  margin:0 20px 12px!important;
  padding:9px 11px!important;
  border:1px solid rgb(237 119 125 / 35%)!important;
  border-radius:8px!important;
  background:rgb(127 29 29 / 16%)!important;
  color:#ffb5ba!important;
  font-size:11px!important;
}

/* PeakScore final pass: editable identity, shared theme ink and consistent presence. */
.ps-community-editor-preview-name-edit-trigger{display:inline-flex!important;align-items:center!important;gap:7px!important;max-width:100%!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;color:var(--editor-theme-text,#f2f3f5)!important;text-align:left!important;cursor:text!important}
.ps-community-editor-preview-name-edit-trigger>svg{flex:0 0 auto!important;opacity:0!important;color:var(--editor-theme-text,#f2f3f5)!important;transition:opacity .12s ease!important}
.ps-community-editor-preview-name-edit-trigger:hover>svg,.ps-community-editor-preview-name-edit-trigger:focus-visible>svg{opacity:.72!important}
.ps-community-editor-preview-name-inline-input{display:block!important;width:min(100%,420px)!important;max-width:100%!important;min-height:34px!important;margin:0!important;padding:0 2px!important;border:0!important;border-bottom:1px solid color-mix(in srgb,var(--editor-theme-text,#fff) 55%,transparent)!important;border-radius:0!important;background:transparent!important;color:var(--editor-theme-text,#f2f3f5)!important;-webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important;caret-color:var(--editor-theme-text,#f2f3f5)!important;font:inherit!important;font-size:inherit!important;font-weight:850!important;outline:none!important;box-shadow:none!important}
.ps-community-editor-preview-card .ps-community-editor-preview-name-static.color-default{color:var(--editor-theme-text,#f2f3f5)!important;-webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important}
.ps-community-editor-preview-card .ps-community-editor-preview-tag{color:var(--editor-theme-text,#f2f3f5)!important;-webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important;background:color-mix(in srgb,var(--editor-theme-text,#f2f3f5) 12%,transparent)!important;border-color:color-mix(in srgb,var(--editor-theme-text,#f2f3f5) 24%,transparent)!important;text-shadow:none!important}
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns{color:var(--editor-theme-text,#f2f3f5)!important;-webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important;caret-color:var(--editor-theme-text,#f2f3f5)!important}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading,.ps-community-editor-preview-card .ps-community-editor-preview-meta,.ps-community-editor-preview-card .ps-community-editor-bio-display{color:var(--editor-theme-body-text,var(--editor-theme-text,#f2f3f5))!important}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading small,.ps-community-editor-preview-card .ps-community-editor-preview-meta strong{color:var(--editor-theme-body-text,var(--editor-theme-text,#f2f3f5))!important}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot,.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot,.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot{position:absolute!important;right:-4px!important;bottom:0!important;width:18px!important;height:18px!important;box-sizing:border-box!important;border:4px solid var(--editor-card,var(--status-theme,#B8BCC4))!important;border-radius:50%!important;background:#23a55a!important;outline:0!important;box-shadow:none!important}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot.is-offline,.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline,.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline{background:#747b86!important}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot::before,.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot::after,.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::before,.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::after,.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::before,.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::after{display:none!important;content:none!important;box-shadow:none!important}
.ps-community-avatar-picker-modal>header{border-bottom:0!important}
.ps-community-avatar-picker-modal>footer{border-top:0!important}
.ps-community-avatar-choice-art.is-collection-art{background:linear-gradient(145deg,#202932,#252b35)!important;color:#bdc8e0!important}
.ps-community-avatar-choice-art .ps-community-banner-choice-thumbnail{position:absolute;inset:0;background-size:cover;background-position:center}
.ps-community-editor-banner-current-row{display:flex!important;align-items:center!important;gap:8px!important;min-width:0!important}
.ps-community-editor-banner-current.is-action{flex:1 1 auto!important;width:100%!important;text-align:left!important;cursor:pointer!important}
.ps-community-editor-banner-current.is-action>svg{margin-left:auto!important;flex:0 0 auto!important;color:#bdc8e0!important}
.ps-community-editor-banner-current.is-action:hover{border-color:#687cf2!important;background:#2b2e38!important}
.ps-community-editor-banner-remove{display:grid!important;flex:0 0 32px!important;width:32px!important;height:32px!important;place-items:center!important;border:1px solid #444850!important;border-radius:8px!important;background:#292b31!important;color:#ed777d!important}
.ps-community-poster-collection-modal{min-height:320px!important;max-width:min(860px,calc(100vw - 32px))!important}
.ps-community-poster-admin-panel{display:grid!important;gap:10px!important;margin:0 0 16px!important;padding:14px!important;border:1px solid #414752!important;border-radius:12px!important;background:#20242b!important}
.ps-community-poster-admin-heading{display:grid!important;gap:4px!important}
.ps-community-poster-admin-heading strong{color:#f0f2f5!important;font-size:13px!important}
.ps-community-poster-admin-heading small,.ps-community-poster-admin-hint{color:#9da7b7!important;font-size:11px!important}
.ps-community-poster-admin-fields{display:flex!important;align-items:center!important;gap:8px!important;flex-wrap:wrap!important}
.ps-community-poster-admin-fields input[type=text]{flex:1 1 180px!important;min-width:140px!important;height:38px!important;padding:0 11px!important;border:1px solid #414752!important;border-radius:8px!important;background:#171b22!important;color:#f2f3f5!important;font-size:12px!important}
.ps-community-poster-file-button,.ps-community-poster-publish-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;min-height:38px!important;padding:0 12px!important;border:1px solid #49515e!important;border-radius:8px!important;background:#2b303a!important;color:#e8edf4!important;font-size:11px!important;font-weight:700!important}
.ps-community-poster-publish-button{border-color:#7bc99c!important;background:#214633!important;color:#eafff0!important}
.ps-community-poster-file-button:disabled,.ps-community-poster-publish-button:disabled{opacity:.5!important;cursor:not-allowed!important}
.ps-community-poster-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))!important;gap:12px!important;max-height:min(52vh,480px)!important;overflow:auto!important;padding:2px 2px 8px!important}
.ps-community-poster-card{min-width:0!important;overflow:hidden!important;border:1px solid #343b46!important;border-radius:11px!important;background:#20252e!important}
.ps-community-poster-preview{position:relative!important;aspect-ratio:16/9!important;overflow:hidden!important;background:#12161c!important}
.ps-community-poster-preview video{display:block!important;width:100%!important;height:100%!important;object-fit:cover!important}
.ps-community-poster-preview>span{position:absolute!important;right:7px!important;bottom:7px!important;padding:3px 6px!important;border-radius:5px!important;background:#10141bd9!important;color:#e5eaf1!important;font-size:9px!important;font-weight:800!important}
.ps-community-poster-card-copy{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:9px 10px 6px!important}
.ps-community-poster-card-copy strong{min-width:0!important;overflow:hidden!important;color:#edf1f6!important;font-size:12px!important;text-overflow:ellipsis!important;white-space:nowrap!important}
.ps-community-poster-card-copy small{flex:none!important;color:#96a0b0!important;font-size:10px!important}
.ps-community-poster-card-actions{display:flex!important;gap:6px!important;padding:0 10px 10px!important}
.ps-community-poster-card-actions button{display:inline-flex!important;flex:1 1 auto!important;align-items:center!important;justify-content:center!important;gap:6px!important;min-height:31px!important;padding:0 8px!important;border:1px solid #485463!important;border-radius:7px!important;background:#2b3642!important;color:#f1f5fa!important;font-size:10px!important;font-weight:700!important}
.ps-community-poster-card-actions button:disabled{opacity:.45!important;cursor:not-allowed!important}
.ps-community-poster-card-actions button.is-remove{flex:0 0 34px!important;width:34px!important;border-color:#61444a!important;background:#39272b!important;color:#ffb5b8!important}
.ps-community-poster-error{margin:0 0 12px!important;padding:9px 11px!important;border:1px solid #754a50!important;border-radius:8px!important;background:#332327!important;color:#ffc5c7!important;font-size:11px!important}
.ps-community-poster-collection-empty{display:flex!important;min-height:205px!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:10px!important;padding:26px!important;text-align:center!important;color:#aeb7c8!important}
.ps-community-poster-collection-empty>svg{color:#9eabc1!important;opacity:.8!important}
.ps-community-poster-collection-empty>strong{color:#eef1f6!important;font-size:14px!important}
.ps-community-poster-collection-empty>p{max-width:320px!important;margin:0!important;color:#9ea8b9!important;font-size:11px!important;line-height:1.55!important}

/* Discord-like inline biography: no inner scrollbar, natural height and readable input surface. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  border-color: var(--editor-card, #B8BCC4) !important;
  box-shadow: 0 0 0 2px var(--editor-card, #B8BCC4), 0 7px 18px #0006 !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot {
  border: 4px solid var(--editor-card, #B8BCC4) !important;
  background: #23a55a !important;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 12%) !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot.is-online::before,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot.is-online::after {
  display:none !important; content:none !important; animation:none !important; box-shadow:none !important;
}

/* Match the avatar placement and scale from the main Edit Profile preview. */
.ps-community-name-style-profile-preview {
  position: relative !important;
  overflow: hidden !important;
}
.ps-community-name-style-profile-preview > .ps-community-status-preview-avatar {
  position: absolute !important;
  top: 138px !important;
  left: 20px !important;
  right: auto !important;
  bottom: auto !important;
  display: grid !important;
  width: 142px !important;
  height: 142px !important;
  box-sizing: border-box !important;
  margin: 0 !important;
  transform: none !important;
  z-index: 3 !important;
}
/* Discord-style presence: green center with a theme-colored outer ring. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  border-color: var(--editor-card, #B8BCC4) !important;
  box-shadow: 0 0 0 2px var(--editor-card, #B8BCC4), 0 7px 18px #0006 !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot,
.ps-community-name-style-profile-preview .ps-community-editor-presence-dot,
.ps-community-status-profile-preview .ps-community-editor-presence-dot {
  width: 18px !important;
  height: 18px !important;
  border: 4px solid var(--editor-card, var(--status-theme, #B8BCC4)) !important;
  outline: 0 !important;
  background: #23a55a !important;
  box-shadow: none !important;
}
.ps-community-name-style-profile-preview > .ps-community-status-preview-avatar {
  border-color: var(--status-theme, #B8BCC4) !important;
  box-shadow: 0 0 0 2px var(--status-theme, #B8BCC4), 0 6px 18px #0006 !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot.is-offline,
.ps-community-name-style-profile-preview .ps-community-editor-presence-dot.is-offline,
.ps-community-status-profile-preview .ps-community-editor-presence-dot.is-offline {
  background: #747b86 !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot::before,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar > .ps-community-editor-presence-dot::after,
.ps-community-name-style-profile-preview .ps-community-editor-presence-dot::before,
.ps-community-name-style-profile-preview .ps-community-editor-presence-dot::after,
.ps-community-status-profile-preview .ps-community-editor-presence-dot::before,
.ps-community-status-profile-preview .ps-community-editor-presence-dot::after {
  display: none !important;
  content: none !important;
  box-shadow: none !important;
}
/* Theme-aware identity ink: the name and account handle follow the card contrast. */
.ps-community-editor-preview-card .ps-community-editor-preview-name-static.color-default {
  color: var(--editor-theme-text, #f2f3f5) !important;
  -webkit-text-fill-color: var(--editor-theme-text, #f2f3f5) !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-tag {
  color: var(--editor-theme-text, #f2f3f5) !important;
}
.ps-community-name-style-profile-preview .ps-community-name-style-profile-copy {
  color: var(--status-theme-text, #202126) !important;
}
.ps-community-name-style-profile-preview .ps-community-name-style-profile-copy > strong.color-default {
  color: var(--status-theme-text, #202126) !important;
  -webkit-text-fill-color: var(--status-theme-text, #202126) !important;
}

/* Pronouns behave like a compact, theme-integrated multiline identity field. */
.ps-community-editor-preview-identity-line {
  display: flex !important;
  align-items: flex-start !important;
  flex-wrap: nowrap !important;
  gap: 7px !important;
  min-width: 0 !important;
}
.ps-community-editor-preview-tag {
  flex: 0 0 auto !important;
  align-self: flex-start !important;
}
.ps-community-editor-preview-pronouns {
  display: block !important;
  flex: 0 1 170px !important;
  width: 170px !important;
  min-width: 76px !important;
  max-width: min(190px, calc(100% - 110px)) !important;
  min-height: 26px !important;
  /* Height is set from scrollHeight so wrapped pronouns expand downward. */
  max-height: none !important;
  margin: 0 !important;
  padding: 3px 4px !important;
  resize: none !important;
  overflow: hidden !important;
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
  box-sizing: border-box !important;
  border: 1px solid transparent !important;
  border-radius: 5px !important;
  background: transparent !important;
  color: var(--editor-theme-text, #f2f3f5) !important;
  -webkit-text-fill-color: var(--editor-theme-text, #f2f3f5) !important;
  caret-color: var(--editor-theme-text, #fff) !important;
  font: inherit !important;
  font-size: 13px !important;
  line-height: 1.5 !important;
  text-align: left !important;
  white-space: pre-wrap !important;
  overflow-wrap: anywhere !important;
  word-break: break-word !important;
}
.ps-community-editor-preview-pronouns::-webkit-scrollbar { display:none !important; }
.ps-community-editor-preview-pronouns::placeholder {
  color: var(--editor-theme-text, #f2f3f5) !important;
  opacity: .62 !important;
  font-style: italic !important;
}
.ps-community-editor-preview-pronouns:hover {
  border-color: transparent !important;
  background: transparent !important;
}
.ps-community-editor-preview-pronouns:focus {
  color: var(--editor-theme-text, #fff) !important;
  background: transparent !important;
  border-color: transparent !important;
  outline: none !important;
  box-shadow: none !important;
}
.ps-community-editor-preview-tag {
  color:#f2f3f5 !important; background:rgb(30 31 34 / 78%) !important;
  border-color:rgb(255 255 255 / 22%) !important; text-shadow:0 1px 2px #0006 !important;
}
.ps-community-editor-preview-about > textarea.ps-community-editor-bio-inline {
  display:block !important; width:100% !important; min-height:36px !important;
  max-height:220px !important; field-sizing:content !important;
  padding:8px 10px !important; margin:5px 0 0 !important;
  resize:none !important; overflow-x:hidden !important; overflow-y:auto !important;
  scrollbar-width:thin !important; -ms-overflow-style:auto !important;
  box-sizing:border-box !important; border:1px solid rgb(255 255 255 / 18%) !important;
  border-radius:7px !important; background:rgb(30 31 34 / 88%) !important;
  color:#f2f3f5 !important; -webkit-text-fill-color:#f2f3f5 !important;
  caret-color:#fff !important; line-height:1.45 !important; white-space:pre-wrap !important;
}
.ps-community-editor-preview-about > textarea.ps-community-editor-bio-inline::-webkit-scrollbar { display:none !important; }
.ps-community-editor-preview-about > textarea.ps-community-editor-bio-inline::placeholder { color:#b5bac1 !important; }
.ps-community-editor-preview-about > textarea.ps-community-editor-bio-inline:focus {
  border-color:#5865f2 !important; background:rgb(30 31 34 / 92%) !important;
  outline:none !important; box-shadow:0 0 0 2px rgb(88 101 242 / 18%) !important;
}

/* Compact avatar chooser and first-party banner asset controls. */
.ps-community-avatar-picker-overlay{position:fixed!important;inset:0!important;z-index:10090!important;display:grid!important;place-items:center!important;padding:20px!important;background:rgb(0 0 0 / 72%)!important;backdrop-filter:blur(9px)!important}
.ps-community-avatar-picker-modal{width:min(430px,calc(100vw - 32px))!important;overflow:hidden!important;border:1px solid #3b3e46!important;border-radius:14px!important;background:#202127!important;color:#f2f3f5!important;box-shadow:0 24px 80px #0009!important}
.ps-community-avatar-picker-modal>header{display:flex!important;align-items:flex-start!important;justify-content:space-between!important;gap:14px!important;padding:20px 20px 17px!important;border-bottom:1px solid #34363d!important}
.ps-community-avatar-picker-modal>header span{display:block!important;margin-bottom:6px!important;color:#969daa!important;font:750 8px/1.2 var(--font-silkscreen),monospace!important;letter-spacing:.12em!important}
.ps-community-avatar-picker-modal>header h2{margin:0!important;color:#f2f3f5!important;font-size:19px!important;font-weight:750!important}
.ps-community-avatar-picker-modal>header p{margin:5px 0 0!important;color:#aeb4bf!important;font-size:12px!important}
.ps-community-avatar-picker-modal>header>button{display:grid!important;width:32px!important;height:32px!important;place-items:center!important;border:1px solid #3b3e46!important;border-radius:8px!important;background:#2b2d31!important;color:#c7ccd4!important}
.ps-community-avatar-picker-options{display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important;padding:18px 20px 20px!important}
.ps-community-avatar-picker-options>button{display:grid!important;min-height:144px!important;align-content:center!important;justify-items:center!important;gap:8px!important;padding:16px 12px!important;border:1px solid #3b3e46!important;border-radius:11px!important;background:linear-gradient(180deg,#2b2d34,#25272d)!important;color:#e5e7eb!important;transition:border-color 120ms ease,background 120ms ease,transform 120ms ease!important}
.ps-community-avatar-picker-options>button:hover{transform:translateY(-2px)!important;border-color:#7884a0!important;background:#31343c!important}
.ps-community-avatar-picker-options>button>span{display:grid!important;width:44px!important;height:44px!important;place-items:center!important;border:1px solid #4d5360!important;border-radius:12px!important;background:#1e2026!important;color:#c6d1ff!important}
.ps-community-avatar-picker-options strong{font-size:13px!important;font-weight:750!important}
.ps-community-avatar-picker-options small{color:#9ca3af!important;font-size:10px!important}
.ps-community-avatar-picker-modal>footer{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;padding:12px 20px!important;border-top:1px solid #34363d!important;color:#9299a5!important;font-size:10px!important}
.ps-community-avatar-picker-modal>footer button{padding:7px 12px!important;border:1px solid #454954!important;border-radius:7px!important;background:#2b2d31!important;color:#e4e6eb!important}
.ps-community-editor-banner-tools{display:grid!important;gap:9px!important}
.ps-community-editor-banner-current{display:flex!important;align-items:center!important;gap:10px!important;min-width:0!important;padding:8px!important;border:1px solid #373940!important;border-radius:9px!important;background:#25272d!important}
.ps-community-editor-banner-current-preview{flex:0 0 72px!important;width:72px!important;height:40px!important;border-radius:6px!important;background:#182a2e!important;background-size:cover!important;background-position:center!important}
.ps-community-editor-banner-current>span:nth-child(2){display:grid!important;min-width:0!important;gap:3px!important}
.ps-community-editor-banner-current strong{color:#e4e6eb!important;font-size:11px!important}
.ps-community-editor-banner-current small{color:#9da4b0!important;font-size:9px!important}
.ps-community-editor-banner-current>button{margin-left:auto!important;display:grid!important;width:29px!important;height:29px!important;place-items:center!important;border:1px solid #444850!important;border-radius:7px!important;background:#292b31!important;color:#ed777d!important}
.ps-community-editor-banner-upload-actions{display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important}
.ps-community-editor-banner-upload-button{display:flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;min-height:36px!important;padding:7px!important;border:1px solid #424650!important;border-radius:8px!important;background:#2b2d31!important;color:#e4e6eb!important;font-size:10px!important;font-weight:700!important;transition:background 100ms ease,border-color 100ms ease!important}
.ps-community-editor-banner-upload-button:hover{background:#363941!important;border-color:#707987!important}
.ps-community-editor-banner-upload-button:disabled{opacity:.55!important;cursor:wait!important}

/* Thin, hover-only scrollbar on the left settings rail. */
.ps-community-editor-settings-sidebar{overflow-y:auto!important;overscroll-behavior:contain!important;scrollbar-width:none!important;scrollbar-color:transparent transparent!important}
.ps-community-editor-settings-sidebar:hover{scrollbar-width:thin!important;scrollbar-color:#59616d transparent!important}
.ps-community-editor-settings-sidebar::-webkit-scrollbar{width:5px!important;background:transparent!important}
.ps-community-editor-settings-sidebar::-webkit-scrollbar-thumb{border-radius:8px!important;background:transparent!important}
.ps-community-editor-settings-sidebar:hover::-webkit-scrollbar-thumb{background:#59616d!important}
.ps-community-editor-settings-sidebar::-webkit-scrollbar-track{background:transparent!important}

/* From Uiverse.io by abrahamcalsin - https://uiverse.io/abrahamcalsin/serious-turkey-52
 * MIT License, Copyright (c) abrahamcalsin (Abraham Calsin)
 */
.ps-community-avatar-apply-dot-spinner{
  --uib-size:2.8rem;
  --uib-speed:.9s;
  --uib-color:#7183ff;
  position:relative;
  display:flex;
  align-items:center;
  justify-content:flex-start;
  width:var(--uib-size);
  height:var(--uib-size);
}
.ps-community-avatar-apply-dot-spinner__dot{
  position:absolute;
  inset:0;
  display:flex;
  align-items:center;
  justify-content:flex-start;
  width:100%;
  height:100%;
}
.ps-community-avatar-apply-dot-spinner__dot::before{
  content:"";
  width:20%;
  height:20%;
  border-radius:50%;
  background:var(--uib-color);
  transform:scale(0);
  opacity:.5;
  box-shadow:0 0 20px rgb(88 101 242 / 30%);
  animation:ps-community-avatar-dot-pulse calc(var(--uib-speed) * 1.111) ease-in-out infinite;
}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(2){transform:rotate(45deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(2)::before{animation-delay:calc(var(--uib-speed) * -.875)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(3){transform:rotate(90deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(3)::before{animation-delay:calc(var(--uib-speed) * -.75)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(4){transform:rotate(135deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(4)::before{animation-delay:calc(var(--uib-speed) * -.625)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(5){transform:rotate(180deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(5)::before{animation-delay:calc(var(--uib-speed) * -.5)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(6){transform:rotate(225deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(6)::before{animation-delay:calc(var(--uib-speed) * -.375)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(7){transform:rotate(270deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(7)::before{animation-delay:calc(var(--uib-speed) * -.25)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(8){transform:rotate(315deg)}
.ps-community-avatar-apply-dot-spinner__dot:nth-child(8)::before{animation-delay:calc(var(--uib-speed) * -.125)}
@keyframes ps-community-avatar-dot-pulse{
  0%,100%{transform:scale(0);opacity:.5}
  50%{transform:scale(1);opacity:1}
}
.ps-community-avatar-applying-overlay{
  position:absolute!important;
  inset:0!important;
  z-index:30!important;
  display:flex!important;
  flex-direction:column!important;
  align-items:center!important;
  justify-content:center!important;
  gap:11px!important;
  border-radius:inherit!important;
  background:rgb(12 14 19 / 84%)!important;
  -webkit-backdrop-filter:blur(4px)!important;
  backdrop-filter:blur(4px)!important;
  color:#f2f3f5!important;
  animation:ps-community-avatar-applying-in .16s ease-out both;
}
.ps-community-avatar-applying-overlay strong{
  color:#f5f6fa!important;
  font-size:14px!important;
  font-weight:750!important;
  letter-spacing:-.01em!important;
}
.ps-community-avatar-applying-overlay>span:last-child{
  color:#aab1bd!important;
  font-size:11px!important;
}
@keyframes ps-community-avatar-applying-in{
  from{opacity:0}
  to{opacity:1}
}
.ps-community-avatar-crop-modal{position:relative!important;width:min(480px,calc(100vw - 28px))!important;padding:0!important;overflow:hidden!important;border:1px solid #3d414a!important;border-radius:15px!important;background:#202127!important;box-shadow:0 24px 80px #0009!important}
.ps-community-avatar-crop-modal>header{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:17px 19px!important;border-bottom:1px solid #34363d!important}
.ps-community-avatar-crop-modal>header span{display:block!important;margin-bottom:5px!important;color:#969daa!important;font:750 8px/1.2 var(--font-silkscreen),monospace!important;letter-spacing:.12em!important}
.ps-community-avatar-crop-modal>header h2{margin:0!important;color:#f2f3f5!important;font-size:18px!important;font-weight:750!important}
.ps-community-avatar-crop-stage{position:relative!important;width:min(320px,calc(100vw - 78px))!important;height:min(320px,calc(100vw - 78px))!important;margin:20px auto 16px!important;overflow:hidden!important;border:1px solid #454954!important;border-radius:12px!important;background:radial-gradient(circle,#2d3038,#17191f)!important;box-shadow:inset 0 0 0 1px #ffffff08!important}
.ps-community-avatar-crop-stage>img{width:100%!important;height:100%!important;object-fit:contain!important}
.ps-community-avatar-crop-stage>span{position:absolute!important;inset:0!important;border:1px solid rgb(255 255 255 / 12%)!important;border-radius:50%!important;box-shadow:0 0 0 999px rgb(0 0 0 / 23%),inset 0 0 0 1px rgb(255 255 255 / 15%)!important;pointer-events:none!important}
.ps-community-avatar-crop-controls{display:grid!important;gap:12px!important;padding:0 22px 18px!important}
.ps-community-avatar-crop-controls label{display:grid!important;grid-template-columns:116px minmax(0,1fr)!important;align-items:center!important;gap:12px!important;color:#b8bec8!important;font-size:11px!important}
.ps-community-avatar-crop-controls input[type=range]{width:100%!important;accent-color:#7b8cff!important}
.ps-community-avatar-crop-modal>p{margin:0!important;padding:0 22px 15px!important;color:#9299a5!important;font-size:10px!important}
.ps-community-avatar-crop-modal>footer{display:flex!important;justify-content:flex-end!important;gap:8px!important;padding:13px 18px!important;border-top:1px solid #34363d!important;background:#1c1e23!important}
.ps-community-avatar-crop-modal>footer button{min-height:34px!important;padding:7px 13px!important;border:1px solid #424650!important;border-radius:8px!important;background:#2b2d31!important;color:#e4e6eb!important;font-size:11px!important;font-weight:700!important}
.ps-community-avatar-crop-modal>footer button.is-primary{border-color:#6476f1!important;background:#5668df!important;color:white!important}
@media(max-width:560px){.ps-community-avatar-picker-options{grid-template-columns:1fr!important}.ps-community-avatar-picker-options>button{min-height:100px!important}.ps-community-avatar-crop-controls label{grid-template-columns:92px minmax(0,1fr)!important}}
@media(prefers-reduced-motion:reduce){
  .ps-community-avatar-apply-dot-spinner__dot::before{animation:none!important;transform:scale(.7)!important;opacity:1!important}
  .ps-community-avatar-applying-overlay{animation:none!important}
}
/* The Name Atelier custom colour panel is placed in the grid below the swatches,
   never floated above the typography controls. */
.ps-community-name-custom-picker-root{position:relative!important;display:flex!important;flex:1 1 auto!important;min-width:0!important}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker-root>.ps-community-name-custom-color{width:100%!important;min-width:0!important}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker{position:static!important;z-index:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;width:100%!important;max-width:none!important;grid-column:1/-1!important;grid-row:2!important;margin:0!important;}

/* Refined avatar chooser and cropper: compact, media-led and keyboard-friendly. */
.ps-community-editor-display-name-input{display:block!important;width:100%!important;min-height:40px!important;padding:0 12px!important;border:1px solid #3a3d45!important;border-radius:9px!important;background:#1b1d22!important;color:#f2f3f5!important;font-size:13px!important;font-weight:600!important;outline:none!important;transition:border-color .14s ease,box-shadow .14s ease!important}
.ps-community-editor-display-name-input:focus{border-color:#697cf1!important;box-shadow:0 0 0 3px rgb(88 101 242 / 17%)!important}
.ps-community-avatar-picker-modal{width:min(500px,calc(100vw - 32px))!important;border-radius:16px!important;background:#202127!important}
.ps-community-avatar-picker-modal>header{align-items:center!important;padding:20px 22px!important}
.ps-community-avatar-picker-modal>header h2{font-size:19px!important;letter-spacing:-.02em!important}
.ps-community-avatar-picker-modal>header p{margin-top:5px!important;font-size:12px!important}
.ps-community-avatar-picker-options{grid-template-columns:1fr 1fr!important;gap:12px!important;padding:18px 20px 20px!important}
.ps-community-avatar-picker-options>button{position:relative!important;display:grid!important;grid-template-columns:76px minmax(0,1fr) 30px!important;align-items:center!important;justify-items:stretch!important;gap:12px!important;min-height:104px!important;padding:12px!important;border:1px solid #3a3d46!important;border-radius:12px!important;background:#272930!important;text-align:left!important}
.ps-community-avatar-picker-options>button:hover{transform:none!important;border-color:#687cf2!important;background:#2b2e38!important}
.ps-community-avatar-choice-art{position:relative!important;display:grid!important;width:76px!important;height:76px!important;place-items:center!important;overflow:hidden!important;border:1px solid #454a55!important;border-radius:10px!important;background:#1a1c21!important;color:#c9d0dd!important}
.ps-community-avatar-choice-art>img{width:100%!important;height:100%!important;object-fit:cover!important}
.ps-community-avatar-choice-art.is-gif-art{background:linear-gradient(140deg,#353849,#242631)!important;color:#e2e6f7!important}
.ps-community-avatar-choice-art.is-gif-art i{position:absolute!important;right:5px!important;bottom:5px!important;padding:2px 5px!important;border-radius:4px!important;background:#5865f2!important;color:#fff!important;font-size:9px!important;font-style:normal!important;font-weight:800!important;letter-spacing:.04em!important}
.ps-community-avatar-choice-copy{display:grid!important;gap:5px!important;min-width:0!important}
.ps-community-avatar-choice-copy strong{color:#f2f3f5!important;font-size:13px!important;font-weight:750!important}
.ps-community-avatar-choice-copy small{color:#9da4b1!important;font-size:10px!important;line-height:1.3!important}
.ps-community-avatar-choice-arrow{display:grid!important;width:28px!important;height:28px!important;place-items:center!important;border:1px solid #414652!important;border-radius:50%!important;background:#202229!important;color:#bfc6d4!important}
.ps-community-avatar-picker-progress{display:flex!important;align-items:center!important;gap:8px!important;padding:0 22px 12px!important;color:#c4c9d3!important;font-size:11px!important}
.ps-community-avatar-picker-progress svg{animation:ps-community-avatar-spin .9s linear infinite!important}
@keyframes ps-community-avatar-spin{to{transform:rotate(360deg)}}
.ps-community-avatar-picker-modal>footer{justify-content:flex-end!important}
.ps-community-avatar-picker-modal>footer button{min-width:84px!important;min-height:34px!important;border-radius:8px!important}
.ps-community-avatar-crop-modal{width:min(540px,calc(100vw - 28px))!important;border-radius:16px!important}
.ps-community-avatar-crop-modal>header{align-items:center!important;padding:18px 21px!important}
.ps-community-avatar-crop-modal>header h2{font-size:19px!important;letter-spacing:-.02em!important}
.ps-community-avatar-crop-modal>header p{margin:4px 0 0!important;color:#969eab!important;font-size:11px!important}
.ps-community-avatar-crop-stage{width:min(340px,calc(100vw - 84px))!important;height:min(340px,calc(100vw - 84px))!important;margin:22px auto 18px!important;border:1px solid #4b5260!important;border-radius:50%!important;background:#121419!important;touch-action:none!important;cursor:grab!important;user-select:none!important}
.ps-community-avatar-crop-stage:active{cursor:grabbing!important}
.ps-community-avatar-crop-stage>img{width:100%!important;height:100%!important;object-fit:cover!important;pointer-events:none!important;user-select:none!important}
.ps-community-avatar-crop-stage>span{border:2px solid rgb(255 255 255 / 85%)!important;border-radius:50%!important;box-shadow:0 0 0 999px rgb(0 0 0 / 48%),inset 0 0 0 1px rgb(0 0 0 / 20%)!important}
.ps-community-avatar-crop-controls{padding:0 26px 20px!important}
.ps-community-avatar-crop-controls label{grid-template-columns:54px minmax(0,1fr)!important;font-size:12px!important}
.ps-community-avatar-crop-controls input[type=range]{accent-color:#5865f2!important;cursor:pointer!important;touch-action:pan-y!important}
.ps-community-avatar-crop-modal>footer{padding:15px 20px!important}
.ps-community-avatar-crop-modal>footer button{min-height:38px!important;padding-inline:16px!important;border-radius:9px!important}
.ps-community-avatar-crop-modal>footer button.is-primary{border-color:#5865f2!important;background:#5865f2!important}
@media(max-width:560px){
 .ps-community-avatar-picker-options{grid-template-columns:1fr!important}
 .ps-community-avatar-picker-options>button{min-height:92px!important}
 .ps-community-avatar-choice-art{width:64px!important;height:64px!important}
 .ps-community-avatar-picker-options>button{grid-template-columns:64px minmax(0,1fr) 28px!important}
 .ps-community-avatar-crop-stage{width:min(300px,calc(100vw - 72px))!important;height:min(300px,calc(100vw - 72px))!important}
}

/* Banner media actions use the same compact image-led treatment as the avatar chooser. */
.ps-community-editor-banner-upload-actions{display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important}
.ps-community-editor-banner-upload-button{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;min-height:54px!important;padding:8px 10px!important;border:1px solid #3b3f49!important;border-radius:10px!important;background:#252830!important;color:#e6e8ed!important;font-size:11px!important;font-weight:700!important;text-align:left!important}
.ps-community-editor-banner-upload-button:hover{border-color:#687cf2!important;background:#2b2e38!important}
.ps-community-editor-banner-upload-button>svg{flex:0 0 32px!important;width:32px!important;height:32px!important;padding:8px!important;border:1px solid #454b59!important;border-radius:8px!important;background:#1c1f26!important;color:#c6ceea!important}
.ps-community-editor-banner-upload-button:disabled{opacity:.55!important;cursor:wait!important}
@media(max-width:560px){.ps-community-editor-banner-upload-actions{grid-template-columns:1fr!important}}

/* Name Atelier: compact color and motion controls with a synchronized live preview. */
.ps-community-name-color-style-group{display:grid!important;gap:10px!important;padding-bottom:16px!important;border-bottom:1px solid #343740!important}
.ps-community-name-style-heading{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;color:#e7e9ef!important;font-size:12px!important;font-weight:750!important}
.ps-community-name-style-heading>span{color:#8e97a8!important;font-size:9px!important;font-weight:750!important;letter-spacing:.08em!important}
.ps-community-name-preset-grid{display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important;gap:9px!important}
.ps-community-name-preset-swatch{height:34px!important;min-height:34px!important;border-radius:8px!important}
.ps-community-name-preset-swatch:hover,.ps-community-name-spectrum-swatch:hover{transform:translateY(-1px)!important}
.ps-community-name-custom-picker-root{width:100%!important}
.ps-community-name-custom-picker-root>.ps-community-name-custom-color{width:100%!important;min-height:39px!important;grid-template-columns:30px minmax(0,1fr)!important;justify-items:start!important;gap:9px!important;padding:0 10px!important;border-radius:9px!important}
.ps-community-name-color-auto-note{margin:0!important;color:#9ca4b2!important;font-size:10px!important;line-height:1.5!important}
.ps-community-name-style-group>.ps-community-name-animation-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:9px!important}
.ps-community-name-style-group>.ps-community-name-animation-grid>.ps-community-name-animation-option{min-height:108px!important}
.ps-community-name-style-group>.ps-community-name-animation-grid>.ps-community-name-animation-option>.ps-community-name-animation-stage{display:flex!important;align-items:center!important;justify-content:center!important;min-width:0!important;min-height:48px!important;max-width:100%!important;overflow:hidden!important}
.ps-community-name-animation-sample{display:inline-block!important;width:max-content!important;max-width:100%!important;font-size:17px!important;line-height:1.1!important;white-space:nowrap!important}
@media(max-width:560px){
 .ps-community-name-preset-grid{grid-template-columns:repeat(5,minmax(0,1fr))!important}
 .ps-community-name-style-group>.ps-community-name-animation-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
}

/* Refined profile controls: compact Discord-like choices with no trailing camera/plus affordances. */
.ps-community-avatar-picker-modal { width:min(640px,calc(100vw - 32px))!important; }
.ps-community-avatar-picker-options {
  display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
  gap:14px!important;padding:18px 24px 20px!important;min-width:0!important;
}
.ps-community-avatar-picker-options>button {
  display:grid!important;grid-template-columns:64px minmax(0,1fr)!important;
  align-items:center!important;justify-items:stretch!important;gap:14px!important;
  min-width:0!important;min-height:112px!important;height:auto!important;
  padding:14px!important;overflow:hidden!important;text-align:left!important;
}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-art {
  width:64px!important;height:64px!important;flex:0 0 64px!important;
}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy {
  display:flex!important;flex-direction:column!important;align-items:flex-start!important;
  justify-content:center!important;gap:6px!important;width:100%!important;min-width:0!important;
  overflow:visible!important;
}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy strong {
  display:block!important;width:100%!important;max-width:100%!important;
  color:#f3f5f8!important;font-size:14px!important;font-weight:750!important;
  line-height:1.25!important;white-space:normal!important;overflow-wrap:normal!important;
  word-break:normal!important;text-overflow:clip!important;
}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy small {
  display:block!important;width:100%!important;max-width:100%!important;
  color:#aeb7c5!important;font-size:11px!important;line-height:1.35!important;
  white-space:normal!important;overflow-wrap:break-word!important;word-break:normal!important;
}
.ps-community-avatar-choice-art.is-collection-art {color:#c3cde0!important}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-arrow {display:none!important}
.ps-community-avatar-picker-modal>footer {justify-content:flex-end!important;padding:12px 24px 18px!important}
.ps-community-avatar-picker-modal>footer button {min-width:92px!important}
@media(max-width:620px) {
  .ps-community-avatar-picker-options {grid-template-columns:1fr!important;padding-inline:16px!important}
  .ps-community-avatar-picker-options>button {min-height:88px!important}
}

/* Poster decoration shows only the actual banner preview. Clicking it opens
   the image / collection choices; no generic title, plus or description sits beside it. */
.ps-community-editor-banner-current-is-preview {
  position:relative!important;display:block!important;width:100%!important;height:112px!important;
  min-height:112px!important;margin:0!important;padding:0!important;overflow:hidden!important;
  border:1px solid #3c424d!important;border-radius:11px!important;background:transparent!important;
  cursor:pointer!important;
}
.ps-community-editor-banner-current-is-preview:hover {border-color:#687cf2!important;filter:brightness(1.06)!important}
.ps-community-editor-banner-current-is-preview .ps-community-editor-banner-current-preview {
  position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;
  min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
  overflow:hidden!important;background:transparent!important;
}
.ps-community-editor-banner-current-is-preview .ps-community-editor-banner-current-preview video,
.ps-community-editor-banner-current-is-preview .ps-community-editor-banner-current-preview img {
  position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;
  max-width:none!important;max-height:none!important;object-fit:cover!important;object-position:center!important;
  margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;
}
.ps-community-editor-banner-current-is-preview:focus-visible {outline:2px solid #7888ff!important;outline-offset:2px!important}

/* Name is an always-present inline field: focusing it cannot change the layout
   or push the pronoun row down. Its visual language matches the pronoun input. */
.ps-community-editor-preview-name-input {
  display:block!important;box-sizing:border-box!important;width:max-content!important;max-width:100%!important;
  min-width:8ch!important;min-height:34px!important;height:34px!important;margin:0 0 4px!important;
  padding:2px 4px!important;border:1px solid transparent!important;border-radius:6px!important;
  outline:none!important;background:transparent!important;box-shadow:none!important;
  color:var(--editor-theme-text,#f2f3f5)!important;
  -webkit-text-fill-color:currentColor!important;
  caret-color:var(--name-solid-color,var(--editor-theme-text,#f2f3f5))!important;
  font-size:27px!important;font-weight:850!important;
  line-height:1.15!important;letter-spacing:-.025em!important;text-align:left!important;
  transition:border-color .12s ease,background .12s ease!important;
}
.ps-community-editor-preview-name-input::placeholder {color:var(--editor-theme-text,#f2f3f5)!important;opacity:.68!important}
.ps-community-editor-preview-name-input:hover {border-color:color-mix(in srgb,var(--editor-theme-text,#fff) 25%,transparent)!important}
.ps-community-editor-preview-name-input:focus {
  border-color:color-mix(in srgb,var(--editor-theme-text,#fff) 42%,transparent)!important;
  background-color:transparent!important;
  outline:none!important;box-shadow:none!important;
}

/* Theme contrast is one decision for both ends of the gradient and every text
   block on the card, never white above and black below. */
.ps-community-editor-preview-card {
  --editor-theme-body-text:var(--editor-theme-text,#f2f3f5)!important;
  --editor-theme-bottom-text:var(--editor-theme-text,#f2f3f5)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-tag,
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns,

.ps-community-editor-preview-card .ps-community-editor-preview-about-heading,
.ps-community-editor-preview-card .ps-community-editor-preview-meta,
.ps-community-editor-preview-card .ps-community-editor-preview-meta *,
.ps-community-editor-preview-card .ps-community-editor-bio-display,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row *,
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  color:var(--editor-theme-text,#f2f3f5)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading small,
.ps-community-editor-preview-card .ps-community-editor-preview-meta strong {
  color:var(--editor-theme-text,#f2f3f5)!important;
}

/* Larger Discord-like online dot in the large profile previews. Its ring uses
   exactly the avatar border colour, with no black outline or shadow. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  right:-6px!important;bottom:-2px!important;width:24px!important;height:24px!important;
  box-sizing:border-box!important;border:5px solid var(--editor-card,var(--status-theme,#B8BCC4))!important;
  border-radius:50%!important;background:#23a55a!important;outline:0!important;box-shadow:none!important;
}
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  right:3px!important;bottom:3px!important;width:20px!important;height:20px!important;
  box-sizing:border-box!important;border:4px solid var(--status-theme,#B8BCC4)!important;
  border-radius:50%!important;background:#23a55a!important;outline:0!important;box-shadow:none!important;
}
.ps-community-name-member-avatar {position:relative!important;overflow:visible!important}
.ps-community-name-member-avatar>.ps-community-editor-presence-dot {
  position:absolute!important;right:-2px!important;bottom:-1px!important;width:13px!important;height:13px!important;
  border:3px solid #2b2d34!important;border-radius:50%!important;background:#23a55a!important;box-shadow:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-name-member-avatar>.ps-community-editor-presence-dot.is-offline {background:#747b86!important}

/* Name Atelier: same left-aligned identity placement in member list and chat. */
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-row {
  display:flex!important;align-items:center!important;justify-content:flex-start!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy {
  display:flex!important;flex:1 1 auto!important;align-items:center!important;
  justify-content:flex-start!important;min-width:0!important;margin:0!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy>strong.community-member-nameplate {
  display:block!important;width:max-content!important;max-width:100%!important;
  margin:0!important;text-align:left!important;
  color:var(--status-theme-text,#f2f3f5)!important;
  -webkit-text-fill-color:var(--status-theme-text,#f2f3f5)!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-chat-meta>strong.community-chat-author.color-default {
  color:var(--name-solid-color,var(--status-theme-text,#f2f3f5))!important;
  -webkit-text-fill-color:var(--name-solid-color,var(--status-theme-text,#f2f3f5))!important;
}

/* Eight equal swatches in one row: pipette + seven colours, no squeezed vertical bars. */
.ps-community-name-color-style-group .ps-community-name-colors-row {
  display:grid!important;grid-template-columns:repeat(8,minmax(0,1fr))!important;
  align-items:stretch!important;gap:8px!important;width:100%!important;min-width:0!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-custom-picker-root {
  display:block!important;width:auto!important;min-width:0!important;max-width:none!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-custom-picker-root>.ps-community-name-custom-color {
  display:grid!important;grid-template-columns:1fr!important;place-items:center!important;
  width:100%!important;height:42px!important;min-height:42px!important;margin:0!important;
  padding:0!important;border:1px solid #48505e!important;border-radius:9px!important;
  background:#252a34!important;box-shadow:none!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-copy {display:none!important}
.ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-mark {
  display:grid!important;place-items:center!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-preset-grid {
  display:contents!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-preset-swatch {
  display:block!important;width:100%!important;height:42px!important;min-height:42px!important;
  min-width:0!important;margin:0!important;padding:0!important;border-radius:9px!important;
}
@media(max-width:620px) {
  .ps-community-name-color-style-group .ps-community-name-colors-row {gap:5px!important}
}

/* Last cascade layer: consistent theme contrast and clean Name Atelier cards. */
.ps-community-editor-preview-card .ps-community-editor-preview-name-edit-trigger,
.ps-community-editor-preview-card .ps-community-editor-preview-name-edit-trigger .ps-community-editor-preview-name-static.color-default,
.ps-community-editor-preview-card .ps-community-editor-preview-name-inline-input,
.ps-community-editor-preview-card .ps-community-editor-preview-tag,
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading,
.ps-community-editor-preview-card .ps-community-editor-preview-meta,
.ps-community-editor-preview-card .ps-community-editor-bio-display {
  color:var(--editor-theme-text,#f2f3f5)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-name-edit-trigger .ps-community-editor-preview-name-static.color-default,
.ps-community-editor-preview-card .ps-community-editor-preview-name-inline-input,
.ps-community-editor-preview-card .ps-community-editor-preview-tag,
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns {
  -webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta strong,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading small {
  color:var(--editor-theme-body-text,var(--editor-theme-text,#f2f3f5))!important;
}
/* Shared 18px Discord-style presence marker for all large profile previews. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  position:absolute!important;right:-4px!important;bottom:0!important;
  width:18px!important;height:18px!important;box-sizing:border-box!important;
  border:4px solid var(--editor-card,var(--status-theme,#B8BCC4))!important;
  border-radius:50%!important;background:#23a55a!important;box-shadow:none!important;outline:0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline {background:#747b86!important}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot::before,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot::after,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::before,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::after,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::before,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot::after {display:none!important;content:none!important;box-shadow:none!important}
/* Remove the two dividers from the image/collection chooser. */
.ps-community-avatar-picker-modal>header {border-bottom:0!important}
.ps-community-avatar-picker-modal>footer {border-top:0!important}
/* Keep the collection as an explicit empty state until real posters are added. */
.ps-community-poster-collection-empty {min-height:205px!important}
.ps-community-editor-banner-current.is-action {cursor:pointer!important}
/* The animation preview is one open stage, not a second framed card inside a card. */
.ps-community-name-style-group>.ps-community-name-animation-grid>.ps-community-name-animation-option>.ps-community-name-animation-stage {
  display:flex!important;align-items:center!important;justify-content:center!important;
  width:100%!important;height:48px!important;min-height:48px!important;margin:0!important;
  padding:0!important;border:0!important;border-radius:0!important;outline:0!important;
  background:transparent!important;box-shadow:none!important;overflow:visible!important;
}
.ps-community-name-style-group>.ps-community-name-animation-grid>.ps-community-name-animation-option>.ps-community-name-animation-stage::before,
.ps-community-name-style-group>.ps-community-name-animation-grid>.ps-community-name-animation-option>.ps-community-name-animation-stage::after {
  display:none!important;content:none!important;border:0!important;background:transparent!important;box-shadow:none!important;
}
.ps-community-name-style-group .ps-community-name-animation-option .ps-community-name-preview-live {
  display:inline-flex!important;align-items:center!important;justify-content:center!important;
  min-width:0!important;min-height:28px!important;height:auto!important;max-height:none!important;
  margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
  outline:0!important;background:transparent!important;box-shadow:none!important;overflow:visible!important;
}
.ps-community-name-style-group .ps-community-name-animation-option .ps-decrypted-name {color:var(--name-solid-color,#F2F3F5)!important}
.ps-community-name-style-group .ps-community-name-animation-option .ps-decrypted-cell.is-encrypted,
.ps-community-name-style-group .ps-community-name-animation-option .ps-decrypted-glyph {color:var(--name-solid-color,#F2F3F5)!important;-webkit-text-fill-color:currentColor!important}
.ps-community-name-style-group .ps-community-name-animation-option.effect-plain .ps-decrypted-cell.is-revealed::after {
  color:var(--name-solid-color,#F2F3F5)!important;-webkit-text-fill-color:currentColor!important;
}
.ps-community-name-colors-row {display:flex!important;align-items:center!important;gap:8px!important;min-width:0!important}
.ps-community-name-colors-row>.ps-community-name-custom-picker-root {flex:0 0 44px!important;width:44px!important;min-width:44px!important}
.ps-community-name-colors-row>.ps-community-name-custom-picker-root>.ps-community-name-custom-color {
  width:44px!important;height:42px!important;min-height:42px!important;
  display:grid!important;grid-template-columns:1fr!important;place-items:center!important;
  padding:0!important;border-radius:9px!important;background:#252a34!important;
}
.ps-community-name-colors-row .ps-community-name-custom-color-copy {display:none!important}
.ps-community-name-colors-row .ps-community-name-custom-color-mark {display:grid!important;place-items:center!important}
.ps-community-name-colors-row>.ps-community-name-preset-grid {
  display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important;
  flex:1 1 auto!important;min-width:0!important;gap:7px!important;
}
.ps-community-name-colors-row .ps-community-name-preset-swatch {height:42px!important;min-height:42px!important;border-radius:9px!important}


/* Final scale pass for the Discord-style presence ring on all large avatar previews. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  position:absolute!important;right:-6px!important;bottom:-2px!important;
  width:24px!important;height:24px!important;box-sizing:border-box!important;
  border:5px solid var(--editor-card,var(--status-theme,#B8BCC4))!important;
  border-radius:50%!important;background:#23a55a!important;
  outline:0!important;box-shadow:none!important;
}
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  position:absolute!important;right:-6px!important;bottom:-2px!important;
  width:24px!important;height:24px!important;box-sizing:border-box!important;
  border:5px solid var(--status-theme,#B8BCC4)!important;
  border-radius:50%!important;background:#23a55a!important;outline:0!important;box-shadow:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline {background:#747b86!important}
.ps-community-name-member-avatar>.ps-community-editor-presence-dot {
  position:absolute!important;right:-2px!important;bottom:-1px!important;
  width:15px!important;height:15px!important;border:3px solid #2b2d34!important;
  border-radius:50%!important;background:#23a55a!important;box-shadow:none!important;
}

/* The live name input behaves like the pronoun field: fixed line box, text-sized
   width, no layout jump when focused, and an understated focus treatment. */
.ps-community-editor-preview-name-input {
  width:auto!important;min-width:8ch!important;max-width:100%!important;
  height:34px!important;min-height:34px!important;margin:0 0 4px!important;
  padding:3px 4px!important;border:1px solid transparent!important;border-radius:6px!important;
  background:transparent!important;outline:none!important;box-shadow:none!important;
  font-size:27px!important;font-weight:850!important;line-height:1.15!important;
}
.ps-community-editor-preview-name-input:hover {
  border-color:color-mix(in srgb,var(--editor-theme-text,#fff) 25%,transparent)!important;
}
.ps-community-editor-preview-name-input:focus {
  border-color:color-mix(in srgb,var(--editor-theme-text,#fff) 42%,transparent)!important;
  background:color-mix(in srgb,var(--editor-theme-text,#fff) 5%,transparent)!important;
  outline:none!important;box-shadow:none!important;
}

/* Apply theme-selected ink to the whole profile card, including the lower
   member-since block; do not independently choose white/black per gradient stop. */
.ps-community-editor-preview-card .ps-community-editor-preview-name-input,
.ps-community-editor-preview-card .ps-community-editor-preview-tag,
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading,
.ps-community-editor-preview-card .ps-community-editor-preview-meta,
.ps-community-editor-preview-card .ps-community-editor-preview-meta *,
.ps-community-editor-preview-card .ps-community-editor-bio-display,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row *,
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  color:var(--editor-theme-text,#f2f3f5)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#f2f3f5)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-tag {
  background:color-mix(in srgb,var(--editor-theme-text,#fff) 12%,transparent)!important;
  border-color:color-mix(in srgb,var(--editor-theme-text,#fff) 24%,transparent)!important;
  text-shadow:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta strong,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading small {
  color:var(--editor-theme-text,#f2f3f5)!important;
}
/* A hairline opposite-colour glyph edge preserves legibility on mixed light/dark gradients. */
.ps-community-editor-preview-card .ps-community-editor-preview-name-input,
.ps-community-editor-preview-card .ps-community-editor-preview-tag,
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading,
.ps-community-editor-preview-card .ps-community-editor-preview-meta,
.ps-community-editor-preview-card .ps-community-editor-preview-meta *,
.ps-community-editor-preview-card .ps-community-editor-bio-display,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row * {
  -webkit-text-stroke:0 transparent!important;text-shadow:none!important;
}

/* One aligned, left-anchored member name row, using the same text treatment as chat. */
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-row {
  display:flex!important;align-items:center!important;justify-content:flex-start!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy {
  display:flex!important;flex:1 1 auto!important;align-items:center!important;
  justify-content:flex-start!important;min-width:0!important;margin:0!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy>.community-member-nameplate {
  display:inline-block!important;width:max-content!important;max-width:100%!important;
  margin:0!important;text-align:left!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-style-profile-copy>.ps-community-name-preview-live.color-default.effect-plain,
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy>.community-member-nameplate.color-default.effect-plain,
.ps-community-picker-modal.is-name-style-modal .ps-community-name-chat-meta>.community-chat-author.color-default.effect-plain {
  color:var(--name-solid-color,var(--status-theme-text,#202126))!important;
  -webkit-text-fill-color:var(--name-solid-color,var(--status-theme-text,#202126))!important;
}


/* Stable editor geometry: the settings pane owns its scroll area. */
.ps-community-editor-overlay {
  position:fixed!important;inset:0!important;display:grid!important;place-items:center!important;
  padding:16px!important;overflow:hidden!important;overscroll-behavior:contain!important;
}
.ps-community-editor-v2 {
  display:flex!important;flex-direction:column!important;
  width:min(1150px,calc(100vw - 32px))!important;
  height:min(980px,calc(100dvh - 32px))!important;
  max-height:calc(100dvh - 32px)!important;min-width:0!important;min-height:0!important;
  overflow:hidden!important;overscroll-behavior:contain!important;
}
.ps-community-editor-main {
  display:flex!important;flex:1 1 auto!important;flex-direction:column!important;
  width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;
  overflow:hidden!important;
}
.ps-community-editor-workspace-discord {
  display:grid!important;grid-template-columns:minmax(310px,330px) minmax(0,1fr)!important;
  flex:1 1 auto!important;width:100%!important;min-width:0!important;min-height:0!important;
  overflow:hidden!important;
}
.ps-community-editor-settings-sidebar {
  position:relative!important;align-self:stretch!important;
  width:100%!important;height:100%!important;max-height:100%!important;min-height:0!important;
  min-width:0!important;overflow-x:hidden!important;overflow-y:auto!important;
  overscroll-behavior-y:contain!important;scrollbar-gutter:stable!important;
  scrollbar-width:thin!important;scrollbar-color:transparent transparent!important;
  -webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;
  pointer-events:auto!important;
}
.ps-community-editor-settings-sidebar::-webkit-scrollbar {width:9px!important}
.ps-community-editor-settings-sidebar::-webkit-scrollbar-track {background:transparent!important}
.ps-community-editor-settings-sidebar::-webkit-scrollbar-thumb {
  min-height:36px!important;border:2px solid transparent!important;border-radius:999px!important;
  background:transparent!important;background-clip:padding-box!important;
  transition:background-color 140ms ease!important;
}
.ps-community-editor-settings-sidebar:hover,
.ps-community-editor-settings-sidebar:focus-within {
  scrollbar-color:#59616d transparent!important;
}
.ps-community-editor-settings-sidebar:hover::-webkit-scrollbar-thumb,
.ps-community-editor-settings-sidebar:focus-within::-webkit-scrollbar-thumb,
.ps-community-editor-settings-sidebar::-webkit-scrollbar-thumb:active {
  background:#59616d!important;
}
.ps-community-editor-preview-column {
  min-width:0!important;min-height:0!important;height:100%!important;
  overflow:auto!important;overscroll-behavior:contain!important;
}
.ps-community-editor-theme-picker-anchor {position:relative!important;z-index:12!important;min-width:0!important}
.ps-community-editor-sidebar-color-picker {
  box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important;
}
.ps-community-color-picker-plane {
  width:100%!important;min-width:0!important;height:142px!important;min-height:142px!important;
  box-sizing:border-box!important;border-radius:9px!important;touch-action:none!important;
}
.ps-community-color-picker-hue-wrap,
.ps-community-color-picker-hex {width:100%!important;min-width:0!important;box-sizing:border-box!important}

/* Two proper theme swatches: no wrapped "Color 1 / Color 2" labels. */
.ps-community-editor-theme-stop-list {
  display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
  gap:9px!important;width:100%!important;min-width:0!important;
}
.ps-community-editor-theme-stop {
  display:grid!important;grid-template-columns:36px minmax(0,1fr)!important;
  grid-template-rows:auto auto!important;align-items:center!important;
  gap:3px 9px!important;width:100%!important;min-width:0!important;min-height:62px!important;
  padding:9px!important;box-sizing:border-box!important;text-align:left!important;
}
.ps-community-editor-theme-stop>span:first-child {
  grid-column:1!important;grid-row:1 / 3!important;width:36px!important;height:36px!important;
  min-width:36px!important;border-radius:9px!important;
}
.ps-community-editor-theme-stop>span:nth-child(2) {
  grid-column:2!important;grid-row:1!important;min-width:0!important;
  font-size:11px!important;line-height:1.2!important;white-space:nowrap!important;
}
.ps-community-editor-theme-stop>small {
  grid-column:2!important;grid-row:2!important;min-width:0!important;
  font-size:9px!important;line-height:1.2!important;white-space:nowrap!important;
}

/* Letter-colour palette: eight equal square controls; the pipette is icon-only. */
.ps-community-name-color-style-group .ps-community-name-colors-row {
  display:grid!important;grid-template-columns:repeat(8,minmax(0,1fr))!important;
  align-items:stretch!important;gap:8px!important;width:100%!important;min-width:0!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-custom-picker-root {
  display:block!important;flex:none!important;width:auto!important;height:54px!important;
  min-width:0!important;max-width:none!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-custom-picker-root>.ps-community-name-custom-color {
  display:grid!important;grid-template-columns:1fr!important;place-items:center!important;
  width:100%!important;height:54px!important;min-height:54px!important;margin:0!important;
  padding:0!important;border:1px solid #48505e!important;border-radius:10px!important;
  background:#252a34!important;box-shadow:none!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-copy {display:none!important}
.ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-mark {
  display:grid!important;place-items:center!important;margin:0!important;
}
.ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-preset-grid {display:contents!important}
.ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-preset-swatch {
  display:block!important;width:100%!important;height:54px!important;min-height:54px!important;
  min-width:0!important;margin:0!important;padding:0!important;border-radius:10px!important;
}

/* The chooser keeps its outer option cards; the copy area is plain text, not
   another bordered card nested inside each option. */
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy {
  display:flex!important;flex-direction:column!important;align-items:flex-start!important;
  justify-content:center!important;gap:6px!important;min-width:0!important;width:100%!important;
  padding:0!important;border:0!important;border-radius:0!important;outline:0!important;
  background:transparent!important;box-shadow:none!important;
}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy::before,
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy::after,
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy strong::before,
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy strong::after,
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy small::before,
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy small::after {
  display:none!important;content:none!important;border:0!important;background:transparent!important;box-shadow:none!important;
}
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy strong,
.ps-community-avatar-picker-options>button .ps-community-avatar-choice-copy small {
  display:block!important;width:100%!important;min-width:0!important;margin:0!important;padding:0!important;
  border:0!important;border-radius:0!important;outline:0!important;background:transparent!important;
  box-shadow:none!important;white-space:normal!important;overflow-wrap:break-word!important;
}

/* Move the editable name a few pixels below the avatar edge in both previews. */
.ps-community-editor-preview-name-input {margin:7px 0 4px!important}
.ps-community-name-style-profile-preview .ps-community-name-style-profile-copy {margin-top:8px!important}
.ps-community-profile-live-readonly-body>.ps-community-editor-preview-name-static {margin-top:7px!important}

/* Same foreground for every information field on the profile card. Do not add
   a dark/white outline: choose one contrast colour for the complete gradient. */
.ps-community-editor-preview-card .ps-community-editor-preview-tag,
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading *,
.ps-community-editor-preview-card .ps-community-editor-preview-meta,
.ps-community-editor-preview-card .ps-community-editor-preview-meta *,
.ps-community-editor-preview-card .ps-community-editor-bio-display,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row,
.ps-community-editor-preview-card .ps-community-editor-preview-role-row * {
  color:var(--editor-theme-text,#17191f)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#17191f)!important;
  -webkit-text-stroke:0 transparent!important;text-shadow:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-tag {
  background:color-mix(in srgb,var(--editor-theme-text,#17191f) 10%,transparent)!important;
  border-color:color-mix(in srgb,var(--editor-theme-text,#17191f) 22%,transparent)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-role-row>span {
  color:var(--editor-theme-text,#17191f)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#17191f)!important;
  border-color:color-mix(in srgb,var(--editor-theme-text,#17191f) 30%,transparent)!important;
  background:color-mix(in srgb,var(--editor-theme-text,#17191f) 9%,transparent)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta strong,
.ps-community-editor-preview-card .ps-community-editor-preview-meta span,
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading small {
  color:var(--editor-theme-text,#17191f)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#17191f)!important;
}

/* Discord-style presence marker sits slightly inside the avatar, not outside it. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  right:3px!important;bottom:3px!important;width:24px!important;height:24px!important;
  box-sizing:border-box!important;border:5px solid var(--editor-card,var(--status-theme,#B8BCC4))!important;
  border-radius:50%!important;background:#23a55a!important;outline:0!important;box-shadow:none!important;
}
.ps-community-name-member-avatar>.ps-community-editor-presence-dot {right:0!important;bottom:1px!important}

/* Inset internal scrolling: dragging the sidebar scrollbar no longer closes
   the active colour picker and cannot hand scrolling to the page behind it. */
@media(max-width:760px) {
  .ps-community-editor-overlay {padding:8px!important}
  .ps-community-editor-v2 {width:calc(100vw - 16px)!important;height:calc(100dvh - 16px)!important;max-height:calc(100dvh - 16px)!important}
  .ps-community-editor-workspace-discord {grid-template-columns:minmax(220px,42%) minmax(0,1fr)!important}
  .ps-community-editor-theme-stop-list {grid-template-columns:1fr!important}
  .ps-community-name-color-style-group .ps-community-name-colors-row {gap:5px!important}
  .ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color,
  .ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-preset-swatch {height:46px!important;min-height:46px!important}
}


/* In the name-style picker, the custom swatch is one of the eight equal
   colour controls — never a padded card nested inside the swatch row. */
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker {
  display:block!important;position:relative!important;align-self:stretch!important;
  width:100%!important;height:54px!important;min-width:0!important;min-height:54px!important;
  max-width:none!important;margin:0!important;padding:0!important;gap:0!important;
  border:0!important;border-radius:0!important;background:transparent!important;
  box-shadow:none!important;overflow:visible!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker>.ps-community-name-custom-color {
  position:relative!important;display:grid!important;grid-template-columns:1fr!important;
  place-items:center!important;align-items:center!important;justify-content:center!important;
  gap:0!important;width:100%!important;height:54px!important;min-width:0!important;
  min-height:54px!important;margin:0!important;padding:0!important;overflow:hidden!important;
  border:1px solid #48505e!important;border-radius:10px!important;
  background:#252a34!important;box-shadow:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker>.ps-community-name-custom-color::before {
  display:none!important;content:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-mark {
  display:grid!important;position:static!important;flex:0 0 auto!important;
  place-items:center!important;width:auto!important;height:auto!important;
  min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;
  border:0!important;border-radius:0!important;background:transparent!important;
  color:#d9deed!important;box-shadow:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-copy {
  display:none!important;
}

/* The member-list specimen mirrors chat: avatar followed immediately by name.
   The dot is deliberately absent here; the full profile keeps its presence dot. */
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-row {
  display:flex!important;flex-direction:row!important;align-items:center!important;
  justify-content:flex-start!important;gap:10px!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-avatar {
  display:grid!important;position:relative!important;flex:0 0 40px!important;
  width:40px!important;height:40px!important;margin:0!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-avatar>.ps-community-editor-presence-dot {
  display:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy {
  display:flex!important;flex:0 1 auto!important;flex-direction:row!important;
  align-items:center!important;justify-content:flex-start!important;
  width:auto!important;max-width:calc(100% - 50px)!important;min-width:0!important;
  margin:0!important;padding:0!important;text-align:left!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy>strong.community-member-nameplate {
  display:inline-block!important;align-self:center!important;justify-self:start!important;
  flex:0 1 auto!important;width:max-content!important;max-width:100%!important;min-width:0!important;
  margin:0!important;margin-left:0!important;margin-right:0!important;padding:0!important;
  text-align:left!important;
}

/* Both the profile settings rail and the style-picker columns reveal their
   native scrollbar only while the pointer is over the scroll area. */
@media (min-width:781px) and (hover:hover) and (pointer:fine) {
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview {
    scrollbar-width:thin!important;scrollbar-color:transparent transparent!important;
  }
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection::-webkit-scrollbar,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview::-webkit-scrollbar {
    display:block!important;width:8px!important;
  }
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection::-webkit-scrollbar-track,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview::-webkit-scrollbar-track {
    background:transparent!important;
  }
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection::-webkit-scrollbar-thumb,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview::-webkit-scrollbar-thumb {
    background:transparent!important;border:2px solid transparent!important;
    border-radius:12px!important;background-clip:padding-box!important;
    transition:background-color 140ms ease!important;
  }
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection:hover,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview:hover {
    scrollbar-color:#65708a transparent!important;
  }
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection:hover::-webkit-scrollbar-thumb,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview:hover::-webkit-scrollbar-thumb,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-collection[data-scrollbar-visible="true"]::-webkit-scrollbar-thumb,
  .ps-community-picker-modal.is-name-style-modal .ps-community-picker-preview[data-scrollbar-visible="true"]::-webkit-scrollbar-thumb {
    background:#65708a!important;
  }
}


/* Single-colour custom picker: first row holds all eight swatches; opening the
   pipette adds a full-width second row below them, like the profile-theme picker. */
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row {
  display:grid!important;
  grid-template-columns:repeat(8,minmax(0,1fr))!important;
  grid-template-rows:54px auto!important;
  align-items:stretch!important;
  column-gap:8px!important;
  row-gap:10px!important;
  width:100%!important;
  min-width:0!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker {
  display:contents!important;
  width:auto!important;height:auto!important;min-width:0!important;max-width:none!important;
  margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
  background:transparent!important;box-shadow:none!important;overflow:visible!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker>.ps-community-name-custom-color {
  display:grid!important;
  grid-column:1!important;grid-row:1!important;
  place-items:center!important;
  width:100%!important;height:54px!important;min-height:54px!important;min-width:0!important;
  margin:0!important;padding:0!important;gap:0!important;
  border:1px solid #48505e!important;border-radius:10px!important;
  background:#252a34!important;box-shadow:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker>.ps-community-name-custom-color::before {
  display:none!important;content:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-mark {
  display:grid!important;position:static!important;place-items:center!important;
  width:auto!important;height:auto!important;min-width:0!important;min-height:0!important;
  margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
  background:transparent!important;box-shadow:none!important;color:#d9deed!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row .ps-community-name-custom-color-copy {
  display:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-color-picker>.ps-community-name-custom-picker {
  display:grid!important;position:relative!important;z-index:1!important;
  grid-column:1/-1!important;grid-row:2!important;
  width:100%!important;max-width:none!important;min-width:0!important;
  height:auto!important;min-height:0!important;margin:0!important;
  padding:14px!important;gap:13px!important;
  border:1px solid #353944!important;border-radius:12px!important;
  background:linear-gradient(145deg,#24262e 0%,#1e2027 100%)!important;
  box-shadow:inset 0 1px 0 rgb(255 255 255 / 3%),0 8px 20px rgb(0 0 0 / 13%)!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-preset-grid {
  display:contents!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-color-style-group .ps-community-name-colors-row>.ps-community-name-preset-grid>.ps-community-name-preset-swatch {
  grid-row:1!important;align-self:stretch!important;
  display:block!important;width:100%!important;height:54px!important;min-height:54px!important;
  min-width:0!important;margin:0!important;padding:0!important;border-radius:10px!important;
}
/* The panel behaves like the profile-theme selector and stays fully in document flow. */
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-plane {
  display:block!important;width:100%!important;height:142px!important;min-height:142px!important;
  border-radius:9px!important;touch-action:none!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-hex {
  display:flex!important;align-items:center!important;gap:8px!important;
  width:100%!important;min-width:0!important;min-height:42px!important;
  padding:0 9px!important;border:1px solid #3d424d!important;border-radius:8px!important;
  background:#17191e!important;box-sizing:border-box!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-hex input {
  flex:1 1 auto!important;min-width:0!important;height:36px!important;
  border:0!important;outline:0!important;background:transparent!important;color:#f2f3f5!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-hex button {
  display:grid!important;place-items:center!important;flex:0 0 28px!important;
  width:28px!important;height:28px!important;border:0!important;background:transparent!important;color:#b9c1d1!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-recent {
  display:flex!important;flex-wrap:wrap!important;gap:8px!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-recent button {
  display:block!important;width:26px!important;height:26px!important;flex:0 0 26px!important;
  border:1px solid rgb(255 255 255 / 28%)!important;border-radius:7px!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-actions {
  display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;
  padding-top:10px!important;border-top:1px solid #343740!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-actions button {
  min-height:36px!important;padding:0 14px!important;border:1px solid #3d424d!important;
  border-radius:8px!important;background:#2b2e36!important;color:#dce0e8!important;font-size:11px!important;font-weight:700!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-custom-picker .ps-community-color-picker-actions button:last-child {
  border-color:#5865f2!important;background:#5865f2!important;color:#fff!important;
}

/* A consistent, slightly larger 26px presence marker in all large avatar previews. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot {
  position:absolute!important;right:2px!important;bottom:2px!important;
  width:26px!important;height:26px!important;box-sizing:border-box!important;
  border:5px solid var(--editor-card,var(--status-theme,#B8BCC4))!important;
  border-radius:50%!important;background:#23a55a!important;outline:0!important;box-shadow:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-name-style-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline,
.ps-community-status-profile-preview>.ps-community-status-preview-avatar>.ps-community-editor-presence-dot.is-offline {
  background:#747b86!important;
}

/* Name color belongs to the selected name style; profile contrast belongs to
   descriptive fields. Keep the text input from inheriting a theme override. */
.ps-community-editor-preview-name-input {
  color:var(--name-solid-color,var(--editor-theme-text,#f2f3f5))!important;
  -webkit-text-fill-color:currentColor!important;
  background-color:transparent!important;
  transition:border-color .12s ease!important;
}
.ps-community-editor-preview-name-input:focus {
  background-color:transparent!important;
  box-shadow:none!important;
}
/* 8Bit no longer receives per-font size overrides; the common name scale applies. */
.ps-community-name-style-profile-preview .ps-community-name-style-profile-copy>small,
.ps-community-status-profile-preview .ps-community-status-profile-copy>small {
  color:var(--status-theme-text,#202126)!important;
  -webkit-text-fill-color:var(--status-theme-text,#202126)!important;
  opacity:.86!important;
}
/* The preview reuses the exact dimensions, rounded shell and child geometry
   of the published profile dialog. The card no longer stretches to fill the pane. */
.ps-community-editor-preview-frame {
  display:flex!important;align-items:flex-start!important;justify-content:center!important;
  width:100%!important;min-width:0!important;min-height:100%!important;
  box-sizing:border-box!important;padding:22px 16px!important;
  overflow:auto!important;overscroll-behavior:contain!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  display:flex!important;flex:0 0 auto!important;flex-direction:column!important;
  width:min(458px,calc(100vw - 24px))!important;max-width:458px!important;
  height:min(720px,calc(100dvh - 24px))!important;
  min-height:0!important;max-height:calc(100dvh - 24px)!important;
  margin:0 auto!important;padding:0!important;overflow:hidden!important;
  border:1px solid #363941!important;border-radius:16px!important;
  background:#202126!important;box-shadow:0 24px 65px rgb(0 0 0 / 30%)!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor {
  position:relative!important;z-index:2!important;display:block!important;
  flex:0 0 184px!important;width:100%!important;min-height:184px!important;max-height:184px!important;
  overflow:visible!important;border-radius:15px 15px 0 0!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor>.ps-community-editor-preview-banner {
  position:relative!important;display:block!important;width:100%!important;
  height:184px!important;min-height:184px!important;max-height:184px!important;
  overflow:hidden!important;border-radius:15px 15px 0 0!important;
  background-color:var(--editor-banner-background,#20242d)!important;
  background-repeat:no-repeat!important;background-position:center!important;background-size:cover!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  flex:1 1 auto!important;min-height:0!important;overflow-y:auto!important;
  overscroll-behavior:contain!important;
}
@media(max-width:760px) {
  .ps-community-editor-preview-frame {padding:14px 10px!important}
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width:min(458px,calc(100vw - 36px))!important;
    height:min(720px,calc(100dvh - 36px))!important;
    max-height:calc(100dvh - 36px)!important;
  }
}
/* The warning bar is a real footer, not unstyled content below the workspace. */
.ps-community-editor-savebar {
  position:relative!important;z-index:12!important;
  display:flex!important;align-items:center!important;justify-content:space-between!important;
  gap:16px!important;width:min(720px,calc(100% - 32px))!important;
  min-height:68px!important;box-sizing:border-box!important;
  margin:0 auto 12px!important;padding:11px 14px 11px 18px!important;
  border:1px solid #393d46!important;border-radius:13px!important;
  background:#202126!important;color:#e8eaf0!important;
  box-shadow:0 12px 32px rgb(0 0 0 / 24%)!important;
  font-size:12px!important;font-weight:750!important;
}
.ps-community-editor-savebar>span {flex:1 1 auto!important;min-width:0!important;color:#e8eaf0!important}
.ps-community-editor-savebar>div {display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;flex:0 0 auto!important}
.ps-community-editor-savebar button {
  display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;
  min-width:96px!important;min-height:38px!important;padding:0 13px!important;
  border:1px solid #3d424c!important;border-radius:8px!important;
  font-size:12px!important;font-weight:800!important;cursor:pointer!important;
  transition:background .16s ease,border-color .16s ease,transform .16s ease,box-shadow .16s ease!important;
}
.ps-community-editor-savebar .is-secondary {background:#292c33!important;color:#e7e9ef!important}
.ps-community-editor-savebar .is-secondary:hover:not(:disabled) {background:#343842!important;border-color:#555d6b!important}
.ps-community-editor-savebar .is-primary {background:#5865f2!important;border-color:#5865f2!important;color:#fff!important;box-shadow:0 3px 10px rgb(88 101 242 / 20%)!important}
.ps-community-editor-savebar .is-primary:hover:not(:disabled) {background:#6978ff!important;border-color:#6978ff!important;transform:translateY(-1px)!important}
.ps-community-editor-savebar button:disabled {opacity:.55!important;cursor:not-allowed!important}
@media(max-width:560px) {
  .ps-community-editor-savebar {width:calc(100% - 16px)!important;gap:8px!important;padding:9px!important}
  .ps-community-editor-savebar>span {font-size:11px!important}
  .ps-community-editor-savebar button {min-width:0!important;min-height:36px!important;padding:0 9px!important}
}
/* Premium Discord-style unsaved state: the editor shifts slightly and its
   own footer turns red. Reset restores the last saved snapshot; Save persists it. */
.ps-community-editor-v2 {
  position:relative!important;
  transform:translateX(0) scale(1)!important;
  transition:transform .28s cubic-bezier(.2,.8,.2,1),box-shadow .28s ease!important;
}
.ps-community-editor-v2[data-close-confirming="true"] {
  /* Motion is replayed by requestEditorClose through the Web Animations API. */
}
.ps-community-editor-savebar {
  transition:background .22s ease,border-color .22s ease,box-shadow .22s ease,transform .22s ease!important;
}
.ps-community-editor-savebar.is-close-warning {
  border:1px solid rgba(239,68,78,.82)!important;
  background:linear-gradient(110deg,rgba(159,41,53,.09) 0%,rgba(127,32,44,.055) 100%),#202126!important;
  box-shadow:0 0 0 1px rgb(239 68 78 / 16%),0 0 14px rgb(239 68 78 / 6%),0 12px 34px rgb(0 0 0 / 32%)!important;
  animation:ps-community-unsaved-bar-enter .24s cubic-bezier(.2,.8,.2,1) both!important;
}
.ps-community-editor-savebar.is-close-warning>span {
  color:#ffe4e6!important;
}
.ps-community-editor-savebar.is-close-warning .is-secondary {
  border-color:rgb(248 113 113 / 32%)!important;
  background:rgb(127 29 29 / 10%)!important;
  color:#ffe4e6!important;
}
.ps-community-editor-savebar.is-close-warning .is-primary {
  background:#5865f2!important;
  border-color:#5865f2!important;
  color:#fff!important;
  box-shadow:0 3px 10px rgb(88 101 242 / 24%)!important;
}
.ps-community-editor-savebar.is-close-warning .is-primary:hover:not(:disabled) {
  background:#6978ff!important;
  border-color:#6978ff!important;
  transform:translateY(-1px)!important;
}
@keyframes ps-community-unsaved-bar-enter {
  from {opacity:.7;transform:translateY(8px)}
  to {opacity:1;transform:translateY(0)}
}
@media(max-width:760px) {
  .ps-community-editor-v2[data-close-confirming="true"] {
    /* Same short horizontal nudge on mobile; no resize or persistent offset. */
  }
}


/* Keep the editable input completely stable while it has focus. Display-name
   motion effects belong to rendered names, never to the text-editing control. */
#ps-community-display-name-inline,
#ps-community-display-name-inline:focus,
#ps-community-display-name-inline:focus-visible,
#ps-community-display-name-inline:active {
  appearance:none!important;
  -webkit-appearance:none!important;
  color:var(--name-solid-color,var(--editor-theme-text,#f2f3f5))!important;
  -webkit-text-fill-color:currentColor!important;
  background:transparent!important;
  background-color:transparent!important;
  outline:0!important;
  box-shadow:none!important;
  filter:none!important;
  transform:none!important;
  animation:none!important;
  transition:border-color .12s ease!important;
}

.ps-community-status-profile-preview .ps-community-status-profile-copy>small:empty {
  display:none!important;
}



/* Discord-like account identity: handle, separator and pronouns share one
   baseline. The handle is text, not a disconnected badge. */
.ps-community-editor-preview-identity-line {
  display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:7px!important;
}
.ps-community-editor-preview-identity-line .ps-community-editor-preview-tag {
  display:inline-flex!important;align-items:center!important;flex:0 0 auto!important;
  margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
  background:transparent!important;box-shadow:none!important;text-shadow:none!important;
  color:var(--editor-theme-text,#202126)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#202126)!important;
  font-size:14px!important;font-weight:650!important;line-height:1.35!important;opacity:.9!important;
}
.ps-community-editor-preview-identity-separator {
  display:inline-block!important;flex:0 0 auto!important;
  color:var(--editor-theme-text,#202126)!important;opacity:.62!important;
  font-size:13px!important;line-height:1!important;
}
.ps-community-editor-preview-identity-line .ps-community-editor-preview-pronouns {
  flex:0 1 180px!important;max-width:min(190px,calc(100% - 110px))!important;
  color:var(--editor-theme-text,#202126)!important;
  -webkit-text-fill-color:var(--editor-theme-text,#202126)!important;
}
.ps-community-editor-preview-identity-line .ps-community-editor-preview-pronouns::placeholder {
  color:var(--editor-theme-text,#202126)!important;opacity:.58!important;
}
.ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy>.community-member-nameplate.color-custom-gradient:not(.effect-gradient),
.ps-community-picker-modal.is-name-style-modal .ps-community-name-chat-meta>.community-chat-author.color-custom-gradient:not(.effect-gradient) {
  color:var(--name-solid-color,var(--status-theme-text,#202126))!important;
  -webkit-text-fill-color:var(--name-solid-color,var(--status-theme-text,#202126))!important;
  background:none!important;text-shadow:none!important;-webkit-text-stroke:0 transparent!important;
  filter:none!important;
}
 .ps-community-picker-modal.is-name-style-modal .ps-community-name-member-copy>.community-member-nameplate.is-name-style-8bit {
  color:var(--name-solid-color,var(--status-theme-text,#202126))!important;
  -webkit-text-fill-color:var(--name-solid-color,var(--status-theme-text,#202126))!important;
  background:none!important;filter:none!important;text-shadow:none!important;-webkit-text-stroke:0 transparent!important;
}
 .ps-community-picker-modal.is-name-style-modal .ps-community-name-chat-meta>.community-chat-author.is-name-style-8bit {
  color:var(--name-solid-color,var(--status-theme-text,#FFFFFF))!important;
  -webkit-text-fill-color:var(--name-solid-color,var(--status-theme-text,#FFFFFF))!important;
  background:none!important;filter:none!important;text-shadow:none!important;-webkit-text-stroke:0 transparent!important;
}

/* Profile preview mirrors the public profile composition: larger card,
   full-size avatar overlapping the banner, and the status bubble beside it. */
.ps-community-editor-preview-column {
  display:flex!important;
  align-items:stretch!important;
  justify-content:center!important;
  min-width:0!important;
  min-height:0!important;
  height:100%!important;
  overflow:hidden!important;
}
.ps-community-editor-preview-frame {
  display:grid!important;
  place-items:center!important;
  width:100%!important;
  height:100%!important;
  min-width:0!important;
  min-height:0!important;
  box-sizing:border-box!important;
  padding:0!important;
  overflow:hidden!important;
  overscroll-behavior:none!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  position:relative!important;
  display:flex!important;
  flex:0 0 auto!important;
  flex-direction:column!important;
  width:min(530px,100%)!important;
  min-width:0!important;
  max-width:530px!important;
  height:min(900px,100%)!important;
  min-height:0!important;
  max-height:900px!important;
  margin:0!important;
  padding:0!important;
  transform:none!important;
  overflow:hidden!important;
  box-sizing:border-box!important;
  border-radius:14px!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor {
  position:relative!important;
  z-index:2!important;
  display:block!important;
  flex:0 0 231px!important;
  width:100%!important;
  min-height:231px!important;
  max-height:231px!important;
  overflow:visible!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor>.ps-community-editor-preview-banner {
  position:relative!important;
  display:block!important;
  width:100%!important;
  height:231px!important;
  min-height:231px!important;
  max-height:231px!important;
  overflow:hidden!important;
  border-radius:13px 13px 0 0!important;
  background-color:var(--editor-banner-background,#20242d)!important;
  background-repeat:no-repeat!important;
  background-position:center!important;
  background-size:cover!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  position:relative!important;
  z-index:3!important;
  display:flex!important;
  flex:1 1 auto!important;
  flex-direction:column!important;
  min-width:0!important;
  min-height:0!important;
  padding:42px 32px 24px!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  scrollbar-width:none!important;
  -ms-overflow-style:none!important;
  overscroll-behavior:contain!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body::-webkit-scrollbar {
  display:none!important;
  width:0!important;
  height:0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  position:absolute!important;
  z-index:8!important;
  top:138px!important;
  left:0!important;
  right:0!important;
  display:block!important;
  width:100%!important;
  min-height:142px!important;
  height:142px!important;
  margin:0!important;
  overflow:visible!important;
  pointer-events:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
  position:absolute!important;
  z-index:5!important;
  left:29px!important;
  top:0!important;
  pointer-events:auto!important;
  width:142px!important;
  height:142px!important;
  margin:0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger {
  display:block!important;
  width:142px!important;
  height:142px!important;
  margin:0!important;
  padding:0!important;
  border:0!important;
  border-radius:50%!important;
  background:transparent!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  position:relative!important;
  display:grid!important;
  width:142px!important;
  height:142px!important;
  box-sizing:border-box!important;
  place-items:center!important;
  overflow:visible!important;
  border:8px solid var(--editor-card,#b7d7c3)!important;
  border-radius:50%!important;
  background:#36383f!important;
  color:#fff!important;
  font-size:25px!important;
  font-weight:850!important;
  box-shadow:0 0 0 2px #232428,0 9px 22px rgb(0 0 0 / 36%)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>img {
  position:absolute!important;
  inset:0!important;
  width:100%!important;
  height:100%!important;
  border-radius:50%!important;
  object-fit:cover!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
  position:absolute!important;
  z-index:7!important;
  left:190px!important;
  top:36px!important;
  bottom:auto!important;
  display:flex!important;
  pointer-events:auto!important;
  align-items:center!important;
  gap:7px!important;
  width:max-content!important;
  max-width:calc(100% - 190px)!important;
  min-height:44px!important;
  box-sizing:border-box!important;
  margin:0!important;
  padding:11px 17px!important;
  overflow:visible!important;
  border:1px solid #454850!important;
  border-radius:19px 19px 19px 9px!important;
  background:linear-gradient(180deg,#32343a 0%,#292b30 100%)!important;
  color:#f2f3f5!important;
  font:600 14px/1.35 var(--font-geist-sans),sans-serif!important;
  box-shadow:0 7px 18px rgb(0 0 0 / 38%),inset 0 1px 0 rgb(255 255 255 / 5%)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::before,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::after {
  content:""!important;
  position:absolute!important;
  z-index:0!important;
  border-radius:50%!important;
  background:#2b2d31!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::before {
  left:-10px!important;bottom:1px!important;width:10px!important;height:10px!important;
  box-shadow:0 0 0 2px #232428!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::after {
  left:-17px!important;bottom:-5px!important;width:6px!important;height:6px!important;
  box-shadow:0 0 0 2px #232428!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble-text {
  position:relative!important;
  z-index:1!important;
  display:block!important;
  overflow-wrap:anywhere!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble-edit {
  position:relative!important;
  z-index:1!important;
  flex:0 0 auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-name-input {
  width:max-content!important;
  max-width:100%!important;
  height:38px!important;
  min-height:38px!important;
  margin:0 0 10px!important;
  padding:2px 4px!important;
  font-size:32px!important;
  line-height:1.15!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  display:flex!important;
  flex-wrap:nowrap!important;
  align-items:center!important;
  gap:10px!important;
  width:100%!important;
  min-width:0!important;
  margin:0 0 32px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line .ps-community-editor-preview-pronouns {
  flex:0 1 auto!important;
  min-width:0!important;
  white-space:nowrap!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-tag {
  min-height:30px!important;
  padding:0 11px!important;
  font-size:14px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-pronouns {
  font-size:14px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-role-row {
  min-height:27px!important;
  margin:0 0 43px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about {
  margin:0 0 68px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading {
  margin-bottom:-370px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading>span {
  font-size:15px!important;
  font-weight:750!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading>small {
  font-size:12px!important;
}
.ps-community-editor-preview-card .ps-community-editor-bio-display {
  margin:0!important;
  padding:0!important;
  font-size:19px!important;
  line-height:1.5!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta {
  margin-top:auto!important;
  padding-top:0!important;
}
@media(max-width:760px) {
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width:min(530px,100%)!important;
    height:min(900px,100%)!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
    top:clamp(126px,26.8vw,138px)!important;
    min-height:clamp(108px,26.8vw,142px)!important;
    height:clamp(108px,26.8vw,142px)!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar {
    width:clamp(108px,26.8vw,142px)!important;
    height:clamp(108px,26.8vw,142px)!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
    left:36%!important;
    top:34%!important;
    bottom:auto!important;
    max-width:58%!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
    padding:0 6% 20px!important;
  }
}

/* Final desktop-like composition for the editor preview. The previous
   max-width:760 rules incorrectly treated the editor's narrow viewport as
   a phone layout, squeezing the sidebar and shifting the avatar off-card. */
@media(max-width:760px) {
  .ps-community-editor-workspace-discord {
    grid-template-columns:minmax(220px,275px) minmax(0,1fr)!important;
  }
  .ps-community-editor-preview-column {
    min-width:0!important;
    overflow:hidden!important;
  }
  .ps-community-editor-preview-frame {
    display:grid!important;
    place-items:center!important;
    width:100%!important;
    height:100%!important;
    min-width:0!important;
    min-height:0!important;
    padding:0 10px!important;
    overflow:hidden!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width:min(530px,100%)!important;
    max-width:530px!important;
    height:min(900px,100%)!important;
    max-height:900px!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
    padding:0 32px 24px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
    position:relative!important;
    top:auto!important;
    flex:0 0 142px!important;
    width:calc(100% + 64px)!important;
    min-height:142px!important;
    height:142px!important;
    margin:-77px -32px 22px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
    left:29px!important;
    top:0!important;
    width:142px!important;
    height:142px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar {
    width:142px!important;
    height:142px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
    left:190px!important;
    top:auto!important;
    bottom:49px!important;
    max-width:calc(100% - 190px)!important;
  }
}

/* Definitive profile composition — avatar/status are anchored to the banner,
   never laid out as content inside the bio/name column. */
.ps-community-editor-workspace-discord {
  grid-template-columns:minmax(310px,34%) minmax(0,1fr)!important;
}
.ps-community-editor-preview-column {
  display:flex!important;
  align-items:stretch!important;
  justify-content:center!important;
  min-width:0!important;
  min-height:0!important;
  height:100%!important;
  overflow:hidden!important;
}
.ps-community-editor-preview-frame {
  display:grid!important;
  place-items:center!important;
  width:100%!important;
  height:100%!important;
  min-width:0!important;
  min-height:0!important;
  box-sizing:border-box!important;
  padding:0 22px!important;
  overflow:hidden!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  position:relative!important;
  display:flex!important;
  flex:0 1 auto!important;
  flex-direction:column!important;
  width:min(530px,calc(100% - 40px))!important;
  min-width:0!important;
  max-width:530px!important;
  height:min(900px,100%)!important;
  min-height:0!important;
  max-height:900px!important;
  margin:0 auto!important;
  padding:0!important;
  transform:none!important;
  overflow:hidden!important;
  box-sizing:border-box!important;
  border-radius:14px!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor {
  position:relative!important;
  z-index:4!important;
  display:block!important;
  flex:0 0 231px!important;
  width:100%!important;
  min-height:231px!important;
  max-height:231px!important;
  overflow:visible!important;
  border-radius:14px 14px 0 0!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor>.ps-community-editor-preview-banner {
  position:relative!important;
  display:block!important;
  width:100%!important;
  height:231px!important;
  min-height:231px!important;
  max-height:231px!important;
  overflow:hidden!important;
  border-radius:13px 13px 0 0!important;
  background-color:var(--editor-banner-background,#20242d)!important;
  background-repeat:no-repeat!important;
  background-position:center!important;
  background-size:cover!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  position:absolute!important;
  z-index:8!important;
  left:26px!important;
  right:30px!important;
  bottom:-77px!important;
  display:block!important;
  width:auto!important;
  min-height:142px!important;
  height:142px!important;
  margin:0!important;
  overflow:visible!important;
  pointer-events:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
  position:absolute!important;
  z-index:5!important;
  left:0!important;
  top:0!important;
  width:142px!important;
  height:142px!important;
  margin:0!important;
  pointer-events:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger {
  display:block!important;
  width:142px!important;
  height:142px!important;
  margin:0!important;
  padding:0!important;
  border:0!important;
  border-radius:50%!important;
  background:transparent!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  position:relative!important;
  display:grid!important;
  width:142px!important;
  height:142px!important;
  box-sizing:border-box!important;
  place-items:center!important;
  overflow:visible!important;
  border:8px solid var(--editor-card,#b7d7c3)!important;
  border-radius:50%!important;
  background:#36383f!important;
  color:#fff!important;
  font-size:25px!important;
  font-weight:850!important;
  box-shadow:0 0 0 2px #232428,0 9px 22px rgb(0 0 0 / 36%)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>img {
  position:absolute!important;
  inset:0!important;
  width:100%!important;
  height:100%!important;
  border-radius:50%!important;
  object-fit:cover!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
  position:absolute!important;
  z-index:9!important;
  left:164px!important;
  top:36px!important;
  bottom:auto!important;
  display:flex!important;
  align-items:center!important;
  gap:7px!important;
  width:max-content!important;
  max-width:calc(100% - 164px)!important;
  min-height:44px!important;
  box-sizing:border-box!important;
  margin:0!important;
  padding:11px 17px!important;
  overflow:visible!important;
  border:1px solid #454850!important;
  border-radius:19px 19px 19px 9px!important;
  background:linear-gradient(180deg,#32343a 0%,#292b30 100%)!important;
  color:#f2f3f5!important;
  font:600 14px/1.35 var(--font-geist-sans),sans-serif!important;
  box-shadow:0 7px 18px rgb(0 0 0 / 38%),inset 0 1px 0 rgb(255 255 255 / 5%)!important;
  pointer-events:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::before,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::after {
  content:""!important;
  position:absolute!important;
  z-index:0!important;
  border-radius:50%!important;
  background:#2b2d31!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::before {
  left:-10px!important;bottom:1px!important;width:10px!important;height:10px!important;
  box-shadow:0 0 0 2px #232428!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble::after {
  left:-17px!important;bottom:-5px!important;width:6px!important;height:6px!important;
  box-shadow:0 0 0 2px #232428!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble-text {
  position:relative!important;z-index:1!important;display:block!important;
  overflow-wrap:anywhere!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble-edit {
  position:relative!important;z-index:1!important;flex:0 0 auto!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  position:relative!important;
  z-index:2!important;
  display:flex!important;
  flex:1 1 auto!important;
  flex-direction:column!important;
  min-width:0!important;
  min-height:0!important;
  padding:82px 32px 24px!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  scrollbar-width:none!important;
  -ms-overflow-style:none!important;
  overscroll-behavior:contain!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body::-webkit-scrollbar {
  display:none!important;width:0!important;height:0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-name-input {
  width:max-content!important;
  max-width:100%!important;
  height:38px!important;
  min-height:38px!important;
  margin:0 0 10px!important;
  padding:2px 4px!important;
  font-size:32px!important;
  line-height:1.15!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  display:flex!important;flex-wrap:wrap!important;align-items:center!important;
  gap:10px!important;width:100%!important;min-width:0!important;margin:0 0 32px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line .ps-community-editor-preview-pronouns {
  flex:0 1 220px!important;min-width:0!important;white-space:normal!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-role-row {
  min-height:27px!important;margin:0 0 43px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about {margin:0 0 68px!important}
.ps-community-editor-preview-card .ps-community-editor-preview-about-heading {margin-bottom:20px!important}
.ps-community-editor-preview-card .ps-community-editor-bio-display {
  margin:0!important;padding:0!important;font-size:19px!important;line-height:1.5!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta {margin-top:auto!important;padding-top:0!important}
@media(max-width:900px) {
  .ps-community-editor-workspace-discord {grid-template-columns:minmax(280px,38%) minmax(0,1fr)!important}
  .ps-community-editor-preview-frame {padding:0 12px!important}
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width:min(530px,calc(100% - 20px))!important;max-width:530px!important;height:min(900px,100%)!important;
  }
}
@media(max-width:620px) {
  .ps-community-editor-workspace-discord {
    grid-template-columns:minmax(0,1fr)!important;
    grid-template-rows:minmax(190px,auto) minmax(0,1fr)!important;
    overflow:auto!important;
  }
  .ps-community-editor-settings-sidebar {height:auto!important;max-height:34vh!important}
  .ps-community-editor-preview-column {min-height:650px!important}
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width:min(530px,calc(100% - 16px))!important;height:min(900px,100%)!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
    padding:82px 24px 24px!important;
  }
}

/* Match the public profile's actual 572 × 900 composition.
   The preview pane scrolls independently instead of shrinking the card. */
.ps-community-editor-preview-column {
  min-width:0!important;
  min-height:0!important;
  overflow:hidden!important;
}
.ps-community-editor-preview-frame {
  display:flex!important;
  align-items:flex-start!important;
  justify-content:center!important;
  width:100%!important;
  height:100%!important;
  min-width:0!important;
  min-height:0!important;
  box-sizing:border-box!important;
  padding:16px 12px 24px!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  overscroll-behavior:contain!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  display:flex!important;
  flex:0 0 572px!important;
  width:572px!important;
  min-width:572px!important;
  max-width:572px!important;
  height:900px!important;
  min-height:900px!important;
  max-height:none!important;
  margin:0 auto!important;
  transform:none!important;
  box-sizing:border-box!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  left:32px!important;
  right:32px!important;
  bottom:-77px!important;
  width:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  width:142px!important;
  min-width:142px!important;
  height:142px!important;
  min-height:142px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
  left:164px!important;
  top:36px!important;
  width:max-content!important;
  min-width:178px!important;
  max-width:calc(100% - 164px)!important;
  min-height:44px!important;
  padding:11px 17px!important;
  white-space:nowrap!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble-text {
  display:inline-block!important;
  width:auto!important;
  max-width:none!important;
  min-width:0!important;
  overflow:visible!important;
  white-space:nowrap!important;
  text-overflow:clip!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  padding:82px 32px 24px!important;
  overflow:visible!important;
}
@media(max-width:900px) {
  .ps-community-editor-preview-frame {
    padding:12px 10px 20px!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    flex-basis:572px!important;
    width:572px!important;
    min-width:572px!important;
    max-width:572px!important;
    height:900px!important;
    min-height:900px!important;
  }
}
@media(max-width:620px) {
  .ps-community-editor-preview-frame {
    justify-content:flex-start!important;
    padding:10px!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    flex-basis:572px!important;
    width:572px!important;
    min-width:572px!important;
    max-width:572px!important;
    height:900px!important;
    min-height:900px!important;
  }
}

/* The preview frame must occupy the entire right grid column.
   Previously it collapsed to a narrow intrinsic width, clipping the fixed
   572px profile card at the left edge. */
.ps-community-editor-preview-column {
  display:flex!important;
  flex:1 1 0%!important;
  width:100%!important;
  max-width:none!important;
  min-width:0!important;
  min-height:0!important;
  align-items:stretch!important;
  justify-content:stretch!important;
  overflow:hidden!important;
}
.ps-community-editor-preview-frame {
  display:flex!important;
  flex:1 1 0%!important;
  align-self:stretch!important;
  width:100%!important;
  min-width:0!important;
  max-width:none!important;
  height:100%!important;
  box-sizing:border-box!important;
  align-items:flex-start!important;
  justify-content:center!important;
  padding:16px 12px 24px!important;
  overflow-x:auto!important;
  overflow-y:auto!important;
  overscroll-behavior:contain!important;
  scrollbar-gutter:stable!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  flex:0 0 572px!important;
  width:572px!important;
  min-width:572px!important;
  max-width:572px!important;
  height:900px!important;
  min-height:900px!important;
  max-height:none!important;
  margin:0 auto!important;
}
@media(max-width:620px) {
  .ps-community-editor-preview-frame {
    justify-content:flex-start!important;
  }
}

/* FINAL: match the compact green reference profile composition.
   Desktop proportions: 420 × 720 CSS px, 184px banner and 116px avatar. */
.ps-community-editor-workspace-discord {
  grid-template-columns:310px minmax(0,1fr)!important;
}
.ps-community-editor-preview-column {
  display:flex!important;
  flex:1 1 0!important;
  width:100%!important;
  min-width:0!important;
  min-height:0!important;
  align-items:flex-start!important;
  justify-content:center!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  padding:14px 24px 4px!important;
  overscroll-behavior:contain!important;
}
.ps-community-editor-preview-frame {
  display:flex!important;
  flex:0 1 420px!important;
  width:min(420px,100%)!important;
  min-width:0!important;
  max-width:420px!important;
  height:auto!important;
  min-height:0!important;
  box-sizing:border-box!important;
  align-items:flex-start!important;
  justify-content:center!important;
  margin:0 auto!important;
  padding:0!important;
  overflow:visible!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  position:relative!important;
  display:flex!important;
  flex:0 0 420px!important;
  flex-direction:column!important;
  width:420px!important;
  min-width:0!important;
  max-width:420px!important;
  height:720px!important;
  min-height:720px!important;
  max-height:720px!important;
  margin:0 auto!important;
  padding:0!important;
  transform:none!important;
  overflow:hidden!important;
  box-sizing:border-box!important;
  border-radius:14px!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor {
  position:relative!important;
  z-index:2!important;
  display:block!important;
  flex:0 0 184px!important;
  width:100%!important;
  min-height:184px!important;
  max-height:184px!important;
  overflow:visible!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor>.ps-community-editor-preview-banner {
  width:100%!important;
  height:184px!important;
  min-height:184px!important;
  max-height:184px!important;
  border-radius:13px 13px 0 0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  position:absolute!important;
  z-index:8!important;
  top:104px!important;
  left:0!important;
  right:0!important;
  width:100%!important;
  height:100px!important;
  min-height:100px!important;
  margin:0!important;
  overflow:visible!important;
  pointer-events:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
  position:absolute!important;
  left:22px!important;
  top:0!important;
  width:100px!important;
  height:100px!important;
  pointer-events:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  width:100px!important;
  height:100px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
  position:absolute!important;
  left:132px!important;
  top:25px!important;
  bottom:auto!important;
  width:max-content!important;
  max-width:calc(100% - 144px)!important;
  min-height:40px!important;
  padding:9px 14px!important;
  white-space:nowrap!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble-text {
  display:inline-block!important;
  max-width:none!important;
  overflow:visible!important;
  white-space:nowrap!important;
  overflow-wrap:normal!important;
  text-overflow:clip!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  position:relative!important;
  z-index:1!important;
  display:flex!important;
  flex:1 1 auto!important;
  flex-direction:column!important;
  min-width:0!important;
  min-height:0!important;
  padding:72px 32px 24px!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  scrollbar-width:none!important;
  background:var(--editor-theme-gradient,#B8BCC4)!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body::-webkit-scrollbar {
  display:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-name-input {
  margin-bottom:6px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  flex-wrap:nowrap!important;
  gap:10px!important;
  margin-bottom:26px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-role-row {
  margin-bottom:26px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about {
  margin-bottom:48px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta {
  margin-top:auto!important;
}
@media(max-width:980px) and (min-width:761px) {
  .ps-community-editor-workspace-discord {
    grid-template-columns:280px minmax(0,1fr)!important;
  }
  .ps-community-editor-preview-column {
    padding-inline:16px!important;
  }
}
@media(max-width:760px) {
  .ps-community-editor-preview-column {
    overflow:visible!important;
    padding:0!important;
  }
  .ps-community-editor-preview-frame {
    width:100%!important;
    max-width:none!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    flex:0 1 458px!important;
    width:min(458px,100%)!important;
    max-width:100%!important;
    height:650px!important;
    min-height:650px!important;
    max-height:none!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor,
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-banner-anchor>.ps-community-editor-preview-banner {
    flex-basis:160px!important;
    height:160px!important;
    min-height:160px!important;
    max-height:160px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
    top:94px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
    left:18px!important;
    width:96px!important;
    min-width:96px!important;
    height:96px!important;
    min-height:96px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar {
    width:84px!important;
    height:84px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
    left:110px!important;
    top:22px!important;
    max-width:calc(100% - 140px)!important;
    min-height:38px!important;
    padding:8px 11px!important;
    font-size:12px!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
    padding:60px 18px 20px!important;
  }
}
/* Align the preview card with the red guide under the editor header. */
@media(min-width:761px) {
  .ps-community-editor-preview-frame {
    margin-top:-230px!important;
  }
}
/* Final profile details pass: avatar, attached status, theme ring and member date. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  top:98px!important;
  height:116px!important;
  min-height:116px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
  left:22px!important;
  top:0!important;
  width:116px!important;
  min-width:116px!important;
  height:116px!important;
  min-height:116px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  width:116px!important;
  min-width:116px!important;
  height:116px!important;
  min-height:116px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  border:7px solid var(--editor-card,#B8BCC4)!important;
  border-color:var(--editor-card,#B8BCC4)!important;
  box-shadow:0 0 0 2px var(--editor-card,#B8BCC4),0 7px 18px #0006!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot {
  border-color:var(--editor-card,#B8BCC4)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
  left:150px!important;
  top:25px!important;
  max-width:calc(100% - 162px)!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  padding:36px 32px 26px!important;
  overflow-y:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about {
  margin-bottom:0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta {
  display:flex!important;
  flex-direction:column!important;
  gap:7px!important;
  flex:0 0 auto!important;
  margin-top:34px!important;
  padding-top:0!important;
  min-height:42px!important;
  visibility:visible!important;
  opacity:1!important;
}
@media(max-width:760px) {
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
    top:112px!important;
    height:96px!important;
    min-height:96px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar {
    width:84px!important;
    height:84px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
    left:122px!important;
    top:22px!important;
    max-width:calc(100% - 134px)!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
    padding:30px 18px 20px!important;
  }
}
/* Match the public profile reference: avatar, name, identity, bio and join date. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  top:136px!important;
  left:0!important;
  right:0!important;
  width:100%!important;
  height:110px!important;
  min-height:110px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
  left:22px!important;
  top:-11px!important;
  width:110px!important;
  min-width:110px!important;
  height:110px!important;
  min-height:110px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  width:110px!important;
  min-width:110px!important;
  height:110px!important;
  min-height:110px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar {
  box-sizing:border-box!important;
  border:6px solid var(--editor-card,#DDF8F3)!important;
  box-shadow:0 0 0 2px var(--editor-card,#DDF8F3),0 7px 18px #0006!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar>.ps-community-editor-presence-dot {
  border-color:var(--editor-card,#DDF8F3)!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
  left:149px!important;
  top:23.5px!important;
  bottom:auto!important;
  width:max-content!important;
  min-width:146px!important;
  max-width:calc(100% - 154px)!important;
}
.ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
  padding:71px 32px 26px!important;
  overflow-y:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-name-input {
  display:block!important;
  position:relative!important;
  margin:0 0 7px -8px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  display:flex!important;
  align-items:center!important;
  flex-wrap:wrap!important;
  gap:10px!important;
  margin:0 0 26px -16px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-role-row {
  margin:0 0 34px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-about {
  margin:0!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-meta {
  display:flex!important;
  flex-direction:column!important;
  gap:7px!important;
  flex:0 0 auto!important;
  margin-top:48px!important;
  padding:0!important;
  min-height:42px!important;
  visibility:visible!important;
  opacity:1!important;
}
@media(max-width:760px) {
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
    top:119px!important;
    height:88px!important;
    min-height:88px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-anchor {
    top:-11px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-trigger,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar {
    width:88px!important;
    min-width:88px!important;
    height:84px!important;
    min-height:84px!important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row>.ps-community-note-bubble {
    left:122px!important;
    top:16px!important;
    min-width:0!important;
    max-width:calc(100% - 120px)!important;
  }
  .ps-community-editor-preview-frame>.ps-community-profile-dialog.ps-community-profile-live-card>.ps-community-editor-preview-body {
    padding:91px 18px 20px!important;
  }
}

/* Final theme swatches: compact two-card layout matching the supplied reference. */
.ps-community-editor-theme-stop-list {
  display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
  gap:8px!important;width:100%!important;min-width:0!important;
}
.ps-community-editor-theme-stop {
  display:grid!important;grid-template-columns:29px minmax(0,1fr)!important;
  grid-template-rows:1fr 1fr!important;align-items:center!important;
  column-gap:7px!important;row-gap:1px!important;width:100%!important;min-width:0!important;
  min-height:52px!important;padding:6px 7px!important;box-sizing:border-box!important;
  border:1px solid #3b3e47!important;border-radius:8px!important;
  background:#292a30!important;color:#f2f3f5!important;text-align:left!important;box-shadow:none!important;
}
.ps-community-editor-theme-stop.is-active {
  border-color:#858da1!important;box-shadow:0 0 0 1px #858da1!important;
}
.ps-community-editor-theme-stop>span:first-child {
  grid-column:1!important;grid-row:1 / 3!important;width:29px!important;height:29px!important;
  min-width:29px!important;border-radius:7px!important;
}
.ps-community-editor-theme-stop>span:nth-child(2) {
  grid-column:2!important;grid-row:1!important;min-width:0!important;align-self:end!important;
  color:#f3f4f6!important;font-size:9px!important;font-weight:700!important;
  line-height:1.15!important;white-space:nowrap!important;
}
.ps-community-editor-theme-stop>small {
  grid-column:2!important;grid-row:2!important;min-width:0!important;align-self:start!important;
  color:#aeb2bd!important;font-size:8px!important;line-height:1.15!important;white-space:nowrap!important;
}



/* Preview scrollbar uses the same hover-only treatment as community channels.
   Its custom thumb is synchronized with the profile body's native scrollTop. */
.ps-community-editor-preview-frame
  > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card
  > .ps-community-editor-preview-body {
  overflow-x:hidden!important;
  overflow-y:auto!important;
  scrollbar-width:none!important;
  scrollbar-color:transparent transparent!important;
  -ms-overflow-style:none!important;
}
.ps-community-editor-preview-frame
  > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card
  > .ps-community-editor-preview-body::-webkit-scrollbar {
  display:none!important;
  width:0!important;
  height:0!important;
}
.ps-community-editor-preview-column {
  position:relative!important;
}
.ps-community-preview-scrollbar {
  position:absolute!important;
  z-index:24!important;
  top:12%!important;
  right:12px!important;
  bottom:12%!important;
  width:8px!important;
  display:none;
  border:0!important;
  border-radius:999px!important;
  background:transparent!important;
  opacity:0!important;
  pointer-events:none!important;
  touch-action:none!important;
  cursor:pointer!important;
  transition:opacity .14s ease!important;
}
.ps-community-editor-preview-column:hover > .ps-community-preview-scrollbar,
.ps-community-preview-scrollbar:focus-visible {
  opacity:1!important;
  pointer-events:auto!important;
}
.ps-community-preview-scrollbar-thumb {
  position:absolute!important;
  top:0;
  left:1px!important;
  width:6px!important;
  min-height:30px!important;
  border:1px solid transparent!important;
  border-radius:999px!important;
  background:#555b65!important;
  background-clip:padding-box!important;
  transition:background-color .14s ease!important;
  cursor:grab!important;
}
.ps-community-preview-scrollbar-thumb:hover {
  background:#737b87!important;
}
.ps-community-preview-scrollbar:active .ps-community-preview-scrollbar-thumb {
  background:#737b87!important;
  cursor:grabbing!important;
}
@media(prefers-reduced-motion:reduce) {
  .ps-community-preview-scrollbar,
  .ps-community-preview-scrollbar-thumb {
    transition:none!important;
  }
}
/* Discord-style editor save notice: overlay the right preview pane instead
   of reserving a full-width footer row beneath the workspace. */
.ps-community-editor-main {
  position:relative!important;
}
.ps-community-editor-savebar {
  position:absolute!important;
  z-index:30!important;
  left:calc(220px + 16px)!important;
  right:16px!important;
  bottom:16px!important;
  width:auto!important;
  max-width:none!important;
  min-height:58px!important;
  margin:0!important;
  padding:9px 12px 9px 18px!important;
  border:1px solid #34363d!important;
  border-radius:9px!important;
  background:#18191c!important;
  box-shadow:0 8px 24px rgb(0 0 0 / 32%)!important;
  font-size:12px!important;
}
.ps-community-editor-savebar>span {
  color:#dbdee1!important;
  font-size:12px!important;
  font-weight:650!important;
}
.ps-community-editor-savebar button {
  min-height:38px!important;
  border-radius:8px!important;
}
@media(max-width:980px) and (min-width:761px) {
  .ps-community-editor-savebar { left:calc(208px + 12px)!important;right:12px!important; }
}
@media(max-width:760px) {
  .ps-community-editor-savebar {
    left:10px!important;right:10px!important;bottom:10px!important;
    gap:8px!important;width:auto!important;
  }
}
/* Discord-style editor shell: size the dialog to the actual workspace.
   The old fixed 980px shell left an empty panel below the two editor columns. */
.ps-community-editor-overlay {
  place-items:start center!important;
  padding:16px!important;
}
.ps-community-editor-v2 {
  display:flex!important;
  flex-direction:column!important;
  height:auto!important;
  max-height:calc(100dvh - 32px)!important;
  min-height:0!important;
  overflow:hidden!important;
}
.ps-community-editor-main {
  position:relative!important;
  display:flex!important;
  flex:0 1 auto!important;
  flex-direction:column!important;
  width:100%!important;
  height:auto!important;
  min-width:0!important;
  min-height:0!important;
  margin:0!important;
  padding:0!important;
  overflow:hidden!important;
}
.ps-community-editor-header {
  flex:0 0 auto!important;
  margin:0!important;
  border:0!important;
  border-bottom:0!important;
  box-shadow:none!important;
}
.ps-community-editor-workspace-discord {
  display:grid!important;
  grid-template-columns:310px minmax(0,1fr)!important;
  flex:0 1 auto!important;
  align-self:stretch!important;
  width:100%!important;
  height:auto!important;
  min-width:0!important;
  min-height:0!important;
  margin:0!important;
  border-top:0!important;
  box-shadow:none!important;
  overflow:hidden!important;
}
.ps-community-editor-settings-sidebar {
  align-self:stretch!important;
  width:100%!important;
  height:auto!important;
  max-height:calc(100dvh - 120px)!important;
  min-width:0!important;
  min-height:0!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
}
.ps-community-editor-preview-column {
  align-self:stretch!important;
  width:100%!important;
  height:auto!important;
  min-width:0!important;
  min-height:0!important;
  padding:104px 22px 0!important;
  box-sizing:border-box!important;
  overflow-x:hidden!important;
  overflow-y:visible!important;
}
@media(max-width:980px) and (min-width:761px) {
  .ps-community-editor-workspace-discord {
    grid-template-columns:280px minmax(0,1fr)!important;
  }
}
@media(max-width:760px) {
  .ps-community-editor-overlay {padding:8px!important;}
  .ps-community-editor-v2 {width:calc(100vw - 16px)!important;max-height:calc(100dvh - 16px)!important;}
  .ps-community-editor-workspace-discord {grid-template-columns:minmax(0,1fr)!important;}
  .ps-community-editor-settings-sidebar {max-height:34vh!important;}
  .ps-community-editor-preview-column {overflow:visible!important;}
}
/* Save notice sits on the blue guide at the bottom-right of the preview pane. */
.ps-community-editor-savebar {
  position:absolute!important;
  z-index:30!important;
  left:auto!important;
  right:32px!important;
  bottom:12px!important;
  width:min(420px,calc(100% - 32px))!important;
  max-width:420px!important;
  display:flex!important;
  align-items:center!important;
  justify-content:space-between!important;
  gap:14px!important;
  width:min(420px,calc(100% - 32px))!important;
  max-width:420px!important;
  min-height:60px!important;
  box-sizing:border-box!important;
  margin:0!important;
  padding:9px 14px 9px 18px!important;
  border:1px solid #34363d!important;
  border-radius:9px!important;
  background:#18191c!important;
  color:#dbdee1!important;
  box-shadow:0 8px 24px rgb(0 0 0 / 32%)!important;
  font-size:12px!important;
}
.ps-community-editor-savebar>span {
  flex:1 1 auto!important;
  min-width:0!important;
  color:#dbdee1!important;
  font-size:12px!important;
  font-weight:650!important;
}
.ps-community-editor-savebar>div {
  display:flex!important;
  flex:0 0 auto!important;
  align-items:center!important;
  justify-content:flex-end!important;
  gap:8px!important;
}
.ps-community-editor-savebar button {
  min-height:40px!important;
  border-radius:8px!important;
}
@media(max-width:980px) and (min-width:761px) {
  .ps-community-editor-workspace-discord {
    grid-template-columns:280px minmax(0,1fr)!important;
  }
  .ps-community-editor-savebar {
    left:auto!important;right:32px!important;bottom:12px!important;
    width:min(420px,calc(100% - 32px))!important;
  }
}
@media(max-width:760px) {
  .ps-community-editor-overlay {place-items:start center!important;padding:8px!important;}
  .ps-community-editor-v2 {height:calc(100dvh - 16px)!important;max-height:calc(100dvh - 16px)!important;}
  .ps-community-editor-workspace-discord {grid-template-columns:minmax(0,1fr)!important;}
  .ps-community-editor-preview-column {padding:10px 10px 96px!important;}
  .ps-community-editor-savebar {
    left:auto!important;right:10px!important;bottom:16px!important;
    width:min(420px,calc(100% - 20px))!important;
    min-height:56px!important;padding:8px!important;gap:8px!important;
  }
  .ps-community-editor-savebar>span {font-size:10px!important}
  .ps-community-editor-savebar button {min-width:0!important;padding-inline:9px!important}
}

/* Extend the editor workspace to the bottom edge of the existing dialog.
   The profile preview card itself keeps its current size and styling. */
.ps-community-editor-main {
  display:flex!important;
  flex:1 1 auto!important;
  height:auto!important;
  min-height:0!important;
}
.ps-community-editor-workspace-discord {
  flex:1 1 auto!important;
  min-height:0!important;
}


/* Compact the profile preview vertically so its full top and bottom fit
   inside the editor pane, while preserving its width and internal design. */
.ps-community-editor-preview-frame
  > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
  transform:translateY(37px) scaleY(.92)!important;
  transform-origin:top center!important;
}


/* Anchor the save notice to the lower-right blue guide, in the empty footer band.
   Fixed positioning avoids transformed preview ancestors shifting the bar upward. */
.ps-community-editor-savebar {
  position:fixed!important;
  z-index:10050!important;
  left:auto!important;
  right:max(0px,calc((100vw - 1150px)/2 - 564px))!important;
  bottom:max(0px,calc((100vh - 995px)/2 - 8px))!important;
  width:min(490px,calc(100vw - 40px))!important;
  max-width:490px!important;
  transform:translateX(-174px)!important;
}
@media(max-width:760px) {
  .ps-community-editor-savebar {
    right:10px!important;
    bottom:12px!important;
    width:calc(100vw - 20px)!important;
    max-width:none!important;
    transform:none!important;
  }
}

/* Keep the poster picker on its own body portal and conceal the profile-editor frame underneath. */
.ps-community-banner-picker-overlay{
  z-index:10110!important;
  background:rgb(4 6 9 / 72%)!important;
  backdrop-filter:blur(9px)!important;
  -webkit-backdrop-filter:blur(9px)!important;
}
.ps-community-poster-collection-overlay{
  z-index:10120!important;
  background:rgb(4 6 9 / 52%)!important;
  /* Avoid repainting a full-screen backdrop blur while the inner grid scrolls. */
  backdrop-filter:none!important;
  -webkit-backdrop-filter:none!important;
}
/* Poster collection: compact GIF-picker layout inspired by the supplied reference. */
.ps-community-avatar-picker-modal.ps-community-poster-collection-modal{
  display:flex!important;
  flex-direction:column!important;
  width:min(600px,calc(100vw - 32px))!important;
  max-width:600px!important;
  max-height:min(90vh,900px)!important;
  min-height:0!important;
  border-color:#30323a!important;
  border-radius:16px!important;
  background:#111216!important;
  box-shadow:0 28px 90px rgb(0 0 0 / 72%)!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-collection-header{
  flex:0 0 auto!important;
  align-items:center!important;
  padding:26px 28px 18px!important;
  border:0!important;
}
.ps-community-poster-collection-header h2{
  color:#f1f2f5!important;
  font-size:23px!important;
  font-weight:760!important;
  letter-spacing:-.035em!important;
}
.ps-community-poster-collection-header p{
  margin-top:4px!important;
  color:#9ea3ad!important;
  font-size:12px!important;
}
.ps-community-poster-header-actions{
  display:flex!important;
  align-items:center!important;
  gap:10px!important;
}
.ps-community-poster-header-actions>button{
  display:inline-flex!important;
  align-items:center!important;
  justify-content:center!important;
  gap:7px!important;
}
.ps-community-poster-header-actions>button:first-child:not(:last-child){
  min-height:34px!important;
  padding:0 11px!important;
  border:1px solid #3d4656!important;
  border-radius:8px!important;
  background:#202630!important;
  color:#e6eaf1!important;
  font-size:11px!important;
  font-weight:700!important;
}
.ps-community-poster-header-actions>button:last-child{
  display:grid!important;
  flex:0 0 34px!important;
  width:34px!important;
  height:34px!important;
  place-items:center!important;
  padding:0!important;
  border:1px solid #15171b!important;
  border-radius:7px!important;
  background:#fff!important;
  background-color:#fff!important;
  color:#111318!important;
  opacity:1!important;
  box-shadow:none!important;
}
.ps-community-poster-header-actions>button:last-child:hover,
.ps-community-poster-header-actions>button:last-child:focus-visible,
.ps-community-poster-header-actions>button:last-child:active{
  border:1px solid #15171b!important;
  background:#fff!important;
  background-color:#fff!important;
  color:#111318!important;
  opacity:1!important;
  box-shadow:none!important;
}
.ps-community-poster-header-actions>button:last-child svg{
  color:#111318!important;
  stroke:#111318!important;
  opacity:1!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-admin-panel{
  flex:0 0 auto!important;
  margin:0 20px 12px!important;
  padding:12px!important;
  border-color:#363b48!important;
  background:#1b1e26!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-admin-panel .ps-community-poster-admin-fields{
  display:grid!important;
  grid-template-columns:minmax(0,1fr) auto auto!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-admin-panel .ps-community-poster-admin-fields input[type=text]{
  min-width:0!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-grid{
  flex:1 1 auto!important;
  min-height:0!important;
  max-height:none!important;
  grid-template-columns:repeat(2,minmax(0,1fr))!important;
  align-content:start!important;
  gap:12px!important;
  margin:0!important;
  padding:0 15px 16px!important;
  overflow-y:auto!important;
  overscroll-behavior:contain!important;
  scrollbar-width:thin!important;
  scrollbar-color:#454a56 transparent!important;
}
.ps-community-poster-card{
  position:relative!important;
  min-width:0!important;
  overflow:visible!important;
  border:0!important;
  border-radius:7px!important;
  background:transparent!important;
}
.ps-community-poster-tile{
  position:relative!important;
  display:block!important;
  width:100%!important;
  height:auto!important;
  aspect-ratio:16/9!important;
  overflow:hidden!important;
  padding:0!important;
  border:1px solid #343740!important;
  border-radius:7px!important;
  background:#24262d!important;
  color:#fff!important;
  cursor:pointer!important;
}
.ps-community-poster-tile video{
  position:absolute!important;
  z-index:1!important;
  inset:0!important;
  display:block!important;
  width:100%!important;
  height:100%!important;
  min-width:100%!important;
  min-height:100%!important;
  object-fit:cover!important;
  object-position:center!important;
  background:transparent!important;
  opacity:1!important;
  visibility:visible!important;
  transition:transform .2s ease!important;
}
.ps-community-poster-video-error{
  position:absolute!important;
  z-index:2!important;
  inset:0!important;
  display:grid!important;
  place-items:center!important;
  background:rgb(15 18 24 / 92%)!important;
  color:#f0c2c2!important;
  font-size:11px!important;
}
.ps-community-poster-tile:hover .ps-community-poster-tile-shade,
.ps-community-poster-tile:focus-visible .ps-community-poster-tile-shade{
  background:linear-gradient(180deg,transparent 60%,rgb(0 0 0 / 18%))!important;
}
.ps-community-poster-tile:focus-visible{
  outline:2px solid #7d87ff!important;
  outline-offset:2px!important;
}
.ps-community-poster-remove{
  position:absolute!important;
  z-index:3!important;
  top:7px!important;
  right:7px!important;
  display:grid!important;
  width:29px!important;
  height:29px!important;
  place-items:center!important;
  border:1px solid rgb(255 255 255 / 23%)!important;
  border-radius:7px!important;
  background:rgb(15 17 22 / 84%)!important;
  color:#fff!important;
  opacity:0!important;
  transition:opacity .12s ease!important;
}
.ps-community-poster-card:hover .ps-community-poster-remove,
.ps-community-poster-remove:focus-visible{opacity:1!important}
.ps-community-poster-applying{
  position:absolute!important;
  inset:0!important;
  z-index:2!important;
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  gap:8px!important;
  background:rgb(8 10 14 / 72%)!important;
  color:#fff!important;
  font-size:12px!important;
  font-weight:750!important;
}
.ps-community-poster-active{
  position:absolute!important;z-index:3!important;top:10px!important;left:10px!important;
  display:inline-flex!important;align-items:center!important;min-height:25px!important;
  padding:0 9px!important;border:1px solid rgb(144 208 158 / 48%)!important;
  border-radius:7px!important;background:rgb(15 44 28 / 92%)!important;
  color:#d4f7dc!important;font-size:10px!important;font-weight:750!important;
  box-shadow:0 2px 8px rgb(0 0 0 / 24%)!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-collection-empty{
  flex:1 1 auto!important;
  min-height:240px!important;
  margin:0 15px 14px!important;
  border:1px dashed #3a3d48!important;
  border-radius:8px!important;
  background:#17191f!important;
}
.ps-community-poster-collection-modal>footer{
  display:flex!important;
  flex:0 0 auto!important;
  align-items:center!important;
  justify-content:space-between!important;
  gap:10px!important;
  min-height:52px!important;
  padding:10px 20px!important;
  border-top:1px solid #30333b!important;
  background:#15161b!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner,
.ps-community-poster-collection-modal>footer>.ps-community-poster-back{
  display:inline-flex!important;
  align-items:center!important;
  justify-content:center!important;
  gap:7px!important;
  min-width:84px!important;
  min-height:34px!important;
  padding:0 13px!important;
  border:1px solid #454954!important;
  border-radius:8px!important;
  background:#2b2d31!important;
  color:#e4e6eb!important;
  font-size:11px!important;
  font-weight:700!important;
  transition:background .14s ease,border-color .14s ease,opacity .14s ease!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner{
  border-color:rgb(237 119 125 / 34%)!important;
  background:rgb(127 29 29 / 18%)!important;
  color:#ffb5ba!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner:hover:not(:disabled){
  border-color:#ed777d!important;
  background:rgb(127 29 29 / 32%)!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner:disabled{
  cursor:not-allowed!important;
  opacity:.38!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-back:hover{
  border-color:#687cf2!important;
  background:#343844!important;
}
@media(max-width:520px){
  .ps-community-poster-collection-modal>.ps-community-poster-collection-header{
    padding:20px 17px 14px!important;
  }
  .ps-community-poster-collection-header h2{font-size:20px!important}
  .ps-community-poster-collection-modal>.ps-community-poster-grid{
    padding:0 10px 13px!important;
    gap:9px!important;
  }
  .ps-community-poster-remove{opacity:1!important}
  .ps-community-poster-collection-modal>.ps-community-poster-admin-panel{
    margin:0 14px 12px!important;
  }
  .ps-community-poster-collection-modal>.ps-community-poster-admin-panel .ps-community-poster-admin-fields{
    grid-template-columns:1fr 1fr!important;
  }
  .ps-community-poster-collection-modal>.ps-community-poster-admin-panel .ps-community-poster-admin-fields input[type=text]{
    grid-column:1/-1!important;
  }
}




/* PeakScore premium delete confirmation: calm danger styling, explicit scope,
   and a custom dialog instead of the browser's dated window.confirm prompt. */
.ps-community-delete-confirm-overlay{
  position:fixed!important;
  inset:0!important;
  z-index:2147483600!important;
  display:grid!important;
  place-items:center!important;
  box-sizing:border-box!important;
  padding:20px!important;
  overflow:auto!important;
  background:rgb(3 5 9 / 42%)!important;
  -webkit-backdrop-filter:blur(7px)!important;
  backdrop-filter:blur(7px)!important;
  animation:ps-community-delete-overlay-in 150ms ease-out both!important;
}
.ps-community-delete-confirm-modal{
  position:relative!important;
  display:flex!important;
  flex-direction:column!important;
  align-items:center!important;
  width:min(440px,calc(100vw - 32px))!important;
  box-sizing:border-box!important;
  padding:28px 28px 22px!important;
  overflow:hidden!important;
  border:1px solid rgb(231 96 108 / 34%)!important;
  border-radius:17px!important;
  background:
    radial-gradient(ellipse at 50% -18%,rgb(184 63 76 / 13%),transparent 55%),
    linear-gradient(155deg,#22242b 0%,#1b1d23 100%)!important;
  color:#f1f2f5!important;
  box-shadow:0 28px 90px rgb(0 0 0 / 66%),0 0 0 1px rgb(255 255 255 / 3%),0 0 34px rgb(190 53 69 / 9%)!important;
  animation:ps-community-delete-modal-in 190ms cubic-bezier(.2,.8,.2,1) both!important;
}
.ps-community-delete-confirm-close{
  position:absolute!important;
  top:14px!important;
  right:14px!important;
  display:grid!important;
  width:32px!important;
  height:32px!important;
  place-items:center!important;
  border:1px solid #3d414a!important;
  border-radius:8px!important;
  background:#292c34!important;
  color:#aeb5c1!important;
  cursor:pointer!important;
}
.ps-community-delete-confirm-icon{
  display:grid!important;
  width:54px!important;
  height:54px!important;
  place-items:center!important;
  margin:2px 0 15px!important;
  border:1px solid rgb(239 107 119 / 37%)!important;
  border-radius:15px!important;
  background:linear-gradient(145deg,rgb(154 47 61 / 22%),rgb(92 30 40 / 17%))!important;
  color:#f17a85!important;
  box-shadow:inset 0 1px 0 rgb(255 255 255 / 5%),0 0 25px rgb(207 70 85 / 13%)!important;
}
.ps-community-delete-confirm-kicker{
  margin-bottom:7px!important;
  color:#e17a84!important;
  font-size:9px!important;
  font-weight:800!important;
  letter-spacing:.16em!important;
}
.ps-community-delete-confirm-modal h2{
  margin:0!important;
  color:#f4f5f7!important;
  font-size:21px!important;
  font-weight:800!important;
  letter-spacing:-.035em!important;
  text-align:center!important;
}
.ps-community-delete-confirm-modal>p{
  max-width:340px!important;
  margin:9px 0 0!important;
  color:#b5bbc6!important;
  font-size:12px!important;
  line-height:1.55!important;
  text-align:center!important;
}
.ps-community-delete-confirm-preview{
  position:relative!important;
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  width:100%!important;
  height:82px!important;
  margin:18px 0 0!important;
  overflow:hidden!important;
  border:1px solid rgb(231 96 108 / 28%)!important;
  border-radius:10px!important;
  background:#111319!important;
}
.ps-community-delete-confirm-preview>img{
  object-fit:cover!important;
  object-position:center!important;
}
.ps-community-delete-confirm-video{
  display:flex!important;
  align-items:center!important;
  gap:8px!important;
  color:#cbd0d9!important;
  font-size:11px!important;
}
.ps-community-delete-confirm-note{
  width:100%!important;
  box-sizing:border-box!important;
  margin-top:14px!important;
  padding:10px 12px!important;
  border:1px solid rgb(255 255 255 / 6%)!important;
  border-radius:9px!important;
  background:rgb(255 255 255 / 3%)!important;
  color:#969eaa!important;
  font-size:10px!important;
  line-height:1.45!important;
  text-align:center!important;
}
.ps-community-delete-confirm-error{
  width:100%!important;
  box-sizing:border-box!important;
  margin-top:12px!important;
  padding:9px 11px!important;
  border:1px solid rgb(239 107 119 / 34%)!important;
  border-radius:8px!important;
  background:rgb(126 34 46 / 18%)!important;
  color:#ffb6bd!important;
  font-size:11px!important;
}
.ps-community-delete-confirm-modal>footer{
  display:grid!important;
  grid-template-columns:1fr 1fr!important;
  gap:10px!important;
  width:100%!important;
  margin-top:20px!important;
}
.ps-community-delete-confirm-modal>footer>button{
  display:inline-flex!important;
  align-items:center!important;
  justify-content:center!important;
  gap:8px!important;
  min-height:40px!important;
  padding:0 12px!important;
  border-radius:9px!important;
  font-size:11px!important;
  font-weight:750!important;
  cursor:pointer!important;
  transition:transform .14s ease,border-color .14s ease,background .14s ease,box-shadow .14s ease!important;
}
.ps-community-delete-confirm-cancel{
  border:1px solid #454a55!important;
  background:#2b2e36!important;
  color:#e2e5eb!important;
}
.ps-community-delete-confirm-cancel:hover:not(:disabled){
  border-color:#687080!important;
  background:#343843!important;
}
.ps-community-delete-confirm-submit{
  border:1px solid #b84d59!important;
  background:linear-gradient(180deg,#a83b49,#842b38)!important;
  color:#fff!important;
  box-shadow:0 5px 18px rgb(172 52 68 / 20%),inset 0 1px 0 rgb(255 255 255 / 12%)!important;
}
.ps-community-delete-confirm-submit:hover:not(:disabled){
  border-color:#ee7b86!important;
  background:linear-gradient(180deg,#bd4654,#96313f)!important;
  box-shadow:0 7px 22px rgb(190 56 73 / 28%)!important;
  transform:translateY(-1px)!important;
}
.ps-community-delete-confirm-modal button:disabled{
  cursor:not-allowed!important;
  opacity:.55!important;
}
@keyframes ps-community-delete-overlay-in{from{opacity:0}to{opacity:1}}
@keyframes ps-community-delete-modal-in{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(max-width:480px){
  .ps-community-delete-confirm-modal{padding:24px 19px 18px!important;border-radius:15px!important}
  .ps-communi

/* Exact reference interaction: red action -> white undo capsule -> green result. */
.ps-community-poster-remove {
  position:absolute!important;
  z-index:8!important;
  top:7px!important;
  right:7px!important;
  box-sizing:border-box!important;
  display:inline-flex!important;
  width:118px!important;
  min-width:118px!important;
  max-width:none!important;
  height:44px!important;
  min-height:44px!important;
  align-items:center!important;
  justify-content:center!important;
  gap:0!important;
  padding:0 14px!important;
  overflow:hidden!important;
  border:0!important;
  border-radius:999px!important;
  background:#ff3531!important;
  color:#fff!important;
  box-shadow:0 3px 8px rgb(0 0 0 / 18%),0 1px 2px rgb(0 0 0 / 11%)!important;
  font-family:Arial,Helvetica,sans-serif!important;
  font-size:13px!important;
  font-weight:500!important;
  line-height:1!important;
  letter-spacing:0!important;
  white-space:nowrap!important;
  text-align:center!important;
  opacity:1!important;
  visibility:visible!important;
  cursor:pointer!important;
  transform:translateZ(0)!important;
  transition:
    width .32s cubic-bezier(.22,1,.36,1),
    min-width .32s cubic-bezier(.22,1,.36,1),
    height .24s ease,
    padding .24s ease,
    background .2s ease,
    color .2s ease,
    box-shadow .2s ease,
    border-radius .24s ease!important;
}
.ps-community-poster-remove:hover:not(:disabled) {
  background:#ff3531!important;
  box-shadow:0 4px 10px rgb(0 0 0 / 20%),0 1px 2px rgb(0 0 0 / 12%)!important;
  transform:translateZ(0)!important;
}
.ps-community-poster-remove:active:not(:disabled) {
  transform:scale(.985)!important;
}
.ps-community-poster-remove.is-counting {
  width:190px!important;
  min-width:190px!important;
  height:42px!important;
  min-height:42px!important;
  padding:0 9px!important;
  gap:8px!important;
  border:0!important;
  border-radius:999px!important;
  background:#fff!important;
  color:#ef625c!important;
  box-shadow:0 4px 11px rgb(0 0 0 / 17%),0 1px 3px rgb(0 0 0 / 8%)!important;
}
.ps-community-poster-remove.is-counting:hover:not(:disabled) {
  background:#fff!important;
  color:#ef625c!important;
}
.ps-community-poster-remove.is-deleting {
  width:116px!important;
  min-width:116px!important;
  height:44px!important;
  min-height:44px!important;
  padding:0 14px!important;
  gap:10px!important;
  border:0!important;
  border-radius:999px!important;
  background:#fff!important;
  color:#079c70!important;
  box-shadow:0 4px 11px rgb(0 0 0 / 17%),0 1px 3px rgb(0 0 0 / 8%)!important;
}
.ps-community-poster-remove.is-deleted {
  width:116px!important;
  min-width:116px!important;
  height:44px!important;
  min-height:44px!important;
  padding:0 12px!important;
  gap:8px!important;
  border:0!important;
  border-radius:999px!important;
  background:#fff!important;
  color:#079c70!important;
  box-shadow:0 4px 11px rgb(0 0 0 / 17%),0 1px 3px rgb(0 0 0 / 8%)!important;
}
.ps-community-poster-remove-label {
  display:inline-block!important;
  flex:0 1 auto!important;
  min-width:0!important;
  overflow:hidden!important;
  color:inherit!important;
  font-family:Arial,Helvetica,sans-serif!important;
  font-size:13px!important;
  font-weight:500!important;
  line-height:1!important;
  letter-spacing:0!important;
  text-overflow:clip!important;
  white-space:nowrap!important;
}
.ps-community-poster-delete-icon {
  display:inline-grid!important;
  width:27px!important;
  height:27px!important;
  min-width:27px!important;
  flex:0 0 27px!important;
  place-items:center!important;
  border:0!important;
  border-radius:50%!important;
  color:#fff!important;
  animation:ps-poster-ref-icon-in .18s cubic-bezier(.2,.8,.2,1) both!important;
}
.ps-community-poster-delete-icon.is-undo {
  background:#ff3b35!important;
}
.ps-community-poster-delete-icon.is-success {
  background:#009e73!important;
}
.ps-community-poster-delete-dot {
  display:inline-block!important;
  width:19px!important;
  height:19px!important;
  min-width:19px!important;
  flex:0 0 19px!important;
  border:0!important;
  border-radius:50%!important;
  background:#009e73!important;
  box-shadow:none!important;
  animation:ps-poster-ref-dot-in .18s ease both!important;
}
.ps-community-poster-delete-count {
  display:inline-grid!important;
  width:27px!important;
  height:27px!important;
  min-width:27px!important;
  flex:0 0 27px!important;
  place-items:center!important;
  margin-left:auto!important;
  border:0!important;
  border-radius:50%!important;
  background:#ff3b35!important;
  color:#fff!important;
  font-family:Arial,Helvetica,sans-serif!important;
  font-size:14px!important;
  font-weight:700!important;
  line-height:1!important;
  font-variant-numeric:tabular-nums!important;
  box-shadow:none!important;
  animation:ps-poster-ref-count .2s cubic-bezier(.2,.8,.2,1) both!important;
}
.ps-community-poster-remove:disabled {
  opacity:1!important;
  cursor:default!important;
  filter:none!important;
}
.ps-community-poster-card.is-delete-success {
  animation:ps-poster-ref-card-out 1.5s ease both!important;
  pointer-events:none!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner {
  position:static!important;
  box-sizing:border-box!important;
  display:inline-flex!important;
  width:118px!important;
  min-width:118px!important;
  max-width:none!important;
  height:44px!important;
  min-height:44px!important;
  align-items:center!important;
  justify-content:center!important;
  gap:0!important;
  padding:0 14px!important;
  overflow:hidden!important;
  border:0!important;
  border-radius:999px!important;
  background:#ff3531!important;
  color:#fff!important;
  box-shadow:0 3px 8px rgb(0 0 0 / 18%),0 1px 2px rgb(0 0 0 / 11%)!important;
  font-family:Arial,Helvetica,sans-serif!important;
  font-size:13px!important;
  font-weight:500!important;
  line-height:1!important;
  white-space:nowrap!important;
  opacity:1!important;
  cursor:pointer!important;
  transition:
    width .32s cubic-bezier(.22,1,.36,1),
    min-width .32s cubic-bezier(.22,1,.36,1),
    height .24s ease,
    background .2s ease,
    color .2s ease,
    box-shadow .2s ease!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.is-counting {
  width:190px!important;
  min-width:190px!important;
  height:42px!important;
  min-height:42px!important;
  padding:0 9px!important;
  gap:8px!important;
  border:0!important;
  background:#fff!important;
  color:#ef625c!important;
  box-shadow:0 4px 11px rgb(0 0 0 / 17%),0 1px 3px rgb(0 0 0 / 8%)!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.is-deleting {
  width:116px!important;
  min-width:116px!important;
  height:44px!important;
  min-height:44px!important;
  padding:0 14px!important;
  gap:10px!important;
  border:0!important;
  background:#fff!important;
  color:#079c70!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.is-deleted {
  width:116px!important;
  min-width:116px!important;
  height:44px!important;
  min-height:44px!important;
  padding:0 12px!important;
  gap:8px!important;
  border:0!important;
  background:#fff!important;
  color:#079c70!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner .ps-community-poster-delete-icon {
  display:inline-grid!important;
  width:27px!important;
  height:27px!important;
  min-width:27px!important;
  flex:0 0 27px!important;
  place-items:center!important;
  border:0!important;
  border-radius:50%!important;
  color:#fff!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner .ps-community-poster-delete-icon.is-undo {
  background:#ff3b35!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner .ps-community-poster-delete-icon.is-success {
  background:#009e73!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner .ps-community-poster-delete-dot {
  display:inline-block!important;
  width:19px!important;
  height:19px!important;
  min-width:19px!important;
  flex:0 0 19px!important;
  border-radius:50%!important;
  background:#009e73!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner .ps-community-poster-delete-count {
  display:inline-grid!important;
  width:27px!important;
  height:27px!important;
  min-width:27px!important;
  flex:0 0 27px!important;
  place-items:center!important;
  margin-left:auto!important;
  border-radius:50%!important;
  background:#ff3b35!important;
  color:#fff!important;
  font-family:Arial,Helvetica,sans-serif!important;
  font-size:14px!important;
  font-weight:700!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner .ps-community-poster-remove-label {
  font-family:Arial,Helvetica,sans-serif!important;
  font-size:13px!important;
  font-weight:500!important;
}
@keyframes ps-poster-ref-icon-in {
  from { opacity:0; transform:scale(.76); }
  to { opacity:1; transform:scale(1); }
}
@keyframes ps-poster-ref-dot-in {
  from { opacity:0; transform:scale(.65); }
  to { opacity:1; transform:scale(1); }
}
@keyframes ps-poster-ref-count {
  0% { opacity:.55; transform:scale(.82); }
  75% { opacity:1; transform:scale(1.08); }
  100% { opacity:1; transform:scale(1); }
}
@keyframes ps-poster-ref-card-out {
  0%,68% { opacity:1; transform:translateY(0) scale(1); }
  100% { opacity:0; transform:translateY(-5px) scale(.985); }
}
@media(max-width:520px) {
  .ps-community-poster-remove.is-counting {
    width:190px!important;
    min-width:190px!important;
  }
  .ps-community-poster-remove.is-deleting {
    width:116px!important;
    min-width:116px!important;
  }
  .ps-community-poster-remove.is-deleted {
    width:116px!important;
    min-width:116px!important;
  }
}
@media(prefers-reduced-motion:reduce) {
  .ps-community-poster-remove,
  .ps-community-poster-remove *,
  .ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner,
  .ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner * {
    animation:none!important;
    transition:none!important;
  }
}

ty-delete-confirm-modal>footer{grid-template-columns:1fr!important}
}
/* Keep poster grid scroll native and prevent scroll anchoring jumps. */
.ps-community-poster-grid{
  overscroll-behavior:contain!important;
  scrollbar-gutter:stable!important;
  scroll-behavior:auto!important;
  overflow-anchor:none!important;
}

/* From Uiverse.io by njesenberger - https://uiverse.io/njesenberger/thin-owl-11
   MIT License, Copyright (c) njesenberger (Nicolas Jesenberger)
   Adapted with PeakScore-scoped class names. */
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d{
  -webkit-appearance:none!important;appearance:none!important;position:relative!important;isolation:isolate!important;
  z-index:0!important;display:inline-flex!important;align-items:stretch!important;justify-content:center!important;
  width:auto!important;min-width:10em!important;max-width:100%!important;height:auto!important;min-height:48px!important;
  box-sizing:border-box!important;padding:0 8px 12px!important;overflow:visible!important;
  border:0!important;border-radius:0!important;background:transparent!important;color:#fff!important;
  box-shadow:none!important;font:inherit!important;font-size:11px!important;font-weight:750!important;
  line-height:1!important;white-space:nowrap!important;opacity:1!important;cursor:pointer!important;transition:none!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d .ps-community-delete3d-top{
  position:relative!important;z-index:0!important;display:flex!important;align-items:center!important;justify-content:center!important;
  gap:8px!important;padding:8px 16px!important;transform:translateY(0)!important;text-align:center!important;
  color:#fff!important;text-shadow:0 -1px rgb(0 0 0 / 25%)!important;transition:transform .2s ease!important;
  user-select:none!important;-webkit-user-select:none!important;white-space:nowrap!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d .ps-community-delete3d-top::after{
  content:"";position:absolute!important;z-index:-1!important;inset:0!important;width:100%!important;height:100%!important;
  box-sizing:content-box!important;border-radius:4px!important;background-image:radial-gradient(#cd3f64,#9d3656)!important;
  box-shadow:inset 0 0 0 1px rgb(255 255 255 / 20%),0 1px 2px 1px rgb(255 255 255 / 20%)!important;
  transition:border-radius .2s ease,padding .2s ease,width .2s ease,transform .2s ease!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d .ps-community-delete3d-bottom{
  position:absolute!important;z-index:-1!important;bottom:4px!important;left:4px!important;
  width:calc(100% - 8px)!important;height:calc(100% - 10px)!important;box-sizing:content-box!important;
  padding-top:6px!important;border-radius:8px / 16px 16px 8px 8px!important;background-color:#803!important;
  background-image:radial-gradient(4px 8px at 4px calc(100% - 8px),rgb(255 255 255 / 25%),transparent),
    radial-gradient(4px 8px at calc(100% - 4px) calc(100% - 8px),rgb(255 255 255 / 25%),transparent),
    radial-gradient(16px at -4px 0,#fff,transparent),
    radial-gradient(16px at calc(100% + 4px) 0,#fff,transparent)!important;
  box-shadow:0 2px 3px rgb(0 0 0 / 50%),inset 0 -1px 3px 3px rgb(0 0 0 / 40%)!important;
  transition:border-radius .2s ease,padding-top .2s ease!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d .ps-community-delete3d-base{
  position:absolute!important;z-index:-2!important;top:4px!important;left:0!important;width:100%!important;
  height:calc(100% - 4px)!important;border-radius:12px!important;background:rgb(0 0 0 / 15%)!important;
  box-shadow:0 1px 1px rgb(255 255 255 / 75%),inset 0 2px 2px rgb(0 0 0 / 25%)!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d:active:not(:disabled) .ps-community-delete3d-top{
  transform:translateY(6px)!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d:active:not(:disabled) .ps-community-delete3d-top::after{
  border-radius:6px!important;padding:0 2px!important;
}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d:active:not(:disabled) .ps-community-delete3d-bottom{
  border-radius:10px 10px 8px 8px / 8px!important;padding-top:0!important;
}
/* Pure-black surfaces for the banner collection (excluding the signature catalog). */
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal),
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal) > .ps-community-poster-collection-header,
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal) > .ps-community-poster-collection-content,
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal) > footer,
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal) .ps-community-poster-collection-grid,
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal) .ps-community-poster-card,
.ps-community-poster-collection-modal:not(.ps-community-nameplate-collection-modal) .ps-community-poster-tile {
  background:#000!important;
}
/* Keep banner previews mounted and decoding underneath the pencil loader. */
.ps-community-poster-collection-content{
  position:relative!important;display:flex!important;flex:1 1 auto!important;
  min-height:240px!important;overflow:hidden!important;isolation:isolate!important;
}
.ps-community-poster-collection-content>.ps-community-poster-collection-grid{
  position:relative!important;flex:1 1 auto!important;width:100%!important;
  min-height:240px!important;max-height:none!important;
}
.ps-community-poster-collection-content>.ps-community-poster-collection-grid.is-preparing{
  opacity:0!important;pointer-events:none!important;
}
.ps-community-poster-collection-content>.ps-community-poster-collection-loading{
  position:absolute!important;inset:0!important;z-index:5!important;
  display:flex!important;flex:1 1 auto!important;min-height:240px!important;
  margin:0!important;border:0!important;border-radius:0!important;
  background:#000!important;box-shadow:none!important;
}
/* Loading state: pencil animation without the old dashed placeholder frame. */
.ps-community-poster-collection-modal>.ps-community-poster-collection-loading{
  border:0!important;outline:0!important;border-radius:0!important;
  background:transparent!important;box-shadow:none!important;
}
.ps-community-poster-collection-modal>.ps-community-poster-collection-loading>span{
  color:#aeb7c8!important;font-size:14px!important;font-weight:500!important;
}
/* Keep the modal footer visually continuous; no generic separator line. */
.ps-community-poster-collection-modal>footer{border-top:0!important;}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d.is-counting{min-width:15em!important;}
.ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d:disabled{
  opacity:.4!important;cursor:not-allowed!important;
}
@media(prefers-reduced-motion:reduce){
  .ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d,
  .ps-community-poster-collection-modal>footer>.ps-community-poster-clear-banner.ps-community-delete3d *{
    transition:none!important;
  }
}


/* Mobile profile studio: one continuous Discord-like editor page.
   The live profile card comes first; every editable section follows beneath it.
   This override is intentionally mobile-only and leaves the desktop workspace intact. */
@media (max-width: 760px) {
  .ps-community-editor-overlay {
    display: flex !important;
    align-items: stretch !important;
    justify-content: center !important;
    width: 100vw !important;
    height: 100dvh !important;
    min-height: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
    background: rgb(4 6 9 / 78%) !important;
  }
  .ps-community-editor-v2 {
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    width: 100vw !important;
    max-width: 100vw !important;
    height: 100dvh !important;
    min-height: 0 !important;
    max-height: 100dvh !important;
    margin: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    overflow: hidden !important;
  }
  .ps-community-editor-main {
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    width: 100% !important;
    height: 100% !important;
    min-width: 0 !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }
  .ps-community-editor-header {
    position: relative !important;
    z-index: 40 !important;
    flex: 0 0 auto !important;
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    min-height: 66px !important;
    padding: 12px 16px !important;
    border-bottom: 1px solid #292b31 !important;
    background: #111214 !important;
  }
  .ps-community-editor-header .ps-community-editor-eyebrow,
  .ps-community-editor-header p {
    display: none !important;
  }
  .ps-community-editor-header h1 {
    margin: 0 !important;
    font-size: 21px !important;
    line-height: 1.2 !important;
  }
  .ps-community-editor-workspace-discord {
    position: relative !important;
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    align-items: stretch !important;
    width: 100% !important;
    height: auto !important;
    min-width: 0 !important;
    min-height: 0 !important;
    max-height: none !important;
    gap: 18px !important;
    padding: 14px 0 calc(112px + env(safe-area-inset-bottom)) !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    overscroll-behavior-y: contain !important;
    -webkit-overflow-scrolling: touch !important;
    touch-action: pan-y !important;
    scrollbar-width: none !important;
  }
  .ps-community-editor-workspace-discord::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
  .ps-community-editor-preview-column {
    order: 1 !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: flex-start !important;
    justify-content: center !important;
    width: 100% !important;
    height: auto !important;
    min-width: 0 !important;
    min-height: 0 !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 12px !important;
    overflow: visible !important;
  }
  .ps-community-editor-preview-frame {
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: flex-start !important;
    justify-content: center !important;
    width: 100% !important;
    height: auto !important;
    min-width: 0 !important;
    min-height: 0 !important;
    max-width: 420px !important;
    margin: 0 auto !important;
    padding: 0 !important;
    overflow: visible !important;
  }
  .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    position: relative !important;
    display: flex !important;
    flex: 0 0 auto !important;
    width: min(420px, 100%) !important;
    min-width: 0 !important;
    max-width: 420px !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 auto !important;
    transform: none !important;
    overflow: hidden !important;
  }
  .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card > .ps-community-editor-preview-body {
    flex: 0 0 auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    padding: 78px 20px 22px !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-meta {
    margin-top: 30px !important;
  }
  .ps-community-editor-settings-sidebar {
    order: 2 !important;
    position: relative !important;
    display: flex !important;
    flex: 0 0 auto !important;
    flex-direction: column !important;
    align-self: stretch !important;
    width: 100% !important;
    height: auto !important;
    max-height: none !important;
    min-width: 0 !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 14px 24px !important;
    overflow: visible !important;
    overscroll-behavior: auto !important;
    scrollbar-width: none !important;
    touch-action: pan-y !important;
    background: transparent !important;
  }
  .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section {
    display: flex !important;
    flex: 0 0 auto !important;
    flex-direction: column !important;
    gap: 11px !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 16px !important;
    border: 1px solid #30333a !important;
    border-radius: 13px !important;
    background: #17181c !important;
    box-sizing: border-box !important;
  }
  .ps-community-editor-settings-section-title {
    margin: 0 0 2px !important;
    font-size: 14px !important;
    font-weight: 750 !important;
  }
  .ps-community-editor-avatar-tiles.is-avatar-only {
    justify-content: flex-start !important;
  }
  .ps-community-editor-avatar-tile {
    width: 100% !important;
    max-width: none !important;
    min-height: 64px !important;
    flex-direction: row !important;
    justify-content: flex-start !important;
    gap: 12px !important;
    padding: 8px 12px !important;
    border: 1px solid #393c45 !important;
    border-radius: 10px !important;
    background: #111216 !important;
    text-align: left !important;
  }
  .ps-community-editor-avatar-tile-image {
    width: 44px !important;
    height: 44px !important;
    flex: 0 0 44px !important;
    border-radius: 50% !important;
  }
  .ps-community-editor-avatar-tile > small {
    color: #f1f2f4 !important;
    font-size: 13px !important;
    font-weight: 700 !important;
  }
  .ps-community-editor-nameplate-tile,
  .ps-community-editor-banner-current {
    width: 100% !important;
    max-width: none !important;
    min-width: 0 !important;
  }
  .ps-community-editor-name-style-preview {
    width: 100% !important;
    min-height: 58px !important;
  }
  .ps-community-editor-savebar {
    position: fixed !important;
    z-index: 10050 !important;
    right: 10px !important;
    bottom: max(10px, env(safe-area-inset-bottom)) !important;
    left: 10px !important;
    width: auto !important;
    max-width: none !important;
    min-height: 56px !important;
    padding: 8px 10px !important;
    transform: none !important;
    background: #18191c !important;
  }
  .ps-community-editor-workspace-discord:has(.ps-community-editor-savebar) {
    padding-bottom: calc(128px + env(safe-area-inset-bottom)) !important;
  }
}




/* Mobile scrolling and settings presentation:
   vertical drags must work from the whole preview/settings surface, not only the banner.
   The individual controls keep their own affordances; only the outer section cards disappear. */
@media (max-width: 760px) {
  .ps-community-editor-workspace-discord {
    flex: 1 1 0% !important;
    height: 0 !important;
    min-height: 0 !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    overscroll-behavior-y: contain !important;
    -webkit-overflow-scrolling: touch !important;
    touch-action: pan-y pinch-zoom !important;
    pointer-events: auto !important;
  }
  .ps-community-editor-preview-column,
  .ps-community-editor-preview-frame,
  .ps-community-editor-preview-card,
  .ps-community-editor-preview-body,
  .ps-community-editor-settings-sidebar,
  .ps-community-editor-settings-section {
    touch-action: pan-y pinch-zoom !important;
  }
  .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section {
    margin: 0 !important;
    padding: 10px 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
  }
  .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section + .ps-community-editor-settings-section {
    margin-top: 8px !important;
  }
}

/* Mobile studio overlays: keep the dark scrim, skip expensive full-viewport blur. */
@media (max-width:760px) {
  .ps-community-editor-overlay,
  .ps-community-picker-overlay,
  .ps-community-status-overlay,
  .ps-community-avatar-picker-overlay,
  .ps-community-banner-picker-overlay,
  .ps-community-poster-collection-overlay,
  .ps-community-avatar-crop-overlay,
  .ps-community-delete-confirm-overlay {
    -webkit-backdrop-filter:none!important;
    backdrop-filter:none!important;
  }
}

/* Final identity alignment: @handle/pronouns share the exact left content guide
   used by Biography, Roles and member metadata in the editor preview. */
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line {
  position: relative !important;
  left: 0 !important;
  inset-inline-start: 0 !important;
  width: 100% !important;
  max-width: 100% !important;
  margin-left: 0 !important;
  padding-left: 0 !important;
  transform: none !important;
  box-sizing: border-box !important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-identity-line > .ps-community-profile-account-handle {
  margin-left: 0 !important;
  padding-left: 0 !important;
}


/* Banner gallery scrollbar: a thin black rail, visible at the right edge. */
.ps-community-poster-collection-modal {
  display:flex!important;
  flex-direction:column!important;
  height:min(90vh,900px)!important;
  min-height:0!important;
  overflow:hidden!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content {
  position:relative!important;
  display:flex!important;
  flex:1 1 0!important;
  width:100%!important;
  min-width:0!important;
  min-height:0!important;
  overflow:hidden!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid {
  display:grid!important;
  flex:1 1 0!important;
  width:100%!important;
  height:100%!important;
  min-width:0!important;
  min-height:0!important;
  max-width:100%!important;
  max-height:none!important;
  box-sizing:border-box!important;
  grid-template-columns:repeat(2,minmax(0,1fr))!important;
  align-content:start!important;
  gap:12px!important;
  margin:0!important;
  padding:0 9px 16px 15px!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  overscroll-behavior:contain!important;
  scrollbar-gutter:stable!important;
  scrollbar-width:thin!important;
  scrollbar-color:#292e35 #080a0d!important;
  -webkit-overflow-scrolling:touch!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar {
  width:6px!important;
  height:0!important;
  background:#080a0d!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar:horizontal {
  display:none!important;
  width:0!important;
  height:0!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar-track {
  margin-block:8px!important;
  border:1px solid #101318!important;
  border-radius:999px!important;
  background:#080a0d!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar-thumb {
  min-height:42px!important;
  border:1px solid #11151a!important;
  border-radius:999px!important;
  background:linear-gradient(180deg,#303741 0%,#252b33 50%,#1b2027 100%)!important;
  box-shadow:inset 0 1px 0 rgb(255 255 255 / 10%),inset 0 -1px 0 rgb(0 0 0 / 55%),0 0 0 1px rgb(0 0 0 / 35%)!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar-thumb:hover {
  border-color:#1c222a!important;
  background:linear-gradient(180deg,#3a424d 0%,#2c333d 50%,#20262e 100%)!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar-button {
  display:none!important;
  width:0!important;
  height:0!important;
}
.ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid::-webkit-scrollbar-corner {
  display:none!important;
  background:transparent!important;
}
.ps-community-poster-collection-modal .ps-community-poster-card,
.ps-community-poster-collection-modal .ps-community-poster-tile {
  min-width:0!important;
  max-width:100%!important;
  box-sizing:border-box!important;
}
.ps-community-poster-collection-modal .ps-community-poster-tile {
  width:100%!important;
}
@media(max-width:520px) {
  .ps-community-poster-collection-modal {
    width:calc(100vw - 24px)!important;
    max-width:calc(100vw - 24px)!important;
    height:min(90dvh,900px)!important;
  }
  .ps-community-poster-collection-modal > .ps-community-poster-collection-content > .ps-community-poster-collection-grid {
    grid-template-columns:1fr!important;
    overflow-x:hidden!important;
    overflow-y:auto!important;
    scrollbar-width:thin!important;
  }
}

/* Obsidian community surfaces: keep profile tools and pickers black, not silver. */
.ps-community-avatar-picker-modal,
.ps-community-avatar-crop-modal,
.ps-community-poster-collection-modal,
.ps-community-poster-admin-panel,
.ps-community-editor-savebar {
  border-color:#1a1a1a!important;
  background:#050505!important;
  color:#f1f1f1!important;
  box-shadow:0 20px 64px rgb(0 0 0 / 58%),inset 0 1px 0 rgb(255 255 255 / 3%)!important;
}
.ps-community-avatar-picker-modal > header,
.ps-community-avatar-picker-modal > footer,
.ps-community-avatar-crop-modal > header,
.ps-community-avatar-crop-modal > footer {
  border-color:#181818!important;
  background:#050505!important;
}
.ps-community-avatar-picker-modal > header > button,
.ps-community-avatar-picker-modal > footer button,
.ps-community-avatar-crop-modal > footer button:not(.is-primary),
.ps-community-avatar-choice-arrow {
  border-color:#202020!important;
  border-radius:10px!important;
  background:#090909!important;
  color:#e4e4e4!important;
}
.ps-community-avatar-picker-options > button,
.ps-community-avatar-picker-options > button:hover,
.ps-community-avatar-picker-options > button:focus-visible {
  border-color:#1d1d1d!important;
  border-radius:12px!important;
  background:#080808!important;
  color:#ededed!important;
  box-shadow:none!important;
}
.ps-community-avatar-picker-options > button:hover {
  border-color:#3a3a3a!important;
  background:#111!important;
}
.ps-community-avatar-choice-art,
.ps-community-avatar-choice-art.is-collection-art,
.ps-community-avatar-choice-art.is-gif-art,
.ps-community-avatar-crop-stage {
  border-color:#1d1d1d!important;
  background:#050505!important;
  color:#dedede!important;
}
.ps-community-editor-display-name-input,
.ps-community-poster-admin-fields input[type=text] {
  border-color:#202020!important;
  background:#050505!important;
  color:#f2f2f2!important;
}
.ps-community-editor-banner-current,
.ps-community-editor-banner-current.is-action,
.ps-community-editor-banner-upload-button {
  border-color:#202020!important;
  border-radius:10px!important;
  background:#070707!important;
  color:#e9e9e9!important;
}
.ps-community-editor-banner-current:hover,
.ps-community-editor-banner-upload-button:hover {
  border-color:#3b3b3b!important;
  background:#111!important;
}
.ps-community-editor-banner-upload-button > svg {
  border-color:#242424!important;
  border-radius:9px!important;
  background:#050505!important;
  color:#d8d8d8!important;
}
.ps-community-poster-card,
.ps-community-poster-preview {
  border-color:#1b1b1b!important;
  background:#050505!important;
}
.ps-community-poster-file-button,
.ps-community-poster-card-actions button:not(.is-remove) {
  border-color:#242424!important;
  background:#090909!important;
  color:#ededed!important;
}
.ps-community-poster-file-button:hover,
.ps-community-poster-card-actions button:not(.is-remove):hover {
  border-color:#414141!important;
  background:#151515!important;
}
.ps-community-editor-savebar {
  border-radius:13px!important;
  background:#050505!important;
}
.ps-community-editor-savebar .is-secondary,
.ps-community-editor-savebar .is-secondary:hover:not(:disabled) {
  border-color:#252525!important;
  background:#0a0a0a!important;
  color:#e8e8e8!important;
}
.ps-community-editor-savebar .is-primary {
  border-color:#5865f2!important;
  background:#5865f2!important;
}

/* Profile editor status bubble: two-line preview, full text on hover. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble:focus,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble:focus-visible,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble:active {
  background:linear-gradient(180deg,#32343a 0%,#292b30 100%)!important;
  background-color:#292b30!important;
  border-color:#454850!important;
  color:#f2f3f5!important;
  box-shadow:0 7px 18px rgb(0 0 0 / 38%),inset 0 1px 0 rgb(255 255 255 / 5%)!important;
  filter:none!important;
  opacity:1!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.has-status {
  width:max-content!important;
  min-width:0!important;
  max-width:min(248px,calc(100% - 154px))!important;
  align-items:center!important;
  justify-content:flex-start!important;
  white-space:normal!important;
  cursor:pointer!important;
  transition:background 120ms ease,box-shadow 120ms ease!important;
}
.ps-community-editor-preview-card .ps-community-note-bubble.has-status > .ps-community-note-bubble-text {
  display:-webkit-box!important;
  flex:1 1 auto!important;
  width:auto!important;
  min-width:0!important;
  max-width:100%!important;
  overflow:hidden!important;
  -webkit-box-orient:vertical!important;
  -webkit-line-clamp:2!important;
  line-clamp:2!important;
  white-space:normal!important;
  text-overflow:ellipsis!important;
  overflow-wrap:anywhere!important;
  word-break:normal!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.has-status:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.has-status:focus-visible {
  z-index:30!important;
  align-items:flex-start!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.has-status:hover > .ps-community-note-bubble-text,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.has-status:focus-visible > .ps-community-note-bubble-text {
  display:block!important;
  flex:1 1 auto!important;
  width:auto!important;
  max-width:100%!important;
  max-height:none!important;
  overflow:visible!important;
  -webkit-line-clamp:unset!important;
  line-clamp:unset!important;
  white-space:normal!important;
  text-overflow:clip!important;
  overflow-wrap:anywhere!important;
  word-break:normal!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble::before {
  left:-10px!important;
  top:1px!important;
  bottom:auto!important;
  width:10px!important;
  height:10px!important;
  background:#858b95!important;
  box-shadow:0 0 0 2px #232428!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble::after {
  left:-17px!important;
  top:-5px!important;
  bottom:auto!important;
  width:6px!important;
  height:6px!important;
  background:#858b95!important;
  box-shadow:0 0 0 2px #232428!important;
}
@media(hover:none) {
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.has-status:hover > .ps-community-note-bubble-text {
    display:-webkit-box!important;
    -webkit-line-clamp:2!important;
    line-clamp:2!important;
    max-height:none!important;
    overflow:hidden!important;
    white-space:normal!important;
    text-overflow:ellipsis!important;
  }
}

/* Canonical Discord status bubble for the editable profile card. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:active {
  display:flex!important;
  align-items:center!important;
  width:max-content!important;
  min-width:0!important;
  max-width:min(248px,calc(100% - 154px))!important;
  overflow:visible!important;
  white-space:normal!important;
  background:linear-gradient(180deg,#32343a 0%,#292b30 100%)!important;
  background-color:#292b30!important;
  border:1px solid #454850!important;
  color:#f2f3f5!important;
  box-shadow:0 7px 18px rgb(0 0 0 / 38%),inset 0 1px 0 rgb(255 255 255 / 5%)!important;
  filter:none!important;
  opacity:1!important;
  cursor:pointer!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord > .ps-community-note-bubble-text {
  display:-webkit-box!important;
  flex:1 1 auto!important;
  width:auto!important;
  min-width:0!important;
  max-width:100%!important;
  overflow:hidden!important;
  -webkit-box-orient:vertical!important;
  -webkit-line-clamp:2!important;
  line-clamp:2!important;
  white-space:normal!important;
  text-overflow:ellipsis!important;
  overflow-wrap:anywhere!important;
  word-break:normal!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible {
  max-width:min(330px,calc(100vw - 170px))!important;
  align-items:flex-start!important;
  z-index:40!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover > .ps-community-note-bubble-text,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible > .ps-community-note-bubble-text {
  display:block!important;
  -webkit-line-clamp:unset!important;
  line-clamp:unset!important;
  max-height:none!important;
  overflow:visible!important;
  white-space:normal!important;
  text-overflow:clip!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord::before,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord::after {
  background:#858b95!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord::before {
  left:-10px!important;top:1px!important;bottom:auto!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord::after {
  left:-17px!important;top:-5px!important;bottom:auto!important;
}
@media(hover:none) {
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover > .ps-community-note-bubble-text {
    display:-webkit-box!important;
    -webkit-line-clamp:2!important;
    line-clamp:2!important;
    overflow:hidden!important;
    text-overflow:ellipsis!important;
  }
}


/* Vertical-only status expansion: keep the anchor and width fixed. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row {
  overflow:visible!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible {
  top:23.5px!important;
  width:fit-content!important;
  min-width:0!important;
  max-width:min(248px,calc(100% - 154px))!important;
  height:auto!important;
  min-height:44px!important;
  max-height:none!important;
  transform:none!important;
  transform-origin:top left!important;
  align-items:flex-start!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible {
  width:fit-content!important;
  max-width:min(248px,calc(100% - 154px))!important;
  height:auto!important;
  max-height:none!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover > .ps-community-note-bubble-text,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible > .ps-community-note-bubble-text {
  width:100%!important;
  max-width:100%!important;
  height:auto!important;
  max-height:none!important;
  overflow:visible!important;
  white-space:normal!important;
  overflow-wrap:anywhere!important;
  word-break:normal!important;
}
@media(max-width:560px) {
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover,
  .ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible {
    top:16px!important;
    max-width:min(230px,calc(100% - 120px))!important;
  }
}

/* Status composer pencil stays on the right; profile bubble matches the editor. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord {
  display:flex!important;
  flex-direction:row!important;
  flex-wrap:nowrap!important;
  align-items:center!important;
  justify-content:flex-start!important;
  gap:8px!important;
  box-sizing:border-box!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord > .ps-community-note-bubble-text {
  order:1!important;
  flex:1 1 0%!important;
  width:1px!important;
  min-width:0!important;
  max-width:100%!important;
  overflow:hidden!important;
  -webkit-box-orient:vertical!important;
  -webkit-line-clamp:2!important;
  line-clamp:2!important;
  white-space:normal!important;
  text-overflow:ellipsis!important;
  overflow-wrap:anywhere!important;
  word-break:normal!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord > .ps-community-note-bubble-edit {
  order:3!important;
  display:block!important;
  flex:0 0 13px!important;
  width:13px!important;
  height:13px!important;
  margin:0 0 0 auto!important;
  align-self:center!important;
  opacity:.78!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord > svg:not(.ps-community-note-bubble-edit) {
  order:0!important;
  display:block!important;
  flex:0 0 13px!important;
  width:13px!important;
  height:13px!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible {
  align-items:center!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover > .ps-community-note-bubble-text,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible > .ps-community-note-bubble-text {
  display:block!important;
  flex:1 1 0%!important;
  width:1px!important;
  min-width:0!important;
  max-width:100%!important;
  overflow:visible!important;
  -webkit-line-clamp:unset!important;
  line-clamp:unset!important;
  white-space:normal!important;
  text-overflow:clip!important;
  overflow-wrap:anywhere!important;
}


/* Prevent the intrinsic-width collapse that stacked long status text vertically. */
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord {
  width:fit-content!important;
  min-width:146px!important;
  max-width:min(248px,calc(100% - 154px))!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord > .ps-community-note-bubble-text {
  flex:1 1 auto!important;
  width:auto!important;
  min-width:0!important;
  max-width:100%!important;
}
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:hover > .ps-community-note-bubble-text,
.ps-community-editor-preview-card .ps-community-editor-preview-avatar-row > .ps-community-note-bubble.status-note-discord:focus-visible > .ps-community-note-bubble-text {
  flex:1 1 auto!important;
  width:auto!important;
  min-width:0!important;
  max-width:100%!important;
}



/* Tablet profile studio: use one centered column so the live card is never
   squeezed beside the settings rail on iPad-sized viewports. */
@media (min-width: 761px) and (max-width: 1024px) {
  .ps-community-editor-overlay {
    display: flex !important;
    align-items: stretch !important;
    justify-content: center !important;
    width: 100vw !important;
    height: 100dvh !important;
    min-width: 0 !important;
    min-height: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
  }

  .ps-community-editor-v2 {
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    width: 100vw !important;
    max-width: 100vw !important;
    height: 100dvh !important;
    min-height: 0 !important;
    max-height: 100dvh !important;
    margin: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    overflow: hidden !important;
  }

  .ps-community-editor-main {
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    width: 100% !important;
    height: 100% !important;
    min-width: 0 !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }

  .ps-community-editor-header {
    position: relative !important;
    z-index: 40 !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: center !important;
    justify-content: space-between !important;
    min-height: 68px !important;
    padding: 12px 28px !important;
  }

  .ps-community-editor-workspace-discord {
    position: relative !important;
    display: flex !important;
    flex: 1 1 0% !important;
    flex-direction: column !important;
    align-items: stretch !important;
    width: 100% !important;
    height: 0 !important;
    min-width: 0 !important;
    min-height: 0 !important;
    max-height: none !important;
    gap: 22px !important;
    padding: 22px 0 calc(116px + env(safe-area-inset-bottom)) !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    overscroll-behavior-y: contain !important;
    -webkit-overflow-scrolling: touch !important;
    touch-action: pan-y pinch-zoom !important;
  }

  .ps-community-editor-preview-column {
    order: 1 !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: flex-start !important;
    justify-content: center !important;
    width: 100% !important;
    min-width: 0 !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 28px !important;
    overflow: visible !important;
  }

  .ps-community-editor-preview-frame {
    display: flex !important;
    flex: 0 1 560px !important;
    align-items: flex-start !important;
    justify-content: center !important;
    width: min(560px, 100%) !important;
    max-width: 560px !important;
    min-width: 0 !important;
    margin: 0 auto !important;
    padding: 0 !important;
    overflow: visible !important;
  }

  .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width: 100% !important;
    max-width: 560px !important;
    min-width: 0 !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 auto !important;
    transform: none !important;
    overflow: hidden !important;
  }

  .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card > .ps-community-editor-preview-body {
    min-width: 0 !important;
    overflow: visible !important;
  }

  .ps-community-editor-settings-sidebar {
    order: 2 !important;
    position: relative !important;
    display: flex !important;
    flex: 0 0 auto !important;
    flex-direction: column !important;
    align-self: stretch !important;
    width: 100% !important;
    height: auto !important;
    max-height: none !important;
    min-width: 0 !important;
    min-height: 0 !important;
    margin: 160px auto 0 !important;
    padding: 0 clamp(24px, 4vw, 48px) 28px !important;
    overflow: visible !important;
    background: transparent !important;
  }

  .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section {
    display: flex !important;
    flex: 0 0 auto !important;
    flex-direction: column !important;
    gap: 12px !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 18px !important;
    border: 1px solid #30333a !important;
    border-radius: 13px !important;
    background: #17181c !important;
    box-sizing: border-box !important;
  }

  .ps-community-editor-nameplate-tile,
  .ps-community-editor-banner-current,
  .ps-community-editor-name-style-preview {
    width: 100% !important;
    max-width: none !important;
    min-width: 0 !important;
  }

  .ps-community-editor-savebar {
    position: fixed !important;
    z-index: 10050 !important;
    right: clamp(18px, 4vw, 48px) !important;
    bottom: max(12px, env(safe-area-inset-bottom)) !important;
    left: clamp(18px, 4vw, 48px) !important;
    width: auto !important;
    max-width: none !important;
    transform: none !important;
  }
}

/* The mobile title shifts independently; the close control stays anchored. */
@media (max-width: 760px) {
  .ps-community-editor-header h1 {
    transform: translateX(7px) !important;
  }
}



/* Tablet portrait editor: calm, inset workspace with no edge clipping. */
@media (min-width: 681px) and (max-width: 1180px) and (orientation: portrait) {
  .ps-community-editor-overlay {
    display: flex !important;
    align-items: stretch !important;
    justify-content: center !important;
    padding: 12px !important;
    overflow: hidden !important;
    background: rgb(0 0 0 / 78%) !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }

  .ps-community-editor-v2 {
    display: flex !important;
    width: min(720px, calc(100vw - 24px)) !important;
    max-width: 720px !important;
    height: calc(100dvh - 24px) !important;
    min-height: 0 !important;
    max-height: calc(100dvh - 24px) !important;
    margin: 0 auto !important;
    overflow: hidden !important;
    border: 1px solid #d7dce3 !important;
    border-radius: 14px !important;
    box-shadow: 0 18px 54px rgb(0 0 0 / 25%) !important;
  }

  .ps-community-editor-main {
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    width: 100% !important;
    height: 100% !important;
    min-width: 0 !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }

  .ps-community-editor-header {
    position: relative !important;
    inset: auto !important;
    display: flex !important;
    flex: 0 0 auto !important;
    width: 100% !important;
    min-height: 72px !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 16px !important;
    margin: 0 !important;
    padding: 12px 22px !important;
    overflow: visible !important;
    border-bottom: 1px solid #e0e4e9 !important;
    background: #ffffff !important;
  }

  .ps-community-editor-header h1 {
    margin: 0 !important;
    padding: 0 !important;
    color: #202630 !important;
    font-size: 22px !important;
    line-height: 1.25 !important;
    letter-spacing: -.035em !important;
    white-space: nowrap !important;
    transform: none !important;
  }

  .ps-community-editor-close {
    width: 42px !important;
    height: 42px !important;
    flex-basis: 42px !important;
    border-color: #d7dce3 !important;
    border-radius: 10px !important;
    background: #ffffff !important;
    color: #202630 !important;
  }

  .ps-community-editor-workspace,
  .ps-community-editor-workspace-discord {
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    width: 100% !important;
    height: auto !important;
    min-width: 0 !important;
    min-height: 0 !important;
    gap: 18px !important;
    padding: 18px clamp(16px, 3.5vw, 26px) 28px !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    overscroll-behavior: contain !important;
    background: #f4f6f8 !important;
    scrollbar-gutter: stable !important;
  }

  .ps-community-editor-preview-column {
    order: 0 !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-self: center !important;
    width: 100% !important;
    max-width: 640px !important;
    min-width: 0 !important;
    min-height: 0 !important;
    align-items: center !important;
    justify-content: flex-start !important;
    padding: 0 0 6px !important;
    overflow: visible !important;
    background: transparent !important;
    transform: none !important;
  }

  .ps-community-editor-preview-frame,
  .ps-community-editor-preview-column > .ps-community-editor-preview-frame {
    display: block !important;
    flex: 0 0 auto !important;
    width: min(100%, 500px) !important;
    max-width: 500px !important;
    min-width: 0 !important;
    min-height: 0 !important;
    margin: 0 auto !important;
    transform: none !important;
  }

  .ps-community-editor-preview-card,
  .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    width: 100% !important;
    max-width: 500px !important;
    min-width: 0 !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 auto !important;
    transform: none !important;
    overflow: hidden !important;
  }

  .ps-community-editor-preview-banner {
    height: clamp(136px, 17vh, 190px) !important;
    max-height: 190px !important;
  }

  .ps-community-editor-preview-body {
    min-width: 0 !important;
    padding: 0 20px 22px !important;
    overflow: visible !important;
  }

  .ps-community-editor-settings-sidebar {
    order: 1 !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-self: center !important;
    width: 100% !important;
    max-width: 640px !important;
    height: auto !important;
    max-height: none !important;
    min-width: 0 !important;
    min-height: 0 !important;
    gap: 14px !important;
    margin: 0 auto !important;
    padding: 0 0 18px !important;
    overflow: visible !important;
    border: 0 !important;
    background: transparent !important;
  }

  .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section {
    display: flex !important;
    flex: 0 0 auto !important;
    flex-direction: column !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    gap: 12px !important;
    margin: 0 !important;
    padding: 17px 18px !important;
    border: 1px solid #dfe4ea !important;
    border-radius: 12px !important;
    background: #ffffff !important;
    box-shadow: 0 2px 9px rgb(24 34 48 / 5%) !important;
  }

  .ps-community-editor-settings-section-title {
    display: block !important;
    width: 100% !important;
    margin: 0 !important;
    color: #596575 !important;
    font-size: 11px !important;
    line-height: 1.5 !important;
    letter-spacing: .12em !important;
    overflow-wrap: anywhere !important;
  }

  .ps-community-editor-avatar-tiles,
  .ps-community-editor-nameplate-tile,
  .ps-community-editor-banner-current,
  .ps-community-editor-name-style-preview,
  .ps-community-editor-theme-picker-anchor {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
  }

  .ps-community-editor-avatar-tile {
    min-width: 0 !important;
    min-height: 72px !important;
    padding: 10px 12px !important;
  }

  .ps-community-editor-theme-stop-list {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 10px !important;
    width: 100% !important;
    min-width: 0 !important;
  }

  .ps-community-editor-theme-stop {
    display: grid !important;
    width: 100% !important;
    min-width: 0 !important;
    min-height: 72px !important;
    grid-template-columns: 42px minmax(0, 1fr) !important;
    padding: 9px !important;
    gap: 7px !important;
  }

  .ps-community-editor-theme-stop > .ps-community-editor-theme-stop-swatch {
    width: 40px !important;
    height: 40px !important;
  }

  .ps-community-editor-theme-stop > span:nth-child(2),
  .ps-community-editor-theme-stop small {
    min-width: 0 !important;
    overflow-wrap: anywhere !important;
  }

  .ps-community-editor-sidebar-color-picker,
  .ps-community-editor-sidebar-color-picker.ps-community-color-picker {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    gap: 12px !important;
    padding: 0 !important;
  }

  .ps-community-editor-sidebar-color-picker .ps-community-color-picker-plane {
    width: 100% !important;
    min-width: 0 !important;
    height: clamp(150px, 18vh, 205px) !important;
    min-height: 150px !important;
  }

  .ps-community-editor-sidebar-color-picker .ps-community-color-picker-hue-wrap,
  .ps-community-editor-sidebar-color-picker .ps-community-color-picker-hue,
  .ps-community-editor-sidebar-color-picker .ps-community-color-picker-hex {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }

  .ps-community-editor-preview-name-input,
  .ps-community-editor-preview-pronouns,
  .ps-community-editor-preview-about,
  .ps-community-editor-preview-about textarea,
  .ps-community-editor-settings-sidebar input,
  .ps-community-editor-settings-sidebar select,
  .ps-community-editor-settings-sidebar textarea {
    box-sizing: border-box !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
  }

  .ps-community-editor-nameplate-copy {
    min-width: 0 !important;
    max-width: 100% !important;
  }

  .ps-community-editor-nameplate-copy > .community-member-nameplate,
  .ps-community-editor-nameplate-copy > .ps-community-name-render {
    max-width: 100% !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
  }

  .ps-community-editor-savebar {
    position: sticky !important;
    z-index: 30 !important;
    right: auto !important;
    bottom: 8px !important;
    left: auto !important;
    align-self: center !important;
    width: min(100%, 640px) !important;
    max-width: 640px !important;
    min-width: 0 !important;
    margin: 0 auto 8px !important;
    transform: none !important;
  }

  .ps-community-editor-v2 img,
  .ps-community-editor-v2 video,
  .ps-community-editor-v2 canvas {
    max-width: 100%;
  }
}

/* Tablet landscape: retain a two-pane editor without allowing the preview
   column or the settings rail to force horizontal scrolling. */
@media (min-width: 921px) and (max-width: 1180px) and (orientation: landscape) {
  .ps-community-editor-overlay {
    padding: 10px !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }

  .ps-community-editor-v2 {
    width: min(1100px, calc(100vw - 20px)) !important;
    height: min(920px, calc(100dvh - 20px)) !important;
    max-height: calc(100dvh - 20px) !important;
    min-height: 0 !important;
  }

  .ps-community-editor-header {
    position: relative !important;
    inset: auto !important;
    min-height: 66px !important;
    padding: 11px 18px !important;
  }

  .ps-community-editor-header h1 {
    font-size: 21px !important;
    transform: none !important;
  }

  .ps-community-editor-workspace-discord {
    display: grid !important;
    grid-template-columns: minmax(290px, 0.86fr) minmax(0, 1.14fr) !important;
    min-width: 0 !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }

  .ps-community-editor-settings-sidebar {
    align-self: stretch !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 16px 14px 90px !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
  }

  .ps-community-editor-preview-column {
    width: 100% !important;
    min-width: 0 !important;
    min-height: 0 !important;
    padding: 22px 16px 86px !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    transform: none !important;
  }

  .ps-community-editor-preview-frame {
    width: min(100%, 500px) !important;
    transform: none !important;
  }

  .ps-community-editor-preview-card {
    width: 100% !important;
    max-width: 500px !important;
    min-width: 0 !important;
  }

  .ps-community-editor-savebar {
    left: auto !important;
    right: 16px !important;
    bottom: 10px !important;
    width: min(440px, calc(100% - 32px)) !important;
  }
}


/* Tablet editor polish: the inline name field stays borderless in every state,
   while the save/reset actions use comfortable, readable touch typography. */
#ps-community-display-name-inline,
.ps-community-editor-preview-name-input,
.ps-community-editor-preview-name-input:hover,
.ps-community-editor-preview-name-input:active,
.ps-community-editor-preview-name-input:focus,
.ps-community-editor-preview-name-input:focus-visible {
  border: 0 !important;
  outline: none !important;
  box-shadow: none !important;
  background: transparent !important;
  border-radius: 0 !important;
}

#ps-community-display-name-inline:hover,
#ps-community-display-name-inline:active,
#ps-community-display-name-inline:focus,
#ps-community-display-name-inline:focus-visible {
  border: 0 !important;
  outline: none !important;
  box-shadow: none !important;
  background: transparent !important;
}

@media (min-width: 681px) and (max-width: 1180px) {
  .ps-community-editor-savebar {
    width: min(720px, calc(100% - 36px)) !important;
    min-height: 76px !important;
    gap: 14px !important;
    padding: 13px 16px !important;
    border-radius: 14px !important;
  }

  .ps-community-editor-savebar > span {
    font-size: 14px !important;
    line-height: 1.4 !important;
    font-weight: 700 !important;
  }

  .ps-community-editor-savebar > div {
    gap: 10px !important;
  }

  .ps-community-editor-savebar button {
    min-width: 110px !important;
    min-height: 50px !important;
    padding-inline: 15px !important;
    gap: 9px !important;
    font-size: 16px !important;
    line-height: 1.2 !important;
    border-radius: 9px !important;
  }

  .ps-community-editor-savebar button svg {
    width: 18px !important;
    height: 18px !important;
    flex: 0 0 18px !important;
  }
}

/* Dark profile studio: use a true black canvas instead of exposing the page
   through a translucent gray scrim. Light mode and the live profile card keep
   their own palettes. */
.ps-community-editor-overlay[data-surface-mode="dark"] {
  background: #000 !important;
}
.ps-community-editor-v2[data-surface-mode="dark"],
.ps-community-editor-v2[data-surface-mode="dark"] > .ps-community-editor-main,
.ps-community-editor-v2[data-surface-mode="dark"] .ps-community-editor-workspace-discord,
.ps-community-editor-v2[data-surface-mode="dark"] .ps-community-editor-settings-sidebar,
.ps-community-editor-v2[data-surface-mode="dark"] .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section {
  background: #000 !important;
}
.ps-community-editor-v2[data-surface-mode="dark"] .ps-community-editor-header {
  background: #000 !important;
}


/* Profile studio mobile/tablet correction: retain the profile's theme card,
   while making the editor a centered, scrollable full-width sheet. */
@media (max-width: 900px) {
  .ps-community-editor-overlay {
    display: flex !important;
    align-items: stretch !important;
    justify-content: center !important;
    width: 100vw !important;
    height: 100dvh !important;
    min-height: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
  }
  .ps-community-editor-v2 {
    display: flex !important;
    width: 100vw !important;
    max-width: 100vw !important;
    height: 100dvh !important;
    max-height: 100dvh !important;
    min-height: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    overflow: hidden !important;
  }
  .ps-community-editor-v2[data-surface-mode="dark"] .ps-community-editor-header h1 {
    color: #f2f4f7 !important;
    -webkit-text-fill-color: #f2f4f7 !important;
  }
  .ps-community-editor-v2[data-surface-mode="light"] .ps-community-editor-header h1 {
    color: #202630 !important;
    -webkit-text-fill-color: #202630 !important;
  }
  .ps-community-editor-workspace-discord {
    display: flex !important;
    flex: 1 1 0% !important;
    flex-direction: column !important;
    width: 100% !important;
    height: 0 !important;
    min-width: 0 !important;
    min-height: 0 !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    overscroll-behavior-y: contain !important;
    -webkit-overflow-scrolling: touch !important;
  }
  .ps-community-editor-preview-column {
    width: 100% !important;
    min-width: 0 !important;
    padding: 12px 12px 8px !important;
    box-sizing: border-box !important;
  }
  .ps-community-editor-preview-frame {
    width: min(100%, 520px) !important;
    max-width: 520px !important;
    margin-inline: auto !important;
    transform: none !important;
  }
  .ps-community-editor-preview-card {
    width: 100% !important;
    max-width: 520px !important;
    margin-inline: auto !important;
  }
  .ps-community-editor-settings-sidebar {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 640px !important;
    margin-inline: auto !important;
    padding: 10px 14px calc(100px + env(safe-area-inset-bottom)) !important;
    box-sizing: border-box !important;
  }
}
@media (min-width: 761px) and (max-width: 900px) {
  .ps-community-editor-preview-column {
    padding-inline: 22px !important;
  }
  .ps-community-editor-preview-card {
    max-width: 560px !important;
  }
  .ps-community-editor-settings-sidebar {
    max-width: 640px !important;
    padding-inline: 22px !important;
  }
}


/* Portrait tablet: place Avatar and all following settings immediately
   after the preview card; remove the oversized spacer from the old foldable pass. */
@media (min-width: 681px) and (max-width: 1180px) and (orientation: portrait) {
  .ps-community-editor-workspace-discord {
    gap: 14px !important;
  }
  .ps-community-editor-settings-sidebar {
    margin: 0 auto !important;
  }
}

/* Foldable/tablet landscape: add real space after the complete profile card
   before the Avatar settings heading and its upload tile. */
@media (min-width: 681px) and (max-width: 900px) and (orientation: landscape) {
  .ps-community-editor-settings-sidebar {
    margin: 120px auto 0 !important;
  }
}

/* Narrow phone editor uses the same stacked preview/settings flow. */
@media (max-width: 680px) {
  .ps-community-editor-settings-sidebar {
    margin-top: 28px !important;
  }
}

/* Portrait-tablet profile editor typography pass.
   Enlarge every text group that looked miniature in the 1024×1366 preview:
   the live card, Avatar tile, theme swatches and colour controls. */
@media (min-width: 681px) and (max-width: 1180px) and (orientation: portrait) {
  /* Preview card: name and account identity */
  .ps-community-editor-preview-card .ps-community-editor-preview-name-input {
    height: 46px !important;
    min-height: 46px !important;
    font-size: 36px !important;
    line-height: 1.15 !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-tag,
  .ps-community-editor-preview-card .ps-community-editor-preview-pronouns {
    font-size: 17px !important;
    line-height: 1.4 !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-about-heading > span,
  .ps-community-editor-preview-card .ps-community-profile-role-section .ps-community-editor-preview-about-heading > span {
    font-size: 19px !important;
    line-height: 1.4 !important;
    font-weight: 800 !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-about-heading > small {
    font-size: 14px !important;
    line-height: 1.4 !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-bio-display {
    font-size: 21px !important;
    line-height: 1.6 !important;
    font-weight: 550 !important;
  }
  .ps-community-editor-preview-card .ps-community-profile-role-list {
    gap: 12px !important;
    row-gap: 10px !important;
  }
  .ps-community-editor-preview-card .ps-community-profile-role-item {
    min-height: 40px !important;
    gap: 8px !important;
    padding: 7px 12px !important;
    font-size: 15px !important;
    line-height: 1.35 !important;
    font-weight: 750 !important;
  }
  .ps-community-editor-preview-card .ps-community-profile-role-icon {
    width: 22px !important;
    height: 22px !important;
    flex: 0 0 22px !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-meta > span {
    font-size: 13px !important;
    line-height: 1.5 !important;
    letter-spacing: .12em !important;
  }
  .ps-community-editor-preview-card .ps-community-editor-preview-meta > strong {
    font-size: 17px !important;
    line-height: 1.5 !important;
  }
  .ps-community-editor-preview-card .ps-community-note-bubble,
  .ps-community-editor-preview-card .ps-community-note-bubble-text {
    font-size: 15px !important;
    line-height: 1.45 !important;
  }

  /* Settings section headings and Avatar control */
  .ps-community-editor-settings-sidebar > .ps-community-editor-settings-section {
    gap: 15px !important;
  }
  .ps-community-editor-settings-section-title {
    font-size: 15px !important;
    line-height: 1.5 !important;
    letter-spacing: .1em !important;
    font-weight: 850 !important;
  }
  .ps-community-editor-avatar-tile {
    min-height: 88px !important;
    padding: 12px 15px !important;
    gap: 14px !important;
  }
  .ps-community-editor-avatar-tile-image {
    width: 58px !important;
    height: 58px !important;
    flex: 0 0 58px !important;
  }
  .ps-community-editor-avatar-tile > small {
    font-size: 16px !important;
    line-height: 1.45 !important;
    font-weight: 700 !important;
  }

  /* Upper/lower theme cards and their hex values */
  .ps-community-editor-theme-stop-list {
    gap: 12px !important;
  }
  .ps-community-editor-theme-stop {
    min-height: 84px !important;
    grid-template-columns: 48px minmax(0, 1fr) !important;
    gap: 5px 12px !important;
    padding: 12px !important;
  }
  .ps-community-editor-theme-stop > .ps-community-editor-theme-stop-swatch {
    width: 46px !important;
    height: 46px !important;
    min-width: 46px !important;
    border-radius: 10px !important;
  }
  .ps-community-editor-theme-stop > span:nth-child(2) {
    font-size: 16px !important;
    line-height: 1.35 !important;
    font-weight: 750 !important;
  }
  .ps-community-editor-theme-stop > small {
    font-size: 13px !important;
    line-height: 1.35 !important;
    font-weight: 650 !important;
  }

  /* Keep color-picker labels, fields and any later editor options legible. */
  .ps-community-editor-settings-sidebar .ps-community-color-picker-hue-wrap,
  .ps-community-editor-settings-sidebar .ps-community-color-picker-hex,
  .ps-community-editor-settings-sidebar .ps-community-color-picker-hex input,
  .ps-community-editor-settings-sidebar .ps-community-editor-field-label,
  .ps-community-editor-settings-sidebar .ps-community-editor-choice-row,
  .ps-community-editor-settings-sidebar .ps-community-editor-choice-row > span {
    font-size: 15px !important;
    line-height: 1.5 !important;
  }
  .ps-community-editor-settings-sidebar input,
  .ps-community-editor-settings-sidebar select,
  .ps-community-editor-settings-sidebar textarea {
    font-size: 16px !important;
    line-height: 1.5 !important;
  }
  .ps-community-editor-settings-sidebar button {
    font-size: 15px !important;
  }
  .ps-community-editor-settings-sidebar .ps-community-editor-settings-section-title + * {
    margin-top: 2px !important;
  }
}
/* Landscape tablet: let the complete profile card determine its own height.
   The preview column, not the card body, owns vertical scrolling. */
@media (min-width: 761px) and (max-width: 1180px) and (orientation: landscape) {
  .ps-community-editor-workspace-discord > .ps-community-editor-preview-column {
    display: flex !important;
    min-width: 0 !important;
    min-height: 0 !important;
    align-items: center !important;
    justify-content: flex-start !important;
    padding: 18px 16px 28px !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    overscroll-behavior: contain !important;
  }

  .ps-community-editor-workspace-discord > .ps-community-editor-preview-column > .ps-community-editor-preview-frame {
    display: flex !important;
    flex: 0 0 auto !important;
    align-self: center !important;
    width: min(100%, 420px) !important;
    max-width: 420px !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 auto !important;
    padding: 0 !important;
    overflow: visible !important;
    transform: none !important;
  }

  .ps-community-editor-workspace-discord > .ps-community-editor-preview-column > .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card {
    flex: 0 0 auto !important;
    width: 100% !important;
    min-width: 0 !important;
    max-width: 420px !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 auto !important;
    transform: none !important;
    overflow: hidden !important;
  }

  .ps-community-editor-workspace-discord > .ps-community-editor-preview-column > .ps-community-editor-preview-frame > .ps-community-profile-dialog.ps-community-profile-live-card.ps-community-editor-preview-card > .ps-community-editor-preview-body {
    flex: 0 0 auto !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    overflow: visible !important;
  }

  .ps-community-editor-preview-card .ps-community-editor-preview-meta {
    margin-top: 28px !important;
  }
}



`}
</style>
    </div>
    </div>,
    document.body,
  );
}

