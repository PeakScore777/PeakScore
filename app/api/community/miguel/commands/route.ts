import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOriginMutation, readBodyWithinLimit } from "@/lib/security/request-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type MiguelIncident = {
  incident_key?: string;
  severity?: string;
  status?: string;
  observed_count?: number;
  threshold_count?: number;
  window_seconds?: number;
  started_at?: string;
  expires_at?: string;
};

type MiguelUrgentAction = {
  account_name?: string;
  category?: string;
  action_key?: string;
  duration_minutes?: number | null;
  expires_at?: string | null;
  created_at?: string;
  is_active?: boolean;
};

type MiguelSecurityStatus = {
  raid_protection_active?: boolean;
  active_incident?: MiguelIncident | null;
  active_admin_change_incident?: MiguelIncident | null;
  active_admin_holds?: Array<{ account_name?: string; expires_at?: string }>;
  new_accounts_last_10_minutes?: number;
  urgent_actions_last_24_hours?: number;
  recent_urgent_actions?: MiguelUrgentAction[];
  automatically_bans_members?: boolean;
  automatically_kicks_members?: boolean;
};

type MiguelEmbed = {
  tone: "success" | "info" | "warning";
  title: string;
  description: string;
  fields: Array<{ label: string; value: string }>;
  footer: string;
};

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function verifyFounder(supabase: Awaited<ReturnType<typeof createClient>>) {
  // This is the immutable platform-owner check; community role labels are not authority.
  const { data, error } = await supabase.rpc("is_current_platform_admin");
  return !error && data === true;
}

async function publishBotMessage(channelId: string, commandKey: string, body: string, metadata: MiguelEmbed) {
  const { data, error } = await supabaseAdmin.from("community_bot_messages")
    .insert({ channel_id: channelId, bot_key: "miguel", command_key: commandKey, body, metadata })
    .select("id,channel_id,bot_key,command_key,body,created_at,metadata")
    .single();
  if (error || !data) return null;
  return data;
}

async function loadSecurityStatus(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase.rpc("get_miguel_security_status");
  if (error) return { status: null, errorCode: error.code ?? null };
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { status: null, errorCode: "INVALID_STATUS" };
  }
  return { status: data as MiguelSecurityStatus, errorCode: null };
}

