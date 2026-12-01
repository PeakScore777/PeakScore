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

async function verifyFounder(userId: string) {
  // Same immutable founder source used by the community lifecycle and role routes.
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

async function publishBotMessage(channelId: string, commandKey: string, body: string) {
  const { data, error } = await supabaseAdmin.from("community_bot_messages")
    .insert({ channel_id: channelId, bot_key: "keruv", command_key: commandKey, body })
    .select("id,channel_id,bot_key,command_key,body,created_at")
    .single();
  if (error || !data) return null;
  return data;
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);
  if (!(await verifyFounder(user.id))) return fail("Los comandos de bots están reservados exclusivamente al Founder.", 403);

  const rawBody = await readBodyWithinLimit(request, 4_096);
  if (rawBody === null) return fail("La solicitud no es válida o supera el tamaño permitido.", 413);

  let payload: { channel_id?: unknown; command?: unknown };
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

  const match = command.match(/^\/(?:keruv|kérүv)\s+(\S+)(?:\s+([\s\S]*))?$/i);
  if (!match) return fail("Usa /keruv ayuda para ver los comandos disponibles.", 400);

  const action = match[1].toLocaleLowerCase("es");
  const argument = (match[2] ?? "").trim();
  let responseText = "";
  let commandKey = "founder_command_" + action;

  if (action === "ayuda" || action === "help") {
    responseText = [
      "COMANDOS DE KÉRUV · SOLO FOUNDER",
      "/keruv ayuda — muestra esta lista",
      "/keruv estado — comprueba las defensas activas",
      "/keruv decir <mensaje> — publica un mensaje firmado por KÉRUV",
    ].join("\n");
    commandKey = "founder_help";
  } else if (action === "estado" || action === "status") {
    const { data: status, error } = await supabase.rpc("get_keruv_security_status");
    if (error || !status || typeof status !== "object") {
      return fail("No se pudo consultar el estado de KÉRUV. Comprueba que la migración de seguridad esté aplicada.", 503);
    }
    const value = status as Record<string, unknown>;
    const active = (key: string) => value[key] === true ? "ACTIVA" : "NO CONFIRMADA";
    responseText = [
      "KÉRUV · ESTADO DE SEGURIDAD",
      "Límite de mensajes: " + String(value.messages_per_minute ?? "—") + " por minuto",
      "Control de velocidad: " + active("rate_limit_active"),
      "Bloqueo de enlaces externos: " + active("external_link_guard_active"),
      "Detección de duplicados: " + active("duplicate_guard_active"),
      "Detección de repetición interna: " + active("repeated_content_guard_active"),
      "",
      "Estado consultado directamente en PostgreSQL.",
    ].join("\n");
      commandKey = "founder_status";
  } else if (action === "decir" || action === "say") {
    if (!argument || argument.length > 1_000) return fail("Escribe un mensaje de 1 a 1.000 caracteres.", 400);
    if (/(https?:\/\/|www\.|discord\.gg\/|t\.me\/)/i.test(argument)) {
      return fail("KÉRUV no publica enlaces externos mediante comandos.", 400);
    }
    responseText = argument;
    commandKey = "founder_say";
  } else {
    return fail("Comando desconocido. Usa /keruv ayuda.", 400);
  }

  const botMessage = await publishBotMessage(channelId, commandKey, responseText);
  if (!botMessage) return fail("No se pudo publicar la respuesta de KÉRUV.", 503);

  return NextResponse.json(
    { success: true, message: botMessage },
    { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}
