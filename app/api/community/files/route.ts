import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readFormDataWithinLimit, getContentLengthError } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 128 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_FILES: Record<string, { extension: string; contentType: string }> = {
  "application/pdf": { extension: "pdf", contentType: "application/pdf" },
  "text/plain": { extension: "txt", contentType: "text/plain" },
  "text/csv": { extension: "csv", contentType: "text/csv" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    extension: "docx",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    extension: "xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    extension: "pptx",
    contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
};

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

async function isConfiguredFounder(userId: string): Promise<boolean> {
  const { data: admins, error } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .limit(2);
  if (error || admins?.length !== 1 || admins[0]?.id !== userId) return false;

  const { data, error: bootstrapError } = await supabaseAdmin.rpc("bootstrap_community_founder", {
    p_founder_user_id: userId,
  });
  return !bootstrapError && data === true;
}

function hasExpectedFileSignature(bytes: Uint8Array, mime: string): boolean {
  if (mime === "application/pdf") {
    return bytes.length >= 5
      && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  }
  if (mime === "text/plain" || mime === "text/csv") {
    if (bytes.some((byte) => byte === 0)) return false;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return true;
    } catch {
      return false;
    }
  }
  // Office Open XML documents are ZIP containers. Require the matching internal
  // document directory before accepting the file as DOCX/XLSX/PPTX.
  if (bytes.length < 32 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false;
  const sample = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 512 * 1024)));
  if (!sample.includes("[Content_Types].xml")) return false;
  if (mime.endsWith("wordprocessingml.document")) return sample.includes("word/");
  if (mime.endsWith("spreadsheetml.sheet")) return sample.includes("xl/");
  if (mime.endsWith("presentationml.presentation")) return sample.includes("ppt/");
  return false;
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);
  const sizeError = getContentLengthError(request, MAX_REQUEST_BYTES);
  if (sizeError) return fail(sizeError.message, sizeError.status);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);
  if (!(await isConfiguredFounder(user.id))) {
    return fail("Solo Founder puede subir documentos a la comunidad.", 403);
  }

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) {
    return fail(
      parsed.reason === "too_large" ? "El archivo supera el límite de 10 MB." : "El formulario no es válido.",
      parsed.reason === "too_large" ? 413 : 400,
    );
  }

  const form = parsed.formData;
  const channelId = String(form.get("channel_id") ?? "");
  const body = String(form.get("body") ?? "").trim();
  const replyTo = String(form.get("reply_to_message_id") ?? "").trim() || null;
  const file = form.get("file");
  if (!UUID_PATTERN.test(channelId)) return fail("El canal no es válido.", 400);
  if (replyTo && !UUID_PATTERN.test(replyTo)) return fail("El mensaje citado no es válido.", 400);
  if (body.length > 2000) return fail("El mensaje supera los 2.000 caracteres.", 400);
  if (!(file instanceof File) || file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return fail("Selecciona un archivo de máximo 10 MB.", 413);
  }

  const allowed = ALLOWED_FILES[file.type];
  if (!allowed) {
    return fail("Founder puede subir PDF, TXT, CSV, DOCX, XLSX o PPTX. Las imágenes se envían como adjuntos normales.", 415);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasExpectedFileSignature(bytes, file.type)) {
    return fail("El contenido del archivo no coincide con su formato.", 415);
  }

  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_community_attachment_rate_limit");
  if (limitError) {
    console.error("[community-file] Rate limit check unavailable.", { code: limitError.code });
    return fail("La protección de cargas no está disponible. Inténtalo de nuevo.", 503);
  }
  if (withinLimit !== true) {
    return NextResponse.json({ error: "Has subido demasiados archivos. Inténtalo más tarde." }, {
      status: 429,
      headers: { "Retry-After": "3600", "Cache-Control": "no-store" },
    });
  }

  const rawName = file.name.split(/[\\/]/).pop() ?? "archivo";
  const baseName = rawName
    .replace(/\.[^.]*$/, "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"/\\|?*]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160) || "archivo";
  const storedName = baseName + "." + allowed.extension;
  const storagePath = user.id + "/" + crypto.randomUUID() + "." + allowed.extension;

  const { error: uploadError } = await supabaseAdmin.storage
    .from("community-attachments")
    .upload(storagePath, bytes, {
      contentType: allowed.contentType,
      cacheControl: "3600",
      upsert: false,
    });
  if (uploadError) {
    console.error("[community-file] Storage upload failed.", { code: uploadError.name });
    return fail("No se pudo guardar el archivo.", 503);
  }

  const { data: message, error: insertError } = await supabase
    .from("community_messages")
    .insert({
      channel_id: channelId,
      author_id: user.id,
      body,
      reply_to_message_id: replyTo,
      attachment_path: storagePath,
      attachment_alt: storedName,
      attachment_mime_type: allowed.contentType,
    })
    .select("id,channel_id,author_id,body,created_at,edited_at,reply_to_message_id,attachment_path,attachment_alt,attachment_mime_type")
    .single();

  if (insertError || !message) {
    const { error: cleanupError } = await supabaseAdmin.storage
      .from("community-attachments")
      .remove([storagePath]);
    if (cleanupError) {
      console.error("[community-file] Orphan cleanup failed.", { code: cleanupError.name });
    }
    const denied = insertError?.code === "42501";
    return fail(
      denied ? "No tienes permiso para publicar en este canal." : "No se pudo publicar el archivo.",
      denied ? 403 : 400,
    );
  }

  const { data: signedFile } = await supabase.storage
    .from("community-attachments")
    .createSignedUrl(storagePath, 3600);

  return NextResponse.json({
    message,
    attachment: { name: storedName, contentType: allowed.contentType, size: bytes.length },
    attachment_url: signedFile?.signedUrl ?? null,
  }, {
    status: 201,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
