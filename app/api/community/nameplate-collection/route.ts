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

const BUCKET = "community-profile-nameplates";
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 128 * 1024;
const NAMEPLATE_ID = /^(?:nameplate-[0-9a-f-]{36}|plate-[a-z0-9][a-z0-9-]{1,62})$/i;
const SAFE_FILE_PATH = /^[0-9a-f-]{36}\.(mp4|webm)$/i;
const RARITIES = new Set(["common", "rare", "epic", "legendary"]);

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

async function getActor() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { user: null, isAdmin: false };
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return { user, isAdmin: !profileError && profile?.role === "admin" };
}

function publicUrl(path: string) {
  return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function GET() {
  const { user, isAdmin } = await getActor();
  if (!user) return fail("Debes iniciar sesión.", 401);
  return NextResponse.json({ canManage: isAdmin }, {
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const sizeError = getContentLengthError(request, MAX_REQUEST_BYTES);
  if (sizeError) return fail(sizeError.message, sizeError.status);

  const { user, isAdmin } = await getActor();
  if (!user) return fail("Debes iniciar sesión.", 401);
  if (!isAdmin) return fail("Solo el administrador de PeakScore puede publicar placas.", 403);

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) return fail(
    "El archivo supera el tamaño permitido o el formulario no es válido.",
    parsed.reason === "too_large" ? 413 : 400,
  );

  const titleValue = parsed.formData.get("title");
  const title = typeof titleValue === "string" ? titleValue.trim() : "";
  const trimStartRaw = parsed.formData.get("trimStartSeconds");
  const trimEndRaw = parsed.formData.get("trimEndSeconds");
  const hasClipRange = typeof trimStartRaw === "string" || typeof trimEndRaw === "string";
  const trimStartSeconds = typeof trimStartRaw === "string" ? Number(trimStartRaw) : 0;
  const trimEndSeconds = typeof trimEndRaw === "string" ? Number(trimEndRaw) : null;
  const cropXRaw = parsed.formData.get("cropX");
  const cropYRaw = parsed.formData.get("cropY");
  const cropZoomRaw = parsed.formData.get("cropZoom");
  const cropX = typeof cropXRaw === "string" ? Number(cropXRaw) : 50;
  const cropY = typeof cropYRaw === "string" ? Number(cropYRaw) : 80;
  const cropZoom = typeof cropZoomRaw === "string" ? Number(cropZoomRaw) : 1;
  const rarityValue = parsed.formData.get("rarity");
  // Nameplates are a free profile decoration; never accept a client-supplied price.
  const priceCoins = 0;
  const rarity = typeof rarityValue === "string" ? rarityValue : "rare";
  const file = parsed.formData.get("file");

  if (title.length < 2 || title.length > 36) return fail("El nombre debe tener entre 2 y 36 caracteres.", 400);
  if (hasClipRange && (
    !Number.isFinite(trimStartSeconds)
    || trimStartSeconds < 0
    || trimEndSeconds === null
    || !Number.isFinite(trimEndSeconds)
    || trimEndSeconds <= trimStartSeconds
    || trimEndSeconds > 3600
  )) return fail("El recorte del vídeo no es válido. Revisa el inicio y el final.", 400);
  if (
    !Number.isFinite(cropX) || cropX < 0 || cropX > 100
    || !Number.isFinite(cropY) || cropY < 0 || cropY > 100
    || !Number.isFinite(cropZoom) || cropZoom < 1 || cropZoom > 2.5
  ) return fail("El encuadre de la placa no es válido. Ajusta el zoom y la posición.", 400);
  if (!RARITIES.has(rarity)) return fail("La rareza seleccionada no es válida.", 400);
  if (!(file instanceof File) || file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return fail("Selecciona un video MP4 o WebM de máximo 8 MB.", 413);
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
  if (!isMp4 && !isWebm) return fail("El contenido no coincide con un video MP4 o WebM válido.", 415);

  const extension = contentType === "video/mp4" ? "mp4" : "webm";
  const storagePath = randomUUID() + "." + extension;
  const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(storagePath, bytes, {
    contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) {
    discardCommunityBackendDiagnostic("[Community nameplates] Storage upload failed.", { code: uploadError.name });
    return fail("No se pudo guardar la placa. Inténtalo de nuevo.", 503);
  }

  const cosmeticId = "nameplate-" + randomUUID();
  const assetUrl = publicUrl(storagePath);
  const { data, error } = await supabaseAdmin
    .from("community_profile_cosmetics")
    .insert({
      id: cosmeticId,
      name: title,
      description: "Placa animada de identificación para el perfil comunitario.",
      category: "nameplate",
      asset_path: assetUrl,
      preview_path: assetUrl,
      price_coins: priceCoins,
      rarity,
      metadata: {
        mediaType: contentType,
        storagePath,
        animated: true,
        source: "community-nameplate-catalog",
        trimStartSeconds,
        ...(trimEndSeconds !== null ? { trimEndSeconds } : {}),
        cropX,
        cropY,
        cropZoom,
      },
      is_active: true,
      is_limited: false,
    })
    .select("id,name,description,category,asset_path,preview_path,price_coins,rarity,metadata,is_limited")
    .single();

  if (error || !data) {
    await supabaseAdmin.storage.from(BUCKET).remove([storagePath]);
    discardCommunityBackendDiagnostic("[Community nameplates] Catalogue insert failed.", { code: error?.code });
    return fail("No se pudo publicar la placa en la colección.", 503);
  }

  return NextResponse.json({
    cosmetic: {
      id: data.id,
      name: data.name,
      description: data.description,
      category: data.category,
      assetPath: data.asset_path,
      previewPath: data.preview_path,
      priceCoins: Number(data.price_coins),
      rarity: data.rarity,
      metadata: data.metadata ?? {},
      limited: data.is_limited,
    },
  }, { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const { user, isAdmin } = await getActor();
  if (!user) return fail("Debes iniciar sesión.", 401);
  if (!isAdmin) return fail("Solo el administrador puede retirar placas.", 403);

  const raw = await readBodyWithinLimit(request, 1024);
  if (raw === null) return fail("La solicitud no es válida.", 400);
  let payload: { id?: unknown };
  try { payload = JSON.parse(raw) as { id?: unknown }; }
  catch { return fail("El formato de la solicitud no es válido.", 400); }

  const id = payload.id;
  if (typeof id !== "string" || !NAMEPLATE_ID.test(id)) return fail("La placa solicitada no es válida.", 400);

  // Tables intentionally revoke direct writes even from service_role.
  // Use the narrowly scoped SECURITY DEFINER RPC; it preserves the cosmetic
  // row for purchase-ledger foreign keys while clearing active use and media.
  const { data: removalResult, error: removalError } = await supabaseAdmin
    .rpc("admin_remove_community_nameplate", { p_cosmetic_id: id, p_actor_user_id: user.id });
  if (removalError) {
    discardCommunityBackendDiagnostic("[Community nameplates] Admin removal RPC failed.", { code: removalError.code });
    return fail("No se pudo eliminar la animación de la colección.", 503);
  }

  const result = removalResult && typeof removalResult === "object"
    ? removalResult as Record<string, unknown>
    : {};
  if (result.removed !== true) {
    return NextResponse.json({ success: true, removed: false }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  }

  const storagePath = typeof result.storagePath === "string" && SAFE_FILE_PATH.test(result.storagePath)
    ? result.storagePath
    : null;

  if (storagePath) {
    const { error: storageError } = await supabaseAdmin.storage.from(BUCKET).remove([storagePath]);
    if (storageError) discardCommunityBackendDiagnostic("[Community nameplates] Storage cleanup pending.", { code: storageError.name });
  }

  return NextResponse.json({ success: true, removed: true }, {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend diagnostics are intentionally not written to terminal output.
  void _details;
}
