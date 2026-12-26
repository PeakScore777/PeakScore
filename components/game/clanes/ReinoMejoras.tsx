"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "@/components/game/clanes/reino.module.css";
import { dibujarEscenaReino, npcEn, rejillaReino } from "@/components/game/clanes/reino-escena";
import { loadFortalezaAssets, type FortalezaAssets } from "@/components/game/clanes/fortaleza";
import { BARRIOS_MAX, DETALLES_POR_LOTE, capitalDe, direccionSugerida, limiteDetalles } from "@/lib/game/clanes/capital";
import { Ilustracion, type NombreIlustracion } from "@/components/game/clanes/ui";
import { PRECIO_PARCELA } from "@/lib/game/clanes/mundo/territorio";
import { ESTRUCTURAS_REINO, GRUPOS, NIVEL_MAX, esHito, hitoActual, proximoHito, type Info } from "@/lib/game/clanes/reino";

type Estructuras = Record<string, { nivel: number; lista: boolean; mejora_hasta: string | null }>;
type Costos = Record<string, { honor: number; materiales: Record<string, number>; minutos: number; nivel: number }>;
type ClanBase = { nivel: number; etapa: number; color: string; estandarte: string; emblema: string; honor_disponible: number; honor_total: number };

const MAT: Record<string, string> = { madera: "Madera", piedra: "Piedra", hierro: "Hierro", oro: "Oro" };
const fmt = (n: number) => n.toLocaleString("es-CO");
const CONFETI = Array.from({ length: 34 }, (_, i) => ({
  a: (i / 34) * 360 + ((i * 29) % 11),
  d: 120 + ((i * 47) % 130),
  c: ["#ffc61a", "#ff5f4a", "#2fd47a", "#ffffff", "#ff9a1f"][i % 5],
  t: 0.9 + ((i * 13) % 8) / 10,
  w: 7 + ((i * 7) % 7),
}));

