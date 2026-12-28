"use client";

import { Fragment, startTransition, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Hash, ArrowLeft, Search, Send, Users, X, ShieldCheck, LockKeyhole, ClipboardList, FileUp,
  Megaphone, Trophy, BookOpen, GraduationCap, Radio, Volume2, Podcast, MessageCircle,
  MoreHorizontal, Layers3, SmilePlus, Smile, Reply, FileImage, Pencil, Check, Copy,
  Palette, Settings2, ChevronDown, Settings, Plus, FolderPlus, Trash2, Star, Bot,
  MicOff, CameraOff,
} from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import "./community-global.css";
import "./community-chat-live.css";
import communityTheme from "./peakscore-community-theme.module.css";
import "../community-name-style.css";
import CommunityProfileLoader from "@/components/community/CommunityProfileLoader";
import CommunitySaturnLoader from "@/components/community/CommunitySaturnLoader";
import CommunityVoiceLiquidBackground from "@/components/community/CommunityVoiceLiquidBackground";
import { prefetchMeetingJoinToken, prewarmMeetingTransport } from "@/lib/community/meeting-join-prefetch";
import {
  playMeetingEventSound,
  primeMeetingEventSoundsForUserGesture,
} from "@/lib/community/meeting-sounds";
import CommunityCelestialBan from "@/components/community/CommunityCelestialBan";
import CommunityNameplateMedia, { type CommunityNameplateAsset } from "@/components/community/CommunityNameplateMedia";

import { DEFAULT_FUZZY_TEXT_SETTINGS, type FuzzyTextSettings } from "@/components/community/fuzzy-text-settings";
import { displayNameColorForEffect, displayNameSolidColor, readableProfileTextColor } from "@/components/community/display-name-color";

const loadCommunityFounderStudio = () => import("@/components/community/CommunityFounderStudio");
const loadCommunityProfileStudio = () => import("@/components/community/CommunityProfileStudio");
const loadCommunityProfileUiStyles = () => import("@/components/community/CommunityProfileUiStyles");
const loadCommunityNameEffectsStyles = () => import("@/components/community/CommunityNameEffectsStyles");
const loadCommunityMeetingRoom = () => import("@/components/community/CommunityMeetingRoom");
const CommunityFounderStudio = dynamic(loadCommunityFounderStudio, { ssr: false });
const CommunityProfileStudio = dynamic(loadCommunityProfileStudio, { ssr: false });
const CommunityMeetingRoom = dynamic(loadCommunityMeetingRoom, {
  ssr: false,
  // Keep the blue voice lobby visible while the meeting chunk resolves.
  loading: () => null,
});

type MeetingMobilePanelActions = {
  toggleChat: () => void;
  toggleParticipants: () => void;
  chatOpen: boolean;
  participantsOpen: boolean;
  leave: () => void;
};

type CommunitySpace = {
  id: string;
  slug: string;
  name: string;
  space_type: "global" | "preicfes";
  visibility: "public" | "private";
  verification_status?: "unverified" | "pending" | "verified" | "rejected";
  icon_key: string;
  accent_color: string;
  background_color?: string;
  icon_path?: string | null;
  banner_path?: string | null;
  icon_url?: string | null;
  banner_url?: string | null;
};
function communitySpaceBannerMediaKind(path?: string | null): "image" | "video" | "audio" {
  if (/\.mp4$/i.test(path ?? "")) return "video";
  if (/\.wav$/i.test(path ?? "")) return "audio";
  return "image";
}

type Channel = {
  id: string; slug: string; name: string; description: string;
  category: string; position: number; is_read_only: boolean; is_private: boolean;
  channel_type?: "text" | "announcement" | "voice" | "stage"; icon_key?: string; accent_color?: string;
};
type CommunityChannelCategory = { id: string; name: string; position: number };
type CommunityVoiceParticipant = { userId: string; joinedAt: string };
type CommunityRole = {
  role_key: string; label: string; badge_color: string; display_as_badge: boolean;
  position?: number; mentionable?: boolean; hoist?: boolean;
};
type CommunityPlateStyle = "classic" | "grid" | "arcade" | "signal";
type CommunityDisplayNameStyle = "classic" | "tempo" | "sakura" | "jellybean" | "modern" | "medieval" | "8bit" | "vampyre" | "monkey-bars" | "mainframe" | "headbang" | "journal" | "display" | "editorial" | "elegant" | "geometric" | "retro" | "handwritten" | "signature" | "techno" | "rounded" | "stencil" | "discord-display" | "creator-sans" | "stream-mono" | "street-block" | "action-condensed" | "cyber-racer" | "epic-rpg";
type CommunityDisplayNameEffect = "plain" | "gradient" | "gradient-flow" | "neon" | "toon" | "pop" | "gummy" | "prism" | "chromaflow";
type CommunityDisplayNameAnimation = "decrypt" | "shuffle-blur" | "shuffle-flip" | "shuffle" | "inkline" | "halo-signal" | "domino-flow" | "mistfall" | "depth-lift";

const COMMUNITY_NAME_ANIMATIONS = new Set<CommunityDisplayNameAnimation>([
  "decrypt", "shuffle-blur", "shuffle-flip", "shuffle", "inkline",
  "halo-signal", "domino-flow", "mistfall", "depth-lift",
]);

function communityNameAnimation(value?: string | null): CommunityDisplayNameAnimation {
  return COMMUNITY_NAME_ANIMATIONS.has(value as CommunityDisplayNameAnimation)
    ? value as CommunityDisplayNameAnimation
    : "decrypt";
}
type CommunityDisplayNameColor = "default" | "pink" | "green" | "blue" | "purple" | "magenta" | "red" | "gold" | "coral" | "salmon" | "orange" | "amber" | "yellow" | "lime" | "emerald" | "mint" | "teal" | "cyan" | "sky" | "ice" | "indigo" | "violet" | "lavender" | "fuchsia" | "plum" | "crimson" | "peach" | "periwinkle" | "orchid" | "silver" | "white" | "black" | "gray" | "brown" | "cream" | "custom-gradient";
type CommunityAvatarFrame = "none" | "solar" | "violet" | "cyan" | "ember";
type CommunityAvatarDecoration = "none" | "bloom" | "electric" | "glitch";
type CommunityProfileFrame = "none" | "obsidian" | "lunar" | "crimson" | "aurora";
type CommunityProfileEffect = "none" | "aurora" | "embers" | "starlight" | "scanline";
type CommunityMemberSummary = {
  id: string;
  member_number?: number | null;
  account_name?: string | null;
  full_name: string;
  avatar_url: string | null;
  status_text: string;
  pronouns?: string;
  roles?: CommunityRole[];
  about?: string;
  joined_at?: string;
  banner_url?: string | null;
  banner_type?: "image" | "video";
  card_color?: string;
  theme_color_secondary?: string;
  plate_style?: CommunityPlateStyle;
  display_name_style?: CommunityDisplayNameStyle;
  display_name_effect?: CommunityDisplayNameEffect;
  display_name_animation?: CommunityDisplayNameAnimation;
  display_name_fuzzy_settings?: FuzzyTextSettings | null;
  display_name_color?: CommunityDisplayNameColor;
  display_name_gradient_start?: string;
  display_name_gradient_end?: string;
  display_name_prism_colors?: string[];
  accent_color?: string;
  avatar_frame?: CommunityAvatarFrame;
  avatar_decoration_id?: CommunityAvatarDecoration;
  profile_frame_id?: CommunityProfileFrame;
  profile_effect_id?: CommunityProfileEffect;
  nameplate?: CommunityNameplateAsset | null;
  status_expires_at?: string | null;
  isSystemBot?: boolean;
};
type CommunityMemberProfile = {
  userId: string;
  memberNumber?: number | null;
  accountName?: string | null;
  accountNameReady?: boolean;
  /** Client-only freshness marker for the short-lived profile cache. */
  cacheTimestamp?: number;
  /** The banner was downloaded and decoded before the profile becomes visible. */
  bannerReady?: boolean;
  mediaReady?: boolean;
  displayName: string;
  avatarUrl: string | null;
  bannerUrl?: string | null;
  bannerType?: "image" | "video";
  bannerPreviewUrl?: string | null;
  bannerPosterId?: string | null;
  /** True when a saved custom banner failed; never replace it with generic art. */
  bannerFailed?: boolean;
  cardColor?: string;
  themeColorSecondary?: string;
  plateStyle?: "classic" | "grid" | "arcade" | "signal";
  nameplate?: CommunityNameplateAsset | null;
  nameplateReady?: boolean;
  displayNameStyle?: CommunityDisplayNameStyle;
  displayNameEffect?: CommunityDisplayNameEffect;
  displayNameAnimation?: CommunityDisplayNameAnimation;
  displayNameFuzzySettings?: FuzzyTextSettings;
  displayNameColor?: CommunityDisplayNameColor;
  displayNameGradientStart?: string;
  displayNameGradientEnd?: string;
  displayNamePrismColors?: string[];
  accentColor?: string;
  avatarFrame?: "none" | "solar" | "violet" | "cyan" | "ember";
  avatarDecorationId?: CommunityAvatarDecoration;
  profileFrameId?: CommunityProfileFrame;
  profileEffectId?: CommunityProfileEffect;
  statusExpiresAt?: string | null;
  pronouns?: string;
  appearanceReady?: boolean;
  statusText: string;
  about: string;
  joinedAt: string;
  roles: { roleKey: string; label: string; badgeColor: string }[];
  isOwnProfile: boolean;
  isSystemBot?: boolean;
};

const COMMUNITY_OFFLINE_MESSAGE = "Sin conexión a internet. Comprueba tu conexión y vuelve a intentarlo.";

// Backend and provider diagnostics must never be printed in the browser console.
function keepCommunityDiagnosticsPrivate(_message: string, _details?: unknown) {
  // Intentionally omit provider and backend diagnostics from the browser console.
}

const miguelMissingStatusRpcWarnings = new Set<string>();

function reportMiguelStatusRpcError(rpcName: string, error: { code?: string | null }) {
  const code = error.code ?? "UNKNOWN";
  if (code === "PGRST202") {
    if (miguelMissingStatusRpcWarnings.has(rpcName)) return;
    miguelMissingStatusRpcWarnings.add(rpcName);
    keepCommunityDiagnosticsPrivate("[PeakScore Community] MIGUEL status RPC is missing from the connected Supabase schema. Apply the pending MIGUEL migrations before relying on client-side hold timers.", {
      rpc: rpcName,
      code,
    });
    return;
  }
  keepCommunityDiagnosticsPrivate("[PeakScore Community] MIGUEL status could not refresh.", { rpc: rpcName, code });
}

const KERUV_BOT_ID = "system-guardian:keruv";
const KERUV_BOT_ABOUT = "Soy de pocas palabras y mirada atenta. Me gustan los patrones, los detalles que pasan desapercibidos y la tranquilidad de saber que cada cosa está en su sitio.";
const KERUV_BOT_MEMBER: CommunityMemberSummary = {
  id: KERUV_BOT_ID,
  member_number: null,
  account_name: "keruv",
  full_name: "KÉRUV",
  avatar_url: "/images/bots/keruv-avatar.webp",
  status_text: "Protección de mensajes · Ofanim del Umbral",
  pronouns: "",
  about: KERUV_BOT_ABOUT,
  joined_at: "2026-12-01T00:00:00.000Z",
  card_color: "#17191D",
  theme_color_secondary: "#28251F",
  plate_style: "classic",
  display_name_style: "epic-rpg",
  display_name_effect: "plain",
  display_name_animation: "decrypt",
  display_name_color: "gold",
  display_name_gradient_start: "#D6B56C",
  display_name_gradient_end: "#9D7840",
  accent_color: "#D6B56C",
  avatar_frame: "solar",
  roles: [{ role_key: "bot", label: "Ofanim", badge_color: "#D6B56C", display_as_badge: true, position: -1, mentionable: false, hoist: true }],
  isSystemBot: true,
};
const KERUV_BOT_PROFILE: CommunityMemberProfile = {
  userId: KERUV_BOT_ID,
  memberNumber: null,
  accountName: "keruv",
  accountNameReady: true,
  displayName: "KÉRUV",
  avatarUrl: "/images/bots/keruv-avatar.webp",
  bannerUrl: "/images/bots/keruv-banner.mp4",
  bannerType: "video",
  cardColor: "#17191D",
  themeColorSecondary: "#28251F",
  plateStyle: "classic",
  displayNameStyle: "epic-rpg",
  displayNameEffect: "plain",
  displayNameAnimation: "decrypt",
  displayNameFuzzySettings: DEFAULT_FUZZY_TEXT_SETTINGS,
  displayNameColor: "gold",
  displayNameGradientStart: "#D6B56C",
  displayNameGradientEnd: "#9D7840",
  displayNamePrismColors: ["#F8E8BD", "#D6B56C", "#9D7840"],
  accentColor: "#D6B56C",
  avatarFrame: "solar",
  avatarDecorationId: "none",
  profileFrameId: "none",
  profileEffectId: "none",
  statusExpiresAt: null,
  pronouns: "",
  appearanceReady: true,
  statusText: "Protección de mensajes · Ofanim del Umbral",
  about: KERUV_BOT_ABOUT,
  joinedAt: "2026-12-01T00:00:00.000Z",
  roles: [{ roleKey: "bot", label: "Ofanim", badgeColor: "#D6B56C" }],
  isOwnProfile: false,
  isSystemBot: true,
  nameplate: null,
  nameplateReady: true,
};
const RAFAEL_BOT_ID = "system-guardian:rafael";
const RAFAEL_BOT_ABOUT = "Me gusta que las cosas estén en armonía. Creo en el respeto, la palabra justa y en dar espacio para corregir el rumbo cuando hace falta.";
const RAFAEL_BOT_MEMBER: CommunityMemberSummary = {
  id: RAFAEL_BOT_ID,
  member_number: null,
  account_name: "rafael",
  full_name: "RAFAEL",
  avatar_url: "/images/community/bots/rafael-avatar.png",
  status_text: "Restauración",
  pronouns: "",
  about: RAFAEL_BOT_ABOUT,
  joined_at: "2026-12-01T00:00:00.000Z",
  card_color: "#17191D",
  theme_color_secondary: "#29251E",
  plate_style: "classic",
  display_name_style: "epic-rpg",
  display_name_effect: "plain",
  display_name_animation: "decrypt",
  display_name_color: "gold",
  display_name_gradient_start: "#F5D99B",
  display_name_gradient_end: "#B98742",
  accent_color: "#E5BC75",
  avatar_frame: "solar",
  roles: [{ role_key: "bot", label: "Arcángel", badge_color: "#E5BC75", display_as_badge: true, position: -1, mentionable: false, hoist: true }],
  isSystemBot: true,
};
const RAFAEL_BOT_PROFILE: CommunityMemberProfile = {
  userId: RAFAEL_BOT_ID,
  memberNumber: null,
  accountName: "rafael",
  accountNameReady: true,
  displayName: "RAFAEL",
  avatarUrl: "/images/community/bots/rafael-avatar.png",
  bannerUrl: "/images/community/bots/rafael-banner.png",
  bannerType: "image",
  cardColor: "#17191D",
  themeColorSecondary: "#29251E",
  plateStyle: "classic",
  displayNameStyle: "epic-rpg",
  displayNameEffect: "plain",
  displayNameAnimation: "decrypt",
  displayNameFuzzySettings: DEFAULT_FUZZY_TEXT_SETTINGS,
  displayNameColor: "gold",
  displayNameGradientStart: "#F5D99B",
  displayNameGradientEnd: "#B98742",
  displayNamePrismColors: ["#FFF0CE", "#E5BC75", "#B98742"],
  accentColor: "#E5BC75",
  avatarFrame: "solar",
  avatarDecorationId: "none",
  profileFrameId: "none",
  profileEffectId: "none",
  statusExpiresAt: null,
  pronouns: "",
  appearanceReady: true,
  statusText: "Restauración",
  about: RAFAEL_BOT_ABOUT,
  joinedAt: "2026-12-01T00:00:00.000Z",
  roles: [{ roleKey: "bot", label: "Arcángel", badgeColor: "#E5BC75" }],
  isOwnProfile: false,
  isSystemBot: true,
  nameplate: null,
  nameplateReady: true,
};
const MIGUEL_BOT_ID = "system-guardian:miguel";
const MIGUEL_BOT_ABOUT = "Prefiero observar antes de actuar. La calma, la firmeza y la lealtad son buenas formas de cuidar lo que realmente importa.";
const MIGUEL_BOT_MEMBER: CommunityMemberSummary = {
  id: MIGUEL_BOT_ID,
  member_number: null,
  account_name: "miguel",
  full_name: "MIGUEL",
  avatar_url: "/images/community/bots/miguel-avatar.png",
  status_text: "Seguridad",
  pronouns: "",
  about: MIGUEL_BOT_ABOUT,
  joined_at: "2026-12-02T00:00:00.000Z",
  card_color: "#17191D",
  theme_color_secondary: "#28251F",
  plate_style: "classic",
  display_name_style: "epic-rpg",
  display_name_effect: "plain",
  display_name_animation: "decrypt",
  display_name_color: "gold",
  display_name_gradient_start: "#F4E6C8",
  display_name_gradient_end: "#A98651",
  accent_color: "#D6B56C",
  avatar_frame: "solar",
  roles: [{ role_key: "bot", label: "Arcángel", badge_color: "#D6B56C", display_as_badge: true, position: -1, mentionable: false, hoist: true }],
  isSystemBot: true,
};
const MIGUEL_BOT_PROFILE: CommunityMemberProfile = {
  userId: MIGUEL_BOT_ID,
  memberNumber: null,
  accountName: "miguel",
  accountNameReady: true,
  displayName: "MIGUEL",
  avatarUrl: "/images/community/bots/miguel-avatar.png",
  bannerUrl: "/images/community/bots/miguel-banner.png",
  bannerType: "image",
  cardColor: "#17191D",
  themeColorSecondary: "#28251F",
  plateStyle: "classic",
  displayNameStyle: "epic-rpg",
  displayNameEffect: "plain",
  displayNameAnimation: "decrypt",
  displayNameFuzzySettings: DEFAULT_FUZZY_TEXT_SETTINGS,
  displayNameColor: "gold",
  displayNameGradientStart: "#F4E6C8",
  displayNameGradientEnd: "#A98651",
  displayNamePrismColors: ["#FFF6E4", "#D6B56C", "#A98651"],
  accentColor: "#D6B56C",
  avatarFrame: "solar",
  avatarDecorationId: "none",
  profileFrameId: "none",
  profileEffectId: "none",
  statusExpiresAt: null,
  pronouns: "",
  appearanceReady: true,
  statusText: "Seguridad",
  about: MIGUEL_BOT_ABOUT,
  joinedAt: "2026-12-02T00:00:00.000Z",
  roles: [{ roleKey: "bot", label: "Arcángel", badgeColor: "#D6B56C" }],
  isOwnProfile: false,
  isSystemBot: true,
  nameplate: null,
  nameplateReady: true,
};
const COMMUNITY_SYSTEM_GUARDIANS: Record<string, {
  id: string;
  member: CommunityMemberSummary;
  profile: CommunityMemberProfile;
}> = {
  keruv: { id: KERUV_BOT_ID, member: KERUV_BOT_MEMBER, profile: KERUV_BOT_PROFILE },
  rafael: { id: RAFAEL_BOT_ID, member: RAFAEL_BOT_MEMBER, profile: RAFAEL_BOT_PROFILE },
  miguel: { id: MIGUEL_BOT_ID, member: MIGUEL_BOT_MEMBER, profile: MIGUEL_BOT_PROFILE },
};
function getCommunityGuardianByKey(botKey: string | null | undefined) {
  return COMMUNITY_SYSTEM_GUARDIANS[botKey ?? ""] ?? COMMUNITY_SYSTEM_GUARDIANS.keruv;
}
function getCommunityGuardianById(memberId: string) {
  return Object.values(COMMUNITY_SYSTEM_GUARDIANS).find((guardian) => guardian.id === memberId) ?? null;
}
type CommunityMessageMetrics = {
  message_id: string;
  reaction_count?: number;
  reply_count?: number;
  reaction_counts?: Record<string, number>;
  viewer_reactions?: string[];
  // Compatibility with the older metrics RPC while its migration is pending.
  comment_count?: number;
  viewer_liked?: boolean;
};
type PublicRoleBadge = {
  user_id: string;
  role_key: string;
  label: string;
  badge_color: string;
  position?: number | null;
  mentionable?: boolean | null;
  hoist?: boolean | null;
};
type CommunityBotMetadata = {
  tone?: "success" | "info" | "warning" | "security";
  title?: string;
  description?: string;
  fields?: Array<{ label: string; value: string }>;
  footer?: string;
};
type CommunityAccessRestriction = {
  restriction_type: "ban" | "kick";
  reason: string;
  issued_at: string;
  expires_at: string | null;
};
type CommunityTimeoutRestriction = {
  reason: string;
  issued_at: string;
  expires_at: string;
};
type CommunityBotVisibilityRow = {
  bot_key: string;
  command_key: string | null;
  metadata: unknown;
};

function canViewerReadCommunityBotMessage(
  row: CommunityBotVisibilityRow,
  viewerId: string | null,
  isFounder: boolean,
  canModerateSecurity: boolean,
) {
  if (isFounder) return true;
  if (!viewerId) return false;

  const metadata = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
    ? row.metadata as Record<string, unknown>
    : {};
  const targetUserId = typeof metadata.target_user_id === "string"
    ? metadata.target_user_id
    : null;
  const commandKey = row.command_key ?? "";

  if (row.bot_key === "rafael") {
    return (commandKey.startsWith("warning_") || commandKey === "automatic_timeout")
      && targetUserId === viewerId;
  }

  if (row.bot_key === "keruv") {
    return commandKey.startsWith("protection_") && targetUserId === viewerId;
  }

  if (row.bot_key === "miguel") {
    const securityNotice = [
      "raid_protection",
      "admin_change_burst",
      "admin_change_burst_updated",
      "urgent_containment",
    ].includes(commandKey);
    return securityNotice && (targetUserId === viewerId || canModerateSecurity);
  }

  // Bot commands, status cards, and administrative output are Founder-only.
  return false;
}

function communityBotMetadata(
  botKey: string,
  metadata: CommunityBotMetadata | null | undefined,
  commandKey: string | null | undefined,
  body: string,
): CommunityBotMetadata {
  if (metadata?.title) return metadata;
  const guardianName = getCommunityGuardianByKey(botKey).member.full_name;
  const isRafaelWarning = botKey === "rafael" && Boolean(commandKey?.startsWith("warning_"));
  const isProtection = Boolean(commandKey?.startsWith("protection_")) || isRafaelWarning;
  return {
    tone: isProtection ? "warning" : "info",
    title: isRafaelWarning ? "Advertencia de convivencia" : isProtection ? "Protección de " + guardianName : "Aviso de " + guardianName,
    description: body,
    fields: [],
    footer: isRafaelWarning
      ? "RAFAEL · Serafín de la Restauración · Aviso preventivo"
      : isProtection
        ? "Protección automática · PeakScore Community"
        : guardianName + " · Registro privado del administrador de PeakScore",
  };
}

function formatCommunityTimeoutCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  if (hours > 0) {
    return hours + " h " + String(minutes).padStart(2, "0") + " min " + String(seconds).padStart(2, "0") + " s";
  }
  if (minutes > 0) return minutes + " min " + String(seconds).padStart(2, "0") + " s";
  return seconds + " s";
}


type Message = {
  id: string; channel_id: string; author_id: string; body: string;
  created_at: string; edited_at: string | null; author: CommunityMemberSummary | null;
  channel: Channel | null;
  reply_to_message_id: string | null;
  attachment_path: string | null;
  attachment_alt: string | null;
  attachment_mime_type?: string | null;
  attachment_url: string | null;
  reaction_count: number;
  reaction_counts: Record<string, number>;
  viewer_reactions: string[];
  reply_count: number;
  pending?: boolean;
  isBotMessage?: boolean;
  botKey?: string;
  commandKey?: string | null;
  botMetadata?: CommunityBotMetadata | null;
  isLocalOnlyNotice?: boolean;
};
type PrivateModerationFeedback = {
  bot_key?: "rafael" | "keruv" | "miguel" | string;
  command_key?: string | null;
  body?: string;
  metadata?: CommunityBotMetadata | null;
  warning_count?: number | null;
  warning_limit?: number;
  timeout_applied?: boolean;
  duration_minutes?: number | null;
  expires_at?: string | null;
};
type CommunityPoll = {
  id: string;
  message_id: string;
  options: string[];
  vote_counts: Array<{ option_index: number; votes: number }>;
  allow_multiple: boolean;
  viewer_option_indices: number[];
  total_voters: number;
};
type MentionMember = {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  status_text: string;
  mention_kind?: "everyone";
};

type CommunityTypingUser = {
  userId: string;
  name: string;
  channelId: string;
};

const CHAT_REACTIONS = ["👍", "❤️", "😂", "😮", "🙏", "🔥", "🎉", "💯", "😭", "👀", "🧠", "🚀", "👏", "🤝", "💡"];
const COMMUNITY_COMPOSER_RICH_MENTION_TEST = /@everyone\b|@\{[0-9a-f-]{36}(?:\|[^{}|\n]{1,80})?\}/i;
const COMMUNITY_COMPOSER_RICH_MENTION_PATTERN = /@everyone\b|@\{([0-9a-f-]{36})(?:\|([^{}|\n]{1,80}))?\}/gi;

function hasCommunityComposerRichMention(value: string): boolean {
  return COMMUNITY_COMPOSER_RICH_MENTION_TEST.test(value);
}
const CHAT_COMPOSER_EMOJIS = [
  "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "🥹", "😊", "😍", "🥰",
  "😎", "🤔", "🥳", "😭", "😴", "😡", "🤯", "🥶", "🤩",
  "👋", "🙌", "👏", "👍", "👎", "🤝", "🙏", "💪", "🫡", "🫶",
  "❤️", "💚", "💙", "💜", "🔥", "✨", "⭐", "⚡",
  "🌈", "☀️", "🌙", "🌧️", "🌸", "🌻", "🍀", "🌊",
  "☕", "🍕", "🍔", "🎂", "🎮", "🎧", "🎵", "🎬", "📚", "💻", "📱",
  "🚀", "🏆", "🎯", "💯", "💤", "❗", "❓", "✅", "❌", "🔔", "🎉", "💎",
];
const CATEGORIES = ["COMUNIDAD", "MATERIAS", "PROFESORES", "AULAS Y EVENTOS"];
const GLOBAL_COMMUNITY_SPACE_ID = "00000000-0000-4000-8000-000000000001";
const DEFAULT_COMMUNITY_AVATAR = "/avatars/default-user.png";
const DEFAULT_COMMUNITY_BANNER = "/images/profile/default-new-member-banner.png";

type CommunityAppearanceMode = "onyx" | "bosque" | "ambar" | "brasa" | "aurora" | "orquidea" | "cobalto" | "jade" | "granate" | "glaciar" | "lumen" | "coral" | "safiro";
const COMMUNITY_APPEARANCE_PALETTES: Array<{
  id: CommunityAppearanceMode;
  label: string;
  accent: string;
  canvas: string;
  panel: string;
  raised: string;
}> = [
  { id: "onyx", label: "Ónix", accent: "#B7C0CB", canvas: "#090B0D", panel: "#111418", raised: "#1A1F25" },
  { id: "bosque", label: "Bosque", accent: "#73A889", canvas: "#080E0A", panel: "#101813", raised: "#1A251E" },
  { id: "ambar", label: "Ámbar", accent: "#C5A067", canvas: "#100D08", panel: "#19150E", raised: "#252015" },
  { id: "brasa", label: "Cobre", accent: "#B98260", canvas: "#100B09", panel: "#1B1410", raised: "#291D17" },
  { id: "aurora", label: "Acero", accent: "#9DAAB3", canvas: "#090C0F", panel: "#12171B", raised: "#1D252B" },
  { id: "orquidea", label: "Terracota", accent: "#B97762", canvas: "#100B09", panel: "#1B1310", raised: "#291B16" },
  { id: "cobalto", label: "Grafito", accent: "#858D98", canvas: "#090A0C", panel: "#121417", raised: "#1D2024" },
  { id: "jade", label: "Jade", accent: "#5EAA92", canvas: "#080E0C", panel: "#101915", raised: "#192721" },
  { id: "granate", label: "Granate", accent: "#B36B7C", canvas: "#10090D", panel: "#1B1117", raised: "#291A21" },
  { id: "glaciar", label: "Niebla", accent: "#A9B5B9", canvas: "#0A0D0F", panel: "#13181B", raised: "#1E272B" },
  { id: "lumen", label: "Oliva", accent: "#A29B65", canvas: "#0C0B08", panel: "#18160E", raised: "#242116" },
  { id: "coral", label: "Arcilla", accent: "#C1846C", canvas: "#100B09", panel: "#1B1411", raised: "#2A1D18" },
  { id: "safiro", label: "Carmesí", accent: "#B85E5B", canvas: "#100909", panel: "#1D1110", raised: "#2B1A18" },
];

const CATEGORY_LABELS: Record<string, string> = {
  COMUNIDAD: "Canales",
  MATERIAS: "Áreas ICFES",
  PROFESORES: "Profesores",
  "AULAS Y EVENTOS": "Aulas y eventos",
};
const CHANNEL_ICONS: Record<string, typeof Hash> = {
  general: MessageCircle, memes: Layers3, noticias: Megaphone,
  logros: Trophy, matematicas: Hash, "lectura-critica": BookOpen,
  sociales: BookOpen, "ciencias-naturales": GraduationCap, ingles: GraduationCap,
  "sala-de-profesores": Users, "anuncios-de-clases": Megaphone, eventos: Radio,
};

const CHANNEL_ICON_KEYS: Record<string, typeof Hash> = {
  hash: Hash,
  megaphone: Megaphone,
  "book-open": BookOpen,
  "graduation-cap": GraduationCap,
  "message-circle": MessageCircle,
  radio: Radio,
};


const STAFF_WRITE_ONLY_COMMUNITY_CHANNEL_SLUGS = new Set([
  "anuncios", "announcements", "community-updates", "noticias", "anuncios-de-clases", "memes", "eventos",
]);

const COMMUNITY_ROLE_ICON_PATHS: Record<string, string> = {
  fundador: "/images/community/roles/founder.png",
  administrador: "/images/community/roles/admin.png",
  moderador: "/images/community/roles/moderator.png",
  profesor: "/images/community/roles/professor.png",
  docente: "/images/community/roles/professor.png",
  miembro: "/images/community/roles/miembro.png",
  bot: "/images/bots/keruv-avatar.webp",
};

const COMMUNITY_ARCANGEL_ROLE_ICON_PATH = "/images/community/roles/arcangel.png";
const COMMUNITY_ARCANGEL_BOT_IDS = new Set<string>([RAFAEL_BOT_ID, MIGUEL_BOT_ID]);

function getCommunityBotRoleIcon(botId: string | null | undefined, avatarUrl?: string | null): string {
  if (botId && COMMUNITY_ARCANGEL_BOT_IDS.has(botId)) return COMMUNITY_ARCANGEL_ROLE_ICON_PATH;
  return avatarUrl ?? COMMUNITY_ROLE_ICON_PATHS.bot;
}

const COMMUNITY_ROLE_PRESENTATION: Record<string, { label: string; badgeColor: string; position: number }> = {
  bot: { label: "Ofanim", badgeColor: "#D6B56C", position: -1 },
  fundador: { label: "Founder", badgeColor: "#8B5CF6", position: 0 },
  administrador: { label: "Admin", badgeColor: "#ED4245", position: 10 },
  moderador: { label: "Moderador", badgeColor: "#57F287", position: 20 },
  profesor: { label: "Profesor PeakScore", badgeColor: "#E6B85C", position: 30 },
  docente: { label: "Docente", badgeColor: "#E6B85C", position: 40 },
  colaborador_preicfes: { label: "Colaborador PreICFES", badgeColor: "#DDB36B", position: 60 },
  estudiante: { label: "Estudiante", badgeColor: "#929AA6", position: 100 },
  miembro: { label: "Miembro", badgeColor: "#929AA6", position: 100 },
};

function communityMemberRolePriority(member: CommunityMemberSummary): number {
  const positions = (member.roles ?? [])
    .map((role) => role.position ?? COMMUNITY_ROLE_PRESENTATION[role.role_key]?.position)
    .filter((position): position is number => typeof position === "number" && Number.isFinite(position));
  return positions.length ? Math.min(...positions) : 1000;
}

function getPrimaryCommunityChatRoles(roles: CommunityRole[] = [], isBotMessage = false): CommunityRole[] {
  const visible = roles.filter((role) =>
    role.display_as_badge && !(isBotMessage && role.role_key === "bot"),
  );
  const priority: Record<string, number> = {
    fundador: 0,
    administrador: 10,
    moderador: 20,
    profesor: 30,
    docente: 31,
    colaborador_preicfes: 40,
    estudiante: 50,
    miembro: 60,
  };
  return [...visible].sort((a, b) => {
    const rankA = priority[a.role_key] ?? (100 + (a.position ?? 60));
    const rankB = priority[b.role_key] ?? (100 + (b.position ?? 60));
    return rankA - rankB || a.label.localeCompare(b.label, "es");
  }).slice(0, 1);
}

function effectiveCommunityRoleKeys(assignedRoleKeys: string[]) {
  const assigned = new Set(assignedRoleKeys);
  const inherited: string[] = [];
  if (assigned.has("bot")) return ["bot"];
  if (assigned.has("fundador")) inherited.push("administrador", "moderador", "miembro");
  else if (assigned.has("administrador")) inherited.push("moderador", "miembro");
  else if (assigned.has("moderador")) inherited.push("miembro");
  else if (assigned.has("profesor") || assigned.has("docente")) inherited.push("miembro");
  else inherited.push("miembro");

  return Array.from(new Set([...assigned, ...inherited])).sort((a, b) =>
    (COMMUNITY_ROLE_PRESENTATION[a]?.position ?? 60)
    - (COMMUNITY_ROLE_PRESENTATION[b]?.position ?? 60)
    || a.localeCompare(b, "es"),
  );
}

function withInheritedCommunityMemberRoles(roles: CommunityRole[] = []): CommunityRole[] {
  const byKey = new Map(roles.map((role) => [role.role_key, role]));
  for (const roleKey of effectiveCommunityRoleKeys(roles.map((role) => role.role_key))) {
    if (byKey.has(roleKey)) continue;
    const presentation = COMMUNITY_ROLE_PRESENTATION[roleKey];
    if (!presentation) continue;
    byKey.set(roleKey, {
      role_key: roleKey,
      label: presentation.label,
      badge_color: presentation.badgeColor,
      display_as_badge: true,
      position: presentation.position,
      mentionable: false,
      hoist: roleKey !== "miembro",
    });
  }
  return Array.from(byKey.values()).sort((a, b) =>
    (a.position ?? COMMUNITY_ROLE_PRESENTATION[a.role_key]?.position ?? 60)
    - (b.position ?? COMMUNITY_ROLE_PRESENTATION[b.role_key]?.position ?? 60)
    || a.label.localeCompare(b.label, "es"),
  );
}

function withInheritedCommunityProfileRoles(
  roles: CommunityMemberProfile["roles"] = [],
): CommunityMemberProfile["roles"] {
  const byKey = new Map(roles.map((role) => [role.roleKey, role]));
  for (const roleKey of effectiveCommunityRoleKeys(roles.map((role) => role.roleKey))) {
    if (byKey.has(roleKey)) continue;
    const presentation = COMMUNITY_ROLE_PRESENTATION[roleKey];
    if (presentation) byKey.set(roleKey, {
      roleKey,
      label: presentation.label,
      badgeColor: presentation.badgeColor,
    });
  }
  return Array.from(byKey.values()).sort((a, b) =>
    (COMMUNITY_ROLE_PRESENTATION[a.roleKey]?.position ?? 60)
    - (COMMUNITY_ROLE_PRESENTATION[b.roleKey]?.position ?? 60)
    || a.label.localeCompare(b.label, "es"),
  );
}

function getVisibleCommunityStatus(statusText?: string | null, expiresAt?: string | null) {
  if (!statusText) return "";
  if (!expiresAt) return statusText;
  const expiry = Date.parse(expiresAt);
  return Number.isFinite(expiry) && expiry <= Date.now() ? "" : statusText;
}

function createCommunityProfilePreview(
  member: CommunityMemberSummary,
  viewerId: string,
): CommunityMemberProfile {
  const roles = (member.roles ?? []).map((role) => ({
    roleKey: role.role_key,
    label: role.label,
    badgeColor: role.badge_color,
  }));
  return {
    userId: member.id,
    memberNumber: member.member_number ?? null,
    accountName: member.account_name?.trim() ?? "",
    accountNameReady: Boolean(member.account_name?.trim()),
    cacheTimestamp: Date.now(),
    displayName: member.full_name || "Miembro",
    avatarUrl: member.avatar_url || DEFAULT_COMMUNITY_AVATAR,
    bannerUrl: member.banner_url ?? DEFAULT_COMMUNITY_BANNER,
    bannerType: member.banner_type ?? "image",
    bannerPreviewUrl: null,
    cardColor: member.card_color ?? "#B7D7C3",
    themeColorSecondary: member.theme_color_secondary ?? "#8FB9A6",
    plateStyle: member.plate_style ?? "classic",
    displayNameStyle: member.display_name_style ?? "classic",
    displayNameEffect: member.display_name_effect ?? "plain",
    displayNameAnimation: member.display_name_animation ?? "decrypt",
    displayNameFuzzySettings: member.display_name_fuzzy_settings ?? DEFAULT_FUZZY_TEXT_SETTINGS,
    displayNameColor: member.display_name_color ?? "white",
    displayNameGradientStart: member.display_name_gradient_start ?? "#B86BFF",
    displayNameGradientEnd: member.display_name_gradient_end ?? "#4E9BFF",
    displayNamePrismColors: member.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"],
    accentColor: member.accent_color ?? "#3987FF",
    avatarFrame: member.avatar_frame ?? "none",
    avatarDecorationId: member.avatar_decoration_id ?? "none",
    profileFrameId: member.profile_frame_id ?? "none",
    profileEffectId: member.profile_effect_id ?? "none",
    nameplate: member.nameplate ?? null,
    nameplateReady: true,
    statusExpiresAt: member.status_expires_at ?? null,
    pronouns: member.pronouns ?? "",
    appearanceReady: true,
    statusText: getVisibleCommunityStatus(member.status_text, member.status_expires_at),
    about: member.about ?? "",
    joinedAt: member.joined_at ?? "",
    roles: withInheritedCommunityProfileRoles(roles),
    isOwnProfile: member.id === viewerId,
    isSystemBot: member.isSystemBot,
  };
}

function timeLabel(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}
function dayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(date);
}

function extractCommunityMentionIds(bodies: string[]): string[] {
  const ids = new Set<string>();
  for (const body of bodies) {
    for (const match of body.matchAll(/@\{([0-9a-f-]{36})(?:\|[^{}|\n]{1,80})?\}/gi)) {
      ids.add(match[1]);
      if (ids.size >= 80) return Array.from(ids);
    }
  }
  return Array.from(ids);
}

const COMMUNITY_PROFILE_OPEN_EVENT = "peakscore:community-profile-open";

function dispatchCommunityProfileOpenEvent(memberId: string) {
  if (typeof window === "undefined" || !memberId) return;
  window.dispatchEvent(new CustomEvent<string>(COMMUNITY_PROFILE_OPEN_EVENT, { detail: memberId }));
}

function renderMessageBody(
  body: string,
  viewerId: string | null,
  mentionNames: Record<string, string>,
): ReactNode {
  const mentionPattern = /@everyone\b|@\{([0-9a-f-]{36})(?:\|([^{}|\n]{1,80}))?\}/gi;
  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const match of body.matchAll(mentionPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push(sanitizeBrokenCommunityMentionTokens(body.slice(cursor, index)));
    if (match[0].toLocaleLowerCase("en") === "@everyone") {
      parts.push(
        <span
          key={"mention-everyone-" + index}
          className="community-chat-mention community-chat-mention-everyone"
          title="Mención a todos los integrantes del canal"
        >
          @everyone
        </span>,
      );
      cursor = index + match[0].length;
      continue;
    }

    const mentionedUserId = match[1];
    const displayName = mentionNames[mentionedUserId] || match[2] || "usuario";
    if (displayName) {
      const mentionClassName = "community-chat-mention" +
        (mentionedUserId === viewerId ? " community-chat-mention-self" : "");
      parts.push(
        <button
          type="button"
          key={"mention-" + index}
          className={mentionClassName}
          title={"Abrir perfil de " + displayName}
          aria-label={"Abrir perfil de " + displayName}
          onClick={() => dispatchCommunityProfileOpenEvent(mentionedUserId)}
        >
          @{displayName}
        </button>,
      );
    } else {
      // Never expose an internal Supabase UUID, even when its profile is no longer resolvable.
      parts.push("@usuario");
    }
    cursor = index + match[0].length;
  }

  if (cursor < body.length) parts.push(sanitizeBrokenCommunityMentionTokens(body.slice(cursor)));
  return parts.length ? parts : body;
}

function communityMessageMentionsUser(body: string, viewerId: string | null): boolean {
  if (!viewerId) return false;
  // Accept both persisted forms: @{UUID} and @{UUID|display label}.
  for (const match of body.matchAll(/@\{([0-9a-f-]{36})(?:\|[^{}|\n]{1,80})?\}/gi)) {
    if (match[1].toLocaleLowerCase("en") === viewerId.toLocaleLowerCase("en")) return true;
  }
  return false;
}

type ComposerMentionToken = {
  userId: string;
  rawStart: number;
  rawEnd: number;
  visibleStart: number;
  visibleEnd: number;
  rawText: string;
  visibleText: string;
};

function getComposerMentionTokens(raw: string, mentionNames: Record<string, string>): ComposerMentionToken[] {
  const tokens: ComposerMentionToken[] = [];
  const pattern = /@\{([0-9a-f-]{36})(?:\|([^{}|\n]{1,80}))?\}/gi;
  let rawCursor = 0;
  let visibleCursor = 0;
  for (const match of raw.matchAll(pattern)) {
    const rawStart = match.index ?? 0;
    visibleCursor += raw.slice(rawCursor, rawStart).length;
    const userId = match[1];
    const visibleText = "@" + (mentionNames[userId] || match[2] || "usuario");
    tokens.push({
      userId,
      rawStart,
      rawEnd: rawStart + match[0].length,
      visibleStart: visibleCursor,
      visibleEnd: visibleCursor + visibleText.length,
      rawText: match[0],
      visibleText,
    });
    rawCursor = rawStart + match[0].length;
    visibleCursor += visibleText.length;
  }
  return tokens;
}

function communityComposerVisibleText(raw: string, mentionNames: Record<string, string>): string {
  const tokens = getComposerMentionTokens(raw, mentionNames);
  let result = "";
  let cursor = 0;
  for (const token of tokens) {
    result += raw.slice(cursor, token.rawStart) + token.visibleText;
    cursor = token.rawEnd;
  }
  return result + raw.slice(cursor);
}

function communityRawIndexToVisible(
  raw: string,
  mentionNames: Record<string, string>,
  rawIndex: number,
): number {
  let visibleIndex = rawIndex;
  for (const token of getComposerMentionTokens(raw, mentionNames)) {
    if (rawIndex <= token.rawStart) break;
    if (rawIndex < token.rawEnd) {
      return rawIndex - token.rawStart < token.rawText.length / 2
        ? token.visibleStart
        : token.visibleEnd;
    }
    visibleIndex -= token.rawText.length - token.visibleText.length;
  }
  return Math.max(0, visibleIndex);
}

function communityVisibleIndexToRaw(
  raw: string,
  mentionNames: Record<string, string>,
  visibleIndex: number,
): number {
  const tokens = getComposerMentionTokens(raw, mentionNames);
  let offset = 0;
  for (const token of tokens) {
    if (visibleIndex <= token.visibleStart) return visibleIndex + offset;
    if (visibleIndex < token.visibleEnd) {
      return visibleIndex - token.visibleStart < token.visibleText.length / 2
        ? token.rawStart
        : token.rawEnd;
    }
    offset += token.rawText.length - token.visibleText.length;
  }
  return Math.max(0, Math.min(raw.length, visibleIndex + offset));
}

function reconcileVisibleComposerEdit(
  previousRaw: string,
  nextVisible: string,
  mentionNames: Record<string, string>,
): { raw: string } {
  const previousVisible = communityComposerVisibleText(previousRaw, mentionNames);
  let prefix = 0;
  while (prefix < previousVisible.length && prefix < nextVisible.length
    && previousVisible[prefix] === nextVisible[prefix]) prefix++;
  let suffix = 0;
  while (suffix < previousVisible.length - prefix && suffix < nextVisible.length - prefix
    && previousVisible[previousVisible.length - 1 - suffix] === nextVisible[nextVisible.length - 1 - suffix]) suffix++;

  const preservedTokens: Array<{ start: number; end: number; rawText: string }> = [];
  for (const token of getComposerMentionTokens(previousRaw, mentionNames)) {
    if (token.visibleEnd <= prefix) {
      preservedTokens.push({ start: token.visibleStart, end: token.visibleEnd, rawText: token.rawText });
    } else if (token.visibleStart >= previousVisible.length - suffix) {
      const nextStart = nextVisible.length - (previousVisible.length - token.visibleStart);
      preservedTokens.push({ start: nextStart, end: nextStart + token.visibleText.length, rawText: token.rawText });
    }
  }

  let raw = "";
  let cursor = 0;
  for (const token of preservedTokens.sort((a, b) => a.start - b.start)) {
    if (token.start < cursor || token.end > nextVisible.length) continue;
    raw += nextVisible.slice(cursor, token.start) + token.rawText;
    cursor = token.end;
  }
  raw += nextVisible.slice(cursor);
  return { raw };
}

function sanitizeBrokenCommunityMentionTokens(value: string): string {
  return value.replace(
    /@\{(?![0-9a-f-]{36}(?:\|[^{}\n]{1,80})?\})[0-9a-f-]{8,36}(?:\|[^{}\s|]{1,80})?\}?|@([0-9a-f-]{36})(?:\|[^{}\s|]{1,80})?\}?/gi,
    "@usuario",
  );
}


function communityThemeLuminance(hex: string) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : 'B7D7C3';
  const channels = [0, 2, 4].map((index) => parseInt(clean.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function communityThemeText(first: string, second: string) {
  const a = /^#[0-9a-f]{6}$/i.test(first) ? first.slice(1) : 'B7D7C3';
  const b = /^#[0-9a-f]{6}$/i.test(second) ? second.slice(1) : '8FB9A6';
  const samples = Array.from({ length: 9 }, (_, step) => {
    const amount = step / 8;
    const values = [0, 2, 4].map((index) => Math.round(
      parseInt(a.slice(index, index + 2), 16) * (1 - amount)
      + parseInt(b.slice(index, index + 2), 16) * amount
    ).toString(16).padStart(2, '0'));
    return '#' + values.join('');
  });
  const ratio = (foreground: string, background: string) => {
    const fg = communityThemeLuminance(foreground);
    const bg = communityThemeLuminance(background);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  };
  const lightInk = '#F7F8FA';
  const darkInk = '#17191F';
  const lightWorst = Math.min(...samples.map((sample) => ratio(lightInk, sample)));
  const darkWorst = Math.min(...samples.map((sample) => ratio(darkInk, sample)));
  return lightWorst >= darkWorst ? lightInk : darkInk;
}
function communityNameCharacters(value: string) {
  const IntlWithSegmenter = Intl as unknown as {
    Segmenter?: new (locale?: string, options?: { granularity: "grapheme" }) => {
      segment: (input: string) => Iterable<{ segment: string }>;
    };
  };
  if (IntlWithSegmenter.Segmenter) {
    return Array.from(new IntlWithSegmenter.Segmenter(undefined, { granularity: "grapheme" }).segment(value), (part) => part.segment);
  }
  return Array.from(value);
}

function CommunityStaticName({ value, className, style, tag = "span" }: {
  value: string;
  className: string;
  style?: React.CSSProperties;
  tag?: "span" | "strong" | "h2" | "h3";
}) {
  const Tag = tag;
  const characters = communityNameCharacters(value);
  const fitScale = Math.max(0.72, 1 - Math.max(0, characters.length - 18) * 0.008);
  const tagScale = tag === "h2" ? 1.5 : tag === "h3" ? 1.17 : 1;
  const chromaScale = Math.max(2.6, characters.length);
  const safeStyle = {
    ...style,
    ...(tag === "span" ? {} : { fontSize: (fitScale * tagScale).toFixed(3) + "em" }),
    "--ps-chroma-char-count": Math.max(1, characters.length),
    "--ps-chroma-background-size": chromaScale * 100 + "%",
    "--ps-chroma-shift-end": (chromaScale / (chromaScale - 1) * 100) + "%",
    maxWidth: "100%",
  } as React.CSSProperties;
  return <Tag className={className + " ps-community-name-static"} style={safeStyle}>{value}</Tag>;
}

function CommunityAnimatedName({ value, animation, className, style, tag = "strong", id, previewMode = false }: {
  value: string;
  animation: CommunityDisplayNameAnimation;
  className: string;
  style?: React.CSSProperties;
  tag?: "strong" | "span" | "h2" | "h3";
  id?: string;
  previewMode?: boolean;
}) {
  const Tag = tag;
  // Legacy animation values remain readable from existing profiles, but are
  // intentionally not rendered on this branch. Typography and finishes remain.
  void animation;
  void id;
  void previewMode;
  const characters = communityNameCharacters(value);
  const fitScale = Math.max(0.72, 1 - Math.max(0, characters.length - 18) * 0.008);
  const tagScale = tag === "h2" ? 1.5 : tag === "h3" ? 1.17 : 1;
  const safeStyle = {
    ...style,
    fontSize: (fitScale * tagScale).toFixed(3) + "em",
    maxWidth: "100%",
  } as React.CSSProperties;
  return <Tag className={className + " ps-community-name-static"} style={safeStyle}>{value}</Tag>;
}

const COMMUNITY_PROFILE_MEDIA_PRELOADS = new Map<string, Promise<void>>();
const COMMUNITY_PROFILE_OPEN_DEADLINE_MS = 2450;

function preloadCommunityProfileImage(src: string, timeoutMs = 2200) {
  if (!src) return Promise.resolve();
  const key = "image:" + src;
  const cached = COMMUNITY_PROFILE_MEDIA_PRELOADS.get(key);
  if (cached) return cached;
  const task = new Promise<void>((resolve, reject) => {
    const image = new window.Image();
    let settled = false;
    const timeout = window.setTimeout(() => {
      finish(new Error("La imagen del perfil tardó demasiado en cargar."));
    }, timeoutMs);
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      if (error) reject(error);
      else resolve();
    };
    const onLoad = () => {
      // Keep the timeout active until decoding finishes, not only until load fires.
      if (typeof image.decode === "function") {
        void image.decode().then(() => finish()).catch(() => finish());
      } else {
        finish();
      }
    };
    image.onload = onLoad;
    image.onerror = () => finish(new Error("No se pudo preparar una imagen del perfil."));
    image.src = src;
    if (image.complete && image.naturalWidth > 0) onLoad();
  });
  COMMUNITY_PROFILE_MEDIA_PRELOADS.set(key, task);
  void task.catch(() => COMMUNITY_PROFILE_MEDIA_PRELOADS.delete(key));
  return task;
}

function preloadCommunityProfileVideo(src: string, timeoutMs = 2200) {
  if (!src) return Promise.resolve();
  const key = "video:" + src;
  const cached = COMMUNITY_PROFILE_MEDIA_PRELOADS.get(key);
  if (cached) return cached;
  const task = new Promise<void>((resolve, reject) => {
    const video = document.createElement("video");
    let settled = false;
    let timeout = 0;
    function cleanup() {
      window.clearTimeout(timeout);
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("error", onError);
    }
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      cleanup();
      video.pause();
      if (error) reject(error);
      else resolve();
    }
    function onReady() {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) finish();
    }
    function onError() {
      finish(new Error("No se pudo preparar el banner animado del perfil."));
    }
    timeout = window.setTimeout(() => {
      finish(new Error("El banner animado tardó demasiado en preparar su primer fotograma."));
    }, timeoutMs);
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.addEventListener("loadeddata", onReady);
    video.addEventListener("canplay", onReady);
    video.addEventListener("error", onError);
    video.src = src;
    video.load();
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) onReady();
  });
  COMMUNITY_PROFILE_MEDIA_PRELOADS.set(key, task);
  void task.catch(() => COMMUNITY_PROFILE_MEDIA_PRELOADS.delete(key));
  return task;
}

async function preloadCommunityProfileMedia(profile: CommunityMemberProfile) {
  const tasks: Promise<void>[] = [];
  const avatarUrl = profile.avatarUrl || DEFAULT_COMMUNITY_AVATAR;
  tasks.push(preloadCommunityProfileImage(avatarUrl));

  for (const role of profile.roles ?? []) {
    const roleIcon = role.roleKey === "bot" && profile.isSystemBot
      ? getCommunityBotRoleIcon(profile.userId, profile.avatarUrl)
      : COMMUNITY_ROLE_ICON_PATHS[role.roleKey] ?? COMMUNITY_ROLE_ICON_PATHS.miembro;
    if (roleIcon) tasks.push(preloadCommunityProfileImage(roleIcon));
  }

  // Nameplate video is decorative and can take several seconds to decode.
  // Never put it on the critical path for opening a profile; the card and its
  // banner must be ready independently of cosmetic motion.
  await Promise.all(tasks);
}

async function preloadCommunityProfileBanner(profile: CommunityMemberProfile): Promise<Pick<CommunityMemberProfile, "bannerUrl" | "bannerType" | "bannerPreviewUrl">> {
  const bannerUrl = profile.bannerUrl || DEFAULT_COMMUNITY_BANNER;
  const bannerType = profile.bannerUrl && profile.bannerType === "video" ? "video" : "image";

  if (bannerType === "video") {
    const previewUrl = profile.bannerPreviewUrl || null;
    if (previewUrl) {
      // The decoded poster is the visible banner. Warm the MP4 in parallel;
      // its animation is optional, but its static artwork is not.
      await preloadCommunityProfileImage(previewUrl, 2000);
      void preloadCommunityProfileVideo(bannerUrl, 2200).catch(() => undefined);
      return { bannerUrl: profile.bannerUrl ?? null, bannerType: "video", bannerPreviewUrl: previewUrl };
    }

    // A video without a poster must decode its first frame before reveal.
    await preloadCommunityProfileVideo(bannerUrl, 2200);
    return { bannerUrl: profile.bannerUrl ?? null, bannerType: "video", bannerPreviewUrl: null };
  }

  // Keep a custom banner intact. A timeout/error surfaces the retry state;
  // it must never silently replace a member's banner with generic artwork.
  await preloadCommunityProfileImage(bannerUrl, 2200);
  return { bannerUrl: profile.bannerUrl ?? null, bannerType: "image", bannerPreviewUrl: null };
}

async function persistCommunityPosterThumbnail(posterId: string, video: HTMLVideoElement): Promise<string | null> {
  try {
    if (!video.videoWidth || !video.videoHeight) return null;
    const scale = Math.min(1, 640 / video.videoWidth, 360 / video.videoHeight);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return null;
    context.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.76));
    if (!blob || blob.size <= 0 || blob.size > 450 * 1024) return null;

    const form = new FormData();
    form.set("id", posterId);
    form.set("thumbnail", new File([blob], "banner-preview.jpg", { type: "image/jpeg" }));
    const response = await fetch("/api/community/poster-collection/thumbnail", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
    const payload = await response.json().catch(() => null) as { thumbnailUrl?: string; error?: string } | null;
    return response.ok && typeof payload?.thumbnailUrl === "string" ? payload.thumbnailUrl : null;
  } catch {
    // The video itself remains usable; preview persistence is a best-effort cache fill.
    return null;
  }
}


type CommunityReadMarker = { channel_id: string; last_read_at: string };
type CommunityReadClient = {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        in(column: string, values: string[]): PromiseLike<{
          data: CommunityReadMarker[] | null;
          error: { code?: string } | null;
        }>;
      };
    };
    upsert(
      values: { user_id: string; channel_id: string; last_read_at: string },
      options: { onConflict: string },
    ): PromiseLike<{ error: { code?: string } | null }>;
  };
};

export default function CommunityPage() {
  // Initialize the selected space before effects and derived moderation values.
  const [activeSpace, setActiveSpace] = useState<CommunitySpace | null>(null);
  const activeSpaceBannerMediaKind = communitySpaceBannerMediaKind(activeSpace?.banner_path);

  useEffect(() => {
    let active = true;
    let idleToken: number | null = null;
    let fallbackTimer: number | null = null;
    const idleWindow = window as typeof window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const loadNameEffects = () => {
      if (!active) return;
      void loadCommunityNameEffectsStyles().catch((styleError: unknown) => {
        keepCommunityDiagnosticsPrivate("[PeakScore Community] Name effect styles are not available yet.", styleError);
      });
    };
    if (idleWindow.requestIdleCallback) {
      idleToken = idleWindow.requestIdleCallback(loadNameEffects, { timeout: 1200 });
    } else {
      fallbackTimer = window.setTimeout(loadNameEffects, 900);
    }
    return () => {
      active = false;
      if (idleToken !== null) idleWindow.cancelIdleCallback?.(idleToken);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, []);

  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [isFounder, setIsFounder] = useState(false);
  const [communityAccessRestriction, setCommunityAccessRestriction] = useState<CommunityAccessRestriction | null>(null);
  const [communityTimeoutRestriction, setCommunityTimeoutRestriction] = useState<CommunityTimeoutRestriction | null>(null);
  const [communityRaidHoldExpiresAt, setCommunityRaidHoldExpiresAt] = useState<string | null>(null);
  const [communityMiguelUrgentHoldExpiresAt, setCommunityMiguelUrgentHoldExpiresAt] = useState<string | null>(null);
  const [communityMiguelUrgentHoldReason, setCommunityMiguelUrgentHoldReason] = useState<string | null>(null);
  const [communityClockNow, setCommunityClockNow] = useState(() => Date.now());
  const communityTimeoutExpiresAt = communityTimeoutRestriction?.expires_at ?? null;
  const communityTimeoutRemainingSeconds = communityTimeoutExpiresAt
    ? Math.max(0, Math.ceil((Date.parse(communityTimeoutExpiresAt) - communityClockNow) / 1000))
    : 0;
  const communityRaidHoldRemainingSeconds = communityRaidHoldExpiresAt
    ? Math.max(0, Math.ceil((Date.parse(communityRaidHoldExpiresAt) - communityClockNow) / 1000))
    : 0;
  const communityMiguelUrgentHoldRemainingSeconds = communityMiguelUrgentHoldExpiresAt
    ? Math.max(0, Math.ceil((Date.parse(communityMiguelUrgentHoldExpiresAt) - communityClockNow) / 1000))
    : 0;
  const isCommunityTimedOut = communityTimeoutRemainingSeconds > 0;
  const isCommunityRaidHeld = communityRaidHoldRemainingSeconds > 0;
  const isCommunityMiguelUrgentHeld = activeSpace?.space_type !== "preicfes"
    && communityMiguelUrgentHoldRemainingSeconds > 0;
  const isCommunityInteractionBlocked = isCommunityTimedOut || isCommunityRaidHeld || isCommunityMiguelUrgentHeld;
  const communityWriteHoldRemainingSeconds = isCommunityTimedOut
    ? communityTimeoutRemainingSeconds
    : isCommunityMiguelUrgentHeld
      ? communityMiguelUrgentHoldRemainingSeconds
      : communityRaidHoldRemainingSeconds;
  const communityWriteHoldExpiresAt = isCommunityTimedOut
    ? communityTimeoutRestriction?.expires_at ?? null
    : isCommunityMiguelUrgentHeld
      ? communityMiguelUrgentHoldExpiresAt
      : isCommunityRaidHeld ? communityRaidHoldExpiresAt : null;

  useEffect(() => {
    if (!communityTimeoutExpiresAt && !communityRaidHoldExpiresAt && !communityMiguelUrgentHoldExpiresAt) {
      return;
    }
    const tick = () => {
      const now = Date.now();
      setCommunityClockNow(now);
      if (communityTimeoutExpiresAt) {
        const expiresAt = Date.parse(communityTimeoutExpiresAt);
        if (!Number.isFinite(expiresAt) || expiresAt <= now) setCommunityTimeoutRestriction(null);
      }
      if (communityRaidHoldExpiresAt) {
        const expiresAt = Date.parse(communityRaidHoldExpiresAt);
        if (!Number.isFinite(expiresAt) || expiresAt <= now) setCommunityRaidHoldExpiresAt(null);
      }
      if (communityMiguelUrgentHoldExpiresAt) {
        const expiresAt = Date.parse(communityMiguelUrgentHoldExpiresAt);
        if (!Number.isFinite(expiresAt) || expiresAt <= now) {
          setCommunityMiguelUrgentHoldExpiresAt(null);
          setCommunityMiguelUrgentHoldReason(null);
        }
      }
    };
    const frame = window.requestAnimationFrame(tick);
    const intervalId = window.setInterval(tick, 1000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(intervalId);
    };
  }, [communityTimeoutExpiresAt, communityRaidHoldExpiresAt, communityMiguelUrgentHoldExpiresAt]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const refreshTimeoutStatus = async () => {
      const { data, error } = await supabase.rpc("get_my_community_access_status");
      if (!active || error || !data || typeof data !== "object") return;
      const status = data as {
        restriction_type?: unknown;
        reason?: unknown;
        issued_at?: unknown;
        expires_at?: unknown;
      };
      if (
        status.restriction_type === "timeout"
        && typeof status.expires_at === "string"
        && Date.parse(status.expires_at) > Date.now()
      ) {
        setCommunityTimeoutRestriction({
          reason: typeof status.reason === "string" ? status.reason : "Silencio temporal aplicado por RAFAEL.",
          issued_at: typeof status.issued_at === "string" ? status.issued_at : new Date().toISOString(),
          expires_at: status.expires_at,
        });
      } else {
        setCommunityTimeoutRestriction(null);
      }
    };
    const onFocus = () => void refreshTimeoutStatus();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refreshTimeoutStatus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [userId]);
  const [founderStudioOpen, setFounderStudioOpen] = useState(false);
  const [founderStudioTab, setFounderStudioTab] = useState<"branding" | "channels">("branding");
  const [founderStudioAction, setFounderStudioAction] = useState<"create-channel" | "create-category" | null>(null);
  const [founderStudioChannelId, setFounderStudioChannelId] = useState<string | null>(null);
  const [communityServerMenuOpen, setCommunityServerMenuOpen] = useState(false);
  const communityServerMenuRef = useRef<HTMLDivElement | null>(null);
  const [profile, setProfile] = useState<CommunityMemberSummary | null>(null);
  const [selectedCommunityProfile, setSelectedCommunityProfile] = useState<CommunityMemberProfile | null>(null);
  const keruvProfileAudioRef = useRef<HTMLAudioElement | null>(null);
  const communityHeaderBannerAudioRef = useRef<HTMLAudioElement | null>(null);
  const [communityHeaderBannerAudioPlaying, setCommunityHeaderBannerAudioPlaying] = useState(false);
  const toggleCommunityHeaderBannerAudio = useCallback(() => {
    const audio = communityHeaderBannerAudioRef.current;
    if (!audio) return;
    if (!audio.paused) { audio.pause(); return; }
    void audio.play().catch(() => setCommunityHeaderBannerAudioPlaying(false));
  }, []);
  useEffect(() => {
    const audio = communityHeaderBannerAudioRef.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset playback UI when the selected community banner changes.
    setCommunityHeaderBannerAudioPlaying(false);
    if (audio) { audio.pause(); audio.currentTime = 0; }
    return () => audio?.pause();
  }, [activeSpace?.banner_url]);

  const communityMessageNotificationAudioRef = useRef<HTMLAudioElement | null>(null);
  const playCommunityMessageNotification = useCallback(() => {
    if (typeof window === "undefined") return;
    const audio = communityMessageNotificationAudioRef.current
      ?? new Audio("https://cdn.freesound.org/previews/269/269189_4409114-hq.mp3");
    audio.preload = "auto";
    audio.volume = 0.24;
    communityMessageNotificationAudioRef.current = audio;
    // Coalesce message bursts instead of restarting the same alert repeatedly.
    if (!audio.paused && !audio.ended) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // Browsers may block playback until the visitor has interacted with the page.
    });
  }, []);
  useEffect(() => {
    const audio = new Audio("https://cdn.freesound.org/previews/269/269189_4409114-hq.mp3");
    audio.preload = "auto";
    audio.volume = 0.24;
    communityMessageNotificationAudioRef.current = audio;
    audio.load();
    return () => {
      audio.pause();
      audio.src = "";
      communityMessageNotificationAudioRef.current = null;
    };
  }, []);
  const [keruvProfileAudioBlocked, setKeruvProfileAudioBlocked] = useState(false);
  const profileFromUrlRef = useRef<string | null>(null);
  const communityProfileRequestRef = useRef(0);
  const communityProfileRetryTimerRef = useRef<number | null>(null);
  const communityProfileBannerRevealRef = useRef<string | null>(null);
  const communityPosterThumbnailRequestsRef = useRef<Set<string>>(new Set());
  const communityProfileCloseRef = useRef<HTMLButtonElement | null>(null);
  const [communityProfileLoading, setCommunityProfileLoading] = useState(false);
  const [communityProfileTransitioning, setCommunityProfileTransitioning] = useState(false);
  const [communityProfilePendingId, setCommunityProfilePendingId] = useState<string | null>(null);
  const communityProfileCacheRef = useRef(new Map<string, CommunityMemberProfile>([
    [KERUV_BOT_ID, KERUV_BOT_PROFILE],
    [RAFAEL_BOT_ID, RAFAEL_BOT_PROFILE],
    [MIGUEL_BOT_ID, MIGUEL_BOT_PROFILE],
  ]));
  const communityProfileFetchesRef = useRef(new Map<string, Promise<CommunityMemberProfile>>());
  const communityProfilePreparationsRef = useRef(new Map<string, Promise<CommunityMemberProfile>>());
  const [communityProfileStudioOpen, setCommunityProfileStudioOpen] = useState(false);
  const [communityProfileError, setCommunityProfileError] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [communityChannelCategories, setCommunityChannelCategories] = useState<CommunityChannelCategory[]>([]);
  const [communitySpaces, setCommunitySpaces] = useState<CommunitySpace[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [meetingJoinRequested, setMeetingJoinRequested] = useState(false);
  const [meetingJoinCompleted, setMeetingJoinCompleted] = useState(false);
  const [meetingJoinError, setMeetingJoinError] = useState("");
  const [joinedMeetingChannel, setJoinedMeetingChannel] = useState<Channel | null>(null);
  const meetingMobilePanelActionsRef = useRef<MeetingMobilePanelActions | null>(null);
  const meetingMobileHeaderActionsRef = useRef<HTMLDivElement | null>(null);
  const handleMeetingMobilePanelActionsChange = useCallback((actions: MeetingMobilePanelActions | null) => {
    meetingMobilePanelActionsRef.current = actions;
    const header = meetingMobileHeaderActionsRef.current;
    if (!header) return;

    const participantsOpen = actions?.participantsOpen ?? false;
    const chatOpen = actions?.chatOpen ?? false;
    const syncButton = (
      panel: "participants" | "chat",
      isOpen: boolean,
      openLabel: string,
      closeLabel: string,
    ) => {
      const button = header.querySelector<HTMLButtonElement>('[data-meeting-panel="' + panel + '"]');
      if (!button) return;
      button.classList.toggle("is-active", isOpen);
      button.setAttribute("aria-expanded", String(isOpen));
      button.setAttribute("aria-label", isOpen ? closeLabel : openLabel);
    };

    syncButton("participants", participantsOpen, "Mostrar participantes", "Ocultar participantes");
    syncButton("chat", chatOpen, "Abrir chat de la reunión", "Cerrar chat de la reunión");
  }, []);
  useEffect(() => {
    // The CSP derives this endpoint from server-side LIVEKIT_URL. Reuse that
    // public WebSocket host without exposing the LiveKit API key or secret.
    const endpoint = document.querySelector<HTMLMetaElement>('meta[name="peakscore-livekit-url"]')?.content;
    prewarmMeetingTransport(endpoint);
  }, []);

  const [messages, setMessages] = useState<Message[]>([]);
  const [messageHistoryLoading, setMessageHistoryLoading] = useState(false);
  const [mentionDisplayNames, setMentionDisplayNames] = useState<Record<string, string>>({});
  const draftRef = useRef("");
  const draftRenderTimeoutRef = useRef<number | null>(null);
  const composerCursorRef = useRef(0);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<string | null>(null);
  const [composerActionsOpen, setComposerActionsOpen] = useState(false);
  const [pollComposerOpen, setPollComposerOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [pollDurationHours, setPollDurationHours] = useState(24);
  const [pollAllowMultiple, setPollAllowMultiple] = useState(false);
  const [pollSubmitting, setPollSubmitting] = useState(false);
  const [pollError, setPollError] = useState("");
  const [communityPollsByMessageId, setCommunityPollsByMessageId] = useState<Record<string, CommunityPoll>>({});
  const [pollSelectionsByMessageId, setPollSelectionsByMessageId] = useState<Record<string, number[]>>({});
  const [pollResultsVisibleByMessageId, setPollResultsVisibleByMessageId] = useState<Record<string, boolean>>({});
  const [pollVotingByMessageId, setPollVotingByMessageId] = useState<Record<string, boolean>>({});
  const pollVoteInFlightRef = useRef<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [reactionPickerFor, setReactionPickerFor] = useState<string | null>(null);
  const [messageMenuFor, setMessageMenuFor] = useState<string | null>(null);
  const hoveredMessageActionsRef = useRef<HTMLElement | null>(null);
  const [copyFeedbackFor, setCopyFeedbackFor] = useState<{ messageId: string; status: "copied" | "failed" } | null>(null);
  const copyFeedbackTimeoutRef = useRef<number | null>(null);
  const [messageMenuPlacement, setMessageMenuPlacement] = useState<{
    messageId: string;
    left: number;
    top: number;
  } | null>(null);
  const [reactionPickerPlacement, setReactionPickerPlacement] = useState<{
    messageId: string;
    left: number;
    top: number;
  } | null>(null);

  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<{ url: string; alt: string } | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [deleteMessageError, setDeleteMessageError] = useState("");
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);

  useEffect(() => {
    if (!messageMenuFor && !reactionPickerFor) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const insideInteractiveSurface = event.composedPath().some((entry) => {
        if (!(entry instanceof Element)) return false;
        return Boolean(entry.closest(
          ".community-message-context-menu-portal, .community-message-reaction-picker-portal, .community-message-more-trigger, .community-chat-reaction-action",
        ));
      });
      if (insideInteractiveSurface) return;
      setMessageMenuFor(null);
      setMessageMenuPlacement(null);
      setReactionPickerFor(null);
      setReactionPickerPlacement(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMessageMenuFor(null);
      setMessageMenuPlacement(null);
      setReactionPickerFor(null);
      setReactionPickerPlacement(null);
    };
    const closeOnViewportChange = (event?: Event) => {
      const target = event?.target;
      if (target instanceof Element && target.closest(
        ".community-message-context-menu-portal, .community-message-reaction-picker-portal",
      )) return;
      setMessageMenuFor(null);
      setMessageMenuPlacement(null);
      setReactionPickerFor(null);
      setReactionPickerPlacement(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeOnViewportChange);
    window.addEventListener("scroll", closeOnViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeOnViewportChange);
      window.removeEventListener("scroll", closeOnViewportChange, true);
    };
  }, [messageMenuFor, reactionPickerFor]);

  useEffect(() => () => {
    if (copyFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(copyFeedbackTimeoutRef.current);
    }
    if (communityProfileRetryTimerRef.current !== null) {
      window.clearTimeout(communityProfileRetryTimerRef.current);
      communityProfileRetryTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!attachmentFile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the object URL is derived from a newly selected File.
      setAttachmentPreviewUrl(null);
      return;
    }
    const previewUrl = URL.createObjectURL(attachmentFile);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publish the browser-created preview URL for this File.
    setAttachmentPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [attachmentFile]);

  useEffect(() => {
    if (!attachmentPreview) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleAttachmentPreviewKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setAttachmentPreview(null);
      }
    }
    window.addEventListener("keydown", handleAttachmentPreviewKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleAttachmentPreviewKeyDown);
    };
  }, [attachmentPreview]);

  useEffect(() => {
    if (!messageToDelete) return;
    function handleDeleteDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !deletingMessage) {
        event.preventDefault();
        setMessageToDelete(null);
        setDeleteMessageError("");
      }
    }
    document.addEventListener("keydown", handleDeleteDialogKeyDown);
    return () => document.removeEventListener("keydown", handleDeleteDialogKeyDown);
  }, [messageToDelete, deletingMessage]);
  const [editingDraft, setEditingDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [mentionSearchQuery, setMentionSearchQuery] = useState<string | null>(null);
  const [mentionAnchorIndex, setMentionAnchorIndex] = useState<number | null>(null);
  const [mentionSuggestions, setMentionSuggestions] = useState<MentionMember[]>([]);
  const [mentionActiveIndex, setMentionActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [error, setError] = useState("");
  const [isCommunityOnline, setIsCommunityOnline] = useState(true);
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(false);

  const [onlineMemberIds, setOnlineMemberIds] = useState<string[]>([]);
  const [voiceParticipantsByChannel, setVoiceParticipantsByChannel] = useState<Record<string, CommunityVoiceParticipant[]>>({});
  const [communityTypingUsers, setCommunityTypingUsers] = useState<CommunityTypingUser[]>([]);
  const [presenceReconnectKey, setPresenceReconnectKey] = useState(0);
  const [communityMembers, setCommunityMembers] = useState<CommunityMemberSummary[]>([]);
  const [communityMembersLoading, setCommunityMembersLoading] = useState(true);
  const [communityMembersError, setCommunityMembersError] = useState(false);
  const [memberListOpen, setMemberListOpen] = useState(false);
  const [mobileMembersDismissing, setMobileMembersDismissing] = useState(false);
  const mobileMembersDragRef = useRef<{ pointerId: number; startY: number; lastY: number; lastAt: number; velocityY: number; nextY: number; panel: HTMLElement; dragging: boolean } | null>(null);
  const mobileMembersDragFrameRef = useRef<number | null>(null);
  // Keep the lightweight mobile roster shell mounted so channel→members
  // navigation never waits for a React commit during an active finger gesture.
  const [mobileMembersMounted, setMobileMembersMounted] = useState(true);
  const [isMobileCommunityViewport, setIsMobileCommunityViewport] = useState(false);
  const [isMobileMeetingViewport, setIsMobileMeetingViewport] = useState(false);

  useEffect(() => {
    // The shared Supabase browser client owns auth refresh and realtime
    // transport globally. This effect only coordinates the community UI.
    const handleOffline = () => {
      setIsCommunityOnline(false);
      setLoading(false);
      setError(COMMUNITY_OFFLINE_MESSAGE);
      setSending(false);
      setUploadingAttachment(false);
    };
    const handleOnline = () => {
      setIsCommunityOnline(true);
      setLoading(true);
      setError((current) => current === COMMUNITY_OFFLINE_MESSAGE ? "" : current);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    if (!navigator.onLine) handleOffline();

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  useEffect(() => {
    
    const portraitTabletQuery = "(min-width: 681px) and (max-width: 1180px) and (orientation: portrait)";
    const landscapeTouchTabletQuery = "(min-width: 681px) and (max-width: 1440px) and (orientation: landscape) and ((pointer: coarse) or (max-aspect-ratio: 3/2))";
    const mobileQuery = window.matchMedia("(max-width: 680px), " + portraitTabletQuery + ", " + landscapeTouchTabletQuery);
    const tabletLandscapeQuery = window.matchMedia(landscapeTouchTabletQuery);
    const meetingMobileQuery = window.matchMedia("(max-width: 760px), " + portraitTabletQuery + ", " + landscapeTouchTabletQuery);
    const syncMemberPanelToViewport = () => {
      const mobileNavigation = mobileQuery.matches;
      setIsMobileCommunityViewport(mobileNavigation);
      setIsMobileMeetingViewport(meetingMobileQuery.matches);
      // Touch tablets use the same swipe-first navigation in both orientations.
      // Wide desktop layouts retain the persistent member rail.
      setMemberListOpen(!mobileNavigation && !tabletLandscapeQuery.matches);
      // The member sheet shell stays warm on touch layouts; expensive roster
      // data is loaded separately and can finish while the chat remains usable.
      setMobileMembersMounted(true);
    };
    syncMemberPanelToViewport();
    mobileQuery.addEventListener("change", syncMemberPanelToViewport);
    meetingMobileQuery.addEventListener("change", syncMemberPanelToViewport);
    tabletLandscapeQuery.addEventListener("change", syncMemberPanelToViewport);
    return () => {
      mobileQuery.removeEventListener("change", syncMemberPanelToViewport);
      meetingMobileQuery.removeEventListener("change", syncMemberPanelToViewport);
      tabletLandscapeQuery.removeEventListener("change", syncMemberPanelToViewport);
    };
  }, []);

  const refreshMiguelUrgentHold = useCallback(async () => {
    if (!userId || activeSpace?.space_type === "preicfes") {
      setCommunityMiguelUrgentHoldExpiresAt(null);
      setCommunityMiguelUrgentHoldReason(null);
      return;
    }
    const { data, error } = await supabase.rpc("get_my_miguel_global_hold");
    if (error) {
      reportMiguelStatusRpcError("get_my_miguel_global_hold", error);
      return;
    }
    const status = data && typeof data === "object"
      ? data as { active?: unknown; expires_at?: unknown; reason?: unknown }
      : null;
    if (status?.active === true && typeof status.expires_at === "string"
      && Date.parse(status.expires_at) > Date.now()) {
      setCommunityMiguelUrgentHoldExpiresAt(status.expires_at);
      setCommunityMiguelUrgentHoldReason(typeof status.reason === "string" ? status.reason : null);
    } else {
      setCommunityMiguelUrgentHoldExpiresAt(null);
      setCommunityMiguelUrgentHoldReason(null);
    }
  }, [userId, activeSpace?.space_type]);

  const activateMiguelUrgentHoldFromResponse = useCallback((hold: { expires_at?: string | null; reason?: string | null } | undefined) => {
    if (!hold?.expires_at || Date.parse(hold.expires_at) <= Date.now()) return false;
    setCommunityMiguelUrgentHoldExpiresAt(hold.expires_at);
    setCommunityMiguelUrgentHoldReason(typeof hold.reason === "string" ? hold.reason : null);
    setReplyingTo(null);
    setAttachmentFile(null);
    setComposerActionsOpen(false);
    setComposerEmojiOpen(false);
    setReactionPickerFor(null);
    setPollComposerOpen(false);
    return true;
  }, [setReplyingTo, setAttachmentFile, setComposerActionsOpen, setComposerEmojiOpen, setReactionPickerFor, setPollComposerOpen]);

  const refreshMiguelRaidHold = useCallback(async () => {
    if (!userId || activeSpace?.space_type === "preicfes") {
      setCommunityRaidHoldExpiresAt(null);
      return;
    }
    const { data, error } = await supabase.rpc("get_my_miguel_raid_hold");
    if (error) {
      // Keep the last confirmed state on transient failures. The database
      // triggers remain authoritative even when the UI cannot refresh.
      reportMiguelStatusRpcError("get_my_miguel_raid_hold", error);
      return;
    }
    const status = data && typeof data === "object"
      ? data as { active?: unknown; expires_at?: unknown }
      : null;
    if (status?.active === true && typeof status.expires_at === "string"
      && Date.parse(status.expires_at) > Date.now()) {
      setCommunityRaidHoldExpiresAt(status.expires_at);
    } else {
      setCommunityRaidHoldExpiresAt(null);
    }
  }, [userId, activeSpace?.space_type]);

  useEffect(() => {
    if (!userId) {
      const clearFrame = window.requestAnimationFrame(() => {
        setCommunityMiguelUrgentHoldExpiresAt(null);
        setCommunityMiguelUrgentHoldReason(null);
      });
      return () => window.cancelAnimationFrame(clearFrame);
    }
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshMiguelUrgentHold();
    };
    const frame = window.requestAnimationFrame(refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, refreshMiguelUrgentHold]);

  useEffect(() => {
    if (!isCommunityMiguelUrgentHeld) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshMiguelUrgentHold();
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [isCommunityMiguelUrgentHeld, refreshMiguelUrgentHold]);

  const activateMiguelHoldFromResponse = useCallback((hold: { expires_at?: string | null } | undefined) => {
    if (!hold?.expires_at || Date.parse(hold.expires_at) <= Date.now()) return false;
    setCommunityRaidHoldExpiresAt(hold.expires_at);
    setReplyingTo(null);
    setAttachmentFile(null);
    setComposerActionsOpen(false);
    setComposerEmojiOpen(false);
    setReactionPickerFor(null);
    setPollComposerOpen(false);
    return true;
  }, [setReplyingTo, setAttachmentFile, setComposerActionsOpen, setComposerEmojiOpen, setReactionPickerFor, setPollComposerOpen]);

  useEffect(() => {
    if (!userId) {
      const clearFrame = window.requestAnimationFrame(() => {
        setCommunityRaidHoldExpiresAt(null);
      });
      return () => window.cancelAnimationFrame(clearFrame);
    }
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshMiguelRaidHold();
    };
    const frame = window.requestAnimationFrame(refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, refreshMiguelRaidHold]);

  useEffect(() => {
    if (!isCommunityRaidHeld) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshMiguelRaidHold();
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [isCommunityRaidHeld, refreshMiguelRaidHold]);

  const openFounderStudio = useCallback((
    tab: "branding" | "channels",
    action: "create-channel" | "create-category" | null = null,
    channelId: string | null = null,
  ) => {
    // Start the studio chunk on intent, in parallel with its first data load.
    void loadCommunityFounderStudio();
    setFounderStudioTab(tab);
    setFounderStudioAction(action);
    setFounderStudioChannelId(channelId);
    setCommunityServerMenuOpen(false);
    setFounderStudioOpen(true);
  }, []);
  useEffect(() => {
    if (!communityServerMenuOpen) return;
    function closeServerMenuOutside(event: PointerEvent) {
      if (event.target instanceof Node && !communityServerMenuRef.current?.contains(event.target)) {
        setCommunityServerMenuOpen(false);
      }
    }
    function closeServerMenuEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setCommunityServerMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeServerMenuOutside);
    document.addEventListener("keydown", closeServerMenuEscape);
    return () => {
      document.removeEventListener("pointerdown", closeServerMenuOutside);
      document.removeEventListener("keydown", closeServerMenuEscape);
    };
  }, [communityServerMenuOpen]);

  // Dismiss role detail surfaces when the user clicks outside or presses Escape.
  useEffect(() => {
    function closeRolePopoutsOutside(event: PointerEvent) {
      const target = event.target;
      const clickedPopout = target instanceof Element
        ? target.closest<HTMLDetailsElement>(".community-chat-role-popout")
        : null;
      document.querySelectorAll<HTMLDetailsElement>("details.community-chat-role-popout[open]")
        .forEach((popout) => {
          if (popout !== clickedPopout) popout.removeAttribute("open");
        });
    }
    function closeRolePopoutsOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      document.querySelectorAll<HTMLDetailsElement>("details.community-chat-role-popout[open]")
        .forEach((popout) => popout.removeAttribute("open"));
    }
    document.addEventListener("pointerdown", closeRolePopoutsOutside);
    document.addEventListener("keydown", closeRolePopoutsOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeRolePopoutsOutside);
      document.removeEventListener("keydown", closeRolePopoutsOnEscape);
    };
  }, []);
  useEffect(() => {
    if (!composerActionsOpen) return;
    function closeComposerActions(event: PointerEvent) {
      if (event.target instanceof Node && !composerActionsRef.current?.contains(event.target)) {
        setComposerActionsOpen(false);
      }
    }
    function closeComposerActionsOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setComposerActionsOpen(false);
    }
    document.addEventListener("pointerdown", closeComposerActions);
    document.addEventListener("keydown", closeComposerActionsOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeComposerActions);
      document.removeEventListener("keydown", closeComposerActionsOnEscape);
    };
  }, [composerActionsOpen]);

    const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  // Outside interaction collapses the search shell but keeps the active query.
  useEffect(() => {
    if (!searchOpen) return;
    function closeSearchOutside(event: PointerEvent) {
      if (event.target instanceof Node && !searchControlRef.current?.contains(event.target)) {
        setSearchOpen(false);
      }
    }
    function closeSearchOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setSearchOpen(false);
    }
    document.addEventListener("pointerdown", closeSearchOutside);
    document.addEventListener("keydown", closeSearchOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeSearchOutside);
      document.removeEventListener("keydown", closeSearchOnEscape);
    };
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
  }, [searchOpen]);

    const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [appearanceMode, setAppearanceMode] = useState<CommunityAppearanceMode>("onyx");
  const [appearanceSurfaceMode, setAppearanceSurfaceMode] = useState<"dark" | "light">("dark");
  const [appearanceSecondaryColor, setAppearanceSecondaryColor] = useState("#B7C0CB");
  const [appearanceLoadedKey, setAppearanceLoadedKey] = useState<string | null>(null);
  const [verificationFeedback, setVerificationFeedback] = useState("");
  const [verificationRequestBusy, setVerificationRequestBusy] = useState(false);

  useEffect(() => {
    if (!appearanceOpen) return;
    const closeAppearanceOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".community-appearance-overlay, .community-appearance-dialog, .community-appearance-toggle")) return;
      setAppearanceOpen(false);
    };
    const closeAppearanceOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAppearanceOpen(false);
    };
    document.addEventListener("pointerdown", closeAppearanceOnOutsidePointer, true);
    document.addEventListener("keydown", closeAppearanceOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeAppearanceOnOutsidePointer, true);
      document.removeEventListener("keydown", closeAppearanceOnEscape);
    };
  }, [appearanceOpen]);

  const searchControlRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const composerMirrorRef = useRef<HTMLDivElement | null>(null);
  const composerCharCountRef = useRef<HTMLSpanElement | null>(null);
  const composerSendButtonRef = useRef<HTMLButtonElement | null>(null);
  const composerEmojiPickerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerActionsRef = useRef<HTMLDivElement | null>(null);
  const communityLayoutRef = useRef<HTMLDivElement | null>(null);
  const mobileSwipeFrameRef = useRef<number | null>(null);
  const mobileSwipeLayersRef = useRef<{
    serverRail: HTMLElement | null;
    channelSidebar: HTMLElement | null;
    chatColumn: HTMLElement | null;
    memberSidebar: HTMLElement | null;
  } | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const messageLoadRequestRef = useRef(0);
  const hydratedMessageChannelRef = useRef<string | null>(null);
  const messageHydrationReadyChannelRef = useRef<string | null>(null);
  const messageHistoryCacheRef = useRef(new Map<string, Message[]>());
  const activeChannelIdRef = useRef<string | null>(null);
  const realtimeRefreshTimeoutRef = useRef<number | null>(null);
  const pendingRealtimeMessageIdsRef = useRef<Set<string>>(new Set());
  const pendingReactionKeysRef = useRef<Set<string>>(new Set());
  const communityPresenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const currentVoicePresenceRef = useRef<{ channelId: string | null; spaceId: string | null; joinedAt: string | null }>({
    channelId: null,
    spaceId: null,
    joinedAt: null,
  });
  const presenceOnlineAtRef = useRef(new Date().toISOString());
  const communityTypingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const communityMembersRef = useRef<CommunityMemberSummary[]>([]);
  useEffect(() => {
    communityMembersRef.current = communityMembers;
  }, [communityMembers]);

  const updateCommunityVoicePresence = useCallback((channelId: string | null) => {
    const voiceChannel = channelId ? channels.find((channel) => channel.id === channelId) : null;
    const canShareVoicePresence = Boolean(
      channelId
      && activeSpace?.id
      && activeSpace.visibility === "public"
      && voiceChannel
      && !voiceChannel.is_private
      && (voiceChannel.channel_type === "voice" || voiceChannel.channel_type === "stage")
    );
    const next = canShareVoicePresence && channelId && activeSpace?.id
      ? { channelId, spaceId: activeSpace.id, joinedAt: new Date().toISOString() }
      : { channelId: null, spaceId: null, joinedAt: null };
    currentVoicePresenceRef.current = next;

    const presence = communityPresenceChannelRef.current;
    if (!presence || !isCommunityOnline || !navigator.onLine) return;
    void presence.track({
      online_at: presenceOnlineAtRef.current,
      voice_channel_id: next.channelId,
      voice_space_id: next.spaceId,
      voice_joined_at: next.joinedAt,
    }).catch((presenceError: unknown) => {
      keepCommunityDiagnosticsPrivate("[PeakScore Community] Voice presence update failed.", presenceError);
    });
  }, [activeSpace, channels, isCommunityOnline]);

  useEffect(() => {
    const current = currentVoicePresenceRef.current;
    if (current.spaceId && current.spaceId !== activeSpace?.id) {
      updateCommunityVoicePresence(null);
    }
  }, [activeSpace?.id, updateCommunityVoicePresence]);
  const typingExpiryTimersRef = useRef(new Map<string, number>());
  const presenceReconnectTimeoutRef = useRef<number | null>(null);
  const presenceReconnectInFlightRef = useRef(false);
  const readMarkerWriteTimersRef = useRef(new Map<string, number>());
  const pendingReadMarkersRef = useRef(new Map<string, { readerId: string; spaceId: string; readAt: string }>());
  const lastReadMarkerWriteAtRef = useRef(new Map<string, number>());
  const memberSwipeStartRef = useRef<{ x: number; y: number; fromMembers: boolean; fromChannels: boolean; fromLeftEdge: boolean; fromChannelSwipeZone: boolean } | null>(null);
  const mobileChannelGestureRef = useRef<{ origin: "chat" | "channels"; startX: number; startY: number; lastX: number; lastAt: number; velocityX: number; nextX: number; width: number; drawerWidth: number; dragging: boolean } | null>(null);
  const mobileMemberGestureRef = useRef<{ origin: "chat" | "members"; startX: number; startY: number; lastX: number; lastAt: number; velocityX: number; nextX: number; width: number; dragging: boolean } | null>(null);
  const ownPresenceTrackedRef = useRef<string | null>(null);
  const typingStopTimeoutRef = useRef<number | null>(null);
  const typingCooldownTimeoutRef = useRef<number | null>(null);
  const typingLastSentAtRef = useRef(0);
  const currentTypingChannelRef = useRef<string | null>(null);
  const currentTypingUserIdRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (draftRenderTimeoutRef.current !== null) {
      window.clearTimeout(draftRenderTimeoutRef.current);
      draftRenderTimeoutRef.current = null;
    }
    if (presenceReconnectTimeoutRef.current !== null) {
      window.clearTimeout(presenceReconnectTimeoutRef.current);
      presenceReconnectTimeoutRef.current = null;
    }
    for (const timeout of readMarkerWriteTimersRef.current.values()) window.clearTimeout(timeout);
    readMarkerWriteTimersRef.current.clear();
    pendingReadMarkersRef.current.clear();
    for (const timeout of typingExpiryTimersRef.current.values()) window.clearTimeout(timeout);
    typingExpiryTimersRef.current.clear();
  }, []);

  useEffect(() => {
    if (!composerEmojiOpen) return;
    function closeComposerEmojiPicker(event: PointerEvent) {
      if (event.target instanceof Node && !composerEmojiPickerRef.current?.contains(event.target)) {
        setComposerEmojiOpen(false);
      }
    }
    function closeComposerEmojiPickerOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setComposerEmojiOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeComposerEmojiPicker);
    document.addEventListener("keydown", closeComposerEmojiPickerOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeComposerEmojiPicker);
      document.removeEventListener("keydown", closeComposerEmojiPickerOnEscape);
    };
  }, [composerEmojiOpen]);

  const activeChannel = channels.find((channel) => channel.id === activeChannelId) ?? null;
  const isStaffOnlyWriteChannel = Boolean(
    activeChannel && STAFF_WRITE_ONLY_COMMUNITY_CHANNEL_SLUGS.has(activeChannel.slug.toLocaleLowerCase("en")),
  );
  const canWriteStaffOnlyChannels = isFounder || Boolean(
    profile?.roles?.some((role) => role.role_key === "administrador" || role.role_key === "moderador"),
  );
  const canWriteActiveChannel = Boolean(activeChannel && (
    isStaffOnlyWriteChannel
      ? canWriteStaffOnlyChannels
      : !activeChannel.is_read_only
  ));
  const canAttachCommunityImages = isFounder || Boolean(
    profile?.roles?.some((role) =>
      role.role_key === "administrador"
      || role.role_key === "moderador"
      || role.role_key === "profesor",
    ),
  );
  const isMeetingChannel = activeChannel?.channel_type === "voice" || activeChannel?.channel_type === "stage";
  const isMeetingDocked = !isMobileMeetingViewport
    && !isMeetingChannel
    && meetingJoinRequested
    && meetingJoinCompleted
    && joinedMeetingChannel !== null;

  useEffect(() => {
    if (!isMobileMeetingViewport || !meetingJoinRequested || isMeetingChannel) return;
    meetingMobilePanelActionsRef.current?.leave();
    updateCommunityVoicePresence(null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close an active desktop meeting when the viewport becomes a mobile drawer.
    setMeetingJoinRequested(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the completed session state with the same viewport transition.
    setMeetingJoinCompleted(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- release the joined-channel reference after leaving it.
    setJoinedMeetingChannel(null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the now-obsolete meeting error.
    setMeetingJoinError("");
    handleMeetingMobilePanelActionsChange(null);
  }, [isMobileMeetingViewport, isMeetingChannel, meetingJoinRequested, updateCommunityVoicePresence, handleMeetingMobilePanelActionsChange]);
  const messageById = useMemo(
    () => new Map(messages.map((message) => [message.id, message])),
    [messages],
  );
  const loadCommunityProfileData = useCallback((memberId: string): Promise<CommunityMemberProfile> => {
    const existing = communityProfileFetchesRef.current.get(memberId);
    if (existing) return existing;
    const controller = new AbortController();
    const requestTimeout = window.setTimeout(() => controller.abort(), 12_000);
    const request = fetch("/api/community/profile/" + encodeURIComponent(memberId), {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      const payload = await response.json().catch(() => null) as { profile?: CommunityMemberProfile; error?: string } | null;
      if (!response.ok || !payload?.profile) {
        throw new Error(payload?.error ?? "El servidor todavía no entregó los datos del perfil.");
      }
      const profileWithRoleStack = {
        ...payload.profile,
        roles: withInheritedCommunityProfileRoles(payload.profile.roles ?? []),
      };
      return {
        ...profileWithRoleStack,
        accountName: profileWithRoleStack.accountName?.trim() ?? "",
        accountNameReady: true,
      };
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) {
        throw new Error("La conexión con el servidor está tardando. Se volverá a intentar automáticamente.");
      }
      throw cause;
    }).finally(() => {
      window.clearTimeout(requestTimeout);
    });
    communityProfileFetchesRef.current.set(memberId, request);
    // Keep in-flight requests deduplicated, but let a later cache expiry
    // trigger a real network refresh instead of reusing a resolved Promise forever.
    void request.then(() => {
      if (communityProfileFetchesRef.current.get(memberId) === request) {
        communityProfileFetchesRef.current.delete(memberId);
      }
    }, () => {
      if (communityProfileFetchesRef.current.get(memberId) === request) {
        communityProfileFetchesRef.current.delete(memberId);
      }
    });
    return request;
  }, []);

  const prepareCommunityProfile = useCallback((memberId: string): Promise<CommunityMemberProfile> => {
    const cached = communityProfileCacheRef.current.get(memberId);
    const cacheIsFresh = Boolean(
      cached?.isSystemBot
      || (cached?.cacheTimestamp && Date.now() - cached.cacheTimestamp < 15_000),
    );
    if (
      cached
      && cached.appearanceReady
      && cached.accountNameReady
      && cached.bannerReady
      && cacheIsFresh
    ) {
      return Promise.resolve(cached);
    }

    const inFlight = communityProfilePreparationsRef.current.get(memberId);
    if (inFlight) return inFlight;

    // The card is not revealable until its visible banner and avatar are decoded.
    // Role icons and nameplate motion remain optional background enhancements.
    const preparation = (async () => {
      const sourceProfile = cached?.isSystemBot
        ? cached
        : await loadCommunityProfileData(memberId);

      const [bannerAssets] = await Promise.all([
        preloadCommunityProfileBanner(sourceProfile),
        preloadCommunityProfileImage(sourceProfile.avatarUrl || DEFAULT_COMMUNITY_AVATAR, 2200),
      ]);

      void preloadCommunityProfileMedia(sourceProfile).catch((mediaError: unknown) => {
        keepCommunityDiagnosticsPrivate("[PeakScore Community] Optional profile media preload skipped.", mediaError);
      });
      const prepared = {
        ...sourceProfile,
        ...bannerAssets,
        bannerReady: true,
        mediaReady: true,
        cacheTimestamp: Date.now(),
      };
      communityProfileCacheRef.current.set(memberId, prepared);
      return prepared;
    })();

    communityProfilePreparationsRef.current.set(memberId, preparation);
    void preparation.then(
      () => {
        if (communityProfilePreparationsRef.current.get(memberId) === preparation) {
          communityProfilePreparationsRef.current.delete(memberId);
        }
      },
      () => {
        if (communityProfilePreparationsRef.current.get(memberId) === preparation) {
          communityProfilePreparationsRef.current.delete(memberId);
        }
      },
    );
    return preparation;
  }, [loadCommunityProfileData]);

  const prefetchCommunityProfile = useCallback((memberId: string) => {
    if (!memberId) return;
    void prepareCommunityProfile(memberId).catch((prefetchError: unknown) => {
      keepCommunityDiagnosticsPrivate("[PeakScore Community] Profile prefetch skipped.", prefetchError);
    });
  }, [prepareCommunityProfile]);

  const openCommunityProfile = useCallback(async (memberId: string) => {
    const profileOpenStartedAt = performance.now();
    // Load the modal styles in parallel with the profile/banner preparation.
    void loadCommunityProfileUiStyles().catch(() => undefined);
    if (memberId === userId) void loadCommunityProfileStudio();

    const requestId = ++communityProfileRequestRef.current;
    if (communityProfileRetryTimerRef.current !== null) {
      window.clearTimeout(communityProfileRetryTimerRef.current);
      communityProfileRetryTimerRef.current = null;
    }
    communityProfileBannerRevealRef.current = null;

    const cached = communityProfileCacheRef.current.get(memberId);
    const rosterMember = communityMembers.find((member) => member.id === memberId)
      ?? (profile?.id === memberId ? profile : null);
    const immediateProfile = cached ?? (rosterMember
      ? createCommunityProfilePreview(rosterMember, userId ?? "")
      : null);

    setCommunityProfilePendingId(memberId);
    setCommunityProfileTransitioning(false);
    setCommunityProfileError("");
    setSelectedCommunityProfile(immediateProfile);
    // Keep the loader visible until the full profile, banner and avatar are ready.
    setCommunityProfileLoading(true);

    let profileDeadlineTimer: number | null = null;
    try {
      let resolvedProfile = await Promise.race([
        prepareCommunityProfile(memberId),
        new Promise<CommunityMemberProfile>((_resolve, reject) => {
          profileDeadlineTimer = window.setTimeout(
            () => reject(new Error("PROFILE_OPEN_DEADLINE")),
            COMMUNITY_PROFILE_OPEN_DEADLINE_MS,
          );
        }),
      ]);
      if (requestId !== communityProfileRequestRef.current) return;

      const systemGuardian = getCommunityGuardianById(memberId);
      if (systemGuardian) {
        resolvedProfile = {
          ...systemGuardian.profile,
          avatarUrl: systemGuardian.member.avatar_url ?? systemGuardian.profile.avatarUrl,
          bannerReady: true,
          mediaReady: true,
        };
      }

      // The banner and avatar have already loaded and decoded in preparation.
      // The visible card can now appear without a second-stage banner flash.
      resolvedProfile = { ...resolvedProfile, bannerReady: true, cacheTimestamp: Date.now() };
      communityProfileCacheRef.current.set(memberId, resolvedProfile);
      setSelectedCommunityProfile(resolvedProfile);
      setCommunityProfileError("");
      setCommunityProfileLoading(false);
      setCommunityProfileTransitioning(false);

      setCommunityMembers((current) => current.map((item) => item.id === memberId ? {
        ...item,
        full_name: resolvedProfile.displayName,
        member_number: resolvedProfile.memberNumber,
        account_name: resolvedProfile.accountName ?? item.account_name,
        avatar_url: resolvedProfile.avatarUrl,
        status_text: resolvedProfile.statusText,
        pronouns: resolvedProfile.pronouns ?? "",
        about: resolvedProfile.about,
        joined_at: resolvedProfile.joinedAt,
        banner_url: resolvedProfile.bannerUrl,
        banner_type: resolvedProfile.bannerType ?? "image",
        card_color: resolvedProfile.cardColor,
        theme_color_secondary: resolvedProfile.themeColorSecondary,
        plate_style: resolvedProfile.plateStyle,
        display_name_style: resolvedProfile.displayNameStyle ?? "classic",
        display_name_effect: resolvedProfile.displayNameEffect ?? "plain",
        display_name_animation: resolvedProfile.displayNameAnimation ?? "decrypt",
        display_name_fuzzy_settings: resolvedProfile.displayNameFuzzySettings ?? DEFAULT_FUZZY_TEXT_SETTINGS,
        display_name_color: resolvedProfile.displayNameColor ?? "white",
        accent_color: resolvedProfile.accentColor,
        avatar_frame: resolvedProfile.avatarFrame,
        avatar_decoration_id: resolvedProfile.avatarDecorationId,
        profile_frame_id: resolvedProfile.profileFrameId,
        profile_effect_id: resolvedProfile.profileEffectId,
        nameplate: resolvedProfile.nameplate ?? null,
        display_name_prism_colors: resolvedProfile.displayNamePrismColors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"],
        display_name_gradient_start: resolvedProfile.displayNameGradientStart,
        display_name_gradient_end: resolvedProfile.displayNameGradientEnd,
        status_expires_at: resolvedProfile.statusExpiresAt,
      } : item));

      if (process.env.NODE_ENV !== "production") {
        const elapsed = Math.round(performance.now() - profileOpenStartedAt);
        if (elapsed > 2500) {
          keepCommunityDiagnosticsPrivate("[PeakScore Community] Prepared profile exceeded the 2.5s target.", { elapsedMs: elapsed });
        }
      }
      // The banner's load event clears the pending asset state; it no longer
      // controls whether the actual profile card is allowed to appear.
    } catch (cause) {
      if (requestId === communityProfileRequestRef.current) {
        const exceededDeadline = cause instanceof Error && cause.message === "PROFILE_OPEN_DEADLINE";
        // Never leave the astronaut loader spinning. Do not reveal a partial
        // profile: switch to a retry state until data + banner are ready.
        setSelectedCommunityProfile(null);
        setCommunityProfileLoading(false);
        setCommunityProfileTransitioning(false);
        setCommunityProfileError(exceededDeadline
          ? "El perfil y su banner no estuvieron listos en 2,5 segundos. No mostramos una tarjeta incompleta; vuelve a intentarlo."
          : "No se pudo preparar el perfil y su banner. Comprueba tu conexión y vuelve a intentarlo.");
        keepCommunityDiagnosticsPrivate("[PeakScore Community] Profile preparation did not finish before reveal.", {
          exceededDeadline,
          reason: cause instanceof Error ? cause.message : "unknown",
        });
      }
    } finally {
      if (profileDeadlineTimer !== null) {
        window.clearTimeout(profileDeadlineTimer);
        profileDeadlineTimer = null;
      }
    }
  }, [userId, setCommunityMembers, prepareCommunityProfile, communityMembers, profile]);

  const finishCommunityProfileBannerReveal = useCallback((memberId: string) => {
    if (communityProfilePendingId !== memberId) return;
    if (communityProfileBannerRevealRef.current === memberId) return;
    communityProfileBannerRevealRef.current = memberId;
    const requestId = communityProfileRequestRef.current;
    setCommunityProfileTransitioning(false);
    window.setTimeout(() => {
      if (requestId !== communityProfileRequestRef.current) return;
      setCommunityProfilePendingId(null);
    }, 150);
  }, [communityProfilePendingId]);

  const handleCommunityProfileBannerError = useCallback((memberId: string) => {
    if (communityProfilePendingId !== memberId) return;
    const currentProfile = selectedCommunityProfile;
    if (currentProfile?.userId !== memberId || !currentProfile.bannerUrl) {
      finishCommunityProfileBannerReveal(memberId);
      return;
    }

    // If a catalogue MP4 fails in the visible element, keep its own thumbnail.
    // Never discard a user's custom asset and silently substitute the generic banner.
    const previewUrl = currentProfile.bannerType === "video"
      ? currentProfile.bannerPreviewUrl ?? null
      : null;
    const fallbackProfile = {
      ...currentProfile,
      bannerUrl: previewUrl,
      bannerType: "image" as const,
      bannerPreviewUrl: null,
      bannerFailed: true,
      cacheTimestamp: Date.now(),
    };
    setSelectedCommunityProfile((current) => current?.userId === memberId ? fallbackProfile : current);
    communityProfileCacheRef.current.set(memberId, fallbackProfile);
    setCommunityMembers((current) => current.map((member) => member.id === memberId
      ? { ...member, banner_url: previewUrl, banner_type: "image" }
      : member));

    // A failed asset with no usable thumbnail has nothing left to decode.
    // Reveal the real profile surface instead of leaving the loader indefinitely.
    if (!previewUrl) finishCommunityProfileBannerReveal(memberId);
  }, [communityProfilePendingId, selectedCommunityProfile, finishCommunityProfileBannerReveal, setCommunityMembers]);

  const requestOpenCommunityProfile = useCallback((memberId: string) => {
    dispatchCommunityProfileOpenEvent(memberId);
  }, []);

  useEffect(() => {
    const handleProfileOpenRequest = (event: Event) => {
      const memberId = (event as CustomEvent<unknown>).detail;
      if (typeof memberId !== "string" || !memberId) return;
      void openCommunityProfile(memberId);
    };
    window.addEventListener(COMMUNITY_PROFILE_OPEN_EVENT, handleProfileOpenRequest);
    return () => window.removeEventListener(COMMUNITY_PROFILE_OPEN_EVENT, handleProfileOpenRequest);
  }, [openCommunityProfile]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const warmOwnProfile = () => {
      if (cancelled) return;
      void loadCommunityProfileUiStyles().catch(() => undefined);
      // Large editor panels are fetched while the community is idle.
      void loadCommunityProfileStudio().catch(() => undefined);
      if (isFounder) void loadCommunityFounderStudio().catch(() => undefined);
      prefetchCommunityProfile(userId);
    };
    const idleApi = window as unknown as {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const usesIdleCallback = typeof idleApi.requestIdleCallback === "function";
    const handle = usesIdleCallback
      ? idleApi.requestIdleCallback!(warmOwnProfile, { timeout: 900 })
      : window.setTimeout(warmOwnProfile, 320);
    return () => {
      cancelled = true;
      if (usesIdleCallback) idleApi.cancelIdleCallback?.(handle as number);
      else window.clearTimeout(handle as number);
    };
  }, [userId, prefetchCommunityProfile, isFounder]);

  const clearCommunityMemberProfileUrl = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("member");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    profileFromUrlRef.current = null;
  }, []);

  useEffect(() => {
    if (!userId || !activeSpace?.id) return;
    const memberId = new URLSearchParams(window.location.search).get("member");
    if (!memberId || profileFromUrlRef.current === memberId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(memberId)) return;
    profileFromUrlRef.current = memberId;
    const frame = window.requestAnimationFrame(() => requestOpenCommunityProfile(memberId));
    return () => window.cancelAnimationFrame(frame);
  }, [userId, activeSpace?.id, requestOpenCommunityProfile]);

  const canMentionEveryone = isFounder || Boolean(profile?.roles?.some((role) => role.role_key === "administrador"));
  const mentionPickerSuggestions: MentionMember[] = mentionSearchQuery === null
    ? []
    : [
        ...mentionSuggestions,
        ...(canMentionEveryone && "everyone".startsWith(mentionSearchQuery.toLocaleLowerCase("es"))
          ? [{
              user_id: "__everyone__",
              full_name: "Todos",
              avatar_url: null,
              status_text: "Mencionar a todos los integrantes de este canal",
              mention_kind: "everyone" as const,
            }]
          : []),
      ];

  useEffect(() => {
    if (mentionSearchQuery === null || !activeChannelId || !userId) return;
    let active = true;
    const timeout = window.setTimeout(async () => {
      const { data, error: mentionError } = await supabase.rpc("search_community_member_profiles", {
        p_channel_id: activeChannelId,
        p_query: mentionSearchQuery,
        p_limit: 8,
      });
      if (!active) return;

      const members = mentionError ? [] : (data ?? []) as MentionMember[];
      setMentionSuggestions(members.filter((member) => member.user_id !== "__everyone__"));
      setMentionActiveIndex(0);
    }, 160);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [activeChannelId, mentionSearchQuery, userId, activeSpace?.id]);

  useEffect(() => {
    if (!mobileChannelsOpen) return;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleDrawerKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileChannelsOpen(false);
    }

    window.addEventListener("keydown", handleDrawerKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      window.removeEventListener("keydown", handleDrawerKeyDown);
    };
  }, [mobileChannelsOpen]);

  useEffect(() => {
    if (!selectedCommunityProfile && !communityProfileLoading && !communityProfileError) return;
    function handleProfileKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        communityProfileRequestRef.current += 1;
        if (communityProfileRetryTimerRef.current !== null) {
          window.clearTimeout(communityProfileRetryTimerRef.current);
          communityProfileRetryTimerRef.current = null;
        }
        setSelectedCommunityProfile(null);
        setCommunityProfileLoading(false);
        setCommunityProfileTransitioning(false);
        setCommunityProfilePendingId(null);
        setCommunityProfileError("");
        clearCommunityMemberProfileUrl();
      }
    }
    window.addEventListener("keydown", handleProfileKeyDown);
    return () => window.removeEventListener("keydown", handleProfileKeyDown);
  }, [selectedCommunityProfile, communityProfileLoading, communityProfileError, clearCommunityMemberProfileUrl]);

  useEffect(() => {
    if (!selectedCommunityProfile?.isSystemBot || selectedCommunityProfile.userId !== KERUV_BOT_ID) {
      if (keruvProfileAudioRef.current) {
        keruvProfileAudioRef.current.pause();
        keruvProfileAudioRef.current.currentTime = 0;
      }
      const resetFrame = window.requestAnimationFrame(() => setKeruvProfileAudioBlocked(false));
      return () => window.cancelAnimationFrame(resetFrame);
    }
    const audio = keruvProfileAudioRef.current;
    if (!audio) return;
    audio.volume = 0.72;
    void audio.play().then(() => setKeruvProfileAudioBlocked(false)).catch(() => setKeruvProfileAudioBlocked(true));
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [selectedCommunityProfile?.userId, selectedCommunityProfile?.isSystemBot]);

  useEffect(() => {
    const openProfileUserId = selectedCommunityProfile?.userId;
    if (!openProfileUserId || communityProfileStudioOpen) return;
    communityProfileCloseRef.current?.focus();
  }, [selectedCommunityProfile?.userId, communityProfileStudioOpen]);

  useEffect(() => {
    // On mobile, do not fetch the full member directory until the user opens
    // the member panel or commits to the horizontal chat-to-members gesture.
    // Mentions use their own narrow search RPC and remain available meanwhile.
    if (!userId || !activeSpace?.id || !mobileMembersMounted || !isCommunityOnline) return;
    const authenticatedUserId = userId;
    let active = true;
    async function loadCommunityMembers() {
      try {
      type MemberRow = {
        user_id: string; member_number: number | null; account_name?: string | null; display_name: string; avatar_path: string | null; avatar_url?: string | null;
        pronouns: string | null; status_text: string | null; about: string | null; created_at: string; status_expires_at: string | null;
      };
      // Ensure the signed-in account has a community identity before the roster query.
      // The endpoint seeds only the authenticated user's own row if it is missing.
      type OwnProfilePayload = { profile?: {
        userId?: string; memberNumber?: number | null; accountName?: string; displayName?: string;
        avatarUrl?: string | null; pronouns?: string; statusText?: string; statusExpiresAt?: string | null;
        about?: string; joinedAt?: string;
      } } | null;
      if (!active) return;
      let memberData: MemberRow[] = [];
      if (activeSpace?.space_type === "preicfes") {
        const { data: memberships, error: membershipError } = await supabase
          .from("community_space_members")
          .select("user_id")
          .eq("space_id", activeSpace.id);
        if (!active) return;
        if (membershipError) {
          setCommunityMembersError(true);
          keepCommunityDiagnosticsPrivate("[Community] Could not load space memberships.", { code: membershipError.code });
          return;
        }
        const memberIds = (memberships ?? []).map((membership) => membership.user_id);
        if (memberIds.length) {
          const { data: spaceProfiles, error: spaceProfilesError } = await supabase
            .from("community_member_profiles")
            .select("user_id,member_number,account_name,display_name,avatar_path,pronouns,status_text,about,created_at,status_expires_at")
            .in("user_id", memberIds)
            .order("display_name", { ascending: true });
          if (!active) return;
          if (spaceProfilesError) {
            setCommunityMembersError(true);
            keepCommunityDiagnosticsPrivate("[Community] Could not load space member profiles.", { code: spaceProfilesError.code });
            return;
          }
          memberData = (spaceProfiles ?? []) as MemberRow[];
        }
      } else {
        const { data: globalProfiles, error: memberError } = await supabase
          .from("community_member_profiles")
          .select("user_id,member_number,account_name,display_name,avatar_path,pronouns,status_text,about,created_at,status_expires_at")
          .order("display_name", { ascending: true })
          .limit(100);
        if (!active) return;
        if (memberError) {
          setCommunityMembersError(true);
          keepCommunityDiagnosticsPrivate("[Community] Could not load the member roster.", { code: memberError.code });
          return;
        }
        memberData = (globalProfiles ?? []) as MemberRow[];
        // Keep the signed-in Founder visible even when the alphabetical 100-member
        // window would otherwise omit their profile from the right-hand roster.
        if (!memberData.some((member) => member.user_id === authenticatedUserId)) {
          const ownProfileResult = await supabase.from("community_member_profiles")
            .select("user_id,member_number,account_name,display_name,avatar_path,pronouns,status_text,about,created_at,status_expires_at")
            .eq("user_id", authenticatedUserId)
            .maybeSingle();
          if (!active) return;
          if (ownProfileResult.data) {
            memberData.push(ownProfileResult.data as MemberRow);
          } else {
            // Only pay for the richer self-profile fallback when the account is
            // genuinely absent from the first roster page and its row is missing.
            let ownProfilePayload: OwnProfilePayload = null;
            try {
              const response = await fetch("/api/community/profile/" + encodeURIComponent(authenticatedUserId), {
                method: "GET", credentials: "same-origin", cache: "no-store",
              });
              ownProfilePayload = response.ok
                ? await response.json().catch(() => null) as OwnProfilePayload
                : null;
            } catch {
              ownProfilePayload = null;
            }
            if (!active) return;
            if (ownProfilePayload?.profile?.userId === authenticatedUserId) {
              const own = ownProfilePayload.profile;
              memberData.push({
                user_id: authenticatedUserId,
                member_number: own.memberNumber ?? null,
                account_name: own.accountName ?? null,
                display_name: own.displayName?.trim() || "Miembro",
                avatar_path: null,
                avatar_url: own.avatarUrl ?? null,
                pronouns: own.pronouns ?? "",
                status_text: own.statusText ?? "",
                about: own.about ?? "",
                created_at: own.joinedAt ?? new Date().toISOString(),
                status_expires_at: own.statusExpiresAt ?? null,
              });
            }
          }
        }
      }
      const ids = memberData.map((member) => member.user_id);
      type MemberRoleRow = {
        user_id: string; role_key: string; label: string; badge_color: string;
        position?: number; mentionable?: boolean; hoist?: boolean;
      };
      type MemberAppearanceRow = {
        user_id: string; banner_path: string | null; card_color: string | null; theme_color_secondary: string | null;
        plate_style: CommunityPlateStyle | null; display_name_style: CommunityDisplayNameStyle | null;
        display_name_effect: CommunityDisplayNameEffect | null; display_name_animation: CommunityDisplayNameAnimation | null;
        display_name_fuzzy_settings: FuzzyTextSettings | null; display_name_gradient_start: string | null;
        display_name_gradient_end: string | null; display_name_color: CommunityDisplayNameColor | null;
        display_name_prism_colors: string[] | null; accent_color: string | null;
        avatar_frame: CommunityAvatarFrame | null; avatar_decoration_id: CommunityAvatarDecoration | null;
        profile_frame_id: CommunityProfileFrame | null; profile_effect_id: CommunityProfileEffect | null;
      };
      type NameplatePayload = {
        nameplates?: Array<{
          userId: string; cosmeticId: string; name: string;
          assetUrl: string; imageUrl: string | null; metadata?: Record<string, unknown>;
        }>;
      };
      const isSafeAsset = (value: unknown): value is string =>
        typeof value === "string"
        && (/^https:\/\//i.test(value) || (value.startsWith("/") && !value.startsWith("//") && !value.includes("..")));
      // Nameplates decorate the roster but are not required to show members.
      // Fetch them in parallel, then hydrate the decoration after the roster paints.
      const nameplatePromise: Promise<{ ready: boolean; nameplates: NonNullable<NameplatePayload["nameplates"]> }> = (async () => {
        if (!ids.length) return { ready: true, nameplates: [] };
        try {
          const response = await fetch(
            "/api/community/member-cosmetics?slot=nameplate&userIds=" + encodeURIComponent(ids.join(",")),
            { credentials: "same-origin" },
          );
          if (!response.ok) return { ready: false, nameplates: [] };
          const payload = await response.json().catch(() => null) as NameplatePayload | null;
          return { ready: true, nameplates: payload?.nameplates ?? [] };
        } catch {
          return { ready: false, nameplates: [] };
        }
      })();
      const [roleRowsResult, appearanceResult] = await Promise.all([
        (async (): Promise<MemberRoleRow[]> => {
          if (!ids.length) return [];
          if (activeSpace?.space_type === "preicfes") {
            const { data: assignments, error: assignmentError } = await supabase
              .from("community_space_member_roles")
              .select("user_id,role_key")
              .eq("space_id", activeSpace.id)
              .in("user_id", ids);
            if (assignmentError || !assignments?.length) return [];
            const roleKeys = [...new Set(assignments.map((assignment) => assignment.role_key))];
            const { data: catalog } = await supabase.from("community_role_catalog")
              .select("role_key,label,badge_color,position,mentionable,hoist")
              .in("role_key", roleKeys);
            const byKey = new Map((catalog ?? []).map((role) => [role.role_key, role]));
            return assignments.flatMap((assignment) => {
              const role = byKey.get(assignment.role_key);
              return role ? [{
                user_id: assignment.user_id,
                role_key: assignment.role_key,
                label: role.label,
                badge_color: role.badge_color,
                position: role.position ?? undefined,
                mentionable: role.mentionable ?? false,
                hoist: role.hoist ?? false,
              }] : [];
            }).sort((a, b) => (a.position ?? 100) - (b.position ?? 100));
          }
          const extendedRoles = await supabase.from("community_public_role_badges")
            .select("user_id,role_key,label,badge_color,position,mentionable,hoist")
            .in("user_id", ids)
            .order("position", { ascending: true });
          if (!extendedRoles.error) return extendedRoles.data ?? [];
          const legacyRoles = await supabase.from("community_public_role_badges")
            .select("user_id,role_key,label,badge_color")
            .in("user_id", ids);
          return (legacyRoles.data ?? []) as MemberRoleRow[];
        })(),
        ids.length
          ? supabase.from("community_member_profiles")
              .select("user_id,banner_path,card_color,theme_color_secondary,plate_style,display_name_style,display_name_effect,display_name_animation,display_name_fuzzy_settings,display_name_color,display_name_gradient_start,display_name_gradient_end,display_name_prism_colors,accent_color,avatar_frame,avatar_decoration_id,profile_frame_id,profile_effect_id")
              .in("user_id", ids)
          : Promise.resolve({ data: [], error: null }),
      ]);

      // Profile cards can still fetch the complete appearance on first open.
      // A successful background response upgrades this cache without gating the roster.
      const memberNameplatesReady = false;

      // The roster row already contains each member's public handle. Reuse
      // that projection instead of issuing a second query for the same IDs.
      const memberAccountNames = new Map<string, string>();
      memberData.forEach((member) => {
        if (typeof member.account_name === "string" && member.account_name.trim()) {
          memberAccountNames.set(member.user_id, member.account_name.trim());
        }
      });

      const roleRows = roleRowsResult;
      let appearanceRows: MemberAppearanceRow[] = [];
      if (appearanceResult.error) {
        keepCommunityDiagnosticsPrivate("[Community] Optional member appearance unavailable.", { code: appearanceResult.error.code });
      } else {
        appearanceRows = (appearanceResult.data ?? []) as MemberAppearanceRow[];
      }
      if (!active) return;
      const appearanceByMember = new Map(appearanceRows.map((item) => [item.user_id, item]));
      const rolesByMember = new Map<string, CommunityRole[]>();
      (roleRows ?? []).forEach((role) => {
        const list = rolesByMember.get(role.user_id) ?? [];
        list.push({
          role_key: role.role_key,
          label: role.label,
          badge_color: role.badge_color,
          display_as_badge: true,
          position: role.position,
          mentionable: role.mentionable,
          hoist: role.hoist,
        });
        rolesByMember.set(role.user_id, list);
      });
      const memberRows: CommunityMemberSummary[] = memberData.map((member) => {
        const appearance = appearanceByMember.get(member.user_id);
        const storedDisplayNameColor = appearance?.display_name_color;
        const displayNameColor = storedDisplayNameColor == null || storedDisplayNameColor === "default"
          ? "white"
          : storedDisplayNameColor;
        return {
        id: member.user_id,
        member_number: member.member_number,
        account_name: memberAccountNames.get(member.user_id) ?? null,
        full_name: member.display_name,
        avatar_url: member.avatar_url ?? (member.avatar_path
          ? supabase.storage.from("community-profile-avatars").getPublicUrl(member.avatar_path).data.publicUrl
          : null),
        status_text: getVisibleCommunityStatus(member.status_text, member.status_expires_at),
        pronouns: member.pronouns ?? "",
        about: member.about ?? "",
        joined_at: member.created_at,
        banner_url: appearanceByMember.get(member.user_id)?.banner_path
          ? supabase.storage.from("community-profile-banners").getPublicUrl(appearanceByMember.get(member.user_id)!.banner_path!).data.publicUrl
          : null,
        banner_type: /\.(mp4|webm)$/i.test(appearanceByMember.get(member.user_id)?.banner_path ?? "") ? "video" as const : "image" as const,
        card_color: appearanceByMember.get(member.user_id)?.card_color?.toUpperCase() === "#20242D" && appearanceByMember.get(member.user_id)?.theme_color_secondary?.toUpperCase() === "#174D35" ? "#B7D7C3" : appearanceByMember.get(member.user_id)?.card_color ?? "#B7D7C3",
         theme_color_secondary: appearanceByMember.get(member.user_id)?.card_color?.toUpperCase() === "#20242D" && appearanceByMember.get(member.user_id)?.theme_color_secondary?.toUpperCase() === "#174D35" ? "#8FB9A6" : appearanceByMember.get(member.user_id)?.theme_color_secondary ?? "#8FB9A6",
        plate_style: appearanceByMember.get(member.user_id)?.plate_style ?? "classic",
        display_name_style: appearanceByMember.get(member.user_id)?.display_name_style ?? "classic",
        display_name_effect: appearanceByMember.get(member.user_id)?.display_name_effect ?? "plain",
        display_name_animation: communityNameAnimation(appearanceByMember.get(member.user_id)?.display_name_animation),
        display_name_fuzzy_settings: appearanceByMember.get(member.user_id)?.display_name_fuzzy_settings ?? DEFAULT_FUZZY_TEXT_SETTINGS,
         display_name_color: displayNameColor,
        display_name_gradient_start: appearanceByMember.get(member.user_id)?.display_name_gradient_start ?? "#B86BFF",
        display_name_gradient_end: appearanceByMember.get(member.user_id)?.display_name_gradient_end ?? "#4E9BFF",
        display_name_prism_colors: appearanceByMember.get(member.user_id)?.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"],
        accent_color: appearanceByMember.get(member.user_id)?.accent_color ?? "#3987FF",
        avatar_frame: appearanceByMember.get(member.user_id)?.avatar_frame ?? "none",
        avatar_decoration_id: appearanceByMember.get(member.user_id)?.avatar_decoration_id ?? "none",
        profile_frame_id: appearanceByMember.get(member.user_id)?.profile_frame_id ?? "none",
        profile_effect_id: appearanceByMember.get(member.user_id)?.profile_effect_id ?? "none",
        nameplate: null,
        status_expires_at: member.status_expires_at ?? null,
        roles: withInheritedCommunityMemberRoles(rolesByMember.get(member.user_id) ?? []),
        };
      });
      const visibleMemberRows = activeSpace?.space_type === "global"
        ? [...memberRows, KERUV_BOT_MEMBER, RAFAEL_BOT_MEMBER, MIGUEL_BOT_MEMBER]
        : memberRows;
      setCommunityMembers(visibleMemberRows);

      // Prebuild complete profile cards while the member rail is loaded.
      // A click now opens from this cache instead of waiting for a profile API round-trip.
      const registeredAccountName = authenticatedUserId ? memberAccountNames.get(authenticatedUserId) ?? "" : "";
      for (const member of visibleMemberRows) {
        if (member.isSystemBot) {
          const guardian = getCommunityGuardianById(member.id);
          if (guardian) communityProfileCacheRef.current.set(member.id, guardian.profile);
          continue;
        }
        const memberId = member.id;
        communityProfileCacheRef.current.set(member.id, {
          userId: member.id,
          memberNumber: member.member_number ?? null,
          accountName: member?.account_name?.trim() || (memberId === authenticatedUserId ? registeredAccountName.trim() : ""),
          accountNameReady: Boolean(member?.account_name?.trim() || (memberId === authenticatedUserId && registeredAccountName.trim())),
          displayName: member.full_name,
          avatarUrl: member.avatar_url,
          bannerUrl: member.banner_url ?? null,
           bannerType: member.banner_type ?? "image",
          cardColor: member.card_color ?? "#B7D7C3",
          themeColorSecondary: member.theme_color_secondary ?? "#8FB9A6",
          plateStyle: member.plate_style ?? "classic",
          displayNameStyle: member.display_name_style ?? "classic",
          displayNameEffect: member.display_name_effect ?? "plain",
          displayNameAnimation: member.display_name_animation ?? "decrypt",
          displayNameFuzzySettings: member.display_name_fuzzy_settings ?? DEFAULT_FUZZY_TEXT_SETTINGS,
          displayNameColor: member.display_name_color ?? "white",
          displayNameGradientStart: member.display_name_gradient_start ?? "#B86BFF",
          displayNameGradientEnd: member.display_name_gradient_end ?? "#4E9BFF",
          displayNamePrismColors: member.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"],
          accentColor: member.accent_color ?? "#3987FF",
          avatarFrame: member.avatar_frame ?? "none",
          avatarDecorationId: member.avatar_decoration_id ?? "none",
          profileFrameId: member.profile_frame_id ?? "none",
          profileEffectId: member.profile_effect_id ?? "none",
          nameplate: member.nameplate ?? null,
          nameplateReady: memberNameplatesReady,
          statusExpiresAt: member.status_expires_at ?? null,
          pronouns: member.pronouns ?? "",
          // The roster projection does not resolve shared catalogue banner IDs.
          // Force the full profile endpoint once before treating this cache as public-card ready.
          appearanceReady: false,
          statusText: member.status_text ?? "",
          about: member.about ?? "",
          joinedAt: member.joined_at ?? "",
          roles: (member.roles ?? []).map((role) => ({
            roleKey: role.role_key, label: role.label, badgeColor: role.badge_color,
          })),
          isOwnProfile: member.id === authenticatedUserId,
        });
      }

      void nameplatePromise.then((nameplateResult) => {
        if (!active || !nameplateResult.ready) return;
        const nameplateByUser = new Map<string, CommunityNameplateAsset>();
        const memberIds = new Set(ids);
        for (const plate of nameplateResult.nameplates) {
          if (!memberIds.has(plate.userId) || !isSafeAsset(plate.assetUrl)) continue;
          nameplateByUser.set(plate.userId, {
            id: plate.cosmeticId,
            name: plate.name,
            assetUrl: plate.assetUrl,
            previewUrl: isSafeAsset(plate.imageUrl) ? plate.imageUrl : plate.assetUrl,
            metadata: plate.metadata ?? {},
          });
        }
        setCommunityMembers((current) => current.map((member) =>
          memberIds.has(member.id)
            ? { ...member, nameplate: nameplateByUser.get(member.id) ?? null }
            : member,
        ));
        for (const member of visibleMemberRows) {
          if (member.isSystemBot) continue;
          const cached = communityProfileCacheRef.current.get(member.id);
          if (!cached) continue;
          communityProfileCacheRef.current.set(member.id, {
            ...cached,
            nameplate: nameplateByUser.get(member.id) ?? null,
            nameplateReady: true,
          });
        }
      }).catch((nameplateError: unknown) => {
        keepCommunityDiagnosticsPrivate("[Community] Optional member nameplates could not be hydrated.", nameplateError);
      });
      } catch (memberLoadError) {
        if (active) {
          setCommunityMembersError(true);
          keepCommunityDiagnosticsPrivate("[Community] Member list failed to load.", memberLoadError);
        }
      } finally {
        if (active) setCommunityMembersLoading(false);
      }
    }
    let rosterRefreshTimeout: number | null = null;
    const rosterEventChannel = supabase.channel("community-roster-events-" + activeSpace.id)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "community_roster_events",
      }, () => {
        if (!active) return;
        if (rosterRefreshTimeout !== null) window.clearTimeout(rosterRefreshTimeout);
        rosterRefreshTimeout = window.setTimeout(() => {
          rosterRefreshTimeout = null;
          if (!active) return;
          setCommunityMembersLoading(true);
          setCommunityMembersError(false);
          void loadCommunityMembers();
        }, 120);
      })
      .subscribe();

    const loadTimer = window.setTimeout(() => {
      if (!active) return;
      setCommunityMembersLoading(true);
      setCommunityMembersError(false);
      // Keep the last roster visible while the background refresh completes.
      void loadCommunityMembers();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(loadTimer);
      if (rosterRefreshTimeout !== null) window.clearTimeout(rosterRefreshTimeout);
      void supabase.removeChannel(rosterEventChannel);
    };
  }, [userId, activeSpace?.id, activeSpace?.space_type, mobileMembersMounted, isCommunityOnline]);

  const communityBotRoster = useMemo(
    () => communityMembers.filter((member) => member.isSystemBot),
    [communityMembers],
  );
  // System guardians are not human members and must not inflate community counts.
  const communityHumanMemberCount = communityMembers.length - communityBotRoster.length;

  // Keep the signed-in account in its dedicated "Tu perfil" row exactly once.
  // Both directories render only the remaining human members in their role/presence order.
  const communityRoster = useMemo(() => {
    const onlineIds = new Set(onlineMemberIds);
    return communityMembers.filter((member) => member.id !== userId).filter((member) => !member.isSystemBot).sort((a, b) => {
        const roleDifference = communityMemberRolePriority(a) - communityMemberRolePriority(b);
        if (roleDifference !== 0) return roleDifference;
        const onlineDifference = Number(onlineIds.has(b.id)) - Number(onlineIds.has(a.id));
        if (onlineDifference !== 0) return onlineDifference;
        return a.full_name.localeCompare(b.full_name, "es", { sensitivity: "base" });
      });
  }, [communityMembers, onlineMemberIds, userId]);

  // Desktop shows the signed-in account in the scrollable member directory
  // and keeps its separate fixed profile dock below, matching Discord's layout.
  const communityDesktopRoster = useMemo(() => {
    const onlineIds = new Set(onlineMemberIds);

    return communityMembers.filter((member) => !member.isSystemBot).sort((a, b) => {
        const roleDifference = communityMemberRolePriority(a) - communityMemberRolePriority(b);
        if (roleDifference !== 0) return roleDifference;
        const presenceDifference = Number(onlineIds.has(b.id)) - Number(onlineIds.has(a.id));
        if (presenceDifference !== 0) return presenceDifference;
        return a.full_name.localeCompare(b.full_name, "es", { sensitivity: "base" });
      });
  }, [communityMembers, onlineMemberIds]);

  const communityMembersById = useMemo(
    () => new Map(communityMembers.map((member) => [member.id, member] as const)),
    [communityMembers],
  );
  const ownCommunityMember = communityMembersById.get(userId ?? "") ?? null;
  const ownCommunityIsOnline = Boolean(userId && onlineMemberIds.includes(userId));
  const ownCommunityDisplayName = ownCommunityMember?.full_name || profile?.full_name || "Mi perfil";
  const ownCommunityAvatarUrl = ownCommunityMember?.avatar_url || profile?.avatar_url || DEFAULT_COMMUNITY_AVATAR;

  const groupedChannels = useMemo(() => {
    const baseCategories: CommunityChannelCategory[] = communityChannelCategories.length
      ? communityChannelCategories
      : CATEGORIES.map((name, index) => ({ id: name, name, position: (index + 1) * 10 }));
    const knownNames = new Set(baseCategories.map((category) => category.name.toLocaleLowerCase("es")));
    const extraCategories = Array.from(new Set(channels.map((channel) => channel.category)))
      .filter((name) => !knownNames.has(name.toLocaleLowerCase("es")))
      .map((name, index) => ({ id: "channel-category:" + name, name, position: 1000 + index }));
    return [...baseCategories, ...extraCategories]
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "es"))
      .map((category) => ({
        category: category.name,
        channels: channels.filter((channel) => channel.category.toLocaleLowerCase("es") === category.name.toLocaleLowerCase("es"))
          .sort((a, b) => a.position - b.position),
      }));
  }, [channels, communityChannelCategories]);

  const activeSpaceId = activeSpace?.id ?? null;
  const activeSpaceType = activeSpace?.space_type ?? null;
  const appearanceStorageKey = userId && activeSpaceId
    ? "peakscore:community:appearance:" + userId + ":" + activeSpaceId
    : null;

  // Community inherits the platform theme. Update DOM attributes immediately so
  // large message/meeting trees do not wait for a full React render to recolor.
  useEffect(() => {
    const applyGlobalSurface = (value: unknown) => {
      const mode = value === "light" ? "light" : "dark";
      document.querySelectorAll<HTMLElement>(".community-page").forEach((element) => {
        element.dataset.communitySurface = mode;
      });
      document.querySelectorAll<HTMLElement>(
        ".community-message-reaction-picker-portal, .community-message-context-menu-portal",
      ).forEach((element) => {
        element.dataset.surface = mode;
      });
      startTransition(() => setAppearanceSurfaceMode(mode));
    };

    const readGlobalSurface = () => {
      let savedTheme: string | null = null;
      try {
        savedTheme = window.localStorage.getItem("peakscore-theme");
      } catch {
        savedTheme = null;
      }
      applyGlobalSurface(savedTheme ?? document.documentElement.dataset.theme);
    };

    const handleGlobalThemeChange = (event: Event) => {
      const nextTheme = (event as CustomEvent<"light" | "dark">).detail;
      if (nextTheme === "light" || nextTheme === "dark") {
        applyGlobalSurface(nextTheme);
      }
    };
    const handleGlobalThemeStorage = (event: StorageEvent) => {
      if (event.key === "peakscore-theme") {
        applyGlobalSurface(event.newValue);
      }
    };

    readGlobalSurface();
    window.addEventListener("peakscore-theme-change", handleGlobalThemeChange);
    window.addEventListener("storage", handleGlobalThemeStorage);
    return () => {
      window.removeEventListener("peakscore-theme-change", handleGlobalThemeChange);
      window.removeEventListener("storage", handleGlobalThemeStorage);
    };
  }, []);
  const markChannelRead = useCallback((
    channelId: string,
    readerId: string | null,
    markerSpaceId: string | null,
  ) => {
    setUnreadCounts((current) => current[channelId] === 0 ? current : { ...current, [channelId]: 0 });
    if (!readerId || !markerSpaceId) return;

    const readAt = new Date().toISOString();
    pendingReadMarkersRef.current.set(channelId, {
      readerId,
      spaceId: markerSpaceId,
      readAt,
    });
    // The local unread marker remains immediate and survives tab close/reload;
    // only the remote database write is rate-limited.
    try {
      const key = "peakscore:community:read:" + readerId + ":" + markerSpaceId;
      const current = JSON.parse(window.localStorage.getItem(key) || "{}") as Record<string, string>;
      current[channelId] = readAt;
      window.localStorage.setItem(key, JSON.stringify(current));
    } catch {
      // The remote marker still persists when local storage is blocked.
    }
    if (readMarkerWriteTimersRef.current.has(channelId)) return;

    const lastWriteAt = lastReadMarkerWriteAtRef.current.get(channelId) ?? 0;
    const waitMs = Math.max(0, 2500 - (Date.now() - lastWriteAt));
    const timeout = window.setTimeout(() => {
      readMarkerWriteTimersRef.current.delete(channelId);
      const pending = pendingReadMarkersRef.current.get(channelId);
      if (!pending) return;
      pendingReadMarkersRef.current.delete(channelId);
      lastReadMarkerWriteAtRef.current.set(channelId, Date.now());

      try {
        const key = "peakscore:community:read:" + pending.readerId + ":" + pending.spaceId;
        const current = JSON.parse(window.localStorage.getItem(key) || "{}") as Record<string, string>;
        current[channelId] = pending.readAt;
        window.localStorage.setItem(key, JSON.stringify(current));
      } catch {
        // The database marker still persists when local storage is blocked.
      }

      const readClient = supabase as unknown as CommunityReadClient;
      void Promise.resolve(readClient.from("community_channel_reads")
        .upsert({ user_id: pending.readerId, channel_id: channelId, last_read_at: pending.readAt }, { onConflict: "user_id,channel_id" }))
        .then(({ error: markerError }) => {
          if (
            markerError
            && markerError.code
            && markerError.code !== "42P01"
            && markerError.code !== "PGRST205"
          ) {
            keepCommunityDiagnosticsPrivate("[PeakScore Community] Channel read marker was not saved.", { code: markerError.code });
          }
        })
        .catch(() => {
          // A dropped connection is transient; the next read event retries without flooding the console.
        });
    }, waitMs);
    readMarkerWriteTimersRef.current.set(channelId, timeout);
  }, []);

  const selectedAppearancePalette = COMMUNITY_APPEARANCE_PALETTES.find((palette) => palette.id === appearanceMode);
  const canvasBackground = selectedAppearancePalette?.canvas ?? "#090B0D";
  const communityThemeAccent = selectedAppearancePalette?.accent ?? "#B7C0CB";
  const communityThemePanel = selectedAppearancePalette?.panel ?? "#111418";
  const communityThemeRaised = selectedAppearancePalette?.raised ?? "#1A1F25";
  const visibleCanvasBackground = appearanceSurfaceMode === "light" ? "#F3F5F8" : canvasBackground;
  const visibleThemePanel = appearanceSurfaceMode === "light" ? "#E9EDF2" : communityThemePanel;
  const visibleThemeRaised = appearanceSurfaceMode === "light" ? "#FFFFFF" : communityThemeRaised;
  const visibleThemeText = appearanceSurfaceMode === "light" ? "#202630" : "#E8EBEF";
  const visibleThemeMuted = appearanceSurfaceMode === "light" ? "#626D7B" : "#9AA2AD";
  const visibleThemeBorder = appearanceSurfaceMode === "light" ? "#D6DCE4" : "color-mix(in srgb, " + communityThemeAccent + " 21%, #30343D)";
  const canvasLuminance = (() => {
    const normalized = visibleCanvasBackground.replace("#", "");
    const rgb = [0, 2, 4].map((offset) => parseInt(normalized.slice(offset, offset + 2), 16) / 255);
    const linear = rgb.map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  })();
  const communityCanvasStyle = {
    "--community-canvas-bg": visibleCanvasBackground,
    "--community-theme-canvas": visibleCanvasBackground,
    "--community-canvas-text": canvasLuminance > .42 ? "#171a1f" : "#e8ebef",
    "--community-canvas-muted": canvasLuminance > .42 ? "#626D7B" : "#9aa2ad",
    "--community-theme-text": visibleThemeText,
    "--community-theme-muted": visibleThemeMuted,
    "--community-theme-border": visibleThemeBorder,
    "--community-theme-accent-ink": "#FFFFFF",
    "--community-chroma-opacity": "0",
    "--community-theme-accent": communityThemeAccent,
    "--community-theme-accent-secondary": appearanceSecondaryColor,
    "--community-theme-accent-soft": "color-mix(in srgb, " + communityThemeAccent + " 16%, transparent)",
    "--community-theme-accent-border": "color-mix(in srgb, " + communityThemeAccent + " 44%, #30343d)",
    "--community-theme-panel": visibleThemePanel,
    "--community-theme-raised": visibleThemeRaised,
    "--community-theme-glow": "color-mix(in srgb, " + communityThemeAccent + " 10%, transparent)",
  } as CSSProperties;

  useEffect(() => {
    if (!appearanceStorageKey) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      let saved: { mode?: string } = {};
      try {
        saved = JSON.parse(window.localStorage.getItem(appearanceStorageKey) || "{}");
      } catch {
        saved = {};
      }
      const savedMode = saved.mode === "server" || saved.mode === "custom" || saved.mode === "black" || saved.mode === "white"
        ? "onyx"
        : saved.mode;
      const allowedModes: CommunityAppearanceMode[] = [
        "onyx", "bosque", "ambar", "brasa", "aurora", "orquidea", "cobalto", "jade", "granate", "glaciar", "lumen", "coral", "safiro",
      ];
      const restoredMode = allowedModes.includes(savedMode as CommunityAppearanceMode)
        ? savedMode as CommunityAppearanceMode
        : "onyx";
      setAppearanceMode(restoredMode);
      const restoredPalette = COMMUNITY_APPEARANCE_PALETTES.find((palette) => palette.id === restoredMode);
      setAppearanceSecondaryColor(restoredPalette?.accent ?? "#B7C0CB");
      setAppearanceLoadedKey(appearanceStorageKey);
    });
    return () => { cancelled = true; };
  }, [appearanceStorageKey]);

  useEffect(() => {
    if (!appearanceStorageKey || appearanceLoadedKey !== appearanceStorageKey) return;
    try {
      window.localStorage.setItem(appearanceStorageKey, JSON.stringify({
        mode: appearanceMode,
        secondaryColor: appearanceSecondaryColor,
      }));
    } catch {
      // Appearance still applies in memory if local storage is unavailable.
    }
  }, [appearanceStorageKey, appearanceLoadedKey, appearanceMode, appearanceSecondaryColor, appearanceSurfaceMode]);

  useEffect(() => {
    if (!appearanceOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Element
        && !event.target.closest(".community-member-own-dock, .community-member-self-section, .community-appearance-overlay, .community-appearance-dialog, .ps-community-editor-community-theme-entry, .ps-community-editor-overlay")) {
        setAppearanceOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAppearanceOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [appearanceOpen]);

  async function requestCommunityVerification() {
    if (!activeSpace || activeSpace.space_type !== "preicfes" || verificationRequestBusy) return;
    setVerificationRequestBusy(true);
    setVerificationFeedback("");
    const { error: requestError } = await supabase.rpc("request_community_space_verification", {
      p_space_id: activeSpace.id,
    });
    if (requestError) {
      setVerificationFeedback(requestError.code === "42501"
        ? "Debes formar parte de esta comunidad para solicitar su verificación."
        : "No se pudo enviar la solicitud. Comprueba que la verificación esté habilitada.");
    } else {
      setCommunitySpaces((current) => current.map((space) => space.id === activeSpace.id
        ? { ...space, verification_status: "pending" }
        : space));
      setActiveSpace((current) => current?.id === activeSpace.id
        ? { ...current, verification_status: "pending" }
        : current);
      setVerificationFeedback("Solicitud enviada a revisión de PeakScore.");
    }
    setVerificationRequestBusy(false);
  }

  const loadMessages = useCallback(async (channelId: string, onlyMessageIds?: string[]) => {
    const requestId = ++messageLoadRequestRef.current;
    if (activeChannelIdRef.current !== channelId) return;
    if (!onlyMessageIds?.length && hydratedMessageChannelRef.current !== channelId && !messageHistoryCacheRef.current.has(channelId)) setMessageHistoryLoading(true);
    const extendedColumns = "id,channel_id,author_id,body,created_at,edited_at,reply_to_message_id,attachment_path,attachment_alt,attachment_mime_type";
    const compatibleColumns = "id,channel_id,author_id,body,created_at,edited_at,reply_to_message_id,attachment_path,attachment_alt";
    const legacyColumns = "id,channel_id,author_id,body,created_at,edited_at";

    const [extendedResult, botMessagesResult] = await Promise.all([
      onlyMessageIds?.length
        ? supabase.from("community_messages")
            .select(extendedColumns)
            .eq("channel_id", channelId)
            .in("id", onlyMessageIds)
        : supabase.from("community_messages")
            .select(extendedColumns)
            .eq("channel_id", channelId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(60),
      onlyMessageIds?.length
        ? Promise.resolve({ data: [], error: null })
        : supabase.from("community_bot_messages")
            .select("id,channel_id,bot_key,command_key,body,created_at,metadata")
            .eq("channel_id", channelId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(60),
    ]);
    const fetchedBotRows = botMessagesResult.error ? [] : (botMessagesResult.data ?? []) as Array<{
      id: string; channel_id: string; bot_key: string; command_key: string | null;
      body: string; created_at: string; metadata: CommunityBotMetadata | null;
    }>;
    const canModerateBotSecurity = Boolean(profile?.roles?.some((role) =>
      role.role_key === "administrador" || role.role_key === "moderador",
    ));
    const botRows = fetchedBotRows.filter((bot) => canViewerReadCommunityBotMessage(
      { bot_key: bot.bot_key, command_key: bot.command_key, metadata: bot.metadata },
      userId,
      isFounder,
      canModerateBotSecurity,
    ));
    if (botMessagesResult.error && !["42P01", "PGRST205", "PGRST204"].includes(botMessagesResult.error.code ?? "")) {
      keepCommunityDiagnosticsPrivate("[PeakScore Community] Bot messages could not be loaded.", botMessagesResult.error.code);
    }

    let rowsData: Array<{
      id: string; channel_id: string; author_id: string; body: string;
      created_at: string; edited_at: string | null;
      reply_to_message_id?: string | null;
      attachment_path?: string | null;
      attachment_alt?: string | null;
      attachment_mime_type?: string | null;
    }> | null = extendedResult.data as Array<{
      id: string; channel_id: string; author_id: string; body: string;
      created_at: string; edited_at: string | null;
      reply_to_message_id?: string | null;
      attachment_path?: string | null;
      attachment_alt?: string | null;
      attachment_mime_type?: string | null;
    }> | null;
    let queryError = extendedResult.error;
    let hasExtendedSchema = !queryError;
    if (queryError && ["42703", "PGRST204", "PGRST200"].includes(queryError.code ?? "")) {
      const compatibleResult = onlyMessageIds?.length
        ? await supabase.from("community_messages")
            .select(compatibleColumns)
            .eq("channel_id", channelId)
            .in("id", onlyMessageIds)
        : await supabase.from("community_messages")
            .select(compatibleColumns)
            .eq("channel_id", channelId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(60);
      if (!compatibleResult.error) {
        rowsData = compatibleResult.data as Array<{
          id: string; channel_id: string; author_id: string; body: string;
          created_at: string; edited_at: string | null;
          reply_to_message_id?: string | null; attachment_path?: string | null; attachment_alt?: string | null; attachment_mime_type?: string | null;
        }> | null;
        queryError = null;
        hasExtendedSchema = true;
      } else {
        const legacyResult = onlyMessageIds?.length
          ? await supabase.from("community_messages")
              .select(legacyColumns)
              .eq("channel_id", channelId)
              .in("id", onlyMessageIds)
          : await supabase.from("community_messages")
              .select(legacyColumns)
              .eq("channel_id", channelId)
              .order("created_at", { ascending: false })
              .order("id", { ascending: false })
              .limit(60);
        rowsData = legacyResult.data as Array<{
          id: string; channel_id: string; author_id: string; body: string;
          created_at: string; edited_at: string | null;
        }> | null;
        queryError = legacyResult.error;
        hasExtendedSchema = false;
      }
    }

    if (requestId !== messageLoadRequestRef.current || activeChannelIdRef.current !== channelId) return;
    if (queryError) {
      setMessageHistoryLoading(false);
      setError("No pudimos cargar los mensajes. Vuelve a intentarlo.");
      return;
    }

    const rows = rowsData ?? [];
    // A targeted Realtime event can race with row visibility or a subsequent
    // deletion. Never let an empty targeted read clear the current timeline.
    if (onlyMessageIds?.length && !rows.length) return;
    if (!rows.length && !botRows.length) {
      hydratedMessageChannelRef.current = channelId;
      messageHydrationReadyChannelRef.current = channelId;
      setMessageHistoryLoading(false);
      setMessages((current) => current.filter((item) =>
        item.channel_id !== channelId || item.pending || item.isLocalOnlyNotice,
      ));
      setMentionDisplayNames({});
      setCommunityPollsByMessageId({});
      setError("");
      return;
    }

    if (!rows.length && botRows.length) {
      const botOnlyMessages: Message[] = botRows.map((bot) => ({
        id: bot.id,
        channel_id: bot.channel_id,
        author_id: getCommunityGuardianByKey(bot.bot_key).id,
        body: bot.body,
        created_at: bot.created_at,
        edited_at: null,
        author: getCommunityGuardianByKey(bot.bot_key).member,
        channel: channels.find((channel) => channel.id === bot.channel_id) ?? null,
        reply_to_message_id: null,
        attachment_path: null,
        attachment_alt: null,
        attachment_mime_type: null,
        attachment_url: null,
        reaction_count: 0,
        reaction_counts: {},
        viewer_reactions: [],
        reply_count: 0,
        isBotMessage: true,
        botKey: bot.bot_key,
        commandKey: bot.command_key,
        botMetadata: communityBotMetadata(bot.bot_key, bot.metadata, bot.command_key, bot.body),
      })).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      setMessages((current) => [
        ...botOnlyMessages,
        ...current.filter((item) => item.channel_id === channelId && (item.pending || item.isLocalOnlyNotice)),
      ]);
      hydratedMessageChannelRef.current = channelId;
      messageHydrationReadyChannelRef.current = channelId;
      setMessageHistoryLoading(false);
      setError("");

      // Bot warnings can contain persisted member mentions too. Resolve them
      // through the same social-profile RPC so visible labels use display_name.
      const botMentionIds = extractCommunityMentionIds(botRows.map((bot) => bot.body));
      if (botMentionIds.length) {
        const { data: botMentionProfiles, error: botMentionProfilesError } = await supabase.rpc(
          "resolve_community_mention_members",
          { p_channel_id: channelId, p_user_ids: botMentionIds },
        );
        if (requestId !== messageLoadRequestRef.current || activeChannelIdRef.current !== channelId) return;
        if (botMentionProfilesError) {
          keepCommunityDiagnosticsPrivate("[PeakScore Community] Bot mention resolution is unavailable.", botMentionProfilesError.code);
          setMentionDisplayNames({});
        } else {
          setMentionDisplayNames(Object.fromEntries(
            ((botMentionProfiles ?? []) as Array<{ user_id: string; full_name: string }>)
              .map((mention) => [mention.user_id, mention.full_name]),
          ) as Record<string, string>);
        }
      } else {
        setMentionDisplayNames({});
      }
      return;
    }

    // Paint the actual message text as soon as the history query returns.
    // Profiles, reactions, polls and signed attachment URLs hydrate in parallel below.
    if (hydratedMessageChannelRef.current !== channelId) {
      const channelById = new Map(channels.map((channel) => [channel.id, channel]));
      const initialMessages: Message[] = [
        ...rows.slice().reverse().map((row) => ({
          ...row,
          reply_to_message_id: hasExtendedSchema ? row.reply_to_message_id ?? null : null,
          attachment_path: hasExtendedSchema ? row.attachment_path ?? null : null,
          attachment_alt: hasExtendedSchema ? row.attachment_alt ?? null : null,
          attachment_mime_type: row.attachment_mime_type ?? null,
          attachment_url: null,
          // Reuse the already-hydrated roster identity immediately. Rendering
          // author:null here triggers the generic "Estudiante" + default avatar
          // for the signed-in user's own historical messages until the second
          // profile query finishes.
          author: communityMembersById.get(row.author_id)
            ?? (row.author_id === userId && profile?.id === userId ? profile : null),
          channel: channelById.get(row.channel_id) ?? null,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
        })),
        ...botRows.map((bot): Message => ({
          id: bot.id,
          channel_id: bot.channel_id,
          author_id: getCommunityGuardianByKey(bot.bot_key).id,
          body: bot.body,
          created_at: bot.created_at,
          edited_at: null,
          author: getCommunityGuardianByKey(bot.bot_key).member,
          channel: channelById.get(bot.channel_id) ?? null,
          reply_to_message_id: null,
          attachment_path: null,
          attachment_alt: null,
          attachment_mime_type: null,
          attachment_url: null,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
          isBotMessage: true,
          botKey: bot.bot_key,
          commandKey: bot.command_key,
          botMetadata: communityBotMetadata(bot.bot_key, bot.metadata, bot.command_key, bot.body),
        })),
      ].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      const initialMessageIds = new Set(initialMessages.map((item) => item.id));
      const newestHistoryTimestamp = Date.parse(rows[0]?.created_at ?? "");
      setMessages((current) => [
        ...initialMessages,
        ...current.filter((item) => item.channel_id === channelId && (
          item.pending
          || item.isLocalOnlyNotice
          || (!initialMessageIds.has(item.id) && Date.parse(item.created_at) >= newestHistoryTimestamp)
        )),
      ]);
      hydratedMessageChannelRef.current = channelId;
      setMessageHistoryLoading(false);
      setError("");
    }

    const authorIds = Array.from(new Set(rows.map((row) => row.author_id)));
    const messageIds = rows.map((row) => row.id);
    const mentionIds = extractCommunityMentionIds([
      ...rows.map((row) => row.body),
      ...botRows.map((bot) => bot.body),
    ]);
    const attachmentPaths = Array.from(new Set(
      rows.map((row) => row.attachment_path).filter((value): value is string => Boolean(value)),
    ));

    const [
      { data: authors, error: authorsError },
      { data: publicRoleBadges, error: badgeError },
      { data: metrics, error: metricsError },
      signedImagesResult,
      mentionProfilesResult,
      pollsResult,
      spaceAssignmentsResult,
    ] = await Promise.all([
      supabase.from("community_member_profiles")
        .select("user_id,display_name,account_name,member_number,avatar_path,status_text,card_color,theme_color_secondary,display_name_style,display_name_effect,display_name_animation,display_name_fuzzy_settings,display_name_color,display_name_gradient_start,display_name_gradient_end,display_name_prism_colors")
        .in("user_id", authorIds),
      activeSpaceType === "preicfes"
        ? Promise.resolve({ data: [], error: null })
        : supabase.from("community_public_role_badges")
            .select("user_id,role_key,label,badge_color,position,mentionable,hoist")
            .in("user_id", authorIds)
            .order("position", { ascending: true }),
      supabase.rpc("get_community_message_metrics", { p_message_ids: messageIds }),
      attachmentPaths.length
        ? supabase.storage.from("community-attachments").createSignedUrls(attachmentPaths, 3600)
        : Promise.resolve({ data: [], error: null }),
      mentionIds.length
        ? supabase.rpc("resolve_community_mention_members", {
            p_channel_id: channelId,
            p_user_ids: mentionIds,
          })
        : Promise.resolve({ data: [], error: null }),
      supabase.from("community_message_polls")
        .select("id,message_id,options,vote_counts,total_voters,allow_multiple")
        .in("message_id", messageIds),
      activeSpaceType === "preicfes" && activeSpaceId && authorIds.length
        ? supabase.from("community_space_member_roles")
            .select("user_id,role_key")
            .eq("space_id", activeSpaceId)
            .in("user_id", authorIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    // Message delivery must not depend on optional schema additions. Role hierarchy
    // is read from a scope-safe projection. Space members see space roles here,
    // never the global staff roles unless assigned in that space as well.
    let compatiblePublicRoleBadges = (publicRoleBadges ?? []) as PublicRoleBadge[];
    if (activeSpaceType === "preicfes" && activeSpaceId && authorIds.length) {
      const { data: spaceAssignments, error: spaceRolesError } = spaceAssignmentsResult;
      if (!spaceRolesError && (spaceAssignments ?? []).length) {
        const roleKeys = [...new Set((spaceAssignments ?? []).map((assignment) => assignment.role_key))];
        const { data: catalog } = await supabase.from("community_role_catalog")
          .select("role_key,label,badge_color,position,mentionable,hoist")
          .in("role_key", roleKeys);
        const byKey = new Map((catalog ?? []).map((role) => [role.role_key, role]));
        compatiblePublicRoleBadges = (spaceAssignments ?? []).flatMap((assignment) => {
          const role = byKey.get(assignment.role_key);
          return role ? [{
            user_id: assignment.user_id,
            role_key: assignment.role_key,
            label: role.label,
            badge_color: role.badge_color,
            position: role.position ?? null,
            mentionable: role.mentionable ?? false,
            hoist: role.hoist ?? false,
          }] : [];
        });
      } else {
        compatiblePublicRoleBadges = [];
      }
    }
    if (activeSpaceType === "global" && badgeError && authorIds.length) {
      const legacyBadges = await supabase.from("community_public_role_badges")
        .select("user_id,role_key,label,badge_color")
        .in("user_id", authorIds);
      compatiblePublicRoleBadges = (legacyBadges.data ?? []) as PublicRoleBadge[];
    }
    if (authorsError || badgeError || metricsError || signedImagesResult.error || mentionProfilesResult.error) {
      keepCommunityDiagnosticsPrivate("[PeakScore Community] Optional profile/badge/metrics/attachment/mention data is unavailable.", {
        profiles: authorsError?.code ?? null,
        publicBadges: badgeError?.code ?? null,
        metrics: metricsError?.code ?? null,
        attachmentSigning: signedImagesResult.error?.name ?? null,
        mentionResolution: mentionProfilesResult.error?.code ?? null,
      });
    }

    if (requestId !== messageLoadRequestRef.current || activeChannelIdRef.current !== channelId) return;

    const pollRows = pollsResult.error ? [] : pollsResult.data ?? [];
    const pollIds = pollRows.map((poll) => poll.id);
    const viewerVotesResult = pollIds.length && userId
      ? await supabase.from("community_message_poll_votes")
          .select("poll_id,option_index")
          .in("poll_id", pollIds)
          .eq("user_id", userId)
      : { data: [], error: null };
    const viewerVotesByPoll = new Map<string, number[]>();
    (viewerVotesResult.data ?? []).forEach((vote) => {
      const current = viewerVotesByPoll.get(vote.poll_id) ?? [];
      current.push(vote.option_index);
      viewerVotesByPoll.set(vote.poll_id, current);
    });
    const pollsByMessageId: Record<string, CommunityPoll> = {};
    for (const poll of pollRows as Array<{
      id: string; message_id: string; options: string[];
      vote_counts: Array<{ option_index: number; votes: number }>;
      total_voters: number; allow_multiple: boolean;
    }>) {
      pollsByMessageId[poll.message_id] = {
        ...poll,
        viewer_option_indices: viewerVotesByPoll.get(poll.id) ?? [],
      };
    }
    if (onlyMessageIds?.length) {
      setCommunityPollsByMessageId((current) => ({ ...current, ...pollsByMessageId }));
    } else {
      setCommunityPollsByMessageId(pollsByMessageId);
    }

    const canonicalMentionNames = Object.fromEntries(
      ((mentionProfilesResult.error ? [] : mentionProfilesResult.data ?? []) as Array<{ user_id: string; full_name: string }>)
        .map((mention) => [mention.user_id, mention.full_name]),
    ) as Record<string, string>;
    if (onlyMessageIds?.length) {
      setMentionDisplayNames((current) => ({ ...current, ...canonicalMentionNames }));
    } else {
      setMentionDisplayNames(canonicalMentionNames);
    }

    const authorRows = (authors ?? []) as Array<{
      user_id: string; display_name: string; account_name?: string | null; member_number?: number | null;
      avatar_path: string | null; status_text: string | null;
      card_color?: string | null; theme_color_secondary?: string | null;
      display_name_style?: CommunityDisplayNameStyle | null; display_name_effect?: CommunityDisplayNameEffect | null;
      display_name_animation?: CommunityDisplayNameAnimation | null; display_name_fuzzy_settings?: FuzzyTextSettings | null;
      display_name_color?: CommunityDisplayNameColor | null; display_name_gradient_start?: string | null; display_name_gradient_end?: string | null; display_name_prism_colors?: string[] | null;
    }>;
    const authorMap = new Map<string, CommunityMemberSummary>(
      authorRows.map((author) => [author.user_id, {
        id: author.user_id,
        full_name: author.display_name,
        account_name: author.account_name ?? null,
        member_number: author.member_number ?? null,
        avatar_url: author.avatar_path
          ? supabase.storage.from("community-profile-avatars").getPublicUrl(author.avatar_path).data.publicUrl
          : null,
        status_text: author.status_text ?? "",
        card_color: author.card_color ?? "#B7D7C3",
        theme_color_secondary: author.theme_color_secondary ?? "#8FB9A6",
        display_name_style: author.display_name_style ?? "classic",
        display_name_effect: author.display_name_effect ?? "plain",
        display_name_animation: communityNameAnimation(author.display_name_animation),
        display_name_fuzzy_settings: author.display_name_fuzzy_settings ?? DEFAULT_FUZZY_TEXT_SETTINGS,
        display_name_color: author.display_name_color ?? "white",
        display_name_gradient_start: author.display_name_gradient_start ?? "#B86BFF",
        display_name_gradient_end: author.display_name_gradient_end ?? "#4E9BFF",
        display_name_prism_colors: author.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"],
      }]),
    );
    const roleMap = new Map<string, CommunityRole[]>();
    compatiblePublicRoleBadges.forEach((badge) => {
      const current = roleMap.get(badge.user_id) ?? [];
      current.push({
        role_key: badge.role_key,
        label: badge.label,
        badge_color: badge.badge_color,
        display_as_badge: true,
        position: badge.position ?? undefined,
        mentionable: badge.mentionable ?? false,
        hoist: badge.hoist ?? false,
      });
      roleMap.set(badge.user_id, current);
    });

    const metricsByMessage = new Map<string, CommunityMessageMetrics>(
      ((metricsError ? [] : metrics ?? []) as CommunityMessageMetrics[]).map((item) => [item.message_id, item]),
    );
    const signedUrlByPath = new Map<string, string>(
      ((signedImagesResult.error ? [] : signedImagesResult.data ?? []) as Array<{ path: string | null; signedUrl: string | null }>)
        .filter((item): item is { path: string; signedUrl: string } => Boolean(item.path && item.signedUrl))
        .map((item) => [item.path, item.signedUrl]),
    );

    const hydratedMessages: Message[] = rows.slice().reverse().map((row) => {
      const itemMetrics = metricsByMessage.get(row.id);
      const legacyReactionCount = itemMetrics?.reaction_count ?? 0;
      return {
        ...row,
        reply_to_message_id: hasExtendedSchema ? row.reply_to_message_id ?? null : null,
        attachment_path: hasExtendedSchema ? row.attachment_path ?? null : null,
        attachment_alt: hasExtendedSchema ? row.attachment_alt ?? null : null,
        attachment_mime_type: row.attachment_mime_type ?? (
          row.attachment_path?.endsWith(".png") ? "image/png"
          : row.attachment_path?.endsWith(".jpg") ? "image/jpeg"
          : row.attachment_path?.endsWith(".webp") ? "image/webp"
          : null
        ),
        attachment_url: row.attachment_path ? signedUrlByPath.get(row.attachment_path) ?? null : null,
        // Keep the current user's canonical roster identity as the source
        // of truth during reload; the message-profile query can lag behind it.
        author: row.author_id === userId
          ? communityMembersById.get(row.author_id)
            ?? (profile?.id === userId ? profile : null)
            ?? (authorMap.has(row.author_id)
              ? { ...authorMap.get(row.author_id)!, roles: roleMap.get(row.author_id) ?? [] }
              : null)
          : authorMap.has(row.author_id)
            ? { ...authorMap.get(row.author_id)!, roles: roleMap.get(row.author_id) ?? [] }
            : communityMembersById.get(row.author_id) ?? null,
        channel: channels.find((channel) => channel.id === row.channel_id) ?? null,
        reaction_count: legacyReactionCount,
        reaction_counts: itemMetrics?.reaction_counts ?? (legacyReactionCount > 0 ? { "👍": legacyReactionCount } : {}),
        viewer_reactions: itemMetrics?.viewer_reactions ?? (itemMetrics?.viewer_liked ? ["👍"] : []),
        reply_count: itemMetrics?.reply_count ?? itemMetrics?.comment_count ?? 0,
      };
    });
    hydratedMessages.push(...botRows.map((bot): Message => ({
      id: bot.id,
      channel_id: bot.channel_id,
      author_id: getCommunityGuardianByKey(bot.bot_key).id,
      body: bot.body,
      created_at: bot.created_at,
      edited_at: null,
      author: getCommunityGuardianByKey(bot.bot_key).member,
      channel: channels.find((channel) => channel.id === bot.channel_id) ?? null,
      reply_to_message_id: null,
      attachment_path: null,
      attachment_alt: null,
      attachment_mime_type: null,
      attachment_url: null,
      reaction_count: 0,
      reaction_counts: {},
      viewer_reactions: [],
      reply_count: 0,
      isBotMessage: true,
      botKey: bot.bot_key,
      commandKey: bot.command_key,
      botMetadata: communityBotMetadata(bot.bot_key, bot.metadata, bot.command_key, bot.body),
    })));
    hydratedMessages.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    // A remote INSERT can refresh the canonical history while this user is
    // uploading or sending. Keep pending local rows until their own request
    // resolves, instead of making them disappear during hydration.
    if (onlyMessageIds?.length) {
      // Merge targeted Realtime rows into the visible 60-message window rather
      // than replacing it with a one-row response.
      setMessages((current) => {
        const otherChannels = current.filter((item) => item.channel_id !== channelId);
        const currentChannel = current.filter((item) => item.channel_id === channelId);
        const pending = currentChannel.filter((item) => item.pending || item.isLocalOnlyNotice);
        const persistedById = new Map<string, Message>(
          currentChannel.filter((item) => !item.pending && !item.isLocalOnlyNotice).map((item) => [item.id, item] as const),
        );
        hydratedMessages.forEach((item) => persistedById.set(item.id, item));
        const persisted = [...persistedById.values()]
          .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
          .slice(-60);
        return [...otherChannels, ...persisted, ...pending]
          .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      });
    } else {
      const hydratedMessageIds = new Set(hydratedMessages.map((item) => item.id));
      const newestHydratedTimestamp = Math.max(
        ...rows.map((row) => Date.parse(row.created_at)),
        ...botRows.map((row) => Date.parse(row.created_at)),
        0,
      );
      setMessages((current) => [
        ...hydratedMessages,
        ...current.filter((item) => item.channel_id === channelId && (
          item.pending
          || item.isLocalOnlyNotice
          || (!hydratedMessageIds.has(item.id) && Date.parse(item.created_at) >= newestHydratedTimestamp)
        )),
      ]);
    }
    if (!onlyMessageIds?.length) messageHydrationReadyChannelRef.current = channelId;
    setError("");
  }, [channels, activeSpaceId, activeSpaceType, userId, communityMembersById, profile, isFounder]);

  // Keep the most recently used channel timelines in memory so returning
  // from the channel/member drawer never flashes an empty chat while refreshing.
  useEffect(() => {
    if (!activeChannelId) return;
    const activeMessages = messages.filter((message) => message.channel_id === activeChannelId);
    const cache = messageHistoryCacheRef.current;
    if (!activeMessages.length) {
      cache.delete(activeChannelId);
      return;
    }
    cache.delete(activeChannelId);
    cache.set(activeChannelId, activeMessages);
    while (cache.size > 8) {
      const oldestKey = cache.keys().next().value;
      if (typeof oldestKey !== "string") break;
      cache.delete(oldestKey);
    }
  }, [messages, activeChannelId]);

  const stopCommunityTyping = useCallback(() => {
    if (typingStopTimeoutRef.current !== null) {
      window.clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    if (typingCooldownTimeoutRef.current !== null) {
      window.clearTimeout(typingCooldownTimeoutRef.current);
      typingCooldownTimeoutRef.current = null;
    }
    const channelId = currentTypingChannelRef.current;
    const typingChannel = communityTypingChannelRef.current;
    const typingUserId = currentTypingUserIdRef.current;
    if (channelId && typingChannel && typingUserId) {
      void typingChannel.send({
        type: "broadcast",
        event: "typing",
        payload: { user_id: typingUserId, typing: false },
      }).catch(() => {
        // A lost connection is harmless; remote indicators also expire automatically.
      });
    }
    typingLastSentAtRef.current = 0;
    currentTypingChannelRef.current = null;
    currentTypingUserIdRef.current = null;
  }, []);

  useEffect(() => {
    let alive = true;
    async function initialize() {
      if (!isCommunityOnline || !navigator.onLine) {
        setLoading(false);
        return;
      }
      // Auth validation, accessible spaces and the access gate are independent
      // reads. Start them together so session validation is not a waterfall.
      const [
        { data: { user } },
        spaceResult,
        accessStatusResult,
      ] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("community_spaces")
          .select("id,slug,name,space_type,visibility,verification_status,icon_key,accent_color,background_color,icon_path,banner_path")
          .eq("is_enabled", true)
          .order("created_at", { ascending: false }),
        supabase.rpc("get_my_community_access_status"),
      ]);
      if (!alive) return;
      if (!user) {
        router.replace("/login?next=/comunidad");
        return;
      }
      const accessStatus = !accessStatusResult.error && accessStatusResult.data
        && typeof accessStatusResult.data === "object"
        ? accessStatusResult.data as {
            blocked?: boolean;
            restriction_type?: "ban" | "kick" | "timeout" | null;
            reason?: string | null;
            issued_at?: string | null;
            expires_at?: string | null;
          }
        : null;
      const fallbackGlobalSpace: CommunitySpace = {
        id: GLOBAL_COMMUNITY_SPACE_ID,
        slug: "peakscore",
        name: "PeakScore Community",
        space_type: "global",
        visibility: "public",
        verification_status: "verified",
        icon_key: "users",
        accent_color: "#7FE05C",
        background_color: "#171C24",
        icon_path: null, banner_path: null, icon_url: null, banner_url: null,
      };
      let spacesRows = (spaceResult.data ?? []) as CommunitySpace[];
      let spacesQueryError = spaceResult.error;
      if (spacesQueryError && ["42703", "PGRST204", "PGRST205"].includes(spacesQueryError.code ?? "")) {
        const legacySpaces = await supabase.from("community_spaces")
          .select("id,slug,name,space_type,visibility,icon_key,accent_color,icon_path,banner_path")
          .eq("is_enabled", true)
          .order("created_at", { ascending: false });
        spacesQueryError = legacySpaces.error;
        spacesRows = ((legacySpaces.data ?? []) as Omit<CommunitySpace, "verification_status">[])
          .map((space) => ({ ...space, verification_status: space.space_type === "global" ? "verified" : "unverified" }));
      }
      const spacesAvailable = !spacesQueryError;
      const accessibleSpaces = spacesAvailable
        ? spacesRows.map((space) => ({
            ...space,
            verification_status: space.verification_status ?? (space.space_type === "global" ? "verified" : "unverified"),
            icon_url: space.icon_path ? supabase.storage.from("community-profile-avatars").getPublicUrl(space.icon_path).data.publicUrl : null,
            banner_url: space.banner_path ? supabase.storage.from("community-profile-avatars").getPublicUrl(space.banner_path).data.publicUrl : null,
          }))
        : [fallbackGlobalSpace];
      if (spacesAvailable && !accessibleSpaces.some((space) => space.space_type === "global")) {
        accessibleSpaces.unshift(fallbackGlobalSpace);
      }
      const requestedSpaceSlug = new URLSearchParams(window.location.search).get("space");
      const requestedSpace = requestedSpaceSlug
        ? accessibleSpaces.find((space) => space.slug === requestedSpaceSlug)
        : null;
      if (requestedSpaceSlug && spacesAvailable && !requestedSpace) {
        // RLS did not return this private space for the signed-in member.
        router.replace("/comunidad");
      }
      const resolvedSpace = requestedSpace ?? accessibleSpaces.find((space) => space.space_type === "global") ?? fallbackGlobalSpace;
      setCommunitySpaces(accessibleSpaces);
      setActiveSpace(resolvedSpace);

      // A permanent ban/kick blocks only the global PeakScore Community.
      // Separate PreICFES spaces keep their own memberships and restrictions.
      if (
        resolvedSpace.space_type === "global"
        && accessStatus?.blocked === true
        && (accessStatus.restriction_type === "ban" || accessStatus.restriction_type === "kick")
      ) {
        setCommunityAccessRestriction({
          restriction_type: accessStatus.restriction_type,
          reason: typeof accessStatus.reason === "string" ? accessStatus.reason : "Incumplimiento de las normas de la comunidad.",
          issued_at: typeof accessStatus.issued_at === "string" ? accessStatus.issued_at : new Date().toISOString(),
          expires_at: typeof accessStatus.expires_at === "string" ? accessStatus.expires_at : null,
        });
        setLoading(false);
        return;
      }

      if (
        accessStatus?.restriction_type === "timeout"
        && typeof accessStatus.expires_at === "string"
        && Date.parse(accessStatus.expires_at) > Date.now()
      ) {
        setCommunityTimeoutRestriction({
          reason: typeof accessStatus.reason === "string" ? accessStatus.reason : "Reincidencia en las normas de convivencia.",
          issued_at: typeof accessStatus.issued_at === "string" ? accessStatus.issued_at : new Date().toISOString(),
          expires_at: accessStatus.expires_at,
        });
      } else {
        setCommunityTimeoutRestriction(null);
      }

      if (resolvedSpace.space_type === "preicfes" && resolvedSpace.visibility === "public") {
        const { error: joinError } = await supabase.rpc("join_community_space", {
          p_space_id: resolvedSpace.id,
        });
        if (joinError) {
          keepCommunityDiagnosticsPrivate("[PeakScore Community] Could not register public PreICFES membership.", { code: joinError.code });
        }
      }

      // Start presence/roster effects only after the correct space is known and
      // any public PreICFES membership has been registered.
      setUserId(user.id);

      const [
        { data: currentProfile },
        { data: channelData },
        { data: roleData },
        { data: roleAssignments },
        { data: isPlatformAdmin },
        { data: categoryData, error: categoryError },
      ] = await Promise.all([
        supabase.from("community_member_profiles")
          .select("user_id,display_name,avatar_path,status_text,status_expires_at,display_name_style,display_name_effect,display_name_animation,display_name_fuzzy_settings,display_name_color,display_name_gradient_start,display_name_gradient_end,display_name_prism_colors").eq("user_id", user.id).maybeSingle(),
        supabase.from("community_channels")
          .select("id,slug,name,description,category,position,is_read_only,is_private,channel_type,icon_key,accent_color")
          .eq("space_id", resolvedSpace.id)
          .order("position"),
        supabase.from("community_role_catalog")
          .select("role_key,label,badge_color,display_as_badge,position,hoist"),
        supabase.from("community_member_roles")
          .select("user_id,role_key").eq("user_id", user.id),
        supabase.rpc("is_current_platform_admin"),
        supabase.from("community_channel_categories")
          .select("id,name,position")
          .eq("space_id", resolvedSpace.id)
          .eq("is_archived", false)
          .order("position", { ascending: true })
          .order("name", { ascending: true }),
      ]);
      let compatibleChannels: Channel[] | null = channelData as unknown as Channel[] | null;
      let compatibleRoles: CommunityRole[] | null = roleData as unknown as CommunityRole[] | null;
      if (!channelData) {
        if (resolvedSpace.space_type === "global") {
          // Preserve the legacy global chat until its space_id migration is applied.
          const legacyChannels = await supabase.from("community_channels")
            .select("id,slug,name,description,category,position,is_read_only,is_private")
            .order("position");
          compatibleChannels = (legacyChannels.data ?? []).map((channel) => ({
            ...channel, channel_type: "text", icon_key: "hash", accent_color: "#01C8EF",
          })) as Channel[];
        } else {
          // Never fall back to global channels from inside a private PreICFES route.
          compatibleChannels = [];
          setError("La separación de esta comunidad todavía está pendiente de migración. No se cargaron canales globales como alternativa.");
        }
      }
      if (!roleData) {
        const legacyRoles = await supabase.from("community_role_catalog")
          .select("role_key,label,badge_color,display_as_badge");
        compatibleRoles = (legacyRoles.data ?? []).map((role) => ({
          ...role, position: null, hoist: null,
        })) as unknown as CommunityRole[];
      }
      if (!alive) return;
      setIsFounder(isPlatformAdmin === true);
      // Keep the @handle from auth.users metadata. profiles.full_name is the
      // display name, not the account handle shown in the public profile.
      const catalog = (compatibleRoles ?? []) as CommunityRole[];
      const currentRoles = ((roleAssignments ?? []) as { user_id: string; role_key: string }[])
        .map((assignment) => catalog.find((role) => role.role_key === assignment.role_key))
        .filter((role): role is CommunityRole => Boolean(role));
      const ownAvatarUrl = currentProfile?.avatar_path
        ? supabase.storage.from("community-profile-avatars").getPublicUrl(currentProfile.avatar_path).data.publicUrl
        : null;
      setProfile(currentProfile ? {
        id: currentProfile.user_id,
        full_name: currentProfile.display_name,
        avatar_url: ownAvatarUrl,
        status_text: getVisibleCommunityStatus(currentProfile.status_text, currentProfile.status_expires_at),
        display_name_style: currentProfile.display_name_style ?? "classic",
        display_name_effect: currentProfile.display_name_effect ?? "plain",
        display_name_animation: communityNameAnimation(currentProfile.display_name_animation),
        display_name_fuzzy_settings: currentProfile.display_name_fuzzy_settings ?? DEFAULT_FUZZY_TEXT_SETTINGS,
        display_name_color: currentProfile.display_name_color ?? "white",
        display_name_gradient_start: currentProfile.display_name_gradient_start ?? "#B86BFF",
        display_name_gradient_end: currentProfile.display_name_gradient_end ?? "#4E9BFF",
        display_name_prism_colors: currentProfile.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"],
        roles: currentRoles,
      } : null);
      const list = (compatibleChannels ?? []) as Channel[];
      setChannels(list);
      if (!categoryError) {
        setCommunityChannelCategories((categoryData ?? []).map((category) => ({
          id: String(category.id),
          name: String(category.name),
          position: Number(category.position ?? 100),
        })));
      } else {
        const fallbackCategoryNames = Array.from(new Set(list.map((channel) => channel.category)));
        setCommunityChannelCategories(fallbackCategoryNames.map((name, index) => ({
          id: "channel-category:" + name,
          name,
          position: (index + 1) * 10,
        })));
      }

      // Restore local read markers immediately; remote unread counts hydrate after
      // the first useful community frame so a slow counter never blocks the chat.
      const readStorageKey = "peakscore:community:read:" + user.id + ":" + resolvedSpace.id;
      let seenAt: Record<string, string> = {};
      try {
        seenAt = JSON.parse(window.localStorage.getItem(readStorageKey) || "{}") as Record<string, string>;
      } catch {
        seenAt = {};
      }

      if (!alive) return;
      const requested = new URLSearchParams(window.location.search).get("channel");
      const selected = list.find((item) => item.slug === requested)
        ?? list.find((item) => item.slug === "general") ?? list[0];
      if (selected?.channel_type === "voice" || selected?.channel_type === "stage") {
        void loadCommunityMeetingRoom();
        prefetchMeetingJoinToken(selected.id);
      }
      if (selected) {
        shouldStickToBottomRef.current = true;
        markChannelRead(selected.id, user.id, resolvedSpace.id);
        stopCommunityTyping();
        activeChannelIdRef.current = selected.id;
        setActiveChannelId(selected.id);
      }
      setLoading(false);

      void (async () => {
        try {
          // Include a channel read performed after the initial local snapshot.
          try {
            const latestLocalMarkers = JSON.parse(window.localStorage.getItem(readStorageKey) || "{}") as Record<string, unknown>;
            for (const [channelId, timestamp] of Object.entries(latestLocalMarkers)) {
              if (typeof timestamp !== "string") continue;
              const previous = Date.parse(seenAt[channelId] ?? "");
              const latest = Date.parse(timestamp);
              if (Number.isFinite(latest) && (!Number.isFinite(previous) || latest > previous)) {
                seenAt[channelId] = timestamp;
              }
            }
          } catch {
            // The remote read projection remains the source of truth when storage is blocked.
          }

          const readClient = supabase as unknown as CommunityReadClient;
          const remoteReads = await readClient.from("community_channel_reads")
            .select("channel_id,last_read_at")
            .eq("user_id", user.id)
            .in("channel_id", list.map((channel) => channel.id));
          if (!alive) return;

          if (!remoteReads.error) {
            for (const marker of remoteReads.data ?? []) {
              const previous = Date.parse(seenAt[marker.channel_id] ?? "");
              const remote = Date.parse(marker.last_read_at);
              if (Number.isFinite(remote) && (!Number.isFinite(previous) || remote > previous)) {
                seenAt[marker.channel_id] = marker.last_read_at;
              }
            }
          }

          const trackedChannels = list.filter((channel) =>
            channel.id !== selected?.id && typeof seenAt[channel.id] === "string",
          );
          const unread: Record<string, number> = {};
          if (trackedChannels.length) {
            const remoteReadByChannel = new Map<string, number>((remoteReads.data ?? []).map((marker) => [
              marker.channel_id,
              Date.parse(marker.last_read_at),
            ] as const));
            const localMarkersAreSynced = !remoteReads.error && trackedChannels.every((channel) =>
              (remoteReadByChannel.get(channel.id) ?? Number.NEGATIVE_INFINITY) >= Date.parse(seenAt[channel.id]),
            );
            const unreadRpc = localMarkersAreSynced
              ? await supabase.rpc("get_community_unread_counts", {
                  p_channel_ids: trackedChannels.map((channel) => channel.id),
                })
              : { data: null, error: { code: "LOCAL_MARKER_NEWER" } };
            if (!alive) return;

            if (!unreadRpc.error) {
              for (const row of (unreadRpc.data ?? []) as Array<{ channel_id: string; unread_count: number | string }>) {
                unread[row.channel_id] = Math.min(99, Number(row.unread_count) || 0);
              }
            } else {
              // Compatibility path while the aggregated unread RPC has not been deployed.
              const oldestSeen = trackedChannels
                .map((channel) => Date.parse(seenAt[channel.id]))
                .filter(Number.isFinite)
                .reduce((oldest, value) => Math.min(oldest, value), Date.now());
              if (Number.isFinite(oldestSeen) && oldestSeen < Date.now()) {
                const unreadResult = await supabase.from("community_messages")
                  .select("channel_id,author_id,created_at")
                  .in("channel_id", trackedChannels.map((channel) => channel.id))
                  .gt("created_at", new Date(oldestSeen).toISOString())
                  .neq("author_id", user.id)
                  .order("created_at", { ascending: true })
                  .limit(1000);
                if (!alive) return;
                if (!unreadResult.error) {
                  for (const row of (unreadResult.data ?? []) as Array<{ channel_id: string; author_id: string; created_at: string }>) {
                    if (Date.parse(row.created_at) > Date.parse(seenAt[row.channel_id] ?? "")) {
                      unread[row.channel_id] = Math.min(99, (unread[row.channel_id] ?? 0) + 1);
                    }
                  }
                }
              }
            }
          }

          const initialNow = new Date().toISOString();
          for (const channel of list) {
            if (typeof seenAt[channel.id] !== "string") seenAt[channel.id] = initialNow;
          }
          // Merge again so a quick channel switch cannot be overwritten by this background refresh.
          try {
            const latestLocalMarkers = JSON.parse(window.localStorage.getItem(readStorageKey) || "{}") as Record<string, unknown>;
            for (const [channelId, timestamp] of Object.entries(latestLocalMarkers)) {
              if (typeof timestamp !== "string") continue;
              const previous = Date.parse(seenAt[channelId] ?? "");
              const latest = Date.parse(timestamp);
              if (Number.isFinite(latest) && (!Number.isFinite(previous) || latest > previous)) {
                seenAt[channelId] = timestamp;
              }
            }
            window.localStorage.setItem(readStorageKey, JSON.stringify(seenAt));
          } catch {
            // A blocked storage API disables cross-session unread restoration only.
          }

          if (!alive) return;
          setUnreadCounts((current) => {
            // Keep notifications received while this background snapshot was
            // loading; only seed channels that have not changed locally yet.
            const next = { ...current };
            for (const channel of list) {
              if (next[channel.id] === undefined) {
                next[channel.id] = unread[channel.id] ?? 0;
              }
            }
            const currentlyOpenChannelId = activeChannelIdRef.current;
            if (currentlyOpenChannelId) next[currentlyOpenChannelId] = 0;
            return next;
          });
        } catch (readMarkerError) {
          keepCommunityDiagnosticsPrivate("[PeakScore Community] Unread markers could not be restored.", readMarkerError);
        }
      })();
    }
    void initialize().catch(() => {
      if (!alive) return;
      // Network failures never expose the raw Supabase/Auth error to the UI.
      setLoading(false);
      setIsCommunityOnline(false);
    });
    return () => { alive = false; };
  }, [router, markChannelRead, stopCommunityTyping, isCommunityOnline]);



  // Keep the active chat snapshot warm while the member sheet is open.
  // This is a UI-only navigation change: returning to chat must reveal its
  // current timeline immediately instead of waiting for a second hydration.
  useEffect(() => {
    if (!activeChannelId) return;
    const currentTimeline = messages.filter((message) => message.channel_id === activeChannelId);
    if (currentTimeline.length) {
      messageHistoryCacheRef.current.set(activeChannelId, currentTimeline);
    }
  }, [messages, activeChannelId]);

  // If the member list is opened before the first chat hydration finishes,
  // finish warming the conversation underneath that sheet while the user
  // browses members. Do not duplicate an already-running history request.
  useEffect(() => {
    if (
      !isMobileCommunityViewport
      || !memberListOpen
      || !activeChannelId
      || !userId
      || !isCommunityOnline
      || messageHistoryLoading
      || hydratedMessageChannelRef.current === activeChannelId
    ) return;
    void loadMessages(activeChannelId);
  }, [
    isMobileCommunityViewport,
    memberListOpen,
    activeChannelId,
    userId,
    isCommunityOnline,
    messageHistoryLoading,
    loadMessages,
  ]);

  useEffect(() => {
    if (!activeChannelId || !userId || !isCommunityOnline) return;
    const channelId = activeChannelId;
    const channelTypingExpiryTimers = typingExpiryTimersRef.current;
    const pendingRealtimeMessageIds = pendingRealtimeMessageIdsRef.current;
    // Coalesce bursts of incoming messages: one history hydration per short
    // burst instead of a full profile/metrics/media refetch for every INSERT.
    void Promise.resolve().then(() => loadMessages(channelId));
    const messageSubscription = supabase.channel("community-messages-" + channelId, {
      config: { private: true },
    })
      .on("broadcast", { event: "typing" }, (message) => {
        const payload = message.payload as { user_id?: unknown; typing?: unknown };
        const senderId = payload?.user_id;
        if (
          typeof senderId !== "string"
          || !/^[0-9a-f-]{36}$/i.test(senderId)
          || senderId === userId
        ) return;
        const sender = communityMembersRef.current.find((member) => member.id === senderId);
        if (!sender) return;

        const existingTimeout = typingExpiryTimersRef.current.get(senderId);
        if (existingTimeout !== undefined) window.clearTimeout(existingTimeout);
        typingExpiryTimersRef.current.delete(senderId);

        if (payload.typing === true) {
          setCommunityTypingUsers((current) => {
            const existing = current.find((item) => item.userId === senderId && item.channelId === channelId);
            if (existing?.name === sender.full_name) return current;
            return [
              ...current.filter((item) => item.userId !== senderId),
              { userId: senderId, name: sender.full_name, channelId },
            ];
          });
          const expiryTimeout = window.setTimeout(() => {
            typingExpiryTimersRef.current.delete(senderId);
            setCommunityTypingUsers((current) => {
              const next = current.filter((item) => item.userId !== senderId || item.channelId !== channelId);
              return next.length === current.length ? current : next;
            });
          }, 12000);
          typingExpiryTimersRef.current.set(senderId, expiryTimeout);
        } else if (payload.typing === false) {
          const expiryTimeout = typingExpiryTimersRef.current.get(senderId);
          if (expiryTimeout !== undefined) window.clearTimeout(expiryTimeout);
          typingExpiryTimersRef.current.delete(senderId);
          setCommunityTypingUsers((current) => {
            const next = current.filter((item) => item.userId !== senderId || item.channelId !== channelId);
            return next.length === current.length ? current : next;
          });
        }
      })
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "community_messages",
        filter: "channel_id=eq." + channelId,
      }, (payload) => {
        // The current tab already reconciles its own optimistic send from the
        // INSERT response. Avoid re-downloading the whole timeline for it.
        if (payload.new && "author_id" in payload.new && payload.new.author_id === userId) return;
        const incomingId = payload.new && "id" in payload.new && typeof payload.new.id === "string"
          ? payload.new.id
          : null;
        pendingRealtimeMessageIds.add(incomingId ?? "*");
        if (realtimeRefreshTimeoutRef.current !== null) {
          window.clearTimeout(realtimeRefreshTimeoutRef.current);
        }
        realtimeRefreshTimeoutRef.current = window.setTimeout(() => {
          realtimeRefreshTimeoutRef.current = null;
          const requestedIds = [...pendingRealtimeMessageIds];
          pendingRealtimeMessageIds.clear();
          const targetedIds = requestedIds.length && !requestedIds.includes("*") ? requestedIds : undefined;
          void loadMessages(
            channelId,
            messageHydrationReadyChannelRef.current === channelId ? targetedIds : undefined,
          );
        }, 120);
      })
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "community_bot_messages",
        filter: "channel_id=eq." + channelId,
      }, (payload) => {
        const row = payload.new as unknown as {
          id?: string;
          channel_id?: string;
          bot_key?: string;
          command_key?: string | null;
          body?: string;
          created_at?: string;
          metadata?: unknown;
        };
        const canModerateBotSecurity = Boolean(profile?.roles?.some((role) =>
          role.role_key === "administrador" || role.role_key === "moderador",
        ));
        if (!canViewerReadCommunityBotMessage({
          bot_key: typeof row.bot_key === "string" ? row.bot_key : "",
          command_key: typeof row.command_key === "string" ? row.command_key : null,
          metadata: row.metadata,
        }, userId, isFounder, canModerateBotSecurity)) return;

        if (row.bot_key === "rafael" && row.command_key === "automatic_timeout"
          && row.metadata && typeof row.metadata === "object") {
          const metadata = row.metadata as Record<string, unknown>;
          if (metadata.target_user_id === userId && typeof metadata.expires_at === "string"
            && Date.parse(metadata.expires_at) > Date.now()) {
            setCommunityTimeoutRestriction({
              reason: typeof metadata.description === "string"
                ? metadata.description
                : "RAFAEL aplicó un silencio temporal por reincidencia.",
              issued_at: new Date().toISOString(),
              expires_at: metadata.expires_at,
            });
            setReplyingTo(null);
            setAttachmentFile(null);
            setComposerActionsOpen(false);
            setComposerEmojiOpen(false);
            setReactionPickerFor(null);
            setPollComposerOpen(false);
          }
        }
        const botId = row.id;
        const botChannelId = row.channel_id;
        const botKey = row.bot_key;
        const botBody = row.body;
        const botCreatedAt = row.created_at;
        if (
          typeof botId === "string"
          && typeof botChannelId === "string"
          && typeof botKey === "string"
          && typeof botBody === "string"
          && typeof botCreatedAt === "string"
        ) {
          const guardian = getCommunityGuardianByKey(botKey);
          const commandKey = typeof row.command_key === "string" ? row.command_key : null;
          const metadata = row.metadata && typeof row.metadata === "object"
            ? row.metadata as CommunityBotMetadata
            : null;
          const botMessage: Message = {
            id: botId,
            channel_id: botChannelId,
            author_id: guardian.id,
            body: botBody,
            created_at: botCreatedAt,
            edited_at: null,
            author: guardian.member,
            channel: channels.find((channel) => channel.id === botChannelId) ?? null,
            reply_to_message_id: null,
            attachment_path: null,
            attachment_alt: null,
            attachment_mime_type: null,
            attachment_url: null,
            reaction_count: 0,
            reaction_counts: {},
            viewer_reactions: [],
            reply_count: 0,
            isBotMessage: true,
            botKey,
            commandKey,
            botMetadata: communityBotMetadata(botKey, metadata, commandKey, botBody),
          };
          setMessages((current) => {
            const otherChannels = current.filter((item) => item.channel_id !== channelId);
            const channelMessages = current.filter((item) => item.channel_id === channelId && item.id !== botId);
            const nextChannel = [...channelMessages, botMessage].sort(
              (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
            );
            const pending = nextChannel.filter((item) => item.pending);
            const persisted = nextChannel.filter((item) => !item.pending).slice(-60);
            return [...otherChannels, ...persisted, ...pending]
              .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
          });
          const botMentionIds = extractCommunityMentionIds([botBody]);
          if (botMentionIds.length) {
            void (async () => {
              const { data: mentionProfiles, error: mentionError } = await supabase.rpc(
                "resolve_community_mention_members",
                { p_channel_id: channelId, p_user_ids: botMentionIds },
              );
              if (mentionError || activeChannelIdRef.current !== channelId) return;
              const resolvedNames = Object.fromEntries(
                ((mentionProfiles ?? []) as Array<{ user_id: string; full_name: string }>)
                  .map((mention) => [mention.user_id, mention.full_name]),
              ) as Record<string, string>;
              setMentionDisplayNames((current) => ({ ...current, ...resolvedNames }));
            })();
          }
        } else {
          void loadMessages(channelId);
        }
      })
      .on("postgres_changes", {
        event: "DELETE",
        schema: "public",
        table: "community_messages",
      }, (payload) => {
        const deletedId = payload.old && "id" in payload.old && typeof payload.old.id === "string"
          ? payload.old.id
          : null;
        if (!deletedId) {
          void loadMessages(channelId);
          return;
        }
        setMessages((current) => current.filter((item) => item.id !== deletedId));
        setCommunityPollsByMessageId((current) => {
          if (!(deletedId in current)) return current;
          const next = { ...current };
          delete next[deletedId];
          return next;
        });
      })
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "community_message_polls",
        filter: "channel_id=eq." + channelId,
      }, (payload) => {
        const updatedPoll = payload.new as {
          id?: unknown;
          vote_counts?: unknown;
          total_voters?: unknown;
        };
        if (typeof updatedPoll.id !== "string" || !Array.isArray(updatedPoll.vote_counts)) return;
        setCommunityPollsByMessageId((current) => {
          const match = Object.entries(current).find(([, poll]) => poll.id === updatedPoll.id);
          if (!match) return current;
          const [messageId, poll] = match;
          return {
            ...current,
            [messageId]: {
              ...poll,
              vote_counts: updatedPoll.vote_counts as Array<{ option_index: number; votes: number }>,
              total_voters: typeof updatedPoll.total_voters === "number" ? updatedPoll.total_voters : poll.total_voters,
            },
          };
        });
      });
    let isMessageSubscriptionActive = true;
    const startMessageSubscription = async () => {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (!isMessageSubscriptionActive) return;
      if (sessionError) throw sessionError;

      let activeSession = sessionData.session;
      const expiresSoon = Boolean(
        activeSession?.expires_at
        && activeSession.expires_at * 1000 <= Date.now() + 30000,
      );
      if (!activeSession?.access_token || expiresSoon) {
        const { data: refreshedData, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) throw refreshError;
        activeSession = refreshedData.session;
      }
      if (!isMessageSubscriptionActive || !activeSession?.access_token) return;

      // Private-channel RLS is evaluated when joining, so send a valid JWT first.
      supabase.realtime.setAuth(activeSession.access_token);
      if (!isMessageSubscriptionActive) return;
      messageSubscription.subscribe((status) => {
        if (!isMessageSubscriptionActive) return;
        if (status === "SUBSCRIBED") {
          communityTypingChannelRef.current = messageSubscription;
        } else if (communityTypingChannelRef.current === messageSubscription) {
          communityTypingChannelRef.current = null;
        }
      });
    };
    void startMessageSubscription().catch((subscriptionError: unknown) => {
      if (isMessageSubscriptionActive) {
        keepCommunityDiagnosticsPrivate("[PeakScore Community] Private chat subscription could not start.", subscriptionError);
      }
    });
    return () => {
      isMessageSubscriptionActive = false;
      if (realtimeRefreshTimeoutRef.current !== null) {
        window.clearTimeout(realtimeRefreshTimeoutRef.current);
        realtimeRefreshTimeoutRef.current = null;
      }
      pendingRealtimeMessageIds.clear();
      if (currentTypingChannelRef.current === channelId) {
        void messageSubscription.send({
          type: "broadcast",
          event: "typing",
          payload: { user_id: userId, typing: false },
        });
        currentTypingChannelRef.current = null;
        typingLastSentAtRef.current = 0;
        if (typingStopTimeoutRef.current !== null) {
          window.clearTimeout(typingStopTimeoutRef.current);
          typingStopTimeoutRef.current = null;
        }
      }
      if (communityTypingChannelRef.current === messageSubscription) {
        communityTypingChannelRef.current = null;
      }
      for (const [senderId, timeout] of channelTypingExpiryTimers) {
        window.clearTimeout(timeout);
        channelTypingExpiryTimers.delete(senderId);
      }
      setCommunityTypingUsers((current) => current.filter((item) => item.channelId !== channelId));
      void supabase.removeChannel(messageSubscription);
    };
  }, [activeChannelId, userId, loadMessages, channels, isFounder, profile, isCommunityOnline]);

  // Listen for inserts across the channels the member can currently see.
  // The local last-read timestamp is only advanced when a channel is opened.
  useEffect(() => {
    if (!userId || !activeSpaceId || channels.length === 0 || !isCommunityOnline) return;
    const allowedChannelIds = new Set(channels.map((channel) => channel.id));
    const notificationChannel = supabase.channel("community-unread-" + activeSpaceId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "community_messages",
      }, (payload) => {
        const row = payload.new as { channel_id?: string; author_id?: string };
        const channelId = row.channel_id;
        if (!channelId || !allowedChannelIds.has(channelId) || row.author_id === userId) return;
        playCommunityMessageNotification();
        if (activeChannelIdRef.current === channelId && document.visibilityState === "visible") {
          markChannelRead(channelId, userId, activeSpaceId);
          return;
        }
        setUnreadCounts((current) => ({
          ...current,
          [channelId]: Math.min(99, (current[channelId] ?? 0) + 1),
        }));
      })
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "community_bot_messages",
      }, (payload) => {
        const row = payload.new as {
          channel_id?: string;
          bot_key?: string;
          command_key?: string | null;
          metadata?: unknown;
        };
        const channelId = row.channel_id;
        if (!channelId || !allowedChannelIds.has(channelId)) return;
        const canModerateBotSecurity = Boolean(profile?.roles?.some((role) =>
          role.role_key === "administrador" || role.role_key === "moderador",
        ));
        if (!canViewerReadCommunityBotMessage({
          bot_key: typeof row.bot_key === "string" ? row.bot_key : "",
          command_key: typeof row.command_key === "string" ? row.command_key : null,
          metadata: row.metadata,
        }, userId, isFounder, canModerateBotSecurity)) return;
        playCommunityMessageNotification();
        if (activeChannelIdRef.current === channelId && document.visibilityState === "visible") {
          markChannelRead(channelId, userId, activeSpaceId);
          return;
        }
        setUnreadCounts((current) => ({
          ...current,
          [channelId]: Math.min(99, (current[channelId] ?? 0) + 1),
        }));
      })
      .subscribe();
    return () => { void supabase.removeChannel(notificationChannel); };
  }, [userId, activeSpaceId, channels, markChannelRead, isFounder, profile, playCommunityMessageNotification, isCommunityOnline]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && activeChannelIdRef.current) {
        markChannelRead(activeChannelIdRef.current, userId, activeSpaceId);
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [markChannelRead, userId, activeSpaceId]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED")
        && session?.access_token
      ) {
        const accessToken = session.access_token;
        // Leave the Auth callback before touching the Realtime client.
        window.setTimeout(() => supabase.realtime.setAuth(accessToken), 0);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Global presence carries online state and the member's current voice-channel session.
  // The same low-frequency Presence sync powers the compact Discord-style voice roster.
  useEffect(() => {
    if (!userId || !isCommunityOnline) return;
    let isPresenceEffectActive = true;
    const presence = supabase.channel("community-presence", {
      config: { presence: { key: userId } },
    });
    presence.on("presence", { event: "sync" }, () => {
      const state = presence.presenceState() as Record<string, Array<{
        voice_channel_id?: unknown;
        voice_space_id?: unknown;
        voice_joined_at?: unknown;
      }>>;
      const memberIds = new Set(Object.keys(state));
      if (ownPresenceTrackedRef.current === userId) memberIds.add(userId);
      const syncedMemberIds = Array.from(memberIds).sort();
      setOnlineMemberIds((current) => (
        current.length === syncedMemberIds.length
        && current.every((memberId, index) => memberId === syncedMemberIds[index])
          ? current
          : syncedMemberIds
      ));

      const nextVoiceParticipants: Record<string, CommunityVoiceParticipant[]> = {};
      for (const [memberId, sessions] of Object.entries(state)) {
        if (!Array.isArray(sessions)) continue;
        const voiceSessions = sessions.filter((session) => (
          session.voice_space_id === activeSpace?.id
          && typeof session.voice_channel_id === "string"
          && typeof session.voice_joined_at === "string"
          && Number.isFinite(Date.parse(session.voice_joined_at))
        ));
        for (const voiceSession of voiceSessions) {
          if (typeof voiceSession.voice_channel_id !== "string" || typeof voiceSession.voice_joined_at !== "string") continue;
          const channelParticipants = nextVoiceParticipants[voiceSession.voice_channel_id] ??= [];
          const existingParticipant = channelParticipants.find((participant) => participant.userId === memberId);
          if (!existingParticipant) {
            channelParticipants.push({ userId: memberId, joinedAt: voiceSession.voice_joined_at });
          } else if (Date.parse(voiceSession.voice_joined_at) < Date.parse(existingParticipant.joinedAt)) {
            existingParticipant.joinedAt = voiceSession.voice_joined_at;
          }
        }
      }
      const ownVoiceSession = currentVoicePresenceRef.current;
      if (
        userId
        && ownVoiceSession.channelId
        && ownVoiceSession.spaceId === activeSpace?.id
        && ownVoiceSession.joinedAt
      ) {
        const ownChannelParticipants = nextVoiceParticipants[ownVoiceSession.channelId] ??= [];
        if (!ownChannelParticipants.some((participant) => participant.userId === userId)) {
          ownChannelParticipants.push({ userId, joinedAt: ownVoiceSession.joinedAt });
        }
      }
      for (const participants of Object.values(nextVoiceParticipants)) {
        participants.sort((a, b) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt));
      }
      setVoiceParticipantsByChannel(nextVoiceParticipants);
    }).subscribe(async (status, subscribeError) => {
      // Supabase may finish a subscription callback after React has already
      // cleaned up this effect (route changes / Strict Mode / unmount).
      if (!isPresenceEffectActive) return;
      if (status === "SUBSCRIBED") {
        communityPresenceChannelRef.current = presence;
        try {
          const currentVoice = currentVoicePresenceRef.current;
          const trackStatus = await presence.track({
            online_at: presenceOnlineAtRef.current,
            voice_channel_id: currentVoice.channelId,
            voice_space_id: currentVoice.spaceId,
            voice_joined_at: currentVoice.joinedAt,
          });
          if (!isPresenceEffectActive) return;
          if (trackStatus === "ok") {
            ownPresenceTrackedRef.current = userId;
            const memberIds = new Set(Object.keys(presence.presenceState()));
            memberIds.add(userId);
            const syncedMemberIds = Array.from(memberIds);
            setOnlineMemberIds(syncedMemberIds);
          } else {
            ownPresenceTrackedRef.current = null;
            keepCommunityDiagnosticsPrivate("[PeakScore Community] Presence registration was not confirmed.", { status: trackStatus });
          }
        } catch (presenceError) {
          if (!isPresenceEffectActive) return;
          ownPresenceTrackedRef.current = null;
          keepCommunityDiagnosticsPrivate("[PeakScore Community] Presence registration failed.", presenceError);
        }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        // CLOSED is expected when this effect is cleaned up; it is not an app error.
        keepCommunityDiagnosticsPrivate("[PeakScore Community] Presence subscription interrupted.", {
          status,
          error: subscribeError,
        });
        if (ownPresenceTrackedRef.current === userId) ownPresenceTrackedRef.current = null;
        const state = presence.presenceState() as Record<string, unknown>;
        const memberIds = Object.keys(state);
        setOnlineMemberIds(memberIds);
        setVoiceParticipantsByChannel({});
      }
    });
    presence.on("system", {}, (payload: {
      extension?: string;
      status?: string;
      message?: string;
      channel?: string;
    }) => {
      if (isPresenceEffectActive && isCommunityOnline && navigator.onLine && payload.extension === "system" && payload.status === "error") {
        ownPresenceTrackedRef.current = null;
        const message = (payload.message ?? "").toLowerCase();
        if (message.includes("token has expired")) {
          if (presenceReconnectInFlightRef.current) return;
          presenceReconnectInFlightRef.current = true;
          void supabase.auth.refreshSession().then(({ data, error: refreshError }) => {
            if (!isPresenceEffectActive) return;
            if (refreshError || !data.session?.access_token) {
              presenceReconnectInFlightRef.current = false;
              keepCommunityDiagnosticsPrivate("[PeakScore Community] Realtime token refresh failed.", {
                message: refreshError?.message ?? "No refreshed access token was returned.",
              });
              return;
            }
            supabase.realtime.setAuth(data.session.access_token);
            presenceReconnectTimeoutRef.current = window.setTimeout(() => {
              presenceReconnectTimeoutRef.current = null;
              presenceReconnectInFlightRef.current = false;
              if (isPresenceEffectActive) setPresenceReconnectKey((current) => current + 1);
            }, 250);
          }).catch((refreshError: unknown) => {
            if (!isPresenceEffectActive) return;
            presenceReconnectInFlightRef.current = false;
            keepCommunityDiagnosticsPrivate("[PeakScore Community] Realtime token refresh failed.", refreshError);
          });
          return;
        }

        if (
          message.includes("client presence rate limit exceeded")
          || message.includes("clientpresenceratelimitreached")
          || message.includes("client_rate_limit_exceeded")
          || message.includes("too many presence messages per second")
        ) {
          if (presenceReconnectTimeoutRef.current === null) {
            presenceReconnectTimeoutRef.current = window.setTimeout(() => {
              presenceReconnectTimeoutRef.current = null;
              if (isPresenceEffectActive) setPresenceReconnectKey((current) => current + 1);
            }, 30000);
          }
          return;
        }

        keepCommunityDiagnosticsPrivate("[PeakScore Community] Realtime reported a presence-channel issue.", {
          message: payload.message,
          channel: payload.channel,
        });
      }
    });
    return () => {
      isPresenceEffectActive = false;
      if (typingStopTimeoutRef.current !== null) {
        window.clearTimeout(typingStopTimeoutRef.current);
        typingStopTimeoutRef.current = null;
      }
      if (presenceReconnectTimeoutRef.current !== null) {
        window.clearTimeout(presenceReconnectTimeoutRef.current);
        presenceReconnectTimeoutRef.current = null;
      }
      presenceReconnectInFlightRef.current = false;
      currentTypingChannelRef.current = null;
      if (ownPresenceTrackedRef.current === userId) ownPresenceTrackedRef.current = null;
      setCommunityTypingUsers([]);
      if (communityPresenceChannelRef.current === presence) {
        communityPresenceChannelRef.current = null;
      }
      void supabase.removeChannel(presence);
    };
  }, [userId, presenceReconnectKey, activeSpace?.id, isCommunityOnline]);

  const visibleMessages = useMemo(() => {
    const channelMessages = messages.filter((message) => message.channel_id === activeChannelId);
    const term = search.trim().toLowerCase();
    if (!term) return channelMessages;
    return channelMessages.filter((message) =>
      message.body.toLowerCase().includes(term)
      || (message.author?.full_name ?? "").toLowerCase().includes(term));
  }, [messages, activeChannelId, search]);
  const activeChannelTypingUsers = useMemo(
    () => communityTypingUsers.filter((typingUser) => typingUser.channelId === activeChannelId),
    [communityTypingUsers, activeChannelId],
  );
  const handleFeedScroll = useCallback(() => {
    const element = feedScrollRef.current;
    if (!element) return;
    shouldStickToBottomRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < 120;
  }, []);

  useEffect(() => {
    const element = feedScrollRef.current;
    if (!element || !shouldStickToBottomRef.current) return;
    element.scrollTop = element.scrollHeight;
  }, [messages, activeChannel?.slug]);

  // The composer is a fixed sibling of the scrollable feed. When its height
  // changes (multiline draft, reply preview, attachment preview, or typing
  // indicator), preserve the bottom edge only if the member was already there.
  // Reading older messages must never be interrupted by automatic scrolling.
  useEffect(() => {
    const feed = feedScrollRef.current;
    const column = feed?.parentElement;
    const composer = column?.querySelector<HTMLElement>(".community-chat-composer-wrap");
    const typingIndicator = column?.querySelector<HTMLElement>(".community-chat-typing-indicator");
    if (!feed || typeof ResizeObserver === "undefined") return;

    const preserveLatestMessage = () => {
      if (!shouldStickToBottomRef.current) return;
      feed.scrollTop = feed.scrollHeight;
    };
    const observer = new ResizeObserver(preserveLatestMessage);
    observer.observe(feed);
    if (composer) observer.observe(composer);
    if (typingIndicator) observer.observe(typingIndicator);

    return () => observer.disconnect();
  }, [activeChannel?.slug]);

  async function selectChannel(channel: Channel) {
    setComposerEmojiOpen(false);
    const isCurrentChannel = channel.id === activeChannelIdRef.current || channel.id === activeChannelId;
    const isVoiceChannel = channel.channel_type === "voice" || channel.channel_type === "stage";
    const isJoinedVoiceChannel = channel.id === joinedMeetingChannel?.id;
    const keepMeetingOnDesktop = !isMobileMeetingViewport
      && meetingJoinRequested
      && meetingJoinCompleted
      && (!isVoiceChannel || isJoinedVoiceChannel);

    // Desktop keeps the active LiveKit room alive while browsing text channels.
    // Mobile intentionally leaves the room when the user navigates away.
    // Choosing a different voice channel leaves the previous room first.
    if (meetingJoinRequested && !keepMeetingOnDesktop) {
      meetingMobilePanelActionsRef.current?.leave();
      updateCommunityVoicePresence(null);
      setMeetingJoinRequested(false);
      setMeetingJoinCompleted(false);
      setMeetingJoinError("");
      setJoinedMeetingChannel(null);
      handleMeetingMobilePanelActionsChange(null);
    } else if (!isVoiceChannel && !keepMeetingOnDesktop) {
      updateCommunityVoicePresence(null);
    }

    if (isVoiceChannel) {
      setMeetingJoinError("");
      // Warm the code and token for a new room only. Returning to the same
      // joined room reuses its existing LiveKit connection and session.
      void loadCommunityMeetingRoom();
      if (!isJoinedVoiceChannel || !meetingJoinRequested) {
        prefetchMeetingJoinToken(channel.id);
      }
    }
    markChannelRead(channel.id, userId, activeSpaceId);
    shouldStickToBottomRef.current = true;

    // Re-selecting the current channel is only a navigation action. Keeping
    // the loaded messages avoids blanking a chat whose channel ID never changed.
    if (!isCurrentChannel) {
      if (!keepMeetingOnDesktop && !meetingJoinRequested) updateCommunityVoicePresence(null);
      stopCommunityTyping();
      const previousChannelId = activeChannelIdRef.current;
      if (previousChannelId) {
        const currentTimeline = messages.filter((message) => message.channel_id === previousChannelId);
        if (currentTimeline.length) messageHistoryCacheRef.current.set(previousChannelId, currentTimeline);
      }
      const cachedTimeline = messageHistoryCacheRef.current.get(channel.id) ?? [];
      activeChannelIdRef.current = channel.id;
      messageLoadRequestRef.current += 1;
      hydratedMessageChannelRef.current = null;
      messageHydrationReadyChannelRef.current = null;
      setMessages(cachedTimeline);
      setMessageHistoryLoading(cachedTimeline.length === 0);
      setActiveChannelId(channel.id);
    }

    setMobileChannelsOpen(false);
    setMemberListOpen(false);
    setSearch("");
    setAttachmentFile(null);
    setComposerActionsOpen(false);
    setReplyingTo(null);
    setReactionPickerFor(null);
    setEditingMessageId(null);
    setMentionSearchQuery(null);
    setMentionSuggestions([]);
    setMentionDisplayNames({});
    const spaceParam = activeSpace && activeSpace.space_type === "preicfes"
      ? "&space=" + encodeURIComponent(activeSpace.slug)
      : "";
    window.history.replaceState(null, "", "/comunidad?channel=" + encodeURIComponent(channel.slug) + spaceParam);
  }
  function updateCommunityTyping(value: string) {
    const channelId = activeChannelIdRef.current;
    const typingChannel = communityTypingChannelRef.current;
    if (!value.trim() || !channelId || !typingChannel || !userId) {
      if (!value.trim()) stopCommunityTyping();
      return;
    }

    // Broadcast is scoped to the active channel. Presence is reserved for the
    // slow-changing online state; one announcement is sent at most every 8 seconds.
    currentTypingUserIdRef.current = userId;
    if (currentTypingChannelRef.current !== channelId) {
      currentTypingChannelRef.current = channelId;
      typingLastSentAtRef.current = 0;
      if (typingCooldownTimeoutRef.current !== null) {
        window.clearTimeout(typingCooldownTimeoutRef.current);
        typingCooldownTimeoutRef.current = null;
      }
    }
    if (typingLastSentAtRef.current === 0) {
      typingLastSentAtRef.current = 1;
      typingCooldownTimeoutRef.current = window.setTimeout(() => {
        typingLastSentAtRef.current = 0;
        typingCooldownTimeoutRef.current = null;
      }, 8000);
      void typingChannel.send({
        type: "broadcast",
        event: "typing",
        payload: { user_id: userId, typing: true },
      }).catch(() => {
        // Do not block keystrokes or turn transient socket failures into UI work.
      });
    }

    if (typingStopTimeoutRef.current !== null) {
      window.clearTimeout(typingStopTimeoutRef.current);
    }
    typingStopTimeoutRef.current = window.setTimeout(() => {
      stopCommunityTyping();
    }, 2400);
  }

  function updateComposerMentionSearch(visibleValue: string, visibleCursor: number) {
    const prefix = visibleValue.slice(0, visibleCursor);
    const atIndex = prefix.lastIndexOf("@");
    if (atIndex >= 0 && (atIndex === 0 || /\s/.test(prefix[atIndex - 1]))) {
      const query = prefix.slice(atIndex + 1);
      if (query.length <= 32 && !/[\s@{}|]/.test(query)) {
        if (mentionAnchorIndex !== atIndex) setMentionAnchorIndex(atIndex);
        if (mentionSearchQuery !== query) {
          setMentionSearchQuery(query);
          if (mentionSuggestions.length) setMentionSuggestions([]);
          if (mentionActiveIndex !== 0) setMentionActiveIndex(0);
        }
        return;
      }
    }
    if (mentionSearchQuery !== null) setMentionSearchQuery(null);
    if (mentionAnchorIndex !== null) setMentionAnchorIndex(null);
    if (mentionSuggestions.length) setMentionSuggestions([]);
    if (mentionActiveIndex !== 0) setMentionActiveIndex(0);
  }

  const syncComposerPreview = useCallback((rawValue: string, names = mentionDisplayNames) => {
    // Normal typing stays on the browser's native textarea paint path. The
    // mirrored rich-text layer is enabled only while a real mention token exists.
    const hasRichMentions = hasCommunityComposerRichMention(rawValue);
    const visible = hasRichMentions ? communityComposerVisibleText(rawValue, names) : rawValue;
    const textarea = composerRef.current;
    const layer = textarea?.parentElement;
    const mirror = composerMirrorRef.current;

    if (layer?.classList.contains("has-rich-mentions") !== hasRichMentions) {
      layer?.classList.toggle("has-rich-mentions", hasRichMentions);
    }

    if (mirror && hasRichMentions) {
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const match of rawValue.matchAll(COMMUNITY_COMPOSER_RICH_MENTION_PATTERN)) {
        const index = match.index ?? 0;
        if (index > cursor) {
          fragment.append(document.createTextNode(sanitizeBrokenCommunityMentionTokens(rawValue.slice(cursor, index))));
        }

        const mention = document.createElement("span");
        if (match[0].toLocaleLowerCase("en") === "@everyone") {
          mention.className = "community-chat-mention community-chat-mention-everyone";
          mention.textContent = "@everyone";
        } else {
          const userId = match[1];
          const displayName = names[userId] || match[2] || "usuario";
          mention.className = "community-chat-mention community-chat-mention-token";
          mention.textContent = "@" + displayName;
        }
        fragment.append(mention);
        cursor = index + match[0].length;
      }

      if (cursor < rawValue.length) {
        fragment.append(document.createTextNode(sanitizeBrokenCommunityMentionTokens(rawValue.slice(cursor))));
      }
      mirror.replaceChildren(fragment);
      if (textarea) {
        mirror.scrollTop = textarea.scrollTop;
        mirror.scrollLeft = textarea.scrollLeft;
      }
    } else if (mirror?.childNodes.length) {
      // Clear once when the last mention disappears; do not rewrite a hidden
      // mirror for every ordinary character.
      mirror.replaceChildren();
    }

    if (composerCharCountRef.current) {
      const nextCount = visible.length ? visible.length + "/2000" : "";
      if (composerCharCountRef.current.textContent !== nextCount) {
        composerCharCountRef.current.textContent = nextCount;
      }
    }
    if (composerSendButtonRef.current) {
      const disabled = (
        !rawValue.trim() && !attachmentFile
      ) || sending || uploadingAttachment || !canWriteActiveChannel || isCommunityInteractionBlocked;
      if (composerSendButtonRef.current.disabled !== disabled) {
        composerSendButtonRef.current.disabled = disabled;
      }
    }
  }, [mentionDisplayNames, attachmentFile, sending, uploadingAttachment, canWriteActiveChannel, isCommunityInteractionBlocked]);

  useEffect(() => {
    const currentDraft = draftRef.current;
    const visibleDraft = communityComposerVisibleText(currentDraft, mentionDisplayNames);
    const textarea = composerRef.current;
    if (textarea && textarea.value !== visibleDraft) textarea.value = visibleDraft;
    syncComposerPreview(currentDraft, mentionDisplayNames);
  }, [mentionDisplayNames, syncComposerPreview]);

  function setComposerDraftNow(value: string, names = mentionDisplayNames) {
    const nextValue = value.slice(0, 2000);
    draftRef.current = nextValue;
    if (draftRenderTimeoutRef.current !== null) {
      window.clearTimeout(draftRenderTimeoutRef.current);
      draftRenderTimeoutRef.current = null;
    }
    const visible = hasCommunityComposerRichMention(nextValue)
      ? communityComposerVisibleText(nextValue, names)
      : nextValue;
    const textarea = composerRef.current;
    if (textarea && textarea.value !== visible) textarea.value = visible;
    syncComposerPreview(nextValue, names);
  }

  function queueComposerDraftRender() {
    if (draftRenderTimeoutRef.current !== null) return;
    draftRenderTimeoutRef.current = window.setTimeout(() => {
      draftRenderTimeoutRef.current = null;
      const currentDraft = draftRef.current;
      const visible = hasCommunityComposerRichMention(currentDraft)
        ? communityComposerVisibleText(currentDraft, mentionDisplayNames)
        : currentDraft;
      updateComposerMentionSearch(visible, composerCursorRef.current);
    }, 96);
  }

  function updateComposerDraft(value: string, rawCursor: number) {
    const nextValue = value.slice(0, 2000);
    draftRef.current = nextValue;
    const hasRichMentions = hasCommunityComposerRichMention(nextValue);
    const visible = hasRichMentions
      ? communityComposerVisibleText(nextValue, mentionDisplayNames)
      : nextValue;
    const visibleCursor = hasRichMentions
      ? Math.max(0, Math.min(
          visible.length,
          communityRawIndexToVisible(nextValue, mentionDisplayNames, rawCursor),
        ))
      : Math.max(0, Math.min(visible.length, rawCursor));
    composerCursorRef.current = visibleCursor;
    const textarea = composerRef.current;
    if (textarea && textarea.value !== visible) {
      textarea.value = visible;
      textarea.setSelectionRange(visibleCursor, visibleCursor);
    }
    // Plain text updates only refs and a few local DOM properties. No token
    // reconciliation, mirror rebuild or React state update runs per key.
    syncComposerPreview(nextValue);
    updateCommunityTyping(visible);
    queueComposerDraftRender();
  }

  function updateComposerFromVisible(visibleValue: string, visibleCursor: number) {
    const nextVisible = visibleValue.slice(0, 2000);
    const previousDraft = draftRef.current;
    if (
      !hasCommunityComposerRichMention(previousDraft)
      && !hasCommunityComposerRichMention(nextVisible)
    ) {
      // No mention token means the native textarea value is already the exact
      // persisted draft. Skip diffing, token reconciliation and index mapping.
      updateComposerDraft(nextVisible, visibleCursor);
      return;
    }

    const reconciled = reconcileVisibleComposerEdit(previousDraft, nextVisible, mentionDisplayNames);
    const rawCursor = communityVisibleIndexToRaw(reconciled.raw, mentionDisplayNames, visibleCursor);
    updateComposerDraft(reconciled.raw, rawCursor);
  }

  function insertComposerEmoji(emoji: string) {
    const textarea = composerRef.current;
    const visible = communityComposerVisibleText(draftRef.current, mentionDisplayNames);
    const visibleStart = textarea?.selectionStart ?? visible.length;
    const visibleEnd = textarea?.selectionEnd ?? visibleStart;
    const start = communityVisibleIndexToRaw(draftRef.current, mentionDisplayNames, visibleStart);
    const end = communityVisibleIndexToRaw(draftRef.current, mentionDisplayNames, visibleEnd);
    const nextDraft = (draftRef.current.slice(0, start) + emoji + draftRef.current.slice(end)).slice(0, 2000);
    const nextVisibleCursor = Math.min(communityComposerVisibleText(nextDraft, mentionDisplayNames).length, visibleStart + emoji.length);
    updateComposerDraft(nextDraft, communityVisibleIndexToRaw(nextDraft, mentionDisplayNames, nextVisibleCursor));
    setComposerEmojiOpen(false);
    window.setTimeout(() => {
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(nextVisibleCursor, nextVisibleCursor);
    }, 0);
  }

  function insertMention(member: MentionMember) {
    const textarea = composerRef.current;
    const visible = communityComposerVisibleText(draftRef.current, mentionDisplayNames);
    const visibleCursor = textarea?.selectionStart ?? visible.length;
    const visibleEnd = textarea?.selectionEnd ?? visibleCursor;
    const visibleStart = mentionAnchorIndex ?? Math.max(0, visibleCursor - (mentionSearchQuery?.length ?? 0) - 1);
    const start = communityVisibleIndexToRaw(draftRef.current, mentionDisplayNames, visibleStart);
    const end = communityVisibleIndexToRaw(draftRef.current, mentionDisplayNames, visibleEnd);
    if (member.mention_kind === "everyone" && !canMentionEveryone) return;
    const safeName = member.full_name.replace(/[{}|<>\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    const token = member.mention_kind === "everyone"
      ? "@everyone"
      : "@{" + member.user_id + "|" + safeName + "}";
    const nextDraft = (draftRef.current.slice(0, start) + token + " " + draftRef.current.slice(end)).slice(0, 2000);
    const namesAfterInsert = member.mention_kind === "everyone"
      ? mentionDisplayNames
      : { ...mentionDisplayNames, [member.user_id]: safeName };
    const visibleMentionLabel = member.mention_kind === "everyone" ? "@everyone" : "@" + safeName;
    // Place the caret immediately after the final visible character (e.g. after the "o" in @camilo),
    // before the separator space appended to the draft.
    const nextVisibleCursor = Math.min(
      communityComposerVisibleText(nextDraft, namesAfterInsert).length,
      visibleStart + visibleMentionLabel.length,
    );

    setComposerDraftNow(nextDraft, namesAfterInsert);
    if (member.mention_kind !== "everyone") {
      setMentionDisplayNames((current) => ({ ...current, [member.user_id]: safeName }));
    }
    setMentionSearchQuery(null);
    setMentionAnchorIndex(null);
    setMentionSuggestions([]);
    setMentionActiveIndex(0);
    window.setTimeout(() => {
      composerRef.current?.focus();
      composerRef.current?.setSelectionRange(nextVisibleCursor, nextVisibleCursor);
    }, 0);
  }

  function beginEdit(message: Message) {
    if (message.author_id !== userId) return;
    setReplyingTo(null);
    setMessageMenuFor(null);
    setEditingMessageId(message.id);
    const visibleBody = communityComposerVisibleText(message.body, mentionDisplayNames);
    setEditingDraft(visibleBody);
    setReactionPickerFor(null);
    window.setTimeout(() => {
      document.getElementById("post-" + message.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
      const editor = document.getElementById("community-message-edit-" + message.id);
      if (editor instanceof HTMLTextAreaElement) {
        editor.focus();
        editor.setSelectionRange(visibleBody.length, visibleBody.length);
      }
    }, 40);
  }

  function cancelEdit() {
    setEditingMessageId(null);
    setEditingDraft("");
    setSavingEdit(false);
  }

  async function saveMessageEdit(message: Message) {
    const reconciledEdit = reconcileVisibleComposerEdit(message.body, editingDraft, mentionDisplayNames);
    const body = sanitizeBrokenCommunityMentionTokens(reconciledEdit.raw).trim();
    if (isCommunityInteractionBlocked || message.author_id !== userId || !body || body.length > 2000 || savingEdit) return;
    if (body === message.body) {
      cancelEdit();
      return;
    }

    setSavingEdit(true);
    setError("");
    const { data: editResult, error: editError } = await supabase.rpc("edit_community_message", {
      p_message_id: message.id,
      p_body: body,
    });
    if (editError) {
      if (editError.message.includes("MIGUEL_URGENT_GLOBAL_HOLD")) {
        await refreshMiguelUrgentHold();
        setError("MIGUEL pausó temporalmente las acciones en PeakScore Community por una señal grave de seguridad.");
      } else {
        setError(["42883", "PGRST202", "PGRST204"].includes(editError.code ?? "")
          ? "La edición estará disponible cuando se aplique la migración de chat."
          : editError.code === "42501"
            ? "No tienes permiso para editar este mensaje."
            : "No se pudo guardar la edición. Inténtalo de nuevo.");
      }
      setSavingEdit(false);
      return;
    }

    const editResultTimestamp = typeof editResult === "string" ? Date.parse(editResult) : Number.NaN;
    if (editResultTimestamp === 86_400_000) {
      await refreshMiguelUrgentHold();
      cancelEdit();
      setError("RAFAEL detectó una amenaza grave en la edición y bloqueó su publicación. MIGUEL ya puede aplicar la contención urgente correspondiente.");
      setSavingEdit(false);
      return;
    }
    if (editResultTimestamp === 0) {
      await refreshMiguelUrgentHold();
      cancelEdit();
      setError("KÉRUV bloqueó la edición porque contiene un número de teléfono o dato de contacto privado. El contenido no se guardó.");
      setSavingEdit(false);
      return;
    }

    cancelEdit();
    setMessages((current) => current.map((item) => item.id === message.id
      ? { ...item, body, edited_at: new Date().toISOString() }
      : item));
  }

  function appendPrivateGuardianNotice(
    channel: Channel | null,
    botKey: "rafael" | "keruv" | "miguel",
    body: string,
    commandKey: string,
    metadata?: CommunityBotMetadata | null,
  ) {
    if (!channel || !userId) return;
    const guardian = getCommunityGuardianByKey(botKey);
    const noticeId = "private-guardian-" + crypto.randomUUID();
    const notice: Message = {
      id: noticeId,
      channel_id: channel.id,
      author_id: guardian.id,
      body,
      created_at: new Date().toISOString(),
      edited_at: null,
      author: guardian.member,
      channel,
      reply_to_message_id: null,
      attachment_path: null,
      attachment_alt: null,
      attachment_mime_type: null,
      attachment_url: null,
      reaction_count: 0,
      reaction_counts: {},
      viewer_reactions: [],
      reply_count: 0,
      isBotMessage: true,
      isLocalOnlyNotice: true,
      botKey,
      commandKey,
      botMetadata: communityBotMetadata(botKey, metadata, commandKey, body),
    };
    shouldStickToBottomRef.current = true;
    setMessages((current) => [...current.filter((item) => item.id !== noticeId), notice]);
  }

  async function sendMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!isCommunityOnline || !navigator.onLine) {
      setError(COMMUNITY_OFFLINE_MESSAGE);
      return false;
    }
    if (isCommunityMiguelUrgentHeld) {
      appendPrivateGuardianNotice(
        activeChannel,
        "miguel",
        "MIGUEL mantiene una contención urgente por una señal grave de seguridad. Podrás volver a participar en PeakScore Community cuando termine el temporizador.",
        "urgent_global_hold",
        { tone: "security", title: "Contención temporal de MIGUEL", description: "La participación está pausada mientras se revisa una señal grave de seguridad.", fields: [], footer: "MIGUEL · Protección de seguridad" },
      );
      setError("");
      return false;
    }
    if (isCommunityRaidHeld) {
      appendPrivateGuardianNotice(
        activeChannel,
        "miguel",
        "MIGUEL activó una protección temporal para cuentas recién creadas. Podrás participar cuando termine la contención.",
        "new_member_hold",
        { tone: "warning", title: "Protección temporal de MIGUEL", description: "La cuenta está en una pausa preventiva por actividad inusual de incorporación.", fields: [], footer: "MIGUEL · Protección contra actividad automatizada" },
      );
      setError("");
      return false;
    }
    if (isCommunityTimedOut) {
      appendPrivateGuardianNotice(
        activeChannel,
        "rafael",
        "RAFAEL mantiene activo tu silencio temporal. Motivo: " + (communityTimeoutRestriction?.reason ?? "reincidencia en infracciones moderadas") + ". Espera a que termine la cuenta regresiva para volver a escribir.",
        "automatic_timeout",
        { tone: "warning", title: "Silencio temporal aplicado por RAFAEL", description: "El chat volverá a habilitarse automáticamente cuando venza la medida.", fields: [{ label: "Motivo", value: (communityTimeoutRestriction?.reason ?? "Reincidencia en infracciones moderadas").slice(0, 160) }, ...(communityTimeoutRestriction?.expires_at ? [{ label: "Vence", value: communityTimeoutRestriction.expires_at }] : [])], footer: "RAFAEL · Medida temporal; no es un baneo" },
      );
      setError("");
      return false;
    }
    const body = sanitizeBrokenCommunityMentionTokens(draftRef.current).trim();
    const submittedFile = attachmentFile;
    const submittedReply = replyingTo;
    const channel = activeChannel;
    if (submittedFile && !canAttachCommunityImages) {
      setAttachmentFile(null);
      setError("Solo Founder, Admin, Moderadores y Profesores pueden enviar imágenes.");
      return false;
    }
    if ((!body && !submittedFile) || !channel || !userId || sending || uploadingAttachment) return;
    if (!canWriteActiveChannel) {
      setError(isStaffOnlyWriteChannel
        ? "No tienes permiso para enviar mensajes en este canal."
        : "Este canal es de solo lectura.");
      return;
    }
    if (body.length > 2000) {
      setError("El mensaje no puede superar los 2.000 caracteres.");
      return;
    }
    if (/@everyone\b/i.test(body) && !canMentionEveryone) {
      setError("Solo Founder y Admin pueden mencionar a todos los integrantes.");
      return;
    }

    const botCommand = body.match(/^\/(keruv|miguel)(?:\s|$)/i);
    if (botCommand) {
      if (!isFounder) {
        setError("Los comandos de bots están reservados exclusivamente al Founder.");
        return;
      }
      if (submittedFile || submittedReply) {
        setError("Los comandos de bots no admiten imágenes ni respuestas citadas.");
        return;
      }

      const cleanChatCommand = /^\/keruv\s+clean\s+chat\s*$/i.test(body);
      if (cleanChatCommand && !window.confirm(
        "KÉRUV eliminará permanentemente todos los mensajes de este chat, incluidos los avisos anteriores del bot. El canal y sus integrantes no se eliminarán. ¿Deseas continuar?"
      )) {
        return;
      }

      const botKey = botCommand[1].toLocaleLowerCase("en");
      const commandEndpoint = botKey === "miguel"
        ? "/api/community/miguel/commands"
        : "/api/community/keruv/commands";
      setSending(true);
      setError("");
      stopCommunityTyping();
      try {
        const response = await fetch(commandEndpoint, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel_id: channel.id, command: body, confirm_clean_chat: cleanChatCommand }),
        });
        const payload = await response.json().catch(() => null) as {
          error?: string;
          message?: { id: string; channel_id: string; bot_key: string; command_key: string | null; body: string; created_at: string; metadata: CommunityBotMetadata | null };
        } | null;
        if (!response.ok || !payload?.message) {
          throw new Error(payload?.error ?? `No se pudo ejecutar el comando de ${botKey.toUpperCase()}.`);
        }
        const guardian = getCommunityGuardianByKey(payload.message.bot_key);
        const botMessage: Message = {
          id: payload.message.id,
          channel_id: payload.message.channel_id,
          author_id: guardian.id,
          body: payload.message.body,
          created_at: payload.message.created_at,
          edited_at: null,
          author: guardian.member,
          channel,
          reply_to_message_id: null,
          attachment_path: null,
          attachment_alt: null,
          attachment_mime_type: null,
          attachment_url: null,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
          isBotMessage: true,
          botKey: payload.message.bot_key,
          commandKey: payload.message.command_key,
          botMetadata: payload.message.metadata,
        };
        if (payload.message.command_key === "founder_clean_chat") {
          setMessages((current) => current.filter((item) => item.channel_id !== channel.id));
        }
        shouldStickToBottomRef.current = true;
        setMessages((current) => [...current.filter((item) => item.id !== botMessage.id), botMessage]
          .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)));
        setComposerDraftNow("");
        setReplyingTo(null);
        setReactionPickerFor(null);
        return true;
      } catch {
        setError(!isCommunityOnline || !navigator.onLine ? COMMUNITY_OFFLINE_MESSAGE : "No se pudo ejecutar el comando. Inténtalo de nuevo.");
        return false;
      } finally {
        setSending(false);
      }
    }

    const pendingId = "pending-" + crypto.randomUUID();
    const pendingMessage: Message = {
      id: pendingId,
      channel_id: channel.id,
      author_id: userId,
      body,
      created_at: new Date().toISOString(),
      edited_at: null,
      author: profile,
      channel,
      reply_to_message_id: submittedReply?.id ?? null,
      attachment_path: null,
      attachment_alt: submittedFile ? "Imagen adjunta" : null,
      attachment_mime_type: submittedFile?.type ?? null,
      attachment_url: null,
      reaction_count: 0,
      reaction_counts: {},
      viewer_reactions: [],
      reply_count: 0,
      pending: true,
    };

    shouldStickToBottomRef.current = true;
    setMessages((current) => [...current.filter((item) => item.id !== pendingId), pendingMessage]);
    setComposerDraftNow("");
    setMentionSearchQuery(null);
    setMentionAnchorIndex(null);
    setMentionSuggestions([]);
    setMentionActiveIndex(0);
    stopCommunityTyping();
    setReplyingTo(null);
    setReactionPickerFor(null);
    setSending(true);
    setUploadingAttachment(Boolean(submittedFile));
    setError("");

    let timeoutActivatedDuringSend = false;
    let raidHoldActivatedDuringSend = false;
    const activateTimeoutFromResponse = (timeout: { expires_at?: string | null; reason?: string } | undefined) => {
      if (!timeout?.expires_at || Date.parse(timeout.expires_at) <= Date.now()) return false;
      timeoutActivatedDuringSend = true;
      setCommunityTimeoutRestriction({
        reason: timeout.reason ?? "Silencio temporal aplicado por RAFAEL.",
        issued_at: new Date().toISOString(),
        expires_at: timeout.expires_at,
      });
      setReplyingTo(null);
      setAttachmentFile(null);
      setComposerActionsOpen(false);
      setComposerEmojiOpen(false);
      setReactionPickerFor(null);
      setPollComposerOpen(false);
      return true;
    };

    let privateKeruvReason: string | null = null;
    let privateModerationFeedback: PrivateModerationFeedback | null = null;
    let privateBlockingNotice: PrivateModerationFeedback | null = null;
    let attachmentAcceptedByServer = false;
    try {
      let savedMessage: Message;
      if (submittedFile) {
        const imageMimeTypes = ["image/png", "image/jpeg", "image/webp"];
        if (!imageMimeTypes.includes(submittedFile.type)) {
          throw new Error("Ese formato no se puede enviar aquí. Elige una imagen PNG, JPG o WebP.");
        }
        if (submittedFile.size > 5 * 1024 * 1024) {
          throw new Error("Esta imagen pesa demasiado para el chat. Prueba con una versión más ligera.");
        }

        const form = new FormData();
        form.set("channel_id", channel.id);
        form.set("body", body);
        form.set("file", submittedFile);
        form.set("attachment_alt", "Imagen adjunta");
        if (submittedReply) form.set("reply_to_message_id", submittedReply.id);

        const response = await fetch("/api/community/attachments", {
          method: "POST",
          body: form,
          credentials: "same-origin",
        });
        const payload = await response.json().catch(() => null) as {
          error?: string;
          code?: string;
          keruv?: { category?: string; reason?: string };
          timeout?: { expires_at?: string | null; reason?: string };
          raid_hold?: { expires_at?: string | null };
          urgent_hold?: { expires_at?: string | null; reason?: string | null };
          moderation_feedback?: PrivateModerationFeedback;
          blocking_notice?: PrivateModerationFeedback;
          message?: {
            id: string; channel_id: string; author_id: string; body: string;
            created_at: string; edited_at: string | null;
            reply_to_message_id: string | null; attachment_path: string | null;
            attachment_alt: string | null; attachment_mime_type?: string | null;
          };
        } | null;
        if (payload?.code === "COMMUNITY_TIMEOUT_ACTIVE") {
          activateTimeoutFromResponse(payload.timeout);
        }
        if (payload?.code === "COMMUNITY_RAID_NEW_MEMBER_HOLD") {
          raidHoldActivatedDuringSend = activateMiguelHoldFromResponse(payload.raid_hold);
        }
        if (payload?.code === "MIGUEL_URGENT_GLOBAL_HOLD") {
          activateMiguelUrgentHoldFromResponse(payload.urgent_hold);
        }
        if (!response.ok || !payload?.message) {
          privateModerationFeedback = payload?.moderation_feedback ?? null;
          privateBlockingNotice = payload?.blocking_notice ?? null;
          if (payload?.code === "KERUV_ATTACHMENT_BLOCKED") {
            privateKeruvReason = payload.keruv?.reason?.trim()
              || payload.error
              || "La imagen no cumple las normas de seguridad de la comunidad.";
          }
          throw new Error(payload?.error ?? "No se pudo enviar la imagen.");
        }

        const row = payload.message;
        // The upload is now durable. Remove the composer preview immediately,
        // even if signing its display URL takes longer or fails afterward.
        attachmentAcceptedByServer = true;
        setAttachmentFile((current) => current === submittedFile ? null : current);
        setAttachmentPreviewUrl(null);
        let attachmentUrl: string | null = null;
        if (row.attachment_path) {
          const { data: signedAttachment } = await supabase.storage
            .from("community-attachments")
            .createSignedUrl(row.attachment_path, 3600);
          attachmentUrl = signedAttachment?.signedUrl ?? null;
        }
        savedMessage = {
          ...row,
          attachment_mime_type: row.attachment_mime_type ?? submittedFile.type,
          channel,
          author: profile,
          attachment_url: attachmentUrl,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
        };
      } else {
        const response = await fetch("/api/community/messages", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel_id: channel.id,
            body,
            reply_to_message_id: submittedReply?.id ?? null,
          }),
        });
        const payload = await response.json().catch(() => null) as {
          error?: string;
          code?: string;
          timeout?: { expires_at?: string | null; reason?: string };
          raid_hold?: { expires_at?: string | null };
          urgent_hold?: { expires_at?: string | null; reason?: string | null };
          moderation_feedback?: PrivateModerationFeedback;
          blocking_notice?: PrivateModerationFeedback;
          message?: { id: string; channel_id: string; author_id: string; body: string; created_at: string; edited_at: string | null };
        } | null;
        if (payload?.code === "COMMUNITY_TIMEOUT_ACTIVE") {
          activateTimeoutFromResponse(payload.timeout);
        }
        if (payload?.code === "COMMUNITY_RAID_NEW_MEMBER_HOLD") {
          raidHoldActivatedDuringSend = activateMiguelHoldFromResponse(payload.raid_hold);
        }
        if (payload?.code === "MIGUEL_URGENT_GLOBAL_HOLD") {
          activateMiguelUrgentHoldFromResponse(payload.urgent_hold);
        }
        if (!response.ok || !payload?.message) {
          privateModerationFeedback = payload?.moderation_feedback ?? null;
          privateBlockingNotice = payload?.blocking_notice ?? null;
          throw new Error(payload?.error ?? "El servidor no pudo guardar el mensaje. Tu texto se conserva en el cuadro.");
        }
        savedMessage = {
          ...payload.message,
          reply_to_message_id: submittedReply?.id ?? null,
          attachment_path: null,
          attachment_alt: null,
          attachment_mime_type: null,
          attachment_url: null,
          author: profile,
          channel,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
        };
      }

      // The API response already contains the canonical row. Replace the local
      // pending item without reloading 60 messages and their related metadata.
      if (activeChannelIdRef.current === channel.id) {
        setMessages((current) => [
          ...current.filter((item) => item.id !== pendingId && item.id !== savedMessage.id),
          savedMessage,
        ]);
      } else {
        setMessages((current) => current.filter((item) => item.id !== pendingId));
      }
      return true;
    } catch {
      setMessages((current) => current.filter((item) => item.id !== pendingId));
      if (activeChannelIdRef.current === channel.id) {
        if (!draftRef.current) setComposerDraftNow(body);
        if (submittedFile && !attachmentAcceptedByServer && !timeoutActivatedDuringSend && !raidHoldActivatedDuringSend) {
          setAttachmentFile((current) => current ?? submittedFile);
        }
        if (submittedReply && !timeoutActivatedDuringSend) setReplyingTo((current) => current ?? submittedReply);
      }
      if (privateBlockingNotice && activeChannelIdRef.current === channel.id) {
        const notice = privateBlockingNotice;
        const guardian = getCommunityGuardianByKey("keruv");
        const noticeBody = notice.body?.trim() || "KÉRUV detuvo la publicación porque el contenido incumple las normas de la comunidad. No se envió.";
        const blockerMessage: Message = {
          id: "private-blocker-" + crypto.randomUUID(),
          channel_id: channel.id,
          author_id: guardian.id,
          body: noticeBody,
          created_at: new Date().toISOString(),
          edited_at: null,
          author: guardian.member,
          channel,
          reply_to_message_id: null,
          attachment_path: null,
          attachment_alt: null,
          attachment_mime_type: null,
          attachment_url: null,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
          isBotMessage: true,
          isLocalOnlyNotice: true,
          botKey: "keruv",
          commandKey: notice.command_key ?? "private_block_notice",
          botMetadata: communityBotMetadata(
            "keruv",
            notice.metadata,
            notice.command_key ?? "private_block_notice",
            noticeBody,
          ),
        };
        shouldStickToBottomRef.current = true;
        setMessages((current) => [...current, blockerMessage]);
      }
      if (privateModerationFeedback && activeChannelIdRef.current === channel.id) {
        const feedback = privateModerationFeedback;
        const botKey = feedback.bot_key === "keruv" || feedback.bot_key === "miguel" ? feedback.bot_key : "rafael";
        const guardian = getCommunityGuardianByKey(botKey);
        const feedbackBody = feedback.body?.trim()
          || "KÉRUV detuvo la publicación porque el contenido incumple las normas de la comunidad. No se envió el mensaje.";
        const feedbackMessage: Message = {
          id: "private-moderation-" + crypto.randomUUID(),
          channel_id: channel.id,
          author_id: guardian.id,
          body: feedbackBody,
          created_at: new Date().toISOString(),
          edited_at: null,
          author: guardian.member,
          channel,
          reply_to_message_id: null,
          attachment_path: null,
          attachment_alt: null,
          attachment_mime_type: null,
          attachment_url: null,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
          isBotMessage: true,
          isLocalOnlyNotice: true,
          botKey,
          commandKey: feedback.command_key ?? "private_moderation_feedback",
          botMetadata: communityBotMetadata(
            botKey,
            feedback.metadata,
            feedback.command_key ?? "private_moderation_feedback",
            feedbackBody,
          ),
        };
        shouldStickToBottomRef.current = true;
        setMessages((current) => [...current, feedbackMessage]);
        if (feedback.timeout_applied && feedback.expires_at) {
          activateTimeoutFromResponse({
            expires_at: feedback.expires_at,
            reason: "RAFAEL aplicó un silencio temporal por reincidencia en advertencias moderadas.",
          });
        }
        setError("");
        return false;
      }
      if (privateKeruvReason && activeChannelIdRef.current === channel.id) {
        const privateKeruvMessage: Message = {
          id: "keruv-private-" + crypto.randomUUID(),
          channel_id: channel.id,
          author_id: KERUV_BOT_ID,
          body: "No he permitido publicar esta imagen. Motivo: " + privateKeruvReason,
          created_at: new Date().toISOString(),
          edited_at: null,
          author: KERUV_BOT_MEMBER,
          channel,
          reply_to_message_id: null,
          attachment_path: null,
          attachment_alt: null,
          attachment_mime_type: null,
          attachment_url: null,
          reaction_count: 0,
          reaction_counts: {},
          viewer_reactions: [],
          reply_count: 0,
          isBotMessage: true,
          isLocalOnlyNotice: true,
          botKey: "keruv",
          commandKey: "private_attachment_rejection",
        };
        // This KÉRUV explanation is intentionally client-local: only the sender sees it.
        shouldStickToBottomRef.current = true;
        setMessages((current) => [...current, privateKeruvMessage]);
        setError("");
        return false;
      }
      setError(!isCommunityOnline || !navigator.onLine ? COMMUNITY_OFFLINE_MESSAGE : "");
      return false;
    } finally {
      setSending(false);
      setUploadingAttachment(false);
    }
  }


  async function createCommunityPoll() {
    const channel = activeChannel;
    const cleanOptions = pollOptions.map((option) => option.trim()).filter(Boolean);
    if (!isFounder || !channel || !pollQuestion.trim() || cleanOptions.length < 2 || pollSubmitting) return;
    setPollSubmitting(true);
    setPollError("");
    try {
      const response = await fetch("/api/community/polls", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel_id: channel.id,
          question: pollQuestion.trim(),
          options: cleanOptions,
          duration_hours: pollDurationHours,
          allow_multiple: pollAllowMultiple,
        }),
      });
      const payload = await response.json().catch(() => null) as {
        error?: string; code?: string; message_id?: string; poll_id?: string;
      } | null;
      if (!response.ok || !payload?.message_id) {
        const detail = payload?.error ?? "No se pudo publicar la encuesta.";
        const code = payload?.code ? " (código " + payload.code + ")" : "";
        throw new Error(detail + code);
      }
      setPollError("");
      setPollComposerOpen(false);
      setComposerActionsOpen(false);
      setPollQuestion("");
      setPollOptions(["", ""]);
      setPollDurationHours(24);
      setPollAllowMultiple(false);
      if (payload.message_id) {
        await loadMessages(channel.id, [payload.message_id]);
      } else {
        await loadMessages(channel.id);
      }
      shouldStickToBottomRef.current = true;
    } catch (publishError) {
      setPollError(!isCommunityOnline || !navigator.onLine ? COMMUNITY_OFFLINE_MESSAGE : "No se pudo publicar la encuesta. Inténtalo de nuevo.");
    } finally {
      setPollSubmitting(false);
    }
  }

  async function toggleCommunityPollOption(poll: CommunityPoll, selectedIndex: number) {
    if (isCommunityInteractionBlocked || pollVoteInFlightRef.current.has(poll.message_id)) return;

    // A recorded single-choice vote is final. Multiple-choice polls may only add choices.
    if (!poll.allow_multiple && poll.viewer_option_indices.length > 0) return;

    const selected = new Set(
      pollSelectionsByMessageId[poll.message_id] ?? poll.viewer_option_indices
    );
    if (selected.has(selectedIndex)) return;
    selected.add(selectedIndex);

    const nextOptions = [...selected].sort((a, b) => a - b);
    setPollSelectionsByMessageId((current) => ({ ...current, [poll.message_id]: nextOptions }));
    await voteCommunityPoll(poll, nextOptions);
  }

  async function voteCommunityPoll(poll: CommunityPoll, optionIndices: number[]) {
    if (isCommunityInteractionBlocked || pollVoteInFlightRef.current.has(poll.message_id)) return;
    pollVoteInFlightRef.current.add(poll.message_id);
    setPollVotingByMessageId((current) => ({ ...current, [poll.message_id]: true }));
    setError("");
    try {
      const { data, error: voteError } = await supabase.rpc("vote_community_message_poll", {
        p_poll_id: poll.id,
        p_option_indices: optionIndices,
      });
      if (voteError) {
        setPollSelectionsByMessageId((current) => ({ ...current, [poll.message_id]: poll.viewer_option_indices }));
        if (voteError.message.includes("MIGUEL_URGENT_GLOBAL_HOLD")) {
          await refreshMiguelUrgentHold();
          setError("MIGUEL pausó temporalmente tu participación en PeakScore Community por una señal grave de seguridad.");
        } else if (voteError.message.includes("MIGUEL_RAID_NEW_MEMBER_HOLD")) {
          await refreshMiguelRaidHold();
          setError("MIGUEL pausó temporalmente la participación de cuentas recién creadas para contener una actividad inusual.");
        } else {
          setError(voteError.code === "P0001" ? "Esta encuesta ya cerró." : "No se pudo registrar tu voto.");
        }
        return;
      }
      const voteSnapshot = data as {
        vote_counts?: Array<{ option_index: number; votes: number }>;
        total_voters?: number;
      } | null;
      setCommunityPollsByMessageId((current) => {
        const latest = current[poll.message_id] ?? poll;
        return {
          ...current,
          [poll.message_id]: {
            ...latest,
            vote_counts: voteSnapshot?.vote_counts ?? [],
            viewer_option_indices: optionIndices,
            total_voters: typeof voteSnapshot?.total_voters === "number"
              ? voteSnapshot.total_voters
              : latest.total_voters,
          },
        };
      });
      setPollSelectionsByMessageId((current) => ({ ...current, [poll.message_id]: optionIndices }));
      if (!poll.allow_multiple) {
        setPollResultsVisibleByMessageId((current) => ({ ...current, [poll.message_id]: true }));
      }
    } finally {
      pollVoteInFlightRef.current.delete(poll.message_id);
      setPollVotingByMessageId((current) => ({ ...current, [poll.message_id]: false }));
    }
  }

  function applyLocalReaction(messageId: string, reaction: string, selected: boolean) {
    setMessages((current) => current.map((item) => {
      if (item.id !== messageId) return item;
      const alreadySelected = item.viewer_reactions.includes(reaction);
      if (alreadySelected === selected) return item;

      const viewerReactions = selected
        ? [...item.viewer_reactions, reaction]
        : item.viewer_reactions.filter((value) => value !== reaction);
      const nextCount = Math.max(0, (item.reaction_counts[reaction] ?? 0) + (selected ? 1 : -1));
      const reactionCounts = { ...item.reaction_counts };
      if (nextCount > 0) reactionCounts[reaction] = nextCount;
      else delete reactionCounts[reaction];

      return {
        ...item,
        viewer_reactions: viewerReactions,
        reaction_counts: reactionCounts,
        reaction_count: Math.max(0, item.reaction_count + (selected ? 1 : -1)),
      };
    }));
  }

  async function toggleReaction(message: Message, reaction: string) {
    if (!userId || isCommunityInteractionBlocked || !CHAT_REACTIONS.includes(reaction)) return;
    const lockKey = message.id + ":" + reaction;
    if (pendingReactionKeysRef.current.has(lockKey)) return;

    const currentMessage = messages.find((item) => item.id === message.id) ?? message;
    const alreadyReacted = currentMessage.viewer_reactions.includes(reaction);
    pendingReactionKeysRef.current.add(lockKey);
    setReactionPickerFor(null);

    // Make the chip respond immediately; revert only if the database rejects it.
    applyLocalReaction(message.id, reaction, !alreadyReacted);
    setError("");

    try {
      if (alreadyReacted) {
        const { error: removeError } = await supabase.from("community_reactions")
          .delete()
          .eq("message_id", message.id)
          .eq("user_id", userId)
          .eq("reaction", reaction);
        if (removeError) {
          applyLocalReaction(message.id, reaction, true);
          setError("No se pudo quitar la reacción.");
        }
      } else {
        const { error: addError } = await supabase.from("community_reactions")
          .insert({ message_id: message.id, user_id: userId, reaction });
        const duplicate = addError?.code === "23505"
          || Boolean(addError?.message.toLowerCase().includes("duplicate"));
        if (addError && !duplicate) {
          applyLocalReaction(message.id, reaction, false);
          if (addError.message.includes("MIGUEL_URGENT_GLOBAL_HOLD")) {
            await refreshMiguelUrgentHold();
            setError("MIGUEL pausó temporalmente tu participación en PeakScore Community por una señal grave de seguridad.");
          } else if (addError.message.includes("MIGUEL_RAID_NEW_MEMBER_HOLD")) {
            await refreshMiguelRaidHold();
            setError("MIGUEL pausó temporalmente la participación de cuentas recién creadas para contener una actividad inusual.");
          } else {
            setError(["23514", "22P02"].includes(addError.code ?? "")
              ? "Las reacciones nuevas estarán disponibles cuando se aplique la migración de chat."
              : "No se pudo registrar la reacción.");
          }
        } else if (duplicate) {
          // Reconcile a stale local snapshot using aggregate-only data for one row.
          const { data: metricRows } = await supabase.rpc("get_community_message_metrics", {
            p_message_ids: [message.id],
          });
          const metric = (metricRows ?? [])[0] as CommunityMessageMetrics | undefined;
          if (metric) {
            setMessages((current) => current.map((item) => item.id === message.id ? {
              ...item,
              reaction_count: metric.reaction_count ?? Object.values(metric.reaction_counts ?? {}).reduce((sum, count) => sum + count, 0),
              reaction_counts: metric.reaction_counts ?? {},
              viewer_reactions: metric.viewer_reactions ?? [],
              reply_count: metric.reply_count ?? item.reply_count,
            } : item));
          }
        }
      }
    } catch {
      applyLocalReaction(message.id, reaction, alreadyReacted);
      setError("No se pudo sincronizar la reacción. Comprueba tu conexión.");
    } finally {
      pendingReactionKeysRef.current.delete(lockKey);
    }
  }

  useEffect(() => {
    if (!replyingTo) return;
    composerRef.current?.focus();
  }, [replyingTo]);

  function beginReply(message: Message) {
    cancelEdit();
    setMessageMenuFor(null);
    setReplyingTo(message);
    setReactionPickerFor(null);
  }

  async function copyMessageText(message: Message) {
    const text = (message.body ?? "").replace(
      /@\{([0-9a-f-]{36})(?:\|([^{}|\n]{1,80}))?\}/gi,
      (_match, mentionedUserId: string, fallbackName?: string) =>
        "@" + (mentionDisplayNames[mentionedUserId] || fallbackName || "usuario"),
    ) || message.attachment_alt || "";
    const safeText = sanitizeBrokenCommunityMentionTokens(text);

    if (!safeText) {
      setCopyFeedbackFor({ messageId: message.id, status: "failed" });
      return;
    }

    let copied = false;
    try {
      // Preferred path: secure-context Clipboard API.
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(safeText);
        copied = true;
      }
    } catch {
      // Clipboard permissions can be unavailable in embedded or non-secure contexts.
    }

    if (!copied) {
      let temporaryInput: HTMLTextAreaElement | null = null;
      const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      try {
        temporaryInput = document.createElement("textarea");
        temporaryInput.value = safeText;
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.setAttribute("aria-hidden", "true");
        temporaryInput.tabIndex = -1;
        temporaryInput.style.position = "fixed";
        temporaryInput.style.top = "0";
        temporaryInput.style.left = "-10000px";
        temporaryInput.style.width = "1px";
        temporaryInput.style.height = "1px";
        temporaryInput.style.opacity = "0";
        document.body.appendChild(temporaryInput);
        temporaryInput.focus({ preventScroll: true });
        temporaryInput.select();
        temporaryInput.setSelectionRange(0, temporaryInput.value.length);
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      } finally {
        temporaryInput?.remove();
        previousFocus?.focus({ preventScroll: true });
      }
    }

    if (copyFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(copyFeedbackTimeoutRef.current);
      copyFeedbackTimeoutRef.current = null;
    }

    setCopyFeedbackFor({ messageId: message.id, status: copied ? "copied" : "failed" });
    copyFeedbackTimeoutRef.current = window.setTimeout(() => {
      setCopyFeedbackFor((current) => current?.messageId === message.id ? null : current);
      if (copied) {
        setMessageMenuFor((current) => current === message.id ? null : current);
      }
      copyFeedbackTimeoutRef.current = null;
    }, copied ? 750 : 2200);
  }

  async function deleteMessage(message: Message): Promise<boolean> {
    if (message.author_id !== userId) return false;

    // Optimistic removal: the message disappears on the next UI paint,
    // without waiting for the network or database round-trip.
    const originalIndex = messages.findIndex((item) => item.id === message.id);
    setMessages((current) => current.filter((item) => item.id !== message.id));

    const restoreMessage = () => {
      setMessages((current) => {
        if (current.some((item) => item.id === message.id)) return current;
        const next = [...current];
        const insertAt = originalIndex < 0 ? next.length : Math.min(originalIndex, next.length);
        next.splice(insertAt, 0, message);
        return next;
      });
    };

    try {
      const response = await fetch("/api/community/messages?message_id=" + encodeURIComponent(message.id), {
        method: "DELETE",
        credentials: "same-origin",
      });
      const payload = await response.json().catch(() => null) as { error?: string; attachmentCleanup?: string } | null;
      if (!response.ok) {
        const messageError = "No se pudo eliminar el mensaje. Inténtalo de nuevo.";
        restoreMessage();
        setDeleteMessageError(messageError);
        setError(messageError);
        return false;
      }
      if (payload?.attachmentCleanup === "pending") {
        keepCommunityDiagnosticsPrivate("[PeakScore Community] Message deleted but its private attachment needs cleanup.");
      }
      return true;
    } catch {
      const messageError = "No se pudo completar la eliminación. Comprueba tu conexión e inténtalo de nuevo.";
      restoreMessage();
      setDeleteMessageError(messageError);
      setError(messageError);
      return false;
    }
  }

  async function confirmDeleteMessage() {
    if (!messageToDelete || deletingMessage) return;
    const target = messageToDelete;
    setDeletingMessage(true);
    setDeleteMessageError("");
    // Close the confirmation immediately; the list is updated optimistically.
    setMessageToDelete(null);
    await deleteMessage(target);
    setDeletingMessage(false);
  }

  function handleMobileMembersPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" || !memberListOpen || mobileMembersDismissing) return;
    const panel = event.currentTarget.closest(".community-member-sidebar");
    if (!(panel instanceof HTMLElement)) return;
    mobileMembersDragRef.current = {
      pointerId: event.pointerId, startY: event.clientY, lastY: event.clientY,
      lastAt: performance.now(), velocityY: 0, nextY: 0, panel, dragging: false,
    };
    try { event.currentTarget.setPointerCapture(event.pointerId); }
    catch { mobileMembersDragRef.current = null; }
  }

  function handleMobileMembersPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = mobileMembersDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - drag.startY;
    if (deltaY < 3) return;
    if (!drag.dragging) {
      drag.dragging = true;
      drag.panel.classList.add("is-vertical-dragging");
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastAt);
    const sampledVelocity = (event.clientY - drag.lastY) / elapsed;
    drag.velocityY = drag.velocityY * 0.65 + sampledVelocity * 0.35;
    drag.lastY = event.clientY;
    drag.lastAt = now;
    drag.nextY = Math.max(0, deltaY);

    // Coalesce high-rate stylus/touch samples to one transform write per frame.
    if (mobileMembersDragFrameRef.current === null) {
      const pointerId = drag.pointerId;
      mobileMembersDragFrameRef.current = window.requestAnimationFrame(() => {
        mobileMembersDragFrameRef.current = null;
        const current = mobileMembersDragRef.current;
        if (!current || current.pointerId !== pointerId || !current.dragging) return;
        current.panel.style.setProperty("--community-mobile-member-track-y", current.nextY + "px");
      });
    }
    if (event.cancelable) event.preventDefault();
  }

  function handleMobileMembersPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = mobileMembersDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - drag.startY;
    const elapsed = Math.max(1, performance.now() - drag.lastAt);
    const velocityY = drag.velocityY * 0.7 + ((event.clientY - drag.lastY) / elapsed) * 0.3;
    if (mobileMembersDragFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileMembersDragFrameRef.current);
      mobileMembersDragFrameRef.current = null;
    }
    mobileMembersDragRef.current = null;
    drag.panel.classList.remove("is-vertical-dragging");
    if (!drag.dragging) {
      drag.panel.style.removeProperty("--community-mobile-member-track-y");
      return;
    }
    if (deltaY >= 84 || (deltaY > 24 && velocityY >= 0.62)) {
      drag.panel.style.setProperty("--community-mobile-member-track-y", "105dvh");
      setMobileMembersDismissing(true);
    } else {
      drag.panel.style.setProperty("--community-mobile-member-track-y", "0px");
    }
  }

  function handleMobileMembersPointerCancel() {
    if (mobileMembersDragFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileMembersDragFrameRef.current);
      mobileMembersDragFrameRef.current = null;
    }
    const drag = mobileMembersDragRef.current;
    mobileMembersDragRef.current = null;
    if (!drag) return;
    drag.panel.classList.remove("is-vertical-dragging");
    drag.panel.style.setProperty("--community-mobile-member-track-y", "0px");
  }

  function returnToChatFromMembers() {
    const layout = communityLayoutRef.current;
    const memberSidebar = layout?.querySelector<HTMLElement>(".community-member-sidebar") ?? null;
    const channelSidebar = layout?.querySelector<HTMLElement>(".community-sidebar") ?? null;

    // Cancel any in-flight swipe/vertical dismissal before returning to chat.
    if (mobileSwipeFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileSwipeFrameRef.current);
      mobileSwipeFrameRef.current = null;
    }
    if (mobileMembersDragFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileMembersDragFrameRef.current);
      mobileMembersDragFrameRef.current = null;
    }
    mobileChannelGestureRef.current = null;
    mobileMemberGestureRef.current = null;
    mobileSwipeLayersRef.current = null;
    mobileMembersDragRef.current = null;
    memberSwipeStartRef.current = null;

    layout?.classList.remove(
      "community-mobile-navigating",
      "community-mobile-gesture-arming",
      "community-mobile-channel-arming",
      "community-mobile-member-arming",
      "community-mobile-channel-gesture",
      "community-mobile-member-gesture",
    );
    memberSidebar?.classList.remove("is-vertical-dragging", "is-vertical-dismissing");
    memberSidebar?.style.removeProperty("transform");
    memberSidebar?.style.removeProperty("--community-mobile-member-track-y");
    channelSidebar?.style.removeProperty("transform");

    setMobileChannelsOpen(false);
    setMobileMembersDismissing(false);
    setMemberListOpen(false);
  }

  function handleMobileMembersTransitionEnd(event: React.TransitionEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== "transform" || !mobileMembersDismissing) return;
    if (mobileMembersDragFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileMembersDragFrameRef.current);
      mobileMembersDragFrameRef.current = null;
    }
    event.currentTarget.style.removeProperty("--community-mobile-member-track-y");
    setMemberListOpen(false);
    setMobileMembersDismissing(false);
    mobileMembersDragRef.current = null;
  }

  function handleCommunityTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    const target = event.target;
    const layout = event.currentTarget;
    if (!touch || event.touches.length !== 1 || !(target instanceof Element)) {
      memberSwipeStartRef.current = null;
      mobileChannelGestureRef.current = null;
      mobileMemberGestureRef.current = null;
      clearMobileChannelDrag();
      return;
    }

    const fromMembers = Boolean(target.closest(".community-member-sidebar"));
    const fromChannels = Boolean(target.closest(".community-sidebar, .community-server-rail"));
    const fromChat = Boolean(target.closest(".community-chat-column"));
    const isMobile = isMobileCommunityViewport;
    const isTextControl = Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
    // Read the server rail and drawer widths once at gesture start. Every
    // frame after this point uses cached geometry and transform-only writes.
    const serverRailWidth = isMobile
      ? Math.max(0, layout.querySelector<HTMLElement>(".community-server-rail")?.offsetWidth ?? 54)
      : 0;
    const width = isMobile ? Math.max(1, layout.clientWidth) : 0;
    const channelDrawerWidth = isMobile
      ? Math.max(1, layout.clientWidth)
      : 0;

    mobileChannelGestureRef.current = null;
    mobileMemberGestureRef.current = null;
    mobileSwipeLayersRef.current = null;
    layout.classList.remove("community-mobile-channel-gesture");

    if (isMobile && !isTextControl) {
      if (!mobileChannelsOpen && !memberListOpen && fromChat && touch.clientX <= serverRailWidth + width * 0.42) {
        mobileChannelGestureRef.current = {
          origin: "chat",
          startX: touch.clientX,
          startY: touch.clientY,
          lastX: touch.clientX,
          lastAt: performance.now(),
          velocityX: 0,
          nextX: -channelDrawerWidth,
          width,
          drawerWidth: channelDrawerWidth,
          dragging: false,
        };
      } else if (!mobileChannelsOpen && !memberListOpen && fromChat && touch.clientX >= serverRailWidth + width * 0.58) {
        // Reveal members from the right; the chat and member page share one track.
        mobileMemberGestureRef.current = {
          origin: "chat",
          startX: touch.clientX,
          startY: touch.clientY,
          lastX: touch.clientX,
          lastAt: performance.now(),
          velocityX: 0,
          // The member sheet starts one viewport to the right; the gesture
          // moves it toward zero without moving the chat underneath.
          nextX: width,
          width,
          dragging: false,
        };
      } else if (mobileChannelsOpen && fromChannels) {
        mobileChannelGestureRef.current = {
          origin: "channels",
          startX: touch.clientX,
          startY: touch.clientY,
          lastX: touch.clientX,
          lastAt: performance.now(),
          velocityX: 0,
          nextX: 0,
          width,
          drawerWidth: channelDrawerWidth,
          dragging: false,
        };
      } else if (memberListOpen && fromMembers) {
        mobileMemberGestureRef.current = {
          origin: "members",
          startX: touch.clientX,
          startY: touch.clientY,
          lastX: touch.clientX,
          lastAt: performance.now(),
          velocityX: 0,
          nextX: width,
          width,
          dragging: false,
        };
      }
    }

    if (mobileChannelGestureRef.current) {
      layout.classList.add("community-mobile-channel-arming");
    } else if (mobileMemberGestureRef.current) {
      layout.classList.add("community-mobile-member-arming");
    }
    if (mobileChannelGestureRef.current || mobileMemberGestureRef.current) {
      // Cache the moving DOM layers before the finger moves. The hot path below
      // performs writes only: no selector queries, layout reads or React renders.
      mobileSwipeLayersRef.current = {
        serverRail: layout.querySelector<HTMLElement>(".community-server-rail"),
        channelSidebar: layout.querySelector<HTMLElement>(".community-sidebar"),
        chatColumn: layout.querySelector<HTMLElement>(".community-chat-column"),
        memberSidebar: layout.querySelector<HTMLElement>(".community-member-sidebar"),
      };
      // A new navigation always starts from the CSS-selected resting state.
      // Clear any inline transform left by an interrupted prior gesture so an
      // old member avatar can never peek out beneath the channel drawer.
      mobileSwipeLayersRef.current.channelSidebar?.style.removeProperty("transform");
      mobileSwipeLayersRef.current.memberSidebar?.style.removeProperty("transform");
      mobileSwipeLayersRef.current.memberSidebar?.style.removeProperty("--community-mobile-member-track-y");
      mobileSwipeLayersRef.current.chatColumn?.style.removeProperty("transform");
      layout.classList.add("community-mobile-gesture-arming");
    }

    const fromLeftEdge = touch.clientX <= 64 && !fromMembers;
    const fromChannelSwipeZone = fromLeftEdge || (fromChat && touch.clientX <= serverRailWidth + width * 0.42);
    if (!fromMembers && !fromChannels && !fromChat && !fromLeftEdge) {
      memberSwipeStartRef.current = null;
      return;
    }
    if (!fromMembers && !fromChannels && !fromLeftEdge && isTextControl) {
      memberSwipeStartRef.current = null;
      return;
    }
    memberSwipeStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      fromMembers,
      fromChannels,
      fromLeftEdge,
      fromChannelSwipeZone,
    };
  }

  function handleCommunityTouchMove(event: React.TouchEvent<HTMLDivElement>) {
    if (event.touches.length !== 1) {
      mobileChannelGestureRef.current = null;
      mobileMemberGestureRef.current = null;
      memberSwipeStartRef.current = null;
      clearMobileChannelDrag();
      return;
    }
    const channelGesture = mobileChannelGestureRef.current;
    const memberGesture = mobileMemberGestureRef.current;
    const gesture = channelGesture ?? memberGesture;
    const touch = event.touches[0];
    const layout = communityLayoutRef.current;
    const layers = mobileSwipeLayersRef.current;
    if (!gesture || !touch || !layout || !layers) return;

    const deltaX = touch.clientX - gesture.startX;
    const deltaY = touch.clientY - gesture.startY;
    if (!gesture.dragging) {
      if (Math.abs(deltaX) < 7) return;
      // Let native vertical scrolling win. Capture only deliberate horizontal gestures.
      if (Math.abs(deltaY) > Math.abs(deltaX) * 1.15) {
        mobileChannelGestureRef.current = null;
        mobileMemberGestureRef.current = null;
        mobileSwipeLayersRef.current = null;

        layout.classList.remove("community-mobile-gesture-arming", "community-mobile-channel-arming", "community-mobile-member-arming");
        return;
      }
      const expectsRight = channelGesture
        ? gesture.origin === "chat"
        : gesture.origin === "members";
      if ((expectsRight && deltaX <= 0) || (!expectsRight && deltaX >= 0)) return;
      gesture.dragging = true;
      memberSwipeStartRef.current = null;
      layout.classList.remove("community-mobile-gesture-arming", "community-mobile-channel-arming", "community-mobile-member-arming");
      if (channelGesture) layout.classList.add("community-mobile-channel-gesture");
      else layout.classList.add("community-mobile-member-gesture");
      layout.classList.add("community-mobile-navigating");
    }

    if (channelGesture) {
      // Keep the channel-only drawer width on its own discriminated gesture.
      channelGesture.nextX = channelGesture.origin === "chat"
        ? Math.max(-channelGesture.drawerWidth, Math.min(0, -channelGesture.drawerWidth + deltaX))
        : Math.max(-channelGesture.drawerWidth, Math.min(0, deltaX));
    } else if (memberGesture) {
      // The member drawer is a full-screen overlay. While opening, it travels
      // from +width to 0; while closing, it travels from 0 to +width.
      // Keep the chat column stationary beneath it to avoid a black gap.
      memberGesture.nextX = memberGesture.origin === "chat"
        ? Math.max(0, Math.min(memberGesture.width, memberGesture.width + deltaX))
        : Math.max(0, Math.min(memberGesture.width, deltaX));
    }

    const now = performance.now();
    const elapsed = Math.max(1, now - gesture.lastAt);
    const sampledVelocity = (touch.clientX - gesture.lastX) / elapsed;
    gesture.velocityX = gesture.velocityX * 0.62 + sampledVelocity * 0.38;
    gesture.lastX = touch.clientX;
    gesture.lastAt = now;

    // Coalesce touch samples to one compositor transform write per display frame.
    if (mobileSwipeFrameRef.current === null) {
      mobileSwipeFrameRef.current = window.requestAnimationFrame(() => {
        mobileSwipeFrameRef.current = null;
        const activeChannelGesture = mobileChannelGestureRef.current;
        const activeMemberGesture = mobileMemberGestureRef.current;
        const activeLayers = mobileSwipeLayersRef.current;
        if (!activeLayers) return;

        if (activeChannelGesture?.dragging && activeLayers.channelSidebar) {
          // One compositor-only write per frame; no helper allocation, React
          // state update, selector lookup or layout read in the hot path.
          activeLayers.channelSidebar.style.setProperty(
            "transform",
            `translate3d(${activeChannelGesture.nextX}px, 0, 0)`,
            "important",
          );
        } else if (activeMemberGesture?.dragging && activeLayers.memberSidebar) {
          activeLayers.memberSidebar.style.setProperty(
            "transform",
            `translate3d(${activeMemberGesture.nextX}px, 0, 0)`,
            "important",
          );
        }
      });
    }
    // CSS touch-action on the layout owns gesture arbitration (vertical scroll
    // and pinch-zoom stay native); do not cancel passive touch events here.
  }

  function clearMobileChannelDrag(preserveMemberTrack = false, preserveChannelTrack = false) {
    if (mobileSwipeFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileSwipeFrameRef.current);
      mobileSwipeFrameRef.current = null;
    }
    const layers = mobileSwipeLayersRef.current;
    mobileSwipeLayersRef.current = null;
    const layout = communityLayoutRef.current;
    layout?.classList.remove("community-mobile-navigating", "community-mobile-gesture-arming", "community-mobile-channel-arming", "community-mobile-member-arming", "community-mobile-channel-gesture", "community-mobile-member-gesture");
    const movingLayers = layers
      ? [layers.serverRail, layers.chatColumn]
      : [];
    for (const layer of movingLayers) layer?.style.removeProperty("transform");
    // Keep the overlay's final finger position until React has applied its
    // open/closed class; removing it earlier would cause a snap on release.
    if (layers?.memberSidebar && !preserveMemberTrack) {
      layers.memberSidebar.style.removeProperty("transform");
    }
    if (layers?.channelSidebar && !preserveChannelTrack) {
      layers.channelSidebar.style.removeProperty("transform");
    }
  }

  function handleCommunityTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const channelGesture = mobileChannelGestureRef.current;
    const memberGesture = mobileMemberGestureRef.current;
    const gesture = channelGesture ?? memberGesture;
    mobileChannelGestureRef.current = null;
    mobileMemberGestureRef.current = null;

    const touch = event.changedTouches[0];

    if (gesture?.dragging && touch) {
      const deltaX = touch.clientX - gesture.startX;
      // Flush the final finger sample before cancelling a queued animation frame.
      // This prevents a one-frame snap when touchend arrives between RAF ticks.
      if (channelGesture) {
        channelGesture.nextX = channelGesture.origin === "chat"
          ? Math.max(-channelGesture.drawerWidth, Math.min(0, -channelGesture.drawerWidth + deltaX))
          : Math.max(-channelGesture.drawerWidth, Math.min(0, deltaX));
        const panel = mobileSwipeLayersRef.current?.channelSidebar;
        panel?.style.setProperty("transform", `translate3d(${channelGesture.nextX}px, 0, 0)`, "important");
      } else if (memberGesture) {
        memberGesture.nextX = memberGesture.origin === "chat"
          ? Math.max(0, Math.min(memberGesture.width, memberGesture.width + deltaX))
          : Math.max(0, Math.min(memberGesture.width, deltaX));
        const panel = mobileSwipeLayersRef.current?.memberSidebar;
        panel?.style.setProperty("transform", `translate3d(${memberGesture.nextX}px, 0, 0)`, "important");
      }
      const now = performance.now();
      const elapsed = Math.max(1, now - gesture.lastAt);
      const finalSample = (touch.clientX - gesture.lastX) / elapsed;
      const velocityX = gesture.velocityX * 0.72 + finalSample * 0.28;
      const commitDistance = Math.max(64, gesture.width * 0.2);
      const shouldOpen = channelGesture
        ? gesture.origin === "chat"
          ? deltaX >= commitDistance || velocityX >= 0.52
          : !(deltaX <= -commitDistance || velocityX <= -0.52)
        : gesture.origin === "chat"
          ? deltaX <= -commitDistance || velocityX <= -0.52
          : !(deltaX >= commitDistance || velocityX >= 0.52);

      const memberSidebar = mobileSwipeLayersRef.current?.memberSidebar ?? null;
      const channelSidebar = mobileSwipeLayersRef.current?.channelSidebar ?? null;
      clearMobileChannelDrag(Boolean(memberGesture), Boolean(channelGesture));
      if (channelGesture) {
        setMemberListOpen(false);
        setMobileChannelsOpen(shouldOpen);
        if (channelSidebar) {
          window.requestAnimationFrame(() => channelSidebar.style.removeProperty("transform"));
        }
      } else {
        setMobileChannelsOpen(false);
        setMobileMembersDismissing(false);
        setMemberListOpen(shouldOpen);
        // Let React commit the new open state first, then hand transform control
        // back to CSS so the drawer finishes smoothly at its final position.
        if (memberSidebar) {
          window.requestAnimationFrame(() => {
            memberSidebar.style.removeProperty("transform");
          });
        }
      }
      memberSwipeStartRef.current = null;
      return;
    }

    clearMobileChannelDrag();
    const start = memberSwipeStartRef.current;
    memberSwipeStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 64 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    // The member sheet enters from the right, so returning to chat must
    // follow the reverse direction: a deliberate swipe to the right.
    // Keep this fallback aligned with the primary member-sheet gesture path.
    if (start.fromMembers && deltaX > 0) {
      setMobileChannelsOpen(false);
      setMobileMembersDismissing(false);
      setMemberListOpen(false);
      return;
    }
    if (start.fromChannels && deltaX < 0) {
      setMobileChannelsOpen(false);
      return;
    }
  }


  const renderCommunityAppearancePicker = (variant: "desktop" | "mobile") => (
    !isMeetingChannel && appearanceOpen
      ? createPortal((
        <div
          className={"community-appearance-overlay community-appearance-overlay-" + variant}
          role="presentation"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) setAppearanceOpen(false);
          }}
        >
          <section
            className="community-appearance-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Personalizar apariencia de PeakScore Community"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <aside className="community-appearance-sidebar">
              <div className="community-appearance-brand">
                <span className="community-appearance-brand-mark">P</span>
                <span><strong>PeakScore</strong><small>Community settings</small></span>
              </div>
              <div className="community-appearance-sidebar-label">COMUNIDAD</div>
              <button type="button" className="community-appearance-nav-item is-active">
                <Palette size={16}/><span>Apariencia</span>
              </button>
              <div className="community-appearance-subnav"><span aria-hidden="true"/><strong>Fondo de la comunidad</strong></div>
              <div className="community-appearance-sidebar-footer">
                <span>PEAKSCORE COMMUNITY</span><small>Personalización visual</small>
              </div>
            </aside>

            <div className="community-appearance-main">
              <header className="community-appearance-page-header">
                <div>
                  <span>APARIENCIA</span>
                  <h1>Personalizar comunidad</h1>
                  <p>Define el fondo y el tono visual de tu espacio.</p>
                </div>
                <button type="button" onClick={() => setAppearanceOpen(false)} aria-label="Cerrar personalización"><X size={19}/></button>
              </header>

              <div className="community-appearance-settings-scroll">
                <section className="community-appearance-settings-section">
                  <div className="community-appearance-settings-heading">
                    <div><h2>Tema global</h2><p>La comunidad utiliza el mismo tema que el resto de PeakScore.</p></div>
                  </div>
                  <div className="community-appearance-mode community-appearance-global-mode" role="status" aria-live="polite">
                    <strong>{appearanceSurfaceMode === "dark" ? "Oscuro" : "Claro"}</strong>
                    <span>Se cambia desde el botón de tema del navbar superior.</span>
                  </div>
                </section>

                <section className="community-appearance-settings-section">
                  <div className="community-appearance-settings-heading">
                    <div><h2>Vista previa</h2><p>Así se verá el ambiente seleccionado en canales y mensajes.</p></div>
                  </div>
                  <div className="community-appearance-preview" aria-label="Vista previa del fondo de la comunidad">
                    <div className="community-appearance-preview-window" style={{ background: visibleCanvasBackground }}>
                      <span style={{ background: visibleThemePanel }}/>
                      <div><span style={{ background: visibleThemeRaised }}/><i style={{ background: communityThemeAccent }}/></div>
                    </div>
                    <small>{selectedAppearancePalette?.label ?? "Ónix"} · Vista previa en vivo</small>
                  </div>
                </section>

                <section className="community-appearance-settings-section">
                  <div className="community-appearance-settings-heading">
                    <div><h2>Temas predeterminados</h2><p>Selecciona una combinación de fondo y color de acento.</p></div>
                    <button type="button" className="community-appearance-reset" onClick={() => {
                      setAppearanceMode("onyx");
                      setAppearanceSecondaryColor("#B7C0CB");
                    }}>Restablecer</button>
                  </div>
                  <div className="community-appearance-presets" role="group" aria-label="Temas de fondo de la comunidad">
                    {COMMUNITY_APPEARANCE_PALETTES.map((option) => (
                      <button key={option.id} type="button"
                        className={"community-appearance-swatch" + (appearanceMode === option.id ? " is-selected" : "")}
                        onClick={() => {
                          setAppearanceMode(option.id);
                          setAppearanceSecondaryColor(option.accent);
                        }}
                        aria-label={option.label} aria-pressed={appearanceMode === option.id} title={option.label}>
                        <i style={{ background: option.canvas }}><span style={{ background: option.accent }}/></i>
                        <span>{option.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="community-appearance-note">El cambio se aplica al instante en canales, mensajes y paneles.</p>
                </section>
              </div>
            </div>
          </section>
        </div>
      ), document.body)
      : null
  );

  if (!isCommunityOnline) {
    return (
      <main className={"community-page " + communityTheme.root + " community-offline-page"}>
        <section className="community-voice-lobby community-offline-lobby" aria-labelledby="community-offline-title">
          <CommunityVoiceLiquidBackground enableOnMobile />
          <div className="community-voice-lobby-center community-offline-center" role="status" aria-live="polite">
            <h2 id="community-offline-title">Sin conexión a internet</h2>
            <p className="community-offline-description">Comprueba tu conexión. La comunidad volverá a conectarse automáticamente cuando vuelva internet.</p>
            <button
              type="button"
              className="community-voice-lobby-join"
              onClick={() => {
                if (!navigator.onLine) return;
                setLoading(true);
                setIsCommunityOnline(true);
              }}
            >
              Volver a entrar
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="relative flex h-[calc(100dvh-72px)] min-h-[calc(100dvh-72px)] w-full items-center justify-center overflow-hidden bg-[#070b13] p-0 text-white">
        <CommunitySaturnLoader/>
      </main>
    );
  }

  if (communityAccessRestriction) {
    return (
      <CommunityCelestialBan restriction={communityAccessRestriction} />
    );
  }

  return (
    <main className={"community-page " + communityTheme.root} data-community-surface={appearanceSurfaceMode} style={communityCanvasStyle}>
      <div
        ref={communityLayoutRef}
        className={"community-layout" + (isMobileCommunityViewport ? " community-mobile-viewport" : "") + (mobileChannelsOpen ? " community-mobile-channels-open" : "") + (memberListOpen ? " community-mobile-members-open" : "") + (isMobileCommunityViewport && !mobileChannelsOpen && !memberListOpen ? " community-mobile-chat-focused" : "") + (isMeetingChannel ? " community-meeting-channel" : "")}
        onTouchStart={handleCommunityTouchStart}
        onTouchMove={handleCommunityTouchMove}
        onTouchEnd={handleCommunityTouchEnd}
        onTouchCancel={() => {
          memberSwipeStartRef.current = null;
          mobileChannelGestureRef.current = null;
          mobileMemberGestureRef.current = null;

          clearMobileChannelDrag();
        }}
      >
        <nav className="community-server-rail" aria-label="Servidores" style={isMeetingChannel && isMobileCommunityViewport ? { display: "none" } : undefined}>

          <button type="button"
            className={"community-server-icon " + (activeSpace?.space_type === "global" ? "community-server-icon-active" : "")}
            onClick={() => router.push("/comunidad")}
            aria-label="PeakScore Community"
            aria-current={activeSpace?.space_type === "global" ? "page" : undefined}>
            {activeSpace?.icon_url
              ? <Image src={activeSpace.icon_url} alt="" width={38} height={38} unoptimized loading="eager" className="h-full w-full rounded-[inherit] object-cover"/>
              : <Image src="/peakscore/peakscore-community-mark.svg" alt="PeakScore" width={38} height={38} unoptimized className="h-[38px] w-[38px] object-contain"/>}
          </button>
          {communitySpaces.filter((space) => space.space_type === "preicfes").map((space) => (
            <button key={space.id} type="button"
              className={"community-server-icon " + (activeSpace?.id === space.id ? "community-server-icon-active" : "")}
              title={space.name}
              aria-label={"Entrar a " + space.name}
              aria-current={activeSpace?.id === space.id ? "page" : undefined}
              onClick={() => router.push("/comunidad?space=" + encodeURIComponent(space.slug))}>
              {space.icon_url ? <Image src={space.icon_url} alt="" width={36} height={36} unoptimized className="h-full w-full rounded-[inherit] object-cover"/> : <GraduationCap size={19}/>}
            </button>
          ))}

        </nav>

        <aside id="community-channel-drawer" className={"community-sidebar " + (mobileChannelsOpen ? "community-sidebar-open" : "")}>
          <div className="community-server-header relative isolate flex min-h-[78px] items-center overflow-visible border-b border-[#28313d] px-3 py-2">
            {activeSpace?.banner_url
              && activeSpaceBannerMediaKind === "video"
              && (!isMobileCommunityViewport || mobileChannelsOpen) && (
                <video key={activeSpace.banner_path ?? activeSpace.banner_url} src={activeSpace.banner_url}
                  autoPlay muted loop playsInline
                  preload="metadata"
                  disablePictureInPicture aria-hidden="true"
                  className="community-server-banner-image community-server-banner-video"/>
              )}
            {activeSpace?.banner_url && activeSpaceBannerMediaKind === "image" && (
              <Image src={activeSpace.banner_url} alt="" fill unoptimized loading="eager"
                sizes="360px" className="community-server-banner-image"/>
            )}
            {activeSpace?.banner_url && activeSpaceBannerMediaKind === "audio" && (
              <>
                <div className="community-server-banner-image community-server-audio-banner-visual absolute inset-0" aria-hidden="true"/>
                <audio ref={communityHeaderBannerAudioRef} src={activeSpace.banner_url} preload="none" loop
                  aria-label="Audio de portada de PeakScore Community" className="sr-only"
                  onPlay={() => setCommunityHeaderBannerAudioPlaying(true)}
                  onPause={() => setCommunityHeaderBannerAudioPlaying(false)}
                  onEnded={() => setCommunityHeaderBannerAudioPlaying(false)}/>
              </>
            )}

            <div className="community-server-banner-shade pointer-events-none absolute inset-0" aria-hidden="true"/>
            <div className="relative z-20 min-w-0 flex-1">
              {isFounder ? (
                <div className="community-server-menu-wrap relative min-w-0" ref={communityServerMenuRef}>
                  <div className="community-server-menu-trigger">
                    
                    {activeSpaceBannerMediaKind === "audio" && (
                      <button type="button"
                        className={"community-server-audio-toggle" + (communityHeaderBannerAudioPlaying ? " is-playing" : "")}
                        onClick={toggleCommunityHeaderBannerAudio}
                        aria-label={communityHeaderBannerAudioPlaying ? "Pausar audio de portada" : "Reproducir audio de portada"}
                        aria-pressed={communityHeaderBannerAudioPlaying}>
                        <Volume2 size={14}/>
                      </button>
                    )}
                    <button type="button" className="community-server-chevron-button"
                      onClick={() => setCommunityServerMenuOpen((open) => !open)}
                      aria-haspopup="menu" aria-controls="community-server-founder-menu"
                      aria-expanded={communityServerMenuOpen}
                      aria-label="Abrir configuración de PeakScore Community"
                      title="Configuración de la comunidad">
                      <ChevronDown size={18} strokeWidth={2.5}
                        className={"community-server-menu-chevron" + (communityServerMenuOpen ? " is-open" : "")}/>
                    </button>
                  </div>
                  {communityServerMenuOpen && (
                    <div id="community-server-founder-menu" className="community-server-menu" role="menu" aria-label="Configuración de PeakScore Community">
                      <div className="community-server-menu-heading">
                        <span>ADMINISTRAR COMUNIDAD</span>
                        <span className="community-server-menu-founder">FOUNDER</span>
                      </div>
                      <button type="button" role="menuitem" onClick={() => openFounderStudio("branding")}>
                        <Settings size={16}/><span><strong>Configuración de la comunidad</strong><small>Identidad, icono, portada, canales y seguridad</small></span>
                      </button>
                      <div className="community-server-menu-divider"/>
                      <button type="button" role="menuitem" onClick={() => openFounderStudio("channels", "create-channel")}>
                        <Plus size={16}/><span><strong>Crear canal</strong><small>Añadir un canal de texto</small></span>
                      </button>
                      <button type="button" role="menuitem" onClick={() => openFounderStudio("channels", "create-category")}>
                        <FolderPlus size={16}/><span><strong>Crear categoría</strong><small>Organizar los canales del servidor</small></span>
                      </button>
                      <div className="community-server-menu-divider"/>
                      <button type="button" role="menuitem" onClick={() => openFounderStudio("branding")}>
                        <Palette size={16}/><span><strong>Fondo e identidad</strong><small>Banner, colores y distintivo</small></span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="community-server-member-heading">
                  
                  {activeSpaceBannerMediaKind === "audio" && (
                    <button type="button"
                      className={"community-server-audio-toggle" + (communityHeaderBannerAudioPlaying ? " is-playing" : "")}
                      onClick={toggleCommunityHeaderBannerAudio}
                      aria-label={communityHeaderBannerAudioPlaying ? "Pausar audio de portada" : "Reproducir audio de portada"}
                      aria-pressed={communityHeaderBannerAudioPlaying}>
                      <Volume2 size={14}/>
                    </button>
                  )}
                </div>
              )}
              {activeSpace?.space_type === "preicfes" && activeSpace.verification_status !== "verified" && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {activeSpace.verification_status === "pending" ? (
                    <span className="community-verification-pending"><ShieldCheck size={12}/> Solicitud en revisión</span>
                  ) : (
                    <button type="button" disabled={verificationRequestBusy}
                      onClick={() => void requestCommunityVerification()}
                      className="community-verification-request">
                      <ShieldCheck size={12}/> {verificationRequestBusy ? "Enviando…" : "Solicitar verificación"}
                    </button>
                  )}
                  {verificationFeedback && <span role="status" className="community-verification-feedback">{verificationFeedback}</span>}
                </div>
              )}
            </div>
          </div>

          <nav className="community-channel-list" aria-label="Canales de PeakScore">
            {groupedChannels.map((group) => (
              <section key={group.category} className="community-nav-section">
                <div className="community-nav-heading-row">
                  <h2 className="community-nav-heading">{CATEGORY_LABELS[group.category] ?? group.category}</h2>
                  <span className="community-nav-count">{group.channels.length}</span>
                </div>
                {group.channels.map((channel) => {
                  const Icon = channel.channel_type === "voice"
                    ? Volume2
                    : channel.channel_type === "stage"
                      ? Podcast
                      : CHANNEL_ICON_KEYS[channel.icon_key ?? ""] ?? CHANNEL_ICONS[channel.slug] ?? Hash;
                  const active = channel.id === activeChannelId;
                  const hasUnreadMessages = (unreadCounts[channel.id] ?? 0) > 0;
                  return (
                    <div className="community-channel-entry" key={channel.id}>
                    <div className="community-channel-row">
                      <button type="button"
                        onPointerEnter={() => {
                          if (channel.channel_type === "voice" || channel.channel_type === "stage") {
                            void loadCommunityMeetingRoom();
                          }
                        }}
                        onPointerDown={() => {
                          if (!active && (channel.channel_type === "voice" || channel.channel_type === "stage")) {
                            primeMeetingEventSoundsForUserGesture();
                            void loadCommunityMeetingRoom();
                            prefetchMeetingJoinToken(channel.id);
                          }
                        }}
                        onFocus={() => {
                          if (channel.channel_type === "voice" || channel.channel_type === "stage") {
                            void loadCommunityMeetingRoom();
                          }
                        }}
                        onClick={() => void selectChannel(channel)}
                        aria-current={active ? "page" : undefined}
                        className={"community-nav-item community-channel-link " + (active ? "community-nav-active" : "") + (hasUnreadMessages ? " community-channel-has-unread" : "")}>
                        {channel.is_private ? (
                          <span className="community-private-channel-glyph" aria-label="Canal privado" title="Canal privado">
                            {channel.channel_type === "voice"
                              ? <Volume2 size={17}/>
                              : channel.channel_type === "stage"
                                ? <Podcast size={17}/>
                                : <span className="community-private-channel-hash" aria-hidden="true">#</span>}
                            <LockKeyhole className={"community-private-channel-lock" + ((channel.slug === "sala-de-profesores" || channel.slug === "voz-de-profesores") ? " is-teacher-channel" : "")} size={9} aria-hidden="true"/>
                          </span>
                        ) : <Icon size={17} className="community-channel-glyph"/>}
                        <span className="community-channel-name min-w-0 flex-1 truncate">{channel.name}</span>
                        {channel.is_read_only && <ShieldCheck size={13} className="community-channel-readonly" aria-label="Solo lectura"/>}
                        {(unreadCounts[channel.id] ?? 0) > 0 && (
                          <span className="community-unread-count" aria-label={unreadCounts[channel.id] + " mensajes sin leer"}>
                            {unreadCounts[channel.id] > 99 ? "99+" : unreadCounts[channel.id]}
                          </span>
                        )}
                      </button>
                      {isFounder && (
                        <button type="button" className="community-channel-settings-button"
                          aria-label={"Ajustes del canal " + channel.name} title={"Ajustes del canal " + channel.name}
                          onClick={() => openFounderStudio("channels", null, channel.id)}>
                          <Settings2 size={14}/>
                        </button>
                      )}
                    </div>
                    {(channel.channel_type === "voice" || channel.channel_type === "stage") && (() => {
                      const voiceParticipants = voiceParticipantsByChannel[channel.id] ?? [];
                      if (voiceParticipants.length === 0) return null;
                      const visibleVoiceParticipants = voiceParticipants.slice(0, 8);
                      const overflowCount = Math.max(0, voiceParticipants.length - visibleVoiceParticipants.length);
                      return (
                        <div className="community-voice-channel-roster" aria-label={"Conectados a " + channel.name}>
                          {visibleVoiceParticipants.map((voiceParticipant) => {
                            const isSelf = voiceParticipant.userId === userId;
                            const member = isSelf ? null : communityMembersById.get(voiceParticipant.userId);
                            const displayName = isSelf ? ownCommunityDisplayName : member?.full_name ?? "Miembro";
                            const avatarUrl = isSelf
                              ? ownCommunityAvatarUrl || DEFAULT_COMMUNITY_AVATAR
                              : member?.avatar_url || DEFAULT_COMMUNITY_AVATAR;
                            return (
                              <button
                                type="button"
                                key={voiceParticipant.userId}
                                className="community-voice-channel-participant"
                                onClick={() => requestOpenCommunityProfile(voiceParticipant.userId)}
                                title={displayName}
                                aria-label={"Abrir perfil de " + displayName + ", conectado a la llamada"}
                              >
                                <span className="community-voice-channel-avatar">
                                  <Image src={avatarUrl} alt="" width={22} height={22} unoptimized/>
                                </span>
                                <span className="community-voice-channel-participant-name">{displayName}</span>
                                <i aria-label="Conectado"/>
                              </button>
                            );
                          })}
                          {overflowCount > 0 && (
                            <div className="community-voice-channel-overflow">
                              <Users size={12}/>
                              <span>+{overflowCount} conectados a la llamada</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    </div>
                  );
                })}
              </section>
            ))}
          </nav>

          
          
        </aside>

        <section
          className="community-chat-column"
          style={isMeetingChannel && isMobileCommunityViewport ? {
            position: "fixed",
            inset: 0,
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            width: "100vw",
            minWidth: 0,
            maxWidth: "100vw",
            height: "100dvh",
            minHeight: 0,
            maxHeight: "100dvh",
            margin: 0,
          } : undefined}
        >
          <header className="community-chat-header">
            <div className="community-chat-title">
              <button type="button"
                className="community-mobile-menu"
                aria-label={mobileChannelsOpen ? "Cerrar menú de canales" : "Volver a canales"}
                aria-controls="community-channel-drawer"
                aria-expanded={mobileChannelsOpen}
                onClick={() => { setMemberListOpen(false); setMobileChannelsOpen(true); }}>
                <ArrowLeft size={19}/>
              </button>
              {activeChannel?.is_private ? (
                <span className="community-chat-private-channel-glyph" aria-label="Canal privado">
                  {activeChannel.channel_type === "voice"
                    ? <Volume2 size={21}/>
                    : activeChannel.channel_type === "stage"
                      ? <Podcast size={21}/>
                      : <Hash size={21}/>}
                  <LockKeyhole size={10}/>
                </span>
              ) : activeChannel?.channel_type === "voice"
                ? <Volume2 size={21} className="community-chat-hash"/>
                : activeChannel?.channel_type === "stage"
                  ? <Podcast size={21} className="community-chat-hash"/>
                  : <Hash size={21} className="community-chat-hash"/>}
              <h1>{activeChannel?.name ?? "Comunidad"}</h1>
              {activeChannel?.is_read_only && <ShieldCheck size={14} className="community-channel-readonly"/>}
            </div>
            {!isMeetingChannel && <div className="community-chat-header-actions">
              <div
                ref={searchControlRef}
                className={"community-search-control " + (searchOpen ? "community-search-control-open" : "") + (search.trim() ? " community-search-has-query" : "")}
                data-state={searchOpen ? "open" : "closed"}
              >
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="community-chat-tool community-search-trigger"
                  aria-label={search.trim() ? "Reabrir búsqueda activa" : "Abrir búsqueda"}
                  aria-expanded={searchOpen}
                  title={search.trim() ? "Reabrir búsqueda" : "Buscar mensajes"}
                  tabIndex={searchOpen ? -1 : 0}
                >
                  <Search size={19}/>
                </button>
                <Search size={18} className="community-search-control-icon" aria-hidden="true"/>
                <input
                  ref={searchInputRef}
                  tabIndex={searchOpen ? 0 : -1}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar en este canal"
                  aria-label="Buscar mensajes en este canal"
                  className="community-search-input"
                />
                <button
                  type="button"
                  className="community-search-close"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Guardar y cerrar búsqueda"
                  title="Cerrar búsqueda"
                  tabIndex={searchOpen ? 0 : -1}
                >
                  <X size={16}/>
                </button>
              </div>
              {isFounder && (
                <button
                  type="button"
                  className="community-chat-tool community-chat-bot-commands"
                  onClick={() => {
                    setComposerDraftNow("/miguel help");
                    composerRef.current?.focus();
                  }}
                  aria-label="Abrir comandos de MIGUEL y bots"
                  title="MIGUEL · Comandos y estado de bots · Solo Founder"
                >
                  <Bot size={18}/>
                </button>
              )}
              <button type="button"
                className={"community-chat-tool community-member-toggle community-mobile-member-shortcut " + (memberListOpen ? "community-chat-tool-active" : "")}
                onClick={() => {
                  void playMeetingEventSound("interface-click");
                  if (!memberListOpen) setMobileMembersMounted(true);
                  setMemberListOpen((value) => !value);
                }}
                aria-label={memberListOpen ? "Ocultar lista de miembros" : "Mostrar lista de miembros"}
                aria-controls="community-member-sidebar" aria-pressed={memberListOpen} title="Miembros">
                <Users size={19} strokeWidth={2.2}/>
              </button>
            </div>}
            {isMeetingChannel && meetingJoinCompleted && (
              <div ref={meetingMobileHeaderActionsRef} className="community-chat-header-actions community-meeting-mobile-header-actions" aria-label="Controles de la llamada">
                <button
                  type="button"
                  data-meeting-panel="participants"
                  onClick={() => meetingMobilePanelActionsRef.current?.toggleParticipants()}
                  aria-label="Mostrar participantes"
                  aria-expanded="false"
                  title="Participantes"
                >
                  <Users size={19} strokeWidth={2.2}/>
                </button>
                <button
                  type="button"
                  data-meeting-panel="chat"
                  onClick={() => meetingMobilePanelActionsRef.current?.toggleChat()}
                  aria-label="Abrir chat de la reunión"
                  aria-expanded="false"
                  title="Chat"
                >
                  <MessageCircle size={19}/>
                </button>
              </div>
            )}
          </header>


          <div className="community-channel-body">
          {!isMeetingChannel && meetingJoinError && /internet|conexión|conexión a la sala/i.test(meetingJoinError) && (
            <div className="community-meeting-network-notice" role="alert" aria-live="polite">
              <span>{meetingJoinError}</span>
              <div>
                {joinedMeetingChannel && (
                  <button type="button" onClick={() => { setMeetingJoinError(""); void selectChannel(joinedMeetingChannel); }}>
                    Volver a la sala
                  </button>
                )}
                <button type="button" aria-label="Cerrar aviso de conexión" onClick={() => setMeetingJoinError("")}>×</button>
              </div>
            </div>
          )}
          {isMeetingChannel ? (
            <div className="community-voice-channel-shell">
              <section
                className={"community-voice-lobby community-voice-channel-background" + (activeChannel?.channel_type === "stage" ? " is-stage" : "")}
                aria-labelledby={!meetingJoinCompleted ? "community-voice-lobby-title" : undefined}
                aria-hidden={meetingJoinCompleted || undefined}
              >
                <CommunityVoiceLiquidBackground />
                {!meetingJoinCompleted && (
                  <div className="community-voice-lobby-center">
                    <h2 id="community-voice-lobby-title">{activeChannel?.name ?? "Sala de voz"}</h2>
                    <button
                      type="button"
                      className={"community-voice-lobby-join" + (meetingJoinRequested ? " is-loading" : "")}
                      disabled={meetingJoinRequested}
                      aria-busy={meetingJoinRequested}
                      onPointerEnter={() => {
                        void loadCommunityMeetingRoom();
                        if (activeChannel?.id) prefetchMeetingJoinToken(activeChannel.id);
                      }}
                      onFocus={() => {
                        void loadCommunityMeetingRoom();
                        if (activeChannel?.id) prefetchMeetingJoinToken(activeChannel.id);
                      }}
                      onClick={() => {
                        if (meetingJoinRequested) return;
                        setMeetingJoinError("");
                        // Warm the community directory before a user can swipe
                        // from the call stage to the right-hand members page.
                        setMobileMembersMounted(true);
                        if (!activeChannel) return;
                        setJoinedMeetingChannel(activeChannel);
                        setMeetingJoinRequested(true);
                        primeMeetingEventSoundsForUserGesture("member-join");
                        void playMeetingEventSound("member-join");
                      }}>
                      <span>{activeChannel?.channel_type === "stage" ? "Entrar al escenario" : "Unirse al canal de voz"}</span>

                    </button>
                    {meetingJoinError && <p className="community-voice-lobby-error" role="alert">{meetingJoinError}</p>}
                    <div className="community-voice-lobby-device-status" aria-label="Estado inicial de los dispositivos">
                      <span><MicOff size={14}/> Micrófono apagado</span>
                      <i aria-hidden="true"/>
                      <span><CameraOff size={14}/> Cámara apagada</span>
                    </div>
                  </div>
                )}
              </section>

            </div>
          ) : (
            <>
          <div ref={feedScrollRef} onScroll={handleFeedScroll} className={"community-chat-scroll" + (editingMessageId ? " is-editing-message" : "")}>
            <div className="community-chat-messages">

              {error && <p role="alert" className={"community-chat-error" + (error === COMMUNITY_OFFLINE_MESSAGE ? " is-network-offline" : "")}>{error}</p>}

              {visibleMessages.length === 0 ? (
                messageHistoryLoading ? (
                  <div className="community-chat-history-loading" role="status" aria-live="polite" aria-label="Cargando mensajes">
                    <span className="community-chat-history-loading-line is-wide"/>
                    <span className="community-chat-history-loading-line"/>
                    <span className="community-chat-history-loading-line is-short"/>
                  </div>
                ) : (
                  <div className="community-chat-welcome">
                    <div className="community-chat-welcome-icon"><Hash size={30}/></div>
                    <h2>{search ? "No se encontraron mensajes" : "¡Bienvenido a #" + (activeChannel?.name ?? "comunidad") + "!"}</h2>
                  </div>
                )
              ) : (
                // eslint-disable-next-line react-hooks/refs -- this render callback builds message JSX; ref reads remain inside event handlers/effects.
                visibleMessages.map((message, index) => {
                    const repliedMessage = message.reply_to_message_id
                    ? messageById.get(message.reply_to_message_id) ?? null
                    : null;
                  const currentDate = new Date(message.created_at);
                  const currentDay = currentDate.toDateString();
                  const previousMessage = index > 0 ? visibleMessages[index - 1] : null;
                  const previousDay = previousMessage
                    ? new Date(previousMessage.created_at).toDateString()
                    : null;
                  const groupedWithPrevious = Boolean(
                    previousMessage
                    && previousMessage.author_id === message.author_id
                    && previousDay === currentDay
                    && currentDate.getTime() - new Date(previousMessage.created_at).getTime() <= 5 * 60 * 1000,
                  );
                  return (
                    <div key={message.id}>
                      {(index === 0 || currentDay !== previousDay) && (
                        <div className="community-date-divider"><span>{dayLabel(message.created_at)}</span></div>
                      )}
                      <article id={"post-" + message.id}
                        onMouseEnter={(event) => {
                          // Hover is a local visual affordance. Do not set React
                          // state on the 8k-line community page for every message.
                          const actions = event.currentTarget.querySelector<HTMLElement>(".community-chat-message-actions");
                          const previousActions = hoveredMessageActionsRef.current;
                          if (previousActions && previousActions !== actions) {
                            previousActions.classList.remove("is-actions-visible");
                          }
                          hoveredMessageActionsRef.current = actions;
                          actions?.classList.add("is-actions-visible");

                          if (messageMenuFor && messageMenuFor !== message.id) {
                            setMessageMenuFor(null);
                            setMessageMenuPlacement(null);
                          }
                          if (reactionPickerFor && reactionPickerFor !== message.id) {
                            setReactionPickerFor(null);
                            setReactionPickerPlacement(null);
                          }
                        }}
                        onMouseLeave={(event) => {
                          const actions = event.currentTarget.querySelector<HTMLElement>(".community-chat-message-actions");
                          if (messageMenuFor !== message.id && reactionPickerFor !== message.id) {
                            actions?.classList.remove("is-actions-visible");
                          }
                          if (hoveredMessageActionsRef.current === actions) {
                            hoveredMessageActionsRef.current = null;
                          }
                        }}
                        className={"community-chat-message group " + (message.isBotMessage ? "community-chat-message-bot" : "") + (message.isBotMessage && (message.botKey === "rafael" || message.botKey === "keruv") ? " community-chat-message-bot-normal" : "") + (message.isBotMessage && message.botKey === "rafael" && message.commandKey?.startsWith("warning_") ? " community-chat-message-rafael-warning" : "") + (groupedWithPrevious ? " community-chat-message-grouped" : "") + (message.pending ? " community-chat-message-pending" : "") + ((userId && communityMessageMentionsUser(message.body, userId)) || /@everyone\b/i.test(message.body) ? " community-chat-message-mentioned" : "") + (editingMessageId === message.id ? " is-message-editing" : "") + (index === visibleMessages.length - 1 ? " community-chat-message-last" : "")}>
                        <div className="community-chat-avatar-column">
                          {groupedWithPrevious ? null : (
                            <div className="community-chat-avatar-wrap">
                              <button type="button" className="community-chat-avatar-trigger"
                                disabled={!message.author}
                                onClick={() => message.author && requestOpenCommunityProfile(message.author.id)}
                                aria-label={message.author ? "Abrir perfil de " + message.author.full_name : "Perfil de miembro"}>
                                <span className="community-avatar community-chat-avatar">
                                  {message.author?.avatar_url
                                    ? <Image src={message.author.avatar_url} alt="" width={40} height={40} unoptimized className="h-full w-full object-cover"/>
                                    : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={40} height={40} unoptimized className="h-full w-full object-cover"/>}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="community-chat-message-content">
                          {!groupedWithPrevious && (
                            <div className="community-chat-message-meta">
                              {message.author ? (
                                <>
                                  <button type="button"
                                    onClick={() => requestOpenCommunityProfile(message.author!.id)}
                                    className="community-chat-author-link">
                                    <CommunityStaticName
                                      tag="span"
                                      value={message.author.full_name}
                                      className={"ps-community-name-render community-chat-author community-chat-name-render is-name-style-" + (message.author.display_name_style ?? "classic")}
                                    />
                                  </button>
                                </>
                              ) : <span className="community-chat-author">Estudiante</span>}
                              {message.isBotMessage && (
                                <span className="community-chat-bot-app-badge" aria-label="Aplicación verificada">
                                  <Check size={10}/> APP
                                </span>
                              )}
                              {getPrimaryCommunityChatRoles(message.author?.roles ?? [], Boolean(message.isBotMessage)).map((role) => {
                                const roleDescriptions: Record<string, { short: string; detail: string }> = {
                                  fundador: {
                                    short: "Propietario de PeakScore. Tiene el control y la responsabilidad general de la comunidad.",
                                    detail: "El Founder define la dirección de la comunidad, administra su configuración y conserva la autoridad máxima sobre los roles y espacios.",
                                  },
                                  administrador: {
                                    short: "Administra la comunidad y ayuda a mantenerla segura y organizada.",
                                    detail: "Puede gestionar la convivencia y ejecutar las acciones administrativas que permite su nivel de acceso.",
                                  },
                                  moderador: {
                                    short: "Ayuda a mantener el orden y hacer cumplir las normas de la comunidad.",
                                    detail: "Apoya la moderación de conversaciones y espacios para que la comunidad sea segura y respetuosa.",
                                  },
                                  profesor: {
                                    short: "Profesor y creador de contenido educativo de PeakScore.",
                                    detail: "Comparte conocimientos, orienta a los estudiantes y puede participar en las aulas y actividades educativas.",
                                  },
                                  docente: {
                                    short: "Profesor y creador de contenido educativo de PeakScore.",
                                    detail: "Comparte conocimientos, orienta a los estudiantes y puede participar en las aulas y actividades educativas.",
                                  },
                                  miembro: {
                                    short: "Miembro de la comunidad PeakScore.",
                                    detail: "Forma parte de PeakScore y puede participar en los espacios y conversaciones disponibles según sus permisos.",
                                  },
                                };
                                const description = roleDescriptions[role.role_key] ?? {
                                  short: "Rol personalizado de la comunidad PeakScore.",
                                  detail: "Este rol forma parte de la configuración de la comunidad y sus permisos dependen de la administración.",
                                };
                                return (
                                  <details key={role.role_key} className="community-chat-role-popout">
                                    <summary
                                      className="community-chat-role-icon"
                                      aria-label={role.label + ". Ver información del rol"}
                                      onClick={(event) => {
                                        const popout = event.currentTarget.parentElement;
                                        if (!(popout instanceof HTMLDetailsElement)) return;
                                        window.requestAnimationFrame(() => {
                                          const card = popout.querySelector<HTMLElement>(".community-chat-role-card");
                                          if (!popout.open || !card) {
                                            popout.classList.remove("opens-up");
                                            card?.style.removeProperty("max-height");
                                            return;
                                          }
                                          const triggerRect = popout.getBoundingClientRect();
                                          const viewport = popout.closest<HTMLElement>(".community-chat-scroll");
                                          const viewportRect = viewport?.getBoundingClientRect();
                                          const upperEdge = Math.max(12, viewportRect?.top ?? 0);
                                          const lowerEdge = Math.min(window.innerHeight - 12, viewportRect?.bottom ?? window.innerHeight);
                                          const cardHeight = card.getBoundingClientRect().height;
                                          const spaceBelow = Math.max(0, lowerEdge - triggerRect.top - 12);
                                          const spaceAbove = Math.max(0, triggerRect.bottom - upperEdge - 12);
                                          const opensUp = spaceBelow < cardHeight && spaceAbove > spaceBelow;
                                          const availableSpace = opensUp ? spaceAbove : spaceBelow;
                                          card.style.maxHeight = Math.max(120, availableSpace) + "px";
                                          popout.classList.toggle("opens-up", opensUp);
                                        });
                                      }}
                                    >
                                      <Image
                                        src={message.isBotMessage && role.role_key === "bot"
                                          ? getCommunityBotRoleIcon(message.author?.id, message.author?.avatar_url)
                                          : COMMUNITY_ROLE_ICON_PATHS[role.role_key] ?? COMMUNITY_ROLE_ICON_PATHS.miembro}
                                        alt=""
                                        aria-hidden="true"
                                        width={20}
                                        height={20}
                                        unoptimized
                                        className="community-chat-role-icon-image"
                                      />
                                      <span className="community-chat-role-tooltip" role="tooltip">{role.label}</span>
                                    </summary>
                                    <div className="community-chat-role-card" role="dialog" aria-label={"Información del rol " + role.label}>
                                      <div className="community-chat-role-card-heading">
                                        <Image
                                          src={message.isBotMessage && role.role_key === "bot"
                                          ? getCommunityBotRoleIcon(message.author?.id, message.author?.avatar_url)
                                          : COMMUNITY_ROLE_ICON_PATHS[role.role_key] ?? COMMUNITY_ROLE_ICON_PATHS.miembro}
                                          alt=""
                                          aria-hidden="true"
                                          width={48}
                                          height={48}
                                          unoptimized
                                        />
                                        <div>
                                          <strong>{role.label}</strong>
                                          <p>{description.short}</p>
                                        </div>
                                      </div>
                                      <details className="community-chat-role-more">
                                        <summary><span aria-hidden="true">⬡</span> Más información</summary>
                                        <p>{description.detail}</p>
                                      </details>
                                    </div>
                                  </details>
                                );
                              })}
                              <time dateTime={message.created_at}>{timeLabel(message.created_at)}</time>
                              {message.edited_at && <span className="community-chat-edited-label">(editado)</span>}
                            </div>
                          )}
                          {message.reply_to_message_id && (
                            <button type="button"
                              onClick={() => {
                                if (repliedMessage) document.getElementById("post-" + repliedMessage.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }}
                              className="community-chat-reply-reference">
                              <Reply size={13}/>
                              <span>Respuesta a <strong>{repliedMessage?.author?.full_name ?? "un mensaje anterior"}</strong>: {repliedMessage?.body ? communityComposerVisibleText(repliedMessage.body, mentionDisplayNames).slice(0, 110) : "Ver mensaje citado"}</span>
                            </button>
                          )}
                          {editingMessageId === message.id ? (
                            <form onSubmit={(event) => { event.preventDefault(); void saveMessageEdit(message); }}
                              className="community-chat-edit-form">
                              <div className="community-chat-edit-context">
                                <div className="community-chat-edit-context-heading">
                                  <span><Pencil size={12}/> EDITANDO MENSAJE</span>
                                  <time dateTime={message.created_at}>{timeLabel(message.created_at)}</time>
                                </div>
                                <div className="community-chat-edit-context-content">
                                  <span className="community-chat-edit-context-avatar">
                                    {message.author?.avatar_url
                                      ? <Image src={message.author.avatar_url} alt="" width={34} height={34} unoptimized/>
                                      : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={34} height={34} unoptimized/>}
                                  </span>
                                  <div className="community-chat-edit-context-copy">
                                    <strong>{message.author?.full_name ?? "Tu mensaje"}</strong>
                                    <p>{message.body ? renderMessageBody(message.body, userId, mentionDisplayNames) : "Mensaje sin texto"}</p>
                                    {message.attachment_url && <small><FileImage size={12}/> Imagen adjunta</small>}
                                  </div>
                                  {message.attachment_url && (
                                    <Image src={message.attachment_url} alt={message.attachment_alt ?? "Imagen del mensaje"}
                                      width={64} height={48} unoptimized className="community-chat-edit-context-attachment"/>
                                  )}
                                </div>
                              </div>
                              <textarea
                                id={"community-message-edit-" + message.id}
                                value={editingDraft}
                                onChange={(event) => setEditingDraft(event.target.value.slice(0, 2000))}
                                onKeyDown={(event) => {
                                  if (event.key === "Escape") {
                                    event.preventDefault();
                                    cancelEdit();
                                  } else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                                    event.preventDefault();
                                    void saveMessageEdit(message);
                                  }
                                }}
                                maxLength={2000}
                                rows={Math.min(6, Math.max(2, editingDraft.split("\n").length))}
                                aria-label="Editar mensaje"
                                className="community-chat-edit-input"
                              />
                              <div className="community-chat-edit-footer">
                                <span>Esc para cancelar · Enter para guardar</span>
                                <button type="button" onClick={cancelEdit} disabled={savingEdit}>Cancelar</button>
                                <button type="submit" disabled={!editingDraft.trim() || savingEdit || isCommunityInteractionBlocked}
                                  className="community-chat-edit-save">
                                  {savingEdit ? "Guardando..." : <><Check size={14}/> Guardar</>}
                                </button>
                              </div>
                            </form>
                          ) : (
                            message.isBotMessage && message.botKey !== "rafael" && message.botKey !== "keruv" && message.botMetadata?.title ? (
                              <section className={"community-chat-bot-embed is-" + (message.botMetadata.tone ?? "info")} aria-label={"Aviso de " + (message.author?.full_name ?? "guardián") + ": " + message.botMetadata.title}>
                                <div className="community-chat-bot-embed-topline">
                                  <span className="community-chat-bot-embed-kicker"><ShieldCheck size={13}/> REGISTRO DE {message.author?.full_name ?? "GUARDIÁN"}</span>
                                  <span className="community-chat-bot-embed-status"><Check size={11}/> VERIFICADO</span>
                                </div>
                                <h3 className="community-chat-bot-embed-title">{message.botMetadata.title}</h3>
                                {message.botMetadata.description && (
                                  <p className="community-chat-bot-embed-description">{message.botMetadata.description}</p>
                                )}
                                {!!message.botMetadata.fields?.length && (
                                  <dl className="community-chat-bot-embed-fields">
                                    {message.botMetadata.fields.map((field, fieldIndex) => (
                                      <div key={field.label + ":" + fieldIndex} className="community-chat-bot-embed-field">
                                        <dt>{field.label}</dt>
                                        <dd>{field.value}</dd>
                                      </div>
                                    ))}
                                  </dl>
                                )}
                                <footer className="community-chat-bot-embed-footer">
                                  <ShieldCheck size={12}/>
                                  <span>{message.botMetadata.footer ?? (message.author?.full_name ?? "GUARDIÁN") + " · PeakScore"}</span>
                                </footer>
                              </section>
                            ) : (
                              message.body && !communityPollsByMessageId[message.id] && <p className="community-chat-message-body">{renderMessageBody(
                                message.isBotMessage && message.botKey === "rafael"
                                  ? (message.botMetadata?.description ?? message.body)
                                  : message.body,
                                userId,
                                mentionDisplayNames,
                              )}</p>
                            )
                          )}
                          {message.attachment_url && (
                            <button
                              type="button"
                              className="community-chat-attachment-link"
                              onClick={() => setAttachmentPreview({
                                url: message.attachment_url!,
                                alt: message.attachment_alt ?? "Imagen adjunta al mensaje",
                              })}
                              aria-label="Ampliar imagen adjunta"
                              title="Ver imagen"
                            >
                              <Image src={message.attachment_url} alt={message.attachment_alt ?? "Imagen adjunta al mensaje"}
                                width={720} height={540} unoptimized className="community-chat-attachment-image"/>
                            </button>
                          )}
                          {communityPollsByMessageId[message.id] && (() => {
                            const poll = communityPollsByMessageId[message.id];
                            const totalVotes = poll.total_voters ?? 0;
                            const hasVote = poll.viewer_option_indices.length > 0;
                            const showResults = (hasVote && !poll.allow_multiple)
                              || pollResultsVisibleByMessageId[message.id] === true;
                            const selectedOptions = pollSelectionsByMessageId[message.id] ?? poll.viewer_option_indices;
                            const voting = pollVotingByMessageId[message.id] === true;
                            return (
                              <section className="community-message-poll-card" aria-label={message.body || "Encuesta"}>
                                <header className="community-message-poll-header">
                                  <h3 className="community-message-poll-question">
                                    {renderMessageBody(message.body, userId, mentionDisplayNames)}
                                  </h3>
                                </header>
                                {showResults ? (
                                  <div className="community-message-poll-options community-message-poll-results" aria-live="polite">
                                    {poll.options.map((option, optionIndex) => {
                                      const votes = poll.vote_counts.find((item) => item.option_index === optionIndex)?.votes ?? 0;
                                      const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                                      const selected = poll.viewer_option_indices.includes(optionIndex);
                                      return (
                                        <div
                                          key={optionIndex}
                                          className={"community-message-poll-result" + (selected ? " is-selected" : "")}
                                        >
                                          <span className="community-message-poll-option-top">
                                            <span>{option}{selected && <em>Tu voto</em>}</span>
                                            <strong>{percentage}%</strong>
                                          </span>
                                          <span className="community-message-poll-progress">
                                            <i style={{ width: percentage + "%" }}/>
                                          </span>
                                          <small>{votes} {votes === 1 ? "voto" : "votos"}</small>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <>
                                    <p className="community-message-poll-prompt">Seleccionar una respuesta</p>
                                    <div className="community-message-poll-options">
                                      {poll.options.map((option, optionIndex) => {
                                        const selected = selectedOptions.includes(optionIndex);
                                        return (
                                          <button
                                            type="button"
                                            key={optionIndex}
                                            className={"community-message-poll-ballot-option" + (selected ? " is-selected" : "")}
                                            onClick={() => void toggleCommunityPollOption(poll, optionIndex)}
                                            disabled={voting || isCommunityInteractionBlocked}
                                            aria-pressed={selected}
                                          >
                                            <span>{option}</span>
                                            <i className="community-message-poll-radio" aria-hidden="true"/>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </>
                                )}
                                {(showResults ? (!hasVote || poll.allow_multiple) : true) && (
                                  <footer className="community-message-poll-footer">
                                    <div className="community-message-poll-actions">
                                    {showResults && hasVote && poll.allow_multiple && (
                                      <button
                                        type="button"
                                        className="community-message-poll-action"
                                        onClick={() => setPollResultsVisibleByMessageId((current) => ({ ...current, [message.id]: false }))}
                                        disabled={voting}
                                      >
                                        Volver al voto
                                      </button>
                                    )}
                                    {showResults && !hasVote && (
                                      <button
                                        type="button"
                                        className="community-message-poll-action"
                                        onClick={() => setPollResultsVisibleByMessageId((current) => ({ ...current, [message.id]: false }))}
                                      >
                                        Volver al voto
                                      </button>
                                    )}
                                    {!showResults && (
                                      <button
                                        type="button"
                                        className="community-message-poll-action"
                                        onClick={() => setPollResultsVisibleByMessageId((current) => ({ ...current, [message.id]: true }))}
                                      >
                                        Mostrar resultados
                                      </button>
                                    )}
                                    </div>
                                  </footer>
                                )}
                              </section>
                            );
                          })()}

                          <div className="community-chat-reactions">
                            {Object.entries(message.reaction_counts).map(([emoji, count]) => (
                              <button type="button" key={emoji}
                                disabled={isCommunityInteractionBlocked}
                                onClick={() => void toggleReaction(message, emoji)}
                                className={"community-chat-reaction-chip " + (message.viewer_reactions.includes(emoji) ? "community-chat-reaction-chip-active" : "")}
                                aria-pressed={message.viewer_reactions.includes(emoji)}
                                aria-label={emoji + " " + count + " reacciones"}>
                                <span>{emoji}</span><span>{count}</span>
                              </button>
                            ))}
                          </div>

                          <div className={
                            "community-chat-message-actions"
                            + (messageMenuFor === message.id || reactionPickerFor === message.id ? " is-actions-visible" : "")
                            + (messageMenuFor === message.id ? " is-menu-open" : "")
                          }>
                            <div className="community-chat-reaction-picker-anchor community-chat-reaction-action-anchor">
                              <button
                                type="button"
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                  if (reactionPickerFor === message.id) {
                                    setReactionPickerFor(null);
                                    setReactionPickerPlacement(null);
                                      return;
                                  }
                                  const rect = event.currentTarget.getBoundingClientRect();
                                  const pickerWidth = 264;
                                  const pickerHeight = 180;
                                  const left = Math.max(12, Math.min(
                                    rect.right - pickerWidth,
                                    window.innerWidth - pickerWidth - 12,
                                  ));
                                  const preferredTop = rect.top - pickerHeight - 10;
                                  const top = preferredTop >= 12
                                    ? preferredTop
                                    : Math.min(rect.bottom + 10, window.innerHeight - pickerHeight - 12);
                                  setMessageMenuFor(null);
                                  setMessageMenuPlacement(null);
                                  setReactionPickerPlacement({ messageId: message.id, left, top: Math.max(12, top) });
                                  setReactionPickerFor(message.id);
                                }}
                                className="community-chat-action community-chat-reaction-action"
                                aria-label="Añadir reacción"
                                disabled={isCommunityInteractionBlocked}
                                aria-expanded={reactionPickerFor === message.id}
                                data-tooltip="Añadir reacción"
                              >
                                <SmilePlus size={15}/>
                              </button>
                              {reactionPickerFor === message.id
                                && reactionPickerPlacement?.messageId === message.id
                                && typeof document !== "undefined"
                                && createPortal(
                                  <div
                                    className="community-message-reaction-picker-portal"
                                    data-surface={appearanceSurfaceMode}
                                    role="dialog"
                                    aria-label="Reaccionar al mensaje"
                                    style={{ left: reactionPickerPlacement.left, top: reactionPickerPlacement.top }}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    <div className="community-message-reaction-picker-heading">
                                      <strong>Reacciones</strong>
                                      <button type="button" aria-label="Cerrar reacciones" onClick={() => {
                                        setReactionPickerFor(null);
                                        setReactionPickerPlacement(null);
                                      }}><X size={16}/></button>
                                    </div>
                                    <div className="community-message-reaction-grid">
                                      {CHAT_REACTIONS.map((emoji) => (
                                        <button type="button" key={emoji} disabled={isCommunityInteractionBlocked}
                                          onClick={() => {
                                            void toggleReaction(message, emoji);
                                            setReactionPickerFor(null);
                                            setReactionPickerPlacement(null);
                                          }}
                                          aria-label={"Reaccionar con " + emoji}>{emoji}</button>
                                      ))}
                                    </div>
                                  </div>,
                                  document.body,
                                )}
                            </div>
                            <div className={"community-message-more-wrap" + (messageMenuFor === message.id ? " is-menu-open" : "")}>
                              <button type="button"
                                id={"community-message-more-" + message.id}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={() => {
                                  if (messageMenuFor === message.id) {
                                    setMessageMenuFor(null);
                                    setMessageMenuPlacement(null);
                                    return;
                                  }
                                  const trigger = document.getElementById("community-message-more-" + message.id);
                                  const rect = trigger?.getBoundingClientRect();
                                  if (!rect) return;
                                  const menuWidth = 260;
                                  const menuHeight = message.author_id === userId ? 184 : 116;
                                  const viewportPadding = 12;
                                  const left = Math.max(viewportPadding, Math.min(
                                    rect.right - menuWidth,
                                    window.innerWidth - menuWidth - viewportPadding,
                                  ));
                                  const preferredTop = rect.top - menuHeight - 8;
                                  const top = preferredTop >= viewportPadding
                                    ? preferredTop
                                    : Math.min(rect.bottom + 8, window.innerHeight - menuHeight - viewportPadding);
                                  setReactionPickerFor(null);
                                  setReactionPickerPlacement(null);
                                  setMessageMenuPlacement({ messageId: message.id, left, top: Math.max(viewportPadding, top) });
                                  setMessageMenuFor(message.id);
                                }}
                                className={"community-chat-action community-message-more-trigger" + (messageMenuFor === message.id ? " is-open" : "")}
                                aria-label="Más opciones del mensaje" aria-haspopup="menu"
                                data-tooltip="Más opciones"
                                aria-expanded={messageMenuFor === message.id}>
                                <MoreHorizontal size={18}/>
                              </button>
                              {messageMenuFor === message.id
                                && messageMenuPlacement?.messageId === message.id
                                && typeof document !== "undefined"
                                && createPortal(
                                  <div
                                    className="community-message-context-menu-portal"
                                    data-surface={appearanceSurfaceMode}
                                    role="menu"
                                    aria-label="Opciones del mensaje"
                                    style={{ left: messageMenuPlacement.left, top: messageMenuPlacement.top }}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    <button type="button" role="menuitem" className="community-message-context-menu-item"
                                      onClick={() => { beginReply(message); setMessageMenuFor(null); setMessageMenuPlacement(null); }}>
                                      <Reply size={16}/><span>Responder</span>
                                    </button>
                                    <button type="button" role="menuitem" className="community-message-context-menu-item"
                                      onClick={() => void copyMessageText(message)} aria-live="polite">
                                      {copyFeedbackFor?.messageId === message.id && copyFeedbackFor.status === "copied"
                                        ? <><Check size={16}/><span>¡Texto copiado!</span></>
                                        : copyFeedbackFor?.messageId === message.id && copyFeedbackFor.status === "failed"
                                          ? <><Copy size={16}/><span>No se pudo copiar</span></>
                                          : <><Copy size={16}/><span>Copiar texto</span></>}
                                    </button>
                                    {message.author_id === userId && (
                                      <>
                                        <div className="community-message-menu-divider"/>
                                        <button type="button" role="menuitem" className="community-message-context-menu-item"
                                          disabled={isCommunityInteractionBlocked}
                                          onClick={() => {
                                            beginEdit(message);
                                            setMessageMenuFor(null);
                                            setMessageMenuPlacement(null);
                                          }}>
                                          <Pencil size={16}/><span>Editar mensaje</span>
                                        </button>
                                        <button type="button" role="menuitem" className="community-message-context-menu-item is-danger"
                                          onClick={(event) => {
                                            setMessageMenuFor(null);
                                            setMessageMenuPlacement(null);
                                            setDeleteMessageError("");
                                            if (event.shiftKey) {
                                              setDeletingMessage(true);
                                              void deleteMessage(message).then((deleted) => {
                                                setDeletingMessage(false);
                                                if (!deleted) setMessageToDelete(message);
                                              });
                                              return;
                                            }
                                            setMessageToDelete(message);
                                          }}>
                                          <Trash2 size={16}/><span>Eliminar mensaje</span>
                                        </button>
                                      </>
                                    )}
                                  </div>,
                                  document.body,
                                )}
                            </div>
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })
              )}
              <div className="community-chat-scroll-anchor" aria-hidden="true"/>
            </div>
          </div>

          {activeChannelTypingUsers.length > 0 && (
            <div className="community-chat-typing-indicator" role="status" aria-live="polite">
              <span className="community-chat-typing-dots" aria-hidden="true">
                <i/><i/><i/>
              </span>
              <span>
                {activeChannelTypingUsers.length === 1
                  ? <><strong>{activeChannelTypingUsers[0].name}</strong> está escribiendo...</>
                  : activeChannelTypingUsers.length === 2
                    ? <><strong>{activeChannelTypingUsers[0].name}</strong> y <strong>{activeChannelTypingUsers[1].name}</strong> están escribiendo...</>
                    : <><strong>{activeChannelTypingUsers[0].name}</strong>, <strong>{activeChannelTypingUsers[1].name}</strong> y <strong>{activeChannelTypingUsers[2].name}</strong>{activeChannelTypingUsers.length > 3 ? " y " + (activeChannelTypingUsers.length - 3) + " más" : ""} están escribiendo...</>}
              </span>
            </div>
          )}
          <div className={"community-chat-composer-wrap" + (isCommunityInteractionBlocked ? " community-chat-composer-wrap-muted" : "")}>
            {isCommunityInteractionBlocked && communityWriteHoldExpiresAt && (
              <section className="community-chat-timeout-note" role="status" aria-live="polite"
                aria-label={isCommunityMiguelUrgentHeld ? "Contención urgente de MIGUEL activa" : isCommunityRaidHeld ? "Protección temporal de seguridad activa" : "Silencio temporal activo"}>
                <div className="community-chat-timeout-main">
                  <div className="community-chat-timeout-copy">
                    <strong>{isCommunityMiguelUrgentHeld ? "Contención urgente de MIGUEL" : isCommunityRaidHeld ? "Protección temporal de MIGUEL" : "Silencio temporal"}</strong>
                    <p>{isCommunityMiguelUrgentHeld
                      ? (communityMiguelUrgentHoldReason || "RAFAEL clasificó una señal grave de seguridad.") + " MIGUEL pausó temporalmente tu participación en PeakScore Community. Las aulas PreICFES no están afectadas; no es un baneo permanente."
                      : isCommunityRaidHeld
                        ? "Se detectó una llegada inusual de cuentas nuevas. Para proteger el espacio, la participación de cuentas recién creadas está pausada temporalmente. No es un baneo y puedes seguir leyendo."
                        : "Tu participación está pausada: no puedes enviar mensajes, responder ni reaccionar mientras esta medida esté activa."}</p>
                  </div>
                  <div className="community-chat-timeout-clock">
                    <small>TIEMPO RESTANTE</small>
                    <b className="community-chat-timeout-countdown" aria-label={"Tiempo restante " + formatCommunityTimeoutCountdown(communityWriteHoldRemainingSeconds)}>
                      {formatCommunityTimeoutCountdown(communityWriteHoldRemainingSeconds)}
                    </b>
                  </div>
                </div>
                <div className="community-chat-timeout-footer">
                  <span className="community-chat-timeout-expiry">
                    <small>FINALIZA</small>
                    <time dateTime={communityWriteHoldExpiresAt}>
                      {new Date(communityWriteHoldExpiresAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}
                    </time>
                  </span>
                  <span className="community-chat-timeout-readonly">Puedes seguir leyendo</span>
                </div>
              </section>
            )}
            {activeChannel?.is_read_only && !isStaffOnlyWriteChannel && (
              <p className="community-chat-readonly-note">Este canal es de solo lectura.</p>
            )}
            {replyingTo && (
              <div className="community-chat-composer-replying" role="status" aria-label={"Respondiendo a " + (replyingTo.author?.full_name ?? "Estudiante")}>
                <span className="community-chat-reply-preview-accent" aria-hidden="true"/>
                <span className="community-chat-reply-preview-avatar">
                  {replyingTo.author?.avatar_url
                    ? <Image src={replyingTo.author.avatar_url} alt="" width={34} height={34} unoptimized/>
                    : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={34} height={34} unoptimized/>}
                </span>
                <div className="community-chat-reply-preview-content">
                  <div className="community-chat-reply-preview-heading">
                    <span><Reply size={12}/> RESPONDIENDO A</span>
                    <strong>{replyingTo.author?.full_name ?? "Estudiante"}</strong>
                    <time dateTime={replyingTo.created_at}>{timeLabel(replyingTo.created_at)}</time>
                  </div>
                  <p>{replyingTo.body
                    ? renderMessageBody(replyingTo.body, userId, mentionDisplayNames)
                    : replyingTo.attachment_url ? "Imagen adjunta" : "Mensaje"}
                  </p>
                  {replyingTo.attachment_url && <small><FileImage size={12}/> Incluye una imagen adjunta</small>}
                </div>
                {replyingTo.attachment_url && (
                  <Image src={replyingTo.attachment_url} alt={replyingTo.attachment_alt ?? "Imagen del mensaje original"}
                    width={54} height={42} unoptimized className="community-chat-reply-preview-attachment"/>
                )}
                <button type="button" className="community-chat-reply-preview-close"
                  onClick={() => setReplyingTo(null)} aria-label="Cancelar respuesta"><X size={15}/></button>
              </div>
            )}
            {mentionSearchQuery !== null && mentionPickerSuggestions.length > 0 && (
              <div className="community-chat-mention-suggestions" role="listbox" aria-label="Personas y avisos para mencionar">
                {mentionPickerSuggestions.map((member, index) => (
                  <button type="button" key={member.user_id}
                    role="option" aria-selected={index === mentionActiveIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setMentionActiveIndex(index)}
                    onClick={() => insertMention(member)}
                    className={"community-chat-mention-option " + (index === mentionActiveIndex ? "community-chat-mention-option-active" : "") + (member.mention_kind === "everyone" ? " community-chat-mention-option-everyone" : "")}>
                    {member.mention_kind !== "everyone" && (
                      <span className="community-chat-mention-avatar">
                        {member.avatar_url
                          ? <Image src={member.avatar_url} alt="" width={28} height={28} unoptimized className="h-full w-full object-cover"/>
                          : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={28} height={28} unoptimized className="h-full w-full object-cover"/>}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <strong>{member.mention_kind === "everyone" ? "@everyone" : member.full_name}</strong>
                      {member.mention_kind !== "everyone" && (
                        <small>{member.status_text || "Miembro de la comunidad"}</small>
                      )}
                    </span>
                    <span className="community-chat-mention-insert">{member.mention_kind === "everyone" ? "Todos" : "@"}</span>
                  </button>
                ))}
              </div>
            )}
            {canAttachCommunityImages && attachmentFile && (
              <div className="community-chat-file-pending has-image-preview">
                <div className="community-chat-file-pending-media">
                  {attachmentPreviewUrl && (
                    <Image
                      src={attachmentPreviewUrl}
                      alt="Vista previa de la imagen adjunta"
                      width={960}
                      height={640}
                      unoptimized
                      className="community-chat-file-pending-image"
                    />
                  )}
                </div>
                <button type="button" onClick={() => setAttachmentFile(null)} aria-label="Quitar imagen adjunta">
                  <X size={16}/>
                </button>
              </div>
            )}
            {canWriteActiveChannel ? (
            <form onSubmit={(event) => void sendMessage(event)} className="community-chat-composer"
              onDragOver={(event) => {
                if (canAttachCommunityImages && !isCommunityInteractionBlocked) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (isCommunityInteractionBlocked || !canAttachCommunityImages) return;
                const dropped = event.dataTransfer.files?.[0];
                const imageTypes = ["image/png", "image/jpeg", "image/webp"];
                if (dropped && !imageTypes.includes(dropped.type)) {
                  setError("Ese formato no se puede adjuntar. Elige una imagen PNG, JPG o WebP.");
                } else if (dropped && dropped.size > 5 * 1024 * 1024) {
                  setError("Esta imagen pesa demasiado para el chat. Prueba con una versión más ligera.");
                } else if (dropped) {
                  setAttachmentFile(dropped);
                  setError("");
                }
              }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Seleccionar imagen"
                disabled={!canAttachCommunityImages || isCommunityInteractionBlocked}
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (!canAttachCommunityImages) {
                    setAttachmentFile(null);
                    event.target.value = "";
                    return;
                  }
                  const imageTypes = ["image/png", "image/jpeg", "image/webp"];
                  if (file && !imageTypes.includes(file.type)) {
                    setError("Ese formato no se puede adjuntar. Elige una imagen PNG, JPG o WebP.");
                  } else if (file && file.size > 5 * 1024 * 1024) {
                    setError("Esta imagen pesa demasiado para el chat. Prueba con una versión más ligera.");
                  } else if (file) {
                    setAttachmentFile(file);
                    setError("");
                  }
                  event.target.value = "";
                }}
              />
              {canAttachCommunityImages ? (
                <div className="community-chat-add-menu-wrap" ref={composerActionsRef}>
                  <button
                    type="button"
                    className="community-chat-add"
                    aria-label="Abrir acciones del chat"
                    aria-haspopup="menu"
                    aria-expanded={composerActionsOpen}
                    title="Acciones del chat"
                    disabled={!canWriteActiveChannel || sending || isCommunityInteractionBlocked}
                    onClick={() => setComposerActionsOpen((open) => !open)}
                  >
                    <span>+</span>
                  </button>
                  {composerActionsOpen && (
                    <div className="community-chat-add-menu" role="menu" aria-label="Acciones del chat">
                      <button type="button" role="menuitem" onClick={() => {
                        setComposerActionsOpen(false);
                        fileInputRef.current?.click();
                      }}>
                        <FileUp size={19}/>
                        <strong>Subir una imagen</strong>
                      </button>
                      {isFounder && (
                        <button type="button" role="menuitem" onClick={() => {
                          setComposerActionsOpen(false);
                          setPollError("");
                          setPollComposerOpen(true);
                        }}>
                          <ClipboardList size={19}/>
                          <strong>Crear encuesta</strong>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : null}
              <div className="community-chat-input-layer">
                <div
                  ref={composerMirrorRef}
                  className="community-chat-input-mirror"
                  aria-hidden="true"
                />
                <textarea ref={composerRef}
                defaultValue=""
                onChange={(event) => updateComposerFromVisible(event.currentTarget.value, event.currentTarget.selectionStart)}
                onKeyDown={(event) => {
                  const currentDraft = draftRef.current;
                  const hasRichMentions = hasCommunityComposerRichMention(currentDraft);
                  const visible = hasRichMentions
                    ? communityComposerVisibleText(currentDraft, mentionDisplayNames)
                    : currentDraft;
                  const cursor = event.currentTarget.selectionStart;
                  const selectionEnd = event.currentTarget.selectionEnd;
                  const visibleMention = hasRichMentions
                    ? getComposerMentionTokens(currentDraft, mentionDisplayNames).find((token) => {
                        if (cursor !== selectionEnd) return cursor < token.visibleEnd && selectionEnd > token.visibleStart;
                        return (cursor > token.visibleStart && cursor < token.visibleEnd)
                          || (event.key === "Backspace" && cursor === token.visibleEnd)
                          || (event.key === "Delete" && cursor === token.visibleStart);
                      })
                    : undefined;

                  if (visibleMention && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
                    event.preventDefault();
                    const nextCursor = event.key === "ArrowLeft" ? visibleMention.visibleStart : visibleMention.visibleEnd;
                    event.currentTarget.setSelectionRange(nextCursor, nextCursor);
                    return;
                  }
                  if (visibleMention && (event.key === "Backspace" || event.key === "Delete")) {
                    event.preventDefault();
                    // Backspace at/inside a mention restores the @ trigger so the
                    // autocomplete opens again; Delete or a range selection removes it.
                    const restoreTrigger = event.key === "Backspace" && cursor === selectionEnd;
                    const replacement = restoreTrigger ? "@" : "";
                    const nextVisible = visible.slice(0, visibleMention.visibleStart)
                      + replacement
                      + visible.slice(visibleMention.visibleEnd);
                    const nextCursor = visibleMention.visibleStart + replacement.length;
                    updateComposerFromVisible(nextVisible, nextCursor);
                    window.setTimeout(() => {
                      composerRef.current?.focus();
                      composerRef.current?.setSelectionRange(nextCursor, nextCursor);
                    }, 0);
                    return;
                  }
                  if (visibleMention && event.key.length === 1
                    && !event.ctrlKey && !event.metaKey && !event.altKey) {
                    // Editing a mention label intentionally converts it to plain text.
                    return;
                  }
                  if (event.key === "Escape" && composerEmojiOpen) {
                    event.preventDefault();
                    setComposerEmojiOpen(false);
                    return;
                  }
                  if (mentionSearchQuery !== null && mentionPickerSuggestions.length > 0) {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setMentionActiveIndex((current) => (current + 1) % mentionPickerSuggestions.length);
                      return;
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setMentionActiveIndex((current) => (current - 1 + mentionPickerSuggestions.length) % mentionPickerSuggestions.length);
                      return;
                    }
                    if ((event.key === "Tab" || event.key === "Enter") && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      const selected = mentionPickerSuggestions[mentionActiveIndex];
                      if (selected) insertMention(selected);
                      return;
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setMentionSearchQuery(null);
                      setMentionSuggestions([]);
                      return;
                    }
                  }
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    if ((draftRef.current.trim() || attachmentFile) && !sending) void sendMessage();
                  }
                }}
                rows={1}
                maxLength={2000}
                disabled={!canWriteActiveChannel || sending || isCommunityInteractionBlocked}
                placeholder={isCommunityRaidHeld
                  ? "Protección temporal de MIGUEL · " + formatCommunityTimeoutCountdown(communityWriteHoldRemainingSeconds)
                  : isCommunityTimedOut
                  ? "Participación pausada · " + formatCommunityTimeoutCountdown(communityWriteHoldRemainingSeconds)
                  : isStaffOnlyWriteChannel && !canWriteActiveChannel
                    ? "No tienes permiso para enviar mensajes en este canal."
                    : activeChannel?.is_read_only
                      ? "Este canal es de solo lectura"
                      : "Mensaje #" + (activeChannel?.name ?? "comunidad")}
                className="community-chat-input"
                onScroll={(event) => {
                  const layer = event.currentTarget.parentElement;
                  const mirror = composerMirrorRef.current;
                  if (mirror && layer?.classList.contains("has-rich-mentions")) {
                    mirror.scrollTop = event.currentTarget.scrollTop;
                    mirror.scrollLeft = event.currentTarget.scrollLeft;
                  }
                }}
              />
              </div>
              <span ref={composerCharCountRef} className="community-chat-char-count" />
              <div ref={composerEmojiPickerRef} className="community-chat-composer-emoji-anchor">
                {composerEmojiOpen && (
                  <div
                    className="community-chat-composer-emoji-picker"
                    role="group"
                    aria-label="Emojis"
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    {CHAT_COMPOSER_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => insertComposerEmoji(emoji)}
                        aria-label={"Insertar emoji " + emoji}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className={"community-chat-composer-emoji-trigger" + (composerEmojiOpen ? " is-open" : "")}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setComposerEmojiOpen((open) => !open)}
                  disabled={isCommunityInteractionBlocked}
                  aria-label="Abrir emojis"
                  aria-haspopup="true"
                  aria-expanded={composerEmojiOpen}
                >
                  <Smile size={19}/>
                </button>
              </div>
              <button ref={composerSendButtonRef} type="submit" className="community-chat-send"
                aria-label="Enviar mensaje">{uploadingAttachment ? <span className="community-chat-spinner"/> : <Send size={17}/>}</button>
            </form>
            ) : (
              <div
                className="community-chat-composer community-chat-composer-unavailable"
                role="status"
                aria-live="polite"
              >
                {isStaffOnlyWriteChannel
                  ? "No tienes permiso para enviar mensajes en este canal."
                  : "Este canal es de solo lectura."}
              </div>
            )}
          </div>
            </>
          )}
          {meetingJoinRequested && joinedMeetingChannel && (
            <CommunityMeetingRoom
              key={joinedMeetingChannel.id}
              channelId={joinedMeetingChannel.id}
              channelName={joinedMeetingChannel.name}
              channelType={joinedMeetingChannel.channel_type === "stage" ? "stage" : "voice"}
              ownDisplayName={ownCommunityDisplayName}
              ownAvatarUrl={ownCommunityAvatarUrl}
              isBackgrounded={isMeetingDocked}
              isChannelView={isMeetingChannel}
              onReturnToCall={() => { void selectChannel(joinedMeetingChannel); }}
              onOpenMemberProfile={(memberId) => { requestOpenCommunityProfile(memberId); }}
              onMobilePanelActionsChange={handleMeetingMobilePanelActionsChange}
              onRoomConnected={() => {
                setMeetingJoinCompleted(true);
                updateCommunityVoicePresence(joinedMeetingChannel.id);
              }}
              onConnectionFailed={() => {
                updateCommunityVoicePresence(null);
                setMeetingJoinRequested(false);
                setMeetingJoinCompleted(false);
                setMeetingJoinError("No se pudo conectar a la sala. Comprueba tu conexión e inténtalo de nuevo.");
              }}
              onReturnToLobby={() => {
                updateCommunityVoicePresence(null);
                setMeetingJoinRequested(false);
                setMeetingJoinCompleted(false);
                setJoinedMeetingChannel(null);
                setMeetingJoinError("");
                handleMeetingMobilePanelActionsChange(null);
              }}
            />
          )}
          </div>
        </section>

        {memberListOpen && !loading && (!isMeetingChannel || isMobileCommunityViewport) && (
          <button
            type="button"
            className="community-member-scrim"
            aria-label="Cerrar lista de miembros"
            onClick={() => setMemberListOpen(false)}
          />
        )}
        {!loading && (!isMeetingChannel || isMobileCommunityViewport) && (
        <aside id="community-member-sidebar" className={"community-member-sidebar" + (memberListOpen ? " community-member-sidebar-open" : "") + (mobileMembersDismissing ? " is-vertical-dismissing" : "") + (isMeetingChannel ? " is-meeting-community-roster" : "")} aria-label="Directorio de miembros de PeakScore" onTransitionEnd={handleMobileMembersTransitionEnd}>
            {!isMobileCommunityViewport && <div className="community-member-desktop-view">
              <header className="community-member-sidebar-header">
                <span className="community-member-sidebar-heading">
                  <span>Miembros</span>
                </span>
                <strong aria-label={communityMembersLoading
                  ? "Cargando miembros"
                  : communityMembersError
                    ? "No se pudo cargar el número de miembros"
                    : communityHumanMemberCount + " miembros"}>
                  {communityMembersLoading
                    ? <span className="community-member-count-skeleton" aria-hidden="true"/>
                    : communityMembersError ? "—" : communityHumanMemberCount}
                </strong>
              </header>
              <div className="community-member-sidebar-scroll community-member-desktop-scroll">
                {communityMembersLoading && communityMembers.length === 0 ? (
                  <div className="community-member-roster-skeleton" role="status" aria-label="Cargando miembros">
                    {Array.from({ length: 5 }, (_, index) => (
                      <div className="community-member-skeleton-row" key={"desktop-member-skeleton-" + index} aria-hidden="true">
                        <span className="community-member-skeleton-avatar"/>
                        <span className="community-member-skeleton-copy">
                          <span className="community-member-skeleton-name"/>
                          <span className="community-member-skeleton-status"/>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : communityMembersError ? (
                  <div className="community-member-empty" role="status">No se pudieron cargar los miembros.</div>
                ) : communityDesktopRoster.length === 0 ? (
                  <div className="community-member-empty" role="status">Todavía no hay miembros.</div>
                ) : (
                  <div className="community-member-roster-list">
{communityBotRoster.length > 0 && (
                      <>
                        
                        {communityBotRoster.map((member) => (
                          <button type="button" key={member.id} className="community-member-row community-member-online community-member-system-bot" onClick={() => { requestOpenCommunityProfile(member.id); }} aria-label={"Abrir perfil de " + member.full_name}>
                            <span className="community-member-avatar frame-ember">
                              <Image src={member.avatar_url ?? COMMUNITY_ROLE_ICON_PATHS.bot} alt="" width={34} height={34} unoptimized className="h-full w-full object-cover"/>
                              <i role="img" aria-label="En guardia"/>
                            </span>
                            <span className="community-member-copy"><span className="ps-community-member-nameplate-stage"><CommunityStaticName tag="span" value={member.full_name} className="ps-community-name-render community-member-nameplate community-member-name-render is-plate-signal is-name-style-mainframe effect-plain color-red" style={{ "--name-solid-color": "#F04432", position: "relative", zIndex: 1 } as React.CSSProperties}/></span></span>
                          </button>
                        ))}
                      </>
                    )}
                    {communityDesktopRoster.map((member) => {
                      const isOnline = onlineMemberIds.includes(member.id);
                      const isOwnMember = member.id === userId;
                      const avatarUrl = member.avatar_url ?? null;
                      return (
                        <button
                          type="button"
                          key={member.id}
                          className={"community-member-row" + (isOnline ? " community-member-online" : " community-member-offline") + (isOwnMember ? " community-member-current-user" : "")}
                          onPointerEnter={() => prefetchCommunityProfile(member.id)}
                          onPointerDown={() => prefetchCommunityProfile(member.id)}
                          onClick={() => { requestOpenCommunityProfile(member.id); }}
                          aria-label={isOwnMember
                            ? "Abrir mi perfil, " + (isOnline ? "conectado" : "desconectado")
                            : "Abrir perfil de " + member.full_name + ", " + (isOnline ? "conectado" : "desconectado")}
                        >
                          <span className={"community-member-avatar frame-" + (member.avatar_frame ?? "none")}>
                            {avatarUrl
                              ? <Image src={avatarUrl} alt="" width={34} height={34} unoptimized className="h-full w-full object-cover"/>
                              : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={34} height={34} unoptimized className="h-full w-full object-cover"/>}
                            <i className={isOnline ? "" : "is-offline"} role="img" aria-label={isOnline ? "Conectado" : "Desconectado"}/>
                          </span>
                          {isOnline && member.nameplate?.assetUrl && /\.(mp4|webm)(?:[?#].*)?$/i.test(member.nameplate.assetUrl) && (
                            <span className="community-member-nameplate-background" aria-hidden="true">
                              <CommunityNameplateMedia src={member.nameplate.assetUrl} title={member.nameplate.name} compact metadata={member.nameplate.metadata}/>
                            </span>
                          )}
                          <span className="community-member-copy">
                            <span className="ps-community-member-nameplate-stage">
                              <CommunityStaticName
                                tag="span"
                                value={member.full_name}
                                className={"ps-community-name-render community-member-nameplate community-member-name-render is-plate-" + (member.plate_style ?? "classic") + " is-name-style-" + (member.display_name_style ?? "classic") + " effect-" + (member.display_name_effect ?? "plain") + " color-" + displayNameColorForEffect(member.display_name_effect, member.display_name_color)}
                                style={{
                                  "--name-gradient-start": member.display_name_gradient_start ?? "#B86BFF",
                                  "--name-gradient-end": member.display_name_gradient_end ?? "#4E9BFF",
                                  "--name-prism-gradient": "linear-gradient(90deg," + (member.display_name_prism_colors ?? ["#FF9C45", "#36E58C", "#FFE05D", "#E84ABF", "#686BFF"]).join(",") + ")",
                                  "--name-solid-color": displayNameSolidColor(member.display_name_color, member.display_name_gradient_start, readableProfileTextColor(member.card_color, member.theme_color_secondary)),
                                  position: "relative",
                                  zIndex: 1,
                                } as React.CSSProperties}
                              />
                            </span>

                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {userId && (
                <footer className="community-member-own-dock" aria-label="Tu perfil">
                  <button
                    type="button"
                    className="community-member-own-dock-button"
                    onPointerEnter={() => prefetchCommunityProfile(userId)}
                    onPointerDown={() => prefetchCommunityProfile(userId)}
                    onClick={() => { requestOpenCommunityProfile(userId); }}
                    aria-label={"Abrir mi perfil, " + (ownCommunityIsOnline ? "conectado" : "desconectado")}
                  >
                    <span className={"community-member-avatar community-member-own-dock-avatar frame-" + (ownCommunityMember?.avatar_frame ?? "none")}>
                      {ownCommunityAvatarUrl
                        ? <Image src={ownCommunityAvatarUrl} alt="" width={36} height={36} unoptimized className="h-full w-full object-cover"/>
                        : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={36} height={36} unoptimized className="h-full w-full object-cover"/>}
                      <i className={ownCommunityIsOnline ? "" : "is-offline"} role="img" aria-label={ownCommunityIsOnline ? "Conectado" : "Desconectado"}/>
                    </span>
                    <span className="community-member-own-dock-copy">
                      <span className="community-member-own-dock-name">
                        <CommunityStaticName
                          tag="span"
                          value={ownCommunityDisplayName}
                          className={"ps-community-name-render community-member-nameplate community-member-name-render is-name-style-" + (ownCommunityMember?.display_name_style ?? "classic") + " effect-" + (ownCommunityMember?.display_name_effect ?? "plain") + " color-" + displayNameColorForEffect(ownCommunityMember?.display_name_effect, ownCommunityMember?.display_name_color)}
                          style={{
                            "--name-gradient-start": ownCommunityMember?.display_name_gradient_start ?? "#B86BFF",
                            "--name-gradient-end": ownCommunityMember?.display_name_gradient_end ?? "#4E9BFF",
                            "--name-prism-gradient": "linear-gradient(90deg," + (ownCommunityMember?.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"]).join(",") + ")",
                            "--name-solid-color": displayNameSolidColor(ownCommunityMember?.display_name_color, ownCommunityMember?.display_name_gradient_start, readableProfileTextColor(ownCommunityMember?.card_color, ownCommunityMember?.theme_color_secondary)),
                            position: "relative",
                            zIndex: 1,
                          } as React.CSSProperties}
                        />
                      </span>

                    </span>
                  </button>
                  <button type="button" className={"community-appearance-toggle" + (appearanceOpen ? " is-active" : "")}
                    onClick={() => setAppearanceOpen((open) => !open)}
                    aria-label="Personalizar colores de la comunidad" aria-haspopup="dialog" aria-expanded={appearanceOpen}
                    title="Personalizar ambiente">
                    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M19.14 12.94c.04-.31.06-.62.06-.94s-.02-.63-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.3 7.3 0 0 0-1.63-.95l-.36-2.54A.49.49 0 0 0 13.88 2h-3.76a.49.49 0 0 0-.49.41L9.27 4.95c-.59.23-1.14.55-1.63.95l-2.39-.96a.5.5 0 0 0-.61.22L2.72 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.05.31-.07.64-.07.96s.02.63.07.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.21.37.3.61.22l2.39-.96c.49.4 1.04.72 1.63.95l.36 2.54c.04.24.25.41.49.41h3.76c.24 0 .45-.17.49-.41l.36-2.54c.59-.23 1.14-.55 1.63-.95l2.39.96c.24.09.49-.01.61-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>
                  </button>
                </footer>
              )}
            </div>}
            {isMobileCommunityViewport && <div className="community-member-mobile-view">
            <div className="community-member-sheet-grabber"
              onPointerDown={handleMobileMembersPointerDown}
              onPointerMove={handleMobileMembersPointerMove}
              onPointerUp={handleMobileMembersPointerUp}
              onPointerCancel={handleMobileMembersPointerCancel}
              aria-label="Desliza hacia abajo para ocultar miembros"
              role="presentation"><span/></div>
            <header className="community-member-sidebar-header">
              <button
                type="button"
                className="community-chat-tool community-member-toggle community-chat-tool-active community-member-sheet-toggle"
                onClick={returnToChatFromMembers}
                aria-label="Volver al chat"
                title="Miembros · Volver al chat"
                aria-pressed="true"
              >
                <Users size={19} strokeWidth={2.2}/>
              </button>
              <span className="community-member-sidebar-heading">
                <span>Detalles del canal</span>
              </span>
              <strong aria-label={communityMembersLoading
                ? "Cargando miembros"
                : communityMembersError
                  ? "No se pudo cargar el número de miembros"
                  : communityRoster.length + (userId ? 1 : 0) + " miembros"}>
                {communityMembersLoading
                  ? <span className="community-member-count-skeleton" aria-hidden="true"/>
                  : communityMembersError ? "—" : communityRoster.length + (userId ? 1 : 0)}
              </strong>
            </header>
            <div className="community-member-channel-info">
              <span className="community-member-channel-icon" aria-hidden="true">
                {activeChannel?.channel_type === "voice" ? <Volume2 size={21}/> : activeChannel?.channel_type === "stage" ? <Podcast size={21}/> : <Hash size={21}/>}
              </span>
              <span className="community-member-channel-copy">
                <strong>{activeChannel?.name ?? "Comunidad"}</strong>
                <small>{activeChannel?.is_private ? "Canal privado" : activeChannel?.channel_type === "voice" ? "Canal de voz" : activeChannel?.channel_type === "stage" ? "Escenario de reunión" : activeChannel?.is_read_only ? "Canal de solo lectura" : "Canal de texto"}</small>
              </span>
            </div>
            <div className="community-member-details-tabs" aria-label="Detalles del canal">
              <span className="community-member-details-tab is-active">Miembros</span>
            </div>
            <div className="community-member-sidebar-scroll">
              {userId && (
                <section className="community-member-self-section" aria-label="Tu perfil">
                  <div className="community-member-self-heading">
                    <span className="community-member-self-label">Tu perfil</span>
                    <button type="button" className={"community-appearance-toggle community-appearance-toggle-mobile" + (appearanceOpen ? " is-active" : "")}
                      onClick={() => setAppearanceOpen((open) => !open)}
                      aria-label="Personalizar colores de la comunidad" aria-haspopup="dialog" aria-expanded={appearanceOpen}
                      title="Personalizar ambiente">
                      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M19.14 12.94c.04-.31.06-.62.06-.94s-.02-.63-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.3 7.3 0 0 0-1.63-.95l-.36-2.54A.49.49 0 0 0 13.88 2h-3.76a.49.49 0 0 0-.49.41L9.27 4.95c-.59.23-1.14.55-1.63.95l-2.39-.96a.5.5 0 0 0-.61.22L2.72 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.05.31-.07.64-.07.96s.02.63.07.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.21.37.3.61.22l2.39-.96c.49.4 1.04.72 1.63.95l.36 2.54c.04.24.25.41.49.41h3.76c.24 0 .45-.17.49-.41l.36-2.54c.59-.23 1.14-.55 1.63-.95l2.39.96c.24.09.49-.01.61-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>
                    </button>
                  </div>
                  <button
                    type="button"
                    className={"community-member-row community-member-self-row" + (ownCommunityIsOnline ? " community-member-online" : " community-member-offline")}
                    onPointerEnter={() => prefetchCommunityProfile(userId)}
                    onPointerDown={() => prefetchCommunityProfile(userId)}
                    onClick={() => requestOpenCommunityProfile(userId)}
                    aria-label={"Abrir mi perfil, " + (ownCommunityIsOnline ? "conectado" : "desconectado")}
                  >
                    <span className={"community-member-avatar frame-" + (ownCommunityMember?.avatar_frame ?? "none")}>
                      {ownCommunityAvatarUrl
                        ? <Image src={ownCommunityAvatarUrl} alt="" width={42} height={42} unoptimized className="h-full w-full object-cover"/>
                        : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={42} height={42} unoptimized className="h-full w-full object-cover"/>}
                      <i className={ownCommunityIsOnline ? "" : "is-offline"} role="img" aria-label={ownCommunityIsOnline ? "Conectado" : "Desconectado"}/>
                    </span>
                    <span className="community-member-copy">
                      <span className="ps-community-member-nameplate-stage">
                        <CommunityStaticName
                          tag="span"
                          value={ownCommunityDisplayName}
                          className={"ps-community-name-render community-member-nameplate community-member-name-render is-plate-" + (ownCommunityMember?.plate_style ?? "classic") + " is-name-style-" + (ownCommunityMember?.display_name_style ?? "classic") + " effect-" + (ownCommunityMember?.display_name_effect ?? "plain") + " color-" + displayNameColorForEffect(ownCommunityMember?.display_name_effect, ownCommunityMember?.display_name_color)}
                          style={{
                            "--name-gradient-start": ownCommunityMember?.display_name_gradient_start ?? "#B86BFF",
                            "--name-gradient-end": ownCommunityMember?.display_name_gradient_end ?? "#4E9BFF",
                            "--name-prism-gradient": "linear-gradient(90deg," + (ownCommunityMember?.display_name_prism_colors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"]).join(",") + ")",
                            "--name-solid-color": displayNameSolidColor(ownCommunityMember?.display_name_color, ownCommunityMember?.display_name_gradient_start, readableProfileTextColor(ownCommunityMember?.card_color, ownCommunityMember?.theme_color_secondary)),
                            position: "relative",
                            zIndex: 1,
                          } as React.CSSProperties}
                        />
                      </span>
                    </span>
                  </button>
                </section>
              )}
{communityBotRoster.length > 0 && (
                <>
                  
                  <div className="community-member-roster-list">
                    {communityBotRoster.map((member) => (
                      <button type="button" key={member.id} className="community-member-row community-member-online community-member-system-bot" onClick={() => { requestOpenCommunityProfile(member.id); }} aria-label={"Abrir perfil de " + member.full_name}>
                        <span className="community-member-avatar frame-ember">
                          <Image src={member.avatar_url ?? COMMUNITY_ROLE_ICON_PATHS.bot} alt="" width={34} height={34} unoptimized className="h-full w-full object-cover"/>
                          <i role="img" aria-label="En guardia"/>
                        </span>
                        <span className="community-member-copy"><span className="ps-community-member-nameplate-stage"><CommunityStaticName tag="span" value={member.full_name} className="ps-community-name-render community-member-nameplate community-member-name-render is-plate-signal is-name-style-mainframe effect-plain color-red" style={{ "--name-solid-color": "#F04432", position: "relative", zIndex: 1 } as React.CSSProperties}/></span></span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="community-member-roster-heading">
                <span>Otros miembros</span>
                <strong>{communityRoster.length}</strong>
              </div>
              {communityMembersLoading && communityMembers.length === 0 ? (
                <div className="community-member-roster-skeleton" role="status" aria-label="Cargando miembros">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div className="community-member-skeleton-row" key={"member-skeleton-" + index} aria-hidden="true">
                      <span className="community-member-skeleton-avatar"/>
                      <span className="community-member-skeleton-copy">
                        <span className="community-member-skeleton-name"/>
                        <span className="community-member-skeleton-status"/>
                        <span className="community-member-skeleton-plate"/>
                      </span>
                    </div>
                  ))}
                </div>
              ) : communityMembersError ? (
                <div className="community-member-empty" role="status">No se pudieron cargar los miembros.</div>
              ) : communityRoster.length === 0 ? (
                <div className="community-member-empty" role="status">No hay otros miembros por ahora.</div>
              ) : (
                <div className="community-member-roster-list">
                  {communityRoster.map((member) => {
                    const isOnline = onlineMemberIds.includes(member.id);
                    const avatarUrl = member.avatar_url ?? null;
                    return (
                      <button
                        type="button"
                        key={member.id}
                        className={"community-member-row" + (isOnline ? " community-member-online" : " community-member-offline")}
                        onPointerEnter={() => prefetchCommunityProfile(member.id)}
                        onPointerDown={() => prefetchCommunityProfile(member.id)}
                        onClick={() => { requestOpenCommunityProfile(member.id); }}
                        aria-label={"Abrir perfil de " + member.full_name + ", " + (isOnline ? "conectado" : "desconectado")}
                      >
                        <span className={"community-member-avatar frame-" + (member.avatar_frame ?? "none")}>
                          {avatarUrl
                            ? <Image src={avatarUrl} alt="" width={34} height={34} unoptimized className="h-full w-full object-cover"/>
                            : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" width={34} height={34} unoptimized className="h-full w-full object-cover"/>}
                          <i className={isOnline ? "" : "is-offline"} role="img" aria-label={isOnline ? "Conectado" : "Desconectado"}/>
                        </span>
                        {isOnline && member.nameplate?.assetUrl && /\.(mp4|webm)(?:[?#].*)?$/i.test(member.nameplate.assetUrl) && (
                          <span className="community-member-nameplate-background" aria-hidden="true">
                            <CommunityNameplateMedia src={member.nameplate.assetUrl} title={member.nameplate.name} compact metadata={member.nameplate.metadata}/>
                          </span>
                        )}
                        <span className="community-member-copy">
                          <span className="ps-community-member-nameplate-stage">
                            <CommunityStaticName
                              tag="span"
                              value={member.full_name}
                              className={"ps-community-name-render community-member-nameplate community-member-name-render is-plate-" + (member.plate_style ?? "classic") + " is-name-style-" + (member.display_name_style ?? "classic") + " effect-" + (member.display_name_effect ?? "plain") + " color-" + displayNameColorForEffect(member.display_name_effect, member.display_name_color)}
                              style={{
                                "--name-gradient-start": member.display_name_gradient_start ?? "#B86BFF",
                                "--name-gradient-end": member.display_name_gradient_end ?? "#4E9BFF",
                                "--name-prism-gradient": "linear-gradient(90deg," + (member.display_name_prism_colors ?? ["#FF9C45", "#36E58C", "#FFE05D", "#E84ABF", "#686BFF"]).join(",") + ")",
                                "--name-solid-color": displayNameSolidColor(member.display_name_color, member.display_name_gradient_start, readableProfileTextColor(member.card_color, member.theme_color_secondary)),
                                position: "relative",
                                zIndex: 1,
                              } as React.CSSProperties}
                            />
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          
            </div>}
        </aside>
        )}

        {pollComposerOpen && isFounder && (
          <div
            className="community-poll-modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !pollSubmitting) setPollComposerOpen(false);
            }}
          >
            <section className="community-poll-modal" role="dialog" aria-modal="true" aria-labelledby="community-poll-title">
              <header className="community-poll-modal-header">
                <span className="community-poll-modal-icon"><ClipboardList size={19}/></span>
                <div>
                  <h2 id="community-poll-title">Crear encuesta</h2>
                  <p>Publica una pregunta para los integrantes del canal.</p>
                </div>
                <button type="button" onClick={() => setPollComposerOpen(false)} disabled={pollSubmitting} aria-label="Cerrar encuesta">
                  <X size={19}/>
                </button>
              </header>

              <div className="community-poll-modal-body">
                <label className="community-poll-field">
                  <span>Pregunta</span>
                  <textarea
                    value={pollQuestion}
                    onChange={(event) => setPollQuestion(event.target.value.slice(0, 300))}
                    maxLength={300}
                    rows={2}
                    placeholder="¿Qué quieres preguntar?"
                    autoFocus
                  />
                  <small>{pollQuestion.length}/300</small>
                </label>

                <div className="community-poll-options-editor">
                  <div className="community-poll-field-heading">
                    <span>Respuestas</span>
                    <small>{pollOptions.length}/10</small>
                  </div>
                  {pollOptions.map((option, index) => (
                    <div className="community-poll-option-editor-row" key={"poll-option-" + index}>
                      <span className="community-poll-option-index">{index + 1}</span>
                      <input
                        value={option}
                        onChange={(event) => setPollOptions((current) => current.map((value, optionIndex) =>
                          optionIndex === index ? event.target.value.slice(0, 80) : value
                        ))}
                        maxLength={80}
                        placeholder={"Respuesta " + (index + 1)}
                      />
                      <button
                        type="button"
                        onClick={() => setPollOptions((current) => current.filter((_value, optionIndex) => optionIndex !== index))}
                        disabled={pollOptions.length <= 2}
                        aria-label={"Eliminar respuesta " + (index + 1)}
                        title="Eliminar respuesta"
                      >
                        <X size={15}/>
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="community-poll-add-option"
                    onClick={() => setPollOptions((current) => current.length < 10 ? [...current, ""] : current)}
                    disabled={pollOptions.length >= 10}
                  >
                    <Plus size={15}/> Añadir respuesta
                  </button>
                </div>

                <label className="community-poll-field">
                  <span>Duración</span>
                  <select value={pollDurationHours} onChange={(event) => setPollDurationHours(Number(event.target.value))}>
                    <option value={1}>1 hora</option>
                    <option value={4}>4 horas</option>
                    <option value={8}>8 horas</option>
                    <option value={24}>24 horas</option>
                    <option value={72}>3 días</option>
                    <option value={168}>1 semana</option>
                    <option value={336}>2 semanas</option>
                  </select>
                </label>

                <label className="community-poll-multiple-toggle">
                  <input
                    type="checkbox"
                    checked={pollAllowMultiple}
                    onChange={(event) => setPollAllowMultiple(event.target.checked)}
                  />
                  <span className="community-poll-toggle-mark"/>
                  <span>
                    <strong>Permitir varias respuestas</strong>
                    <small>Los integrantes podrán seleccionar más de una opción.</small>
                  </span>
                </label>
                {pollError && (
                  <p className="community-poll-error" role="alert" aria-live="assertive">
                    {pollError}
                  </p>
                )}
              </div>

              <footer className="community-poll-modal-footer">
                <button type="button" className="community-poll-cancel" onClick={() => setPollComposerOpen(false)} disabled={pollSubmitting}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="community-poll-publish"
                  onClick={() => void createCommunityPoll()}
                  disabled={pollSubmitting || pollQuestion.trim().length < 3 || pollOptions.filter((value) => value.trim()).length < 2}
                >
                  {pollSubmitting ? "Publicando..." : <><ClipboardList size={16}/> Publicar encuesta</>}
                </button>
              </footer>
            </section>
          </div>
        )}

        {founderStudioOpen && isFounder && (
          <CommunityFounderStudio
            key={founderStudioTab + ":" + (founderStudioAction ?? "")}
            initialTab={founderStudioTab}
            initialAction={founderStudioAction}
            initialChannelId={founderStudioChannelId}
            onAssetUpdated={(assetType, path, url) => setActiveSpace((current) => current ? ({
              ...current,
              icon_path: assetType === "icon" ? path : current.icon_path,
              icon_url: assetType === "icon" ? url : current.icon_url,
              banner_path: assetType === "banner" ? path : current.banner_path,
              banner_url: assetType === "banner" ? url : current.banner_url,
            }) : current)}
            onClose={() => setFounderStudioOpen(false)}
          />
        )}

        {communityProfileStudioOpen && selectedCommunityProfile?.isOwnProfile && (
          <CommunityProfileStudio
            userId={selectedCommunityProfile.userId}
            initialProfile={selectedCommunityProfile}
            isOnline={onlineMemberIds.includes(selectedCommunityProfile.userId)}
            surfaceMode={appearanceSurfaceMode}
            onClose={() => setCommunityProfileStudioOpen(false)}
            onNameplateEquipped={(plate) => {
              const memberId = selectedCommunityProfile.userId;
              setSelectedCommunityProfile((current) => current?.userId === memberId
                ? { ...current, nameplate: plate, nameplateReady: true }
                : current);
              setCommunityMembers((current) => current.map((member) => member.id === memberId
                ? { ...member, nameplate: plate }
                : member));
              const cached = communityProfileCacheRef.current.get(memberId);
              if (cached) {
                communityProfileCacheRef.current.set(memberId, { ...cached, nameplate: plate, nameplateReady: true });
              }
            }}
            onSaved={(profileUpdate) => {
              const memberId = selectedCommunityProfile.userId;
              if (!profileUpdate) {
                communityProfileCacheRef.current.delete(memberId);
                requestOpenCommunityProfile(memberId);
                return;
              }

              const has = (key: string) => Object.prototype.hasOwnProperty.call(profileUpdate, key);
              const summaryUpdate: Partial<CommunityMemberSummary> = {
                ...(has("displayName") ? { full_name: profileUpdate.displayName ?? "" } : {}),
                ...(has("avatarUrl") ? { avatar_url: profileUpdate.avatarUrl ?? null } : {}),
                ...(has("statusText") ? { status_text: profileUpdate.statusText ?? "" } : {}),
                ...(has("pronouns") ? { pronouns: profileUpdate.pronouns ?? "" } : {}),
                ...(has("about") ? { about: profileUpdate.about ?? "" } : {}),
                ...(has("bannerUrl") ? { banner_url: profileUpdate.bannerUrl ?? null } : {}),
                ...(has("bannerType") ? { banner_type: profileUpdate.bannerType ?? "image" } : {}),
                ...(has("cardColor") ? { card_color: profileUpdate.cardColor } : {}),
                ...(has("themeColorSecondary") ? { theme_color_secondary: profileUpdate.themeColorSecondary } : {}),
                ...(has("plateStyle") ? { plate_style: profileUpdate.plateStyle } : {}),
                ...(has("displayNameStyle") ? { display_name_style: profileUpdate.displayNameStyle } : {}),
                ...(has("displayNameEffect") ? { display_name_effect: profileUpdate.displayNameEffect } : {}),
                ...(has("displayNameAnimation") ? { display_name_animation: profileUpdate.displayNameAnimation } : {}),
                ...(has("displayNameFuzzySettings") ? { display_name_fuzzy_settings: profileUpdate.displayNameFuzzySettings } : {}),
                ...(has("displayNameColor") ? { display_name_color: profileUpdate.displayNameColor } : {}),
                ...(has("displayNameGradientStart") ? { display_name_gradient_start: profileUpdate.displayNameGradientStart } : {}),
                ...(has("displayNameGradientEnd") ? { display_name_gradient_end: profileUpdate.displayNameGradientEnd } : {}),
                ...(has("displayNamePrismColors") ? { display_name_prism_colors: profileUpdate.displayNamePrismColors } : {}),
                ...(has("accentColor") ? { accent_color: profileUpdate.accentColor } : {}),
                ...(has("avatarFrame") ? { avatar_frame: profileUpdate.avatarFrame } : {}),
                ...(has("avatarDecorationId") ? { avatar_decoration_id: profileUpdate.avatarDecorationId } : {}),
                ...(has("profileFrameId") ? { profile_frame_id: profileUpdate.profileFrameId } : {}),
                ...(has("profileEffectId") ? { profile_effect_id: profileUpdate.profileEffectId } : {}),
                ...(has("statusExpiresAt") ? { status_expires_at: profileUpdate.statusExpiresAt ?? null } : {}),
                ...(has("nameplate") ? { nameplate: profileUpdate.nameplate ?? null } : {}),
              };

              // Update every already-rendered surface from the confirmed server response.
              setSelectedCommunityProfile((current) => current?.userId === memberId
                ? { ...current, ...profileUpdate }
                : current);
              const cached = communityProfileCacheRef.current.get(memberId) ?? selectedCommunityProfile;
              const bannerWasUpdated = ["bannerUrl", "bannerType", "bannerPreviewUrl"].some((key) =>
                Object.prototype.hasOwnProperty.call(profileUpdate, key),
              );
              communityProfileCacheRef.current.set(memberId, {
                ...cached,
                ...profileUpdate,
                ...(bannerWasUpdated ? { bannerReady: false } : {}),
                cacheTimestamp: Date.now(),
              });
              setCommunityMembers((current) => current.map((member) => member.id === memberId
                ? { ...member, ...summaryUpdate }
                : member));
              setProfile((current) => current?.id === memberId
                ? { ...current, ...summaryUpdate }
                : current);
              setMessages((current) => current.map((message) => message.author_id === memberId && message.author
                ? { ...message, author: { ...message.author, ...summaryUpdate } }
                : message));
            }}
          />
        )}

        {!communityProfileStudioOpen && communityProfileLoading && (
          <div className={"ps-community-profile-overlay ps-community-profile-loading-overlay" + (communityProfileTransitioning ? " is-exiting" : "")} role="presentation"
            style={{ position: "fixed", inset: 0, zIndex: 10020, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", background: "rgb(0 0 0 / 72%)" }}>
            <CommunityProfileLoader label="Preparando perfil y banner"/>
          </div>
        )}

        {!communityProfileStudioOpen && !communityProfileLoading && communityProfileError && !selectedCommunityProfile && (
          <div className="ps-community-profile-overlay ps-community-profile-loading-overlay" role="presentation"
            style={{ position: "fixed", inset: 0, zIndex: 10020, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", background: "rgb(0 0 0 / 72%)" }}
            onMouseDown={(event) => {
              if (event.target !== event.currentTarget) return;
              communityProfileRequestRef.current += 1;
              setCommunityProfilePendingId(null);
              setCommunityProfileError("");
              clearCommunityMemberProfileUrl();
            }}>
            <section role="alertdialog" aria-modal="true" aria-labelledby="ps-community-profile-load-error-title"
              style={{
                width: "min(440px, calc(100vw - 32px))",
                padding: "28px",
                border: "1px solid #343b46",
                borderRadius: "14px",
                background: "#111419",
                color: "#f2f4f7",
                boxShadow: "0 24px 80px rgb(0 0 0 / 60%)",
                textAlign: "center",
              }}>
              <h2 id="ps-community-profile-load-error-title" style={{ margin: "0 0 10px", fontSize: "18px", fontWeight: 800 }}>
                No se pudo preparar el perfil
              </h2>
              <p style={{ margin: "0 auto 20px", maxWidth: "340px", color: "#b7c0cc", fontSize: "13px", lineHeight: 1.55 }}>
                {communityProfileError}
              </p>
              <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
                <button type="button"
                  onClick={() => {
                    if (communityProfilePendingId) requestOpenCommunityProfile(communityProfilePendingId);
                  }}
                  style={{
                    minHeight: "42px", padding: "0 18px", border: "1px solid #5865f2",
                    borderRadius: "8px", background: "#5865f2", color: "#fff",
                    fontSize: "13px", fontWeight: 750, cursor: "pointer",
                  }}>
                  Reintentar
                </button>
                <button type="button"
                  onClick={() => {
                    communityProfileRequestRef.current += 1;
                    if (communityProfileRetryTimerRef.current !== null) {
                      window.clearTimeout(communityProfileRetryTimerRef.current);
                      communityProfileRetryTimerRef.current = null;
                    }
                    setSelectedCommunityProfile(null);
                    setCommunityProfileLoading(false);
                    setCommunityProfileTransitioning(false);
                    setCommunityProfilePendingId(null);
                    setCommunityProfileError("");
                    clearCommunityMemberProfileUrl();
                  }}
                  style={{
                    minHeight: "42px", padding: "0 18px", border: "1px solid #3a414c",
                    borderRadius: "8px", background: "#202630", color: "#e5e9ef",
                    fontSize: "13px", fontWeight: 700, cursor: "pointer",
                  }}>
                  Cerrar
                </button>
              </div>
            </section>
          </div>
        )}

        {!communityProfileStudioOpen && !communityProfileLoading && selectedCommunityProfile && (
          <div className="ps-community-profile-overlay" onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              communityProfileRequestRef.current += 1;
              if (communityProfileRetryTimerRef.current !== null) {
                window.clearTimeout(communityProfileRetryTimerRef.current);
                communityProfileRetryTimerRef.current = null;
              }
              setSelectedCommunityProfile(null);
              setCommunityProfileLoading(false);
              setCommunityProfileTransitioning(false);
              setCommunityProfilePendingId(null);
              setCommunityProfileError("");
              clearCommunityMemberProfileUrl();
            }
          }}>
            <section className={"ps-community-profile-dialog ps-community-profile-live-card ps-community-editor-preview-card" + (selectedCommunityProfile.isOwnProfile ? " is-own-profile" : " is-other-profile") + (selectedCommunityProfile.isSystemBot ? " is-system-bot" : "") + " is-plate-" + (selectedCommunityProfile.plateStyle ?? "classic")} role="dialog" aria-modal="true" aria-labelledby="ps-community-profile-title"
              style={{
                "--editor-accent": selectedCommunityProfile.accentColor ?? "#3987FF",
                "--editor-card": selectedCommunityProfile.cardColor ?? "#B7D7C3",
                "--editor-theme-gradient": "linear-gradient(180deg, " + (selectedCommunityProfile.cardColor ?? "#B7D7C3") + ", " + (selectedCommunityProfile.themeColorSecondary ?? "#8FB9A6") + ")",
                "--editor-banner-background": "#20242D",
                "--editor-profile-background-image": selectedCommunityProfile.bannerUrl && selectedCommunityProfile.bannerType !== "video"
                  ? "url(\"" + selectedCommunityProfile.bannerUrl + "\")"
                  : selectedCommunityProfile.bannerPreviewUrl
                    ? "url(\"" + selectedCommunityProfile.bannerPreviewUrl + "\")"
                    : "linear-gradient(180deg, " + (selectedCommunityProfile.cardColor ?? "#B7D7C3") + ", " + (selectedCommunityProfile.themeColorSecondary ?? "#8FB9A6") + ")",
                "--editor-theme-text": communityThemeText(selectedCommunityProfile.cardColor ?? "#B7D7C3", selectedCommunityProfile.themeColorSecondary ?? "#8FB9A6"),
                "--editor-theme-body-text": communityThemeText(selectedCommunityProfile.cardColor ?? "#B7D7C3", selectedCommunityProfile.themeColorSecondary ?? "#8FB9A6"),
                "--editor-theme-bottom-text": communityThemeText(selectedCommunityProfile.cardColor ?? "#B7D7C3", selectedCommunityProfile.themeColorSecondary ?? "#8FB9A6"),
                "--name-gradient-start": selectedCommunityProfile.displayNameGradientStart ?? "#B86BFF",
                "--name-gradient-end": selectedCommunityProfile.displayNameGradientEnd ?? "#4E9BFF",
                "--name-prism-gradient": "linear-gradient(90deg," + (selectedCommunityProfile.displayNamePrismColors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"]).join(",") + ")",
                "--name-solid-color": displayNameSolidColor(selectedCommunityProfile.displayNameColor, selectedCommunityProfile.displayNameGradientStart, readableProfileTextColor(selectedCommunityProfile.cardColor, selectedCommunityProfile.themeColorSecondary)),
              } as CSSProperties}>
              <div className="ps-community-editor-banner-anchor">
                <div className="ps-community-editor-preview-banner has-user-banner" style={{ backgroundColor: "#20242D" }}>
                  {selectedCommunityProfile.bannerUrl ? (
                    selectedCommunityProfile.bannerType === "video" ? (
                      <>
                        {selectedCommunityProfile.bannerPreviewUrl && (
                          <Image
                            src={selectedCommunityProfile.bannerPreviewUrl}
                            alt=""
                            fill
                            unoptimized
                            loading="eager"
                            fetchPriority="high"
                            sizes="458px"
                            className="ps-community-profile-default-banner-art ps-community-profile-banner-static-preview"
                            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 1, transition: "opacity .18s ease" }}
                            onLoad={() => finishCommunityProfileBannerReveal(selectedCommunityProfile.userId)}
                            onError={() => finishCommunityProfileBannerReveal(selectedCommunityProfile.userId)}
                          />
                        )}
                        <video
                          key={selectedCommunityProfile.bannerUrl || "community-profile-banner-video"}
                          src={selectedCommunityProfile.bannerUrl}
                          crossOrigin="anonymous"
                          poster={selectedCommunityProfile.bannerPreviewUrl || undefined}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          disablePictureInPicture
                          aria-hidden="true"
                          className="ps-community-profile-default-banner-art"
                          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0, transition: "opacity .18s ease" }}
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
                          onLoadedData={(event) => {
                            const video = event.currentTarget;
                            video.style.opacity = "1";
                            const preview = video.parentElement?.querySelector(".ps-community-profile-banner-static-preview") as HTMLElement | null;
                            if (preview) preview.style.opacity = "0";
                            const memberId = selectedCommunityProfile.userId;
                            const posterId = selectedCommunityProfile.bannerPosterId;
                            if (
                              selectedCommunityProfile.isOwnProfile
                              && posterId
                              && selectedCommunityProfile.bannerPreviewUrl === DEFAULT_COMMUNITY_BANNER
                              && !communityPosterThumbnailRequestsRef.current.has(posterId)
                            ) {
                              communityPosterThumbnailRequestsRef.current.add(posterId);
                              void persistCommunityPosterThumbnail(posterId, video).then((thumbnailUrl) => {
                                if (!thumbnailUrl) return;
                                setSelectedCommunityProfile((current) => current?.userId === memberId
                                  ? { ...current, bannerPreviewUrl: thumbnailUrl }
                                  : current);
                                const cached = communityProfileCacheRef.current.get(memberId);
                                if (cached) communityProfileCacheRef.current.set(memberId, { ...cached, bannerPreviewUrl: thumbnailUrl });
                              });
                            }
                            finishCommunityProfileBannerReveal(memberId);
                          }}
                          onError={() => handleCommunityProfileBannerError(selectedCommunityProfile.userId)}
                          onVolumeChange={(event) => {
                            const video = event.currentTarget;
                            if (!video.muted || video.volume !== 0) {
                              video.muted = true;
                              video.volume = 0;
                            }
                          }}
                        />
                      </>
                    ) : (
                      <Image
                        src={selectedCommunityProfile.bannerUrl}
                        alt=""
                        fill
                        unoptimized
                        loading="eager"
                        fetchPriority="high"
                        sizes="458px"
                        className="ps-community-profile-default-banner-art"
                        onLoad={() => finishCommunityProfileBannerReveal(selectedCommunityProfile.userId)}
                        onError={() => handleCommunityProfileBannerError(selectedCommunityProfile.userId)}
                      />
                    )
                  ) : selectedCommunityProfile.bannerFailed ? (
                    <div
                      className="ps-community-profile-default-banner-art ps-community-profile-banner-unavailable"
                      aria-hidden="true"
                    />
                  ) : (
                    <Image
                      src={DEFAULT_COMMUNITY_BANNER}
                      alt=""
                      fill
                      unoptimized
                      loading="eager"
                      fetchPriority="high"
                      sizes="458px"
                      className="ps-community-profile-default-banner-art"
                      onLoad={() => finishCommunityProfileBannerReveal(selectedCommunityProfile.userId)}
                      onError={() => handleCommunityProfileBannerError(selectedCommunityProfile.userId)}
                    />
                  )}
                </div>
                <div className="ps-community-editor-preview-avatar-row">
                  <div className="ps-community-editor-preview-avatar-anchor">
                    <span className="ps-community-editor-preview-avatar-trigger" aria-hidden="true">
                      <span className={"ps-community-editor-preview-avatar frame-" + (selectedCommunityProfile.avatarFrame ?? "none")}>
                        {selectedCommunityProfile.isSystemBot
                          ? <Image key={selectedCommunityProfile.avatarUrl ?? "community-system-guardian"} src={selectedCommunityProfile.avatarUrl ?? DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="96px"/>
                          : selectedCommunityProfile.avatarUrl
                            ? <Image src={selectedCommunityProfile.avatarUrl} alt="" fill unoptimized sizes="96px"/>
                            : <Image src={DEFAULT_COMMUNITY_AVATAR} alt="" fill unoptimized sizes="96px"/>}
                        <i className={"ps-community-editor-presence-dot " + ((selectedCommunityProfile.isSystemBot || onlineMemberIds.includes(selectedCommunityProfile.userId)) ? "is-online" : "is-offline")} style={{ backgroundColor: (selectedCommunityProfile.isSystemBot || onlineMemberIds.includes(selectedCommunityProfile.userId)) ? "#23c77a" : "#747b86" }} role="img" aria-label={(selectedCommunityProfile.isSystemBot || onlineMemberIds.includes(selectedCommunityProfile.userId)) ? "Conectado" : "Desconectado"}/>
                      </span>
                    </span>
                  </div>
                  {selectedCommunityProfile.statusText?.trim() && (
                    <span
                      className="ps-community-note-bubble has-status status-note-discord"
                      aria-label={"Estado personalizado: " + selectedCommunityProfile.statusText.trim()}
                      tabIndex={0}
                    >
                      <span className="ps-community-note-bubble-text">{selectedCommunityProfile.statusText.trim()}</span>
                    </span>
                  )}
                </div>
              </div>

              {selectedCommunityProfile.isSystemBot && selectedCommunityProfile.userId === KERUV_BOT_ID && (
                <>
                  <audio ref={keruvProfileAudioRef} src="/community/ban/audio/apocalypse-trumpet.mp3" preload="auto" />
                  {keruvProfileAudioBlocked && (
                    <button type="button" className="ps-community-keruv-audio-replay" onClick={() => {
                      const audio = keruvProfileAudioRef.current;
                      if (audio) void audio.play().then(() => setKeruvProfileAudioBlocked(false)).catch(() => setKeruvProfileAudioBlocked(true));
                    }}>Reproducir proclamación</button>
                  )}
                </>
              )}
              <button type="button" className="ps-community-profile-close" ref={communityProfileCloseRef}
                onClick={() => {
                  communityProfileRequestRef.current += 1;
                  if (communityProfileRetryTimerRef.current !== null) {
                    window.clearTimeout(communityProfileRetryTimerRef.current);
                    communityProfileRetryTimerRef.current = null;
                  }
                  communityProfileBannerRevealRef.current = null;
                  setSelectedCommunityProfile(null);
                  setCommunityProfileLoading(false);
                  setCommunityProfileTransitioning(false);
                  setCommunityProfilePendingId(null);
                  setCommunityProfileError("");
                  clearCommunityMemberProfileUrl();
                }} aria-label="Cerrar perfil"><X size={19}/></button>

              <div className="ps-community-editor-preview-body ps-community-profile-live-readonly-body">
                <div className="ps-community-profile-nameplate-stage" style={{ margin: "0 0 7px" }}>
                  <CommunityAnimatedName key={selectedCommunityProfile.userId} tag="strong" id="ps-community-profile-title"
                    value={selectedCommunityProfile.displayName || "Tu nombre"}
                    animation={selectedCommunityProfile.displayNameAnimation ?? "decrypt"}
                    previewMode={true}
                    className={"ps-community-name-render ps-community-profile-name ps-community-editor-preview-name-static is-plate-" + (selectedCommunityProfile.plateStyle ?? "classic") + " is-name-style-" + (selectedCommunityProfile.displayNameStyle ?? "classic") + " effect-" + (selectedCommunityProfile.displayNameEffect ?? "plain") + " color-" + displayNameColorForEffect(selectedCommunityProfile.displayNameEffect, selectedCommunityProfile.displayNameColor)}
                    style={{
                      position: "relative",
                      zIndex: 1,
                      "--name-gradient-start": selectedCommunityProfile.displayNameGradientStart ?? "#B86BFF",
                      "--name-gradient-end": selectedCommunityProfile.displayNameGradientEnd ?? "#4E9BFF",
                      "--name-prism-gradient": "linear-gradient(90deg," + (selectedCommunityProfile.displayNamePrismColors ?? ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"]).join(",") + ")",
                      "--name-solid-color": displayNameSolidColor(selectedCommunityProfile.displayNameColor, selectedCommunityProfile.displayNameGradientStart, readableProfileTextColor(selectedCommunityProfile.cardColor, selectedCommunityProfile.themeColorSecondary)),
                    } as CSSProperties}/>
                </div>
                <div className="ps-community-profile-public-identity ps-community-editor-preview-identity-line">
                  {selectedCommunityProfile.accountName?.trim() && (
                    <>
                      <span className="ps-community-profile-public-handle ps-community-editor-preview-tag ps-community-profile-account-handle">{"@" + selectedCommunityProfile.accountName.trim()}</span>
                      {selectedCommunityProfile.pronouns?.trim() && (
                        <span className="ps-community-editor-preview-identity-separator" aria-hidden="true">•</span>
                      )}
                    </>
                  )}
                  {selectedCommunityProfile.pronouns?.trim() && (
                    <small className="ps-community-editor-preview-pronouns">{selectedCommunityProfile.pronouns.trim()}</small>
                  )}
                </div>

                {selectedCommunityProfile.about.trim() && (
                  <section className="ps-community-editor-preview-about">
                    <div className="ps-community-editor-preview-about-heading"><span>Biografía</span><small>{selectedCommunityProfile.about.length}/256</small></div>
                    <div className="ps-community-editor-bio-display ps-community-profile-bio-readonly">{selectedCommunityProfile.about}</div>
                  </section>
                )}

                {selectedCommunityProfile.roles.length > 0 && (
                  <section className="ps-community-profile-role-section" aria-label="Roles de comunidad">
                    <div className="ps-community-editor-preview-about-heading"><span>Roles</span></div>
                    <div className="ps-community-profile-role-list">
                      {selectedCommunityProfile.roles.map((role) => (
                        <span key={role.roleKey} className={"ps-community-profile-role-item" + (role.label.trim().toLocaleLowerCase("es") === "miembro" ? " is-member-role" : "")} style={{
                          "--role-color": /^#[0-9a-f]{6}$/i.test(role.badgeColor) ? role.badgeColor : (selectedCommunityProfile.accentColor ?? "#929AA6"),
                        } as CSSProperties}>
                          <Image src={selectedCommunityProfile.isSystemBot && role.roleKey === "bot"
                            ? getCommunityBotRoleIcon(selectedCommunityProfile.userId, selectedCommunityProfile.avatarUrl)
                            : COMMUNITY_ROLE_ICON_PATHS[role.roleKey] ?? COMMUNITY_ROLE_ICON_PATHS.miembro} alt="" aria-hidden="true" width={18} height={18} className="ps-community-profile-role-icon"/>
                          <span>{role.label}</span>
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                <section className="ps-community-editor-preview-meta">
                  <span>MIEMBRO DESDE</span>
                  <strong>{selectedCommunityProfile.joinedAt ? new Date(selectedCommunityProfile.joinedAt).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" }) : "Fecha no disponible"}</strong>
                  {selectedCommunityProfile.isOwnProfile && (
                    <button type="button" className="ps-community-profile-editor-button" onClick={() => setCommunityProfileStudioOpen(true)}>
                      <Pencil size={15}/> Abrir editor de perfil
                    </button>
                  )}
                </section>

                
                {communityProfileError && (
                  <div className="ps-community-profile-retry" role="status">
                    <span>{communityProfileError}</span>
                    <button type="button" onClick={() => requestOpenCommunityProfile(selectedCommunityProfile.userId)}>Reintentar</button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {attachmentPreview && typeof document !== "undefined" && createPortal((
          <div
            className="community-image-lightbox-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setAttachmentPreview(null);
            }}
          >
            <section
              className="community-image-lightbox-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Vista ampliada de imagen"
            >
              <button
                type="button"
                className="community-image-lightbox-close"
                onClick={() => setAttachmentPreview(null)}
                aria-label="Cerrar imagen"
              >
                <X size={22}/>
              </button>
              <Image
                src={attachmentPreview.url}
                alt={attachmentPreview.alt}
                width={1920}
                height={1440}
                unoptimized
                className="community-image-lightbox-image"
              />
            </section>
          </div>
        ), document.body)}

        {messageToDelete && (
          <div
            className="community-message-delete-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !deletingMessage) {
                setMessageToDelete(null);
                setDeleteMessageError("");
              }
            }}
          >
            <section
              className="community-message-delete-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="community-message-delete-title"
              aria-describedby="community-message-delete-description"
            >
              <button
                type="button"
                className="community-message-delete-close"
                aria-label="Cerrar confirmación"
                onClick={() => {
                  if (deletingMessage) return;
                  setMessageToDelete(null);
                  setDeleteMessageError("");
                }}
                disabled={deletingMessage}
              >
                <X size={23}/>
              </button>
              <div className="community-message-delete-copy">
                <h2 id="community-message-delete-title">Eliminar mensaje</h2>
                <p id="community-message-delete-description">¿Seguro que quieres eliminar este mensaje?</p>
              </div>
              <div className="community-message-delete-preview">
                <Image
                  src={messageToDelete.author?.avatar_url || DEFAULT_COMMUNITY_AVATAR}
                  alt=""
                  width={50}
                  height={50}
                  unoptimized
                  className="community-message-delete-avatar"
                />
                <div className="community-message-delete-preview-content">
                  <div className="community-message-delete-preview-meta">
                    <strong>{messageToDelete.author?.full_name || "Usuario"}</strong>
                    <time dateTime={messageToDelete.created_at}>
                      {new Intl.DateTimeFormat("es-CO", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                        hourCycle: "h23",
                      }).format(new Date(messageToDelete.created_at))}
                    </time>
                  </div>
                  <p>{communityComposerVisibleText(messageToDelete.body, mentionDisplayNames).trim() || messageToDelete.attachment_alt || "Este mensaje contiene un archivo adjunto."}</p>
                </div>
              </div>
              {deleteMessageError && (
                <div className="community-message-delete-error" role="alert">{deleteMessageError}</div>
              )}
              <div className="community-message-delete-actions">
                <button
                  type="button"
                  className="community-message-delete-cancel"
                  onClick={() => {
                    if (deletingMessage) return;
                    setMessageToDelete(null);
                    setDeleteMessageError("");
                  }}
                  disabled={deletingMessage}
                  autoFocus
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="community-message-delete-confirm"
                  onClick={() => void confirmDeleteMessage()}
                  disabled={deletingMessage}
                >
                  {deletingMessage ? "Eliminando…" : "Eliminar"}
                </button>
              </div>
            </section>
          </div>
        )}
        {!communityProfileStudioOpen && renderCommunityAppearancePicker(isMobileCommunityViewport ? "mobile" : "desktop")}
      </div>
    </main>
  );
}
