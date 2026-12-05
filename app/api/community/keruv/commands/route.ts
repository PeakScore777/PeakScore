import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

async function verifyPlatformAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  // Authorize using the immutable private platform-owner singleton, never a
  // community role assignment or a browser-supplied role value.
  const { data, error } = await supabase.rpc("is_current_platform_admin");
  return !error && data === true;
}

type KeruvEmbed = {
  tone: "success" | "info" | "warning";
  title: string;
  description: string;
  fields: Array<{ label: string; value: string }>;
  footer: string;
};

async function publishBotMessage(channelId: string, commandKey: string, body: string, metadata: KeruvEmbed) {
  const { data, error } = await supabaseAdmin.from("community_bot_messages")
    .insert({ channel_id: channelId, bot_key: "keruv", command_key: commandKey, body, metadata })
    .select("id,channel_id,bot_key,command_key,body,created_at,metadata")
    .single();
  if (error || !data) return null;
  return data;
}

type ParsedModerationTarget = {
  userId?: string;
  accountName?: string;
  label: string;
  reason: string;
};

function parseModerationTarget(input: string): ParsedModerationTarget | null {
  // Mention autocomplete stores a selected user as @{UUID|visible name}.
  // The UUID is authoritative; the visible name is only presentation.
  const richMention = input.match(/^@\{([0-9a-f-]{36})\|([^{}\r\n]{1,80})\}\s+([\s\S]{3,500})$/i);
  if (richMention && UUID_PATTERN.test(richMention[1])) {
    const reason = richMention[3].trim();
    if (reason.length < 3 || reason.length > 500) return null;
    return { userId: richMention[1], label: richMention[2].trim(), reason };
  }

  // Manual @account_name is supported as a fallback.
  const plainHandle = input.match(/^@?([a-z0-9][a-z0-9-]{0,35})\s+([\s\S]{3,500})$/i);
  if (!plainHandle) return null;
  const reason = plainHandle[2].trim();
  if (reason.length < 3 || reason.length > 500) return null;
  return { accountName: plainHandle[1], label: plainHandle[1], reason };
}

