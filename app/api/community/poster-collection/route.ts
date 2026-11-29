import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  getContentLengthError,
  isSameOriginMutation,
  readBodyWithinLimit,
  readFormDataWithinLimit,
} from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "community-poster-collection";
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_THUMBNAIL_BYTES = 256 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + MAX_THUMBNAIL_BYTES + 128 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_POSTER_PATH = /^[0-9a-f-]{36}\.(mp4|webm)$/i;
const SAFE_THUMBNAIL_PATH = /^[0-9a-f-]{36}\.jpg$/i;

type PosterRow = {
  id: string;
  title: string;
  file_path: string;
  content_type: "video/mp4" | "video/webm";
  file_size_bytes: number;
  thumbnail_path: string | null;
  is_active: boolean;
  created_at: string;
};

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function publicUrl(path: string) {
  return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, isAdmin: false };
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return { supabase, user, isAdmin: !profileError && profile?.role === "admin" };
}

export async function GET() {
  const { supabase, user, isAdmin } = await getAuthenticatedUser();
  if (!user) return fail("Debes iniciar sesión.", 401);

  const { data, error } = await supabase
    .from("community_poster_collection")
    .select("id,title,file_path,content_type,file_size_bytes,thumbnail_path,is_active,created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) {
    console.error("[Community posters] Collection read failed.", { code: error.code });
    return fail("No se pudo cargar la colección de carteles.", 503);
  }

  const posters = ((data ?? []) as PosterRow[])
    .filter((item) => SAFE_POSTER_PATH.test(item.file_path))
    .map((item) => ({
      id: item.id,
      title: item.title,
      contentType: item.content_type,
      fileSizeBytes: item.file_size_bytes,
      url: publicUrl(item.file_path),
      thumbnailUrl: item.thumbnail_path && SAFE_THUMBNAIL_PATH.test(item.thumbnail_path)
        ? publicUrl(item.thumbnail_path)
        : null,
      createdAt: item.created_at,
    }));

  return NextResponse.json({ posters, canManage: isAdmin }, {
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const sizeError = getContentLengthError(request, MAX_REQUEST_BYTES);
  if (sizeError) return fail(sizeError.message, sizeError.status);

  const { user, isAdmin } = await getAuthenticatedUser();
  if (!user) return fail("Debes iniciar sesión.", 401);
  if (!isAdmin) return fail("Solo el administrador de PeakScore puede publicar carteles.", 403);

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) return fail(
    "El archivo supera el tamaño permitido o el formulario no es válido.",
    parsed.reason === "too_large" ? 413 : 400,
  );

  const titleValue = parsed.formData.get("title");
  const title = typeof titleValue === "string" ? titleValue.trim() : "";
  const file = parsed.formData.get("file");
  const thumbnail = parsed.formData.get("thumbnail");
  if (title.length < 2 || title.length > 36) return fail("El nombre debe tener entre 2 y 36 caracteres.", 400);
  if (!(file instanceof File) || file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return fail("Selecciona un video de máximo 20 MB.", 413);
  }

  if (!(thumbnail instanceof File) || thumbnail.type !== "image/jpeg"
      || thumbnail.size <= 0 || thumbnail.size > MAX_THUMBNAIL_BYTES) {
    return fail("No se pudo preparar la miniatura estática del cartel.", 400);
  }

  const thumbnailBytes = new Uint8Array(await thumbnail.arrayBuffer());
  if (thumbnailBytes.length < 3
      || thumbnailBytes[0] !== 0xff || thumbnailBytes[1] !== 0xd8 || thumbnailBytes[2] !== 0xff) {
    return fail("La miniatura no es una imagen JPEG válida.", 415);
  }

  const contentType = file.type;
  if (contentType !== "video/mp4" && contentType !== "video/webm") {
    return fail("Solo se permiten videos MP4 o WebM.", 415);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isMp4 = contentType === "video/mp4"
    && bytes.length >= 12
    && String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
  const isWebm = contentType === "video/webm"
    && bytes.length >= 4
    && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (!isMp4 && !isWebm) return fail("El contenido del archivo no coincide con un video MP4 o WebM válido.", 415);

  const extension = contentType === "video/mp4" ? "mp4" : "webm";
  const filePath = randomUUID() + "." + extension;
  const thumbnailPath = randomUUID() + ".jpg";
  const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(filePath, bytes, {
    contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) {
    console.error("[Community posters] Storage upload failed.", { code: uploadError.name });
    return fail("No se pudo guardar el cartel. Inténtalo de nuevo.", 503);
  }

  const { error: thumbnailUploadError } = await supabaseAdmin.storage.from(BUCKET).upload(thumbnailPath, thumbnailBytes, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (thumbnailUploadError) {
    await supabaseAdmin.storage.from(BUCKET).remove([filePath]);
    console.error("[Community posters] Thumbnail upload failed.", { code: thumbnailUploadError.name });
    return fail("No se pudo guardar la miniatura estática del cartel.", 503);
  }

  const { data, error } = await supabaseAdmin
    .from("community_poster_collection")
    .insert({
      title,
      file_path: filePath,
      thumbnail_path: thumbnailPath,
      content_type: contentType,
      file_size_bytes: file.size,
      created_by: user.id,
      is_active: true,
    })
    .select("id,title,file_path,thumbnail_path,content_type,file_size_bytes,created_at")
    .single();

  if (error || !data) {
    await supabaseAdmin.storage.from(BUCKET).remove([filePath, thumbnailPath]);
    console.error("[Community posters] Catalogue insert failed.", {
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });
    return fail("No se pudo publicar el cartel en la colección.", 503);
  }

  return NextResponse.json({
    poster: {
      id: data.id,
      title: data.title,
      contentType: data.content_type,
      fileSizeBytes: data.file_size_bytes,
      url: publicUrl(data.file_path),
      thumbnailUrl: publicUrl(data.thumbnail_path),
      createdAt: data.created_at,
    },
  }, { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}


export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const sizeError = getContentLengthError(request, MAX_THUMBNAIL_BYTES + 8 * 1024);
  if (sizeError) return fail(sizeError.message, sizeError.status);

  const { user, isAdmin } = await getAuthenticatedUser();
  if (!user) return fail("Debes iniciar sesión.", 401);
  if (!isAdmin) return fail("Solo el administrador de PeakScore puede optimizar las miniaturas.", 403);

  const parsed = await readFormDataWithinLimit(request, MAX_THUMBNAIL_BYTES + 8 * 1024);
  if (!parsed.ok) return fail("La miniatura supera el tamaño permitido.", parsed.reason === "too_large" ? 413 : 400);

  const rawId = parsed.formData.get("id");
  const thumbnail = parsed.formData.get("thumbnail");
  if (typeof rawId !== "string" || !UUID_PATTERN.test(rawId)) return fail("El cartel solicitado no es válido.", 400);
  if (!(thumbnail instanceof File) || thumbnail.type !== "image/jpeg"
      || thumbnail.size <= 0 || thumbnail.size > MAX_THUMBNAIL_BYTES) {
    return fail("La miniatura JPEG no es válida.", 400);
  }

  const thumbnailBytes = new Uint8Array(await thumbnail.arrayBuffer());
  if (thumbnailBytes.length < 3
      || thumbnailBytes[0] !== 0xff || thumbnailBytes[1] !== 0xd8 || thumbnailBytes[2] !== 0xff) {
    return fail("El contenido de la miniatura no es JPEG.", 415);
  }

  const { data: poster, error: posterError } = await supabaseAdmin
    .from("community_poster_collection")
    .select("id,thumbnail_path")
    .eq("id", rawId)
    .eq("is_active", true)
    .maybeSingle();
  if (posterError) return fail("No se pudo consultar el cartel.", 503);
  if (!poster) return fail("El cartel ya no está disponible.", 404);
  if (typeof poster.thumbnail_path === "string" && SAFE_THUMBNAIL_PATH.test(poster.thumbnail_path)) {
    return NextResponse.json({
      success: true,
      thumbnailUrl: publicUrl(poster.thumbnail_path),
      alreadyReady: true,
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const thumbnailPath = randomUUID() + ".jpg";
  const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(thumbnailPath, thumbnailBytes, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) return fail("No se pudo guardar la miniatura.", 503);

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("community_poster_collection")
    .update({ thumbnail_path: thumbnailPath })
    .eq("id", rawId)
    .is("thumbnail_path", null)
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    await supabaseAdmin.storage.from(BUCKET).remove([thumbnailPath]);
    const { data: latest } = await supabaseAdmin
      .from("community_poster_collection")
      .select("thumbnail_path")
      .eq("id", rawId)
      .maybeSingle();
    if (typeof latest?.thumbnail_path === "string" && SAFE_THUMBNAIL_PATH.test(latest.thumbnail_path)) {
      return NextResponse.json({
        success: true,
        thumbnailUrl: publicUrl(latest.thumbnail_path),
        alreadyReady: true,
      }, { headers: { "Cache-Control": "no-store" } });
    }
    return fail("No se pudo vincular la miniatura al cartel.", 503);
  }

  return NextResponse.json({
    success: true,
    thumbnailUrl: publicUrl(thumbnailPath),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const { user, isAdmin } = await getAuthenticatedUser();
  if (!user) return fail("Debes iniciar sesión.", 401);
  if (!isAdmin) return fail("Solo el administrador de PeakScore puede retirar carteles.", 403);

  const raw = await readBodyWithinLimit(request, 1024);
  if (raw === null) return fail("La solicitud no es válida.", 400);
  let payload: { id?: unknown };
  try { payload = JSON.parse(raw) as { id?: unknown }; }
  catch { return fail("El formato de la solicitud no es válido.", 400); }

  const id = payload.id;
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) return fail("El cartel solicitado no es válido.", 400);

  const { data: poster, error: readError } = await supabaseAdmin
    .from("community_poster_collection")
    .select("id,file_path,thumbnail_path")
    .eq("id", id)
    .maybeSingle();
  if (readError) return fail("No se pudo consultar el cartel.", 503);
  if (!poster) return NextResponse.json({ success: true, removed: false }, { headers: { "Cache-Control": "no-store" } });
  if (!SAFE_POSTER_PATH.test(poster.file_path)) return fail("La ruta del cartel no es válida.", 409);

  const { error: deleteError } = await supabaseAdmin
    .from("community_poster_collection")
    .delete()
    .eq("id", id);
  if (deleteError) return fail("No se pudo retirar el cartel de la colección.", 503);

  const pathsToRemove = [poster.file_path];
  if (typeof poster.thumbnail_path === "string" && SAFE_THUMBNAIL_PATH.test(poster.thumbnail_path)) {
    pathsToRemove.push(poster.thumbnail_path);
  }
  const { error: storageError } = await supabaseAdmin.storage.from(BUCKET).remove(pathsToRemove);
  if (storageError) console.warn("[Community posters] Poster storage cleanup pending.", { code: storageError.name });

  return NextResponse.json({ success: true, removed: true, cleanupPending: Boolean(storageError) }, {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
