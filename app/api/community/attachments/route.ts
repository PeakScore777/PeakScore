import { after, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeRasterImage } from "@/lib/security/sanitize-raster-image";
import { moderateKeruvMessageWithGemini } from "@/lib/community/keruv-gemini";
import { registerRafaelGeminiSignal } from "@/lib/community/rafael-gemini";
import {
  getContentLengthError,
  isSameOriginMutation,
  readFormDataWithinLimit,
} from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 128 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

async function publishKeruvNotice(channelId: string, commandKey: string, body: string) {
  const since = new Date(Date.now() - 15_000).toISOString();
  const { data: recent } = await supabaseAdmin.from("community_bot_messages")
    .select("id").eq("channel_id", channelId).eq("bot_key", "keruv")
    .eq("command_key", commandKey).gt("created_at", since).limit(1).maybeSingle();
  if (recent) return;
  const { error } = await supabaseAdmin.from("community_bot_messages").insert({
    channel_id: channelId, bot_key: "keruv", command_key: commandKey, body,
  });
  if (error) console.error("[KÉRUV] Could not publish attachment protection notice.", { code: error.code ?? null });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const sizeError = getContentLengthError(request, MAX_REQUEST_BYTES);
  if (sizeError) {
    return fail(
      sizeError.status === 413
        ? "Esta imagen pesa demasiado para el chat. Prueba con una versión más ligera."
        : "La solicitud no es válida.",
      sizeError.status,
    );
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) {
    return fail(
      parsed.reason === "too_large"
        ? "Esta imagen pesa demasiado para el chat. Prueba con una versión más ligera."
        : "El formulario de mensaje no es válido.",
      parsed.reason === "too_large" ? 413 : 400,
    );
  }

  const form = parsed.formData;
  const channelId = String(form.get("channel_id") ?? "");
  const body = String(form.get("body") ?? "").trim();
  const replyTo = String(form.get("reply_to_message_id") ?? "").trim() || null;
  const altText = String(form.get("attachment_alt") ?? "").trim() || null;
  const file = form.get("file");

  if (!UUID_PATTERN.test(channelId)) return fail("El canal no es válido.", 400);
  if (replyTo && !UUID_PATTERN.test(replyTo)) return fail("El mensaje citado no es válido.", 400);
  if (body.length > 2000) return fail("El mensaje supera los 2.000 caracteres.", 400);
  if (altText && altText.length > 240) return fail("La descripción de imagen supera los 240 caracteres.", 400);
  if (!(file instanceof File)) return fail("Selecciona una imagen.", 400);
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return fail("Ese formato no se puede adjuntar. Elige una imagen PNG, JPG o WebP.", 415);
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return fail("Esta imagen pesa demasiado para el chat. Prueba con una versión más ligera.", 413);
  }
  if (!body && !file) return fail("Escribe un mensaje o adjunta una imagen.", 400);

  const { data: mayAttach, error: permissionError } = await supabase.rpc("can_attach_community_files", {
    p_channel_id: channelId,
  });
  if (permissionError) {
    console.error("[community-attachment] Attachment permission check unavailable.", { code: permissionError.code });
    return fail("No se pudo verificar el permiso para adjuntar archivos.", 503);
  }
  if (mayAttach !== true) {
    return fail("Tu rol no permite adjuntar archivos en la comunidad.", 403);
  }

  const keruvReview = await moderateKeruvMessageWithGemini({
    userId: user.id,
    channelId,
    body: [body, altText ?? ""].filter(Boolean).join("\\n"),
  });
  if (keruvReview.status === "blocked") {
    const noticeKey = keruvReview.category === "adult_content"
      ? "protection_adult_content"
      : "protection_ai_content";
    await publishKeruvNotice(
      channelId,
      noticeKey,
      keruvReview.category === "adult_content"
        ? "KÉRUV bloqueó un enlace de contenido pornográfico o para adultos."
        : "KÉRUV revisó la publicación con imagen antes de guardarla y bloqueó contenido que incumple las normas de seguridad.",
    );
    return fail(
      keruvReview.category === "adult_content"
        ? "KÉRUV bloqueó esta publicación porque incluye un enlace a contenido pornográfico o para adultos."
        : "KÉRUV bloqueó esta publicación antes de guardar la imagen por motivos de seguridad.",
      422,
    );
  }

  // Rate limits are enforced in PostgreSQL and cannot be bypassed by the browser.
  const { data: withinLimit, error: limitError } = await supabase.rpc(
    "consume_community_attachment_rate_limit",
  );
  if (limitError) {
    console.error("[community-attachment] Rate limit unavailable.", { code: limitError.code });
    return fail("La protección de carga no está disponible. Inténtalo de nuevo.", 503);
  }
  if (withinLimit !== true) {
    return NextResponse.json(
      { error: "Has subido demasiadas imágenes. Inténtalo más tarde." },
      { status: 429, headers: { "Retry-After": "3600", "Cache-Control": "no-store" } },
    );
  }

  let sanitized: Awaited<ReturnType<typeof sanitizeRasterImage>>;
  try {
    sanitized = await sanitizeRasterImage(
      new Uint8Array(await file.arrayBuffer()),
      file.type,
      MAX_IMAGE_BYTES,
    );
  } catch {
    return fail("No se pudo procesar esta imagen. Prueba con una versión PNG, JPG o WebP más ligera.", 415);
  }

  const extension = sanitized.extension;
  const storagePath = user.id + "/" + crypto.randomUUID() + "." + extension;
  const { error: uploadError } = await supabaseAdmin.storage
    .from("community-attachments")
    .upload(storagePath, sanitized.buffer, {
      contentType: sanitized.contentType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    console.error("[community-attachment] Storage upload failed.", { code: uploadError.name });
    return fail("No se pudo guardar la imagen. Inténtalo de nuevo.", 503);
  }

  const { data: message, error: insertError } = await supabase
    .from("community_messages")
    .insert({
      channel_id: channelId,
      author_id: user.id,
      body,
      reply_to_message_id: replyTo,
      attachment_path: storagePath,
      attachment_alt: altText,
      attachment_mime_type: sanitized.contentType,
    })
    .select("id,channel_id,author_id,body,created_at,edited_at,reply_to_message_id,attachment_path,attachment_alt,attachment_mime_type")
    .single();

  if (insertError || !message) {
    // Avoid orphaned private objects if the message insert fails RLS or validation.
    const { error: cleanupError } = await supabaseAdmin.storage
      .from("community-attachments")
      .remove([storagePath]);
    if (cleanupError) {
      console.error("[community-attachment] Failed to clean orphaned object.", { code: cleanupError.name });
    }
    const databaseMessage = insertError?.message ?? "";
    const denied = insertError?.code === "42501";
    // The KÉRUV trigger has already created the public notice when it suppresses a row.
    const suppressedByKeruvVulgarity = !message && insertError?.code === "PGRST116";
    const adultContent = databaseMessage.includes("KERUV_ADULT_CONTENT");
    const suspiciousLink = databaseMessage.includes("KERUV_SUSPICIOUS_LINK");
    const massMention = databaseMessage.includes("KERUV_MASS_MENTION");
    const blockedLink = databaseMessage.includes("KERUV_EXTERNAL_LINK");
    const duplicate = databaseMessage.includes("KERUV_DUPLICATE_MESSAGE");
    const repeatedContent = databaseMessage.includes("KERUV_REPEATED_CONTENT");
    const phoneNumber = databaseMessage.includes("KERUV_PHONE_NUMBER");
    const rateLimited = databaseMessage.includes("Community rate limit reached.");
    const keruvKey = suppressedByKeruvVulgarity ? "protection_vulgarity"
      : adultContent ? "protection_adult_content"
      : suspiciousLink ? "protection_suspicious_link"
      : massMention ? "protection_mass_mention"
      : blockedLink ? "protection_external_link"
      : duplicate ? "protection_duplicate"
      : repeatedContent ? "protection_repeated_content"
      : phoneNumber ? "protection_phone_number"
      : rateLimited ? "protection_rate_limit" : null;
    if (keruvKey) {
      const notice = suppressedByKeruvVulgarity
        ? "KÉRUV bloqueó una grosería o juego de palabras ofensivo antes de publicar la imagen."
        : adultContent
        ? "KÉRUV bloqueó un enlace de contenido pornográfico o para adultos para proteger a la comunidad."
        : suspiciousLink
          ? "KÉRUV detectó un enlace sospechoso y evitó que se publicara."
          : massMention
            ? "KÉRUV bloqueó una mención masiva no autorizada."
            : blockedLink
              ? "KÉRUV bloqueó un enlace externo: no se permite compartir enlaces en los canales de la comunidad."
              : duplicate
                ? "KÉRUV detectó un mensaje duplicado y protegió el canal."
                : repeatedContent
                  ? "KÉRUV detectó contenido repetido dentro de un mismo mensaje y protegió el canal."
                  : phoneNumber
                    ? "KÉRUV bloqueó la publicación de un número de teléfono para proteger la privacidad de los miembros."
                    : "KÉRUV detectó demasiados envíos en poco tiempo y protegió el canal.";
      if (!suppressedByKeruvVulgarity) await publishKeruvNotice(channelId, keruvKey, notice);
    }
    return fail(
      suppressedByKeruvVulgarity
        ? "KÉRUV bloqueó esta publicación porque contiene una grosería o un juego de palabras ofensivo."
        : adultContent
          ? "KÉRUV bloqueó el enlace porque dirige a contenido pornográfico o para adultos."
        : suspiciousLink
          ? "KÉRUV bloqueó el enlace porque parece sospechoso o intenta ocultar su destino."
          : massMention
            ? "KÉRUV bloqueó una mención masiva no autorizada."
            : blockedLink
              ? "KÉRUV bloqueó el mensaje: no se permite compartir enlaces externos en los canales de la comunidad."
              : duplicate
                ? "KÉRUV detectó un mensaje repetido. Espera unos segundos."
                : repeatedContent
                  ? "KÉRUV detectó que repetiste demasiado el mismo contenido dentro de un mensaje."
                  : phoneNumber
                    ? "KÉRUV bloqueó el mensaje porque contiene un número de teléfono. No compartas datos de contacto personales en la comunidad."
                    : rateLimited
                      ? "KÉRUV está protegiendo el chat de los envíos acelerados. Espera un minuto."
                      : denied
                        ? "No tienes permiso para publicar en este canal o responder a ese mensaje."
                        : "No se pudo publicar el mensaje con la imagen.",
      rateLimited ? 429 : adultContent || suspiciousLink || blockedLink || phoneNumber ? 422 : duplicate || repeatedContent ? 409 : denied ? 403 : 400,
    );
  }

  // Do not make an image send wait for contextual model classification.
  after(() => registerRafaelGeminiSignal({
    messageId: message.id,
    userId: user.id,
    channelId: message.channel_id,
    body: message.body,
  }));

  return NextResponse.json(
    {
      message,
      image: {
        width: sanitized.width,
        height: sanitized.height,
        contentType: sanitized.contentType,
        size: sanitized.buffer.length,
      },
    },
    {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
