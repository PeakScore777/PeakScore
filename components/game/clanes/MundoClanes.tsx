"use client";

import { OFICIOS, habitantesEdificio, habitantesPlaza, type Habitante } from "@/lib/game/clanes/mundo/habitantes";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/game/clanes/clanes.module.css";
import { MonedaImg } from "@/components/game/clanes/ui";
import { ZMAX_MAPA, anchoCiudad, contenidoCiudad, dibujaCiudad, zoomParaCiudad } from "@/lib/game/clanes/mundo/escala";
import { ETAPAS, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";
import { ANCHO_REINO, ALTO_REINO, dibujarEscenaReino, rejillaReino } from "@/components/game/clanes/reino-escena";
import { MUNDO, ZONAS, ZONA_POR_ID, type Zona } from "@/lib/game/clanes/mundo/zonas";
import { Vista, type Cam } from "@/lib/game/clanes/mundo/vista";
import { FaunaMapa } from "@/lib/game/clanes/mundo/fauna-mapa";
import { dibujarNubes, generarNubes, spritesNube, type Nube } from "@/lib/game/clanes/mundo/nubes";
import { plazaDeClan } from "@/lib/game/clanes/mundo/plazas";
import { esIdLaboratorio, proyectarLaboratorio } from "@/lib/game/clanes/mundo/laboratorio";
import { publicarVistaCompartida, retirarVistaCompartida } from "@/lib/game/clanes/mundo/vista-compartida";
import { alCargarImagen } from "@/lib/game/clanes/constructor/render";
import { celdaDeMundo, type PiezaColocada } from "@/lib/game/clanes/constructor/colocar";
import { patrullaDelReino, posicionPatrulla, rejillaDePiezas } from "@/lib/game/clanes/constructor/navegacion";
import { CATALOGO, DISTRITOS, TIPO_POR_ID, huella, puedeConstruir, type Distrito, type Edificio, type TipoEdificio } from "@/lib/game/clanes/mundo/edificios";
import { MOTIVO_BLOQUEO, bordesUnion, dentroPoly, lotesDe, territoriosDe, type Lote, type Punto } from "@/lib/game/clanes/mundo/territorio";
import { UNIDAD_POR_ID } from "@/lib/game/clanes/ejercito";
import { pasoPatrulla, radiosPatrulla, type DireccionPatrulla, type GrupoPatrulla } from "@/lib/game/clanes/patrullas";

/**
 * Mapa del mundo de los clanes: un mundo de 10 km x 10 km con 24 regiones (nevado,
 * volcán, selva, desierto, puerto…), ríos, caminos y pueblos, visto desde arriba
 * como en los mapas de los juegos grandes. De lejos ves el continente y los clanes
 * como banderines; al acercarte aparecen los árboles, las casas, los animales y la
 * fortaleza de cada clan con el arte real del juego. Se arrastra con el dedo o el
 * ratón y se acerca con la rueda o pellizcando. Las regiones sin explorar están
 * bajo nubes: explorarlas revela los clanes que viven ahí.
 */

/** Lo que el mapa necesita para mostrar y manejar el Laboratorio de Reinos. Todo es visual: ninguna de estas piezas escribe datos. */
type LaboratorioUI = {
  activo: boolean;
  alternar: () => void;
  /** Mi reino proyectado y los reinos de demostración, en el orden de la barra del laboratorio. */
  escenarios: { id: string; nombre: string; detalle: string; mio: boolean }[];
  /** Avisos claros (plazas que no se pudieron colocar, choques de mi reino maximizado…). */
  diagnostico: string[];
  /** Mensaje cuando se rechazó una acción de escritura. */
  aviso: string;
};
type Fortaleza = { id: string; nombre: string; etiqueta: string; color: string; nivel: number; etapa: number; honor_total: number; x: number; y: number; region: string; niveles?: Record<string, number> | null };
type Pos = Fortaleza & { px: number; py: number };
type SpritesPatrulla = Record<string, Partial<Record<DireccionPatrulla, HTMLImageElement>>>;
const DIRECCIONES_PATRULLA: DireccionPatrulla[] = ["down", "left", "right", "up"];
const CACHE_PATRULLA = new Map<string, Promise<HTMLImageElement>>();
function cargarSpritePatrulla(base: string, direccion: DireccionPatrulla): Promise<HTMLImageElement> {
  const src = `/game/el-dorado/vecinos/${base}_walk_${direccion}.png`;
  let p = CACHE_PATRULLA.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
      img.src = src;
    });
    CACHE_PATRULLA.set(src, p);
  }
  return p;
}

