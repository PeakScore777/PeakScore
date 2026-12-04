import { randomUUID } from "node:crypto";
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

function fail(message: string, status: number, code?: string, details?: Record<string, unknown>) {
  return NextResponse.json(
    { error: message, ...(code ? { code } : {}), ...(details ?? {}) },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

async function recordKeruvBlockedAttempt(
  userId: string,
  channelId: string,
  messageId: string,
  category: string,
  label: string,
) {
  const { error } = await supabaseAdmin.rpc("register_keruv_blocked_attempt", {
    p_user_id: userId,
    p_channel_id: channelId,
    p_message_id: messageId,
    p_category: category,
    p_label: label,
  });
  if (error) console.warn("[KÉRUV] Could not register shared Rafael warning.", { code: error.code ?? "unknown" });
}

function mapKeruvWarningCategory(category: string) {
  if (category === "adult_content" || category === "sexual_harassment") return "sexual_harassment";
  if (category === "vulgarity") return "vulgarity";
  if (category === "harassment") return "harassment";
  if (category === "hate_speech") return "hate_speech";
  if (category === "threat") return "threat";
  if (category === "dangerous_link") return "link_sharing";
  if (category === "private_information" || category === "doxxing") return "private_information";
  if (category === "illegal_activity" || category === "scam") return "illegal_activity";
  return "personal_attack";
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

  const { data: targetChannel, error: targetChannelError } = await supabase
    .from("community_channels").select("space_id").eq("id", channelId).maybeSingle();
  if (targetChannelError || !targetChannel) {
    return fail("No se pudo verificar el canal de destino.", targetChannelError ? 503 : 403);
  }

  const scopedSpaceId = targetChannel.space_id
    && targetChannel.space_id !== "00000000-0000-4000-8000-000000000001"
    ? targetChannel.space_id
    : null;
  if (scopedSpaceId) {
    const { data: scopedStatus, error: scopedStatusError } = await supabase.rpc(
      "get_my_community_space_access_status",
      { p_space_id: scopedSpaceId },
    );
    if (scopedStatusError || !scopedStatus || typeof scopedStatus !== "object") {
      return fail("No se pudo verificar tu acceso a este espacio. Inténtalo de nuevo.", 503);
    }
    const status = scopedStatus as {
      accessible?: unknown;
      blocked?: unknown;
      timed_out?: unknown;
      reason?: unknown;
      expires_at?: unknown;
    };
    if (status.accessible === false || status.blocked === true) {
      return fail("Tu acceso a este espacio está restringido.", 403, "COMMUNITY_SPACE_ACCESS_REVOKED");
    }
    if (status.timed_out === true && typeof status.expires_at === "string" && Date.parse(status.expires_at) > Date.now()) {
      return fail(
        "RAFAEL te silenció temporalmente en este espacio. No puedes adjuntar ni publicar hasta que termine el temporizador.",
        423,
        "COMMUNITY_TIMEOUT_ACTIVE",
        {
          timeout: {
            space_id: scopedSpaceId,
            expires_at: status.expires_at,
            reason: typeof status.reason === "string" ? status.reason : "Silencio temporal aplicado en este espacio.",
          },
        },
      );
    }
  } else {
    const { data: accessStatus, error: accessStatusError } = await supabase.rpc("get_my_community_access_status");
    if (accessStatusError || !accessStatus || typeof accessStatus !== "object") {
      return fail("No se pudo verificar tu acceso a PeakScore Community. Inténtalo de nuevo.", 503);
    }
    const status = accessStatus as { blocked?: unknown; restriction_type?: unknown; expires_at?: unknown; reason?: unknown };
    if (status.blocked === true) return fail("Tu acceso a PeakScore Community está restringido.", 403, "COMMUNITY_ACCESS_REVOKED");
    if (status.restriction_type === "timeout" && typeof status.expires_at === "string" && Date.parse(status.expires_at) > Date.now()) {
      return fail(
        "RAFAEL te silenció temporalmente. No puedes adjuntar ni publicar hasta que termine el temporizador.",
        423,
        "COMMUNITY_TIMEOUT_ACTIVE",
        {
          timeout: {
            expires_at: status.expires_at,
            reason: typeof status.reason === "string" ? status.reason : "Silencio temporal aplicado por RAFAEL.",
          },
        },
      );
    }
  }
  if (
    targetChannel.space_id === null
    || targetChannel.space_id === "00000000-0000-4000-8000-000000000001"
  ) {
    const { data: urgentHold, error: urgentHoldError } = await supabase.rpc("get_my_miguel_global_hold");
    const urgentRpcNotDeployed = Boolean(urgentHoldError
      && ["42883", "PGRST202", "PGRST203"].includes(urgentHoldError.code ?? ""));
    if (urgentHoldError && !urgentRpcNotDeployed) {
      console.error("[community-attachment] Miguel urgent hold status unavailable.", { code: urgentHoldError.code });
      return fail("No se pudo verificar la protección urgente de seguridad. Inténtalo de nuevo.", 503);
    }
    // During a rolling deploy, the legacy moderation path remains available
    // until the Miguel migration exposes this RPC. Real permission/network
    // errors still fail closed above.
    if (!urgentRpcNotDeployed && urgentHold && typeof urgentHold === "object"
      && (urgentHold as { active?: unknown }).active === true) {
      const hold = urgentHold as { expires_at?: unknown; reason?: unknown };
      return fail(
        "MIGUEL aplicó una contención urgente por una señal grave de seguridad. Tu participación en PeakScore Community volverá a habilitarse al terminar el temporizador.",
        423,
        "MIGUEL_URGENT_GLOBAL_HOLD",
        {
          urgent_hold: {
            expires_at: typeof hold.expires_at === "string" ? hold.expires_at : null,
            reason: typeof hold.reason === "string" ? hold.reason : null,
          },
        },
      );
    }

    const { data: raidHold, error: raidHoldError } = await supabase.rpc("get_my_miguel_raid_hold");
    if (raidHoldError) {
      console.error("[community-attachment] Miguel raid status unavailable.", { code: raidHoldError.code });
      return fail("No se pudo verificar la protección de seguridad. Inténtalo de nuevo.", 503);
    }
    if (raidHold && typeof raidHold === "object"
      && (raidHold as { active?: unknown }).active === true) {
      const expiresAt = (raidHold as { expires_at?: unknown }).expires_at;
      return fail(
        "MIGUEL activó una protección temporal para cuentas recién creadas. Podrás adjuntar imágenes cuando termine la contención.",
        423,
        "COMMUNITY_RAID_NEW_MEMBER_HOLD",
        { raid_hold: { expires_at: typeof expiresAt === "string" ? expiresAt : null } },
      );
    }
  }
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

  const attemptId = randomUUID();
  const keruvReview = await moderateKeruvMessageWithGemini({
    userId: user.id,
    channelId,
    body: [body, altText ?? ""].filter(Boolean).join("\\n"),
  });
  if (keruvReview.status === "blocked") {
    const noticeKey = keruvReview.category === "adult_content"
      ? "protection_adult_content"
      : "protection_ai_content";
    await recordKeruvBlockedAttempt(
      user.id,
      channelId,
      attemptId,
      mapKeruvWarningCategory(keruvReview.category),
      keruvReview.reason ?? "Incumplimiento contextual detectado por KÉRUV",
    );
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
      id: attemptId,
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
    const { error: cleanupError } = await supabaseAdmin.storage
      .from("community-attachments")
      .remove([storagePath]);
    if (cleanupError) {
      console.error("[community-attachment] Failed to clean orphaned object.", { code: cleanupError.name });
    }

    const { data: urgentHoldAfterModeration } = await supabase.rpc("get_my_miguel_global_hold");
    const urgentStatus = urgentHoldAfterModeration && typeof urgentHoldAfterModeration === "object"
      ? urgentHoldAfterModeration as { active?: unknown; expires_at?: unknown; reason?: unknown }
      : null;
    if (urgentStatus?.active === true && typeof urgentStatus.expires_at === "string") {
      return fail(
        "MIGUEL aplicó una contención urgente tras la revisión de seguridad de RAFAEL. Tu participación en PeakScore Community volverá a habilitarse al terminar el temporizador.",
        423,
        "MIGUEL_URGENT_GLOBAL_HOLD",
        { urgent_hold: { expires_at: urgentStatus.expires_at, reason: typeof urgentStatus.reason === "string" ? urgentStatus.reason : null } },
      );
    }

    const databaseMessage = insertError?.message ?? "";
    if (databaseMessage.includes("MIGUEL_URGENT_GLOBAL_HOLD")) {
      const { data: urgentHold } = await supabase.rpc("get_my_miguel_global_hold");
      const hold = urgentHold && typeof urgentHold === "object"
        ? urgentHold as { expires_at?: unknown; reason?: unknown }
        : null;
      return fail(
        "MIGUEL aplicó una contención urgente por una señal grave de seguridad. Tu participación en PeakScore Community volverá a habilitarse al terminar el temporizador.",
        423,
        "MIGUEL_URGENT_GLOBAL_HOLD",
        {
          urgent_hold: {
            expires_at: typeof hold?.expires_at === "string" ? hold.expires_at : null,
            reason: typeof hold?.reason === "string" ? hold.reason : null,
          },
        },
      );
    }
    const slowmodeMatch = databaseMessage.match(/COMMUNITY_CHANNEL_SLOWMODE:(\d{1,5})/);
    if (slowmodeMatch) {
      const retryAfterSeconds = Math.max(1, Math.min(21600, Number(slowmodeMatch[1]) || 1));
      return fail(
        "Este canal tiene modo lento. Podrás publicar otra imagen en " + retryAfterSeconds + " segundos.",
        429,
        "COMMUNITY_CHANNEL_SLOWMODE",
        { retry_after_seconds: retryAfterSeconds },
      );
    }
    if (databaseMessage.includes("MIGUEL_RAID_NEW_MEMBER_HOLD")) {
      const { data: raidHold } = await supabase.rpc("get_my_miguel_raid_hold");
      const hold = raidHold && typeof raidHold === "object"
        ? raidHold as { expires_at?: unknown }
        : null;
      return fail(
        "MIGUEL activó una protección temporal para cuentas recién creadas. Podrás adjuntar imágenes cuando termine la contención.",
        423,
        "COMMUNITY_RAID_NEW_MEMBER_HOLD",
        { raid_hold: { expires_at: typeof hold?.expires_at === "string" ? hold.expires_at : null } },
      );
    }
    if (databaseMessage.includes("COMMUNITY_TIMEOUT_ACTIVE")) {
      const { data: currentAccess } = await supabase.rpc("get_my_community_access_status");
      const timeout = currentAccess && typeof currentAccess === "object"
        ? currentAccess as { expires_at?: unknown; reason?: unknown }
        : null;
      return fail(
        "RAFAEL mantiene activo tu silencio temporal. No puedes publicar ni adjuntar hasta que termine el temporizador.",
        423,
        "COMMUNITY_TIMEOUT_ACTIVE",
        {
          timeout: {
            expires_at: typeof timeout?.expires_at === "string" ? timeout.expires_at : null,
            reason: typeof timeout?.reason === "string" ? timeout.reason : "Silencio temporal aplicado por RAFAEL.",
          },
        },
      );
    }
    const denied = insertError?.code === "42501";
    const suppressedByKeruv = !message && insertError?.code === "PGRST116";
    let triggerNoticeKey: string | null = null;
    if (suppressedByKeruv) {
      const { data: triggerNotice } = await supabaseAdmin.from("community_bot_messages")
        .select("command_key")
        .eq("channel_id", channelId)
        .eq("bot_key", "keruv")
        .contains("metadata", { source_message_id: attemptId })
        .limit(1)
        .maybeSingle();
      triggerNoticeKey = typeof triggerNotice?.command_key === "string" ? triggerNotice.command_key : null;
    }

    const adultContent = databaseMessage.includes("KERUV_ADULT_CONTENT");
    const suspiciousLink = databaseMessage.includes("KERUV_SUSPICIOUS_LINK");
    const massMention = databaseMessage.includes("KERUV_MASS_MENTION");
    const blockedLink = databaseMessage.includes("KERUV_EXTERNAL_LINK");
    const duplicate = databaseMessage.includes("KERUV_DUPLICATE_MESSAGE");
    const repeatedContent = databaseMessage.includes("KERUV_REPEATED_CONTENT");
    const phoneNumber = databaseMessage.includes("KERUV_PHONE_NUMBER");
    const rateLimited = databaseMessage.includes("Community rate limit reached.");
    const keruvKey = triggerNoticeKey
      ?? (suppressedByKeruv ? "protection_ai_content"
      : adultContent ? "protection_adult_content"
      : suspiciousLink ? "protection_suspicious_link"
      : massMention ? "protection_mass_mention"
      : blockedLink ? "protection_external_link"
      : duplicate ? "protection_duplicate"
      : repeatedContent ? "protection_repeated_content"
      : phoneNumber ? "protection_phone_number"
      : rateLimited ? "protection_rate_limit" : null);

    if (keruvKey) {
      if (!suppressedByKeruv) {
        const warningCategory = keruvKey === "protection_adult_content" ? "sexual_harassment"
          : keruvKey === "protection_vulgarity" ? "vulgarity"
          : keruvKey === "protection_phone_number" ? "private_information"
          : keruvKey === "protection_external_link" || keruvKey === "protection_suspicious_link" ? "link_sharing"
          : "personal_attack";
        await recordKeruvBlockedAttempt(user.id, channelId, attemptId, warningCategory, keruvKey);
        await publishKeruvNotice(
          channelId,
          keruvKey,
          keruvKey === "protection_phone_number"
            ? "KÉRUV bloqueó un número telefónico o dato de contacto privado."
            : keruvKey === "protection_external_link"
              ? "KÉRUV bloqueó el enlace: no se permiten enlaces externos."
              : keruvKey === "protection_suspicious_link"
                ? "KÉRUV bloqueó un enlace sospechoso."
                : "KÉRUV bloqueó esta publicación por motivos de convivencia y seguridad.",
        );
      }
      return fail(
        keruvKey === "protection_vulgarity" ? "KÉRUV bloqueó esta publicación por groserías o doble sentido ofensivo."
          : keruvKey === "protection_ai_content" ? "KÉRUV bloqueó esta publicación antes de guardarla tras revisar su contenido."
          : keruvKey === "protection_adult_content" ? "KÉRUV bloqueó un enlace o contenido pornográfico."
          : keruvKey === "protection_suspicious_link" || keruvKey === "protection_external_link" ? "KÉRUV bloqueó el enlace: no se permiten enlaces externos."
          : keruvKey === "protection_phone_number" ? "KÉRUV bloqueó un número o dato de contacto privado."
          : keruvKey === "protection_mass_mention" ? "KÉRUV bloqueó una mención masiva no autorizada."
          : keruvKey === "protection_duplicate" ? "KÉRUV detectó un mensaje duplicado. Espera unos segundos."
          : keruvKey === "protection_repeated_content" ? "KÉRUV detectó contenido repetido."
          : "KÉRUV está protegiendo el canal de envíos acelerados.",
        rateLimited ? 429 : ["protection_adult_content","protection_suspicious_link","protection_external_link","protection_phone_number","protection_vulgarity","protection_ai_content"].includes(keruvKey) ? 422 : duplicate || repeatedContent ? 409 : denied ? 403 : 400,
      );
    }
    return fail(
      denied
        ? "No tienes permiso para publicar en este canal o responder a ese mensaje."
        : "No se pudo publicar el mensaje con la imagen.",
      denied ? 403 : 400,
    );
  }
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
