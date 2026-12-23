"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MonedaImg } from "@/components/game/clanes/ui";
import { Ico } from "./iconos";
import styles from "./cajas.module.css";

export type PremioCaja = { id: string; nombre: string; tipo: string; valor: number; rareza: "comun" | "rara" | "epica" | "legendaria"; prob?: number };
type CajaInfo = { id: string; nombre: string; precio: number; premios: PremioCaja[] };
type Datos = {
  disponible: boolean;
  cajas?: CajaInfo[];
  boosts?: { tipo: string; restantes: number }[];
  racha?: number;
  mejor?: number;
  monedas_hoy?: number;
  tope_hoy?: number;
};

const ETIQUETA_BOOST: Record<string, string> = {
  escudo_racha: "Escudos de racha",
  x2_monedas: "Monedas x2",
  impulso_racha: "Impulso de racha",
  iman_monedas: "Imán de monedas",
  tope_ampliado: "Tope ampliado",
};
const AYUDA_BOOST: Record<string, string> = {
  escudo_racha: "Una derrota no rompe tu racha (gasta 1 escudo).",
  x2_monedas: "Las monedas de tus próximas partidas valen el doble.",
  impulso_racha: "Cada victoria suma 2 a tu racha.",
  iman_monedas: "+3 monedas extra por partida.",
  tope_ampliado: "Hoy ganas hasta 100 monedas por partidas en vez de 60.",
};
const ICONO: Record<string, string> = { escudo_racha: "escudo", x2_monedas: "mas", impulso_racha: "grafica", iman_monedas: "objetivo", tope_ampliado: "reloj" };

const ITEM = 128; // ancho de cada carta de la ruleta (px, incluye hueco)
const TOTAL = 44;
const GANADOR = 36;

async function pedir<T>(url: string, cuerpo?: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(url, cuerpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : { cache: "no-store" });
    return { ok: r.ok, data: await r.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: { error: "Sin conexión." } as T & { error?: string } };
  }
}

function Carta({ p }: { p: Pick<PremioCaja, "nombre" | "tipo" | "valor" | "rareza"> }) {
  return (
    <div className={styles.carta} data-rareza={p.rareza}>
      <span className={styles.cartaIco}>{p.tipo === "monedas" ? <MonedaImg size={34} /> : <Ico n={ICONO[p.tipo] ?? "cofre"} size={30} />}</span>
      <b>{p.nombre}</b>
    </div>
  );
}