const ZMAX = ZMAX_MAPA;
/** Gente del mapa: misma hoja de caminar que las patrullas (48×64, 6 cuadros). Cada vecino se dibuja con sus pies en (x, y). */
function dibujarVecino(g: CanvasRenderingContext2D, hojas: Partial<Record<DireccionPatrulla, HTMLImageElement>> | undefined, v: Habitante, px: number, py: number, z: number) {
  const hoja = hojas?.[v.dir] ?? hojas?.down;
  if (!hoja) return;
  const w = Math.max(5, Math.min(34, 8.5 * z)), h = w * (64 / 48);
  g.fillStyle = "rgba(15, 27, 16, 0.30)";
  g.beginPath();
  g.ellipse(px, py - 1 * z, w * 0.28, w * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.drawImage(hoja, v.cuadro * 48, 0, 48, 64, px - w / 2, py - h * 0.88, w, h);
}
// Ancho de cada fortaleza en el mapa (metros): el de su territorio, que crece con el nivel (ver mundo/escala.ts).
const ancho = (f: { etapa: number; nivel: number }) => anchoCiudad(f.nivel);
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Niebla y nubes: se pintan una vez en un bitmap pequeño y se estiran (un degradado por cuadro es lo más caro del 2D). */
let NIEBLA: HTMLCanvasElement | null = null;
let NUBECITA: HTMLCanvasElement | null = null;
function spriteNube(tipo: "niebla" | "nube"): HTMLCanvasElement {
  const hit = tipo === "niebla" ? NIEBLA : NUBECITA;
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, tipo === "niebla" ? 5.6 : 0, 64, 64, 64);
  if (tipo === "niebla") {
    gr.addColorStop(0, "rgb(238,243,250)");
    gr.addColorStop(0.62, "rgba(232,238,248,0.85)");
    gr.addColorStop(1, "rgba(232,238,248,0)");
  } else {
    gr.addColorStop(0, "rgba(252,253,255,1)");
    gr.addColorStop(1, "rgba(252,253,255,0)");
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  if (tipo === "niebla") NIEBLA = cv; else NUBECITA = cv;
  return cv;
}

/** Texto con contorno ya dibujado: una imagen por nombre y tamaño, en vez de strokeText en cada cuadro. */
const ETIQUETAS = new Map<string, { c: HTMLCanvasElement; w: number; h: number }>();
function etiqueta(txt: string, fs: number, color: string, dpr: number) {
  const key = `${txt}|${fs}|${color}|${dpr}`;
  let e = ETIQUETAS.get(key);
  if (e) return e;
  if (ETIQUETAS.size > 400) ETIQUETAS.clear();
  const m = document.createElement("canvas").getContext("2d")!;
  m.font = `800 ${fs}px system-ui, sans-serif`;
  const w = Math.ceil(m.measureText(txt).width) + 10, h = fs + 10;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * dpr);
  cv.height = Math.ceil(h * dpr);
  const g = cv.getContext("2d")!;
  g.scale(dpr, dpr);
  g.font = `800 ${fs}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 4;
  g.strokeStyle = "rgba(8,22,38,0.78)";
  g.strokeText(txt, w / 2, h / 2);
  g.fillStyle = color;
  g.fillText(txt, w / 2, h / 2);
  e = { c: cv, w, h };
  ETIQUETAS.set(key, e);
  return e;
}
/** Reloj de las animaciones de cámara (solo se llama desde manejadores y efectos, nunca al renderizar). */
const ahora = () => performance.now();
const ZONAS_POR_TAMANO = [...ZONAS].sort((a, b) => b.r - a.r);

function MundoClanesBase({ activo = true, fortalezas, propio, regiones, exploradas, puedeAtacar, guerraViva, terrenos, terrenosActivos, puedeComprar, coins, sumaPropia, nivelesPropias, onComprar, edificios, edificiosActivos, honor, bosquesDespejados, despejeActivo, patrullas, onDespejar, onConstruir, onMover, onDemoler, foco, onExplorar, onAtacar, onFundar, piezas = [], laboratorio }: {
  /** Piezas del constructor del clan propio (misma lista que ve el editor). */
  piezas?: PiezaColocada[];
  /** Laboratorio de Reinos (solo visual): lo arma el envoltorio de abajo; null/ausente = mapa normal. */
  laboratorio?: LaboratorioUI;
  /** Con false el mapa sigue montado (conserva motor, chunks, workers, cámara) pero no pinta ni consume CPU. */
  activo?: boolean;
  fortalezas: Fortaleza[];
  propio: string | null;
  regiones: string[];
  exploradas: string[];
  puedeAtacar: boolean;
  guerraViva: boolean;
  /** Lotes comprados por cada clan (id del clan → ids de lote). */
  terrenos: Record<string, number[]>;
  /** Falso mientras la base de datos del servidor no tiene aún la compra de terrenos. */
  terrenosActivos: boolean;
  puedeComprar: boolean;
  coins: number | null;
  /** Suma y niveles reales de mis estructuras; no se estiman desde el nivel del clan. */
  sumaPropia: number | null;
  nivelesPropias: Record<string, number> | null;
  onComprar: (lote: Lote) => Promise<void>;
  /** Edificios guardados de cada clan (id del clan → lista). */
  edificios: Record<string, Edificio[]>;
  edificiosActivos: boolean;
  honor: number | null;
  /** Clanes que ya despejaron la vegetación de su territorio base. */
  bosquesDespejados: string[];
  despejeActivo: boolean;
  /** Tropas listas asignadas a patrulla; se dibujan caminando alrededor de su fortaleza. */
  patrullas: GrupoPatrulla[];
  onDespejar: () => Promise<boolean>;
  onConstruir: (tipo: string, nombre: string, x: number, y: number) => Promise<boolean>;
  onMover: (id: string, x: number, y: number) => Promise<boolean>;
  onDemoler: (id: string) => Promise<void>;
  /** Pide a la cámara volar a un punto (k cambia en cada pedido). */
  foco?: { x: number; y: number; z: number; k: number } | null;
  onExplorar: (region: string) => Promise<void>;
  onAtacar: (f: Fortaleza) => void;
  onFundar: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const vista = useRef<Vista | null>(null);
  const fauna = useRef<FaunaMapa | null>(null);
  const [prog, setProg] = useState(0);
  const [listo, setListo] = useState(false);
  const [thumbs, setThumbs] = useState<Map<string, HTMLCanvasElement>>(new Map());
  const [spritesPatrulla, setSpritesPatrulla] = useState<SpritesPatrulla>({});
  const [sel, setSel] = useState<{ kind: "clan"; f: Fortaleza } | { kind: "zona"; z: Zona } | { kind: "lote"; l: Lote; arboles: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [despejando, setDespejando] = useState(false);
  const [confirmarDespeje, setConfirmarDespeje] = useState(false);
  const [lista, setLista] = useState(false);
  const cam = useRef({ x: MUNDO / 2, y: MUNDO / 2, z: 0.04, fitted: false });
  const cielo = useRef<HTMLCanvasElement>(null);
  const [catalogo, setCatalogo] = useState(false);
  const [distrito, setDistrito] = useState<Distrito>("residencial");
  const [colocando, setColocando] = useState<TipoEdificio | null>(null);
  /** Edificio que se está moviendo (null = se está construyendo uno nuevo). */
  const [moviendo, setMoviendo] = useState<string | null>(null);
  const colocandoRef = useRef<TipoEdificio | null>(null);
  /** Bloqueo síncrono: mientras hay una construcción pendiente no se acepta otra (doble clic, toques repetidos). */
  const buildInFlightRef = useRef(false);
  const [construyendo, setConstruyendo] = useState(false);
  const limpiarFant = useRef(() => { fantasma.current = null; }).current;
  const moviendoRef = useRef<string | null>(null);
  const confirmarConstruccionRef = useRef<(ct: TipoEdificio, x: number, y: number) => void>(() => {});
  // Laboratorio: mientras está activo ninguna acción de escritura puede salir de aquí (el envoltorio también las rechaza).
  const labActivo = !!laboratorio?.activo;
  const labRef = useRef(labActivo);
  useEffect(() => { labRef.current = labActivo; });
  const confirmarConstruccion = (ct: TipoEdificio, x: number, y: number) => {
    if (labRef.current || buildInFlightRef.current) return;
    buildInFlightRef.current = true;
    setConstruyendo(true);
    reanimar.current = true;
    // La posición enviada es exactamente la que se validó y confirmó (se congela en el fantasma).
    fantasma.current = { x, y, ok: true, motivo: "" };
    void (moviendoRef.current ? onMover(moviendoRef.current, x, y) : onConstruir(ct.id, ct.nombre, x, y))
      .then((ok) => { if (ok) { setColocando(null); setMoviendo(null); fantasma.current = null; setMotivoFant(""); } else setMotivoFant("No se pudo construir. Puedes intentarlo de nuevo."); })
      .catch(() => setMotivoFant("No se pudo construir. Puedes intentarlo de nuevo."))
      .finally(() => { buildInFlightRef.current = false; setConstruyendo(false); reanimar.current = true; });
  };
  const fantasma = useRef<{ x: number; y: number; ok: boolean; motivo: string } | null>(null);
  const [motivoFant, setMotivoFant] = useState("");
  const [edSel, setEdSel] = useState<{ e: Edificio; t: TipoEdificio } | null>(null);
  /** Datos con los que se dibuja cada ciudad (los mismos niveles que la miniatura y que la pestaña Reino). */
  // Por clan: lo necesario para volver a dibujar su ciudad (datos, parcelas, plaza, nivel) y la caja de la escena en px (núcleo + parcelas compradas).
  const escenasRef = useRef(new Map<string, { datos: Parameters<typeof dibujarEscenaReino>[2]; lotes: number[]; plaza: { x: number; y: number }; nivelClan: number; rej: { x0: number; y0: number; x1: number; y1: number } }>());
  const assetsRef = useRef<Awaited<ReturnType<typeof loadFortalezaAssets>> | null>(null);
  const lotAnim = useRef(new Map<number, number>());
  const nubes = useMemo<Nube[]>(() => generarNubes(), []);
  const hoverLote = useRef<number | null>(null);
  const reanimar = useRef(false);
  const activoRef = useRef(activo);
  useEffect(() => { activoRef.current = activo; reanimar.current = true; }, [activo]);
  useEffect(() => {
    if (!confirmarDespeje) return;
    const tecla = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !despejando) setConfirmarDespeje(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [confirmarDespeje, despejando]);
  const ejecutarDespeje = async () => {
    if (labRef.current || despejando) return;
    setDespejando(true);
    try {
      const ok = await onDespejar();
      if (ok) setConfirmarDespeje(false);
    } finally {
      setDespejando(false);
    }
  };
  const vuelo = useRef<{ from: Cam; to: Cam; t0: number; dur: number } | null>(null);
  const [, force] = useState(0);
  const explored = useMemo(() => new Set(exploradas), [exploradas]);
  const regionesOk = useMemo(() => new Set(regiones), [regiones]);

  // Cada fortaleza va en la plaza que le toca de su región (las plazas son fijas y las mismas para todos).
  const pos = useMemo<Pos[]>(() => fortalezas.map((f) => {
    const p = plazaDeClan(f.id, f.region, f.x, f.y);
    return { ...f, px: p.x, py: p.y };
  }), [fortalezas]);

  // Navegación de las patrullas: la misma rejilla/BFS de la fortaleza, alimentada con la huella de las piezas del constructor.
  const navPropia = useMemo(() => {
    const f = pos.find((q) => q.id === propio);
    if (!f || piezas.length === 0) return null;
    const centro = { gx: celdaDeMundo(f.px), gy: celdaDeMundo(f.py) };
    const rej = rejillaDePiezas(piezas, centro, 40, { portonesAbiertos: true });
    return { rej, centro, rutas: new Map<number, ReturnType<typeof patrullaDelReino>>() };
  }, [pos, propio, piezas]);
  const navRef = useRef(navPropia);
  useEffect(() => { navRef.current = navPropia; });
  const piezasRef = useRef(piezas);
  useEffect(() => { piezasRef.current = piezas; queueMicrotask(() => { reanimar.current = true; }); });
  useEffect(() => { alCargarImagen(() => { reanimar.current = true; }); return () => alCargarImagen(null); }, []);

  // Territorios (círculo base de cada fortaleza + lotes comprados) y lotes que mi clan puede comprar.
  const terr = useMemo(() => territoriosDe(pos.map((f) => ({ id: f.id, color: f.color, px: f.px, py: f.py, nivel: f.nivel })), terrenos, bosquesDespejados), [pos, terrenos, bosquesDespejados]);
  const lotes = useMemo<Lote[]>(() => {
    const m = pos.find((f) => f.id === propio);
    if (!m) return [];
    const ajenos = terr.filter((c) => c.clan !== m.id && Math.hypot(c.x - m.px, c.y - m.py) < 900);
    return lotesDe({ x: m.px, y: m.py }, terrenos[m.id] ?? [], ajenos);
  }, [pos, terr, terrenos, propio]);
  const comprados = useMemo(() => new Set(terrenos[propio ?? ""] ?? []), [terrenos, propio]);
  // Perímetro exterior de cada clan: base (solo si no ha comprado nada) + parcelas fusionadas.
  const perimetros = useMemo(() => {
    const porClan = new Map<string, typeof terr>();
    for (const c of terr) { const a = porClan.get(c.clan); if (a) a.push(c); else porClan.set(c.clan, [c]); }
    const out: { x: number; y: number; r: number; mi: boolean; lab: boolean; color: string; sinParcelas: boolean; segs: [number, number, number, number][]; fill: Punto[][] | null }[] = [];
    for (const [clan, lista] of porClan) {
      const parcelas = lista.filter((c) => c.lote !== undefined && c.poly);
      // El territorio base nunca se sustituye: las parcelas se suman a él. Las fronteras compartidas se anulan.
      const usar = lista.filter((c) => c.poly);
      // Unión geométrica real: descarta bordes de la base que quedan dentro de parcelas compradas,
      // incluso cuando las piezas se solapan parcialmente y no comparten vértices idénticos.
      const segs = bordesUnion(usar.map((c) => c.poly!));
      const cx = usar.reduce((s2, c) => s2 + c.x, 0) / usar.length, cy = usar.reduce((s2, c) => s2 + c.y, 0) / usar.length;
      const r = Math.max(...usar.map((c) => Math.hypot(c.x - cx, c.y - cy) + c.r));
      out.push({ x: cx, y: cy, r, mi: clan === propio, lab: esIdLaboratorio(clan) || (labActivo && clan === propio), color: lista[0].color, sinParcelas: !parcelas.length, segs, fill: parcelas.length ? usar.map((c) => c.poly!) : null });
    }
    return out;
  }, [terr, propio, labActivo]);
  const edificiosRef = useRef(edificios);
  const ctxConstruir = useMemo(() => {
    const m = pos.find((f) => f.id === propio);
    return m ? { plaza: { x: m.px, y: m.py }, nivel: m.nivel, lotes: terrenos[m.id] ?? [], edificios: (edificios[m.id] ?? []).filter((q) => q.id !== moviendo) } : null;
  }, [pos, propio, terrenos, edificios, moviendo]);
  const nivelPropio = pos.find((f) => f.id === propio)?.nivel ?? 1;
  const ctxRef = useRef(ctxConstruir);
  useEffect(() => { edificiosRef.current = edificios; ctxRef.current = ctxConstruir; colocandoRef.current = colocando; moviendoRef.current = moviendo; confirmarConstruccionRef.current = confirmarConstruccion; });
  const terrRef = useRef(terr);
  const lotesRef = useRef(lotes);
  const compradosRef = useRef(comprados);
  useEffect(() => { terrRef.current = terr; lotesRef.current = lotes; compradosRef.current = comprados; });

  // Mundo: sprites y nivel más lejano; el resto se pinta al acercarte.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const m = await fetch("/game/el-dorado/manifest.json").then((r) => r.json());
      const v = new Vista(m);
      v.setTerritorios(terrRef.current);
      await v.iniciar((p) => alive && setProg(p));
      if (!alive) { v.destruir(); return; }
      vista.current = v;
      publicarVistaCompartida(v);
      fauna.current = new FaunaMapa(m);
      if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__mundo = { cam: cam.current, vista: v, fauna: fauna.current };
      setListo(true);
    })();
    return () => {
      alive = false;
      const actual = vista.current;
      vista.current = null;
      if (actual) { retirarVistaCompartida(actual); actual.destruir(); }
    };
  }, []);

  useEffect(() => { if (listo) vista.current?.setTerritorios(terr); }, [listo, terr]);

  // Vecinos del mapa: los 12 oficios se cargan una vez (caché compartida con las patrullas).
  const vecinosRef = useRef<Record<string, Partial<Record<DireccionPatrulla, HTMLImageElement>>>>({});
  useEffect(() => {
    let vivo = true;
    for (const oficio of OFICIOS) for (const d of DIRECCIONES_PATRULLA) {
      void cargarSpritePatrulla(oficio, d).then((im) => { if (vivo) vecinosRef.current[oficio] = { ...vecinosRef.current[oficio], [d]: im }; }).catch(() => {});
    }
    return () => { vivo = false; };
  }, []);

  // Sprites de caminar del mismo catálogo de habitantes de El Dorado.
  // Se cargan solo los oficios presentes en las patrullas y quedan cacheados entre cambios de pestaña.
  useEffect(() => {
    let alive = true;
    const bases = [...new Set(patrullas.map((g) => UNIDAD_POR_ID.get(g.unidad)?.sprite.base).filter((v): v is NonNullable<typeof v> => Boolean(v)))];
    if (!bases.length) { const t = window.setTimeout(() => setSpritesPatrulla({}), 0); return () => window.clearTimeout(t); }
    void Promise.all(bases.map(async (base) => {
      const pares = await Promise.all(DIRECCIONES_PATRULLA.map(async (direccion) => {
        try { return [direccion, await cargarSpritePatrulla(base, direccion)] as const; }
        catch { return [direccion, null] as const; }
      }));
      const direcciones: Partial<Record<DireccionPatrulla, HTMLImageElement>> = {};
      for (const [direccion, imagen] of pares) if (imagen) direcciones[direccion] = imagen;
      return [base, direcciones] as const;
    })).then((entradas) => {
      if (alive) setSpritesPatrulla(Object.fromEntries(entradas));
    });
    return () => { alive = false; };
  }, [patrullas]);

  // Miniatura de cada fortaleza (arte real del juego, según etapa y nivel), con los bordes difuminados.
  useEffect(() => {
    let alive = true;
    void loadFortalezaAssets().then((a) => {
      if (!alive) return;
      assetsRef.current = a;
      const out = new Map<string, HTMLCanvasElement>();
      for (const f of fortalezas) {
        // El mapa y la pestaña Reino usan exactamente el mismo compositor y los mismos niveles.
        // La miniatura cubre la caja real de la ciudad (núcleo de 1920 × 1280 más las parcelas compradas) a 0,375 px por píxel de escena
        // (720 × 480 sin parcelas) y nunca pasa de ~1100 px de lado.
        const c = document.createElement("canvas");
        const nivelClan = Math.max(0, Math.min(40, Math.floor(Number(f.nivel) || 0)));
        const estimados: Record<string, number> = {
          murallas: nivelClan,
          torres: Math.floor(nivelClan * 0.65),
          porton: Math.floor(nivelClan * 0.8),
          salon: Math.floor(nivelClan * 0.7),
          cuartel: Math.floor(nivelClan * 0.55),
          herreria: Math.floor(nivelClan * 0.45),
          biblioteca: Math.floor(nivelClan * 0.35),
          establos: Math.floor(nivelClan * 0.3),
          almacen: Math.floor(nivelClan * 0.4),
          jardines: Math.floor(nivelClan * 0.25),
          estandartes: Math.floor(nivelClan * 0.2),
          vigia: Math.floor(nivelClan * 0.35),
        };
        const nivelesFuente = f.niveles ?? (f.id === propio ? nivelesPropias : null);
        const niveles = nivelesFuente
          ? Object.fromEntries(Object.entries(nivelesFuente).map(([k, nivel]) => [k, Math.max(0, Math.min(40, Number(nivel) || 0))]))
          : estimados;
        const lotes = terrenos[f.id] ?? [];
        const plaza = plazaDeClan(f.id, f.region, f.x, f.y);
        const rej = rejillaReino(niveles, lotes, { plaza, nivelClan: Math.max(1, nivelClan) });
        const RW = rej.x1 - rej.x0, RH = rej.y1 - rej.y0, esc = Math.min(0.375, 1100 / Math.max(RW, RH));
        c.width = Math.round(RW * esc);
        c.height = Math.round(RH * esc);
        const context = c.getContext("2d");
        if (!context) continue;
        context.imageSmoothingEnabled = false;
        context.save();
        context.setTransform(esc, 0, 0, esc, -rej.x0 * esc, -rej.y0 * esc);
        const datos = { etapa: f.etapa, color: f.color, estandarte: "franjas" as const, emblema: "sol" as const, niveles };
        escenasRef.current.set(f.id, { datos, lotes, plaza, nivelClan: Math.max(1, nivelClan), rej });
        dibujarEscenaReino(context, a, datos, 0, { lotes, sinHierba: true, plaza, nivelClan: Math.max(1, nivelClan) });
        context.restore();
        out.set(f.id, c);
      }
      if (alive) {
        // Las escenas de reinos que ya no están en el mapa (p. ej. al salir del laboratorio) se sueltan.
        for (const k of [...escenasRef.current.keys()]) if (!out.has(k)) escenasRef.current.delete(k);
        setThumbs(out);
      }
    }).catch(() => {
      if (alive) setThumbs(new Map());
    });
    return () => { alive = false; };
  }, [fortalezas, propio, nivelesPropias, terrenos]);

  const fitZ = () => {
    const el = wrap.current;
    return el ? Math.min(el.clientWidth, el.clientHeight) / MUNDO : 0.04;
  };

  // Encuadre inicial: tu fortaleza (o el continente entero).
  useEffect(() => {
    const el = wrap.current;
    if (!listo || !el || cam.current.fitted) return;
    const mine = pos.find((f) => f.id === propio);
    cam.current.fitted = true;
    if (mine) { cam.current.x = mine.px; cam.current.y = mine.py; cam.current.z = zoomParaCiudad(ancho(mine), el.clientWidth, el.clientHeight, 0.8, contenidoCiudad(mine.nivel)); }
    else { cam.current.x = MUNDO / 2; cam.current.y = MUNDO / 2; cam.current.z = Math.max(fitZ() * 0.98, 0.03); }
    force((n) => n + 1);
  }, [listo, pos, propio]);

  // Nubes: capa propia con su ciclo; mover una nube nunca obliga a repintar el terreno ni las fortalezas.
  useEffect(() => {
    const c = cielo.current, el = wrap.current;
    if (!c || !el || !listo) return;
    const g = c.getContext("2d")!;
    const sprites = spritesNube();
    let raf = 0, ultimo = 0, lentoCielo = false, ewma = 33;
    const dpr = 1;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || !activoRef.current) return;
      const paso = lentoCielo ? 90 : 40;
      if (t - ultimo < paso) return;
      if (ultimo) { ewma = ewma * 0.9 + Math.min(t - ultimo, 200) * 0.1; if (!lentoCielo && ewma > paso * 1.8) lentoCielo = true; else if (lentoCielo && ewma < paso * 1.2) lentoCielo = false; }
      ultimo = t;
      const W = el.clientWidth, H = el.clientHeight;
      // Resolución reducida: las nubes son suaves y no necesitan píxeles nítidos.
      const w = Math.round(W * 0.5 * dpr), h = Math.round(H * 0.5 * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      const { x, y, z } = cam.current;
      if (z < 0.02) return;
      g.scale(0.5 * dpr, 0.5 * dpr);
      dibujarNubes(g, nubes, sprites, { W, H, z, camX: x, camY: y, ts: t / 1000, lite: lentoCielo });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [listo, nubes]);

  // Dibujo.
  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el || !listo) return;
    const v = vista.current!;
    let raf = 0;
    let last = 0;
    let ultimoDibujo = 0;
    let camAnt = "";
    let dprAnt = 0;
    let ultimoProc = 0;
    let verAnt = -1;
    let ultimoMov = 0;
    let lento = false;
    let ewma = 16;
    // Presupuesto de píxeles (como la resolución dinámica de los juegos): pantallas enormes o muy densas no pasan de ~3,2 MP.
    const dprMax = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, el.clientWidth * el.clientHeight))));
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (!activoRef.current) return;
      const W = el.clientWidth;
      const H = el.clientHeight;
      // Vuelo suave de la cámara.
      const f = vuelo.current;
      if (f) {
        const k = Math.min(1, (t - f.t0) / f.dur);
        const e = ease(k);
        cam.current.x = f.from.x + (f.to.x - f.from.x) * e;
        cam.current.y = f.from.y + (f.to.y - f.from.y) * e;
        cam.current.z = Math.exp(Math.log(f.from.z) + (Math.log(f.to.z) - Math.log(f.from.z)) * e);
        if (k >= 1) vuelo.current = null;
      }
      const { x, y, z } = cam.current;
      // Resolución dinámica: mientras te mueves y el cuadro tarda, baja a 1x; al soltar vuelve a nítida.
      const camKey = `${x.toFixed(2)}|${y.toFixed(2)}|${z.toFixed(5)}|${W}|${H}`;
      const seMovio = camKey !== camAnt;
      if (seMovio) { if (camAnt) ultimoMov = t; camAnt = camKey; }
      const moviendo = t - ultimoMov < 160;
      const dpr = lento && moviendo ? 1 : dprMax;
      const cambio = seMovio || v.version !== verAnt || dpr !== dprAnt || reanimar.current;
      reanimar.current = false;
      const animaFauna = z > 0.3;
      const animaPatrulla = z > 0.28 && patrullas.some((q) => q.cantidad > 0 && UNIDAD_POR_ID.has(q.unidad)) && Object.keys(spritesPatrulla).length > 0;
      const animaAgua = !cambio && v.hayBrillo(cam.current, W, H);
      // En reposo no se redibuja nada salvo animaciones suaves (agua, animales): ahorra batería y evita calentar el móvil.
      if (!cambio) {
        if (v.pendientes > 0 && t - ultimoProc > 90) { v.procesar(7, cam.current, W, H); ultimoProc = t; }
        if (!(animaFauna || animaPatrulla || animaAgua) || t - ultimoDibujo < (animaFauna ? 33 : animaPatrulla ? 50 : 80)) return;
      }
      if (ultimoDibujo && seMovio) {
        ewma = ewma * 0.85 + Math.min(t - ultimoDibujo, 100) * 0.15;
        if (!lento && ewma > 28) lento = true;
        else if (lento && ewma < 19) lento = false;
      }
      ultimoDibujo = t;
      verAnt = v.version;
      dprAnt = dpr;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const g = c.getContext("2d", { alpha: false })!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = "#083a78";
      g.fillRect(0, 0, W, H);
      v.dibujar(g, cam.current, W, H, t);
      v.procesar(last && t - last > 40 ? 3 : 7, cam.current, W, H);
      last = t;
      const sx = (wx: number) => (wx - x) * z + W / 2;
      const sy = (wy: number) => (wy - y) * z + H / 2;

      // Animales (solo se ven cuando te acercas).
      if (z > 0.3) fauna.current?.dibujar(g, cam.current, W, H, t);

      // Nubes sobre las regiones sin explorar (bitmaps estirados, sin degradados por cuadro).
      const aN = z < 0.1 ? 0.82 : z < 0.5 ? 0.82 - ((z - 0.1) / 0.4) * 0.45 : Math.max(0.12, 0.37 - ((z - 0.5) / 1.0) * 0.25);
      const bolaNiebla = spriteNube("niebla"), bolaNube = spriteNube("nube");
      for (const zn of ZONAS) {
        if (!regionesOk.has(zn.id) || explored.has(zn.id)) continue;
        const cx = sx(zn.x), cy = sy(zn.y), r = zn.r * z;
        if (cx < -r * 1.4 || cy < -r * 1.4 || cx > W + r * 1.4 || cy > H + r * 1.4) continue;
        g.globalAlpha = aN;
        g.drawImage(bolaNiebla, cx - r * 1.15, cy - r * 1.15, r * 2.3, r * 2.3);
        if (z < 0.25) {
          g.globalAlpha = aN * 0.55;
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2 + t / 14000 + i;
            const rr = r * (0.28 + 0.5 * ((i * 37) % 10) / 10);
            const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.8, pr = r * 0.3;
            g.drawImage(bolaNube, px - pr, py - pr, pr * 2, pr * 2);
          }
        }
        g.globalAlpha = 1;
      }

      // Nombres de las regiones: de lejos solo caben los de las regiones más grandes (sin encimarse).
      g.textAlign = "center";
      g.textBaseline = "middle";
      if (z < 1.4) {
        const fs = Math.round(Math.max(10, Math.min(17, 8 + z * 70)));
        const puestos: [number, number, number, number][] = [];
        for (const zn of ZONAS_POR_TAMANO) {
          const lx = sx(zn.x), ly = sy(zn.y - zn.r * 0.1);
          if (lx < -140 || ly < -20 || lx > W + 140 || ly > H + 20) continue;
          const hecho = !regionesOk.has(zn.id) || explored.has(zn.id);
          const e = etiqueta(zn.nombre.toUpperCase(), fs, hecho ? "#fff6d8" : "#dfe6f2", dpr);
          const tw = e.w - 4;
          if (puestos.some(([a, b, c2, d]) => lx - tw / 2 < c2 && lx + tw / 2 > a && ly - fs / 2 - 2 < d && ly + fs / 2 + 2 > b)) continue;
          puestos.push([lx - tw / 2, ly - fs / 2 - 2, lx + tw / 2, ly + fs / 2 + 2]);
          g.drawImage(e.c, lx - e.w / 2, ly - e.h / 2, e.w, e.h);
        }
      }

      // Territorios: fronteras finas de cada clan; las parcelas libres solo se revelan al pasar el cursor o seleccionarlas.
      if (z >= 0.1) {
        const trazar = (poly: Punto[]) => {
          g.beginPath();
          for (let i = 0; i < poly.length; i++) { const px = sx(poly[i][0]), py = sy(poly[i][1]); if (i) g.lineTo(px, py); else g.moveTo(px, py); }
          g.closePath();
        };
        g.lineJoin = "round";
        g.lineCap = "round";
        // Un territorio por clan: solo se dibuja su perímetro exterior (las fronteras entre parcelas del mismo clan se anulan).
        for (const t of perimetros) {
          const cx = sx(t.x), cy = sy(t.y), r = t.r * z;
          if (cx < -r || cy < -r || cx > W + r || cy > H + r) continue;
          if (t.fill) {
            // Una sola operación de relleno evita que las zonas solapadas acumulen opacidad.
            g.globalAlpha = t.lab ? 0.12 : t.mi ? 0.055 : 0.025;
            g.fillStyle = t.mi ? "#ffd54a" : t.color;
            g.beginPath();
            for (const poly of t.fill) {
              for (let i = 0; i < poly.length; i++) {
                const px = sx(poly[i][0]), py = sy(poly[i][1]);
                if (i) g.lineTo(px, py); else g.moveTo(px, py);
              }
              g.closePath();
            }
            g.fill("nonzero");
          }
          // 6.1: el límite territorial es discreto (antes el trazo amarillo continuo cruzaba la ciudad como una línea de depuración).
          g.globalAlpha = t.lab ? 0.8 : t.sinParcelas ? (t.mi ? 0.3 : 0.22) : t.mi ? 0.5 : 0.38;
          g.lineWidth = t.lab ? 2 : t.mi ? 1.2 : 1;
          g.strokeStyle = t.mi ? "#cdb06a" : t.color;
          g.setLineDash(t.sinParcelas ? [3, 5] : t.mi || t.lab ? [] : [5, 4]);
          g.beginPath();
          for (const [x1, y1, x2, y2] of t.segs) { g.moveTo(sx(x1), sy(y1)); g.lineTo(sx(x2), sy(y2)); }
          // Laboratorio: un trazo oscuro debajo hace legible el perímetro sobre cualquier terreno.
          if (t.lab) { const c0 = g.strokeStyle; g.globalAlpha = 0.4; g.lineWidth = 4; g.strokeStyle = "#0b0b0b"; g.stroke(); g.globalAlpha = 0.8; g.lineWidth = 2; g.strokeStyle = c0; }
          g.stroke();
        }
        g.setLineDash([]);
        g.globalAlpha = 1;
        if (propio) {
          const anim = lotAnim.current;
          const puestos: number[][] = [];
          for (const l of lotes) {
            if (comprados.has(l.id)) continue;
            const cx = sx(l.x), cy = sy(l.y), r = l.r * z;
            if (cx < -r || cy < -r || cx > W + r || cy > H + r) continue;
            const elegido = sel?.kind === "lote" && sel.l.id === l.id;
            if (l.bloqueo) {
              // Parcela no disponible: se ve con un trazo rojizo discreto y al tocarla explica el motivo.
              trazar(l.poly);
              g.globalAlpha = elegido ? 0.95 : 0.4;
              g.lineWidth = elegido ? 2.4 : 1.2;
              g.strokeStyle = "#e0816f";
              g.setLineDash([4, 6]);
              g.stroke();
              if (elegido) { g.globalAlpha = 0.12; g.fillStyle = "#e0816f"; g.fill(); }
              g.setLineDash([]);
              g.globalAlpha = 1;
              continue;
            }
            const meta = elegido ? 1 : hoverLote.current === l.id ? 0.62 : 0;
            const v0 = anim.get(l.id) ?? 0;
            const v1 = Math.abs(meta - v0) < 0.01 ? meta : v0 + (meta - v0) * 0.22;
            if (v1 !== v0) { anim.set(l.id, v1); reanimar.current = true; }
            // En reposo solo se insinúa el límite (muy tenue); al interactuar aparece el contorno dorado.
            trazar(l.poly);
            g.globalAlpha = 0.18 + v1 * 0.82;
            g.lineWidth = 1 + v1 * 2.6;
            g.strokeStyle = v1 > 0.05 ? "#f6cd5b" : "#e9e2c4";
            g.setLineDash(v1 > 0.05 ? [] : [2, 6]);
            g.stroke();
            if (v1 > 0.02) { g.globalAlpha = v1 * 0.2; g.fillStyle = "#ffd54a"; g.fill(); }
            g.setLineDash([]);
            g.globalAlpha = 1;
            // Una sola etiqueta a la vez (la de la parcela activa): así nunca se pisan entre sí.
            if (v1 > 0.3 && r >= 26) puestos.push([cx, cy, v1, l.area, l.precio, l.tipo === "bosque" ? 1 : 0]);
          }
          for (const [cx, cy, v1, area, precio, bosque] of puestos) {
            g.globalAlpha = Math.min(1, v1 * 1.4);
            const a = etiqueta("COMPRAR", 13, "#ffe08a", dpr), b = etiqueta(`${area.toLocaleString("es-CO")} m² · ${precio} PC`, 11, "#fff6d8", dpr);
            g.drawImage(a.c, cx - a.w / 2, cy - a.h - 1, a.w, a.h);
            g.drawImage(b.c, cx - b.w / 2, cy + 1, b.w, b.h);
            if (bosque) { const t2 = etiqueta("BOSQUE", 10, "#8dffb4", dpr); g.drawImage(t2.c, cx - t2.w / 2, cy + b.h + 1, t2.w, t2.h); }
            g.globalAlpha = 1;
          }
        }
      }

      // Fortalezas: banderines de lejos, arte real de cerca. La ciudad se pinta antes que los edificios colocados, que quedan encima.
      const full: { f: Pos; fx: number; fy: number; w: number; h: number }[] = [];
      const pins: { f: Pos; fx: number; fy: number }[] = [];
      for (const f of pos) {
        const wpx = ancho(f) * z;
        const fx = sx(f.px), fy = sy(f.py);
        // 6.1: se descarta por la caja real de la ciudad, no por su centro: de cerca el centro queda fuera de pantalla y la ciudad aún la cubre.
        const medio = dibujaCiudad(ancho(f), z) ? wpx / 2 + 80 : 80, medioY = dibujaCiudad(ancho(f), z) ? (wpx * (ALTO_REINO / ANCHO_REINO)) / 2 + 80 : 80;
        if (fx < -medio || fy < -medioY || fx > W + medio || fy > H + medioY) continue;
        if (dibujaCiudad(ancho(f), z)) full.push({ f, fx, fy, w: wpx, h: wpx * (ALTO_REINO / ANCHO_REINO) });
        else pins.push({ f, fx, fy });
      }
      for (const it of [...full].sort((a, b) => a.fy - b.fy)) {
        const miniatura = thumbs.get(it.f.id), viva = escenasRef.current.get(it.f.id);
        g.save();
        g.imageSmoothingEnabled = false;
        // De cerca (la miniatura de 720 px se quedaría corta) la ciudad se dibuja en vivo, a su resolución real y con animaciones.
        if (viva && assetsRef.current && it.w >= 600) {
          // La escena se dibuja en px de escena con el centro (960, 640) sobre la plaza; la caja crece con las parcelas compradas.
          const k = it.w / ANCHO_REINO, r = viva.rej;
          g.beginPath(); g.rect(it.fx + (r.x0 - 960) * k, it.fy + (r.y0 - 640) * k, (r.x1 - r.x0) * k, (r.y1 - r.y0) * k); g.clip();
          g.translate(it.fx - 960 * k, it.fy - 640 * k);
          g.scale(k, k);
          dibujarEscenaReino(g, assetsRef.current, viva.datos, t, { lotes: viva.lotes, sinHierba: true, plaza: viva.plaza, nivelClan: viva.nivelClan });
        } else if (miniatura && viva) {
          const k = it.w / ANCHO_REINO, r = viva.rej;
          // 6.1: al reducir la miniatura se suaviza (sin suavizado las casas y torres se pierden entre píxeles saltados).
          g.imageSmoothingEnabled = k < 0.3; g.imageSmoothingQuality = "high";
          g.drawImage(miniatura, it.fx + (r.x0 - 960) * k, it.fy + (r.y0 - 640) * k, (r.x1 - r.x0) * k, (r.y1 - r.y0) * k);
        } else if (miniatura) {
          g.drawImage(miniatura, it.fx - it.w / 2, it.fy - it.h / 2, it.w, it.h);
        }
        g.restore();
      }

      // 6.2: una ciudad dibujada (viva o en miniatura) ya trae SUS habitantes civiles, a la escala de su escena. Los vecinos de plaza del mapa
      // (8,5 × z px, sin relación con la escena) salían como gigantes sobre las casas: solo se dibujan donde no hay ciudad dibujada.
      if (z >= 0.9) for (const it of pins) for (const v of habitantesPlaza({ id: it.f.id, x: it.f.px, y: it.f.py, nivel: it.f.nivel }, ancho(it.f) / 2, t)) dibujarVecino(g, vecinosRef.current[v.oficio], v, sx(v.x), sy(v.y), z);

      // Edificios del reino (guardados en la base) y la huella fantasma del modo construcción.
      if (z >= 0.1 && assetsRef.current) {
        const a = assetsRef.current;
        const dib = (t: TipoEdificio, ex: number, ey: number, alfa: number) => {
          const b = a.m.village.buildings[t.sprite], img = a.imgs[t.sprite];
          if (!b || !img) return;
          const w = t.w * z * 1.15, h = w * (b.h / b.w);
          g.globalAlpha = alfa;
          g.drawImage(img, 0, 0, b.w, b.h, sx(ex) - w / 2, sy(ey + t.h / 2) - h, w, h);
          g.globalAlpha = 1;
        };
        const todos: { t: TipoEdificio; x: number; y: number; id: string; mi: boolean }[] = [];
        for (const [clanId, lista] of Object.entries(edificios)) for (const e of lista) {
          const t = TIPO_POR_ID.get(e.tipo);
          if (!t) continue;
          const px = sx(e.x), py = sy(e.y);
          if (px < -120 || py < -120 || px > W + 120 || py > H + 120) continue;
          todos.push({ t, x: e.x, y: e.y, id: e.id, mi: clanId === propio });
        }
        todos.sort((p, q) => p.y - q.y);
        for (const o of todos) {
          dib(o.t, o.x, o.y, 1);
          if (z >= 0.9) for (const v of habitantesEdificio({ id: o.id, tipo: o.t.id, x: o.x, y: o.y }, o.t.w, o.t.h, t)) dibujarVecino(g, vecinosRef.current[v.oficio], v, sx(v.x), sy(v.y), z);
          if (edSel?.e.id === o.id) { const h2 = huella(o.t, o.x, o.y); g.lineWidth = 2; g.strokeStyle = "#ffd54a"; g.strokeRect(sx(h2.x0), sy(h2.y0), (h2.x1 - h2.x0) * z, (h2.y1 - h2.y0) * z); }
        }
        const fa = fantasma.current;
        if (colocando && fa) {
          const h2 = huella(colocando, fa.x, fa.y);
          g.globalAlpha = 0.28; g.fillStyle = fa.ok ? "#3fe07a" : "#ff4d4d"; g.fillRect(sx(h2.x0), sy(h2.y0), (h2.x1 - h2.x0) * z, (h2.y1 - h2.y0) * z);
          g.globalAlpha = 1; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeStyle = fa.ok ? "#9dffc0" : "#ff9a9a"; g.strokeRect(sx(h2.x0), sy(h2.y0), (h2.x1 - h2.x0) * z, (h2.y1 - h2.y0) * z); g.setLineDash([]);
          dib(colocando, fa.x, fa.y, 0.75);
        }
      }

      // Las piezas sueltas del antiguo constructor ya no se dibujan: el reino de cada clan es el que se ve en su pestaña Reino.

      for (const it of full.sort((a, b) => a.fy - b.fy)) {
        // Ya no hay un castillo idéntico para todos: cada clan muestra su estandarte fundacional y lo que construyó
        // (las piezas se pintan en la capa de arriba). La plaza del estandarte queda libre para toda la vida del clan.
        const esc = it.w / ANCHO_REINO;
        // El banderín se coloca encima del asentamiento, sin tapar el castillo central.
        banderin(g, it.fx - it.w * 0.42, it.fy - it.h * 0.38, it.f.color, String(it.f.nivel), it.f.id === propio);
        placa(g, it.f, it.fx, it.fy - it.h / 2 - 15 * Math.min(1, Math.max(0.6, esc)), true);
      }
      // Banderines: se agrupan cuando están muy juntos.
      const celdas = new Map<string, typeof pins>();
      for (const p of pins) {
        const k = p.f.id === propio ? `mi${p.f.id}` : `${Math.floor(p.fx / 34)}:${Math.floor(p.fy / 34)}`;
        const a = celdas.get(k);
        if (a) a.push(p); else celdas.set(k, [p]);
      }
      for (const grupo of celdas.values()) {
        if (grupo.length === 1) {
          const p = grupo[0];
          banderin(g, p.fx, p.fy, p.f.color, String(p.f.nivel), p.f.id === propio);
          if (z > 0.07 || p.f.id === propio) placa(g, p.f, p.fx, p.fy - 38, false);
        } else {
          const cx = grupo.reduce((s, p) => s + p.fx, 0) / grupo.length, cy = grupo.reduce((s, p) => s + p.fy, 0) / grupo.length;
          g.fillStyle = "#16233a";
          g.strokeStyle = "#ffffff";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(cx, cy, 15, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.fillStyle = "#fff";
          g.font = "800 13px system-ui, sans-serif";
          g.fillText(String(grupo.length), cx, cy + 1);
        }
      }

      // Patrullas: soldados reales del ejército, caminando alrededor de su fortaleza.
      // Se representa un máximo de cuatro sprites por tipo y un contador con la cantidad completa.
      if (z >= 0.28 && patrullas.length > 0 && Object.keys(spritesPatrulla).length > 0) {
        g.save();
        g.imageSmoothingEnabled = false;
        let indiceGlobal = 0;
        let anillo = 0;
        const fortalezaPropia = pos.find((q) => q.id === propio);
        for (const grupo of patrullas) {
          if (grupo.cantidad <= 0) continue;
          const unidad = UNIDAD_POR_ID.get(grupo.unidad);
          if (!unidad) continue;
          const sprites = spritesPatrulla[unidad.sprite.base];
          if (!sprites) continue;
          const f = fortalezaPropia;
          if (!f) continue;
          const visibles = Math.min(4, Math.max(1, grupo.cantidad));
          // La ruta toma el tamaño real de la fortaleza (etapa y nivel), no radios fijos.
          // Así incluso la Ciudadela imperial queda completamente dentro del anillo protegido.
          const { radioX, radioY } = radiosPatrulla(ancho(f), anillo, 34);
          let primero: { x: number; y: number; h: number } | null = null;
          for (let i = 0; i < visibles; i++) {
            let paso = pasoPatrulla(f.px, f.py, t, indiceGlobal + i, visibles, radioX, radioY);
            const nav = navRef.current;
            if (nav) {
              // Con piezas construidas, la patrulla camina por la rejilla de colisiones (nunca atraviesa muros ni torres).
              let ruta = nav.rutas.get(anillo);
              if (ruta === undefined) { ruta = patrullaDelReino(nav.rej, nav.centro, 4, 11 + anillo); nav.rutas.set(anillo, ruta); }
              if (ruta) {
                const q = posicionPatrulla(nav.rej, ruta, t / 1000 * 1.1 + ((indiceGlobal + i) * ruta.total) / Math.max(1, visibles));
                paso = { x: (q.x + 0.5) * 4, y: (q.y + 0.5) * 4, direccion: q.dx > 0 ? "right" : q.dx < 0 ? "left" : q.dy < 0 ? "up" : "down", cuadro: paso.cuadro };
              }
            }
            const hoja = sprites[paso.direccion] ?? sprites.down ?? sprites.right;
            if (!hoja) continue;
            const px = sx(paso.x), py = sy(paso.y);
            const anchoSprite = Math.max(5, Math.min(34, 8.5 * z));
            const altoSprite = anchoSprite * (64 / 48);
            // Sombra de contacto: fija visualmente los pies al suelo y evita el efecto de sprite flotante.
            g.fillStyle = "rgba(15, 27, 16, 0.30)";
            g.beginPath();
            g.ellipse(px, py - 1 * z, anchoSprite * 0.28, anchoSprite * 0.12, 0, 0, Math.PI * 2);
            g.fill();
            g.drawImage(hoja, paso.cuadro * 48, 0, 48, 64, px - anchoSprite / 2, py - altoSprite * 0.88, anchoSprite, altoSprite);
            if (!primero) primero = { x: px, y: py, h: altoSprite };
          }
          if (primero && grupo.cantidad > 1) {
            const texto = `×${grupo.cantidad}`;
            const fs = Math.max(8, Math.min(12, 8 + z));
            g.font = `900 ${fs}px system-ui, sans-serif`;
            const tw = g.measureText(texto).width + 9;
            const bx = primero.x + 6, by = primero.y - primero.h - 7;
            g.fillStyle = "rgba(17,25,18,0.94)";
            g.strokeStyle = "#e6c65d";
            g.lineWidth = 1.3;
            g.beginPath();
            g.roundRect(bx - tw / 2, by - fs / 2, tw, fs + 5, 5);
            g.fill();
            g.stroke();
            g.fillStyle = "#fff2bd";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(texto, bx, by + 1);
            g.textAlign = "start";
            g.textBaseline = "alphabetic";
          }
          indiceGlobal += visibles;
          anillo++;
        }
        g.restore();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [listo, thumbs, pos, explored, regionesOk, propio, terr, perimetros, lotes, comprados, sel, edificios, edSel, colocando, patrullas, spritesPatrulla]);

  // Arrastrar, acercar (rueda / pellizco) y tocar.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !listo) return;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const clampZ = (z: number) => Math.min(ZMAX, Math.max(fitZ() * 0.9, z));
    const clampXY = () => {
      cam.current.x = Math.min(MUNDO, Math.max(0, cam.current.x));
      cam.current.y = Math.min(MUNDO, Math.max(0, cam.current.y));
    };
    const toWorld = (px: number, py: number) => {
      const r = el.getBoundingClientRect();
      const { x, y, z } = cam.current;
      return { x: (px - r.left - r.width / 2) / z + x, y: (py - r.top - r.height / 2) / z + y };
    };
    /** Acerca o aleja dejando fijo el punto del mundo que está bajo (px, py). */
    const zoomEn = (px: number, py: number, k: number) => {
      const w = toWorld(px, py);
      cam.current.z = clampZ(cam.current.z * k);
      const r = el.getBoundingClientRect();
      cam.current.x = w.x - (px - r.left - r.width / 2) / cam.current.z;
      cam.current.y = w.y - (py - r.top - r.height / 2) / cam.current.z;
      clampXY();
    };
    const isUi = (e: Event) => Boolean((e.target as HTMLElement | null)?.closest("button, [role=dialog]"));
    const down = (e: PointerEvent) => { if (isUi(e)) return; vuelo.current = null; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) {
        const ct = colocandoRef.current, cx = ctxRef.current;
        if (ct && cx) {
          if (buildInFlightRef.current) return;
          const w0 = toWorld(e.clientX, e.clientY);
          const fx = Math.round(w0.x), fy = Math.round(w0.y);
          const v = puedeConstruir(cx, ct, fx, fy);
          fantasma.current = { x: fx, y: fy, ok: v.ok, motivo: v.ok ? "" : v.motivo };
          setMotivoFant(v.ok ? "" : v.motivo);
          reanimar.current = true;
          return;
        }
        // Sin arrastrar: ilumina la parcela libre bajo el cursor.
        const w = toWorld(e.clientX, e.clientY);
        const h = cam.current.z >= 0.1 ? lotesRef.current.find((l) => !compradosRef.current.has(l.id) && !l.bloqueo && Math.hypot(w.x - l.x, w.y - l.y) < l.r && dentroPoly(l.poly, w.x, w.y)) : undefined;
        const id = h ? h.id : null;
        if (id !== hoverLote.current) { hoverLote.current = id; el.style.cursor = id === null ? "" : "pointer"; reanimar.current = true; }
        return;
      }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a2, b2] = [...pts.values()];
        const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (d0 > 0) zoomEn((a2.x + b2.x) / 2, (a2.y + b2.y) / 2, d1 / d0);
        pinch = 1;
        moved = 99;
        return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      moved += Math.abs(dx) + Math.abs(dy);
      cam.current.x -= dx / cam.current.z;
      cam.current.y -= dy / cam.current.z;
      clampXY();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size === 0) pinch = 0; return; }
      if (moved > 8) return;
      const w = toWorld(e.clientX, e.clientY);
      const z = cam.current.z;
      const ct = colocandoRef.current, cx = ctxRef.current;
      if (ct && cx) {
        // Con una construcción pendiente no se hace nada: ni mover el fantasma ni confirmar otra.
        if (buildInFlightRef.current) return;
        const fx = Math.round(w.x), fy = Math.round(w.y);
        const v = puedeConstruir(cx, ct, fx, fy);
        const antes = fantasma.current;
        const tactil = e.pointerType !== "mouse";
        // En ratón, el clic confirma el sitio bajo el cursor. En táctil, el primer toque coloca la vista previa
        // y el segundo, sobre el mismo punto, confirma (así no hay construcciones accidentales).
        const confirma = !tactil || (antes?.ok === true && Math.hypot(antes.x - fx, antes.y - fy) * z < 28);
        const sitio = tactil && antes && confirma ? { x: antes.x, y: antes.y } : { x: fx, y: fy };
        const vf = tactil && antes && confirma ? puedeConstruir(cx, ct, sitio.x, sitio.y) : v;
        fantasma.current = { x: sitio.x, y: sitio.y, ok: vf.ok, motivo: vf.ok ? "" : vf.motivo };
        setMotivoFant(vf.ok ? (tactil && !confirma ? "Toca otra vez el mismo punto para construir aquí." : "") : vf.motivo);
        if (vf.ok && confirma) confirmarConstruccionRef.current(ct, sitio.x, sitio.y);
        else if (vf.ok && tactil) setMotivoFant("Toca otra vez el mismo punto para construir aquí.");
        reanimar.current = true;
        return;
      }
      if (z >= 0.1) {
        const hitE = Object.values(edificiosRef.current).flat().find((ed) => { const t = TIPO_POR_ID.get(ed.tipo); if (!t) return false; const h2 = huella(t, ed.x, ed.y); return w.x >= h2.x0 && w.x <= h2.x1 && w.y >= h2.y0 - t.h && w.y <= h2.y1; });
        if (hitE) { const t = TIPO_POR_ID.get(hitE.tipo)!; setSel(null); setEdSel({ e: hitE, t }); reanimar.current = true; return; }
      }
      // Toque sobre un banderín agrupado: acerca ahí.
      const cerca = pos.filter((f) => Math.hypot((f.px - w.x) * z, (f.py - w.y) * z) < 20);
      const hit = [...pos].reverse().find((f) => {
        const wpx = ancho(f);
        const full = wpx * z >= 70;
        return full ? Math.abs(w.x - f.px) < wpx * 0.5 && Math.abs(w.y - f.py) < wpx * (ALTO_REINO / ANCHO_REINO) * 0.55 : Math.hypot((f.px - w.x) * z, (f.py - w.y) * z) < 20;
      });
      if (hit && !(cerca.length > 1 && !dibujaCiudad(anchoCiudad(1), z))) return setSel({ kind: "clan", f: hit });
      // Un lote libre de mi clan: se abre la ficha de compra con el tamaño y el precio.
      const lot = z >= 0.1 ? lotesRef.current.find((l) => !compradosRef.current.has(l.id) && Math.hypot(w.x - l.x, w.y - l.y) < l.r && dentroPoly(l.poly, w.x, w.y)) : undefined;
      if (lot) {
        reanimar.current = true;
        setSel({ kind: "lote", l: lot, arboles: null });
        void import("@/lib/game/clanes/mundo/objetos").then(({ objetosEn }) => {
          const n = objetosEn(lot.x - lot.r, lot.y - lot.r, lot.x + lot.r, lot.y + lot.r, 0, true)
            .filter((o) => /^(sr:arbol|sv:tree|p:palma|p:acacia)/.test(o.k) && dentroPoly(lot.poly, o.x, o.y)).length;
          setSel((cur) => (cur?.kind === "lote" && cur.l.id === lot.id ? { kind: "lote", l: lot, arboles: n } : cur));
        });
        return;
      }
      if (cerca.length > 1) { vuelo.current = { from: { ...cam.current }, to: { x: w.x, y: w.y, z: Math.min(ZMAX, z * 3.2) }, t0: performance.now(), dur: 900 }; return; }
      let zona: Zona | null = null;
      let bd = Infinity;
      for (const zn of ZONAS) { const d = Math.hypot(w.x - zn.x, w.y - zn.y) / zn.r; if (d < 1 && d < bd) { bd = d; zona = zn; } }
      setSel(zona && regionesOk.has(zona.id) ? { kind: "zona", z: zona } : null);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      vuelo.current = null;
      zoomEn(e.clientX, e.clientY, e.deltaY < 0 ? 1.18 : 1 / 1.18);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [listo, pos, regionesOk]);

  const volar = (to: Cam, dur = 900) => {
    vuelo.current = { from: { ...cam.current }, to, t0: ahora(), dur };
  };
  const ultimoFoco = useRef(0);
  useEffect(() => {
    if (!foco || !listo || foco.k === ultimoFoco.current) return;
    ultimoFoco.current = foco.k;
    vuelo.current = { from: { ...cam.current }, to: { x: foco.x, y: foco.y, z: Math.min(ZMAX, Math.max(fitZ() * 0.9, foco.z)) }, t0: performance.now(), dur: 1400 };
  }, [foco, listo]);
  const zoom = (k: number) => volar({ x: cam.current.x, y: cam.current.y, z: Math.min(ZMAX, Math.max(fitZ() * 0.9, cam.current.z * k)) }, 350);
  const irA = (f: Pos) => {
    const el = wrap.current;
    const zc = el ? zoomParaCiudad(ancho(f), el.clientWidth, el.clientHeight, f.id === propio ? 0.9 : 0.6, contenidoCiudad(f.nivel)) : 1.7;
    // Tu clan siempre se encuadra completo y cómodo; otro clan solo se acerca si estabas más lejos.
    volar({ x: f.px, y: f.py - ancho(f) * 0.03, z: f.id === propio ? zc : Math.max(cam.current.z, zc) }); setSel(f.id === propio ? null : { kind: "clan", f }); };
  // Laboratorio: al entrar se guarda la cámara y se muestra todo el mundo; al salir se vuelve donde estabas.
  // Se sueltan selecciones y colocaciones pendientes para que nada del laboratorio sobreviva a la vista normal.
  const [labFoco, setLabFoco] = useState<string | null>(null);
  const camAntesLab = useRef<Cam | null>(null);
  const labPrev = useRef(false);
  useEffect(() => {
    if (labPrev.current === labActivo) return;
    labPrev.current = labActivo;
    const t = window.setTimeout(() => {
      setSel(null); setEdSel(null); setColocando(null); setMoviendo(null); setLabFoco(null); setMotivoFant("");
      fantasma.current = null; reanimar.current = true;
      if (!listo) return;
      let to: Cam | null = null;
      if (labActivo) { camAntesLab.current = { x: cam.current.x, y: cam.current.y, z: cam.current.z }; to = { x: MUNDO / 2, y: MUNDO / 2, z: Math.max(fitZ() * 0.98, 0.03) }; }
      else if (camAntesLab.current) { to = camAntesLab.current; camAntesLab.current = null; }
      if (to) vuelo.current = { from: { x: cam.current.x, y: cam.current.y, z: cam.current.z }, to, t0: performance.now(), dur: 1100 };
    }, 0);
    return () => window.clearTimeout(t);
  }, [labActivo, listo]);

  // Laboratorio: encuadra TODO el territorio del reino (base + parcelas compradas), no solo la ciudad del centro.
  const irAEscenario = (id: string) => {
    const f = pos.find((q) => q.id === id);
    if (!f) return;
    setLabFoco(id);
    const el = wrap.current;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of terr) if (c.clan === id && c.poly) for (const [x, y] of c.poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!el || !isFinite(x0)) { irA(f); return; }
    const z = Math.min(ZMAX, Math.max(fitZ() * 0.9, Math.min((el.clientWidth * 0.9) / (x1 - x0), (el.clientHeight * 0.66) / (y1 - y0))));
    volar({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 + (y1 - y0) * 0.06, z });
    setSel(id === propio ? null : { kind: "clan", f });
  };
  const labActual = laboratorio?.escenarios.find((e) => e.id === labFoco) ?? null;
  const mio = pos.find((f) => f.id === propio);
  const rivales = pos.filter((f) => f.id !== propio).sort((a, b) => Math.abs(a.nivel - (mio?.nivel ?? 1)) - Math.abs(b.nivel - (mio?.nivel ?? 1)));

  return (
    <section className={styles.mundo}>
      <div ref={wrap} className={styles.mundoMapa} role="application" aria-label="Mapa del mundo de los clanes. Arrastra para moverte, pellizca para acercar y toca una fortaleza.">
        <canvas ref={canvas} className={styles.mundoCanvas} />
        <canvas ref={cielo} className={styles.mundoCielo} aria-hidden="true" />
        {!listo && (
          <div className={styles.mundoCargando} role="status">
            <p>Dibujando el mundo… {Math.round(prog * 100)}%</p>
          </div>
        )}
        {laboratorio && (
          <div className={styles.labCaja}>
            {!laboratorio.activo ? (
              <button type="button" className={styles.labBoton} onClick={laboratorio.alternar} title="Compara ocho fortalezas a nivel 40 con distintas parcelas. Es solo una vista de prueba: no guarda nada.">LABORATORIO DE REINOS</button>
            ) : (
              <div className={styles.labBarra} role="region" aria-label="Laboratorio de Reinos">
                <div className={styles.labFila}>
                  <p className={styles.labAviso}><b>MODO LABORATORIO</b> · reinos de demostración · no se guarda nada</p>
                  <button type="button" className={styles.labSalir} onClick={laboratorio.alternar}>Salir del laboratorio</button>
                </div>
                <div className={styles.labChips}>
                  <button type="button" data-activo={labFoco === null || undefined} onClick={() => { setLabFoco(null); setSel(null); volar({ x: MUNDO / 2, y: MUNDO / 2, z: Math.max(fitZ() * 0.98, 0.03) }, 900); }}>Ver todos</button>
                  {laboratorio.escenarios.filter((e) => pos.some((q) => q.id === e.id)).map((e) => (
                    <button key={e.id} type="button" data-activo={labFoco === e.id || undefined} title={e.detalle} onClick={() => irAEscenario(e.id)}>{e.nombre}</button>
                  ))}
                </div>
                {labActual && <p className={styles.labDetalle}><b>{labActual.nombre}</b> · {labActual.detalle}</p>}
                {laboratorio.aviso && <p className={styles.labDiag} role="status">{laboratorio.aviso}</p>}
                {laboratorio.diagnostico.map((d) => <p key={d} className={styles.labDiag}>{d}</p>)}
              </div>
            )}
          </div>
        )}
        <div className={styles.mundoZoom}>
          <button type="button" aria-label="Acercar" onClick={() => zoom(1.9)}>+</button>
          <button type="button" aria-label="Alejar" onClick={() => zoom(1 / 1.9)}>−</button>
          <button type="button" aria-label="Ver todo el mundo" onClick={() => volar({ x: MUNDO / 2, y: MUNDO / 2, z: Math.max(fitZ() * 0.98, 0.03) })}>Todo</button>
          {mio && <button type="button" aria-label="Ir a mi fortaleza" onClick={() => irA(mio)}>Mi clan</button>}
          {mio && puedeComprar && despejeActivo && !bosquesDespejados.includes(mio.id) && (
            <button type="button" aria-label="Despejar vegetación del territorio" disabled={despejando} title="Retira árboles, arbustos y rocas del territorio base de tu clan" onClick={() => setConfirmarDespeje(true)}>
              Despejar bosque
            </button>
          )}
        </div>
        {confirmarDespeje && (
          <div className={styles.despejeOverlay} onClick={() => !despejando && setConfirmarDespeje(false)}>
            <section className={styles.despejeDialog} role="dialog" aria-modal="true" aria-labelledby="despejeTitulo" aria-describedby="despejeDescripcion" onClick={(event) => event.stopPropagation()}>
              <button type="button" className={styles.despejeCerrar} aria-label="Cerrar" disabled={despejando} onClick={() => setConfirmarDespeje(false)}>×</button>
              <div className={styles.despejeCabecera}>
                <div className={styles.despejeIlustracion} aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="52" height="52" fill="none">
                    <path d="M32 5 17 28h9L14 43h36L38 28h9L32 5Z" fill="#27834B" stroke="#173B27" strokeWidth="3" strokeLinejoin="round"/>
                    <path d="M28 43h8v13h-8z" fill="#8A592D" stroke="#452B19" strokeWidth="3"/>
                    <path d="m47 9 9 9m0-9-9 9" stroke="#F9D45B" strokeWidth="3" strokeLinecap="round"/>
                  </svg>
                </div>
                <div>
                  <span className={styles.despejeEyebrow}>GESTIÓN DEL REINO</span>
                  <h2 id="despejeTitulo">Despejar territorio</h2>
                  <p id="despejeDescripcion">Prepara el terreno para ampliar tu reino y construir nuevas zonas.</p>
                </div>
              </div>
              <div className={styles.despejeDetalles}>
                <div><b>Zona afectada</b><span>Territorio base de tu clan</span></div>
                <div><b>Coste</b><span>Gratis · sin PeakCoins ni honor</span></div>
                <div><b>Se retira</b><span>Árboles, arbustos y rocas naturales</span></div>
                <div><b>Protección</b><span>Las propiedades de otros clanes no se tocan</span></div>
              </div>
              <div className={styles.despejeAcciones}>
                <button type="button" className={styles.despejeCancelar} disabled={despejando} onClick={() => setConfirmarDespeje(false)}>Cancelar</button>
                <button type="button" className={styles.despejeConfirmar} disabled={despejando} onClick={() => void ejecutarDespeje()}>
                  {despejando ? <><span className={styles.despejeSpinner}/> Despejando…</> : "Despejar bosque"}
                </button>
              </div>
            </section>
          </div>
        )}
        {catalogo && !colocando && (
          <div className={`${styles.mundoFicha} ${styles.catalogo}`} role="dialog" aria-label="Construir">
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setCatalogo(false)}>×</button>
            <h3>Construir en tu reino</h3>
            <p className={styles.fichaNota}>Honor disponible: <b>{honor == null ? "—" : honor.toLocaleString("es-CO")}</b>. Elige un edificio y colócalo dentro de tus propiedades.</p>
            <div className={styles.distritos} role="tablist">
              {DISTRITOS.map((d) => <button key={d.id} type="button" role="tab" aria-selected={distrito === d.id} data-on={distrito === d.id} onClick={() => setDistrito(d.id)}>{d.nombre}</button>)}
            </div>
            <ul className={styles.edLista}>
              {CATALOGO.filter((t) => t.distrito === distrito).map((t) => {
                const bloqueadoNivel = nivelPropio < t.requiereNivel;
                const faltaHonor = honor != null && honor < t.honor;
                return (
                  <li key={t.id} data-locked={bloqueadoNivel || undefined}>
                    <div>
                      <b>{t.nombre}</b>
                      <small>{t.nota} · {t.w}×{t.h} m{bloqueadoNivel ? ` · Se desbloquea en nivel ${t.requiereNivel}` : ""}</small>
                    </div>
                    <button type="button" className={styles.btnGold} disabled={bloqueadoNivel || faltaHonor} onClick={() => { setColocando(t); setCatalogo(false); limpiarFant(); setMotivoFant(""); }}>
                      {bloqueadoNivel ? `Nivel ${t.requiereNivel}` : faltaHonor ? `Faltan ${(t.honor - (honor ?? 0)).toLocaleString("es-CO")} honor` : `${t.honor} honor`}
                    </button>
                  </li>
                );
              })}
              {!CATALOGO.some((t) => t.distrito === distrito) && <li><small>Pronto: aún no hay edificios en este distrito.</small></li>}
            </ul>
          </div>
        )}
        {colocando && (
          <div className={`${styles.mundoFicha} ${styles.colocando}`} role="status">
            <h3>{colocando.nombre} · {colocando.honor} honor</h3>
            <p className={styles.fichaNota}>{construyendo ? "Construyendo…" : motivoFant || "Mueve el cursor sobre tu terreno y haz clic para construir. En pantallas táctiles toca dos veces el mismo punto."}</p>
            <button type="button" className={styles.btnDanger} disabled={construyendo} onClick={() => { setColocando(null); setMoviendo(null); limpiarFant(); setCatalogo(!moviendo); }}>Cancelar</button>
          </div>
        )}
        {edSel && !colocando && (
          <div className={styles.mundoFicha} role="dialog" aria-label={edSel.t.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setEdSel(null)}>×</button>
            <p className={styles.fichaKicker}>{DISTRITOS.find((d) => d.id === edSel.t.distrito)?.nombre}</p>
            <h3>{edSel.t.nombre}</h3>
            <p className={styles.fichaNota}>{edSel.t.nota} Ocupa {edSel.t.w}×{edSel.t.h} m.</p>
            {puedeComprar && Object.entries(edificios).some(([cid, l]) => cid === propio && l.some((q) => q.id === edSel.e.id)) && (
              <button type="button" className={styles.btnGold} disabled={busy} onClick={() => { setMoviendo(edSel.e.id); setColocando(edSel.t); setEdSel(null); limpiarFant(); setMotivoFant(""); }}>Mover</button>
            )}
            {puedeComprar && Object.entries(edificios).some(([cid, l]) => cid === propio && l.some((q) => q.id === edSel.e.id)) && (
              <button type="button" className={styles.btnDanger} disabled={busy} onClick={async () => { if (labRef.current) return; setBusy(true); await onDemoler(edSel.e.id); setBusy(false); setEdSel(null); }}>{busy ? "Demoliendo…" : "Demoler (no devuelve honor)"}</button>
            )}
          </div>
        )}
        {sel?.kind === "clan" && (
          <div className={styles.mundoFicha} role="dialog" aria-label={sel.f.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <h3><span className={styles.mundoNivel} style={{ background: sel.f.color }}>{sel.f.nivel}</span> {sel.f.nombre} <small>[{sel.f.etiqueta}]</small></h3>
            {esIdLaboratorio(sel.f.id)
              ? <p>{ETAPAS[sel.f.etapa - 1]} · nivel {sel.f.nivel} de 40 · {ZONA_POR_ID.get(sel.f.region)?.nombre ?? sel.f.region}</p>
              : <p>{ETAPAS[sel.f.etapa - 1]} · nivel {sel.f.nivel} de 40 · {sel.f.honor_total} de honor · {ZONA_POR_ID.get(sel.f.region)?.nombre ?? sel.f.region}</p>}
            {esIdLaboratorio(sel.f.id) ? (
              <p className={styles.meta}>Reino de demostración del laboratorio: {laboratorio?.escenarios.find((e) => e.id === sel.f.id)?.detalle ?? "sin detalle"}. No es un clan real y no se guarda.</p>
            ) : sel.f.id === propio ? (
              <p className={styles.meta}>Esta es tu fortaleza.</p>
            ) : puedeAtacar ? (
              <button type="button" className={styles.btnDanger} disabled={guerraViva} onClick={() => onAtacar(sel.f)}>
                {guerraViva ? "Ya tienes una guerra en curso" : "Declarar guerra (12 h)"}
              </button>
            ) : (
              <p className={styles.meta}>{propio ? "Solo el líder o un colíder pueden declarar la guerra." : "Funda o únete a un clan para atacar."}</p>
            )}
          </div>
        )}
        {sel?.kind === "lote" && (
          <div className={`${styles.mundoFicha} ${styles.fichaTerreno}`} role="dialog" aria-label="Comprar terreno" data-tipo={sel.l.tipo}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <p className={styles.fichaKicker}>{sel.l.bloqueo ? "Terreno no disponible" : sel.l.tipo === "bosque" ? "Terreno de bosque" : "Terreno despejado"}</p>
            <h3>{sel.l.area.toLocaleString("es-CO")} m² para tu fortaleza</h3>
            <ul className={styles.fichaDatos}>
              <li><span>Superficie</span><b>{sel.l.area.toLocaleString("es-CO")} m²</b></li>
              {sel.l.tipo === "bosque" && <li><span>Árboles que se talan</span><b>{sel.arboles == null ? "contando…" : sel.arboles.toLocaleString("es-CO")}</b></li>}
              <li><span>Precio</span><b className={styles.precio}><Moneda />{sel.l.precio.toLocaleString("es-CO")}</b></li>
              {coins != null && <li><span>Tienes</span><b className={styles.precio}><Moneda />{coins.toLocaleString("es-CO")}</b></li>}
            </ul>
            {sel.l.bloqueo ? <p className={styles.fichaAviso}>{MOTIVO_BLOQUEO[sel.l.bloqueo]}</p> : null}
            {!sel.l.bloqueo && <p className={styles.fichaNota}>{sel.l.tipo === "bosque" ? "Al comprarlo, los árboles desaparecen y tu territorio crece hasta ahí." : "Al comprarlo, tu territorio crece hasta ahí y tu fortaleza puede seguir expandiéndose."}{sel.l.anillo === 1 ? " Es el segundo anillo: ya tienes el de adentro." : ""}</p>}
            {sel.l.bloqueo ? null : !terrenosActivos ? (
              <p className={styles.fichaAviso}>La compra de terrenos se activa cuando el servidor reciba la actualización. Todavía no se cobra nada.</p>
            ) : !puedeComprar ? (
              <p className={styles.fichaAviso}>Solo el líder o un colíder pueden comprar terreno.</p>
            ) : coins != null && coins < sel.l.precio ? (
              <p className={styles.fichaAviso}>Te faltan {(sel.l.precio - coins).toLocaleString("es-CO")} <Moneda />.</p>
            ) : null}
            {!sel.l.bloqueo && <button type="button" className={styles.btnGold} disabled={busy || !terrenosActivos || !puedeComprar || (coins != null && coins < sel.l.precio)}
              onClick={async () => { if (labRef.current) return; setBusy(true); await onComprar(sel.l); setBusy(false); setSel(null); }}>
              {busy ? "Comprando…" : `Comprar terreno · ${sel.l.precio.toLocaleString("es-CO")}`}
            </button>}
          </div>
        )}
        {sel?.kind === "zona" && (
          <div className={styles.mundoFicha} role="dialog" aria-label={sel.z.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <h3>{sel.z.nombre}</h3>
            <p>{sel.z.resumen} {explored.has(sel.z.id) ? "Ya la exploraste. Vuelve a explorarla para encontrar clanes nuevos." : "Está cubierta de nubes: explórala para descubrir las fortalezas que hay aquí."}</p>
            <button type="button" className={styles.btnGold} disabled={busy || labActivo} onClick={async () => { if (labRef.current) return; setBusy(true); await onExplorar(sel.z.id); setBusy(false); setSel(null); }}>
              {busy ? "Explorando…" : explored.has(sel.z.id) ? "Volver a explorar" : "Explorar región"}
            </button>
          </div>
        )}
      </div>
      <aside className={styles.mundoLista} data-abierta={lista || undefined}>
        <button type="button" className={styles.mundoListaBtn} aria-expanded={lista} onClick={() => setLista((v) => !v)}>
          Clanes en el mapa{rivales.length ? ` (${rivales.length})` : ""}
        </button>
        {lista && (
          <div className={styles.mundoListaCuerpo}>
            {!propio && <button type="button" className={styles.btnGold} onClick={onFundar}>Fundar mi clan · 250 <Moneda /></button>}
            {rivales.length ? (
              <ul>
                {rivales.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => { irA(f); setLista(false); }}>
                      <span className={styles.mundoNivel} style={{ background: f.color }}>{f.nivel}</span>
                      <span><b>{f.nombre}</b><small>{ETAPAS[f.etapa - 1]} · {f.honor_total} honor</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aún no conoces otros clanes. Toca una región con nubes y explórala para encontrar rivales.</p>
            )}
          </div>
        )}
        {!propio && !lista && <button type="button" className={styles.btnGold} onClick={onFundar}>Fundar mi clan · 250 <Moneda /></button>}
      </aside>
    </section>
  );
}

function Moneda() {
  return <MonedaImg size={18} className={styles.moneda} />;
}

/** Banderín de un clan visto de lejos: asta, bandera con su color y el nivel. */
function banderin(g: CanvasRenderingContext2D, x: number, y: number, color: string, nivel: string, mio: boolean) {
  const s = mio ? 1.25 : 1;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = "rgba(0,0,0,0.28)";
  g.beginPath();
  g.ellipse(0, 1, 8, 3, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#2a1d10";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -30);
  g.stroke();
  g.beginPath();
  g.moveTo(1, -31);
  g.lineTo(21, -31);
  g.lineTo(16, -23);
  g.lineTo(21, -15);
  g.lineTo(1, -15);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.lineWidth = mio ? 2.5 : 1.8;
  g.strokeStyle = mio ? "#ffd54a" : "#ffffff";
  g.stroke();
  g.fillStyle = "#fff";
  g.font = "800 10px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(nivel, 9, -22.5);
  g.restore();
}

/** Placa con el nivel y el nombre del clan. */
function placa(g: CanvasRenderingContext2D, f: Pos, x: number, y: number, grande: boolean) {
  g.font = `800 ${grande ? 12 : 11}px system-ui, sans-serif`;
  const tw = g.measureText(f.nombre).width + 34;
  g.fillStyle = "rgba(13,20,36,0.9)";
  g.beginPath();
  g.roundRect(x - tw / 2, y - 11, tw, 22, 11);
  g.fill();
  g.fillStyle = f.color;
  g.beginPath();
  g.arc(x - tw / 2 + 11, y, 9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.font = "800 10px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText(String(f.nivel), x - tw / 2 + 11, y + 0.5);
  g.font = `800 ${grande ? 12 : 11}px system-ui, sans-serif`;
  g.textAlign = "left";
  g.fillText(f.nombre, x - tw / 2 + 24, y + 0.5);
  g.textAlign = "center";
}

type PropsMundo = Parameters<typeof MundoClanesBase>[0];

/**
 * Mapa de Clanes con el Laboratorio de Reinos.
 *
 * Con el laboratorio apagado, el mapa recibe exactamente las propiedades reales. Con el laboratorio encendido recibe una
 * COPIA derivada (mi reino al máximo con las 16 parcelas + siete reinos de demostración) y ninguna acción de escritura:
 * comprar, construir, mover, demoler, despejar, explorar, atacar y fundar se reemplazan por funciones que solo muestran un aviso.
 * Nada de lo que viene del servidor se modifica: al salir, el mapa vuelve a recibir las propiedades originales.
 */
export default function MundoClanes(props: PropsMundo) {
  const [lab, setLab] = useState(false);
  const [aviso, setAviso] = useState("");
  const { fortalezas, propio, terrenos, bosquesDespejados, regiones, exploradas } = props;
  const proyeccion = useMemo(
    () => (lab ? proyectarLaboratorio({ fortalezas, propio, terrenos, bosquesDespejados, regiones, exploradas }) : null),
    [lab, fortalezas, propio, terrenos, bosquesDespejados, regiones, exploradas],
  );
  const ui = useMemo<LaboratorioUI>(() => ({
    activo: lab,
    alternar: () => { setAviso(""); setLab((v) => !v); },
    escenarios: proyeccion?.escenarios ?? [],
    diagnostico: proyeccion?.diagnostico ?? [],
    aviso,
  }), [lab, proyeccion, aviso]);
  if (!proyeccion) return <MundoClanesBase {...props} laboratorio={ui} />;

  const no = (que: string) => setAviso(`Laboratorio: ${que} está desactivado. Es solo una vista de prueba y no se guarda nada.`);
  const efectivas: PropsMundo = {
    ...props,
    fortalezas: proyeccion.fortalezas,
    terrenos: proyeccion.terrenos,
    nivelesPropias: proyeccion.nivelesPropias,
    regiones: proyeccion.regiones,
    exploradas: proyeccion.exploradas,
    puedeAtacar: false,
    puedeComprar: false,
    despejeActivo: false,
    edificiosActivos: false,
    onComprar: async () => no("comprar terrenos"),
    onDespejar: async () => { no("despejar bosques"); return false; },
    onConstruir: async () => { no("construir"); return false; },
    onMover: async () => { no("mover edificios"); return false; },
    onDemoler: async () => no("demoler"),
    onExplorar: async () => no("explorar regiones"),
    onAtacar: () => no("declarar guerras"),
    onFundar: () => no("fundar clanes"),
  };
  return <MundoClanesBase {...efectivas} laboratorio={ui} />;
}
