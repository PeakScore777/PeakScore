import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeRasterImage } from "@/lib/security/sanitize-raster-image";
import { isSameOriginMutation, readFormDataWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "community-poster-collection";
const MAX_THUMBNAIL_BYTES = 450 * 1024;
const MAX_REQUEST_BYTES = 520 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_VIDEO_PATH = /^[0-9a-f-]{36}\.(mp4|webm)$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function thumbnailUrl(path: string) {
  return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) return fail("La miniatura supera el tamaño permitido o el formulario no es válido.", parsed.reason === "too_large" ? 413 : 400);

  const rawId = parsed.formData.get("id");
  const file = parsed.formData.get("thumbnail");
  if (typeof rawId !== "string" || !UUID_PATTERN.test(rawId)) return fail("El banner solicitado no es válido.", 400);
  if (!(file instanceof File) || file.type !== "image/jpeg" || file.size <= 0 || file.size > MAX_THUMBNAIL_BYTES) {
    return fail("La miniatura debe ser JPG y pesar menos de 450 KB.", 415);
  }

  // Only the owner whose profile currently references this catalogue video
  // may create its shared preview. This prevents arbitrary catalogue edits.
  const [profileResult, posterResult] = await Promise.all([
    supabaseAdmin.from("community_member_profiles")
      .select("banner_poster_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabaseAdmin.from("community_poster_collection")
      .select("id,file_path,thumbnail_path")
      .eq("id", rawId)
      .maybeSingle(),
  ]);

  if (profileResult.error || !profileResult.data || profileResult.data.banner_poster_id !== rawId) {
    return fail("Solo puedes generar la miniatura del banner equipado en tu perfil.", 403);
  }
  if (posterResult.error || !posterResult.data || !SAFE_VIDEO_PATH.test(posterResult.data.file_path)) {
    return fail("No se encontró el vídeo del catálogo.", 404);
  }
  if (posterResult.data.thumbnail_path) {
    return NextResponse.json({ thumbnailUrl: thumbnailUrl(posterResult.data.thumbnail_path), cached: true }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  }

  // A submitted preview is written to the shared public catalogue, not just
  // the caller's profile. Only the immutable platform Founder may create that
  // first shared preview. Ordinary members may still read an existing preview.
  const { data: isPlatformAdmin, error: platformAdminError } = await supabase.rpc("is_current_platform_admin");
  if (platformAdminError) {
    return fail("No se pudo verificar la autoridad para generar esta miniatura.", 503);
  }
  if (isPlatformAdmin !== true) {
    return fail("Solo el Founder puede generar la miniatura compartida del catálogo.", 403);
  }

  let sanitized;
  try {
    sanitized = await sanitizeRasterImage(new Uint8Array(await file.arrayBuffer()), "image/jpeg", MAX_THUMBNAIL_BYTES);
  } catch {
    return fail("La miniatura no superó la validación de imagen.", 415);
  }
  if (sanitized.width > 640 || sanitized.height > 360 || sanitized.width * sanitized.height > 230_400) {
    return fail("La miniatura supera las dimensiones permitidas.", 400);
  }

  const path = randomUUID() + ".jpg";
  const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(path, sanitized.buffer, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) {
    console.warn("[Community posters] On-demand thumbnail upload failed.", { code: uploadError.name });
    return fail("No se pudo guardar la miniatura del banner.", 503);
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("community_poster_collection")
    .update({ thumbnail_path: path })
    .eq("id", rawId)
    .is("thumbnail_path", null)
    .select("thumbnail_path")
    .maybeSingle();

  if (updateError) {
    await supabaseAdmin.storage.from(BUCKET).remove([path]);
    return fail("No se pudo asociar la miniatura al banner.", 503);
  }
  if (!updated?.thumbnail_path) {
    // Another tab may have won the same first-open race. Keep its immutable
    // thumbnail and remove this duplicate upload.
    await supabaseAdmin.storage.from(BUCKET).remove([path]);
    const { data: existing, error: existingError } = await supabaseAdmin
      .from("community_poster_collection")
      .select("thumbnail_path")
      .eq("id", rawId)
      .maybeSingle();
    if (existingError || !existing?.thumbnail_path) return fail("No se pudo confirmar la miniatura.", 503);
    return NextResponse.json({ thumbnailUrl: thumbnailUrl(existing.thumbnail_path), cached: true }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  }

  return NextResponse.json({ thumbnailUrl: thumbnailUrl(path), cached: false }, {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
