import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeRasterImage } from "@/lib/security/sanitize-raster-image";
import { normalizeFuzzyTextSettings } from "@/components/community/fuzzy-text-settings";
import {
  getContentLengthError,
  isSameOriginMutation,
  readBodyWithinLimit,
  readFormDataWithinLimit,
} from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNED_OBJECT_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|webp|gif|mp4|webm)$/i;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const MAX_BANNER_BYTES = 8 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BANNER_BYTES + 128 * 1024;
const DEFAULT_CARD_COLOR = "#B7D7C3";
const DEFAULT_THEME_SECONDARY = "#8FB9A6";
const DEFAULT_ACCENT_COLOR = "#3987FF";
const DEFAULT_PLATE_STYLE = "classic";
const DEFAULT_DISPLAY_NAME_STYLE = "classic";
const DEFAULT_DISPLAY_NAME_PRISM_COLORS = ["#FFBD62", "#FFF27D", "#71E7C0", "#79BAFF", "#D19AFF"];
const DEFAULT_AVATAR_FRAME = "none";
const DEFAULT_AVATAR_DECORATION = "none";
const DEFAULT_PROFILE_FRAME = "none";
const DEFAULT_PROFILE_EFFECT = "none";
const PLATE_STYLES = new Set(["classic", "grid", "arcade", "signal"]);
const DISPLAY_NAME_STYLES = new Set(["classic", "tempo", "sakura", "jellybean", "modern", "medieval", "8bit", "vampyre", "monkey-bars", "mainframe", "headbang", "journal", "display", "editorial", "elegant", "geometric", "retro", "handwritten", "signature", "techno", "rounded", "stencil", "discord-display", "creator-sans", "stream-mono", "street-block", "action-condensed", "cyber-racer", "epic-rpg"]);
const DISPLAY_NAME_EFFECTS = new Set(["plain", "gradient", "gradient-flow", "neon", "toon", "pop", "gummy", "prism", "chromaflow"]);
const DISPLAY_NAME_ANIMATIONS = new Set(["decrypt","shuffle-blur","shuffle-flip","shuffle","inkline","halo-signal","domino-flow","mistfall","depth-lift"]);
const DISPLAY_NAME_COLORS = new Set(["default", "pink", "green", "blue", "purple", "magenta", "red", "gold", "coral", "salmon", "orange", "amber", "yellow", "lime", "emerald", "mint", "teal", "cyan", "sky", "ice", "indigo", "violet", "lavender", "fuchsia", "plum", "crimson", "peach", "periwinkle", "orchid", "silver", "white", "black", "gray", "brown", "cream", "custom-gradient"]);
const AVATAR_FRAMES = new Set(["none", "solar", "violet", "cyan", "ember"]);
const AVATAR_DECORATIONS = new Set(["none", "bloom", "electric", "glitch"]);
const PROFILE_FRAMES = new Set(["none", "obsidian", "lunar", "crimson", "aurora"]);
const PROFILE_EFFECTS = new Set(["none", "aurora", "embers", "starlight", "scanline"]);
const ACCENT_COLORS = new Set(["#3987FF", "#9A72F5", "#E75DA6", "#F16E65", "#E5B64C", "#52C7A4"]);

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function publicAssetUrl(bucket: string, path: string | null) {
  return path ? supabaseAdmin.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
}