export function Cajas({ saldo, onSaldo, onCerrar, avisar }: { saldo: number | null; onSaldo: (n: number) => void; onCerrar: () => void; avisar: (tono: "ok" | "error" | "info", t: string) => void }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [fase, setFase] = useState<"quieta" | "comprando" | "girando" | "premio">("quieta");
  const [tira, setTira] = useState<PremioCaja[]>([]);
  const [premio, setPremio] = useState<PremioCaja | null>(null);
  const [desplazar, setDesplazar] = useState(0);
  const ventana = useRef<HTMLDivElement>(null);
  const temporizador = useRef<number | null>(null);

  const cargar = useCallback(async () => {
    const r = await pedir<Datos>("/api/el-dorado/duelos/cajas");
    setDatos(r.ok ? r.data : { disponible: false });
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => { window.clearTimeout(t); if (temporizador.current) window.clearTimeout(temporizador.current); };
  }, [cargar]);

  const caja = datos?.cajas?.[0];
  const premiosOrdenados = useMemo(() => caja?.premios ?? [], [caja]);

  const abrir = async () => {
    if (!caja || fase !== "quieta") return;
    if (saldo !== null && saldo < caja.precio) { avisar("error", "No te alcanzan las monedas para esta caja."); return; }
    setFase("comprando");
    const r = await pedir<{ premio?: PremioCaja; saldo?: number }>("/api/el-dorado/duelos/cajas", { caja: caja.id });
    if (!r.ok || !r.data.premio) { avisar("error", r.data.error ?? "No se pudo abrir la caja."); setFase("quieta"); return; }
    const ganado = r.data.premio;
    // La tira se arma con los premios reales de la caja (más probables salen más veces) y el premio que decidió el servidor cae bajo la aguja.
    const pesos = premiosOrdenados.flatMap((p) => Array.from({ length: Math.max(1, Math.round((p.prob ?? 5) / 3)) }, () => p));
    const nueva = Array.from({ length: TOTAL }, (_, i) => (i === GANADOR ? ganado : pesos[Math.floor(Math.random() * pesos.length)]));
    const ancho = ventana.current?.clientWidth ?? 640;
    const azar = (Math.random() - 0.5) * (ITEM - 40);
    setTira(nueva);
    setDesplazar(0);
    setPremio(ganado);
    setFase("girando");
    const meta = GANADOR * ITEM + ITEM / 2 - ancho / 2 + azar;
    const reducir = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => setDesplazar(meta)));
    temporizador.current = window.setTimeout(() => {
      setFase("premio");
      if (typeof r.data.saldo === "number") onSaldo(r.data.saldo);
      void cargar();
    }, reducir ? 400 : 6200);
  };

  const otra = () => { setFase("quieta"); setPremio(null); setTira([]); setDesplazar(0); };

  return (
    <div className={styles.velo} role="dialog" aria-modal="true" aria-label="Cajas" onClick={(e) => { if (e.target === e.currentTarget && fase !== "girando" && fase !== "comprando") onCerrar(); }}>
      <div className={styles.panel}>
        <header className={styles.cab}>
          <div><h2>{caja?.nombre ?? "Cajas"}</h2><p>Potenciadores para tus partidas de Duelos</p></div>
          <span className={styles.saldo}><MonedaImg size={22} />{saldo === null ? "—" : saldo.toLocaleString("es-CO")}</span>
          <button type="button" className={styles.cerrar} onClick={onCerrar} aria-label="Cerrar" disabled={fase === "girando" || fase === "comprando"}><Ico n="cerrar" size={20} /></button>
        </header>

        {datos && !datos.disponible && <p className={styles.nota}>Las cajas llegan en cuanto se active su base de datos. Todavía no se pueden comprar.</p>}

        {caja && (
          <>
            <div className={styles.ruleta} ref={ventana} data-fase={fase}>
              <i className={styles.aguja} aria-hidden="true" />
              {fase === "quieta" || fase === "comprando" ? (
                <div className={styles.reposo}>
                  <span className={styles.arca}><Ico n="cofre" size={64} /></span>
                  <b>{fase === "comprando" ? "Abriendo…" : "Elige tu suerte"}</b>
                </div>
              ) : (
                <div className={styles.tira} style={{ transform: `translateX(${-desplazar}px)` }}>
                  {tira.map((p, i) => <Carta key={i} p={p} />)}
                </div>
              )}
              {fase === "premio" && premio && (
                <div className={styles.reveal} data-rareza={premio.rareza}>
                  <span className={styles.destello} aria-hidden="true" />
                  <Carta p={premio} />
                  <h3>{premio.nombre}</h3>
                  <p>{premio.tipo === "monedas" ? "Ya está en tu saldo." : AYUDA_BOOST[premio.tipo]}</p>
                  <button type="button" className={styles.botonVerde} onClick={otra}>Genial</button>
                </div>
              )}
            </div>

            <div className={styles.acciones}>
              <button type="button" className={styles.botonVerde} onClick={() => void abrir()} disabled={fase !== "quieta" || (saldo !== null && saldo < caja.precio)}>
                Abrir caja <span className={styles.precio}>{caja.precio} <MonedaImg size={20} /></span>
              </button>
              <small>Hoy llevas {datos?.monedas_hoy ?? 0}/{datos?.tope_hoy ?? 60} monedas por partidas.</small>
            </div>

            <div className={styles.dos}>
              <section>
                <h3>Tus potenciadores</h3>
                <ul className={styles.boosts}>
                  {(datos?.boosts ?? []).length === 0 && <li className={styles.vacio}>Aún no tienes. Abre una caja para conseguir uno.</li>}
                  {(datos?.boosts ?? []).map((b) => (
                    <li key={b.tipo}><Ico n={ICONO[b.tipo] ?? "cofre"} size={20} /><span><b>{ETIQUETA_BOOST[b.tipo] ?? b.tipo}</b><small>{AYUDA_BOOST[b.tipo]}</small></span><em>{b.restantes}</em></li>
                  ))}
                </ul>
                <p className={styles.racha}>Racha actual: <b>{datos?.racha ?? 0}</b> · Mejor: <b>{datos?.mejor ?? 0}</b></p>
              </section>
              <section>
                <h3>Qué puede salir</h3>
                <ul className={styles.probs}>
                  {premiosOrdenados.map((p) => <li key={p.id} data-rareza={p.rareza}><span>{p.nombre}</span><em>{p.prob}%</em></li>)}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
