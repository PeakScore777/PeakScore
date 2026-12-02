"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, Clock3, RefreshCw, ShieldCheck, X } from "lucide-react";
import styles from "./MiguelSecurityPanel.module.css";

type MiguelIncident = {
  id: string;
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

type MiguelSecurityStatus = {
  guardian: "miguel";
  raid_protection_active: boolean;
  active_incident: MiguelIncident | null;
  new_accounts_last_10_minutes: number;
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
      setError(cause instanceof Error ? cause.message : "No se pudo consultar el centro de seguridad.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fetch once so the Founder can see the alert indicator without opening the panel.
  useEffect(() => {
    void refresh();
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

  useEffect(() => {
    if (!open || !status?.active_incident) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, status?.active_incident?.expires_at]);

  const incident = status?.active_incident ?? null;
  const remainingSeconds = useMemo(() => {
    if (!incident?.expires_at) return 0;
    return Math.max(0, Math.ceil((Date.parse(incident.expires_at) - clockNow) / 1000));
  }, [clockNow, incident?.expires_at]);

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
        {status?.raid_protection_active && <span className={styles.alertDot} aria-label="Incidente activo"/>}
      </button>

      {open && (
        <div className={styles.backdrop} onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}>
          <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="miguel-security-title">
            <header className={styles.header}>
              <div className={styles.headerMark}><ShieldCheck size={19}/></div>
              <div className={styles.headerCopy}>
                <span className={styles.eyebrow}>PEAKSCORE · SEGURIDAD</span>
                <h2 id="miguel-security-title">MIGUEL</h2>
                <p>Centro de respuesta a incidentes</p>
              </div>
              <button type="button" className={styles.iconButton} onClick={() => setOpen(false)} aria-label="Cerrar">
                <X size={18}/>
              </button>
            </header>

            <div className={styles.body}>
              {loading && !status ? (
                <div className={styles.loading}><RefreshCw size={17} className={styles.spin}/> Consultando defensas…</div>
              ) : (
                <>
                  <div className={incident ? styles.activeStatus : styles.normalStatus}>
                    <span className={styles.statusIcon}>{incident ? <Activity size={17}/> : <CheckCircle2 size={17}/>}</span>
                    <div>
                      <strong>{incident ? "INCIDENTE ACTIVO" : "VIGILANCIA NORMAL"}</strong>
                      <p>{incident ? "Protección temporal de cuentas nuevas" : "No hay incidentes de incorporación activos"}</p>
                    </div>
                    <button type="button" className={styles.refreshButton} onClick={() => void refresh(true)} disabled={refreshing} aria-label="Actualizar estado">
                      <RefreshCw size={15} className={refreshing ? styles.spin : ""}/>
                    </button>
                  </div>

                  {incident ? (
                    <>
                      <div className={styles.incidentHeading}>
                        <span className={styles.incidentLabel}>DETECCIÓN</span>
                        <h3>Posible ataque de incorporación</h3>
                        <p>Se registró una concentración inusual de cuentas recién creadas.</p>
                      </div>
                      <div className={styles.metrics}>
                        <div className={styles.metric}>
                          <strong>{incident.observed_count}</strong>
                          <span>CUENTAS NUEVAS</span>
                        </div>
                        <div className={styles.metric}>
                          <strong>{formatDuration(incident.window_seconds)}</strong>
                          <span>VENTANA OBSERVADA</span>
                        </div>
                        <div className={styles.metric}>
                          <strong>{formatDuration(remainingSeconds)}</strong>
                          <span>PROTECCIÓN RESTANTE</span>
                        </div>
                      </div>
                      <div className={styles.details}>
                        <div><span>Umbral</span><strong>{incident.threshold_count} cuentas nuevas</strong></div>
                        <div><span>Contención iniciada</span><strong>{formatDate(incident.started_at)}</strong></div>
                        <div><span>Finalización automática</span><strong>{formatDate(incident.expires_at)}</strong></div>
                        <div><span>Alcance</span><strong>Cuentas creadas hace menos de {status?.new_account_age_minutes ?? 20} minutos</strong></div>
                      </div>
                      <div className={styles.policyNote}>
                        La medida limita temporalmente mensajes, comentarios y reacciones de cuentas recién creadas. Los miembros establecidos pueden seguir participando. No se ejecutan expulsiones ni baneos.
                      </div>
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

                  <footer className={styles.footer}>
                    <span>CONTENCIÓN AUTOMÁTICA · {status?.containment_minutes ?? 15} MIN</span>
                    <span>SIN BANEOS AUTOMÁTICOS</span>
                  </footer>
                </>
              )}
              {error && <p className={styles.error} role="alert">{error}</p>}
              {notice && <p className={styles.notice} role="status">{notice}</p>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
