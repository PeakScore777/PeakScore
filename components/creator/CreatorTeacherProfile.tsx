"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Check, LoaderCircle, Pencil, Smile, X } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";
import { withTimeout } from "@/lib/utils/with-timeout";

export type CreatorTeacherProfileData = {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  profile_banner_url: string | null;
  profile_bio: string;
  created_at: string | null;
  account_name: string | null;
  creator_premium_monthly_price_cop: number | null;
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

function publicHandle(profile: TeacherProfile | null) {
  const accountName = profile?.account_name?.trim().replace(/^@+/, "");
  const emailName = profile?.email?.split("@")[0]?.trim();
  return "@" + (accountName || emailName || "profesor");
}

export default function CreatorTeacherProfile({
  initialProfile,
  initialStats,
}: {
  initialProfile: CreatorTeacherProfileData | null;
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
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [savingField, setSavingField] = useState<"name" | "bio" | null>(null);
  const [editingPremiumPrice, setEditingPremiumPrice] = useState(false);
  const [premiumPriceDraft, setPremiumPriceDraft] = useState(initialProfile?.creator_premium_monthly_price_cop?.toString() ?? "");
  const [savingPremiumPrice, setSavingPremiumPrice] = useState(false);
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
            .select("full_name,email,avatar_url,profile_banner_url,profile_bio,created_at,creator_premium_monthly_price_cop")
            .eq("id", userId)
            .maybeSingle(),
          1200,
          "La consulta del perfil tardó demasiado.",
        );

        if (cancelled || !profileRow) return;
        setProfile({
          ...profileRow,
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

    const loadStats = async () => {
      try {
        const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
        if (claimsError || !claimsData?.claims?.sub) return;

        const [statsResult, likesResult] = await Promise.all([
          withTimeout(supabase.rpc("get_my_creator_dashboard_stats"), 2200, "La consulta de estadísticas tardó demasiado."),
          withTimeout(supabase.rpc("get_my_creator_likes_count"), 2200, "La consulta de me gusta tardó demasiado."),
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
      } catch (loadError) {
        if (!cancelled) {
          console.warn("[CreatorTeacherProfile] Background stats refresh failed.", loadError);
        }
      }
    };

    void loadStats();
    return () => {
      cancelled = true;
    };
  }, []);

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

    const rawValue = premiumPriceDraft.trim();
    const nextPrice = rawValue === "" ? null : Number(rawValue);
    if (nextPrice !== null && (!Number.isInteger(nextPrice) || nextPrice < 1000 || nextPrice > 500000)) {
      setError("El precio mensual debe estar entre $1.000 y $500.000 COP.");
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
    setEditingPremiumPrice(false);
    window.dispatchEvent(new Event("peakscore-profile-updated"));
    setSavingPremiumPrice(false);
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

  const displayName = profile?.full_name?.trim() || "Profesor PeakScore";
  const creatorPremiumPrice = profile?.creator_premium_monthly_price_cop ?? null;
  const handle = publicHandle(profile);
  const assetBusy = Boolean(uploadingAsset || deletingAsset);

  if (!profile) {
    return (
      <section
        className="animate-pulse"
        role="status"
        aria-label="Cargando perfil del profesor"
        aria-busy="true"
      >
        <div className="aspect-[5/1] min-h-[118px] max-h-[245px] rounded-[24px] border border-[#2d2d2d] bg-[#151515] sm:aspect-[6/1]" />
        <div className="flex flex-col gap-5 pl-[10px] pr-5 pb-6 pt-5 sm:flex-row sm:items-start sm:pl-[22px] sm:pr-8 sm:pb-7 sm:pt-5 sm:gap-7">
          <div className="size-[140px] shrink-0 rounded-full border border-[#353535] bg-[#1b1b1b] sm:size-[192px]" />
          <div className="min-w-0 flex-1 space-y-3 pt-2">
            <div className="h-9 w-64 max-w-full rounded-md bg-[#1b1b1b]" />
            <div className="h-3 w-28 rounded bg-[#1b1b1b]" />
            <div className="h-3 w-52 max-w-full rounded bg-[#1b1b1b]" />
            <div className="h-3 w-80 max-w-full rounded bg-[#1b1b1b]" />
            <div className="flex gap-2 pt-2">
              <div className="h-10 w-40 rounded-full bg-[#1b1b1b]" />
              <div className="h-10 w-40 rounded-full bg-[#1b1b1b]" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <button
        type="button"
        className="group/banner relative block aspect-[5/1] min-h-[118px] max-h-[245px] w-full cursor-pointer overflow-hidden rounded-[24px] border border-[#2d2d2d] bg-[radial-gradient(ellipse_at_50%_0%,#303030_0%,#171717_48%,#090909_100%)] p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:aspect-[6/1]"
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

      <div className="flex flex-col gap-5 pl-[10px] pr-5 pb-6 pt-5 sm:pl-[22px] sm:pr-8 sm:pb-7 lg:flex-row lg:items-start lg:gap-7">
        <button
          type="button"
          className="group/avatar relative top-[10px] -mt-1 h-[140px] w-[140px] shrink-0 cursor-pointer overflow-hidden rounded-full border border-[#454545] bg-[#202020] p-0 shadow-[0_7px_24px_rgba(0,0,0,.35)] outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:h-[192px] sm:w-[192px] lg:-mt-2"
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

        <div className="min-w-0 flex-1">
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
                <h1 id="creator-teacher-profile-title" className="truncate text-[28px] font-extrabold tracking-[-.04em] text-white sm:text-[36px]">{displayName}</h1>
                <Pencil className="h-4 w-4 shrink-0 text-[#707970] opacity-0 transition group-hover:opacity-100" />
              </button>
            )}
          </div>

          <p className="mt-1 text-xs font-semibold text-[#d9dfda]">{handle}</p>
          <p className="mt-2 text-xs text-[#9ca69e]">
            {formatCount(stats.followers)} seguidores · {formatCount(stats.likes)} likes · {formatCount(stats.published_courses)} videos
          </p>

          <div className="mt-3">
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
                <p className="text-sm leading-6 text-[#c2c8c3]">
                  {profile?.profile_bio?.trim() || "Añade una descripción para contarles a tus estudiantes quién eres y qué enseñas."}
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

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link href="/profesor/contenido?tipo=course" className="inline-flex h-10 items-center rounded-full bg-white px-5 text-xs font-extrabold text-black transition hover:bg-[#e8e8e8]">
              Administrar videos
            </Link>
            <Link href="/profesor/contenido?tipo=material" className="inline-flex h-10 items-center rounded-full border border-[#444] px-5 text-xs font-bold text-[#e5e9e5] transition hover:bg-white/[.07]">
              Administrar material
            </Link>
          </div>
          <section className="mt-4 max-w-[690px] rounded-2xl border border-[#594721] bg-[#14110b] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-[#f4dda0]">Precio Premium de tu canal</h2>
                <p className="mt-1 text-xs leading-5 text-[#b8ad91]">
                  Define el valor mensual que verán los estudiantes al consultar lo que desbloquea tu canal.
                </p>
              </div>
              {!editingPremiumPrice && (
                <button
                  type="button"
                  onClick={() => {
                    setPremiumPriceDraft(creatorPremiumPrice?.toString() ?? "");
                    setEditingPremiumPrice(true);
                    setError("");
                  }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#80652c] px-4 text-xs font-bold text-[#f4dda0] transition hover:bg-[#3a2d12]"
                >
                  <Pencil className="h-3 w-3" />
                  {creatorPremiumPrice === null ? "Configurar precio" : "Cambiar precio"}
                </button>
              )}
            </div>
            {editingPremiumPrice ? (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="min-w-[180px] flex-1">
                  <span className="mb-1 block text-[11px] font-semibold text-[#cbbd9a]">Precio mensual (COP)</span>
                  <input
                    type="number"
                    min={1000}
                    max={500000}
                    step={500}
                    value={premiumPriceDraft}
                    onChange={(event) => setPremiumPriceDraft(event.target.value)}
                    placeholder="Ej. 9900"
                    aria-label="Precio mensual Premium en pesos colombianos"
                    className="h-10 w-full rounded-lg border border-[#66542c] bg-[#090909] px-3 text-sm font-bold text-white outline-none focus:border-[#e8c45e]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void savePremiumPrice()}
                  disabled={savingPremiumPrice}
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-white px-4 text-xs font-extrabold text-black disabled:opacity-50"
                >
                  {savingPremiumPrice ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Guardar"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPremiumPriceDraft(creatorPremiumPrice?.toString() ?? "");
                    setEditingPremiumPrice(false);
                  }}
                  disabled={savingPremiumPrice}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-[#665b43] px-4 text-xs font-bold text-[#d3c8ab] disabled:opacity-50"
                >
                  Cancelar
                </button>
                <p className="w-full text-[10px] text-[#93866a]">Puedes dejarlo vacío para quitar el precio configurado. Mínimo $1.000 y máximo $500.000 COP al mes.</p>
              </div>
            ) : (
              <p className="mt-2 text-lg font-black text-white">
                {creatorPremiumPrice === null
                  ? <span className="text-sm font-semibold text-[#b8ad91]">Aún no has configurado un precio mensual.</span>
                  : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(creatorPremiumPrice) + " / mes"}
              </p>
            )}
          </section>
        </div>
      </div>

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
                <img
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
