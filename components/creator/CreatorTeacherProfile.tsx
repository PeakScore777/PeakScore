"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type MouseEvent } from "react";
import { Check, LoaderCircle, Pencil, Smile, X } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type TeacherProfile = {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  profile_banner_url: string | null;
  profile_bio: string;
  created_at: string | null;
  account_name: string | null;
};

type TeacherStats = {
  published_courses: number;
  published_materials: number;
  total_views: number;
  followers: number;
  likes: number;
};

type AssetMenu = {
  kind: "avatar" | "banner";
  x: number;
  y: number;
};

const EMPTY_STATS: TeacherStats = {
  published_courses: 0,
  published_materials: 0,
  total_views: 0,
  followers: 0,
  likes: 0,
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

export default function CreatorTeacherProfile() {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const bioEditorRef = useRef<HTMLDivElement>(null);
  const nameEditorRef = useRef<HTMLDivElement>(null);
  const bioTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [stats, setStats] = useState<TeacherStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [savingField, setSavingField] = useState<"name" | "bio" | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState<"avatar" | "banner" | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<"avatar" | "banner" | null>(null);
  const [assetMenu, setAssetMenu] = useState<AssetMenu | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        if (active) {
          setError("No se pudo cargar tu perfil. Inicia sesión nuevamente.");
          setLoading(false);
        }
        return;
      }

      const [profileResult, statsResult, communityProfileResult, likesResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name,email,avatar_url,profile_banner_url,profile_bio,created_at")
          .eq("id", authData.user.id)
          .single(),
        supabase.rpc("get_my_creator_dashboard_stats"),
        supabase
          .from("community_member_profiles")
          .select("account_name")
          .eq("user_id", authData.user.id)
          .maybeSingle(),
        supabase.rpc("get_my_creator_likes_count"),
      ]);

      if (!active) return;
      if (profileResult.error || !profileResult.data) {
        setError("No se pudo cargar tu perfil de Creator.");
        setLoading(false);
        return;
      }

      const nextProfile = {
        ...profileResult.data,
        account_name: communityProfileResult.data?.account_name ?? null,
      } as TeacherProfile;

      setProfile(nextProfile);
      setNameDraft(nextProfile.full_name ?? "");
      setBioDraft(nextProfile.profile_bio ?? "");

      const statsRow = Array.isArray(statsResult.data) ? statsResult.data[0] : null;
      if (!statsResult.error && statsRow) {
        setStats({
          published_courses: Number(statsRow.published_courses ?? 0),
          published_materials: Number(statsRow.published_materials ?? 0),
          total_views: Number(statsRow.total_views ?? 0),
          followers: Number(statsRow.followers ?? 0),
          likes: !likesResult.error ? Number(likesResult.data ?? 0) : 0,
        });
      }
      setLoading(false);
    }

    void loadProfile();
    return () => { active = false; };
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
    setNotice("");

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
    setNotice(field === "name" ? "Nombre actualizado." : "Descripción actualizada.");
    window.dispatchEvent(new Event("peakscore-profile-updated"));
    setSavingField(null);
  }

  function openAssetMenu(event: MouseEvent<HTMLElement>, kind: "avatar" | "banner") {
    event.preventDefault();
    const width = 220;
    const height = kind === "avatar" ? 112 : 112;
    setAssetMenu({
      kind,
      x: Math.max(10, Math.min(event.clientX, window.innerWidth - width - 10)),
      y: Math.max(10, Math.min(event.clientY, window.innerHeight - height - 10)),
    });
  }

  async function uploadAsset(kind: "avatar" | "banner", event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    setAssetMenu(null);
    if (!file || uploadingAsset || deletingAsset) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setError("La imagen debe ser PNG, JPG o WebP y pesar máximo 8 MB.");
      return;
    }

    setUploadingAsset(kind);
    setError("");
    setNotice("");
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
      setNotice(kind === "avatar" ? "Foto de perfil actualizada." : "Banner actualizado.");
      window.dispatchEvent(new Event("peakscore-profile-updated"));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo actualizar la imagen.");
    } finally {
      setUploadingAsset(null);
    }
  }

  async function removeAsset(kind: "avatar" | "banner") {
    if (!profile || deletingAsset || uploadingAsset) return;
    setAssetMenu(null);
    setDeletingAsset(kind);
    setError("");
    setNotice("");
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
      setNotice(kind === "avatar" ? "Foto de perfil eliminada." : "Banner eliminado.");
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
  const handle = publicHandle(profile);
  const assetBusy = Boolean(uploadingAsset || deletingAsset);

  return (
    <>
      <div
        className="relative aspect-[5/1] min-h-[118px] max-h-[245px] w-full cursor-context-menu overflow-hidden rounded-[24px] border border-[#2d2d2d] bg-[radial-gradient(ellipse_at_50%_0%,#303030_0%,#171717_48%,#090909_100%)] sm:aspect-[6/1]"
        onContextMenu={(event) => openAssetMenu(event, "banner")}
        aria-label="Banner del canal. Clic derecho para cambiarlo."
      >
        <Image
          src={profile?.profile_banner_url || "/images/profile/default-new-member-banner.png"}
          alt="Banner del canal"
          fill
          unoptimized
          sizes="(max-width: 640px) 100vw, 1440px"
          className="object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
        {!profile?.profile_banner_url && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        )}
        <span className="sr-only">Clic derecho para subir el banner del canal{profile?.profile_banner_url ? " o eliminarlo" : ""}.</span>
      </div>

      <div className="flex flex-col gap-5 pl-[10px] pr-5 pb-6 pt-5 sm:pl-[22px] sm:pr-8 sm:pb-7 lg:flex-row lg:items-start lg:gap-7">
        <div
          className="relative top-[10px] -mt-1 h-[140px] w-[140px] shrink-0 cursor-context-menu overflow-hidden rounded-full border border-[#454545] bg-[#202020] shadow-[0_7px_24px_rgba(0,0,0,.35)] sm:h-[192px] sm:w-[192px] lg:-mt-2"
          onContextMenu={(event) => openAssetMenu(event, "avatar")}
          aria-label="Foto de perfil. Clic derecho para cambiarla."
        >
          <Image
            src={profile?.avatar_url || "/avatars/default-user.png"}
            alt={displayName}
            fill
            unoptimized
            sizes="148px"
            className="object-cover"
          />
          {(uploadingAsset === "avatar" || deletingAsset === "avatar") && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/65">
              <LoaderCircle className="h-6 w-6 animate-spin text-white" />
            </span>
          )}
        </div>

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
                onClick={() => { setNameDraft(profile?.full_name ?? ""); setEditingName(true); setNotice(""); setError(""); }}
                className="group inline-flex min-w-0 max-w-full items-center gap-2 text-left"
                title="Haz clic para cambiar el nombre"
              >
                <h1 id="creator-teacher-profile-title" className="truncate text-[28px] font-extrabold tracking-[-.04em] text-white sm:text-[36px]">{loading ? "Cargando perfil..." : displayName}</h1>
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
                  className="block min-h-[34px] w-full resize-none border-0 border-b border-[#4a4a4a] bg-transparent px-0 py-1 text-sm leading-6 text-white outline-none placeholder:text-[#929292] transition-colors focus:border-[#858f87]"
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
                        className="inline-flex size-9 items-center justify-center rounded-full border border-[#424242] text-white transition hover:bg-white/[.08]"
                      >
                        <Smile className="h-4 w-4" strokeWidth={1.8} />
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
                  onClick={() => { setBioDraft(profile?.profile_bio ?? ""); setEditingBio(true); setNotice(""); setError(""); }}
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
        </div>
      </div>

      {(error || notice) && (
        <div className="px-5 py-3 sm:px-8">
          {error && <p role="alert" className="text-xs text-[#e89b9b]">{error}</p>}
          {notice && <p role="status" className="text-xs text-[#a9d3b0]">{notice}</p>}
        </div>
      )}

      <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void uploadAsset("avatar", event)} className="sr-only" />
      <input ref={bannerInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void uploadAsset("banner", event)} className="sr-only" />

      {assetMenu && (
        <div className="fixed inset-0 z-[10200]" onClick={() => setAssetMenu(null)} onContextMenu={(event) => { event.preventDefault(); setAssetMenu(null); }}>
          <div
            role="menu"
            aria-label={assetMenu.kind === "avatar" ? "Opciones de foto de perfil" : "Opciones de banner"}
            className="fixed w-[220px] overflow-hidden rounded-xl border border-[#3b3b3b] bg-[#171717] py-1.5 text-white shadow-[0_16px_45px_rgba(0,0,0,.65)]"
            style={{ top: assetMenu.y, left: assetMenu.x }}
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" role="menuitem" onClick={() => (assetMenu.kind === "avatar" ? avatarInputRef.current : bannerInputRef.current)?.click()} disabled={assetBusy} className="flex h-11 w-full items-center px-4 text-left text-xs font-semibold transition hover:bg-white/[.07] disabled:opacity-40">
              {assetMenu.kind === "avatar" ? "Subir foto de perfil" : "Subir banner"}
            </button>
            {((assetMenu.kind === "avatar" && Boolean(profile?.avatar_url)) || (assetMenu.kind === "banner" && Boolean(profile?.profile_banner_url))) && (
              <button type="button" role="menuitem" onClick={() => void removeAsset(assetMenu.kind)} disabled={assetBusy} className="flex h-11 w-full items-center border-t border-[#303030] px-4 text-left text-xs font-semibold text-[#e68d8d] transition hover:bg-[#351f1f] disabled:opacity-40">
                {assetMenu.kind === "avatar" ? "Eliminar foto de perfil" : "Eliminar banner"}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
