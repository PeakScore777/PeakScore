"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeft, CalendarDays, Check, Eye, LoaderCircle, Pencil, Smile, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/lib/supabase/browser";
import { withTimeout } from "@/lib/utils/with-timeout";
import { playMeetingEventSound } from "@/lib/community/meeting-sounds";

export type CreatorTeacherProfileData = {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  profile_banner_url: string | null;
  profile_bio: string;
  created_at: string | null;
  account_name: string | null;
  creator_premium_monthly_price_cop: number | null;
  creator_rating_avg: number;
  creator_rating_count: number;
  creator_rating_students_count: number;
  creator_rating_videos_count: number;
  creator_is_verified: boolean;
  creator_verified_at: string | null;
};

export type CreatorTeacherStats = {
  published_courses: number;
  published_materials: number;
  total_views: number;
  followers: number;
  likes: number;
};

type TeacherProfile = CreatorTeacherProfileData;
type TeacherStats = CreatorTeacherStats;

type CreatorMetricIconKind = "followers" | "likes" | "videos" | "views";

function CreatorChannelMetricIcon({ kind }: { kind: CreatorMetricIconKind }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[18px] shrink-0" fill="#050505" stroke="#ffffff" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
      {kind === "followers" ? (
        <>
          <circle cx="7" cy="6" r="2.65" />
          <circle cx="14" cy="6.5" r="2.25" />
          <path d="M1.8 16.7c.25-3.1 2.05-5.05 5.15-5.05s4.9 1.95 5.15 5.05H1.8Z" />
          <path d="M11.1 12.2c.75-.75 1.7-1.12 2.9-1.12 2.35 0 3.9 1.55 4.15 4.45h-5.1" />
        </>
      ) : kind === "likes" ? (
        <path d="M7.2 9.1 10.7 3c.45-.8 1.65-.55 1.75.35l.18 3.35h3.25c1.25 0 2.05 1.15 1.65 2.3l-2.05 6.05c-.3.9-1.05 1.35-2.05 1.35H7.2M3 8.3h4.2v8.1H3z" />
      ) : kind === "videos" ? (
        <>
          <path d="M2 6.8h16v10.3H2z" />
          <path d="M2.5 2.8 18 5.1l-.75 3.2L1.9 6z" />
          <path d="m5 3.2 2.4 3.2M10.2 4l2.4 3.2M15.2 4.7l2.1 2.8" />
        </>
      ) : (
        <>
          <path d="M1.4 10s3.05-5.2 8.6-5.2 8.6 5.2 8.6 5.2-3.05 5.2-8.6 5.2S1.4 10 1.4 10Z" />
          <circle cx="10" cy="10" r="2.55" />
        </>
      )}
    </svg>
  );
}

type PremiumAdminTab = "price" | "preview";
type CreatorPremiumSummary = {
  premiumVideoCount: number;
  premiumMaterialCount: number;
  materialBreakdown: Array<{ type: string; count: number }>;
  subjects: string[];
};

const CREATOR_PREMIUM_LETTER_COLORS = [
  "linear-gradient(180deg, #ffb8ee 0%, #ff65d8 24%, #f000ba 65%, #ba00ac 100%)",
  "linear-gradient(180deg, #dfc2ff 0%, #a65cff 24%, #7024ed 65%, #3710c3 100%)",
  "linear-gradient(180deg, #b8f4ff 0%, #39baff 24%, #087dec 65%, #0649b8 100%)",
  "linear-gradient(180deg, #ffc0d4 0%, #ff7ca3 24%, #f52880 65%, #c40053 100%)",
  "linear-gradient(180deg, #fff0bc 0%, #ffd166 24%, #ff8b11 65%, #d45a00 100%)",
  "linear-gradient(180deg, #ffffb1 0%, #fff05c 24%, #f9d21c 65%, #c79e00 100%)",
  "linear-gradient(180deg, #dcffbb 0%, #8bff65 24%, #35e51b 65%, #069300 100%)",
] as const;

const CREATOR_PREMIUM_GUMMY_GLOSS = "linear-gradient(180deg, rgba(255,255,255,.9) 0%, rgba(255,255,255,.42) 8%, rgba(255,255,255,.06) 24%, transparent 43%, transparent 68%, rgba(0,0,0,.06) 82%, rgba(0,0,0,.28) 100%)";

function CreatorPremiumGummyWordmark({ className }: { className: string }) {
  return (
    <div className={className} aria-label="PREMIUM">
      {"PREMIUM".split("").map((letter, index) => (
        <span
          key={index}
          style={{ backgroundImage: CREATOR_PREMIUM_GUMMY_GLOSS + ", " + CREATOR_PREMIUM_LETTER_COLORS[index] }}
        >
          {letter}
        </span>
      ))}
    </div>
  );
}

const PREMIUM_PRICE_OPTIONS = [
  { value: 4900, label: "Básico", detail: "Para empezar", minimumItems: 1, tone: "basic" },
  { value: 7900, label: "Equilibrado", detail: "Catálogo en crecimiento", minimumItems: 5, tone: "balanced" },
  { value: 12900, label: "Completo", detail: "Videos y materiales variados", minimumItems: 12, tone: "complete" },
  { value: 19900, label: "Especializado", detail: "Biblioteca extensa", minimumItems: 25, tone: "specialized" },
] as const;

const PREMIUM_YOLANDA_FONT = '"Arial Rounded MT Bold", "Trebuchet MS", ui-rounded, system-ui, sans-serif';
const PREMIUM_YOLANDA_STYLE = {
  fontFamily: PREMIUM_YOLANDA_FONT,
  fontWeight: 900 as const,
  letterSpacing: "-.035em",
  WebkitTextStroke: "0.55px currentColor",
};

function isPremiumPriceAvailable(minimumItems: number, catalogCount: number) {
  return catalogCount >= minimumItems;
}

