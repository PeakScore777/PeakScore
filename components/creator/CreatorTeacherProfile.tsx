"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Check, LoaderCircle, Pencil, Users, Video, FileText, Eye, X } from "lucide-react";
import { supabase } from "@/lib/supabase/browser";

type TeacherProfile = {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  profile_bio: string;
  created_at: string | null;
};

type TeacherStats = {
  published_courses: number;
  published_materials: number;
  total_views: number;
  followers: number;
};

const EMPTY_STATS: TeacherStats = {
  published_courses: 0,
  published_materials: 0,
  total_views: 0,
  followers: 0,
};

function formatMemberSince(value: string | null) {
  if (!value) return "Cuenta PeakScore";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Cuenta PeakScore";
  return "En PeakScore desde " + new Intl.DateTimeFormat("es-CO", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatCount(value: number) {
  return new Intl.NumberFormat("es-CO", { notation: value >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
}

export default function CreatorTeacherProfile() {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [stats, setStats] = useState<TeacherStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError("");
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        if (active) {
          setError("No se pudo comprobar tu sesión.");
          setLoading(false);
        }
        return;
      }

      const [profileResult, statsResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name,email,avatar_url,profile_bio,created_at")
          .eq("id", authData.user.id)
          .single(),
        supabase.rpc("get_my_creator_dashboard_stats"),
      ]);

      if (!active) return;
      if (profileResult.error || !profileResult.data) {
        setError("No se pudo cargar la cuenta del profesor.");
        setLoading(false);
        return;
      }

      const nextProfile = profileResult.data as TeacherProfile;
      setProfile(nextProfile);
      setName(nextProfile.full_name ?? "");
      setBio(nextProfile.profile_bio ?? "");

      const statsRow = Array.isArray(statsResult.data) ? statsResult.data[0] : null;
      if (!statsResult.error && statsRow) {
        setStats({
          published_courses: Number(statsRow.published_courses ?? 0),
          published_materials: Number(statsRow.published_materials ?? 0),
          total_views: Number(statsRow.total_views ?? 0),
          followers: Number(statsRow.followers ?? 0),
        });
      }
      setLoading(false);
    }

    void loadProfile();
    return () => { active = false; };
  }, []);

  async function saveProfile() {
    if (saving || name.trim().length < 2 || name.trim().length > 60 || bio.trim().length > 280) return;
    setSaving(true);
    setError("");
    setSuccess("");

    const { data, error: saveError } = await supabase.rpc("update_my_creator_profile", {
      p_full_name: name.trim(),
      p_profile_bio: bio.trim(),
    });

    if (saveError || data !== true) {
      setError(saveError?.message.includes("creator_name_length_invalid")
        ? "El nombre debe tener entre 2 y 60 caracteres."
        : "No se pudieron guardar los datos del profesor.");
      setSaving(false);
      return;
    }

    setProfile((current) => current ? {
      ...current,
      full_name: name.trim(),
      profile_bio: bio.trim(),
    } : current);
    setEditing(false);
    setSuccess("Perfil actualizado.");
    window.dispatchEvent(new Event("peakscore-profile-updated"));
    setSaving(false);
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file || uploadingAvatar) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size <= 0 || file.size > 8 * 1024 * 1024) {
      setError("La foto debe ser PNG, JPG o WebP y pesar máximo 8 MB.");
      return;
    }

    setUploadingAvatar(true);
    setError("");
    setSuccess("");
    try {
      const form = new FormData();
      form.append("asset_type", "avatar");
      form.append("file", file);
      const response = await fetch("/api/profile/assets", { method: "POST", body: form });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.assetUrl) {
        throw new Error(result?.error || "No se pudo actualizar la foto de perfil.");
      }
      setProfile((current) => current ? { ...current, avatar_url: result.assetUrl } : current);
      window.dispatchEvent(new Event("peakscore-profile-updated"));
      setSuccess("Foto de perfil actualizada.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo actualizar la foto.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  const displayName = profile?.full_name?.trim() || "Profesor PeakScore";

  return (
    <section className="overflow-hidden rounded-[22px] border border-[#303030] bg-[#0d0d0d]" aria-labelledby="creator-teacher-profile-title">
      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <div className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-full border border-[#454545] bg-[#202020]">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-2xl font-black text-white/75">{displayName.charAt(0).toUpperCase()}</span>
            )}
            {editing && (
              <>
                <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar} aria-label="Cambiar foto de perfil" className="absolute inset-0 flex items-center justify-center bg-black/65 text-white transition hover:bg-black/75 disabled:opacity-60">
                  {uploadingAvatar ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                </button>
                <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void uploadAvatar(event)} className="sr-only" />
              </>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[.17em] text-[#8f9991]">Cuenta del profesor</p>
            <h1 id="creator-teacher-profile-title" className="mt-1 truncate text-xl font-extrabold tracking-[-.03em] text-white sm:text-2xl">
              {loading ? "Cargando perfil..." : displayName}
            </h1>
            <p className="mt-1 truncate text-xs text-[#929a94]">{profile?.email || "Tu espacio de creación en PeakScore"}</p>
            <p className="mt-1 text-[10px] text-[#6f7971]">{formatMemberSince(profile?.created_at ?? null)}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {editing ? (
            <>
              <button type="button" onClick={() => { setName(profile?.full_name ?? ""); setBio(profile?.profile_bio ?? ""); setEditing(false); setError(""); }} disabled={saving} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#3a3a3a] px-4 text-xs font-semibold text-[#c2c8c3] transition hover:bg-white/[.06] disabled:opacity-50">
                <X className="h-3.5 w-3.5" /> Cancelar
              </button>
              <button type="button" onClick={() => void saveProfile()} disabled={saving || name.trim().length < 2 || name.trim().length > 60 || bio.trim().length > 280} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-extrabold text-[#111] transition hover:bg-[#e5e5e5] disabled:cursor-not-allowed disabled:opacity-40">
                {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Guardar perfil
              </button>
            </>
          ) : (
            <button type="button" onClick={() => { setEditing(true); setError(""); setSuccess(""); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#454545] px-5 text-xs font-bold text-white transition hover:bg-white/[.07]">
              <Pencil className="h-3.5 w-3.5" /> Editar perfil
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="grid gap-4 border-t border-[#292929] px-4 py-5 sm:grid-cols-2 sm:px-6">
          <div>
            <label htmlFor="creator-teacher-name" className="mb-2 block text-xs font-bold text-[#cbd2cc]">Nombre público</label>
            <input id="creator-teacher-name" value={name} onChange={(event) => setName(event.target.value.slice(0, 60))} maxLength={60} className="h-11 w-full rounded-lg border border-[#3c3c3c] bg-[#151515] px-3 text-sm text-white outline-none transition focus:border-[#878f89]" />
            <p className="mt-1 text-right text-[10px] text-[#778078]">{name.length}/60</p>
          </div>
          <div>
            <label htmlFor="creator-teacher-bio" className="mb-2 block text-xs font-bold text-[#cbd2cc]">Descripción del profesor</label>
            <textarea id="creator-teacher-bio" value={bio} onChange={(event) => setBio(event.target.value.slice(0, 280))} maxLength={280} rows={3} placeholder="Cuenta qué enseñas y cómo ayudas a preparar Saber 11..." className="min-h-[88px] w-full resize-y rounded-lg border border-[#3c3c3c] bg-[#151515] px-3 py-2.5 text-sm leading-5 text-white outline-none transition focus:border-[#878f89]" />
            <p className="mt-1 text-right text-[10px] text-[#778078]">{bio.length}/280</p>
          </div>
          <p className="text-[10px] text-[#79827b] sm:col-span-2">La foto se cambia desde el botón de cámara sobre tu avatar. El correo se mantiene vinculado a tu cuenta de acceso.</p>
        </div>
      ) : (
        <div className="border-t border-[#292929] px-4 py-4 sm:px-6">
          <p className="text-sm leading-6 text-[#c0c7c1]">{profile?.profile_bio?.trim() || "Aún no has añadido una descripción. Edita tu perfil para contarles a los estudiantes quién eres y qué enseñas."}</p>
        </div>
      )}

      {(error || success) && (
        <div className="border-t border-[#292929] px-4 py-3 sm:px-6">
          {error && <p role="alert" className="text-xs text-[#ef9d9d]">{error}</p>}
          {success && <p role="status" className="text-xs text-[#a9d3b0]">{success}</p>}
        </div>
      )}

      <div className="grid grid-cols-2 border-t border-[#292929] sm:grid-cols-4">
        <div className="border-b border-r border-[#292929] px-4 py-3.5 sm:border-b-0 sm:px-5">
          <p className="flex items-center gap-2 text-[10px] font-semibold text-[#879189]"><Video className="h-3.5 w-3.5" /> Cursos publicados</p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-white">{formatCount(stats.published_courses)}</p>
        </div>
        <div className="border-b border-[#292929] px-4 py-3.5 sm:border-b-0 sm:border-r sm:px-5">
          <p className="flex items-center gap-2 text-[10px] font-semibold text-[#879189]"><FileText className="h-3.5 w-3.5" /> Materiales</p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-white">{formatCount(stats.published_materials)}</p>
        </div>
        <div className="border-r border-[#292929] px-4 py-3.5 sm:px-5">
          <p className="flex items-center gap-2 text-[10px] font-semibold text-[#879189]"><Eye className="h-3.5 w-3.5" /> Visualizaciones</p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-white">{formatCount(stats.total_views)}</p>
        </div>
        <div className="px-4 py-3.5 sm:px-5">
          <p className="flex items-center gap-2 text-[10px] font-semibold text-[#879189]"><Users className="h-3.5 w-3.5" /> Seguidores</p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-white">{formatCount(stats.followers)}</p>
        </div>
      </div>
    </section>
  );
}
