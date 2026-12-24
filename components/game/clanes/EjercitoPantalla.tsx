"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "@/components/game/clanes/clanes.module.css";
import SpriteTropa from "@/components/game/clanes/SpriteTropa";
import { MonedaImg } from "@/components/game/clanes/ui";
import { DESTINOS, DESTINO_NOMBRE, UNIDADES, UNIDAD_POR_ID, capacidadEjercito, segundosEntrenamiento, type Destino } from "@/lib/game/clanes/ejercito";

type Grupo = { unidad: string; destino: Destino; nivel: number; entrenando: boolean; cantidad: number; xp: number; desde: number; hasta: number };
type Estado = { cuartel: number; tropas: Grupo[]; ahora: number };

const fmt = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`);

async function pedir<T>(body?: Record<string, unknown>): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch("/api/el-dorado/clanes/ejercito", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T & { error?: string } };
}

export default function EjercitoPantalla({ puede, coins, onCoins, avisar, onMapaTropas }: {
  puede: boolean;
  coins: number | null;
  onCoins: (n: number) => void;
  avisar: (t: "ok" | "error", msg: string, sub?: string) => void;
  onMapaTropas?: (grupos: { unidad: string; cantidad: number; nivel: number }[]) => void;
}) {
  const [est, setEst] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cant, setCant] = useState<Record<string, number>>({});
  const [hacia, setHacia] = useState<Record<string, Destino>>({});
  const [ocupado, setOcupado] = useState(false);
  const enVuelo = useRef(false);
  /** Identificador de la compra en curso: si el envío se repite (doble clic, reintento), la base no cobra otra vez. */
  const idem = useRef<{ clave: string; id: string } | null>(null);
  const [offset, setOffset] = useState(0);
  const [ahora, setAhora] = useState(() => Math.floor(Date.now() / 1000));

  const cargar = useCallback(async () => {
    const r = await pedir<Estado>();
    if (!r.ok) return setError(r.data.error ?? "No se pudo cargar el ejército.");
    setError(null);
    setEst(r.data);
    setOffset(r.data.ahora - Math.floor(Date.now() / 1000));
  }, []);
  useEffect(() => { const t = window.setTimeout(() => void cargar(), 0); return () => window.clearTimeout(t); }, [cargar]);
  // Mantiene el mapa sincronizado con las tropas listas que tienen destino de patrulla.
  useEffect(() => {
    onMapaTropas?.((est?.tropas ?? [])
      .filter((g) => g.destino === "patrulla" && !g.entrenando && g.cantidad > 0)
      .map((g) => ({ unidad: g.unidad, cantidad: g.cantidad, nivel: g.nivel })));
  }, [est, onMapaTropas]);
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(t);
  }, []);
  const ahoraSrv = ahora + offset;

  // Cuando termina un entrenamiento, se vuelve a leer para que pasen a "disponibles".
  const proximo = est?.tropas.filter((g) => g.entrenando).reduce((m, g) => Math.min(m, g.hasta), Infinity) ?? Infinity;
  useEffect(() => {
    if (proximo === Infinity) return;
    const ms = Math.max(1500, (proximo - ahoraSrv + 1) * 1000);
    const t = window.setTimeout(() => void cargar(), ms);
    return () => window.clearTimeout(t);
  }, [proximo, cargar]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className={styles.error}>{error}</p>;
  if (!est) return <p>Cargando ejército…</p>;

  const cuartel = est.cuartel;
  const cap = capacidadEjercito(cuartel);
  const total = est.tropas.reduce((s, g) => s + g.cantidad, 0);
  const entrenandoTotal = est.tropas.filter((g) => g.entrenando).reduce((s, g) => s + g.cantidad, 0);

  const reclutar = async (id: string) => {
    if (enVuelo.current) return;
    const u = UNIDAD_POR_ID.get(id)!;
    const n = cant[id] ?? 1;
    enVuelo.current = true;
    setOcupado(true);
    const clave = `${id}:${n}`;
    if (!idem.current || idem.current.clave !== clave) idem.current = { clave, id: crypto.randomUUID() };
    const r = await pedir<{ coins?: number; repetido?: boolean }>({ accion: "reclutar", unidad: id, cantidad: n, idem: idem.current.id });
    if (r.ok) {
      idem.current = null;
      if (typeof r.data.coins === "number") onCoins(r.data.coins);
      avisar("ok", `${n} ${u.nombre}${n > 1 ? "s" : ""} en entrenamiento.`);
      await cargar();
    } else avisar("error", r.data.error ?? "No se pudo reclutar.");
    enVuelo.current = false;
    setOcupado(false);
  };
  const mover = async (id: string, cantidad: number) => {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setOcupado(true);
    const destino = hacia[id] ?? "defensa";
    const r = await pedir<{ movidos?: number }>({ accion: "asignar", unidad: id, cantidad, hacia: destino });
    if (r.ok) { avisar("ok", `${r.data.movidos ?? cantidad} soldado(s) → ${DESTINO_NOMBRE[destino]}.`); await cargar(); } else avisar("error", r.data.error ?? "No se pudo mover.");
    enVuelo.current = false;
    setOcupado(false);
  };

  return (
    <section className={styles.ejercito} aria-label="Ejército del clan">
      <div className={styles.ejercitoResumen}>
        <div>
          <p className={styles.fichaKicker}>Cuartel nivel {cuartel}</p>
          <h2>{total} de {cap} soldados</h2>
          <div className={styles.barra} role="progressbar" aria-valuenow={total} aria-valuemin={0} aria-valuemax={cap}><i style={{ width: `${Math.min(100, (total / cap) * 100)}%` }} /></div>
          <p className={styles.fichaNota}>{entrenandoTotal ? `${entrenandoTotal} entrenando. ` : ""}Mejorar el cuartel aumenta la capacidad, reduce los tiempos de entrenamiento y desbloquea unidades superiores.</p>
        </div>
        {coins != null && <span className={styles.saldo} title="Tu saldo"><MonedaImg size={20} />{coins.toLocaleString("es-CO")}</span>}
      </div>
      {cuartel < 1 && <p className={styles.fichaAviso}>Tu cuartel todavía no tiene nivel suficiente. Mejóralo en Fortaleza para reclutar.</p>}
      {!puede && <p className={styles.fichaAviso}>Solo el líder o un colíder pueden reclutar y asignar tropas. Tú puedes ver el ejército.</p>}

      <ul className={styles.tropas}>
        {UNIDADES.map((u) => {
          const mias = est.tropas.filter((g) => g.unidad === u.id);
          const listos = mias.filter((g) => !g.entrenando);
          const entren = mias.filter((g) => g.entrenando);
          const cantidadTotal = mias.reduce((s, g) => s + g.cantidad, 0);
          const bloqueada = cuartel < u.cuartel;
          const n = cant[u.id] ?? 1;
          const segs = segundosEntrenamiento(u, cuartel);
          const costo = u.costo * n;
          const sinSaldo = coins != null && coins < costo;
          const lleno = total + n > cap;
          const motivo = bloqueada ? `Requiere cuartel nivel ${u.cuartel}` : lleno ? "Ejército al máximo de capacidad" : sinSaldo ? `Te faltan ${(costo - (coins ?? 0)).toLocaleString("es-CO")} PeakCoins` : !puede ? "Solo líder o colíder" : "";
          const nivelMax = Math.max(1, ...mias.map((g) => g.nivel));
          const xp = mias.reduce((s, g) => s + g.xp, 0);
          return (
            <li key={u.id} className={styles.tropa} data-bloqueada={bloqueada || undefined}>
              <SpriteTropa u={u} size={104} entrenando={bloqueada} />
              <div className={styles.tropaDatos}>
                <h3>{u.nombre} <small>{cantidadTotal ? `×${cantidadTotal}` : ""}</small></h3>
                <p className={styles.fichaNota}>{u.rol}</p>
                <dl className={styles.tropaStats}>
                  <div><dt>Nivel</dt><dd>{nivelMax}</dd></div><div><dt>Daño</dt><dd>{u.dano}</dd></div><div><dt>Salud</dt><dd>{u.salud}</dd></div>
                  <div><dt>Velocidad</dt><dd>{u.velocidad.toFixed(1)}</dd></div><div><dt>Experiencia</dt><dd>{xp}</dd></div><div><dt>Costo</dt><dd><MonedaImg size={14} /> {u.costo.toLocaleString("es-CO")}</dd></div>
                </dl>
                {mias.length > 0 && (
                  <p className={styles.fichaNota}>
                    {DESTINOS.map((d) => { const c = listos.filter((g) => g.destino === d).reduce((s, g) => s + g.cantidad, 0); return c ? `${DESTINO_NOMBRE[d]}: ${c}` : null; }).filter(Boolean).join(" · ")}
                  </p>
                )}
                {entren.map((g, i) => {
                  const pct = Math.max(0, Math.min(100, ((ahoraSrv - g.desde) / Math.max(1, g.hasta - g.desde)) * 100));
                  return (
                    <div key={i} className={styles.entrena}>
                      <span>Entrenando ×{g.cantidad} · faltan {fmt(Math.max(0, g.hasta - ahoraSrv))}</span>
                      <div className={styles.barra} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
                {listos.length > 0 && puede && (
                  <div className={styles.asignar}>
                    <select aria-label={`Destino de ${u.nombre}`} value={hacia[u.id] ?? "defensa"} onChange={(e) => setHacia((h) => ({ ...h, [u.id]: e.target.value as Destino }))}>
                      {DESTINOS.map((d) => <option key={d} value={d}>{DESTINO_NOMBRE[d]}</option>)}
                    </select>
                    <button type="button" className={styles.btn} disabled={ocupado} onClick={() => void mover(u.id, listos.filter((g) => g.destino !== (hacia[u.id] ?? "defensa")).reduce((s, g) => s + g.cantidad, 0) || 1)}>Mover todos</button>
                  </div>
                )}
                <div className={styles.reclutar}>
                  <div role="group" aria-label="Cantidad">
                    {[1, 5, 10].map((q) => <button key={q} type="button" className={styles.cant} aria-pressed={n === q} onClick={() => setCant((c) => ({ ...c, [u.id]: q }))}>{q}</button>)}
                  </div>
                  <button type="button" className={styles.btnGold} disabled={Boolean(motivo) || ocupado} onClick={() => void reclutar(u.id)}>
                    {ocupado ? "Reclutando…" : `Reclutar · ${costo.toLocaleString("es-CO")}`}
                  </button>
                </div>
                <p className={styles.fichaNota}>{motivo || `Entrenamiento: ${fmt(segs)}.`}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