export async function GET(_request: Request, context: { params: Promise<{ userId: string }> }) {
  const requestStartedAt = Date.now();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { userId } = await context.params;
  if (!UUID_PATTERN.test(userId)) return fail("El miembro solicitado no es válido.", 400);

  // Read the base profile and all independent metadata in one parallel
  // round-trip. The previous flow awaited the base row before launching five
  // more reads, adding avoidable latency to every cold profile open.
  // All columns that belong to the member row are fetched in one indexed
  // lookup. Previously the same row was read three times (identity, appearance
  // and member number), adding avoidable database round-trips to every profile.
  const readBaseProfile = () => supabase.from("community_member_profiles")
    .select("user_id,display_name,avatar_path,pronouns,status_text,about,created_at,member_number,banner_path,banner_poster_id,card_color,theme_color_secondary,plate_style,display_name_style,display_name_effect,display_name_animation,display_name_fuzzy_settings,display_name_color,display_name_gradient_start,display_name_gradient_end,display_name_prism_colors,accent_color,avatar_frame,avatar_decoration_id,profile_frame_id,profile_effect_id,status_expires_at")
    .eq("user_id", userId)
    .maybeSingle();

  const readSupportingProfileData = () => Promise.all([
    supabase.from("community_public_role_badges")
      .select("role_key,label,badge_color")
      .eq("user_id", userId),
    supabaseAdmin.from("community_member_profiles")
      .select("account_name")
      .eq("user_id", userId)
      .maybeSingle(),
    supabaseAdmin.from("user_profile_cosmetic_equipment")
      .select("cosmetic_id")
      .eq("user_id", userId)
      .eq("slot", "nameplate")
      .maybeSingle(),
  ]);

  let [profileResult, supportingProfileData] = await Promise.all([
    readBaseProfile(),
    readSupportingProfileData(),
  ]);

  // A first visit can require creating the signed-in user's community row.
  // Repeat the parallel read set only for this one-time initialization path.
  if (!profileResult.data && !profileResult.error && userId === user.id) {
    const { data: targetUserData, error: targetUserError } =
      await supabaseAdmin.auth.admin.getUserById(userId);
    if (targetUserError || !targetUserData.user) {
      return fail("No se encontró la cuenta del miembro.", 404);
    }
    const metadata = targetUserData.user.user_metadata ?? user.user_metadata ?? {};
    const candidate = [metadata.full_name, metadata.name, metadata.user_name]
      .find((value) => typeof value === "string" && value.trim().length > 0);
    const candidateName = typeof candidate === "string" ? candidate.trim() : "Miembro";
    const displayName = candidateName.slice(0, 11) || "Miembro";
    const { error: seedError } = await supabaseAdmin.from("community_member_profiles").upsert({
      user_id: user.id,
      display_name: displayName.length >= 2 ? displayName : "Miembro",
    }, { onConflict: "user_id", ignoreDuplicates: true });
    if (seedError) {
      discardCommunityBackendDiagnostic("[Community] Could not initialize the signed-in member profile.", { code: seedError.code });
      return fail("No se pudo inicializar tu perfil comunitario.", 503);
    }
    [profileResult, supportingProfileData] = await Promise.all([
      readBaseProfile(),
      readSupportingProfileData(),
    ]);
  }

  if (profileResult.error) {
    discardCommunityBackendDiagnostic("[Community] Profile read failed.", { code: profileResult.error.code });
    return fail("No se pudo cargar el perfil comunitario.", 503);
  }
  if (!profileResult.data) return fail("Este miembro todavía no tiene perfil comunitario.", 404);

  const [
    rolesResult,
    accountNameResult,
    nameplateEquipmentResult,
  ] = supportingProfileData;

  // Identity and appearance now come from the same row snapshot.
  const appearanceReady = true;
  if (rolesResult.error) {
    discardCommunityBackendDiagnostic("[Community] Optional public role badges unavailable.", { code: rolesResult.error.code });
  }
  if (accountNameResult.error) {
    discardCommunityBackendDiagnostic("[Community] Public account handle unavailable.", { code: accountNameResult.error.code });
  }

  const appearance = profileResult.data;
  const bannerPath = appearanceReady ? appearance?.banner_path ?? null : null;
  const bannerPosterId = appearanceReady ? appearance?.banner_poster_id ?? null : null;
  const bannerIsLegacyOwnedCopy = Boolean(
    bannerPosterId
    && bannerPath
    && OWNED_OBJECT_PATH.test(bannerPath)
    && bannerPath.startsWith(userId + "/"),
  );
  const isLegacyDirectCataloguePath = Boolean(
    bannerPosterId && !bannerIsLegacyOwnedCopy && bannerPath
    && /^[0-9a-f-]{36}\.(mp4|webm)$/i.test(bannerPath),
  );

  // Nameplate metadata and catalogue banner metadata are independent once the
  // profile's appearance row has arrived. Resolve both in parallel so neither
  // adds another sequential network round-trip to opening the profile.
  const { data: equippedNameplate, error: nameplateEquipmentError } = nameplateEquipmentResult;
  const [
    nameplateAssetResult,
    posterLookupResult,
  ] = await Promise.all([
    equippedNameplate?.cosmetic_id
      ? supabaseAdmin
          .from("community_profile_cosmetics")
          .select("id,name,asset_path,preview_path,metadata")
          .eq("id", equippedNameplate.cosmetic_id)
          .eq("category", "nameplate")
          .eq("is_active", true)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    bannerPosterId && !bannerIsLegacyOwnedCopy && !isLegacyDirectCataloguePath
      ? supabaseAdmin
          .from("community_poster_collection")
          .select("file_path,content_type,thumbnail_path")
          .eq("id", bannerPosterId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  // The nameplate is optional; the public profile must remain available if its
  // cosmetic asset is missing or its equipment row is temporarily unavailable.
  let nameplate: { id: string; name: string; assetUrl: string; previewUrl: string; metadata: Record<string, unknown> } | null = null;
  let nameplateReady = !nameplateEquipmentError;
  if (nameplateEquipmentError) {
    discardCommunityBackendDiagnostic("[Community] Optional equipped nameplate unavailable.", { code: nameplateEquipmentError.code });
  } else if (equippedNameplate?.cosmetic_id) {
    const { data: plate, error: plateError } = nameplateAssetResult;
    if (plateError) {
      nameplateReady = false;
      discardCommunityBackendDiagnostic("[Community] Equipped nameplate asset unavailable.", { code: plateError.code });
    } else if (plate && typeof plate.asset_path === "string") {
      nameplate = {
        id: plate.id,
        name: plate.name,
        assetUrl: plate.asset_path,
        previewUrl: typeof plate.preview_path === "string" ? plate.preview_path : plate.asset_path,
        metadata: plate.metadata && typeof plate.metadata === "object" ? plate.metadata as Record<string, unknown> : {},
      };
    }
  }

  let bannerUrl = publicAssetUrl(
    "community-profile-banners",
    bannerIsLegacyOwnedCopy ? bannerPath : bannerPosterId ? null : bannerPath,
  ) ?? "/images/profile/default-new-member-banner.png";
  let bannerType: "image" | "video" = /\.(mp4|webm)$/i.test(bannerPath ?? "") ? "video" : "image";
  let bannerPreviewUrl: string | null = null;

  if (bannerPosterId && !bannerIsLegacyOwnedCopy) {
    if (isLegacyDirectCataloguePath && bannerPath) {
      bannerUrl = publicAssetUrl("community-poster-collection", bannerPath)
        ?? "/images/profile/default-new-member-banner.png";
      bannerType = "video";
    } else {
      const { data: poster, error: posterError } = posterLookupResult;
      if (posterError) {
        discardCommunityBackendDiagnostic("[Community] Equipped catalogue banner unavailable.", { code: posterError.code });
      } else if (poster && /^[0-9a-f-]{36}\.(mp4|webm)$/i.test(poster.file_path)) {
        bannerUrl = publicAssetUrl("community-poster-collection", poster.file_path)
          ?? "/images/profile/default-new-member-banner.png";
        bannerType = poster.content_type === "video/mp4" || poster.content_type === "video/webm" ? "video" : "image";
        bannerPreviewUrl = poster.thumbnail_path
          ? publicAssetUrl("community-poster-collection", poster.thumbnail_path)
          : null;
      }
    }
  }
  const statusExpiresAt = appearanceReady ? appearance?.status_expires_at ?? null : null;
  const statusExpired = Boolean(statusExpiresAt && Date.parse(statusExpiresAt) <= Date.now());
  const safeAvatarDecoration = appearanceReady && AVATAR_DECORATIONS.has(appearance?.avatar_decoration_id ?? "")
    ? appearance?.avatar_decoration_id : DEFAULT_AVATAR_DECORATION;
  const safeProfileFrame = appearanceReady && PROFILE_FRAMES.has(appearance?.profile_frame_id ?? "")
    ? appearance?.profile_frame_id : DEFAULT_PROFILE_FRAME;
  const safeProfileEffect = appearanceReady && PROFILE_EFFECTS.has(appearance?.profile_effect_id ?? "")
    ? appearance?.profile_effect_id : DEFAULT_PROFILE_EFFECT;

  return NextResponse.json({
    profile: {
      userId: profileResult.data.user_id,
      memberNumber: profileResult.data.member_number ?? null,
      displayName: profileResult.data.display_name,
      // Stable public handle, fetched independently so a pending migration cannot break the card.
      accountName: accountNameResult.error ? "" : accountNameResult.data?.account_name ?? "",
      avatarUrl: publicAssetUrl("community-profile-avatars", profileResult.data.avatar_path) ?? "/avatars/default-user.png",
      bannerUrl,
      bannerType,
      bannerPreviewUrl,
      bannerPosterId,
      cardColor: appearanceReady ? (appearance?.card_color?.toUpperCase() === "#20242D" && appearance?.theme_color_secondary?.toUpperCase() === "#174D35" ? DEFAULT_CARD_COLOR : appearance?.card_color?.toUpperCase() === "#B8BCC4" ? DEFAULT_CARD_COLOR : appearance?.card_color ?? DEFAULT_CARD_COLOR) : DEFAULT_CARD_COLOR,
      themeColorSecondary: appearanceReady ? (appearance?.card_color?.toUpperCase() === "#20242D" && appearance?.theme_color_secondary?.toUpperCase() === "#174D35" ? DEFAULT_THEME_SECONDARY : appearance?.theme_color_secondary?.toUpperCase() === "#9298A3" ? DEFAULT_THEME_SECONDARY : appearance?.theme_color_secondary ?? DEFAULT_THEME_SECONDARY) : DEFAULT_THEME_SECONDARY,
      plateStyle: appearanceReady && PLATE_STYLES.has(appearance?.plate_style ?? "")
        ? appearance?.plate_style : DEFAULT_PLATE_STYLE,
      displayNameStyle: appearanceReady && DISPLAY_NAME_STYLES.has(appearance?.display_name_style ?? "")
        ? appearance?.display_name_style : DEFAULT_DISPLAY_NAME_STYLE,
      displayNameEffect: appearanceReady && DISPLAY_NAME_EFFECTS.has(appearance?.display_name_effect ?? "") ? appearance?.display_name_effect : "plain",
      displayNameAnimation: appearanceReady && DISPLAY_NAME_ANIMATIONS.has(appearance?.display_name_animation ?? "") ? appearance?.display_name_animation : "decrypt",
      displayNameFuzzySettings: normalizeFuzzyTextSettings(appearanceReady ? appearance?.display_name_fuzzy_settings : null),
      displayNameColor: appearanceReady && DISPLAY_NAME_COLORS.has(appearance?.display_name_color ?? "") ? appearance?.display_name_color : "white",
      displayNameGradientStart: appearanceReady && /^#[0-9A-F]{6}$/i.test(appearance?.display_name_gradient_start ?? "") ? appearance?.display_name_gradient_start : "#B86BFF",
      displayNameGradientEnd: appearanceReady && /^#[0-9A-F]{6}$/i.test(appearance?.display_name_gradient_end ?? "") ? appearance?.display_name_gradient_end : "#4E9BFF",
      displayNamePrismColors: appearanceReady && Array.isArray(appearance?.display_name_prism_colors) && appearance.display_name_prism_colors.length === 5 && appearance.display_name_prism_colors.every((color) => typeof color === "string" && /^#[0-9A-F]{6}$/i.test(color)) ? appearance.display_name_prism_colors : DEFAULT_DISPLAY_NAME_PRISM_COLORS,
      accentColor: appearanceReady && ACCENT_COLORS.has((appearance?.accent_color ?? "").toUpperCase())
        ? appearance?.accent_color : DEFAULT_ACCENT_COLOR,
      avatarFrame: appearanceReady && AVATAR_FRAMES.has(appearance?.avatar_frame ?? "")
        ? appearance?.avatar_frame : DEFAULT_AVATAR_FRAME,
      nameplate,
      nameplateReady,
      appearanceReady,
      pronouns: profileResult.data.pronouns ?? "",
      statusText: statusExpired ? "" : profileResult.data.status_text ?? "",
      statusExpiresAt: statusExpired ? null : statusExpiresAt,
      avatarDecorationId: safeAvatarDecoration,
      profileFrameId: safeProfileFrame,
      profileEffectId: safeProfileEffect,
      about: profileResult.data.about ?? "",
      joinedAt: profileResult.data.created_at,
      roles: rolesResult.error ? [] : (rolesResult.data ?? []).map((role) => ({
        roleKey: role.role_key,
        label: role.label,
        badgeColor: role.badge_color,
      })),
      isOwnProfile: profileResult.data.user_id === user.id,
    },
  }, {
    headers: {
      "Cache-Control": "private, no-store",
      // Lets browser performance tooling separate server time from image decode.
      "Server-Timing": `profile;dur=${Math.max(0, Date.now() - requestStartedAt)}`,
    },
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { userId } = await context.params;
  if (!UUID_PATTERN.test(userId) || userId !== user.id) {
    return fail("Solo puedes editar tu propio perfil comunitario.", 403);
  }

  const raw = await readBodyWithinLimit(request, 4096);
  if (raw === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return fail("El formato de la solicitud no es válido.", 400);
  }

  const displayName = typeof payload.displayName === "string" ? payload.displayName.trim() : null;
  const pronouns = typeof payload.pronouns === "string" ? payload.pronouns.trim() : "";
  const statusText = typeof payload.statusText === "string" ? payload.statusText.trim() : "";
  const statusExpiresAtInput = payload.statusExpiresAt === null ? null
    : typeof payload.statusExpiresAt === "string" ? payload.statusExpiresAt.trim() : null;
  const about = typeof payload.about === "string" ? payload.about.trim() : "";
  const cardColor = typeof payload.cardColor === "string" ? payload.cardColor.trim() : DEFAULT_CARD_COLOR;
  const themeColorSecondary = typeof payload.themeColorSecondary === "string" ? payload.themeColorSecondary.trim() : DEFAULT_THEME_SECONDARY;
  const plateStyle = typeof payload.plateStyle === "string" ? payload.plateStyle.trim() : DEFAULT_PLATE_STYLE;
  const displayNameStyle = typeof payload.displayNameStyle === "string" ? payload.displayNameStyle.trim() : DEFAULT_DISPLAY_NAME_STYLE;
  const displayNameEffect = typeof payload.displayNameEffect === "string" ? payload.displayNameEffect.trim() : "plain";
  const displayNameAnimation = typeof payload.displayNameAnimation === "string" ? payload.displayNameAnimation.trim() : "decrypt";
  const displayNameFuzzySettings = normalizeFuzzyTextSettings(payload.displayNameFuzzySettings);
  const displayNameColor = typeof payload.displayNameColor === "string" ? payload.displayNameColor.trim() : "white";
  const displayNameGradientStart = typeof payload.displayNameGradientStart === "string" ? payload.displayNameGradientStart.trim().toUpperCase() : "#B86BFF";
  const displayNameGradientEnd = typeof payload.displayNameGradientEnd === "string" ? payload.displayNameGradientEnd.trim().toUpperCase() : "#4E9BFF";
  const displayNamePrismColors = Array.isArray(payload.displayNamePrismColors) ? payload.displayNamePrismColors : DEFAULT_DISPLAY_NAME_PRISM_COLORS;
  const accentColor = typeof payload.accentColor === "string" ? payload.accentColor.trim().toUpperCase() : DEFAULT_ACCENT_COLOR;
  const avatarFrame = typeof payload.avatarFrame === "string" ? payload.avatarFrame.trim() : DEFAULT_AVATAR_FRAME;
  const avatarDecorationId = typeof payload.avatarDecorationId === "string" ? payload.avatarDecorationId.trim() : DEFAULT_AVATAR_DECORATION;
  const profileFrameId = typeof payload.profileFrameId === "string" ? payload.profileFrameId.trim() : DEFAULT_PROFILE_FRAME;
  const profileEffectId = typeof payload.profileEffectId === "string" ? payload.profileEffectId.trim() : DEFAULT_PROFILE_EFFECT;

  if (displayName !== null && (
    displayName.length < 2
    || displayName.length > 11

    || /[<>]/.test(displayName)
  )) {
    return fail("El nombre debe tener entre 2 y 11 caracteres y no puede contener HTML.", 400);
  }
  if (pronouns.length > 32 || statusText.length > 80 || about.length > 256) {
    return fail("Revisa los límites: pronombres 32, estado 80 y biografía 256 caracteres.", 400);
  }
  if (/[<>]/.test(pronouns + statusText + about)) {
    return fail("No se permite HTML en el perfil comunitario.", 400);
  }
  if (!/^#[0-9a-f]{6}$/i.test(cardColor) || !/^#[0-9a-f]{6}$/i.test(themeColorSecondary)) return fail("El tema de perfil no es válido.", 400);
  if (!PLATE_STYLES.has(plateStyle)) return fail("El estilo de placa no es válido.", 400);
  if (!DISPLAY_NAME_STYLES.has(displayNameStyle)) return fail("El estilo de nombre no está disponible.", 400);
  if (!DISPLAY_NAME_EFFECTS.has(displayNameEffect) || !DISPLAY_NAME_COLORS.has(displayNameColor) || !DISPLAY_NAME_ANIMATIONS.has(displayNameAnimation)) return fail("El efecto o color del nombre no está disponible.", 400);
  if (!/^#[0-9A-F]{6}$/.test(displayNameGradientStart) || !/^#[0-9A-F]{6}$/.test(displayNameGradientEnd)) return fail("Los colores del degradado no son válidos.", 400);
  if (displayNamePrismColors.length !== 5 || !displayNamePrismColors.every((color: unknown) => typeof color === "string" && /^#[0-9A-F]{6}$/i.test(color))) return fail("El efecto Prisma necesita exactamente cinco colores válidos.", 400);
  if (!ACCENT_COLORS.has(accentColor)) return fail("El color de acento no está disponible.", 400);
  if (!AVATAR_FRAMES.has(avatarFrame)) return fail("El marco de avatar no está disponible.", 400);
  if (!AVATAR_DECORATIONS.has(avatarDecorationId)) return fail("La decoración de avatar no está disponible.", 400);
  if (!PROFILE_FRAMES.has(profileFrameId)) return fail("El marco de perfil no está disponible.", 400);
  if (!PROFILE_EFFECTS.has(profileEffectId)) return fail("El efecto de perfil no está disponible.", 400);
  if (statusExpiresAtInput !== null) {
    const expires = Date.parse(statusExpiresAtInput);
    if (!Number.isFinite(expires) || expires <= Date.now() || expires > Date.now() + 7 * 24 * 60 * 60 * 1000) {
      return fail("La caducidad del estado no es válida. Elige una duración máxima de siete días.", 400);
    }
  }

  // Avatar removal is staged by the editor and only applied when the user
  // presses Save. Read and validate the owner's storage path before clearing it.
  const removeAvatar = payload.removeAvatar === true;
  let previousAvatarPath: string | null = null;
  if (removeAvatar) {
    const { data: currentAvatar, error: avatarReadError } = await supabaseAdmin
      .from("community_member_profiles")
      .select("avatar_path")
      .eq("user_id", user.id)
      .maybeSingle();
    if (avatarReadError) {
      discardCommunityBackendDiagnostic("[Community] Avatar reference read failed during profile save.", { code: avatarReadError.code });
      return fail("No se pudo preparar la eliminación del avatar.", 503);
    }
    previousAvatarPath = currentAvatar?.avatar_path ?? null;
    if (previousAvatarPath && (
      !OWNED_OBJECT_PATH.test(previousAvatarPath)
      || !previousAvatarPath.startsWith(user.id + "/")
    )) {
      discardCommunityBackendDiagnostic("[Community] Refusing to remove an avatar with an unexpected storage path.");
      return fail("La ruta del avatar no es válida.", 409);
    }
  }

  // One owner-scoped database update keeps the identity, visual appearance,
  // and requested avatar removal in the same save operation.
  // The service client is never exposed to the browser and is used only after the auth/owner gate.
  const { data, error } = await supabaseAdmin.from("community_member_profiles")
    .update({
      ...(displayName !== null ? { display_name: displayName } : {}),
      pronouns,
      status_text: statusText,
      status_expires_at: statusText ? statusExpiresAtInput : null,
      about,
      card_color: cardColor,
      theme_color_secondary: themeColorSecondary,
      plate_style: plateStyle,
      display_name_style: displayNameStyle,
      display_name_effect: displayNameEffect,
      display_name_animation: displayNameAnimation,
      display_name_fuzzy_settings: displayNameFuzzySettings,
      display_name_color: displayNameColor,
      display_name_gradient_start: displayNameGradientStart,
      display_name_gradient_end: displayNameGradientEnd,
      display_name_prism_colors: displayNamePrismColors.map((color: string) => color.toUpperCase()),
      accent_color: accentColor,
      avatar_frame: avatarFrame,
      avatar_decoration_id: avatarDecorationId,
      profile_frame_id: profileFrameId,
      profile_effect_id: profileEffectId,
      ...(removeAvatar ? { avatar_path: null } : {}),
    })
    .eq("user_id", user.id)
    .select("user_id,member_number,display_name,pronouns,status_text,status_expires_at,about,created_at,card_color,theme_color_secondary,plate_style,display_name_style,display_name_effect,display_name_animation,display_name_fuzzy_settings,display_name_color,display_name_gradient_start,display_name_gradient_end,display_name_prism_colors,accent_color,avatar_frame,avatar_decoration_id,profile_frame_id,profile_effect_id")
    .maybeSingle();

  if (error || !data) {
    discardCommunityBackendDiagnostic("[Community] Profile update failed.", { code: error?.code });
    return fail("No se pudo guardar tu identidad comunitaria.", 503);
  }

  let avatarCleanupPending = false;
  if (removeAvatar && previousAvatarPath) {
    const { error: avatarRemoveError } = await supabaseAdmin.storage
      .from("community-profile-avatars")
      .remove([previousAvatarPath]);
    avatarCleanupPending = Boolean(avatarRemoveError);
    if (avatarRemoveError) {
      discardCommunityBackendDiagnostic("[Community] Avatar reference saved as empty but storage cleanup is pending.", {
        code: avatarRemoveError.name,
      });
    }
  }

  const accountNameAfterSave = await supabaseAdmin.from("community_member_profiles")
    .select("account_name")
    .eq("user_id", user.id)
    .maybeSingle();


  return NextResponse.json({
    success: true,
    appearanceSaved: true,
    avatarRemoved: removeAvatar,
    avatarCleanupPending,
    profile: {
      userId: data.user_id,
      memberNumber: data.member_number,
      displayName: data.display_name,
      // Return the canonical handle from the community identity row; never substitute display_name.
      accountName: accountNameAfterSave.error ? "" : accountNameAfterSave.data?.account_name ?? "",
      pronouns: data.pronouns ?? "",
      statusText: data.status_expires_at && Date.parse(data.status_expires_at) <= Date.now() ? "" : data.status_text ?? "",
      statusExpiresAt: data.status_expires_at && Date.parse(data.status_expires_at) > Date.now() ? data.status_expires_at : null,
      about: data.about ?? "",
      cardColor: data.card_color ?? DEFAULT_CARD_COLOR,
      themeColorSecondary: data.theme_color_secondary ?? DEFAULT_THEME_SECONDARY,
      plateStyle: PLATE_STYLES.has(data.plate_style ?? "") ? data.plate_style : DEFAULT_PLATE_STYLE,
      displayNameStyle: DISPLAY_NAME_STYLES.has(data.display_name_style ?? "") ? data.display_name_style : DEFAULT_DISPLAY_NAME_STYLE,
      displayNameEffect: DISPLAY_NAME_EFFECTS.has(data.display_name_effect ?? "") ? data.display_name_effect : "plain",
      displayNameAnimation: DISPLAY_NAME_ANIMATIONS.has(data.display_name_animation ?? "") ? data.display_name_animation : "decrypt",
      displayNameFuzzySettings: normalizeFuzzyTextSettings(data.display_name_fuzzy_settings),
      displayNameColor: DISPLAY_NAME_COLORS.has(data.display_name_color ?? "") ? data.display_name_color : "white",
      displayNameGradientStart: data.display_name_gradient_start ?? "#B86BFF",
      displayNameGradientEnd: data.display_name_gradient_end ?? "#4E9BFF",
      displayNamePrismColors: data.display_name_prism_colors ?? DEFAULT_DISPLAY_NAME_PRISM_COLORS,
      accentColor: ACCENT_COLORS.has((data.accent_color ?? "").toUpperCase()) ? data.accent_color : DEFAULT_ACCENT_COLOR,
      avatarFrame: AVATAR_FRAMES.has(data.avatar_frame ?? "") ? data.avatar_frame : DEFAULT_AVATAR_FRAME,
      avatarDecorationId: AVATAR_DECORATIONS.has(data.avatar_decoration_id ?? "") ? data.avatar_decoration_id : DEFAULT_AVATAR_DECORATION,
      profileFrameId: PROFILE_FRAMES.has(data.profile_frame_id ?? "") ? data.profile_frame_id : DEFAULT_PROFILE_FRAME,
      profileEffectId: PROFILE_EFFECTS.has(data.profile_effect_id ?? "") ? data.profile_effect_id : DEFAULT_PROFILE_EFFECT,
      appearanceReady: true,
      joinedAt: data.created_at,
      isOwnProfile: true,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const sizeError = getContentLengthError(request, MAX_REQUEST_BYTES);
  if (sizeError) return fail(sizeError.message, sizeError.status);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { userId } = await context.params;
  if (!UUID_PATTERN.test(userId) || userId !== user.id) {
    return fail("Solo puedes cambiar las imágenes de tu propio perfil comunitario.", 403);
  }

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) {
    return fail("La imagen supera el tamaño permitido o el formulario no es válido.", parsed.reason === "too_large" ? 413 : 400);
  }

  const kind = parsed.formData.get("kind");
  if (kind !== "avatar" && kind !== "banner") {
    return fail("Selecciona si vas a cambiar el avatar o el cartel del perfil.", 400);
  }

  const isAvatar = kind === "avatar";
  const maxBytes = isAvatar ? MAX_AVATAR_BYTES : MAX_BANNER_BYTES;
  const bucket = isAvatar ? "community-profile-avatars" : "community-profile-banners";
  const pathColumn = isAvatar ? "avatar_path" : "banner_path";
  const responseField = isAvatar ? "avatarUrl" : "bannerUrl";
  const file = parsed.formData.get("file");

  if (!(file instanceof File) || file.size <= 0 || file.size > maxBytes) {
    return fail(isAvatar
      ? "Selecciona una imagen válida de máximo 5 MB."
      : "Selecciona una imagen o GIF válido de máximo 8 MB.", 413);
  }
  if (![ "image/png", "image/jpeg", "image/webp", "image/gif" ].includes(file.type)) {
    return fail("Solo se permiten PNG, JPG, WebP o GIF.", 415);
  }

  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_community_attachment_rate_limit");
  if (limitError) {
    discardCommunityBackendDiagnostic("[Community] Profile image rate limit unavailable.", { code: limitError.code });
    return fail("No se pudo validar la subida. Inténtalo de nuevo.", 503);
  }
  if (withinLimit !== true) {
    return NextResponse.json({ error: "Has subido demasiadas imágenes. Inténtalo más tarde." }, {
      status: 429,
      headers: { "Retry-After": "3600", "Cache-Control": "no-store" },
    });
  }

  let sanitized: Awaited<ReturnType<typeof sanitizeRasterImage>>;
  try {
    sanitized = await sanitizeRasterImage(new Uint8Array(await file.arrayBuffer()), file.type, maxBytes);
  } catch (cause) {
    discardCommunityBackendDiagnostic("[Community] Profile image processing failed.", {
      kind,
      reason: cause instanceof Error ? cause.message : "unknown",
    });
    return fail("No se pudo procesar la imagen. Prueba con otra foto.", 415);
  }

  const { data: previous, error: previousError } = await supabaseAdmin.from("community_member_profiles")
    .select(isAvatar ? "avatar_path" : "banner_path,banner_poster_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (previousError) {
    return fail("No se pudo preparar la actualización de la imagen.", 503);
  }

  const storagePath = user.id + "/" + randomUUID() + "." + sanitized.extension;
  const { error: uploadError } = await supabaseAdmin.storage.from(bucket).upload(storagePath, sanitized.buffer, {
    contentType: sanitized.contentType,
    cacheControl: "31536000",
    upsert: false,
  });

  if (uploadError) {
    discardCommunityBackendDiagnostic("[Community] Profile asset upload failed.", { bucket, code: uploadError.name });
    return fail("No se pudo guardar la imagen. Inténtalo de nuevo.", 503);
  }

  const { data: updatedProfile, error: updateError } = await supabaseAdmin.from("community_member_profiles")
    .update({ [pathColumn]: storagePath, ...(isAvatar ? {} : { banner_poster_id: null }) })
    .eq("user_id", user.id)
    .select("user_id")
    .maybeSingle();

  if (updateError || !updatedProfile) {
    await supabaseAdmin.storage.from(bucket).remove([storagePath]);
    discardCommunityBackendDiagnostic("[Community] Profile asset reference update failed.", { code: updateError?.code, asset: kind });
    return fail("No se pudo actualizar la imagen del perfil.", 503);
  }

  const previousRecord = previous as Record<string, string | null> | null;
  const previousPath = previousRecord?.[pathColumn] ?? null;
  const previousWasDirectCatalogueBanner = !isAvatar
    && Boolean(previousRecord?.banner_poster_id)
    && Boolean(previousPath && /^[0-9a-f-]{36}\.(mp4|webm)$/i.test(previousPath));
  if (!previousWasDirectCatalogueBanner && previousPath && OWNED_OBJECT_PATH.test(previousPath) && previousPath.startsWith(user.id + "/")) {
    const { error: cleanupError } = await supabaseAdmin.storage.from(bucket).remove([previousPath]);
    if (cleanupError) discardCommunityBackendDiagnostic("[Community] Previous profile asset cleanup failed.", { bucket, code: cleanupError.name });
  }

  return NextResponse.json({
    success: true,
    [responseField]: publicAssetUrl(bucket, storagePath),
    sanitized: true,
    metadataRemoved: true,
    animated: sanitized.contentType === "image/gif",
  }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function DELETE(request: Request, context: { params: Promise<{ userId: string }> }) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { userId } = await context.params;
  if (!UUID_PATTERN.test(userId) || userId !== user.id) {
    return fail("Solo puedes retirar imágenes de tu propio perfil comunitario.", 403);
  }

  const raw = await readBodyWithinLimit(request, 1024);
  if (raw === null) return fail("La solicitud no es válida.", 400);
  let payload: { kind?: unknown };
  try {
    payload = JSON.parse(raw) as { kind?: unknown };
  } catch {
    return fail("El formato de la solicitud no es válido.", 400);
  }

  const kind = payload.kind;
  if (kind !== "avatar" && kind !== "banner") return fail("El tipo de imagen no es válido.", 400);

  const bucket = kind === "avatar" ? "community-profile-avatars" : "community-profile-banners";
  const pathColumn = kind === "avatar" ? "avatar_path" : "banner_path";
  const { data: current, error: readError } = await supabaseAdmin.from("community_member_profiles")
    .select(kind === "avatar" ? "avatar_path" : "banner_path,banner_poster_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) {
    discardCommunityBackendDiagnostic("[Community] Image reference read failed.", { code: readError.code });
    return fail("No se pudo leer la imagen actual.", 503);
  }

  const currentRecord = current as Record<string, string | null> | null;
  const previousPath = currentRecord?.[pathColumn] ?? null;
  const isCatalogueBanner = kind === "banner"
    && Boolean(currentRecord?.banner_poster_id)
    && (!previousPath || /^[0-9a-f-]{36}\.(mp4|webm)$/i.test(previousPath));
  if (!previousPath && !isCatalogueBanner) return NextResponse.json({ success: true, removed: false }, { headers: { "Cache-Control": "no-store" } });
  if (!isCatalogueBanner && previousPath && (!OWNED_OBJECT_PATH.test(previousPath) || !previousPath.startsWith(user.id + "/"))) {
    discardCommunityBackendDiagnostic("[Community] Refusing to remove an image with an unexpected storage path.");
    return fail("La ruta de la imagen no es válida.", 409);
  }

  const { data: updated, error: updateError } = await supabaseAdmin.from("community_member_profiles")
    .update({ [pathColumn]: null, ...(kind === "banner" ? { banner_poster_id: null } : {}) })
    .eq("user_id", user.id)
    .select("user_id")
    .maybeSingle();
  if (updateError || !updated) {
    discardCommunityBackendDiagnostic("[Community] Image reference clear failed.", { code: updateError?.code });
    return fail("No se pudo retirar la imagen del perfil.", 503);
  }

  const isLegacyOwnedPosterCopy = kind === "banner"
    && Boolean(currentRecord?.banner_poster_id)
    && Boolean(previousPath && OWNED_OBJECT_PATH.test(previousPath) && previousPath.startsWith(user.id + "/"));
  let cleanupPending = false;
  if ((!isCatalogueBanner || isLegacyOwnedPosterCopy) && previousPath) {
    const { error: removeError } = await supabaseAdmin.storage.from(bucket).remove([previousPath]);
    cleanupPending = Boolean(removeError);
    if (removeError) {
      discardCommunityBackendDiagnostic("[Community] Removed profile image reference but storage cleanup is pending.", { bucket, code: removeError.name });
    }
  }
  return NextResponse.json({
    success: true,
    removed: true,
    cleanupPending,
  }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend and bot diagnostics are intentionally not written to terminal output.
  void _details;
}