/** Número que sube o baja contando, como el contador de monedas de un tycoon. */
function useContador(valor: number) {
  const [visto, setVisto] = useState(valor);
  const ref = useRef(valor);
  useEffect(() => {
    const desde = ref.current;
    if (desde === valor) return;
    const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const paso = (t: number) => {
      const k = quieto ? 1 : Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(desde + (valor - desde) * e);
      ref.current = v;
      setVisto(v);
      if (k < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return visto;
}

function restante(hasta: string | null, ahora: number) {
  if (!hasta) return 0;
  return Math.max(0, Math.ceil((new Date(hasta).getTime() - ahora) / 1000));
}
function reloj(seg: number) {
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), x = seg % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m}:${String(x).padStart(2, "0")}`;
}

/** El reino dibujado en vivo, al doble de resolución para que el pixel art se vea nítido en pantallas grandes. */
/** Resolución del lienzo: 2 px por píxel de escena en el reino base; las capitales ampliadas por parcelas se reducen para no pasar de ~2600 px de ancho. */
const ESC_MAX = 2, ANCHO_MAX_PX = 2600;
type Charla = { id: string; nombre: string; oficio: string; texto: string; x: number; y: number };
type PlazaMundo = { x: number; y: number };
function EscenaReino({ clan, niveles, lotes, destello, plaza }: { clan: Pick<ClanBase, "etapa" | "color" | "estandarte" | "emblema" | "nivel">; niveles: Record<string, number>; lotes: number | number[]; destello: number; plaza?: PlazaMundo }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const datos = useRef({ clan, niveles, lotes, plaza, elegido: null as string | null });
  const [charla, setCharla] = useState<Charla | null>(null);
  // 6.0: el reino ocupa la rejilla real del territorio (núcleo + parcelas compradas): el lienzo tiene ese tamaño y se traslada su origen.
  const rej = rejillaReino(niveles, lotes, { plaza, nivelClan: clan.nivel });
  const RW = rej.x1 - rej.x0, RH = rej.y1 - rej.y0, esc = Math.min(ESC_MAX, ANCHO_MAX_PX / RW);
  useEffect(() => { datos.current = { ...datos.current, clan, niveles, lotes, plaza }; }, [clan, niveles, lotes, plaza]);
  useEffect(() => { datos.current.elegido = charla?.id ?? null; }, [charla]);
  useEffect(() => {
    if (!charla) return;
    const id = window.setTimeout(() => setCharla(null), 4500);
    return () => window.clearTimeout(id);
  }, [charla]);
  useEffect(() => {
    let raf = 0, vivo = true, ult = 0;
    let assets: FortalezaAssets | null = null;
    const bucle = (t: number) => {
      if (!vivo) return;
      raf = requestAnimationFrame(bucle);
      const c = ref.current;
      if (!c || !assets || t - ult < 45) return;
      ult = t;
      const g = c.getContext("2d");
      if (!g) return;
      const { clan: k, niveles: n, lotes: l, plaza: pz, elegido } = datos.current;
      const r = rejillaReino(n, l, { plaza: pz, nivelClan: k.nivel });
      const e = Math.min(ESC_MAX, ANCHO_MAX_PX / (r.x1 - r.x0));
      g.setTransform(e, 0, 0, e, -r.x0 * e, -r.y0 * e);
      g.imageSmoothingEnabled = false;
      dibujarEscenaReino(g, assets, { etapa: k.etapa, color: k.color, estandarte: k.estandarte, emblema: k.emblema, niveles: n }, t, { lotes: l, elegido, plaza: pz, nivelClan: k.nivel });
    };
    void loadFortalezaAssets().then((a) => { assets = a; });
    raf = requestAnimationFrame(bucle);
    return () => { vivo = false; cancelAnimationFrame(raf); };
  }, []);
  const tocar = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const x = rej.x0 + ((ev.clientX - r.left) / r.width) * RW, y = rej.y0 + ((ev.clientY - r.top) / r.height) * RH;
    const hit = npcEn(niveles, lotes, x, y, performance.now(), { plaza, nivelClan: clan.nivel });
    setCharla(hit ? { id: hit.npc.id, nombre: hit.npc.nombre, oficio: hit.npc.oficio, texto: hit.texto, x: (hit.x - rej.x0) / RW, y: (hit.y - rej.y0) / RH } : null);
  };
  return (
    <div className={s.marcoLienzo}>
      <canvas key={destello} ref={ref} width={Math.round(RW * esc)} height={Math.round(RH * esc)} onPointerDown={tocar} style={{ aspectRatio: `${RW} / ${RH}` }}
        className={`${s.lienzo} ${destello ? s.lienzoDestello : ""}`} role="img" aria-label="Tu capital, tal como está ahora. Toca a un habitante para ver qué hace." />
      {charla && (
        <div className={s.charla} style={{ left: `${charla.x * 100}%`, top: `${charla.y * 100}%` }} role="status">
          <b>{charla.nombre}</b><small>{charla.oficio}</small><span>{charla.texto}</span>
        </div>
      )}
    </div>
  );
}

function Segmentos({ nivel, info }: { nivel: number; info: Info }) {
  const marcas = new Set(info.hitos.map((h) => h.n));
  return (
    <span className={s.segmentos} role="img" aria-label={`Nivel ${nivel} de ${NIVEL_MAX}`}>
      {Array.from({ length: NIVEL_MAX }, (_, i) => (
        <i key={i} data-on={i < nivel || undefined} data-marca={marcas.has(i + 1) || undefined} />
      ))}
    </span>
  );
}

type Subida = { clave: string; nombre: string; antes: number; nivel: number; hito: string | null };

export default function ReinoMejoras({ clan, estructuras, costos, puedeMejorar, onMejorar, onRefrescar, modoAdmin = false, lotes = 0, lotesIds, plaza, onIrAlMapa }: {
  clan: ClanBase;
  /** Parcelas compradas en el mapa: cada una abre un barrio fuera de la muralla (hasta 6). */
  lotes?: number;
  /** Ids de las parcelas compradas: deciden hacia dónde crece la muralla. */
  lotesIds?: number[];
  /** Plaza del clan en el mundo (decide dónde caen las parcelas respecto de la ciudad). */
  plaza?: { x: number; y: number };
  estructuras: Estructuras;
  costos: Costos | undefined;
  puedeMejorar: boolean;
  onMejorar: (clave: string) => Promise<boolean>;
  onRefrescar?: () => void;
  /** Lo decide el servidor (perfil admin). La interfaz solo lo muestra. */
  modoAdmin?: boolean;
  /** Lleva al mapa, donde se compran las parcelas. */
  onIrAlMapa?: () => void;
}) {
  const [trabajando, setTrabajando] = useState<Set<string>>(() => new Set());
  const [subida, setSubida] = useState<Subida | null>(null);
  const [destello, setDestello] = useState(0);
  const [flotan, setFlotan] = useState<{ id: number; clave: string }[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());
  // Guarda con cuántas parcelas se cerró el aviso: al comprar terreno deja de coincidir y vuelve a poder mostrarse.
  const [cerradoCon, setCerradoCon] = useState<number | null>(null);
  const honor = useContador(clan.honor_disponible);
  const niveles = useMemo(() => Object.fromEntries(ESTRUCTURAS_REINO.map((i) => [i.clave, Math.max(0, Math.min(NIVEL_MAX, estructuras[i.clave]?.nivel ?? 0))])), [estructuras]);
  const suma = ESTRUCTURAS_REINO.reduce((a, i) => a + niveles[i.clave], 0);
  const total = ESTRUCTURAS_REINO.length * NIVEL_MAX;
  const cap = capitalDe(niveles, lotesIds ?? lotes, { plaza, nivelClan: clan.nivel });
  // El reino solo tiene sitio para cierto nivel por edificio: cada parcela comprada abre DETALLES_POR_LOTE niveles más.
  const topeTerreno = limiteDetalles(lotes);
  const sinTerreno = (k: string) => lotes < BARRIOS_MAX && niveles[k] >= topeTerreno;
  const llenoAlgo = lotes < BARRIOS_MAX && ESTRUCTURAS_REINO.some((i) => sinTerreno(i.clave));
  const avisoCerrado = cerradoCon === lotes;
  const enObra = ESTRUCTURAS_REINO.filter((i) => estructuras[i.clave] && !estructuras[i.clave].lista && !modoAdmin).length;

  // Reloj de las obras: sube cada segundo solo si hay alguna en marcha y avisa al panel cuando termina.
  const hayObras = enObra > 0;
  const refrescar = useRef(onRefrescar);
  useEffect(() => { refrescar.current = onRefrescar; }, [onRefrescar]);
  useEffect(() => {
    if (!hayObras) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setAhora(t);
      const termino = ESTRUCTURAS_REINO.some((i) => { const e = estructuras[i.clave]; return e && !e.lista && e.mejora_hasta && new Date(e.mejora_hasta).getTime() <= t; });
      if (termino) refrescar.current?.();
    }, 1000);
    return () => window.clearInterval(id);
  }, [hayObras, estructuras]);

  const cerrar = useCallback(() => setSubida(null), []);
  useEffect(() => {
    if (!subida) return;
    const t = window.setTimeout(cerrar, subida.hito ? 4600 : 2600);
    return () => window.clearTimeout(t);
  }, [subida, cerrar]);

  const mejorar = async (k: string, info: Info) => {
    if (trabajando.has(k)) return;
    if (sinTerreno(k)) { setCerradoCon(null); return; }
    const antes = niveles[k];
    setTrabajando((a) => new Set(a).add(k));
    let ok = false;
    try { ok = await onMejorar(k); } finally { setTrabajando((a) => { const n = new Set(a); n.delete(k); return n; }); }
    if (!ok) return;
    const nivel = antes + 1;
    setDestello((d) => d + 1);
    const id = Date.now();
    setFlotan((f) => [...f, { id, clave: k }]);
    window.setTimeout(() => setFlotan((f) => f.filter((x) => x.id !== id)), 1300);
    const hito = esHito(k, nivel) ? info.hitos.find((h) => h.n === nivel)?.texto ?? null : null;
    setSubida({ clave: k, nombre: info.nombre, antes, nivel, hito });
  };

  const nivelBase = Math.max(1, clan.nivel);
  const sig = !modoAdmin && clan.nivel < NIVEL_MAX ? 50 * nivelBase * nivelBase : null;
  const prev = clan.nivel < 1 ? 0 : 50 * (clan.nivel - 1) * (clan.nivel - 1);
  const avance = sig ? Math.max(0, Math.min(1, (clan.honor_total - prev) / (sig - prev))) : 1;

  return (
    <section className={s.reino}>
      <div className={s.escena}>
        <EscenaReino clan={clan} niveles={niveles} lotes={lotesIds ?? lotes} destello={destello} plaza={plaza} />
        <div className={s.hud}>
          <div className={s.pildora} data-tono="oro" aria-label={`Honor disponible: ${fmt(clan.honor_disponible)}`}>
            <span className={s.pildoraIco} aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="#fff" stroke="#12332b" strokeWidth="2" strokeLinejoin="round" /></svg></span>
            <span className={s.pildoraTxt}><small>Honor</small><b>{fmt(honor)}</b></span>
          </div>
          <div className={s.pildora} data-tono="verde">
            <span className={s.pildoraTxt}><small>Reino</small><b>{suma}<i>/{total}</i></b></span>
          </div>
          <div className={s.pildora}><span className={s.pildoraTxt}><small>Era</small><b className={s.era}>{cap.nombreEra}</b></span></div>
          <div className={s.pildora}><span className={s.pildoraTxt}><small>Habitantes</small><b>{cap.npcs.length}</b></span></div>
          <div className={s.pildora}><span className={s.pildoraTxt}><small>Barrios</small><b>{cap.barrios}<i>/{BARRIOS_MAX}</i></b></span></div>
          {modoAdmin && <div className={s.pildora} data-tono="coral"><span className={s.pildoraTxt}><small>Modo de pruebas</small><b>Sin esperas</b></span></div>}
        </div>
        {llenoAlgo && !avisoCerrado && (
          <div className={s.aviso} data-lleno="" role="status">
            <button type="button" className={s.avisoX} onClick={() => setCerradoCon(lotes)} aria-label="Cerrar aviso">×</button>
            <b>Tu reino necesita más territorio</b>
            <span>Tu ciudad está creciendo. Compra una nueva parcela para continuar desarrollando esta construcción.</span>
            <span>Cada parcela abre {DETALLES_POR_LOTE} niveles más por edificio (hoy hasta el nivel {topeTerreno}) · {PRECIO_PARCELA} PeakCoins{direccionSugerida(lotesIds ?? lotes) ? ` · conviene comprar al ${direccionSugerida(lotesIds ?? lotes)}` : ""}</span>
            {onIrAlMapa && <button type="button" onClick={onIrAlMapa}>Comprar terreno en el mapa</button>}
          </div>
        )}
        {flotan.map((f) => <span key={f.id} className={s.mas} aria-hidden="true">+1 {ESTRUCTURAS_REINO.find((i) => i.clave === f.clave)?.nombre}</span>)}
        <div className={s.cinta}>
          <div className={s.cintaTxt}>
            <span>{modoAdmin ? "Modo de pruebas: el nivel del clan no sube; el honor se descuenta igual." : sig ? `Clan nivel ${clan.nivel}. Siguiente: ${fmt(sig)} de honor histórico.` : "Tu clan llegó al nivel máximo."}</span>
            {enObra > 0 && <b>{enObra} en obra</b>}
          </div>
          <div className={s.cintaTxt}>
            <span>{cap.barrios < BARRIOS_MAX ? `Cada parcela abre un barrio fuera de la muralla y espacio para más mejoras (${cap.barrios} de ${BARRIOS_MAX}).` : "Todos los barrios de las afueras están abiertos."} Toca a un habitante para ver qué hace.</span>
          </div>
          <span className={s.barra}><span style={{ width: `${avance * 100}%` }} /></span>
        </div>
      </div>

      <div className={s.lista}>
        {GRUPOS.map((gr) => (
          <div key={gr.id} className={s.grupo} data-g={gr.id}>
            <h2 className={s.grupoTitulo}><span className={s.grupoTira} aria-hidden="true" />{gr.titulo}<small>{gr.detalle}</small></h2>
            <ul className={s.tarjetas}>
              {ESTRUCTURAS_REINO.filter((i) => i.grupo === gr.id).map((info) => {
                const k = info.clave;
                const e = estructuras[k];
                const nivel = niveles[k];
                const costo = costos?.[`${k}:${nivel + 1}`];
                const maximo = nivel >= NIVEL_MAX;
                const obra = !modoAdmin && Boolean(e && !e.lista);
                const seg = obra ? restante(e?.mejora_hasta ?? null, ahora) : 0;
                const bajoNivel = !modoAdmin && Boolean(costo && costo.nivel > clan.nivel);
                const faltaHonor = costo ? Math.max(0, costo.honor - clan.honor_disponible) : 0;
                const ocupado = trabajando.has(k);
                const falta = sinTerreno(k);
                const motivo = !puedeMejorar ? "Solo líder y colíderes" : obra ? `En obra${seg > 0 ? `: ${reloj(seg)}` : "…"}` : bajoNivel ? `Pide clan nivel ${costo!.nivel}` : faltaHonor > 0 ? `Faltan ${fmt(faltaHonor)} de honor` : falta ? "Sin espacio: compra terreno" : null;
                const prox = proximoHito(k, nivel);
                const actual = hitoActual(k, nivel);
                return (
                  <li key={k} className={s.tarjeta} data-g={gr.id} data-max={maximo || undefined} data-obra={obra || undefined} data-ocupado={ocupado || undefined}>
                    <div className={s.ico}>
                      <Ilustracion n={k as NombreIlustracion} size={52} />
                      <em>{nivel}</em>
                    </div>
                    <div className={s.cuerpo}>
                      <div className={s.fila}>
                        <h3>{info.nombre}</h3>
                        <span className={s.nv}>Nv {nivel}<i>/{NIVEL_MAX}</i></span>
                      </div>
                      <Segmentos nivel={nivel} info={info} />
                      <p className={s.desbloqueo}>
                        {maximo
                          ? <><b>Nivel máximo.</b> {actual?.texto}</>
                          : prox
                            ? <>En el nivel <b>{prox.n}</b>: {prox.texto}</>
                            : actual ? <>Mejora a fondo: {actual.texto}</> : info.corto}
                      </p>
                      {costo && !maximo && (
                        <div className={s.costos}>
                          <span className={s.chip} data-tono="oro" data-falta={faltaHonor > 0 || undefined}>{fmt(costo.honor)} honor</span>
                          {modoAdmin
                            ? <span className={s.chip} data-tono="verde">Materiales gratis</span>
                            : Object.entries(costo.materiales).map(([m, n]) => <span key={m} className={s.chip} data-tono="mat">{n} {MAT[m] ?? m}</span>)}
                          <span className={s.chip} data-tono="gris">{modoAdmin ? "0 s" : costo.minutos > 0 ? `${costo.minutos} min` : "Al instante"}</span>
                        </div>
                      )}
                    </div>
                    <div className={s.accion}>
                      {maximo ? (
                        <span className={s.maxSello}>MÁX.</span>
                      ) : costo && puedeMejorar ? (
                        <>
                          <button type="button" className={s.comprar} data-estado={motivo ? "bloqueado" : ocupado ? "ocupado" : "listo"} disabled={Boolean(motivo && !falta) || ocupado}
                            onClick={() => void mejorar(k, info)} aria-label={`Mejorar ${info.nombre} al nivel ${nivel + 1}`}>
                            {ocupado ? <span className={s.giro} aria-hidden="true" /> : null}
                            <b>{ocupado ? "Mejorando" : "Mejorar"}</b>
                            {!ocupado && <i>Nv {nivel + 1}</i>}
                          </button>
                          {motivo && <small>{motivo}</small>}
                        </>
                      ) : motivo ? <small>{motivo}</small> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {subida && (
        <div className={s.celebra} data-hito={subida.hito ? "si" : "no"} role="dialog" aria-label={`${subida.nombre} ahora es nivel ${subida.nivel}`} onClick={cerrar}>
          <div className={s.rayos} aria-hidden="true" />
          <div className={s.celebraCentro}>
            <p className={s.celebraTitulo}>{subida.hito ? "¡Algo nuevo en tu reino!" : "¡Mejorado!"}</p>
            <div className={s.medalla}>
              <Ilustracion n={subida.clave as NombreIlustracion} size={104} />
              <span>{subida.nivel}</span>
            </div>
            <p className={s.celebraNombre}>{subida.nombre}</p>
            <p className={s.celebraSub}>Nivel {subida.antes} a <b>nivel {subida.nivel}</b></p>
            {subida.hito && <p className={s.celebraHito}>{subida.hito}</p>}
            <span className={s.celebraPista}>Toca para seguir</span>
          </div>
          <div className={s.confeti} aria-hidden="true">
            {CONFETI.map((c, i) => <i key={i} style={{ ["--a" as string]: `${c.a}deg`, ["--d" as string]: `${c.d}px`, ["--t" as string]: `${c.t}s`, width: c.w, height: c.w * 0.6, background: c.c }} />)}
          </div>
        </div>
      )}
    </section>
  );
}
