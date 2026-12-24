"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/game/clanes/clanes.module.css";
import { ETAPAS, H, W, drawFortaleza, etapaVisualDe, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";
import { Celebracion, Icono, MonedaImg, Ilustracion, type Mejora, type NombreIlustracion } from "@/components/game/clanes/ui";
import { radioBase } from "@/lib/game/clanes/mundo/territorio";

export const ESTRUCTURA: Record<string, string> = { murallas: "Murallas", torres: "Torres", porton: "Portón", salon: "Salón del trono", cuartel: "Cuartel", herreria: "Herrería", biblioteca: "Biblioteca", establos: "Establos", almacen: "Almacén", jardines: "Jardines", estandartes: "Estandartes", vigia: "Torre de vigía" };
/** Lo que cada estructura hace crecer en la fortaleza (se ve en el dibujo y en el mapa). */
const EFECTO: Record<string, string> = {
  murallas: "Valla de madera → muro de piedra → almenas más altas, sin duplicar murallas", torres: "Desbloquea 2 y luego 4 torres de esquina; mejora su acabado sin apilarlas", porton: "Madera → refuerzos → hierro → rastrillo → doble portón fortificado", salon: "Casa comunal → edificio señorial → gran salón del reino",
  cuartel: "Cuartel modular con ampliaciones, zona de entrenamiento y estandartes", herreria: "Herrería real con forja, zona de trabajo y materiales visibles", biblioteca: "Casa de estudio → biblioteca del reino con iluminación y anexos", establos: "Establo → caballerizas ampliadas y zona de carros",
  almacen: "Almacén → bodega comercial con barriles y cajas", jardines: "Pozo, parterres, setos, faroles y jardines ornamentales", estandartes: "Más banderas con tu escudo", vigia: "Torre de vigía al fondo",
};
const ESTRUCTURAS = Object.keys(ESTRUCTURA);

type Estructuras = Record<string, { nivel: number; lista: boolean; mejora_hasta: string | null }>;
type Costos = Record<string, { honor: number; materiales: Record<string, number>; minutos: number; nivel: number }>;
type ClanBase = { nivel: number; etapa: number; color: string; estandarte: string; emblema: string; honor_disponible: number; honor_total: number };

export function sumaNiveles(e: Estructuras | undefined) {
  return e ? Object.values(e).reduce((s, x) => s + x.nivel, 0) : 0;
}

/** La fortaleza dibujada en vivo: crece sola con cada mejora (más edificios, banderas, braseros y arbustos en el patio). */
export function FortalezaVista({ clan, estructuras, pulso }: { clan: Pick<ClanBase, "etapa" | "color" | "estandarte" | "emblema">; estructuras: Estructuras; pulso: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // El renderizador trabaja con los 40 niveles reales: comprimirlos a 0–5 impedía desbloquear muros, puertas y edificios.
  const niveles = useMemo(() => Object.fromEntries(Object.entries(estructuras).map(([k, v]) => [k, Math.max(0, Math.min(40, v.nivel))])), [estructuras]);
  const suma = sumaNiveles(estructuras);
  const etapaVisual = etapaVisualDe(niveles);
  useEffect(() => {
    let raf = 0;
    let alive = true;
    let ult = 0;
    void loadFortalezaAssets().then((a) => {
      const loop = (t: number) => {
        if (!alive || !ref.current) return;
        raf = window.requestAnimationFrame(loop);
        if (t - ult < 50) return; // 20 cuadros por segundo bastan para una escena de pixel art
        ult = t;
        const context = ref.current.getContext("2d");
        if (context) drawFortaleza(context, a, { etapa: etapaVisual, color: clan.color, estandarte: clan.estandarte, emblema: clan.emblema, niveles, suma }, t);
      };
      raf = window.requestAnimationFrame(loop);
    }).catch(() => {
      if (!alive || !ref.current) return;
      const context = ref.current.getContext("2d");
      if (!context) return;
      context.fillStyle = "#496d37";
      context.fillRect(0, 0, W, H);
      context.fillStyle = "#f4e2b6";
      context.font = "bold 16px system-ui";
      context.textAlign = "center";
      context.fillText("No se pudo cargar el arte de la fortaleza", W / 2, H / 2);
    });
    return () => { alive = false; window.cancelAnimationFrame(raf); };
  }, [etapaVisual, clan.color, clan.estandarte, clan.emblema, niveles, suma]);
  return <canvas key={pulso} ref={ref} width={W} height={H} className={`${styles.fortaleza} ${pulso ? styles.fortalezaPulso : ""}`} role="img" aria-label={`Fortaleza: ${ETAPAS[etapaVisual - 1]}`} />;
}

function Pips({ nivel }: { nivel: number }) {
  return (
    <span className={styles.pips} role="img" aria-label={`Nivel ${nivel} de 40`}>
      <span className={styles.pipsRelleno} style={{ width: `${(nivel / 40) * 100}%` }} />
      {[8, 16, 24, 32].map((m) => <i key={m} style={{ left: `${(m / 40) * 100}%` }} />)}
    </span>
  );
}

const MAT: Record<string, string> = { madera: "Madera", piedra: "Piedra", hierro: "Hierro", oro: "Oro" };

export default function FortalezaPantalla({ clan, estructuras, costos, puedeMejorar, onMejorar, coins, lotes, modoAdmin = false }: {
  clan: ClanBase;
  estructuras: Estructuras;
  costos: Costos | undefined;
  puedeMejorar: boolean;
  onMejorar: (clave: string) => Promise<boolean>;
  coins: number | null;
  lotes: number;
  /** Lo decide el servidor (perfil admin). La interfaz solo lo muestra; no abre nada por sí sola. */
  modoAdmin?: boolean;
}) {
  const [trabajando, setTrabajando] = useState<Set<string>>(() => new Set());
  const [mejora, setMejora] = useState<Mejora | null>(null);
  const [pulso, setPulso] = useState(0);
  const suma = sumaNiveles(estructuras);
  const etapaVisual = etapaVisualDe(Object.fromEntries(Object.entries(estructuras).map(([k, v]) => [k, v.nivel])));
  const enObra = ESTRUCTURAS.filter((k) => estructuras[k] && !estructuras[k].lista).length;
  const cerrar = useCallback(() => setMejora(null), []);

  const mejorar = async (k: string) => {
    if (trabajando.has(k) || (!modoAdmin && trabajando.size > 0)) return;
    const antes = estructuras[k]?.nivel ?? 0;
    setTrabajando((actual) => new Set(actual).add(k));
    let ok = false;
    try {
      ok = await onMejorar(k);
    } finally {
      setTrabajando((actual) => {
        const siguiente = new Set(actual);
        siguiente.delete(k);
        return siguiente;
      });
    }
    if (ok) {
      setPulso((p) => p + 1);
      setMejora({ clave: k, nombre: ESTRUCTURA[k], nivel: antes + 1, antes });
    }
  };

  const nivelBase = Math.max(1, clan.nivel);
  const sig = !modoAdmin && clan.nivel < 40 ? 50 * nivelBase * nivelBase : null;
  const prev = clan.nivel < 1 ? 0 : 50 * (clan.nivel - 1) * (clan.nivel - 1);
  const avance = sig ? Math.max(0, Math.min(1, (clan.honor_total - prev) / (sig - prev))) : 1;

  return (
    <section className={styles.fortPantalla}>
      <div className={styles.fortEscena}>
        <div className={styles.fortCielo} aria-hidden="true" />
        <FortalezaVista clan={clan} estructuras={estructuras} pulso={pulso} />
        <div className={styles.fortCinta}>
          <span className={styles.fortEtapa}>{ETAPAS[etapaVisual - 1]}</span>
          <span className={styles.fortNivel}>Nivel {clan.nivel}</span>
          {modoAdmin && <span className={styles.fortNivel}>Modo de pruebas</span>}
        </div>
      </div>

      <ul className={styles.fortChips}>
        <li><Icono n="honor" size={18} /><span>Honor disponible</span><b>{clan.honor_disponible.toLocaleString("es-CO")}</b></li>
        <li><Icono n="fortaleza" size={18} /><span>Niveles construidos</span><b>{suma}</b></li>
        <li><Icono n="arbol" size={18} /><span>Territorio</span><b>{radioBase(clan.nivel) * 2} m{lotes ? ` +${lotes}` : ""}</b></li>
        {enObra > 0 && <li data-obra><Icono n="herreria" size={18} /><span>En obra</span><b>{enObra}</b></li>}
        {coins != null && <li><MonedaImg size={20} /><span>Saldo</span><b>{coins.toLocaleString("es-CO")}</b></li>}
      </ul>

      {modoAdmin ? (
        <div className={styles.fortProgreso}>
          <span>Modo de pruebas: el nivel del clan permanece en 0; el honor se usa para probar el coste de las mejoras.</span>
          <span className={styles.barra}><span style={{ width: "0%" }} /></span>
        </div>
      ) : (
        <div className={styles.fortProgreso}>
          <span>{sig ? `Nivel ${clan.nivel + 1} del clan: ${sig.toLocaleString("es-CO")} de honor histórico` : "Tu clan llegó al nivel máximo"}</span>
          <span className={styles.barra}><span style={{ width: `${avance * 100}%` }} /></span>
        </div>
      )}

      <ul className={styles.mejoras}>
        {ESTRUCTURAS.map((k) => {
          const e = estructuras[k];
          const nivel = e?.nivel ?? 0;
          const costo = costos?.[`${k}:${nivel + 1}`];
          const obra = !modoAdmin && Boolean(e && !e.lista);
          const bajoNivel = !modoAdmin && Boolean(costo && costo.nivel > clan.nivel);
          const faltaHonor = costo ? Math.max(0, costo.honor - clan.honor_disponible) : 0;
          const bloqueada = obra || bajoNivel || faltaHonor > 0;
          const motivo = obra ? "Construyéndose…" : bajoNivel ? `Pide clan nivel ${costo!.nivel}` : faltaHonor > 0 ? `Faltan ${faltaHonor.toLocaleString("es-CO")} de honor` : null;
          return (
            <li key={k} className={styles.mejora} data-obra={obra || undefined} data-max={nivel >= 40 || undefined} data-trabajando={trabajando.has(k) || undefined}>
              <div className={styles.mejoraIcono}><Ilustracion n={k as NombreIlustracion} size={50} /><em>{nivel}</em></div>
              <div className={styles.mejoraCuerpo}>
                <h3>{ESTRUCTURA[k]}</h3>
                <p>{EFECTO[k]}</p>
                <Pips nivel={nivel} />
                {costo ? (
                  <div className={styles.costos}>
                    <span className={styles.costo} data-falta={faltaHonor > 0 || undefined}><Icono n="honor" size={14} />{costo.honor.toLocaleString("es-CO")}</span>
                    {modoAdmin
                      ? <span className={styles.costo}>Materiales gratis</span>
                      : Object.entries(costo.materiales).map(([m, n]) => <span key={m} className={styles.costo}>{n} {MAT[m] ?? m}</span>)}
                    {costo.minutos > 0 && !modoAdmin && <span className={styles.costo}><Icono n="historial" size={14} />{costo.minutos} min</span>}
                    {modoAdmin && <span className={styles.costo}><Icono n="historial" size={14} />0 segundos</span>}
                  </div>
                ) : nivel >= 40 ? <p className={styles.maxTag}>Nivel máximo</p> : null}
              </div>
              {costo && puedeMejorar && (
                <div className={styles.mejoraAccion}>
                  <button type="button" className={styles.btnMejorar} disabled={bloqueada || trabajando.has(k) || (!modoAdmin && trabajando.size > 0)} onClick={() => void mejorar(k)}
                    aria-label={`Mejorar ${ESTRUCTURA[k]} al nivel ${nivel + 1}`}>
                    {trabajando.has(k) ? <span className={styles.spinner} aria-hidden="true" /> : null}
                    <span className={styles.mejorarTxt}><b>{trabajando.has(k) ? "Mejorando" : "Mejorar"}</b>{trabajando.has(k) ? null : <i>a nivel {nivel + 1}</i>}</span>
                  </button>
                  {motivo && <small>{motivo}</small>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {mejora && <Celebracion mejora={mejora} cerrar={cerrar} />}
    </section>
  );
}