function formatCop(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function getSuggestedPremiumPrice(videoCount: number, materialCount: number) {
  const total = videoCount + materialCount;
  if (total >= 25) return 19900;
  if (total >= 12) return 12900;
  if (total >= 5) return 7900;
  return 4900;
}

function premiumMaterialLabel(type: string) {
  switch (type) {
    case "Guía de estudio": return "Guías de estudio";
    case "Taller de ejercicios": return "Talleres de ejercicios";
    case "Simulacro ICFES": return "Simulacros ICFES";
    case "Resumen": return "Resúmenes";
    case "Banco de preguntas": return "Bancos de preguntas";
    default: return "Material de apoyo";
  }
}

type AssetMenu = {
  kind: "avatar" | "banner";
  x: number;
  y: number;
};

const BIO_EMOJIS = [
  { emoji: "😀", label: "Sonrisa" },
  { emoji: "😊", label: "Amabilidad" },
  { emoji: "🤓", label: "Estudio" },
  { emoji: "🤔", label: "Reflexión" },
  { emoji: "🧐", label: "Observación" },
  { emoji: "😮", label: "Descubrimiento" },
  { emoji: "😌", label: "Concentración" },
  { emoji: "🥳", label: "Logro" },
  { emoji: "😎", label: "Confianza" },
];

function formatCount(value: number) {
  return new Intl.NumberFormat("es-CO", {
    notation: value >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function CreatorStatsAnimatedNumber({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  const formatted = safeValue.toLocaleString("es-CO");
  const [lastValue, setLastValue] = useState(safeValue);
  const [previousValue, setPreviousValue] = useState(safeValue);
  const [revision, setRevision] = useState(0);

  // A guarded render-phase update keeps the last committed value available
  // for the reel animation without scheduling a synchronous state update in an effect.
  if (lastValue !== safeValue) {
    setPreviousValue(lastValue);
    setLastValue(safeValue);
    setRevision((current) => current + 1);
  }

  const previousFormatted = previousValue.toLocaleString("es-CO");
  if (reduceMotion) return <span className="tabular-nums">{formatted}</span>;

  const oldDigits = Array.from(previousFormatted).filter((character) => /\d/.test(character)).reverse().map(Number);
  const chars = Array.from(formatted);
  const previousAt = new Map<number, number>();
  let oldIndex = 0;
  for (let index = chars.length - 1; index >= 0; index -= 1) {
    if (!/\d/.test(chars[index])) continue;
    const digit = Number(chars[index]);
    previousAt.set(index, oldDigits[oldIndex] ?? (digit + 9) % 10);
    oldIndex += 1;
  }

  const oldValue = previousValue;
  const direction: 1 | -1 = safeValue >= oldValue ? 1 : -1;
  let ordinal = 0;

  return (
    <span className="inline-flex h-[1em] flex-nowrap items-center whitespace-nowrap leading-none tabular-nums" aria-label={formatted} aria-live="polite" aria-atomic="true">
      {chars.map((character, index) => {
        if (!/\d/.test(character)) return <span aria-hidden="true" key={"sep-" + index} className="inline-flex h-[1em] flex-none items-center leading-none">{character}</span>;
        const position = ordinal++;
        const from = previousAt.get(index) ?? (Number(character) + 9) % 10;
        const to = Number(character);
        if (from === to) return <span aria-hidden="true" key={"static-" + index} className="inline-flex h-[1em] flex-none items-center leading-none">{character}</span>;

        const distance = direction === 1 ? (to - from + 10) % 10 : (from - to + 10) % 10;
        const steps = distance === 0 ? 0 : 10 + distance;
        const reel = Array.from({ length: steps + 1 }, (_, step) => (from + step * direction + 20) % 10);
        return (
          <span key={"reel-" + revision + "-" + index} aria-hidden="true"
            className="relative inline-flex h-[1em] flex-none items-center justify-center overflow-hidden align-middle"
            style={{ width: "0.62em", height: "1em", lineHeight: "1em" }}>
            <motion.span
              initial={{ y: 0 }}
              // The digit strip always moves upward to bring the target reel cell into view.
              // `direction` changes the reel order, not the transform direction.
              animate={{ y: "-" + steps + "em" }}
              transition={{ duration: 0.62 + Math.min(distance, 5) * 0.035, delay: Math.min(0.14, position * 0.026), ease: [0.12, 0.82, 0.16, 1] }}
              className="absolute left-0 top-0 flex flex-col"
              style={{ lineHeight: "1em", willChange: "transform" }}>
              {reel.map((digit, reelIndex) => (
                <span key={reelIndex} className="block shrink-0 text-center" style={{ width: "0.62em", height: "1em", lineHeight: "1em" }}>{digit}</span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

function publicHandle(profile: TeacherProfile | null, registeredAccountName?: string | null) {
  const accountName = (registeredAccountName || profile?.account_name || "").trim().replace(/^@+/, "");
  return "@" + (accountName || "profesor");
}

function CreatorVerificationBadge() {
  return (
    <svg
      viewBox="0 0 32 32"
      role="img"
      aria-label="Insignia de verificación"
      className="ml-0.5 size-[29px] shrink-0 drop-shadow-[0_0_7px_rgba(169,91,235,.48)] sm:size-[32px]"
    >
      <path
        d="M16 1.5c2.2 0 3.1 2.6 5.1 3.1 2 .5 4.1-.8 5.7.8 1.6 1.6.3 3.7.8 5.7.5 2 3.1 2.9 3.1 5.1s-2.6 3.1-3.1 5.1c-.5 2 .8 4.1-.8 5.7-1.6 1.6-3.7.3-5.7.8-2 .5-2.9 3.1-5.1 3.1s-3.1-2.6-5.1-3.1c-2-.5-4.1.8-5.7-.8-1.6-1.6-.3-3.7-.8-5.7C3.9 19.3 1.3 18.4 1.3 16.2s2.6-3.1 3.1-5.1c.5-2-.8-4.1.8-5.7 1.6-1.6 3.7-.3 5.7-.8 2-.5 2.9-3.1 5.1-3.1Z"
        fill="#923BD0"
        stroke="#C98AF5"
        strokeWidth="1.1"
      />
      <path
        d="m9.8 16.1 4.2 4.1 8.4-8.8"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CreatorTeacherProfile({
  initialProfile,
  initialAccountName,
  initialStats,
}: {
  initialProfile: CreatorTeacherProfileData | null;
  initialAccountName: string | null;
  initialStats: CreatorTeacherStats;
}) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const bioEditorRef = useRef<HTMLDivElement>(null);
  const nameEditorRef = useRef<HTMLDivElement>(null);
  const bioTextareaRef = useRef<HTMLTextAreaElement>(null);
  const avatarCropDragRef = useRef<{ pointerId: number; startX: number; startY: number; cropX: number; cropY: number } | null>(null);
  const [profile, setProfile] = useState<TeacherProfile | null>(initialProfile);
  const [stats, setStats] = useState<TeacherStats>(initialStats);
  const [editingName, setEditingName] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [savingField, setSavingField] = useState<"name" | "bio" | null>(null);
  const [premiumAdminOpen, setPremiumAdminOpen] = useState(false);
  const [premiumAdminTab, setPremiumAdminTab] = useState<PremiumAdminTab>("price");
  const [premiumPriceDraft, setPremiumPriceDraft] = useState(initialProfile?.creator_premium_monthly_price_cop?.toString() ?? "");
  const [savingPremiumPrice, setSavingPremiumPrice] = useState(false);
  const [premiumSummary, setPremiumSummary] = useState<CreatorPremiumSummary>({
    premiumVideoCount: 0,
    premiumMaterialCount: 0,
    materialBreakdown: [],
    subjects: [],
  });
  const [uploadingAsset, setUploadingAsset] = useState<"avatar" | "banner" | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<"avatar" | "banner" | null>(null);
  const [assetMenu, setAssetMenu] = useState<AssetMenu | null>(null);
  const [avatarCropFile, setAvatarCropFile] = useState<File | null>(null);
  const [avatarCropUrl, setAvatarCropUrl] = useState<string | null>(null);
  const [avatarCropApplying, setAvatarCropApplying] = useState(false);
  const [avatarCropZoom, setAvatarCropZoom] = useState(1);
  const [avatarCropX, setAvatarCropX] = useState(50);
  const [avatarCropY, setAvatarCropY] = useState(50);
  // Initial data is provided by the server. If a database read times out, retry
  // in the background without replacing the channel with an error or fake profile.
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile) return;
    let cancelled = false;

    const loadProfile = async () => {
      try {
        const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
        const userId = claimsData?.claims?.sub;
        if (claimsError || typeof userId !== "string" || !userId) return;

        const { data: profileRow } = await withTimeout(
          supabase
            .from("profiles")
            .select("full_name,email,avatar_url,profile_banner_url,creator_profile_bio,created_at,creator_premium_monthly_price_cop,creator_rating_avg,creator_rating_count,creator_rating_students_count,creator_rating_videos_count,creator_is_verified,creator_verified_at")
            .eq("id", userId)
            .maybeSingle(),
          1200,
          "La consulta del perfil tardó demasiado.",
        );

        if (cancelled || !profileRow) return;
        setProfile({
          ...profileRow,
          profile_bio: profileRow.creator_profile_bio ?? "",
          account_name: null,
        } as CreatorTeacherProfileData);
      } catch (loadError) {
        if (!cancelled) {
          console.warn("[CreatorTeacherProfile] Background profile refresh failed.", loadError);
        }
      }
    };

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  useEffect(() => {
    let cancelled = false;
    let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

    const loadStats = async () => {
      try {
        const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
        if (claimsError || !claimsData?.claims?.sub) return;

        const userId = String(claimsData.claims.sub);
        if (!realtimeChannel) {
          await supabase.realtime.setAuth();
          if (cancelled) return;
          realtimeChannel = supabase
            .channel("creator-channel:" + userId, { config: { private: true } })
            .on("broadcast", { event: "followers_updated" }, () => {
              void loadStats();
            })
            .on("broadcast", { event: "channel_stats_updated" }, () => {
              void loadStats();
            })
            .subscribe();
        }
        const [statsResult, likesResult, premiumResult] = await Promise.all([
          withTimeout(supabase.rpc("get_my_creator_dashboard_stats"), 2200, "La consulta de estadísticas tardó demasiado."),
          withTimeout(supabase.rpc("get_my_creator_likes_count"), 2200, "La consulta de me gusta tardó demasiado."),
          withTimeout(supabase.rpc("get_creator_channel_premium_summary", { p_creator_id: userId }), 2200, "La consulta de contenido Premium tardó demasiado."),
        ]);
        if (cancelled) return;

        const statsRow = Array.isArray(statsResult.data)
          ? statsResult.data[0] as {
              published_courses?: number | string | null;
              published_materials?: number | string | null;
              total_views?: number | string | null;
              followers?: number | string | null;
            } | undefined
          : undefined;

        if (!statsResult.error || !likesResult.error) {
          setStats((current) => ({
            published_courses: Number(statsRow?.published_courses ?? current.published_courses),
            published_materials: Number(statsRow?.published_materials ?? current.published_materials),
            total_views: Number(statsRow?.total_views ?? current.total_views),
            followers: Number(statsRow?.followers ?? current.followers),
            likes: likesResult.error ? current.likes : Number(likesResult.data ?? 0),
          }));
        }

        if (!premiumResult.error) {
          const premiumRow = Array.isArray(premiumResult.data)
            ? premiumResult.data[0] as {
                premium_video_count?: number | string | null;
                premium_material_count?: number | string | null;
                premium_material_breakdown?: Array<{ type: string; count: number | string }> | null;
                premium_subjects?: string[] | null;
              } | undefined
            : undefined;
          setPremiumSummary({
            premiumVideoCount: Number(premiumRow?.premium_video_count ?? 0),
            premiumMaterialCount: Number(premiumRow?.premium_material_count ?? 0),
            materialBreakdown: Array.isArray(premiumRow?.premium_material_breakdown)
              ? premiumRow.premium_material_breakdown.map((item) => ({
                  type: String(item.type ?? ""),
                  count: Number(item.count ?? 0),
                })).filter((item) => item.type && item.count > 0)
              : [],
            subjects: Array.isArray(premiumRow?.premium_subjects)
              ? premiumRow.premium_subjects.filter((item): item is string => typeof item === "string" && item.length > 0)
              : [],
          });
        }
      } catch (loadError) {
        if (!cancelled) {
          console.warn("[CreatorTeacherProfile] Background stats refresh failed.", loadError);
        }
      }
    };

    const refreshCreatorSummary = () => {
      void loadStats();
    };
    window.addEventListener("peakscore:creator-content-refresh", refreshCreatorSummary);
    void loadStats();
    return () => {
      cancelled = true;
      window.removeEventListener("peakscore:creator-content-refresh", refreshCreatorSummary);
      if (realtimeChannel) void supabase.removeChannel(realtimeChannel);
    };
  }, []);

  useEffect(() => {
    if (!premiumAdminOpen) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !savingPremiumPrice) setPremiumAdminOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [premiumAdminOpen, savingPremiumPrice]);

    const closeBioEditorOnOutsideClick = useCallback((event: PointerEvent) => {
    const target = event.target;
    if (target instanceof Node && !bioEditorRef.current?.contains(target) && savingField !== "bio") {
      setBioDraft(profile?.profile_bio ?? "");
      setEditingBio(false);
      setEmojiPickerOpen(false);
    }
  }, [profile?.profile_bio, savingField]);

  useEffect(() => {
    if (!editingBio || !bioTextareaRef.current) return;
    const textarea = bioTextareaRef.current;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.max(34, textarea.scrollHeight)}px`;
  }, [bioDraft, editingBio]);

  useEffect(() => {
    if (!editingBio) return;
    document.addEventListener("pointerdown", closeBioEditorOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeBioEditorOnOutsideClick);
  }, [editingBio, closeBioEditorOnOutsideClick]);

  useEffect(() => {
    if (!editingName) return;
    const closeNameEditorOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !nameEditorRef.current?.contains(target) && savingField !== "name") {
        setNameDraft(profile?.full_name ?? "");
        setEditingName(false);
      }
    };
    document.addEventListener("pointerdown", closeNameEditorOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeNameEditorOnOutsideClick);
  }, [editingName, profile?.full_name, savingField]);

  function insertBioEmoji(emoji: string) {
    const textarea = bioTextareaRef.current;
    const start = textarea?.selectionStart ?? bioDraft.length;
    const end = textarea?.selectionEnd ?? bioDraft.length;
    const before = bioDraft.slice(0, start);
    const after = bioDraft.slice(end);
    if (before.length + emoji.length + after.length > 280) return;
    const nextBio = before + emoji + after;
    setBioDraft(nextBio);
    setEmojiPickerOpen(false);
    window.requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      const caret = Math.min(start + emoji.length, 280);
      textarea.setSelectionRange(caret, caret);
    });
  }

  async function saveProfileField(field: "name" | "bio") {
    if (!profile || savingField) return;
    const nextName = field === "name" ? nameDraft.trim() : (profile.full_name ?? "").trim();
    const nextBio = field === "bio" ? bioDraft.trim() : (profile.profile_bio ?? "").trim();

    if (nextName.length < 2 || nextName.length > 60) {
      setError("El nombre debe tener entre 2 y 60 caracteres.");
      return;
    }
    if (nextBio.length > 280) {
      setError("La descripción admite máximo 280 caracteres.");
      return;
    }

    setSavingField(field);
    setError("");

    const { data, error: saveError } = await supabase.rpc("update_my_creator_profile", {
      p_full_name: nextName,
      p_profile_bio: nextBio,
    });

    if (saveError || data !== true) {
      setError(field === "name" ? "No se pudo actualizar el nombre." : "No se pudo actualizar la descripción.");
      setSavingField(null);
      return;
    }

    setProfile((current) => current ? {
      ...current,
      full_name: nextName,
      profile_bio: nextBio,
    } : current);
    if (field === "name") {
      setEditingName(false);
    } else {
      setEditingBio(false);
      setEmojiPickerOpen(false);
    }
    window.dispatchEvent(new Event("peakscore-profile-updated"));
    setSavingField(null);
  }

  async function savePremiumPrice() {
    if (!profile || savingPremiumPrice) return;

    const nextPrice = Number(premiumPriceDraft);
    const catalogCount = premiumSummary.premiumVideoCount + premiumSummary.premiumMaterialCount;
    const allowedPrice = PREMIUM_PRICE_OPTIONS.some(
      (option) => option.value === nextPrice && isPremiumPriceAvailable(option.minimumItems, catalogCount),
    );
    if (!allowedPrice) {
      setError("Elige uno de los cuatro precios disponibles.");
      return;
    }
    if (premiumSummary.premiumVideoCount + premiumSummary.premiumMaterialCount < 1) {
      setError("Publica contenido Premium antes de activar el precio.");
      return;
    }

    setSavingPremiumPrice(true);
    setError("");
    const { data, error: saveError } = await supabase.rpc("update_my_creator_premium_monthly_price", {
      p_monthly_price_cop: nextPrice,
    });

    if (saveError || data !== true) {
      setError("No se pudo guardar el precio Premium del canal.");
      setSavingPremiumPrice(false);
      return;
    }

    setProfile((current) => current ? {
      ...current,
      creator_premium_monthly_price_cop: nextPrice,
    } : current);
    setPremiumPriceDraft(String(nextPrice));
    window.dispatchEvent(new Event("peakscore-profile-updated"));
    setSavingPremiumPrice(false);
  }

  function openPremiumAdmin() {
    const catalogCount = premiumSummary.premiumVideoCount + premiumSummary.premiumMaterialCount;
    const suggested = getSuggestedPremiumPrice(premiumSummary.premiumVideoCount, premiumSummary.premiumMaterialCount);
    const savedPriceIsAvailable = PREMIUM_PRICE_OPTIONS.some(
      (option) => option.value === creatorPremiumPrice && isPremiumPriceAvailable(option.minimumItems, catalogCount),
    );
    setPremiumPriceDraft(String(savedPriceIsAvailable ? creatorPremiumPrice : suggested));
    setPremiumAdminTab("price");
    setPremiumAdminOpen(true);
    setError("");
  }

  function openAssetMenu(event: MouseEvent<HTMLElement>, kind: "avatar" | "banner") {
    event.preventDefault();
    const width = 200;
    const hasExistingAsset = kind === "avatar" ? Boolean(profile?.avatar_url) : Boolean(profile?.profile_banner_url);
    const height = hasExistingAsset ? 84 : 44;
    setAssetMenu({
      kind,
      x: Math.max(10, Math.min(event.clientX, window.innerWidth - width - 10)),
      y: Math.max(10, Math.min(event.clientY, window.innerHeight - height - 10)),
    });
  }

  function handleAssetFileSelection(kind: "avatar" | "banner", event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    setAssetMenu(null);
    if (!file || uploadingAsset || deletingAsset) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setError("La imagen debe ser PNG, JPG o WebP y pesar máximo 8 MB.");
      return;
    }

    setError("");
    if (kind === "avatar") {
      setAvatarCropFile(file);
      setAvatarCropZoom(1);
      setAvatarCropX(50);
      setAvatarCropY(50);
      setAvatarCropUrl(URL.createObjectURL(file));
      return;
    }
    void uploadAssetFile(kind, file);
  }

  async function uploadAssetFile(kind: "avatar" | "banner", file: File): Promise<boolean> {
    if (uploadingAsset || deletingAsset) return false;
    setUploadingAsset(kind);
    setError("");
    try {
      const form = new FormData();
      form.append("asset_type", kind);
      form.append("file", file);
      const response = await fetch("/api/profile/assets", { method: "POST", body: form });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.assetUrl) {
        throw new Error(result?.error || "No se pudo actualizar la imagen.");
      }

      setProfile((current) => current ? {
        ...current,
        ...(kind === "avatar" ? { avatar_url: result.assetUrl } : { profile_banner_url: result.assetUrl }),
      } : current);
      window.dispatchEvent(new Event("peakscore-profile-updated"));
      return true;
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo actualizar la imagen.");
      return false;
    } finally {
      setUploadingAsset(null);
    }
  }

  function closeAvatarCrop(force = false) {
    if (avatarCropApplying && !force) return;
    if (avatarCropUrl) URL.revokeObjectURL(avatarCropUrl);
    setAvatarCropUrl(null);
    setAvatarCropFile(null);
    setAvatarCropZoom(1);
    setAvatarCropX(50);
    setAvatarCropY(50);
    avatarCropDragRef.current = null;
  }

  function handleAvatarCropPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || avatarCropApplying) return;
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
    if (!avatarCropUrl || !avatarCropFile || avatarCropApplying || uploadingAsset || deletingAsset) return;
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

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
      if (!blob || blob.type !== "image/webp") {
        throw new Error("Este navegador no pudo convertir la foto a WebP. Prueba con otro navegador.");
      }

      const cropped = new File([blob], "peakscore-avatar.webp", {
        type: "image/webp",
        lastModified: Date.now(),
      });
      const uploaded = await uploadAssetFile("avatar", cropped);
      if (uploaded) closeAvatarCrop(true);
    } catch (cropError) {
      setError(cropError instanceof Error ? cropError.message : "No se pudo preparar el recorte del avatar.");
    } finally {
      setAvatarCropApplying(false);
    }
  }

  async function removeAsset(kind: "avatar" | "banner") {
    if (!profile || deletingAsset || uploadingAsset) return;
    setAssetMenu(null);
    setDeletingAsset(kind);
    setError("");
    try {
      const response = await fetch("/api/profile/assets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset_type: kind }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success !== true) {
        throw new Error(result?.error || "No se pudo eliminar la imagen.");
      }

      setProfile((current) => current ? {
        ...current,
        ...(kind === "avatar" ? { avatar_url: null } : { profile_banner_url: null }),
      } : current);
      window.dispatchEvent(new Event("peakscore-profile-updated"));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "No se pudo eliminar la imagen.");
    } finally {
      setDeletingAsset(null);
    }
  }

  function handleNameKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveProfileField("name");
    } else if (event.key === "Escape") {
      setNameDraft(profile?.full_name ?? "");
      setEditingName(false);
    }
  }

  const displayName = profile?.full_name?.trim() || profile?.account_name?.trim().replace(/^@+/, "") || "Profesor PeakScore";
  const creatorPremiumPrice = profile?.creator_premium_monthly_price_cop ?? null;
  const premiumCatalogCount = premiumSummary.premiumVideoCount + premiumSummary.premiumMaterialCount;
  const handle = publicHandle(profile, initialAccountName);
  const fullBio = profile?.profile_bio?.trim() ?? "";
  const mobileBioCharacters = Array.from(fullBio);
  const mobileBioIsLong = mobileBioCharacters.length > 28;
  const mobileBioPreview = mobileBioCharacters.slice(0, 28).join("");
  const desktopBioCharacters = Array.from(fullBio);
  const desktopBioIsLong = desktopBioCharacters.length > 31;
  const desktopBioPreview = desktopBioCharacters.slice(0, 31).join("");
  const joinedDate = profile?.created_at ? new Date(profile.created_at) : null;
  const joinedDateLabel = joinedDate && Number.isFinite(joinedDate.getTime())
    ? joinedDate.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })
    : null;
  const assetBusy = Boolean(uploadingAsset || deletingAsset);

  if (!profile) {
    return (
      <section
        className="w-full min-w-0 max-w-full animate-pulse overflow-hidden"
        role="status"
        aria-label="Cargando perfil del profesor"
        aria-busy="true"
      >
        <div className="aspect-[5/1] w-full min-w-0 max-w-full min-h-[118px] max-h-[245px] rounded-[24px] border border-[#2d2d2d] bg-[#151515] sm:aspect-[6/1]" />
        <div className="grid w-full min-w-0 max-w-full grid-cols-[96px_minmax(0,1fr)] items-start gap-x-4 gap-y-4 overflow-hidden pl-[10px] pr-5 pb-6 pt-5 sm:grid-cols-[192px_minmax(0,1fr)] sm:gap-x-7 sm:pl-[22px] sm:pr-8 sm:pb-7 sm:pt-5">
          <div className="size-[96px] shrink-0 rounded-full border border-[#353535] bg-[#1b1b1b] sm:size-[192px]" />
          <div className="min-w-0 space-y-3 pt-2">
            <div className="h-9 w-64 max-w-full rounded-md bg-[#1b1b1b]" />
            <div className="h-3 w-28 rounded bg-[#1b1b1b]" />
            <div className="h-3 w-52 max-w-full rounded bg-[#1b1b1b]" />
          </div>
          <div className="col-span-2 h-3 w-80 max-w-full rounded bg-[#1b1b1b]" />
          <div className="col-span-2 grid grid-cols-2 gap-2 lg:col-span-1 lg:col-start-2 lg:row-start-3 lg:flex">
            <div className="h-10 w-full rounded-full bg-[#1b1b1b] lg:w-40" />
            <div className="h-10 w-full rounded-full bg-[#1b1b1b] lg:w-40" />
            <div className="col-span-2 mx-auto h-10 w-48 rounded-full bg-[#1b1b1b] lg:mx-0" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {descriptionOpen && (
        <div
          className="fixed inset-0 z-[12000] flex flex-col bg-[#0b0b0b] text-white sm:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={"Descripción de " + displayName}
        >
          <header className="flex min-h-[64px] shrink-0 items-center gap-5 border-b border-white/10 px-5 pt-[env(safe-area-inset-top)]">
            <button
              type="button"
              onClick={() => setDescriptionOpen(false)}
              aria-label="Volver al canal"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10"
            >
              <ArrowLeft className="size-7" strokeWidth={2} />
            </button>
            <h1 className="min-w-0 truncate text-lg font-bold">{displayName}</h1>
          </header>
          <main className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(28px+env(safe-area-inset-bottom))] pt-7">
            <h2 className="text-[25px] font-extrabold tracking-tight">Descripción</h2>
            <p className="mt-5 whitespace-pre-wrap break-words text-[16px] leading-[1.55] text-[#eeeeee]">
              {fullBio || "Este canal todavía no tiene una descripción."}
            </p>

            {(joinedDateLabel || Number.isFinite(stats.total_views)) && (
              <section className="mt-10 border-t border-white/10 pt-7" aria-label="Más información del canal">
                <h2 className="text-[25px] font-extrabold tracking-tight">Más información</h2>
                <div className="mt-6 space-y-6">
                  {joinedDateLabel && (
                    <div className="flex items-center gap-4 text-[16px] text-[#e5e5e5]">
                      <CalendarDays className="size-7 shrink-0 text-white" strokeWidth={1.8} />
                      <span>Se unió el {joinedDateLabel}</span>
                    </div>
                  )}
                  {Number.isFinite(stats.total_views) && (
                    <div className="flex items-center gap-4 text-[16px] text-[#e5e5e5]">
                      <Eye className="size-7 shrink-0 text-white" strokeWidth={1.8} />
                      <span>{formatCount(stats.total_views)} visualizaciones</span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>
      )}
      {descriptionOpen && (
        <div
          className="fixed inset-0 z-[12000] hidden items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-[2px] sm:flex"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDescriptionOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={"Información del canal " + displayName}
            className="relative flex max-h-[min(86dvh,860px)] w-full max-w-[540px] flex-col overflow-hidden rounded-[14px] border border-white/10 bg-[#242424] text-white shadow-[0_24px_80px_rgba(0,0,0,.65)]"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-center justify-between gap-4 px-6 py-5">
              <h1 className="min-w-0 truncate text-[20px] font-extrabold">{displayName}</h1>
              <button
                type="button"
                onClick={() => setDescriptionOpen(false)}
                aria-label="Cerrar información del canal"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10"
              >
                <X className="size-6" />
              </button>
            </header>
            <main className="min-h-0 flex-1 overflow-y-auto px-6 pb-7 pt-2 [scrollbar-color:#777_transparent] [scrollbar-width:thin]">
              <h2 className="text-[21px] font-extrabold tracking-tight">Descripción</h2>
              <p className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-[1.6] text-[#eeeeee]">
                {fullBio || "Este canal todavía no tiene una descripción."}
              </p>
              <section className="mt-8 border-t border-white/10 pt-6" aria-label="Más información del canal">
                <h2 className="text-[21px] font-extrabold tracking-tight">Más información</h2>
                <div className="mt-5 space-y-5">
                  {joinedDateLabel && (
                    <div className="flex items-center gap-4 text-[15px] text-[#e5e5e5]">
                      <CalendarDays className="size-6 shrink-0 text-white" strokeWidth={1.8} />
                      <span>Se unió el {joinedDateLabel}</span>
                    </div>
                  )}
                </div>
              </section>
            </main>
          </section>
        </div>
      )}

      <button
        type="button"
        className="creator-channel-profile-banner group/banner relative block aspect-[5/1] min-h-[118px] max-h-[245px] w-full cursor-pointer overflow-hidden rounded-[24px] border border-[#2d2d2d] bg-[radial-gradient(ellipse_at_50%_0%,#303030_0%,#171717_48%,#090909_100%)] p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:aspect-[6/1]"
        onClick={(event) => openAssetMenu(event, "banner")}
        onContextMenu={(event) => openAssetMenu(event, "banner")}
        aria-label="Opciones del banner"
        title="Cambiar o eliminar banner"
      >
        <Image
          src={profile?.profile_banner_url || "/images/profile/default-new-member-banner.png"}
          alt="Banner del canal"
          fill
          unoptimized
          sizes="(max-width: 640px) 100vw, 1440px"
          className="object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10 transition-colors duration-150 group-hover/banner:bg-black/25" />
        {!profile?.profile_banner_url && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        )}
        <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/0 text-white opacity-0 transition-colors duration-150 group-hover/banner:bg-black/35 group-hover/banner:opacity-100">
          <Pencil className="h-5 w-5" strokeWidth={2.2} />
        </span>
      </button>

      <div className="creator-channel-profile-layout grid grid-cols-[96px_minmax(0,1fr)] items-start gap-x-4 gap-y-4 pl-[10px] pr-5 pb-6 pt-5 sm:grid-cols-[192px_minmax(0,1fr)] sm:gap-x-7 sm:pl-[22px] sm:pr-8 sm:pb-7 lg:gap-y-2">
        <button
          type="button"
          className="creator-channel-profile-avatar group/avatar relative top-[10px] -mt-1 col-start-1 row-start-1 size-[96px] shrink-0 cursor-pointer overflow-hidden rounded-full border border-[#454545] bg-[#202020] p-0 shadow-[0_7px_24px_rgba(0,0,0,.35)] outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:size-[192px] lg:-mt-2 lg:row-span-3"
          onClick={(event) => openAssetMenu(event, "avatar")}
          onContextMenu={(event) => openAssetMenu(event, "avatar")}
          aria-label="Opciones de foto de perfil"
          title="Cambiar o eliminar foto de perfil"
        >
          <Image
            src={profile?.avatar_url || "/avatars/default-user.png"}
            alt={displayName}
            fill
            unoptimized
            sizes="148px"
            className="object-cover"
          />
          <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/0 text-white opacity-0 transition-colors duration-150 group-hover/avatar:bg-black/40 group-hover/avatar:opacity-100">
            <Pencil className="h-5 w-5" strokeWidth={2.2} />
          </span>
          {(uploadingAsset === "avatar" || deletingAsset === "avatar") && (
            <span className="absolute inset-0 z-20 flex items-center justify-center bg-black/65">
              <LoaderCircle className="h-6 w-6 animate-spin text-white" />
            </span>
          )}
        </button>

        <div className="creator-channel-profile-identity col-start-2 row-start-1 min-w-0 lg:col-start-2 lg:row-start-1">
          <div className="flex flex-wrap items-center gap-2">
            {editingName ? (
              <div ref={nameEditorRef} className="flex min-w-0 flex-1 items-center gap-2">
                <input
                  autoFocus
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value.slice(0, 60))}
                  onKeyDown={handleNameKeyDown}
                  maxLength={60}
                  aria-label="Nombre del canal"
                  className="h-11 min-w-0 flex-1 border-b border-[#6b7b70] bg-transparent text-2xl font-extrabold text-white outline-none sm:text-3xl"
                />
                <button type="button" onClick={() => void saveProfileField("name")} disabled={Boolean(savingField)} aria-label="Guardar nombre" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-black disabled:opacity-50">
                  {savingField === "name" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => { setNameDraft(profile?.full_name ?? ""); setEditingName(false); }} disabled={Boolean(savingField)} aria-label="Cancelar nombre" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-[#444] text-[#c7cec8] disabled:opacity-50">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { setNameDraft(profile?.full_name ?? ""); setEditingName(true); setError(""); }}
                className="group inline-flex min-w-0 max-w-full items-center gap-2 text-left"
                title="Haz clic para cambiar el nombre"
              >
                <h1 id="creator-teacher-profile-title" className="relative top-[7px] truncate text-[28px] font-extrabold tracking-[-.04em] text-white sm:top-0 sm:text-[36px]">{displayName}</h1>
                <Pencil className="h-4 w-4 shrink-0 text-[#707970] opacity-0 transition group-hover:opacity-100" />
              </button>
            )}
            <span className="group/verification relative inline-flex shrink-0 items-center">
              {profile.creator_is_verified && <CreatorVerificationBadge />}
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 flex w-max min-w-[238px] -translate-y-1/2 translate-x-1.5 flex-nowrap items-center gap-1.5 rounded-xl border border-[#bd75f0]/70 bg-[linear-gradient(135deg,#35104f_0%,#210b35_100%)] pl-1.5 pr-3 py-2 text-white opacity-0 shadow-[0_10px_30px_rgba(93,26,143,.42)] transition-all duration-200 group-hover/verification:translate-x-0 group-hover/verification:opacity-100 group-focus-within/verification:translate-x-0 group-focus-within/verification:opacity-100">
                <Image unoptimized
                  src="/images/creator/video-icon.webp"
                  alt=""
                  width={54}
                  height={34}
                  className="h-[34px] w-[54px] shrink-0 rounded-md object-contain"
                />
                <span className="whitespace-nowrap text-[13px] font-extrabold leading-none">Profesor verificado</span>
              </span>
            </span>
          </div>

          <div className="mt-0">
            <p className="text-sm font-semibold leading-tight text-[#d9dfda]">{handle}</p>
          </div>
          <div className="mt-1 flex w-full min-w-0 flex-nowrap items-center gap-x-2 gap-y-0 whitespace-nowrap text-[11px] text-[#d9dfda] sm:w-auto sm:flex-wrap sm:gap-x-4 sm:gap-y-1 sm:text-xs" aria-label="Estadísticas del canal">
            <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={formatCount(stats.followers) + " seguidores"} title="Seguidores">
              <CreatorChannelMetricIcon kind="followers" />
              <CreatorStatsAnimatedNumber value={stats.followers} />
            </span>
            <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={formatCount(stats.likes) + " likes"} title="Me gusta">
              <CreatorChannelMetricIcon kind="likes" />
              <CreatorStatsAnimatedNumber value={stats.likes} />
            </span>
            <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={formatCount(stats.published_courses) + " videos"} title="Videos">
              <CreatorChannelMetricIcon kind="videos" />
              <CreatorStatsAnimatedNumber value={stats.published_courses} />
            </span>
            <span className="inline-flex min-w-0 shrink-0 items-center gap-1" aria-label={formatCount(stats.total_views) + " vistas"} title="Vistas">
              <CreatorChannelMetricIcon kind="views" />
              <CreatorStatsAnimatedNumber value={stats.total_views} />
            </span>
          </div>

        </div>

        <div className="creator-channel-profile-bio relative col-span-2 min-w-0 max-w-[850px] lg:col-span-1 lg:col-start-2 lg:row-start-2">
            <div className="w-full max-w-[850px]">
            {editingBio ? (
              <div ref={bioEditorRef} className="max-w-[760px]">
                <textarea
                  ref={bioTextareaRef}
                  autoFocus
                  value={bioDraft}
                  onChange={(event) => setBioDraft(event.target.value.slice(0, 280))}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      if (emojiPickerOpen) {
                        setEmojiPickerOpen(false);
                      } else if (savingField !== "bio") {
                        setBioDraft(profile?.profile_bio ?? "");
                        setEditingBio(false);
                        setEmojiPickerOpen(false);
                      }
                    }
                  }}
                  maxLength={280}
                  rows={1}
                  aria-label="Descripción del canal"
                  className="block min-h-[34px] w-full resize-none overflow-hidden border-0 border-b border-[#4a4a4a] bg-transparent px-0 py-1 text-sm leading-6 text-white outline-none placeholder:text-[#929292] transition-colors focus:border-[#858f87]"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[10px] text-[#747e76]">{bioDraft.length}/280</span>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setEmojiPickerOpen((open) => !open)}
                        aria-label="Insertar emoji educativo"
                        aria-haspopup="true"
                        aria-expanded={emojiPickerOpen}
                        className="inline-flex size-9 items-center justify-center border-0 bg-transparent text-white transition-colors hover:text-white/80"
                      >
                        <Smile className="relative left-[5px] h-4 w-4" strokeWidth={1.8} />
                      </button>
                      {emojiPickerOpen && (
                        <div aria-label="Emojis educativos" className="absolute bottom-full left-0 z-30 mb-2 grid w-[184px] grid-cols-5 gap-1 rounded-xl border border-[#414141] bg-[#171717] p-2 shadow-[0_12px_32px_rgba(0,0,0,.55)]">
                          {BIO_EMOJIS.map((item) => (
                            <button
                              key={item.emoji}
                              type="button"
                              onClick={() => insertBioEmoji(item.emoji)}
                              title={item.label}
                              aria-label={item.label}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-lg transition hover:bg-white/[.1]"
                            >
                              {item.emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={() => { setBioDraft(profile?.profile_bio ?? ""); setEditingBio(false); setEmojiPickerOpen(false); }} disabled={Boolean(savingField)} className="rounded-full px-3 py-2 text-xs font-semibold text-[#b1bab3] hover:bg-white/[.06]">Cancelar</button>
                    <button type="button" onClick={() => void saveProfileField("bio")} disabled={Boolean(savingField)} className="inline-flex h-9 items-center justify-center rounded-full bg-white px-4 text-xs font-bold text-black disabled:opacity-50">
                      {savingField === "bio" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Guardar descripción"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex max-w-[850px] flex-wrap items-center gap-x-4 gap-y-1">
                <p className="hidden text-sm leading-6 text-[#c2c8c3] sm:block">
                  {desktopBioIsLong ? (
                    <>
                      {desktopBioPreview}
                      <button
                        type="button"
                        onClick={() => setDescriptionOpen(true)}
                        className="ml-1 inline font-bold text-white underline underline-offset-2"
                        aria-label="Ver descripción completa e información del canal"
                      >
                        ...Ver más
                      </button>
                    </>
                  ) : fullBio || "Añade una descripción para contarles a tus estudiantes quién eres y qué enseñas."}
                </p>
                <p className="text-sm leading-6 text-[#c2c8c3] sm:hidden">
                  {mobileBioIsLong ? (
                    <>
                      {mobileBioPreview}
                      <button
                        type="button"
                        onClick={() => setDescriptionOpen(true)}
                        className="ml-1 inline font-bold text-white underline underline-offset-2"
                        aria-label="Ver descripción completa"
                      >
                        ...Ver más
                      </button>
                    </>
                  ) : fullBio || "Añade una descripción para contarles a tus estudiantes quién eres y qué enseñas."}
                </p>
                <button
                  type="button"
                  onClick={() => { setBioDraft(profile?.profile_bio ?? ""); setEditingBio(true); setError(""); }}
                  className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[#79857c] transition hover:text-white"
                >
                  <Pencil className="h-3 w-3" /> Editar descripción
                </button>
              </div>
            )}
            </div>
          </div>

          <div className="creator-channel-profile-actions col-span-2 mt-1 grid grid-cols-2 items-center gap-2 lg:col-span-1 lg:col-start-2 lg:row-start-3 lg:flex lg:flex-wrap">
            <Link href="/profesor/contenido?tipo=course" className="hidden h-10 w-full items-center justify-center whitespace-nowrap rounded-full bg-white sm:inline-flex px-2 text-[11px] font-extrabold text-black transition hover:bg-[#e8e8e8] sm:px-5 sm:text-xs lg:w-auto">
              Administrar videos
            </Link>
            <Link href="/profesor/contenido?tipo=material" className="hidden h-10 w-full items-center justify-center whitespace-nowrap rounded-full border border-[#444] sm:inline-flex px-2 text-[11px] font-bold text-[#e5e9e5] transition hover:bg-white/[.07] sm:px-5 sm:text-xs lg:w-auto">
              Administrar material
            </Link>
            <button
              type="button"
              onClick={openPremiumAdmin}
              className="col-span-2 inline-flex h-10 w-fit min-w-[190px] items-center justify-center justify-self-center rounded-full border border-[#d3a82e] bg-[#211a0b] px-5 text-xs font-extrabold text-[#f5d36c] transition hover:bg-[#382a0b] lg:col-span-1 lg:justify-self-auto"
            >
              Administrar Premium
            </button>
          </div>
      </div>

      {premiumAdminOpen && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center overflow-y-auto bg-black/80 px-3 py-4 backdrop-blur-md sm:px-5"
          role="presentation"
          onClick={() => !savingPremiumPrice && setPremiumAdminOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-premium-admin-title"
            className="creator-premium-admin-frame relative my-auto w-full max-w-[900px] max-h-[calc(100dvh-32px)] overflow-hidden rounded-[24px] border-2 border-transparent text-white"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-[#4e4020] px-5 py-4 sm:px-6">
              <div>
                <h2 id="creator-premium-admin-title" className="text-lg font-black sm:text-xl">Administrar Premium</h2>
              </div>
              <button type="button" onClick={() => setPremiumAdminOpen(false)} disabled={savingPremiumPrice} aria-label="Cerrar Administrar Premium" className="inline-flex size-8 shrink-0 items-center justify-center text-white transition hover:text-[#ffd84d] disabled:opacity-40">
                <X className="size-5" />
              </button>
            </header>

            <div className="grid grid-cols-2 gap-1 border-b border-[#383124] px-4 py-3 sm:px-6">
              {([
                { id: "price", label: "Precio" },
                { id: "preview", label: "Vista previa" },
              ] as const).map(({ id, label }) => (
                <button key={id} type="button" role="tab" aria-selected={premiumAdminTab === id} onClick={() => setPremiumAdminTab(id)} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-2 text-xs font-bold transition sm:text-sm ${
                  premiumAdminTab === id
                    ? "border-[#e9bf3d] bg-[#30240c] text-[#ffdf75] shadow-[0_0_14px_rgba(255,194,40,.13)]"
                    : "border-[#3b3b3b] bg-[#111] text-[#c5c5c5] hover:bg-white/[.05]"
                }`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="creator-premium-admin-scroll max-h-[min(66dvh,620px)] min-w-0 overflow-y-auto overflow-x-clip px-4 py-4 sm:px-6 sm:py-5">
              {premiumAdminTab === "price" && (
                <div>
                  <div className="grid gap-4 md:grid-cols-[1fr_230px]">
                    <div>
                      <h3 className="relative -top-3 text-sm font-extrabold">Precio mensual (COP)</h3>
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {PREMIUM_PRICE_OPTIONS.map((option) => {
                          const selected = Number(premiumPriceDraft) === option.value;
                          const recommended = getSuggestedPremiumPrice(premiumSummary.premiumVideoCount, premiumSummary.premiumMaterialCount) === option.value;
                          // Keep all four tiers selectable while their visual styles are being reviewed. Save validation remains enforced below.
                          const available = true;
                          const tierAccent = option.tone === "basic"
                            ? "#35e27d"
                            : option.tone === "balanced"
                              ? "#e8ba35"
                              : option.tone === "complete"
                                ? "#b65bea"
                                : "#a65bfa";
                          const tierLetterStyle = {
                            fontFamily: "var(--font-name-jellybean), Chicle, cursive",
                            fontWeight: 400,
                            color: "#fff",
                            WebkitTextStroke: `0.65px ${tierAccent}`,
                            textShadow: "none",
                            letterSpacing: "1px",
                          };
                          const borderStyle = option.tone === "basic"
                            ? { backgroundImage: "linear-gradient(#080b09,#080b09), linear-gradient(135deg,#baffd2,#20d876,#087b40)" }
                            : option.tone === "balanced"
                              ? { backgroundImage: "linear-gradient(#0b0a06,#0b0a06), linear-gradient(135deg,#fff0a4,#e7b92d,#8c6812)" }
                              : option.tone === "complete"
                                ? { backgroundImage: "linear-gradient(#0a080d,#0a080d), linear-gradient(135deg,#f1c5ff,#aa52eb,#58228e)" }
                                : { backgroundImage: "linear-gradient(#080808,#080808), linear-gradient(120deg,#9a53ef,#55ed9b,#7b45d9,#55ed9b)" };
                          return (
                            <button
                              key={option.value}
                              type="button"
                              aria-pressed={selected}
                              aria-disabled={!available}
                              disabled={!available}
                              title={!available ? `Requiere al menos ${option.minimumItems} publicaciones Premium` : undefined}
                              onClick={() => {
                                if (!available) return;
                                void playMeetingEventSound("interface-click");
                                setPremiumPriceDraft(String(option.value));
                              }}
                              className={`creator-premium-tier-card relative flex min-h-[118px] flex-col items-center justify-center rounded-xl border border-transparent p-2 text-center transition ${
                                selected
                                  ? "scale-[1.015]"
                                  : "hover:-translate-y-0.5"
                              } ${!available ? "cursor-not-allowed opacity-30 grayscale" : "cursor-pointer"} ${option.tone === "specialized" ? "creator-premium-specialized-border" : ""}`}
                              style={{
                                ...borderStyle,
                                backgroundClip: "padding-box, border-box",
                                backgroundOrigin: "border-box",
                                ...(!available ? { filter: "grayscale(1)", boxShadow: "none" } : {}),
                              }}
                            >
                              {recommended && (
                                <span
                                  className="absolute -top-3 rounded-full border border-[#a7ffc5] bg-[#168a49] px-3 py-1 text-[11px] font-black leading-none text-white sm:text-xs"
                                  style={PREMIUM_YOLANDA_STYLE}
                                >
                                  Recomendado
                                </span>
                              )}
                              <span
                                className="creator-premium-yolanda-type text-[15px] font-black text-white"
                                style={tierLetterStyle}
                              >
                                {option.label}
                              </span>
                              <strong
                                className="creator-premium-yolanda-type mt-1 text-[22px] font-black text-white"
                                style={tierLetterStyle}
                              >
                                {formatCop(option.value)}
                              </strong>
                              <span className="mt-0.5 text-[10px] text-[#d5d5d5]" style={PREMIUM_YOLANDA_STYLE}>/ mes</span>
                              <span className="mt-1 text-[9px] text-[#bdbdbd]">{option.detail}</span>
                              {!available && (
                                <span className="mt-1 text-[9px] font-semibold text-[#777]">Requiere {option.minimumItems} publicaciones</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <aside className="creator-premium-range-card rounded-xl border border-transparent bg-[#050505] p-4">
                      <h3 className="text-xs font-bold text-[#f5d981]">Rango de PeakScore</h3>
                      <p className="creator-premium-range-glow mt-2 text-xl font-black">$4.900 – $19.900</p>
                      <p className="mt-1 text-[10px] text-[#f5df9b]" style={{ ...PREMIUM_YOLANDA_STYLE, transform: "translateX(60px)" }}>COP al mes</p>
                      <p className="mt-3 text-xs leading-5 text-[#e2d4af]">Los niveles superiores se habilitan con más contenido Premium publicado.</p>
                    </aside>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3e3e3e] bg-[#111] px-4 py-3">
                    <div>
                      <p className="text-xs font-bold text-white">Tu catálogo Premium</p>
                      <p className="mt-1 text-[10px] text-[#aaa]">{formatCount(premiumSummary.premiumVideoCount)} videos · {formatCount(premiumSummary.premiumMaterialCount)} materiales</p>
                    </div>
                    <p className="creator-premium-catalog-price text-sm font-extrabold text-[#ffdc68]">
                      {PREMIUM_PRICE_OPTIONS.some((option) => option.value === Number(premiumPriceDraft) && isPremiumPriceAvailable(option.minimumItems, premiumCatalogCount)) ? formatCop(Number(premiumPriceDraft)) + " / mes" : "Elige un precio"}
                    </p>
                  </div>
                  {premiumSummary.premiumVideoCount + premiumSummary.premiumMaterialCount === 0 && <p className="mt-3 text-xs text-[#f0bb81]">Publica contenido Premium para activar el precio.</p>}
                </div>
              )}

              {premiumAdminTab === "preview" && (
                <section className="relative mx-auto w-full max-w-[740px] overflow-hidden rounded-[24px] border-2 border-[#e8b932] bg-[radial-gradient(ellipse_at_50%_0%,#211b0d_0%,#090909_43%,#050505_100%)] p-3.5 text-white shadow-[0_0_18px_rgba(255,193,30,.38),0_0_54px_rgba(255,174,0,.16)] sm:p-5">
                  <div className="pointer-events-none absolute inset-0 rounded-[22px] border border-[#fff1b0]/35" />

                  <div className="relative z-[1] text-center">
                    <h3 className="translate-y-[18px] font-black text-[clamp(19px,2.7vw,27px)] tracking-[.015em] text-white [font-family:var(--font-silkscreen),monospace]">
                      CONTENIDO
                    </h3>
                    <CreatorPremiumGummyWordmark className="creator-premium-preview-wordmark mx-auto" />
                    <p className="-translate-y-[18px] text-base font-extrabold text-white sm:text-lg">de este canal</p>
                    <p className="mx-auto -mt-1 max-w-[580px] text-xs leading-5 text-[#c8c8ce] sm:text-sm">
                      Desbloquea el contenido exclusivo que {displayName} ha publicado en este canal.
                    </p>
                  </div>

                  <div className="relative z-[1] mt-4 grid gap-3 sm:grid-cols-2">
                    <section className="rounded-[18px] border border-[#c43cff] bg-[linear-gradient(145deg,rgba(95,20,129,.28),rgba(26,12,42,.82))] p-3 shadow-[0_0_16px_rgba(177,48,255,.18)]">
                      <div className="flex items-center gap-3">
                        <Image
                          src="/images/creator/video-icon.webp"
                          alt=""
                          width={48}
                          height={48}
                          unoptimized
                          className="size-12 shrink-0 object-contain"
                        />
                        <div>
                          <h4 className="text-base font-black text-white">Contenido</h4>
                          <p className="mt-0.5 text-xs font-semibold text-[#e8c8ff]">
                            Videos Premium ({formatCount(premiumSummary.premiumVideoCount)})
                          </p>
                        </div>
                      </div>
                      <ul className="mt-3 space-y-2 text-xs leading-[1.35rem] text-[#f1eafa]">
                        <li className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                          <span>{formatCount(premiumSummary.premiumVideoCount)} videos y clases exclusivas</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                          <span>Materias: {premiumSummary.subjects.length ? premiumSummary.subjects.join(", ") : "Contenido"}</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                          <span>Clases publicadas por este profesor</span>
                        </li>
                      </ul>
                    </section>

                    <section className="rounded-[18px] border border-[#397dff] bg-[linear-gradient(145deg,rgba(22,68,141,.3),rgba(9,23,48,.86))] p-3 shadow-[0_0_16px_rgba(47,114,255,.18)]">
                      <div className="flex items-center gap-3">
                        <Image
                          src="/images/creator/material-icon.webp"
                          alt=""
                          width={48}
                          height={48}
                          unoptimized
                          className="size-12 shrink-0 object-contain"
                        />
                        <div>
                          <h4 className="text-base font-black text-white">Material</h4>
                          <p className="mt-0.5 text-xs font-semibold text-[#c8dcff]">
                            Material Premium ({formatCount(premiumSummary.premiumMaterialCount)})
                          </p>
                        </div>
                      </div>
                      {premiumSummary.materialBreakdown.length > 0 ? (
                        <ul className="mt-3 space-y-2 text-xs leading-[1.35rem] text-[#edf4ff]">
                          {premiumSummary.materialBreakdown.slice(0, 5).map((item) => (
                            <li key={item.type} className="flex items-start gap-2">
                              <Check className="mt-0.5 size-4 shrink-0 text-[#24e94e]" strokeWidth={3} />
                              <span className="min-w-0 flex-1">{premiumMaterialLabel(item.type)}</span>
                              <span className="shrink-0 font-extrabold text-[#ffe17a]">({formatCount(item.count)})</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-xs leading-5 text-[#c5d6f1]">
                          El profesor todavía no ha publicado materiales Premium en este canal.
                        </p>
                      )}
                    </section>
                  </div>

                  <div className="relative z-[1] mt-4 flex flex-col items-center justify-between gap-2 rounded-[16px] border border-[#d9aa28] bg-[linear-gradient(110deg,rgba(79,54,8,.45),rgba(10,10,10,.88),rgba(79,54,8,.45))] px-3 py-3 sm:flex-row sm:px-5">
                    <span className="text-sm font-bold text-[#f2e5c7]">Precio del canal</span>
                    {creatorPremiumPrice !== null ? (
                      <div className="text-center sm:text-right">
                        <strong className="text-[clamp(24px,4vw,34px)] font-black text-[#ffd84d] drop-shadow-[0_0_12px_rgba(255,191,0,.35)]">
                          {formatCop(creatorPremiumPrice)}
                        </strong>
                        <span className="ml-2 text-sm font-semibold text-[#ddd]">/ mes</span>
                      </div>
                    ) : (
                      <span className="text-sm font-semibold text-[#e9d7a8]">El profesor aún no configura el precio.</span>
                    )}
                  </div>

                  <div className="relative z-[1] mt-4 flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      disabled={creatorPremiumPrice === null}
                      className="w-full max-w-[380px] rounded-full border-2 border-[#e6b72d] bg-white px-5 py-3 text-center text-base font-black text-black shadow-[0_0_16px_rgba(255,198,36,.24)] transition disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="creator-premium-preview-chroma">Obtener Premium</span>
                    </button>
                    {creatorPremiumPrice === null ? (
                      <p className="text-center text-xs text-[#b7ab8e]">El botón se habilitará cuando el profesor configure el precio.</p>
                    ) : (
                      <p className="text-center text-xs text-[#b7ab8e]">El precio corresponde únicamente a este canal.</p>
                    )}
                  </div>
                </section>
              )}
            </div>

            {error && <p role="alert" className="border-t border-[#5b2929] bg-[#291313] px-5 py-2 text-xs text-[#ffb5b5]">{error}</p>}

            <footer className="relative -top-2.5 flex flex-wrap items-center justify-end gap-2 bg-black/30 px-4 py-3 sm:px-6">
              <button type="button" onClick={() => setPremiumAdminOpen(false)} disabled={savingPremiumPrice} className="inline-flex h-10 items-center justify-center rounded-full border border-[#4c4c4c] px-5 text-xs font-bold text-[#dedede] transition hover:bg-white/[.06] disabled:opacity-40">Cancelar</button>
              <button type="button" onClick={() => void savePremiumPrice()} disabled={savingPremiumPrice || premiumCatalogCount < 1 || !PREMIUM_PRICE_OPTIONS.some((option) => option.value === Number(premiumPriceDraft) && isPremiumPriceAvailable(option.minimumItems, premiumCatalogCount))} className="inline-flex h-10 min-w-[150px] items-center justify-center gap-2 rounded-full bg-[#ffd43b] px-5 text-xs font-black text-black shadow-[0_0_17px_rgba(255,198,36,.22)] transition hover:bg-[#ffe27d] disabled:cursor-not-allowed disabled:opacity-40">
                {savingPremiumPrice ? <LoaderCircle className="size-4 animate-spin" /> : "Guardar cambios"}
              </button>
            </footer>
          </section>
          <style jsx global>{`
            .creator-premium-admin-scroll {
              scrollbar-width: thin;
              scrollbar-color: #858585 transparent;
              scrollbar-gutter: stable;
            }
            .creator-premium-admin-scroll::-webkit-scrollbar {
              width: 6px;
              height: 6px;
              background: transparent;
            }
            .creator-premium-admin-scroll::-webkit-scrollbar-track,
            .creator-premium-admin-scroll::-webkit-scrollbar-track-piece {
              background: transparent;
            }
            .creator-premium-admin-scroll::-webkit-scrollbar-thumb {
              background: #858585;
              border: 0;
              border-radius: 999px;
            }
            .creator-premium-admin-scroll::-webkit-scrollbar-thumb:hover {
              background: #b0b0b0;
            }
            @keyframes creatorPremiumPreviewChroma {
              0% { background-position: 0% 50%; }
              100% { background-position: 300% 50%; }
            }
            @keyframes creatorPremiumPreviewGummyChroma {
              0%, 100% { filter: saturate(1.35) drop-shadow(0 4px 0 rgba(34,10,48,.78)); }
              50% { filter: saturate(1.65) drop-shadow(0 4px 0 rgba(34,10,48,.78)); }
            }
            @keyframes creatorPremiumPreviewGummyShine {
              0%, 12% { background-position: -120% 0, 0 0; }
              58%, 100% { background-position: 220% 0, 0 0; }
            }
            .creator-premium-preview-wordmark {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              gap: 2px;
              width: fit-content;
              max-width: 100%;
              overflow: visible;
              padding: .12em .1em .2em;
              font-family: var(--font-name-sakura), system-ui, sans-serif;
              font-size: clamp(34px, 5.3vw, 62px);
              font-weight: 400;
              font-style: normal;
              letter-spacing: 0;
              line-height: 1.12;
              white-space: nowrap;
              animation: creatorPremiumPreviewGummyChroma 18s linear infinite;
            }
            .creator-premium-preview-wordmark > span {
              display: inline-block;
              flex: 0 0 auto;
              padding: .08em .006em .18em;
              line-height: 1.28;
              color: transparent;
              background-clip: text;
              -webkit-background-clip: text;
              -webkit-text-fill-color: transparent;
              -webkit-text-stroke: .65px rgba(255,255,255,.22);
              text-shadow: none;
              background-repeat: no-repeat;
              background-size: 210% 100%, 100% 100%;
              background-position: -120% 0, 0 0;
              animation: creatorPremiumPreviewGummyShine 5.8s ease-in-out infinite;
              overflow: visible;
            }
            .creator-premium-preview-chroma {
              background-image: linear-gradient(100deg,#ff00c8 0%,#ff3b9f 12%,#a000ff 26%,#315bff 40%,#00d8ff 54%,#00f0ad 68%,#eaff00 81%,#ff8500 92%,#ff00c8 100%);
              background-size: 300% 100%;
              background-clip: text;
              -webkit-background-clip: text;
              color: transparent;
              -webkit-text-fill-color: transparent;
              animation: creatorPremiumPreviewChroma 5s linear infinite;
            }
            @media (prefers-reduced-motion: reduce) {
              .creator-premium-preview-wordmark,
              .creator-premium-preview-wordmark > span,
              .creator-premium-preview-chroma { animation: none !important; }
            }
            @keyframes creatorPremiumChromaShift {
              0%, 100% { background-position: 0% 50%; }
              50% { background-position: 100% 50%; }
            }
            @keyframes creatorPremiumChromaGlow {
              0%, 100% { box-shadow: 0 0 10px rgba(154,83,239,.28), 0 0 24px rgba(85,237,155,.17); }
              50% { box-shadow: 0 0 18px rgba(154,83,239,.46), 0 0 36px rgba(85,237,155,.3); }
            }
            @keyframes creatorPremiumGoldGlow {
              0%, 100% { box-shadow: 0 0 8px rgba(255,205,75,.26), 0 0 20px rgba(255,185,38,.14); }
              50% { box-shadow: 0 0 15px rgba(255,211,77,.48), 0 0 30px rgba(255,185,38,.27); }
            }
            .creator-premium-admin-frame {
              border: 2px solid transparent;
              background:
                radial-gradient(ellipse at 50% 0%,#201908 0%,#090909 48%,#050505 100%) padding-box,
                linear-gradient(125deg,#9a53ef 0%,#55ed9b 30%,#f4d26d 52%,#55ed9b 75%,#9a53ef 100%) border-box;
              background-size: 100% 100%, 260% 260%;
              animation: creatorPremiumChromaShift 5s linear infinite, creatorPremiumChromaGlow 3.8s ease-in-out infinite;
            }
            .creator-premium-range-card {
              background:
                linear-gradient(#050505,#050505) padding-box,
                linear-gradient(125deg,#fff0a6 0%,#d5a52b 30%,#ffe28a 60%,#936a16 100%) border-box;
              border: 1.5px solid transparent;
              animation: creatorPremiumGoldGlow 3.8s ease-in-out infinite;
            }
            .creator-premium-specialized-border {
              background-size: 100% 100%, 240% 240% !important;
              animation: creatorPremiumChromaShift 4s linear infinite;
            }
            .creator-premium-catalog-price {
              color: transparent !important;
              background-image: linear-gradient(100deg,#a65bfa 0%,#54efa1 48%,#a65bfa 100%);
              background-size: 220% auto;
              background-clip: text;
              -webkit-background-clip: text;
              animation: creatorPremiumChromaShift 4s linear infinite;
              filter: drop-shadow(0 0 6px rgba(95,232,160,.4));
            }
            .creator-premium-yolanda-type {
              font-family: var(--font-name-jellybean), "Chicle", cursive;
              font-weight: 400;
              letter-spacing: 1px;
              paint-order: stroke fill;
              text-shadow: none !important;
            }
            .creator-premium-range-glow {
              color: #ffd34d !important;
              text-shadow: 0 0 8px rgba(255,211,77,.58), 0 0 18px rgba(255,190,45,.34);
            }
          `}</style>
        </div>
      )}

      {error && (
        <div className="px-5 py-3 sm:px-8">
          <p role="alert" className="text-xs text-[#e89b9b]">{error}</p>
        </div>
      )}

      <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleAssetFileSelection("avatar", event)} className="sr-only" />
      <input ref={bannerInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleAssetFileSelection("banner", event)} className="sr-only" />

      {assetMenu && (
        <div className="fixed inset-0 z-[10200]" onClick={() => setAssetMenu(null)} onContextMenu={(event) => { event.preventDefault(); setAssetMenu(null); }}>
          <div
            role="menu"
            aria-label={assetMenu.kind === "avatar" ? "Opciones de foto de perfil" : "Opciones de banner"}
            className="fixed w-[200px] overflow-hidden rounded-xl border border-[#3b3b3b] bg-[#171717] py-1 text-white shadow-[0_16px_45px_rgba(0,0,0,.65)]"
            style={{ top: assetMenu.y, left: assetMenu.x }}
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" role="menuitem" onClick={() => (assetMenu.kind === "avatar" ? avatarInputRef.current : bannerInputRef.current)?.click()} disabled={assetBusy} className="flex h-10 w-full items-center px-3 text-left text-[11px] font-semibold transition hover:bg-white/[.07] disabled:opacity-40">
              {assetMenu.kind === "avatar" ? "Subir foto de perfil" : "Subir banner"}
            </button>
            {((assetMenu.kind === "avatar" && Boolean(profile?.avatar_url)) || (assetMenu.kind === "banner" && Boolean(profile?.profile_banner_url))) && (
              <button type="button" role="menuitem" onClick={() => void removeAsset(assetMenu.kind)} disabled={assetBusy} className="flex h-10 w-full items-center border-t border-[#303030] px-3 text-left text-[11px] font-semibold text-[#e68d8d] transition hover:bg-[#351f1f] disabled:opacity-40">
                {assetMenu.kind === "avatar" ? "Eliminar foto de perfil" : "Eliminar banner"}
              </button>
            )}
          </div>
        </div>
      )}
      {avatarCropUrl && (
        <div
          className="fixed inset-0 z-[10300] flex items-center justify-center bg-black/80 p-4 backdrop-blur-[3px]"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget && !avatarCropApplying) closeAvatarCrop();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-avatar-crop-title"
            aria-busy={avatarCropApplying || uploadingAsset === "avatar"}
            className="relative w-full max-w-[520px] overflow-hidden rounded-2xl border border-[#343434] bg-[#111111] text-white shadow-[0_24px_80px_rgba(0,0,0,.7)]"
          >
            <header className="flex items-center justify-between gap-4 border-b border-[#303030] px-5 py-4">
              <div>
                <h2 id="creator-avatar-crop-title" className="text-lg font-bold">Ajustar avatar</h2>
                <p className="mt-1 text-xs text-[#969696]">Arrastra la imagen para encuadrarla.</p>
              </div>
              <button type="button" onClick={() => closeAvatarCrop()} aria-label="Cerrar recorte" disabled={avatarCropApplying || Boolean(uploadingAsset)} className="inline-flex size-8 items-center justify-center rounded-full text-[#c9c9c9] transition hover:bg-white/10 disabled:opacity-40">
                <X className="h-4 w-4" />
              </button>
            </header>
            <div
              className="relative mx-auto my-5 h-[min(320px,calc(100vw-72px))] w-[min(320px,calc(100vw-72px))] touch-none overflow-hidden rounded-full border border-[#505050] bg-[#090909] cursor-grab active:cursor-grabbing"
              onPointerDown={handleAvatarCropPointerDown}
              onPointerMove={handleAvatarCropPointerMove}
              onPointerUp={handleAvatarCropPointerUp}
              onPointerCancel={handleAvatarCropPointerUp}
            >
              {avatarCropUrl && (
                <Image unoptimized width={512} height={512}
                  src={avatarCropUrl}
                  alt="Vista previa del recorte"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
                  style={{ transform: "scale(" + avatarCropZoom + ")", transformOrigin: avatarCropX + "% " + avatarCropY + "%" }}
                />
              )}
              <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,.48),inset_0_0_0_1px_rgba(0,0,0,.2)]" />
            </div>
            <div className="px-6 pb-5">
              <label className="grid grid-cols-[54px_minmax(0,1fr)] items-center gap-3 text-xs text-[#b9b9b9]">
                <span>Zoom</span>
                <input type="range" min="1" max="3" step="0.05" value={avatarCropZoom} disabled={avatarCropApplying || Boolean(uploadingAsset)} onChange={(event) => setAvatarCropZoom(Number(event.target.value))} className="w-full cursor-pointer accent-white" />
              </label>
            </div>
            <footer className="flex justify-end gap-2 border-t border-[#303030] bg-[#171717] px-5 py-4">
              <button type="button" onClick={() => closeAvatarCrop()} disabled={avatarCropApplying || Boolean(uploadingAsset)} className="inline-flex h-9 items-center justify-center rounded-lg border border-[#414141] px-4 text-xs font-bold text-[#dedede] transition hover:bg-white/[.06] disabled:opacity-40">
                Cancelar
              </button>
              <button type="button" onClick={() => void confirmAvatarCrop()} disabled={avatarCropApplying || Boolean(uploadingAsset)} className="inline-flex h-9 min-w-[92px] items-center justify-center rounded-lg bg-white px-4 text-xs font-extrabold text-black transition hover:bg-[#e7e7e7] disabled:opacity-50">
                {avatarCropApplying || uploadingAsset === "avatar" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Aplicar"}
              </button>
            </footer>
            {(avatarCropApplying || uploadingAsset === "avatar") && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/75" role="status" aria-live="polite">
                <LoaderCircle className="h-7 w-7 animate-spin text-white" />
                <span className="text-xs font-semibold text-white">Preparando y guardando tu foto…</span>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
