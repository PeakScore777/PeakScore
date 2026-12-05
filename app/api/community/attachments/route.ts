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

type RafaelBlockedAttemptResult = {
  warning_count?: number;
  timeout_applied?: boolean;
  duration_minutes?: number | null;
  expires_at?: string | null;
};

type AttachmentModerationFeedback = {
  bot_key: "rafael" | "miguel" | "keruv";
  command_key: string;
  body: string;
  metadata: {
    tone: "warning" | "security";
    title: string;
    description: string;
    fields: Array<{ label: string; value: string }>;
    footer: string;
  };
  warning_count: number | null;
  warning_limit: 3;
  timeout_applied: boolean;
  duration_minutes: number | null;
  expires_at: string | null;
};

function buildMiguelAttachmentHoldFeedback(
  kind: "urgent" | "new-member",
  expiresAt: string | null,
  reason?: string | null,
): AttachmentModerationFeedback {
  const urgent = kind === "urgent";
  const safeReason = (reason?.trim() || (
    urgent ? "señal grave de seguridad detectada durante la revisión" : "protección preventiva de cuentas recién creadas"
  )).slice(0, 180);
  const title = urgent ? "Contención urgente de MIGUEL" : "Protección temporal de MIGUEL";
  const body = urgent
    ? "MIGUEL activó una contención urgente por " + safeReason
      + (expiresAt ? ". La participación se reactivará al terminar el temporizador." : ".")
    : "MIGUEL activó una protección temporal para cuentas recién creadas por " + safeReason
      + (expiresAt ? ". Podrás participar cuando termine la contención." : ".");
  return {
    bot_key: "miguel",
    command_key: urgent ? "urgent_global_hold" : "new_member_hold",
    body,
    metadata: {
      tone: urgent ? "security" : "warning",
      title,
      description: urgent
        ? "La participación está pausada mientras se revisa una señal grave de seguridad."
        : "La cuenta está en una pausa preventiva. Podrás volver a participar al finalizar el temporizador.",
      fields: [
        { label: "Motivo", value: safeReason },
        ...(expiresAt ? [{ label: "Vence", value: expiresAt }] : []),
      ],
      footer: urgent ? "MIGUEL · Contención de seguridad" : "MIGUEL · Protección de incorporación",
    },
    warning_count: null,
    warning_limit: 3,
    timeout_applied: false,
    duration_minutes: null,
    expires_at: expiresAt,
  };
}

function buildKeruvAttachmentBlockingNotice(reason: string): AttachmentModerationFeedback {
  const safeReason = reason.trim().slice(0, 180) || "la imagen no cumple las normas de la comunidad";
  const body = "KÉRUV no publicó tu imagen. Motivo: " + safeReason + ". El adjunto no fue enviado.";
  return {
    bot_key: "keruv",
    command_key: "private_attachment_block",
    body,
    metadata: {
      tone: "warning",
      title: "Imagen detenida por KÉRUV",
      description: "La imagen se bloqueó antes de aparecer en el canal. Si repites la conducta, RAFAEL registrará las advertencias y aplicará las medidas progresivas de convivencia.",
      fields: [
        { label: "Motivo", value: safeReason },
        { label: "Estado", value: "La imagen no se publicó" },
      ],
      footer: "KÉRUV · Protección de la comunidad",
    },
    warning_count: null,
    warning_limit: 3,
    timeout_applied: false,
    duration_minutes: null,
    expires_at: null,
  };
}

async function recordKeruvBlockedAttempt(
  userId: string,
  channelId: string,
  messageId: string,
  category: string,
  label: string,
): Promise<RafaelBlockedAttemptResult | null> {
  const { data, error } = await supabaseAdmin.rpc("register_keruv_blocked_attempt", {
    p_user_id: userId,
    p_channel_id: channelId,
    p_message_id: messageId,
    p_category: category,
    p_label: label,
  });
  if (error) {
    discardCommunityBackendDiagnostic("[KÉRUV] Could not register shared Rafael warning.", { code: error.code ?? "unknown" });
    return null;
  }
  return data && typeof data === "object" ? data as RafaelBlockedAttemptResult : null;
}

