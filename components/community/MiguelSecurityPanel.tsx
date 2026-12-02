"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Activity, CheckCircle2, RefreshCw, ShieldCheck, X } from "lucide-react";
import styles from "./MiguelSecurityPanel.module.css";
import { supabase } from "@/lib/supabase/browser";

type MiguelIncident = {
  id: string;
  incident_key: "join_raid" | "admin_change_burst";
  severity: "medium" | "high";
  status: "active" | "resolved" | "expired";
  observed_count: number;
  threshold_count: number;
  window_seconds: number;
  started_at: string;
  last_signal_at: string;
  expires_at: string;
  evidence?: Record<string, unknown>;
};

type MiguelUrgentAction = {
  id: string;
  target_user_id: string | null;
  account_name: string;
  category: string;
  action_key: string;
  duration_minutes: number | null;
  expires_at: string | null;
  created_at: string;
  is_active: boolean;
};

type MiguelAdminHold = {
  user_id: string;
  account_name: string;
  event_count: number;
  detected_at: string;
  expires_at: string;
};

type MiguelSecurityStatus = {
  guardian: "miguel";
  raid_protection_active: boolean;
  active_incident: MiguelIncident | null;
  active_admin_change_incident?: MiguelIncident | null;
  active_admin_holds?: MiguelAdminHold[];
  admin_change_alert_active?: boolean;
  admin_change_threshold?: number;
  admin_change_window_seconds?: number;
  admin_change_alert_minutes?: number;
  new_accounts_last_10_minutes: number;
  urgent_actions_last_24_hours?: number;
  recent_urgent_actions?: MiguelUrgentAction[];
  urgent_timeout_first_minutes?: number;
  urgent_timeout_repeat_minutes?: number;
  join_raid_threshold: number;
  join_raid_window_seconds: number;
  containment_minutes: number;
  new_account_age_minutes: number;
  automatically_bans_members: false;
};

function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remaining = safe % 60;
  const hours = Math.floor(minutes / 60);
  const minutePart = minutes % 60;
  if (hours > 0) return hours + " h " + String(minutePart).padStart(2, "0") + " min";
  if (minutes > 0) return minutes + " min " + String(remaining).padStart(2, "0") + " s";
  return remaining + " s";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  });
}