async function resolveModerationTarget(parsed: ParsedModerationTarget) {
  let query = supabaseAdmin
    .from("community_member_profiles")
    .select("user_id,account_name,display_name");
  query = parsed.userId
    ? query.eq("user_id", parsed.userId)
    : query.ilike("account_name", parsed.accountName ?? "");
  return query.maybeSingle();
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);
  if (!(await verifyPlatformAdmin(supabase))) return fail("Los comandos de bots están reservados exclusivamente al Founder.", 403);

  const rawBody = await readBodyWithinLimit(request, 4_096);
  if (rawBody === null) return fail("La solicitud no es válida o supera el tamaño permitido.", 413);

  let payload: { channel_id?: unknown; command?: unknown; confirm_clean_chat?: unknown };
  try { payload = JSON.parse(rawBody); }
  catch { return fail("El formato de la solicitud no es válido.", 400); }

  const channelId = typeof payload.channel_id === "string" ? payload.channel_id : "";
  const command = typeof payload.command === "string" ? payload.command.trim() : "";
  if (!UUID_PATTERN.test(channelId) || !command || command.length > 1_200) {
    return fail("El canal o el comando no son válidos.", 400);
  }

  const { data: channel, error: channelError } = await supabase
    .from("community_channels")
    .select("id,is_archived,is_read_only")
    .eq("id", channelId)
    .maybeSingle();
  if (channelError || !channel || channel.is_archived || channel.is_read_only) {
    return fail("KÉRUV no puede publicar en este canal.", 403);
  }

  const match = command.match(/^\/keruv\s+(\S+)(?:\s+([\s\S]*))?$/i);
  if (!match) return fail("Usa /keruv ayuda para ver los comandos disponibles.", 400);

  const action = match[1].toLocaleLowerCase("es");
  const argument = (match[2] ?? "").trim();
  let responseText = "";
  let prepublishedBotMessage: Awaited<ReturnType<typeof publishBotMessage>> = null;
  let cleanChatStats: { messagesDeleted: number; botMessagesDeleted: number; attachmentsRemoved: number; attachmentsPending: number } | null = null;
  let commandKey = "founder_command_" + action;
  let metadata: KeruvEmbed = {
    tone: "info",
    title: "Respuesta de KÉRUV",
    description: "Comando procesado por el asistente de seguridad de PeakScore.",
    fields: [],
    footer: "KÉRUV · Registro privado del administrador de PeakScore",
  };

  if (action === "ayuda" || action === "help") {
    responseText = "KÉRUV presentó la lista de comandos disponibles.";
    metadata = {
      tone: "info",
      title: "Comandos de KÉRUV",
      description: "Herramientas privadas de administración. Solo el administrador de PeakScore puede ejecutarlas.",
      fields: [
        { label: "Estado", value: "/keruv estado · Consulta las defensas activas." },
        { label: "Expulsar", value: "/keruv banear @usuario motivo · Retira el acceso a la comunidad." },
        { label: "Silenciar", value: "/keruv silenciar @usuario minutos motivo · Aplica una restricción temporal." },
        { label: "Desbanear", value: "/keruv desbanear @usuario motivo · Levanta un baneo o una expulsión." },
        { label: "Mensaje", value: "/keruv decir mensaje · Publica una nota de KÉRUV." },
        { label: "Limpiar chat", value: "/keruv clean chat · Elimina el historial del canal actual con confirmación." },
      ],
      footer: "Los cambios quedan sujetos a las reglas de autorización y auditoría de Supabase.",
    };
    commandKey = "founder_help";
  } else if (action === "estado" || action === "status") {
    const { data: status, error } = await supabase.rpc("get_keruv_security_status");
    if (error || !status || typeof status !== "object") {
      return fail("No se pudo consultar el estado de KÉRUV. Comprueba que la migración de seguridad esté aplicada.", 503);
    }
    const value = status as Record<string, unknown>;
    const active = (key: string) => value[key] === true ? "ACTIVA" : "NO CONFIRMADA";
    const fields = [
      { label: "Límite de mensajes", value: String(value.messages_per_minute ?? "—") + " por minuto" },
      { label: "Control de velocidad", value: active("rate_limit_active") },
      { label: "Bloqueo de enlaces", value: active("external_link_guard_active") },
      { label: "Mensajes duplicados", value: active("duplicate_guard_active") },
      { label: "Repetición dentro del mensaje", value: active("repeated_content_guard_active") },
    ];
    responseText = "KÉRUV consultó el estado de seguridad en PostgreSQL.";
    metadata = {
      tone: "success",
      title: "Protecciones de KÉRUV",
      description: "Resultado de la comprobación de seguridad del servidor.",
      fields,
      footer: "Verificado directamente en PostgreSQL",
    };
    commandKey = "founder_status";
  } else if ((action === "clean" || action === "limpiar") && argument.toLocaleLowerCase("es") === "chat") {
    if (payload.confirm_clean_chat !== true) {
      return fail("Confirma la limpieza del chat antes de continuar.", 409);
    }

    const { data: cleanupData, error: cleanupError } = await supabase.rpc("keruv_clean_community_channel_chat", {
      p_channel_id: channelId,
    });
    if (cleanupError) {
      const denied = cleanupError.code === "42501";
      const invalid = cleanupError.code === "22023";
      return fail(
        denied ? "La limpieza del chat está reservada exclusivamente al Founder."
          : invalid ? "El canal indicado no es válido."
          : "KÉRUV no pudo limpiar este chat.",
        denied ? 403 : invalid ? 400 : 503,
      );
    }

    const cleanup = cleanupData && typeof cleanupData === "object"
      ? cleanupData as Record<string, unknown>
      : null;
    const returnedMessage = cleanup?.message;
    if (!cleanup || !returnedMessage || typeof returnedMessage !== "object") {
      return fail("KÉRUV no recibió la confirmación de la limpieza.", 503);
    }

    const cleanedChatMessage = returnedMessage as NonNullable<Awaited<ReturnType<typeof publishBotMessage>>>;
    prepublishedBotMessage = cleanedChatMessage;
    const attachmentPaths = (Array.isArray(cleanup.attachment_paths) ? cleanup.attachment_paths : [])
      .filter((value): value is string =>
        typeof value === "string"
        && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:png|jpg|webp|pdf|txt|csv|docx|xlsx|pptx)$/i.test(value)
      );

    let attachmentsRemoved = 0;
    let attachmentsPending = 0;
    for (let offset = 0; offset < attachmentPaths.length; offset += 100) {
      const batch = attachmentPaths.slice(offset, offset + 100);
      const { error: storageError } = await supabaseAdmin.storage
        .from("community-attachments")
        .remove(batch);
      if (storageError) {
        attachmentsPending += batch.length;
        discardCommunityBackendDiagnostic("[KÉRUV] Chat cleanup left private attachments pending.", {
          code: storageError.name,
          count: batch.length,
        });
      } else {
        attachmentsRemoved += batch.length;
      }
    }

    cleanChatStats = {
      messagesDeleted: typeof cleanup.messages_deleted === "number" ? cleanup.messages_deleted : 0,
      botMessagesDeleted: typeof cleanup.bot_messages_deleted === "number" ? cleanup.bot_messages_deleted : 0,
      attachmentsRemoved,
      attachmentsPending,
    };
    responseText = cleanedChatMessage.body;
    metadata = cleanedChatMessage.metadata as KeruvEmbed;
    commandKey = "founder_clean_chat";
} else if (action === "decir" || action === "say") {
    if (!argument || argument.length > 1_000) return fail("Escribe un mensaje de 1 a 1.000 caracteres.", 400);
    if (/(https?:\/\/|www\.|discord\.gg\/|t\.me\/)/i.test(argument)) {
      return fail("KÉRUV no publica enlaces externos mediante comandos.", 400);
    }
    responseText = argument;
    metadata = {
      tone: "info",
      title: "Mensaje de KÉRUV",
      description: argument,
      fields: [],
      footer: "Enviado por instrucción del administrador de PeakScore",
    };
    commandKey = "founder_say";
  } else if (action === "banear" || action === "ban") {
    const parsed = parseModerationTarget(argument);
    if (!parsed) return fail("Formato: /keruv banear @miembro motivo. Selecciona la mención desde las sugerencias del chat.", 400);
    const { data: target, error: lookupError } = await resolveModerationTarget(parsed);
    if (lookupError || !target?.user_id) return fail("No encontré ese miembro. Selecciona su @ desde las sugerencias del chat o escribe su account_name exacto.", 404);
    const reason = parsed.reason;
    if (target.user_id === user.id) return fail("No puedes banear tu propia cuenta.", 400);

    const { error } = await supabase.rpc("moderate_community_member", {
      p_target_user_id: target.user_id,
      p_action: "ban",
      p_reason: reason,
      p_duration_minutes: null,
    });
    if (error) {
      const denied = error.code === "42501";
      const invalid = error.code === "22023";
      return fail(denied ? "El baneo permanente está reservado al administrador de PeakScore."
        : invalid ? "El miembro o el motivo no son válidos."
        : "No se pudo aplicar el baneo permanente.", denied ? 403 : invalid ? 400 : 503);
    }
    responseText = "Se aplicó un baneo permanente a @" + target.account_name + " en PeakScore Community.";
    metadata = {
      tone: "success",
      title: "Baneo permanente aplicado",
      description: "El miembro fue retirado de la comunidad y no podrá volver a entrar hasta que el administrador de PeakScore levante la sanción.",
      fields: [
        { label: "Miembro", value: "@" + target.account_name },
        { label: "Medida", value: "Baneo permanente de PeakScore Community" },
        { label: "Motivo", value: reason },
        { label: "Resultado", value: "Baneo aplicado y registrado" },
      ],
      footer: "Acción ejecutada y registrada por KÉRUV",
    };
    commandKey = "founder_ban";
  } else if (action === "silenciar" || action === "timeout") {
    const durationMatch = argument.match(/^(@\{[0-9a-f-]{36}\|[^{}\r\n]{1,80}\}|@?[a-z0-9][a-z0-9-]{0,35})\s+(\d{1,5})\s+([\s\S]{3,500})$/i);
    if (!durationMatch) return fail("Formato: /keruv silenciar @miembro minutos motivo. Selecciona la mención desde las sugerencias.", 400);
    const parsed = parseModerationTarget(durationMatch[1] + " " + durationMatch[3]);
    if (!parsed) return fail("El miembro o el motivo no son válidos.", 400);
    const duration = Number(durationMatch[2]);
    const reason = parsed.reason;
    if (!Number.isInteger(duration) || duration < 1 || duration > 40_320) {
      return fail("El silencio debe durar entre 1 minuto y 28 días.", 400);
    }
    const { data: target, error: lookupError } = await resolveModerationTarget(parsed);
    if (lookupError || !target?.user_id) return fail("No encontré ese miembro. Selecciona su @ desde las sugerencias o escribe su account_name exacto.", 404);
    if (target.user_id === user.id) return fail("No puedes silenciar tu propia cuenta.", 400);

    const { data: expiresAt, error } = await supabase.rpc("moderate_community_member", {
      p_target_user_id: target.user_id,
      p_action: "timeout",
      p_reason: reason,
      p_duration_minutes: duration,
    });
    if (error) {
      const denied = error.code === "42501";
      const invalid = error.code === "22023";
      return fail(denied ? "La moderación fue rechazada por las reglas de permisos."
        : invalid ? "La duración o el motivo no son válidos."
        : "No se pudo aplicar el silencio.", denied ? 403 : invalid ? 400 : 503);
    }
    const until = typeof expiresAt === "string" ? new Date(expiresAt) : null;
    responseText = "KÉRUV aplicó un silencio a @" + target.account_name + " durante " + duration + " minutos.";
    metadata = {
      tone: "success",
      title: "Silencio aplicado",
      description: "El miembro no podrá participar mientras la restricción esté activa.",
      fields: [
        { label: "Miembro", value: "@" + target.account_name },
        { label: "Duración", value: duration + " minutos" },
        ...(until && !Number.isNaN(until.getTime()) ? [{ label: "Finaliza", value: until.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }) }] : []),
        { label: "Motivo", value: reason },
        { label: "Resultado", value: "Aplicado correctamente" },
      ],
      footer: "Acción ejecutada y registrada por KÉRUV",
    };
    commandKey = "founder_timeout";
  } else if (action === "desbanear" || action === "restaurar" || action === "unban") {
    const parsed = parseModerationTarget(argument);
    if (!parsed) return fail("Formato: /keruv restaurar @miembro motivo. Selecciona la mención desde las sugerencias del chat.", 400);
    const { data: target, error: lookupError } = await resolveModerationTarget(parsed);
    if (lookupError || !target?.user_id) return fail("No encontré ese miembro. Selecciona su @ desde las sugerencias del chat o escribe su account_name exacto.", 404);
    const reason = parsed.reason;
    if (target.user_id === user.id) return fail("No necesitas restaurar tu propia cuenta.", 400);

    const { data, error } = await supabase.rpc("restore_community_member", {
      p_target_user_id: target.user_id,
      p_reason: reason,
    });
    if (error || data !== true) {
      const denied = error?.code === "42501";
      return fail(denied ? "Solo Founder puede restaurar el acceso." : "No se pudo restaurar el acceso.", denied ? 403 : 503);
    }
    responseText = "Se restauró el acceso de @" + target.account_name + " a PeakScore Community.";
    metadata = {
      tone: "success",
      title: "Acceso restaurado",
      description: "La restricción de comunidad fue levantada correctamente.",
      fields: [
        { label: "Miembro", value: "@" + target.account_name },
        { label: "Motivo", value: reason },
        { label: "Resultado", value: "Acceso habilitado" },
      ],
      footer: "Acción ejecutada y registrada por KÉRUV",
    };
    commandKey = "founder_restore";
  } else {
    return fail("Comando desconocido. Usa /keruv ayuda.", 400);
  }

  const botMessage = prepublishedBotMessage ?? await publishBotMessage(channelId, commandKey, responseText, metadata);
  if (!botMessage) return fail("No se pudo publicar la respuesta de KÉRUV.", 503);

  return NextResponse.json(
    { success: true, message: botMessage, ...(cleanChatStats ? { cleanup: cleanChatStats } : {}) },
    { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}


function discardCommunityBackendDiagnostic(..._details: unknown[]): void {
  // Backend and bot diagnostics are intentionally not written to terminal output.
  void _details;
}
