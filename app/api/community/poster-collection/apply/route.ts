import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATALOGUE_BUCKET = "community-poster-collection";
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
    .select("id,title,file_path,content_type,file_size_bytes,thumbnail_path")
    .eq("id", payload.id)
    .eq("is_active", true)
    .maybeSingle();
  if (posterError) {
    discardCommunityBackendDiagnostic("[Community posters] Poster lookup failed.", { code: posterError.code });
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

  // A collection banner is represented by its catalogue ID. Keep banner_path
  // reserved for files uploaded to the member's own profile bucket; this also
  // preserves existing path constraints and avoids copying large MP4 files.
  if (previous.banner_poster_id === poster.id && previous.banner_path === null) {
    const currentUrl = supabaseAdmin.storage.from(CATALOGUE_BUCKET).getPublicUrl(poster.file_path).data.publicUrl;
    return NextResponse.json({
      success: true,
      bannerUrl: currentUrl,
      bannerType: "video",
      bannerPreviewUrl: poster.thumbnail_path
        ? supabaseAdmin.storage.from(CATALOGUE_BUCKET).getPublicUrl(poster.thumbnail_path).data.publicUrl
        : null,
      contentType: poster.content_type,
      title: poster.title,
      persisted: true,
      alreadyApplied: true,
      posterId: poster.id,
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const { error: updateError } = await supabaseAdmin
    .from("community_member_profiles")
    .update({ banner_path: null, banner_poster_id: poster.id })
    .eq("user_id", user.id);
  if (updateError) {
    discardCommunityBackendDiagnostic("[Community posters] Profile reference update failed.", {
      code: updateError.code,
      message: updateError.message,
    });
    return fail("No se pudo guardar el banner en tu perfil. Inténtalo de nuevo.", 503);
  }

  // Verify the persisted row with an independent read rather than relying on
  // PostgREST's UPDATE ... RETURNING response.
  const { data: confirmed, error: confirmError } = await supabaseAdmin
    .from("community_member_profiles")
    .select("banner_path,banner_poster_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (confirmError || !confirmed || confirmed.banner_path !== null || confirmed.banner_poster_id !== poster.id) {
    discardCommunityBackendDiagnostic("[Community posters] Profile reference verification failed.", {
      code: confirmError?.code,
      foundProfile: Boolean(confirmed),
      bannerPathCleared: confirmed?.banner_path === null,
      posterIdMatched: confirmed?.banner_poster_id === poster.id,
    });
    return fail("Supabase no confirmó el banner en tu perfil. No se aplicaron cambios.", 503);
  }

  // Clean up any previous member-owned copy after the catalogue reference is
  // confirmed. Never remove a shared catalogue object from this code path.
  const previousPath = previous.banner_path as string | null;
  if (previousPath && SAFE_PROFILE_PATH.test(previousPath) && previousPath.startsWith(user.id + "/")) {
    const { error: cleanupError } = await supabaseAdmin.storage.from("community-profile-banners").remove([previousPath]);
    if (cleanupError) discardCommunityBackendDiagnostic("[Community posters] Previous banner cleanup pending.", { code: cleanupError.name });
  }

  const bannerUrl = supabaseAdmin.storage.from(CATALOGUE_BUCKET).getPublicUrl(poster.file_path).data.publicUrl;
  return NextResponse.json({
    success: true,
    bannerUrl,
    bannerType: "video",
    bannerPreviewUrl: poster.thumbnail_path
      ? supabaseAdmin.storage.from(CATALOGUE_BUCKET).getPublicUrl(poster.thumbnail_path).data.publicUrl
      : null,
    contentType: poster.content_type,
    title: poster.title,
    persisted: confirmed.banner_path === null && confirmed.banner_poster_id === poster.id,
    alreadyApplied: false,
    posterId: poster.id,
  }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend diagnostics are intentionally not written to terminal output.
  void _details;
}