export default function MiguelSecurityPanel() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<MiguelSecurityStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resolution, setResolution] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [urgentResolution, setUrgentResolution] = useState("");
  const [resolvingUrgentUserId, setResolvingUrgentUserId] = useState<string | null>(null);
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaSetup, setMfaSetup] = useState<{ factorId: string; qrCode: string; secret: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaNotice, setMfaNotice] = useState("");

  const refresh = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/community/miguel/security", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Cache-Control": "no-store" },
      });
      const payload = await response.json().catch(() => null) as {
        security?: MiguelSecurityStatus;
        error?: string;
      } | null;
      if (!response.ok || !payload?.security) {
        throw new Error(payload?.error ?? "No se pudo consultar el centro de seguridad.");
      }
      setStatus(payload.security);
    } catch (cause) {
      // A failed refresh invalidates the previous snapshot: never display stale
      // "normal" status as though the security controls were just verified.
      setStatus(null);
      setError(cause instanceof Error ? cause.message : "No se pudo consultar el centro de seguridad.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshMfa = useCallback(async () => {
    setMfaLoading(true);
    setMfaError("");
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      const enabled = data.totp.some((factor) => factor.status === "verified");
      setMfaEnabled(enabled);
      if (enabled) {
        setMfaSetup(null);
        setMfaCode("");
      }
    } catch {
      setMfaEnabled(null);
      setMfaError("No se pudo comprobar el segundo factor de esta cuenta.");
    } finally {
      setMfaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void refreshMfa();
  }, [open, refreshMfa]);

  async function beginMfaEnrollment() {
    if (mfaBusy) return;
    setMfaBusy(true);
    setMfaError("");
    setMfaNotice("");
    try {
      const { data: existingFactors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      const staleUnverifiedFactors = existingFactors.totp.filter((factor) => factor.status === "unverified");
      for (const factor of staleUnverifiedFactors) {
        const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (removeError) throw removeError;
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "PeakScore Founder",
      });
      if (error) throw error;
      if (!data?.id || !data.totp?.qr_code || !data.totp?.secret) {
        throw new Error("No se pudo generar el código QR de configuración.");
      }
      setMfaSetup({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setMfaCode("");
      setMfaNotice("Escanea el código con tu aplicación autenticadora y escribe el código de seis dígitos.");
    } catch (cause) {
      setMfaError(cause instanceof Error
        ? cause.message.slice(0, 220)
        : "No se pudo iniciar la configuración de seguridad.");
    } finally {
      setMfaBusy(false);
    }
  }

  async function verifyMfaEnrollment() {
    const code = mfaCode.replace(/\\D/g, "").slice(0, 6);
    if (!mfaSetup || code.length !== 6 || mfaBusy) return;
    setMfaBusy(true);
    setMfaError("");
    setMfaNotice("");
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: mfaSetup.factorId,
      });
      if (challengeError || !challenge?.id) {
        throw challengeError ?? new Error("No se pudo crear el desafío de verificación.");
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaSetup.factorId,
        challengeId: challenge.id,
        code,
      });
      if (verifyError) throw verifyError;

      await supabase.auth.refreshSession();
      const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      setMfaEnabled(assurance?.currentLevel === "aal2");
      setMfaSetup(null);
      setMfaCode("");
      setMfaNotice(assurance?.currentLevel === "aal2"
        ? "Segundo factor verificado. Esta sesión ya alcanzó el nivel AAL2."
        : "Segundo factor verificado. La sesión se actualizará con el nuevo nivel de seguridad.");
      await refreshMfa();
    } catch (cause) {
      setMfaError(cause instanceof Error
        ? cause.message.slice(0, 220)
        : "El código no se pudo verificar. Comprueba la hora de tu dispositivo e inténtalo otra vez.");
    } finally {
      setMfaBusy(false);
    }
  }

  // Defer the first request until after mount; the callback can update React state
  // without scheduling a synchronous cascading render inside the effect body.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => void refresh());
    return () => window.cancelAnimationFrame(frame);
  }, [refresh]);

  // Poll only while the security center is open; a closed dashboard should be idle.
  useEffect(() => {
    if (!open) return;
    const interval = window.setInterval(() => void refresh(true), 30_000);
    const focus = () => void refresh(true);
    window.addEventListener("focus", focus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", focus);
    };
  }, [open, refresh]);

  const activeIncidents = useMemo(
    () => [status?.active_incident, status?.active_admin_change_incident]
      .filter((entry): entry is MiguelIncident => entry !== null && entry !== undefined),
    [status?.active_incident, status?.active_admin_change_incident],
  );
  const activeUrgentAction = status?.recent_urgent_actions?.some((action) => action.is_active) ?? false;
  const activeAdminHoldCount = status?.active_admin_holds?.length ?? 0;
  const hasActiveSecurityAction = activeIncidents.length > 0 || activeUrgentAction || activeAdminHoldCount > 0;
  const incident = activeIncidents.find((entry) => entry.id === selectedIncidentId)
    ?? activeIncidents[0]
    ?? null;
  const isRaidIncident = incident?.incident_key === "join_raid";
  const remainingSeconds = useMemo(() => {
    if (!incident?.expires_at) return 0;
    return Math.max(0, Math.ceil((Date.parse(incident.expires_at) - clockNow) / 1000));
  }, [clockNow, incident?.expires_at]);

  useEffect(() => {
    if (!open || activeIncidents.length === 0) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, activeIncidents]);

  function closePanel() {
    setOpen(false);
    setMfaSetup(null);
    setMfaCode("");
    setMfaError("");
    setMfaNotice("");
  }

  async function resolveIncident() {
    if (!incident || resolution.trim().length < 3 || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/community/miguel/security", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resolve",
          incident_id: incident.id,
          reason: resolution.trim(),
        }),
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo resolver el incidente.");
      setResolution("");
      setNotice("Incidente resuelto y registrado en la auditoría.");
      await refresh(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo resolver el incidente.");
    } finally {
      setSaving(false);
    }
  }

  async function resolveUrgentHold(targetUserId: string) {
    const reason = urgentResolution.trim();
    if (!targetUserId || reason.length < 3 || resolvingUrgentUserId) return;

    setResolvingUrgentUserId(targetUserId);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/community/miguel/security", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resolve_urgent_hold",
          target_user_id: targetUserId,
          reason,
        }),
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo levantar la contención.");
      setUrgentResolution("");
      setNotice("Contención urgente levantada por el Founder y registrada en la auditoría.");
      await refresh(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo levantar la contención.");
    } finally {
      setResolvingUrgentUserId(null);
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => { setOpen(true); setNotice(""); void refresh(true); }}
        aria-label="Abrir centro de seguridad de Miguel"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="MIGUEL · Centro de seguridad"
      >
        <ShieldCheck size={18} strokeWidth={2}/>
        {hasActiveSecurityAction && (
          <span className={styles.alertDot} aria-label="Incidente activo"/>
        )}
      </button>

      {open && (
        <div className={styles.backdrop} onMouseDown={(event) => {
          if (event.target === event.currentTarget) closePanel();
        }}>
          <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="miguel-security-title">
            <header className={styles.header}>
              <div className={styles.headerMark}><ShieldCheck size={19}/></div>
              <div className={styles.headerCopy}>
                <span className={styles.eyebrow}>PEAKSCORE · SEGURIDAD</span>
                <h2 id="miguel-security-title">MIGUEL</h2>
                <p>Centro de respuesta a incidentes</p>
              </div>
              <button type="button" className={styles.iconButton} onClick={closePanel} aria-label="Cerrar">
                <X size={18}/>
              </button>
            </header>

            <div className={styles.body}>
              {loading && !status ? (
                <div className={styles.loading}><RefreshCw size={17} className={styles.spin}/> Consultando defensas…</div>
              ) : !status ? (
                <div className={styles.activeStatus} role="alert">
                  <span className={styles.statusIcon}><Activity size={17}/></span>
                  <div>
                    <strong>ESTADO NO VERIFICADO</strong>
                    <p>{error || "No se pudo confirmar que Miguel esté operativo. Sus defensas no deben darse por activas."}</p>
                  </div>
                  <button type="button" className={styles.refreshButton} onClick={() => void refresh(true)} disabled={refreshing} aria-label="Reintentar consulta">
                    <RefreshCw size={15} className={refreshing ? styles.spin : ""}/>
                  </button>
                </div>
              ) : (
                <>
                  <div className={hasActiveSecurityAction ? styles.activeStatus : styles.normalStatus}>
                    <span className={styles.statusIcon}>{hasActiveSecurityAction ? <Activity size={17}/> : <CheckCircle2 size={17}/>}</span>
                    <div>
                      <strong>{hasActiveSecurityAction ? "ACCIÓN DE SEGURIDAD ACTIVA" : "VIGILANCIA NORMAL"}</strong>
                      <p>{activeIncidents.length > 0
                        ? activeIncidents.length > 1 ? "Hay varios incidentes que requieren revisión" : "Miguel mantiene una alerta de seguridad activa"
                        : activeUrgentAction
                          ? "Miguel mantiene una contención urgente y reversible en curso."
                          : activeAdminHoldCount > 0
                            ? "Miguel mantiene pausadas operaciones administrativas sensibles."
                            : "No hay incidentes ni contenciones de seguridad activos."}</p>
                    </div>
                    <button type="button" className={styles.refreshButton} onClick={() => void refresh(true)} disabled={refreshing} aria-label="Actualizar estado">
                      <RefreshCw size={15} className={refreshing ? styles.spin : ""}/>
                    </button>
                  </div>

                  {incident ? (
                    <>
                      {activeIncidents.length > 1 && (
                        <div className={styles.incidentChoices} aria-label="Incidentes activos">
                          {activeIncidents.map((entry) => (
                            <button
                              key={entry.id}
                              type="button"
                              className={entry.id === incident.id ? styles.incidentChoiceActive : styles.incidentChoice}
                              aria-pressed={entry.id === incident.id}
                              onClick={() => { setSelectedIncidentId(entry.id); setResolution(""); setNotice(""); }}
                            >
                              {entry.incident_key === "join_raid" ? "Ráfaga de altas" : "Cambios administrativos"}
                              <span>{entry.observed_count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className={styles.incidentHeading}>
                        <span className={styles.incidentLabel}>DETECCIÓN · {isRaidIncident ? "ACCESO" : "ADMINISTRACIÓN"}</span>
                        <h3>{isRaidIncident ? "Posible ataque de incorporación" : "Actividad administrativa inusual"}</h3>
                        <p>{isRaidIncident
                          ? "Se registró una concentración inusual de cuentas recién creadas."
                          : "Se detectó una secuencia acelerada de cambios administrativos sensibles que requiere revisión del Founder."}</p>
                      </div>
                      <div className={styles.metrics}>
                        <div className={styles.metric}>
                          <strong>{incident.observed_count}</strong>
                          <span>{isRaidIncident ? "CUENTAS NUEVAS" : "CAMBIOS SENSIBLES"}</span>
                        </div>
                        <div className={styles.metric}>
                          <strong>{formatDuration(incident.window_seconds)}</strong>
                          <span>VENTANA OBSERVADA</span>
                        </div>
                        <div className={styles.metric}>
                          <strong>{formatDuration(remainingSeconds)}</strong>
                          <span>{isRaidIncident ? "PROTECCIÓN RESTANTE" : "ALERTA RESTANTE"}</span>
                        </div>
                      </div>
                      <div className={styles.details}>
                        <div><span>Umbral</span><strong>{incident.threshold_count} {isRaidIncident ? "cuentas nuevas" : "operaciones administrativas"}</strong></div>
                        <div><span>Detección</span><strong>{formatDate(incident.started_at)}</strong></div>
                        <div><span>Finalización automática</span><strong>{formatDate(incident.expires_at)}</strong></div>
                        <div><span>Alcance</span><strong>{isRaidIncident
                          ? "Cuentas creadas hace menos de " + (status?.new_account_age_minutes ?? 20) + " minutos"
                          : "Alerta privada para el Founder; no revierte operaciones"}</strong></div>
                      </div>
                      <div className={styles.policyNote}>
                        {isRaidIncident
                          ? "La medida limita temporalmente mensajes, comentarios y reacciones de cuentas recién creadas. Los miembros establecidos pueden seguir participando. No se ejecutan expulsiones ni baneos."
                          : "Miguel no bloquea cuentas, no revierte cambios y no sanciona administradores. Agrupa operaciones sensibles del mismo actor para que el Founder revise la auditoría privada. Las acciones automáticas de Rafael se excluyen del conteo."}
                      </div>
                      {!isRaidIncident && (status?.active_admin_holds?.length ?? 0) > 0 && (
                        <div className={styles.adminHolds}>
                          <div className={styles.adminHoldsHeader}>
                            <strong>Administradores en pausa</strong>
                            <span>{status?.active_admin_holds?.length}</span>
                          </div>
                          {status?.active_admin_holds?.map((hold) => (
                            <div key={hold.user_id} className={styles.adminHoldRow}>
                              <div>
                                <strong>{hold.account_name}</strong>
                                <small>{hold.event_count} operaciones · Detectado {formatDate(hold.detected_at)}</small>
                              </div>
                              <span>Vence {formatDate(hold.expires_at)}</span>
                            </div>
                          ))}
                          <p>Solo se bloquearon las operaciones administrativas sensibles de estas cuentas. El chat y las aulas siguen disponibles.</p>
                        </div>
                      )}
                      <div className={styles.resolve}>
                        <label htmlFor="miguel-resolution">Nota de resolución del Founder</label>
                        <textarea
                          id="miguel-resolution"
                          value={resolution}
                          onChange={(event) => setResolution(event.target.value.slice(0, 500))}
                          rows={3}
                          maxLength={500}
                          placeholder="Describe qué revisaste y por qué se cierra el incidente…"
                        />
                        <div className={styles.resolveFooter}>
                          <span>{resolution.trim().length}/500 · Mínimo 3 caracteres</span>
                          <button type="button" onClick={() => void resolveIncident()} disabled={saving || resolution.trim().length < 3}>
                            {saving ? "Guardando…" : "Resolver incidente"}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={styles.normalHeading}>
                        <h3>La comunidad está bajo vigilancia</h3>
                        <p>Miguel observa altas de cuentas recientes. Si detecta una ráfaga fuera de lo habitual, activa una contención limitada y avisa al Founder.</p>
                      </div>
                      <div className={styles.metrics}>
                        <div className={styles.metric}>
                          <strong>{status?.new_accounts_last_10_minutes ?? 0}</strong>
                          <span>ALTAS · ÚLTIMOS 10 MIN</span>
                        </div>
                        <div className={styles.metric}>
                          <strong>{status?.join_raid_threshold ?? 8}</strong>
                          <span>UMBRAL DE ALERTA</span>
                        </div>
                        <div className={styles.metric}>
                          <strong>{formatDuration(status?.join_raid_window_seconds ?? 120)}</strong>
                          <span>VENTANA DE DETECCIÓN</span>
                        </div>
                      </div>
                      <div className={styles.policyNote}>
                        La detección utiliza identificadores de cuenta y marcas de tiempo. No guarda IP, correo, agente de usuario ni contenido de mensajes para detectar la ráfaga.
                      </div>
                    </>
                  )}

                  <section className={styles.urgentActions} aria-labelledby="miguel-urgent-actions-title">
                    <div className={styles.urgentActionsHeader}>
                      <div>
                        <span className={styles.incidentLabel}>RESPUESTA AUTOMÁTICA</span>
                        <h3 id="miguel-urgent-actions-title">Acciones urgentes · últimas 24 h</h3>
                      </div>
                      <strong>{status?.urgent_actions_last_24_hours ?? 0}</strong>
                    </div>
                    <p className={styles.urgentPolicy}>
                      Una amenaza explícita o un número/dato de contacto privado bloqueado por KÉRUV genera una contención automática de {status?.urgent_timeout_first_minutes ?? 60} minutos. Si se repite en 30 días, sube a {Math.round((status?.urgent_timeout_repeat_minutes ?? 1440) / 60)} horas. Solo afecta PeakScore Community; PreICFES queda libre. No hay baneos ni expulsiones automáticas.
                    </p>
                    {(status?.recent_urgent_actions?.length ?? 0) > 0 ? (
                      <>
                        {status?.recent_urgent_actions?.some((action) => action.is_active) && (
                          <div className={styles.urgentResolution}>
                            <label htmlFor="miguel-urgent-resolution">Motivo para levantar una contención</label>
                            <textarea
                              id="miguel-urgent-resolution"
                              rows={2}
                              maxLength={500}
                              value={urgentResolution}
                              onChange={(event) => setUrgentResolution(event.target.value.slice(0, 500))}
                              placeholder="Explica qué revisaste y por qué se restaura el acceso…"
                            />
                            <span>{urgentResolution.trim().length}/500 · Mínimo 3 caracteres</span>
                          </div>
                        )}
                        <div className={styles.urgentList}>
                          {status?.recent_urgent_actions?.map((action) => (
                            <div key={action.id} className={styles.urgentRow}>
                              <div className={styles.urgentIdentity}>
                                <strong>{action.account_name}</strong>
                                <span>{action.category === "private_information" ? "Dato de contacto privado" : "Amenaza de seguridad"} · {action.duration_minutes === 1440 ? "24 horas" : "60 minutos"}</span>
                                <small>{action.is_active && action.expires_at
                                  ? "Activa hasta " + formatDate(action.expires_at)
                                  : "Finalizada · " + formatDate(action.created_at)}</small>
                              </div>
                              {action.is_active && action.target_user_id && (
                                <button
                                  type="button"
                                  className={styles.urgentRelease}
                                  onClick={() => void resolveUrgentHold(action.target_user_id!)}
                                  disabled={urgentResolution.trim().length < 3 || resolvingUrgentUserId !== null}
                                >
                                  {resolvingUrgentUserId === action.target_user_id ? "Levantando…" : "Levantar"}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className={styles.urgentEmpty}>No se han ejecutado contenciones urgentes en las últimas 24 horas.</p>
                    )}
                  </section>
                  <footer className={styles.footer}>
                    <span>{incident
                      ? isRaidIncident
                        ? "CONTENCIÓN AUTOMÁTICA · " + (status?.containment_minutes ?? 15) + " MIN"
                        : "ALERTA ADMINISTRATIVA · " + (status?.admin_change_alert_minutes ?? 15) + " MIN"
                      : "UMBRAL DE ALTAS · 8 / 2 MIN"}</span>
                    <span>SIN BANEOS AUTOMÁTICOS</span>
                  </footer>
                </>
              )}
              <section className={styles.mfaCard} aria-label="Seguridad de la cuenta Founder">
                <div className={styles.mfaHeader}>
                  <div>
                    <span className={styles.eyebrow}>CUENTA FOUNDER</span>
                    <strong>Autenticación en dos pasos</strong>
                    <p>Protege el acceso administrativo con una app autenticadora TOTP.</p>
                  </div>
                  <span className={mfaEnabled === true
                    ? styles.mfaBadgeActive
                    : mfaEnabled === false
                      ? styles.mfaBadgePending
                      : styles.mfaBadgeUnknown}>
                    {mfaLoading ? "COMPROBANDO" : mfaEnabled === true ? "ACTIVADA" : mfaEnabled === false ? "PENDIENTE" : "SIN VERIFICAR"}
                  </span>
                </div>

                {mfaEnabled ? (
                  <p className={styles.mfaSuccess}>Hay un factor TOTP verificado en esta cuenta. La verificación MFA se realiza directamente con Supabase Auth.</p>
                ) : mfaSetup ? (
                  <div className={styles.mfaSetup}>
                    <Image className={styles.mfaQr} src={mfaSetup.qrCode} alt="Código QR de configuración de autenticación TOTP" width={176} height={176} unoptimized/>
                    <p>Escanéalo con Google Authenticator, Microsoft Authenticator, 1Password u otra app TOTP.</p>
                    <label className={styles.mfaSecretLabel} htmlFor="miguel-founder-totp-secret">Clave manual de configuración</label>
                    <code className={styles.mfaSecret} id="miguel-founder-totp-secret">{mfaSetup.secret}</code>
                    <label className={styles.mfaSecretLabel} htmlFor="miguel-founder-totp-code">Código de seis dígitos</label>
                    <input
                      className={styles.mfaCode}
                      id="miguel-founder-totp-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(event) => setMfaCode(event.target.value.replace(/\\D/g, "").slice(0, 6))}
                      placeholder="000000"
                    />
                    <button
                      type="button"
                      className={styles.mfaButton}
                      onClick={() => void verifyMfaEnrollment()}
                      disabled={mfaBusy || mfaCode.replace(/\\D/g, "").length !== 6}
                    >
                      {mfaBusy ? "Verificando…" : "Verificar y activar"}
                    </button>
                    <p className={styles.mfaFootnote}>La clave solo se muestra durante esta configuración. Guárdala en un gestor seguro; no la compartas ni la envíes por chat. Supabase no entrega códigos de recuperación: configura un segundo TOTP en otro dispositivo o guarda una copia segura antes de depender de este factor.</p>
                  </div>
                ) : (
                  <div className={styles.mfaActions}>
                    <p>{mfaEnabled === null
                      ? "No se pudo confirmar el estado MFA. No lo consideres protegido hasta verificarlo."
                      : "La cuenta administrativa no tiene un factor TOTP verificado. Actívalo antes de exigir AAL2 en las operaciones de Founder."}</p>
                    <button
                      type="button"
                      className={styles.mfaButton}
                      onClick={() => void beginMfaEnrollment()}
                      disabled={mfaBusy || mfaLoading || mfaEnabled === null}
                    >
                      {mfaBusy ? "Preparando…" : "Activar autenticación de dos pasos"}
                    </button>
                  </div>
                )}
                {mfaError && <p className={styles.mfaError} role="alert">{mfaError}</p>}
                {mfaNotice && <p className={styles.mfaSuccess} role="status">{mfaNotice}</p>}
              </section>
              {error && status && <p className={styles.error} role="alert">{error}</p>}
              {notice && <p className={styles.notice} role="status">{notice}</p>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
