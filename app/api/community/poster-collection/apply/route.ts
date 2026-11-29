import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATALOGUE_BUCKET = "community-poster-collection";
const PROFILE_BUCKET = "community-profile-banners";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_PROFILE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|webp|gif|mp4|webm)$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const raw = await readBodyWithinLimit(request, 2048);
  if (raw === null) return fail("La solicitud no es válida.", 400);

  let payload: { id?: unknown };
  try { payload = JSON.parse(raw) as { id?: unknown }; }
  catch { return fail("El formato de la solicitud no es válido.", 400); }
  if (typeof payload.id !== "string" || !UUID_PATTERN.test(payload.id)) {
    return fail("El cartel solicitado no es válido.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const { data: poster, error: posterError } = await supabase
    .from("community_poster_collection")
    .select("id,title,file_path,content_type,file_size_bytes")
    .eq("id", payload.id)
    .eq("is_active", true)
    .maybeSingle();
  if (posterError) {
    console.error("[Community posters] Poster lookup failed.", { code: posterError.code });
    return fail("No se pudo consultar ese cartel.", 503);
  }
  if (!poster) return fail("Ese cartel ya no está disponible.", 404);

  const extension = poster.content_type === "video/mp4" ? "mp4"
    : poster.content_type === "video/webm" ? "webm" : null;
  if (!extension || poster.file_path !== poster.file_path.trim()
      || !new RegExp("^[0-9a-f-]{36}\\." + extension + "$", "i").test(poster.file_path)
      || poster.file_size_bytes <= 0 || poster.file_size_bytes > 20 * 1024 * 1024) {
    return fail("El archivo del cartel no es válido.", 409);
  }

  const { data: previous, error: previousError } = await supabaseAdmin
    .from("community_member_profiles")
    .select("banner_path,banner_poster_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (previousError || !previous) {
    return fail("No se encontró tu perfil comunitario para guardar el banner.", 404);
  }

  // Never copy the same collection item twice: the profile keeps its source id.
  if (previous.banner_poster_id === poster.id
      && typeof previous.banner_path === "string"
      && SAFE_PROFILE_PATH.test(previous.banner_path)
      && previous.banner_path.startsWith(user.id + "/")) {
    const currentUrl = supabaseAdmin.storage.from(PROFILE_BUCKET).getPublicUrl(previous.banner_path).data.publicUrl;
    return NextResponse.json({
      success: true,
      bannerUrl: currentUrl,
      bannerType: "video",
      contentType: poster.content_type,
      title: poster.title,
      persisted: true,
      alreadyApplied: true,
      posterId: poster.id,
    }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  }

  const { data: file, error: downloadError } = await supabaseAdmin.storage
    .from(CATALOGUE_BUCKET)
    .download(poster.file_path);
  if (downloadError || !file) {
    console.error("[Community posters] Source download failed.", { code: downloadError?.name });
    return fail("No se pudo cargar ese video. Inténtalo de nuevo.", 503);
  }

  const actualBytes = new Uint8Array(await file.arrayBuffer());
  if (actualBytes.byteLength !== poster.file_size_bytes || actualBytes.byteLength > 20 * 1024 * 1024) {
    return fail("El archivo del cartel está incompleto o supera el tamaño permitido.", 409);
  }

  const profilePath = user.id + "/" + randomUUID() + "." + extension;
  const { error: uploadError } = await supabaseAdmin.storage.from(PROFILE_BUCKET).upload(profilePath, actualBytes, {
    contentType: poster.content_type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) {
    console.error("[Community posters] Profile copy failed.", { code: uploadError.name });
    return fail("No se pudo aplicar el cartel a tu perfil.", 503);
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("community_member_profiles")
    .update({ banner_path: profilePath, banner_poster_id: poster.id })
    .eq("user_id", user.id)
    .select("user_id,banner_path,banner_poster_id")
    .maybeSingle();
  if (updateError || !updated || updated.banner_path !== profilePath || updated.banner_poster_id !== poster.id) {
    await supabaseAdmin.storage.from(PROFILE_BUCKET).remove([profilePath]);
    console.error("[Community posters] Profile reference update failed.", {
      code: updateError?.code,
      persisted: Boolean(updated && updated.banner_path === profilePath && updated.banner_poster_id === poster.id),
    });
    return fail("Supabase no confirmó el cartel en tu perfil. No se aplicaron cambios.", 503);
  }

  const previousPath = previous.banner_path as string | null;
  if (previousPath && SAFE_PROFILE_PATH.test(previousPath) && previousPath.startsWith(user.id + "/")) {
    const { error: cleanupError } = await supabaseAdmin.storage.from(PROFILE_BUCKET).remove([previousPath]);
    if (cleanupError) console.warn("[Community posters] Previous banner cleanup pending.", { code: cleanupError.name });
  }

  const bannerUrl = supabaseAdmin.storage.from(PROFILE_BUCKET).getPublicUrl(profilePath).data.publicUrl;
  return NextResponse.json({
    success: true,
    bannerUrl,
    bannerType: "video",
    contentType: poster.content_type,
    title: poster.title,
    persisted: updated.banner_path === profilePath && updated.banner_poster_id === poster.id,
    alreadyApplied: false,
    posterId: poster.id,
  }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
