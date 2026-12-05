import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeRasterImage, type SupportedRasterMime } from "@/lib/security/sanitize-raster-image";
import { isSameOriginMutation, readFormDataWithinLimit } from "@/lib/security/request-guards";
import { verifyCommunityFounder } from "@/lib/community/verify-founder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "community-profile-avatars";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_VIDEO_BYTES + 64 * 1024;
const STATIC_IMAGE_MIME_TYPES = new Set<SupportedRasterMime>(["image/png", "image/jpeg", "image/webp"]);
const WAV_MIME_TYPES = new Set(["audio/wav", "audio/x-wav", "audio/wave"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type BannerMediaKind = "image" | "video" | "audio";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

function ownedSpaceAssetPath(value: string | null, spaceId: string, assetType: "icon" | "banner") {
  const prefix = "spaces/" + spaceId + "/";
  if (!value?.startsWith(prefix)) return null;
  const filename = value.slice(prefix.length);
  const allowedExtensions = assetType === "banner"
    ? /^[0-9a-f-]{36}\.(png|jpg|webp|gif|mp4|wav)$/i
    : /^[0-9a-f-]{36}\.(png|jpg|webp)$/i;
  return allowedExtensions.test(filename) ? value : null;
}

function isMp4Container(bytes: Buffer) {
  if (bytes.length < 16 || bytes.toString("ascii", 4, 8) !== "ftyp") return false;
  const boxSize = bytes.readUInt32BE(0);
  return boxSize >= 16 && boxSize <= bytes.length;
}

function isWavContainer(bytes: Buffer) {
  return bytes.length >= 44
    && bytes.toString("ascii", 0, 4) === "RIFF"
    && bytes.toString("ascii", 8, 12) === "WAVE";
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);
  if (!(await verifyCommunityFounder(user.id))) return fail("Solo el founder puede cambiar la imagen de un servidor.", 403);

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) return fail(parsed.reason === "too_large" ? "El archivo supera el tamaño permitido." : "El formulario de archivo no es válido.", parsed.reason === "too_large" ? 413 : 400);

  const form = parsed.formData;
  const spaceId = String(form.get("space_id") ?? "");
  const assetType = String(form.get("asset_type") ?? "");
  const file = form.get("file");
  if (!UUID.test(spaceId)) return fail("El espacio no es válido.", 400);
  if (assetType !== "icon" && assetType !== "banner") return fail("El tipo de archivo no es válido.", 400);
  if (!(file instanceof File) || file.size <= 0) return fail("Selecciona un archivo válido.", 400);

  const lowerFileName = file.name.toLowerCase();
  const isStaticImage = STATIC_IMAGE_MIME_TYPES.has(file.type as SupportedRasterMime);
  const isAnimatedBanner = assetType === "banner" && file.type === "image/gif" && lowerFileName.endsWith(".gif");
  const isVideoBanner = assetType === "banner" && file.type === "video/mp4" && lowerFileName.endsWith(".mp4");
  const isAudioBanner = assetType === "banner" && WAV_MIME_TYPES.has(file.type) && lowerFileName.endsWith(".wav");

  if (!isStaticImage && !isAnimatedBanner && !isVideoBanner && !isAudioBanner) {
    return fail(assetType === "icon"
      ? "El icono solo admite PNG, JPG o WebP estáticos."
      : "La portada admite PNG, JPG, WebP, GIF, video MP4 o audio WAV.",
    415);
  }

  const maxFileBytes = isVideoBanner ? MAX_VIDEO_BYTES : isAudioBanner ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxFileBytes) {
    return fail(
      isVideoBanner ? "El video MP4 debe pesar máximo 20 MB."
        : isAudioBanner ? "El audio WAV debe pesar máximo 10 MB."
          : "La imagen debe pesar máximo 5 MB.",
      413,
    );
  }

  // Read the target community with the authenticated Founder session so RLS
  // and the same Supabase project used by the browser govern this lookup.
  // The service-role client is reserved for the actual Storage object upload.
  // Older remote schemas may have icon_path but not banner_path yet.
  const { data: space, error: spaceError } = await supabase.from("community_spaces")
    .select("id,slug,space_type,icon_path")
    .eq("id", spaceId)
    .eq("is_enabled", true)
    .maybeSingle();
  if (spaceError) {
    discardCommunityBackendDiagnostic("[PeakScore Community] Branding space lookup failed.", {
      code: spaceError.code,
      spaceId,
    });
    return fail("No se pudo cargar la comunidad. Inténtalo nuevamente más tarde.", 503);
  }

  const isPreIcfesCommunity = space?.space_type === "preicfes";
  const isGlobalCommunity = space?.space_type === "global"
    && space.id === "00000000-0000-4000-8000-000000000001";
  if (!space || (!isPreIcfesCommunity && !isGlobalCommunity)) {
    discardCommunityBackendDiagnostic("[PeakScore Community] Unsupported or missing branding space.", {
      spaceId,
      spaceType: space?.space_type ?? null,
      slug: space?.slug ?? null,
    });
    return fail("No encontramos una comunidad activa compatible con esa identidad.", 404);
  }

  let uploadBuffer: Buffer;
  let contentType: string;
  let extension: "png" | "jpg" | "webp" | "gif" | "mp4" | "wav";
  let mediaKind: BannerMediaKind = "image";
  let sanitizedImage = false;
  let imageWidth: number | null = null;
  let imageHeight: number | null = null;

  if (isVideoBanner || isAudioBanner) {
    const sourceBytes = Buffer.from(await file.arrayBuffer());
    if (isVideoBanner) {
      if (!isMp4Container(sourceBytes)) return fail("El archivo no contiene un video MP4 válido.", 400);
      uploadBuffer = sourceBytes;
      contentType = "video/mp4";
      extension = "mp4";
      mediaKind = "video";
    } else {
      if (!isWavContainer(sourceBytes)) return fail("El archivo no contiene un audio WAV válido.", 400);
      uploadBuffer = sourceBytes;
      contentType = "audio/wav";
      extension = "wav";
      mediaKind = "audio";
    }
  } else {
    let sanitized: Awaited<ReturnType<typeof sanitizeRasterImage>>;
    try {
      sanitized = await sanitizeRasterImage(
        new Uint8Array(await file.arrayBuffer()),
        file.type as SupportedRasterMime,
        MAX_IMAGE_BYTES,
      );
    } catch (error) {
      return fail("No se pudo procesar la imagen. Verifica que sea un archivo PNG, JPG o WebP válido.", 400);
    }
    uploadBuffer = sanitized.buffer;
    contentType = sanitized.contentType;
    extension = sanitized.extension;
    sanitizedImage = true;
    imageWidth = sanitized.width;
    imageHeight = sanitized.height;
  }

  const assetPath = "spaces/" + spaceId + "/" + randomUUID() + "." + extension;
  const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(assetPath, uploadBuffer, {
    contentType, cacheControl: "31536000", upsert: false,
  });
  if (uploadError) {
    discardCommunityBackendDiagnostic("[PeakScore Community] Server branding upload failed.", { code: uploadError.name, mediaKind });
    return fail("No se pudo guardar el archivo. Inténtalo nuevamente más tarde.", 503);
  }

  let previousAssetPath: string | null = space.icon_path;
  if (assetType === "banner") {
    const { data: bannerRow, error: bannerLookupError } = await supabase.from("community_spaces")
      .select("banner_path")
      .eq("id", spaceId)
      .eq("is_enabled", true)
      .maybeSingle();
    if (bannerLookupError) {
      await supabaseAdmin.storage.from(BUCKET).remove([assetPath]);
      discardCommunityBackendDiagnostic("[PeakScore Community] Banner column is unavailable for this upload.", {
        code: bannerLookupError.code,
        spaceId,
      });
      return fail("No se pudo actualizar la portada. Inténtalo nuevamente más tarde.", 503);
    }
    previousAssetPath = bannerRow?.banner_path ?? null;
  }
  const previousPath = ownedSpaceAssetPath(previousAssetPath, spaceId, assetType);
  const { data: updated, error: updateError } = await supabase.rpc("update_community_space_asset", {
    p_space_id: spaceId, p_asset_type: assetType, p_asset_path: assetPath,
  });
  if (updateError || updated !== true) {
    await supabaseAdmin.storage.from(BUCKET).remove([assetPath]);
    if (updateError?.message?.includes("MIGUEL_ADMIN_ACTION_HOLD")) {
      return fail("MIGUEL pausó temporalmente los cambios de identidad de esta cuenta. La comunidad y las aulas siguen activas.", 423);
    }
    const denied = updateError?.code === "42501";
    return fail(denied ? "Solo el founder puede cambiar esta imagen." : "No se pudo actualizar la identidad del servidor.", denied ? 403 : 503);
  }

  if (previousPath && previousPath !== assetPath) {
    const { error: cleanupError } = await supabaseAdmin.storage.from(BUCKET).remove([previousPath]);
    if (cleanupError) discardCommunityBackendDiagnostic("[PeakScore Community] Previous server image cleanup pending.", { code: cleanupError.name });
  }

  const assetUrl = supabaseAdmin.storage.from(BUCKET).getPublicUrl(assetPath).data.publicUrl;
  return NextResponse.json({
    success: true,
    assetType,
    assetPath,
    assetUrl,
    mediaKind,
    sanitized: sanitizedImage,
    metadataRemoved: sanitizedImage,
    width: imageWidth,
    height: imageHeight,
  }, { headers: { "Cache-Control": "no-store" } });
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend diagnostics are intentionally not written to terminal output.
  void _details;
}