async function buildAttachmentModerationFeedback(
  userId: string,
  channelId: string,
  messageId: string,
  reason: string,
  moderationResult: RafaelBlockedAttemptResult | null,
): Promise<AttachmentModerationFeedback> {
  const [warningLookup, timeoutLookup] = await Promise.all([
    supabaseAdmin.from("community_bot_messages")
      .select("command_key,body,metadata")
      .eq("channel_id", channelId)
      .eq("bot_key", "rafael")
      .contains("metadata", { source_message_id: messageId, target_user_id: userId })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin.from("community_bot_messages")
      .select("body,metadata")
      .eq("channel_id", channelId)
      .eq("bot_key", "rafael")
      .eq("command_key", "automatic_timeout")
      .contains("metadata", { target_user_id: userId })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const warningRow = warningLookup.error ? null : warningLookup.data as {
    command_key?: string | null; body?: string | null; metadata?: unknown;
  } | null;
  const timeoutRow = timeoutLookup.error ? null : timeoutLookup.data as {
    body?: string | null; metadata?: unknown;
  } | null;
  const warningMetadata = warningRow?.metadata && typeof warningRow.metadata === "object"
    ? warningRow.metadata as Record<string, unknown>
    : {};
  const timeoutMetadata = timeoutRow?.metadata && typeof timeoutRow.metadata === "object"
    ? timeoutRow.metadata as Record<string, unknown>
    : {};
  const timeoutExpiry = typeof timeoutMetadata.expires_at === "string" ? timeoutMetadata.expires_at : null;
  const timeoutActive = Boolean(timeoutExpiry && Date.parse(timeoutExpiry) > Date.now());
  const timeoutApplied = timeoutActive || moderationResult?.timeout_applied === true;
  const countValue = typeof warningMetadata.warning_count === "number"
    ? warningMetadata.warning_count
    : moderationResult?.warning_count;
  const warningCount = typeof countValue === "number" && Number.isFinite(countValue)
    ? Math.max(0, Math.floor(countValue))
    : null;
  const durationValue = typeof timeoutMetadata.duration_minutes === "number"
    ? timeoutMetadata.duration_minutes
    : moderationResult?.duration_minutes;
  const durationMinutes = typeof durationValue === "number" && Number.isFinite(durationValue)
    ? durationValue
    : null;
  const expiresAt = timeoutActive
    ? timeoutExpiry
    : typeof moderationResult?.expires_at === "string" ? moderationResult.expires_at : null;
  const fields = Array.isArray(warningMetadata.fields)
    ? warningMetadata.fields.slice(0, 5).flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const field = item as Record<string, unknown>;
        return typeof field.label === "string" && typeof field.value === "string"
          ? [{ label: field.label.slice(0, 80), value: field.value.slice(0, 180) }]
          : [];
      })
    : [];
  const durationLabel = durationMinutes === 10 ? "10 minutos"
    : durationMinutes === 60 ? "1 hora"
      : durationMinutes === 1440 ? "24 horas"
        : durationMinutes ? durationMinutes + " minutos" : "un periodo temporal";
  const description = timeoutApplied
    ? "RAFAEL registró " + (warningCount ?? 3) + " infracciones moderadas verificadas en los últimos 30 días. "
      + "Por reincidencia, se aplicó un silencio temporal de " + durationLabel
      + (expiresAt ? ". No podrás enviar mensajes ni adjuntos hasta que venza." : ".")
    : typeof warningMetadata.description === "string"
      ? warningMetadata.description.slice(0, 1_000)
      : typeof warningRow?.body === "string" && warningRow.body.trim()
        ? warningRow.body.trim().slice(0, 1_000)
        : "KÉRUV detuvo la imagen porque " + reason + ". No se publicó el adjunto.";
  const title = timeoutApplied
    ? "RAFAEL · Silencio temporal aplicado"
    : typeof warningMetadata.title === "string"
      ? warningMetadata.title.slice(0, 140)
      : warningCount
        ? (warningCount === 1 ? "Primera" : warningCount === 2 ? "Segunda" : "Nueva") + " advertencia de convivencia"
        : "Imagen detenida por moderación";
  const safeFields = fields.length ? fields : [
    { label: "Motivo", value: reason.slice(0, 160) },
    ...(warningCount ? [{ label: "Advertencias · 30 días", value: warningCount + " de 3" }] : []),
    { label: "Siguiente paso", value: timeoutApplied ? "Silencio temporal aplicado por RAFAEL" : "No repitas la conducta; las advertencias verificadas se acumulan durante 30 días" },
  ];
  return {
    bot_key: "rafael",
    command_key: timeoutApplied ? "automatic_timeout" : warningRow?.command_key ?? "warning_blocked_attachment",
    body: description,
    metadata: {
      tone: "warning",
      title,
      description,
      fields: safeFields,
      footer: typeof warningMetadata.footer === "string"
        ? warningMetadata.footer.slice(0, 180)
        : "RAFAEL · Advertencias moderadas verificadas durante 30 días",
    },
    warning_count: warningCount,
    warning_limit: 3,
    timeout_applied: timeoutApplied,
    duration_minutes: durationMinutes,
    expires_at: expiresAt,
  };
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

  const { data: accessStatus, error: accessStatusError } = await supabase.rpc("get_my_community_access_status");
  if (!accessStatusError && accessStatus && typeof accessStatus === "object") {
    const status = accessStatus as { restriction_type?: unknown; expires_at?: unknown; reason?: unknown };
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
          moderation_feedback: {
            bot_key: "rafael",
            command_key: "automatic_timeout",
            body: "RAFAEL mantiene activo tu silencio temporal. Motivo: "
              + (typeof status.reason === "string" ? status.reason : "reincidencia en infracciones moderadas")
              + ". No puedes adjuntar ni publicar hasta que termine la cuenta regresiva.",
            metadata: {
              tone: "warning",
              title: "Silencio temporal aplicado por RAFAEL",
              description: "No podrás enviar mensajes ni adjuntos hasta que venza la medida. No es un baneo.",
              fields: [
                { label: "Motivo", value: typeof status.reason === "string" ? status.reason.slice(0, 160) : "Reincidencia en infracciones moderadas" },
                { label: "Vence", value: status.expires_at },
              ],
              footer: "RAFAEL · Medida temporal; se levanta automáticamente",
            },
            warning_count: null,
            warning_limit: 3,
            timeout_applied: true,
            duration_minutes: null,
            expires_at: status.expires_at,
          },
        },
      );
    }
  }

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
    return fail("No se pudo verificar el canal de destino.", 503);
  }
  if (
    targetChannel.space_id === null
    || targetChannel.space_id === "00000000-0000-4000-8000-000000000001"
  ) {
    const { data: urgentHold, error: urgentHoldError } = await supabase.rpc("get_my_miguel_global_hold");
    const urgentRpcNotDeployed = Boolean(urgentHoldError
      && ["42883", "PGRST202", "PGRST203"].includes(urgentHoldError.code ?? ""));
    if (urgentHoldError && !urgentRpcNotDeployed) {
      discardCommunityBackendDiagnostic("[community-attachment] Miguel urgent hold status unavailable.", { code: urgentHoldError.code });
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
          moderation_feedback: buildMiguelAttachmentHoldFeedback(
            "urgent",
            typeof hold.expires_at === "string" ? hold.expires_at : null,
            typeof hold.reason === "string" ? hold.reason : null,
          ),
        },
      );
    }

    const { data: raidHold, error: raidHoldError } = await supabase.rpc("get_my_miguel_raid_hold");
    if (raidHoldError) {
      discardCommunityBackendDiagnostic("[community-attachment] Miguel raid status unavailable.", { code: raidHoldError.code });
      return fail("No se pudo verificar la protección de seguridad. Inténtalo de nuevo.", 503);
    }
    if (raidHold && typeof raidHold === "object"
      && (raidHold as { active?: unknown }).active === true) {
      const expiresAt = (raidHold as { expires_at?: unknown }).expires_at;
      return fail(
        "MIGUEL activó una protección temporal para cuentas recién creadas. Podrás adjuntar imágenes cuando termine la contención.",
        423,
        "COMMUNITY_RAID_NEW_MEMBER_HOLD",
        {
          raid_hold: { expires_at: typeof expiresAt === "string" ? expiresAt : null },
          moderation_feedback: buildMiguelAttachmentHoldFeedback("new-member", typeof expiresAt === "string" ? expiresAt : null),
        },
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
    discardCommunityBackendDiagnostic("[community-attachment] Attachment permission check unavailable.", { code: permissionError.code });
    return fail("No se pudo verificar el permiso para adjuntar archivos.", 503);
  }
  if (mayAttach !== true) {
    return fail("Tu rol no permite adjuntar archivos en la comunidad.", 403);
  }

  const attemptId = randomUUID();

  // Rate limits are enforced in PostgreSQL and cannot be bypassed by the browser.
  const { data: withinLimit, error: limitError } = await supabase.rpc(
    "consume_community_attachment_rate_limit",
  );
  if (limitError) {
    discardCommunityBackendDiagnostic("[community-attachment] Rate limit unavailable.", { code: limitError.code });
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

  const keruvReview = await moderateKeruvMessageWithGemini({
    userId: user.id,
    channelId,
    body,
    image: {
      data: sanitized.buffer,
      mimeType: sanitized.contentType as "image/png" | "image/jpeg" | "image/webp",
    },
  });
  if (keruvReview.status === "blocked") {
    const reason = keruvReview.reason ?? "La imagen no cumple las normas de seguridad de la comunidad.";
    const moderationResult = await recordKeruvBlockedAttempt(
      user.id,
      channelId,
      attemptId,
      mapKeruvWarningCategory(keruvReview.category),
      reason,
    );
    const moderationFeedback = await buildAttachmentModerationFeedback(
      user.id, channelId, attemptId, reason, moderationResult,
    );
    return fail(
      "KÉRUV no permitió publicar esta imagen.",
      422,
      "KERUV_ATTACHMENT_BLOCKED",
      {
        keruv: { category: keruvReview.category, reason },
        moderation_feedback: moderationFeedback,
        blocking_notice: buildKeruvAttachmentBlockingNotice(reason),
      },
    );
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
    discardCommunityBackendDiagnostic("[community-attachment] Storage upload failed.", { code: uploadError.name });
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
      discardCommunityBackendDiagnostic("[community-attachment] Failed to clean orphaned object.", { code: cleanupError.name });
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
        {
          urgent_hold: { expires_at: urgentStatus.expires_at, reason: typeof urgentStatus.reason === "string" ? urgentStatus.reason : null },
          moderation_feedback: buildMiguelAttachmentHoldFeedback("urgent", urgentStatus.expires_at, typeof urgentStatus.reason === "string" ? urgentStatus.reason : null),
        },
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
          moderation_feedback: buildMiguelAttachmentHoldFeedback(
            "urgent",
            typeof hold?.expires_at === "string" ? hold.expires_at : null,
            typeof hold?.reason === "string" ? hold.reason : null,
          ),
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
        {
          raid_hold: { expires_at: typeof hold?.expires_at === "string" ? hold.expires_at : null },
          moderation_feedback: buildMiguelAttachmentHoldFeedback("new-member", typeof hold?.expires_at === "string" ? hold.expires_at : null),
        },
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
          moderation_feedback: {
            bot_key: "rafael",
            command_key: "automatic_timeout",
            body: "RAFAEL mantiene activo tu silencio temporal. Motivo: "
              + (typeof timeout?.reason === "string" ? timeout.reason : "reincidencia en infracciones moderadas")
              + ". No puedes publicar ni adjuntar hasta que termine la cuenta regresiva.",
            metadata: {
              tone: "warning",
              title: "Silencio temporal aplicado por RAFAEL",
              description: "No podrás enviar mensajes ni adjuntos hasta que venza la medida. No es un baneo.",
              fields: [
                { label: "Motivo", value: typeof timeout?.reason === "string" ? timeout.reason.slice(0, 160) : "Reincidencia en infracciones moderadas" },
                ...(typeof timeout?.expires_at === "string" ? [{ label: "Vence", value: timeout.expires_at }] : []),
              ],
              footer: "RAFAEL · Medida temporal; se levanta automáticamente",
            },
            warning_count: null,
            warning_limit: 3,
            timeout_applied: true,
            duration_minutes: null,
            expires_at: typeof timeout?.expires_at === "string" ? timeout.expires_at : null,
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
      const keruvReason = keruvKey === "protection_vulgarity" ? "El texto que acompaña la imagen contiene groserías o doble sentido ofensivo."
        : keruvKey === "protection_ai_content" ? "El contenido de la publicación no cumple las normas de seguridad."
        : keruvKey === "protection_adult_content" ? "La publicación contiene contenido pornográfico o para adultos."
        : keruvKey === "protection_suspicious_link" || keruvKey === "protection_external_link" ? "La publicación contiene un enlace no permitido."
        : keruvKey === "protection_phone_number" ? "La publicación expone un número o dato de contacto privado."
        : keruvKey === "protection_mass_mention" ? "La publicación contiene una mención masiva no autorizada."
        : keruvKey === "protection_duplicate" ? "El contenido ya se había publicado hace unos segundos."
        : keruvKey === "protection_repeated_content" ? "El texto contiene fragmentos repetidos."
        : "El canal está aplicando un límite temporal de envíos.";

      let moderationResult: RafaelBlockedAttemptResult | null = null;
      if (!suppressedByKeruv) {
        const warningCategory = keruvKey === "protection_adult_content" ? "sexual_harassment"
          : keruvKey === "protection_vulgarity" ? "vulgarity"
          : keruvKey === "protection_phone_number" ? "private_information"
          : keruvKey === "protection_external_link" || keruvKey === "protection_suspicious_link" ? "link_sharing"
          : "personal_attack";
        moderationResult = await recordKeruvBlockedAttempt(user.id, channelId, attemptId, warningCategory, keruvReason);
      }
      const moderationFeedback = await buildAttachmentModerationFeedback(
        user.id, channelId, attemptId, keruvReason, moderationResult,
      );

      const status = rateLimited ? 429
        : ["protection_adult_content","protection_suspicious_link","protection_external_link","protection_phone_number","protection_vulgarity","protection_ai_content"].includes(keruvKey)
          ? 422
          : duplicate || repeatedContent ? 409
            : denied ? 403 : 400;
      return fail(
        "KÉRUV no permitió publicar esta imagen.",
        status,
        "KERUV_ATTACHMENT_BLOCKED",
        {
          keruv: { category: keruvKey, reason: keruvReason },
          moderation_feedback: moderationFeedback,
          blocking_notice: buildKeruvAttachmentBlockingNotice(keruvReason),
        },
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


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend and bot diagnostics are intentionally not written to terminal output.
  void _details;
}