function formatDate(value: string | null | undefined) {
  if (!value) return "No disponible";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No disponible";
  return date.toLocaleString("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  });
}

function incidentLabel(incident: MiguelIncident) {
  return incident.incident_key === "join_raid"
    ? "Ráfaga de altas"
    : incident.incident_key === "admin_change_burst"
      ? "Cambios administrativos acelerados"
      : "Incidente de seguridad";
}

function statusUnavailableMessage(errorCode: string | null) {
  if (errorCode === "42883" || errorCode === "PGRST202") {
    return "La consulta de estado de MIGUEL todavía no está disponible en esta base de datos. Sus protecciones no se deben dar por activas hasta desplegar y verificar las migraciones pendientes.";
  }
  return "No pude verificar el estado real de MIGUEL. No voy a mostrar una señal verde ni a asumir que sus defensas están activas.";
}

function helpEmbed(): MiguelEmbed {
  return {
    tone: "info",
    title: "MIGUEL · Centro de comandos",
    description: "Comandos de consulta disponibles para el Founder. Esta consola informa y audita; no ejecuta baneos, expulsiones ni cambios destructivos.",
    fields: [
      { label: "Ayuda", value: "/miguel help · Muestra esta guía." },
      { label: "Estado", value: "/miguel estado · Consulta si el motor de seguridad responde y qué protecciones/incidentes detecta." },
      { label: "Incidentes", value: "/miguel incidentes · Muestra incidentes y contenciones activas." },
      { label: "Acciones", value: "/miguel acciones · Revisa las respuestas urgentes registradas en las últimas 24 horas." },
      { label: "Bots", value: "/miguel bots · Explica qué hace MIGUEL, RAFAEL y KÉRUV." },
      { label: "Novedades", value: "/miguel novedades · Enumera mejoras recientes y aclara si ya están desplegadas." },
    ],
    footer: "Solo Founder · Consultas de solo lectura",
  };
}

function botsEmbed(): MiguelEmbed {
  return {
    tone: "info",
    title: "Bots de PeakScore Community",
    description: "Inventario funcional del código. Esta lista explica responsabilidades; no es un monitor de conexión en tiempo real.",
    fields: [
      { label: "MIGUEL · Seguridad", value: "Detecta señales de ataques de incorporación, amenazas graves y ráfagas de cambios administrativos. Coordina contenciones temporales y revisables." },
      { label: "RAFAEL · Convivencia", value: "Gestiona advertencias y silencios temporales para frenar acoso, insultos y otras conductas que rompen las normas." },
      { label: "KÉRUV · Protección", value: "Revisa mensajes y adjuntos; bloquea enlaces no permitidos, teléfonos, contenido dañino y patrones de abuso." },
    ],
    footer: "Para consultar señales reales de MIGUEL usa /miguel estado. No se inventa un estado online/offline.",
  };
}

function novedadesEmbed(statusAvailable: boolean): MiguelEmbed {
  return {
    tone: statusAvailable ? "info" : "warning",
    title: "Novedades de seguridad",
    description: "Mejoras incorporadas al código de seguridad de PeakScore. La presencia del código no demuestra por sí sola que cada cambio esté activo en Producción.",
    fields: [
      { label: "MIGUEL · Anti-raid", value: "Detección de ráfagas de nuevas cuentas y contención temporal de incorporaciones sospechosas." },
      { label: "MIGUEL · Administración", value: "Detección de secuencias inusuales de cambios administrativos y registro de incidentes." },
      { label: "MIGUEL · Respuesta urgente", value: "Contenciones temporales y reversibles ante señales graves; no realiza baneos ni expulsiones automáticas." },
      { label: "KÉRUV · Cuota Gemini", value: "Límites por cuenta para evitar que un solo usuario agote las revisiones contextuales compartidas." },
      { label: "Realtime · Privacidad", value: "Canales privados y comprobaciones de permisos para typing y presencia." },
    ],
    footer: statusAvailable
      ? "La función de estado de MIGUEL responde en este entorno; esto no verifica individualmente cada trigger o política."
      : "La consulta de estado no respondió. Algunas migraciones siguen pendientes de despliegue; revisa /miguel estado.",
  };
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión.", 401);
  if (!(await verifyFounder(supabase))) {
    return fail("Los comandos de MIGUEL están reservados exclusivamente al Founder.", 403);
  }

  const rawBody = await readBodyWithinLimit(request, 4_096);
  if (rawBody === null) return fail("La solicitud supera el tamaño permitido o no es válida.", 413);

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
    return fail("MIGUEL no puede responder en este canal.", 403);
  }

  const match = command.match(/^\/miguel(?:\s+([a-záéíóúñ_-]+))?(?:\s+([\s\S]*))?$/i);
  if (!match) return fail("Usa /miguel help para ver los comandos disponibles.", 400);

  const action = (match[1] ?? "help").toLocaleLowerCase("es-CO");
  const argument = (match[2] ?? "").trim();
  if (argument) return fail("Este comando es de consulta y no recibe argumentos. Usa /miguel help.", 400);

  let commandKey = "founder_" + action;
  let responseText = "";
  let metadata: MiguelEmbed;

  if (action === "help" || action === "ayuda") {
    responseText = "Estos son mis comandos disponibles para el Founder.";
    metadata = helpEmbed();
    commandKey = "founder_help";
  } else if (action === "bots" || action === "bot") {
    responseText = "Este es el inventario funcional de los guardianes de PeakScore.";
    metadata = botsEmbed();
    commandKey = "founder_bots";
  } else if (action === "novedades" || action === "news") {
    const result = await loadSecurityStatus(supabase);
    responseText = "Estas son las mejoras recientes y el alcance de su verificación.";
    metadata = novedadesEmbed(Boolean(result.status));
    commandKey = "founder_novedades";
  } else if (action === "estado" || action === "status" || action === "incidentes" || action === "acciones") {
    const result = await loadSecurityStatus(supabase);
    if (!result.status) {
      responseText = statusUnavailableMessage(result.errorCode);
      metadata = {
        tone: "warning",
        title: "Estado no verificable",
        description: responseText,
        fields: [
          { label: "Resultado", value: "Sin confirmación del motor de estado" },
          { label: "Siguiente paso", value: "Desplegar y verificar las migraciones de seguridad pendientes; después repetir /miguel estado." },
        ],
        footer: "MIGUEL nunca informa vigilancia normal cuando no puede comprobarla.",
      };
      commandKey = "founder_status_unavailable";
    } else {
      const status = result.status;
      const incidents = [status.active_incident, status.active_admin_change_incident]
        .filter((item): item is MiguelIncident => Boolean(item && item.status === "active"));
      const activeHolds = status.active_admin_holds ?? [];
      const recentActions = status.recent_urgent_actions ?? [];

      if (action === "estado" || action === "status") {
        responseText = "Consulta de estado completada. Las señales se muestran según los datos devueltos por el motor de MIGUEL.";
        metadata = {
          tone: incidents.length || activeHolds.length ? "warning" : "success",
          title: incidents.length || activeHolds.length ? "MIGUEL · Atención requerida" : "MIGUEL · Estado consultado",
          description: incidents.length || activeHolds.length
            ? "Hay incidentes o contenciones activas que requieren seguimiento."
            : "La consulta no encontró incidentes ni contenciones activos.",
          fields: [
            { label: "Alerta anti-raid", value: status.raid_protection_active ? "Incidente activo" : "Sin incidente detectado" },
            { label: "Motor de estado", value: "Respuesta confirmada en esta consulta" },
            { label: "Altas recientes", value: String(status.new_accounts_last_10_minutes ?? 0) + " en los últimos 10 minutos" },
            { label: "Incidentes", value: String(incidents.length) },
            { label: "Contenciones activas", value: String(activeHolds.length) },
            { label: "Acciones urgentes · 24 h", value: String(status.urgent_actions_last_24_hours ?? 0) },
            { label: "Baneos / expulsiones automáticos", value: status.automatically_bans_members || status.automatically_kicks_members ? "Configuración requiere revisión" : "No realiza baneos ni expulsiones automáticas" },
          ],
          footer: "Consulta actual del motor · No se expone evidencia privada ni contenido de mensajes.",
        };
        commandKey = "founder_estado";
      } else if (action === "incidentes") {
        const fields = incidents.map((incident, index) => ({
          label: incidentLabel(incident) + " · " + (index + 1),
          value: [
            "Severidad: " + (incident.severity ?? "No disponible"),
            "Señales: " + String(incident.observed_count ?? 0) + "/" + String(incident.threshold_count ?? 0),
            "Detectado: " + formatDate(incident.started_at),
            "Fin estimado: " + formatDate(incident.expires_at),
          ].join(" · "),
        }));
        if (activeHolds.length) {
          fields.push({ label: "Contenciones de cuenta", value: String(activeHolds.length) + " activas" });
        }
        responseText = incidents.length || activeHolds.length
          ? "MIGUEL encontró señales activas. Revisa el detalle antes de tomar decisiones."
          : "No hay incidentes ni contenciones activas según la consulta actual.";
        metadata = {
          tone: incidents.length || activeHolds.length ? "warning" : "success",
          title: "MIGUEL · Incidentes activos",
          description: responseText,
          fields: fields.length ? fields : [{ label: "Incidentes", value: "Ninguno activo" }],
          footer: "No se incluyen pruebas privadas ni datos de mensajes.",
        };
        commandKey = "founder_incidentes";
      } else {
        const fields = recentActions.slice(0, 8).map((entry, index) => ({
          label: (entry.account_name ? "@" + entry.account_name : "Cuenta") + " · " + (index + 1),
          value: [
            entry.category ?? "Respuesta urgente",
            entry.action_key ?? "Acción registrada",
            entry.duration_minutes ? String(entry.duration_minutes) + " min" : "Duración no disponible",
            entry.is_active ? "Activa" : "Finalizada",
            "Registrada: " + formatDate(entry.created_at),
          ].join(" · "),
        }));
        responseText = recentActions.length
          ? "Estas son las respuestas urgentes registradas en las últimas 24 horas."
          : "No hay respuestas urgentes registradas en las últimas 24 horas.";
        metadata = {
          tone: recentActions.some((entry) => entry.is_active) ? "warning" : "info",
          title: "MIGUEL · Acciones urgentes",
          description: responseText,
          fields: fields.length ? fields : [{ label: "Últimas 24 horas", value: "Sin acciones registradas" }],
          footer: "Historial de solo lectura · Los detalles privados de incidentes se mantienen ocultos.",
        };
        commandKey = "founder_acciones";
      }
    }
  } else {
    return fail("Comando desconocido. Usa /miguel help.", 400);
  }

  const botMessage = await publishBotMessage(channelId, commandKey, responseText, metadata);
  if (!botMessage) return fail("No se pudo publicar la respuesta de MIGUEL.", 503);

  return NextResponse.json(
    { success: true, message: botMessage },
    { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}
