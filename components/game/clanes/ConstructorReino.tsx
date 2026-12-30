"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/game/clanes/constructor.module.css";
import { lineaCeldas, recinto, type Celda } from "@/lib/game/clanes/constructor/autotile";
import { CATALOGO, CATALOGO_CONSTRUCCIONES, CATALOGO_DETALLES, CATEGORIAS, CELDA, PIEZA_POR_ID, SIN_ARTE, celdasPrefabGirada, huellaGirada, type Categoria, type Pieza } from "@/lib/game/clanes/constructor/catalogo";
import { celdaDeMundo, huellaDe, ocupacion, validarPieza, zonasDelClan, MAX_LOTE, type Contexto, type PiezaColocada } from "@/lib/game/clanes/constructor/colocar";
import { bordesUnion } from "@/lib/game/clanes/mundo/territorio";
import type { Cam as CamaraMundo, Vista } from "@/lib/game/clanes/mundo/vista";
import { suscribirVistaCompartida, vistaCompartidaActual } from "@/lib/game/clanes/mundo/vista-compartida";
import { alCargarImagen, dibujarReino, precargar, type Camara, type Fantasma } from "@/lib/game/clanes/constructor/render";

type Modo = "mirar" | "colocar" | "mover" | "quitar";
type Herramienta = "una" | "linea" | "recinto";
const POLL_MS = 4000;
const fmt = (n: number) => n.toLocaleString("es-CO");

async function llamar<T>(url: string, body?: Record<string, unknown>): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T & { error?: string } };
}

type EstadoServidor = { piezas: PiezaColocada[]; honor: number; puede: boolean; activo: boolean; version?: string };

/** Miniatura de una pieza del catálogo: primer cuadro (o el tile lleno del muro), con escala entera y sin suavizado. */
function Miniatura({ p }: { p: Pieza }) {
  if (p.tipo === "prefab" && p.prefab) {
    const base = PIEZA_POR_ID.get(p.prefab.base);
    const celdas = celdasPrefabGirada(p, 0);
    const escala = Math.min(0.5, 68 / (p.huella[0] * CELDA), 44 / (p.huella[1] * CELDA));
    const celda = CELDA * escala;
    return (
      <span className={styles.mini} aria-hidden="true">
        <span className={styles.miniPrefab} style={{ gridTemplateColumns: `repeat(${p.huella[0]}, ${celda}px)`, gridTemplateRows: `repeat(${p.huella[1]}, ${celda}px)` }}>
          {celdas.map(([x, y]) => (
            <i key={`${x},${y}`} style={{
              gridColumn: x + 1, gridRow: y + 1, width: celda, height: celda,
              backgroundImage: base ? `url(${base.sprite})` : undefined,
              backgroundSize: base ? `${base.pxW * escala}px ${base.pxH * escala}px` : undefined,
              backgroundPosition: `-${6 * CELDA * escala}px -${5 * CELDA * escala}px`,
            }} />
          ))}
        </span>
      </span>
    );
  }
  const esAuto = p.tipo === "autotile";
  const fw = esAuto ? CELDA : p.frameW, fh = esAuto ? CELDA : p.frameH;
  const k = Math.max(1, Math.min(4, Math.floor(72 / Math.max(fw, fh))));
  const ox = esAuto ? 6 * CELDA : 0, oy = esAuto ? 5 * CELDA : 0;
  return (
    <span className={styles.mini} aria-hidden="true">
      <span style={{ width: fw * k, height: fh * k, backgroundImage: `url(${p.sprite})`, backgroundSize: `${p.pxW * k}px ${p.pxH * k}px`, backgroundPosition: `-${ox * k}px -${oy * k}px` }} />
    </span>
  );
}

export default function ConstructorReino({ plaza, nivel, lotes, edificiosViejos, honorInicial, colorClan, modoAdmin = false }: {
  /** Cuenta admin en modo de pruebas: el servidor no cobra honor. */
  modoAdmin?: boolean;
  plaza: { x: number; y: number };
  nivel: number;
  lotes: number[];
  edificiosViejos: { x: number; y: number; w: number; h: number }[];
  honorInicial: number;
  colorClan: string;
  avisar: (tipo: "ok" | "error", titulo: string, detalle?: string) => void;
}) {
  const [srv, setSrv] = useState<EstadoServidor>({ piezas: [], honor: honorInicial, puede: false, activo: true });
  const [modo, setModo] = useState<Modo>("mirar");
  const [herr, setHerr] = useState<Herramienta>("una");
  const [sel, setSel] = useState<string | null>(null);
  const [rot, setRot] = useState(0);
  const [cat, setCat] = useState<Categoria | "todas">("todas");
  const [vistaCatalogo, setVistaCatalogo] = useState<"construcciones" | "detalles">("construcciones");
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [moviendo, setMoviendo] = useState<string | null>(null);
  const [pista, setPista] = useState<string>("");
  const [panelAbierto, setPanelAbierto] = useState(true);
  const [vistaMapa, setVistaMapa] = useState<Vista | null>(() => vistaCompartidaActual());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cajaRef = useRef<HTMLDivElement | null>(null);
  const cam = useRef<Camara>({ offX: 0, offY: 0, z: 2 });
  const tam = useRef({ w: 800, h: 500 });
  const cursor = useRef<{ gx: number; gy: number; dentro: boolean }>({ gx: 0, gy: 0, dentro: false });
  const ancla = useRef<Celda | null>(null);
  const sucio = useRef(true);
  const arrastre = useRef<{ x: number; y: number; ox: number; oy: number; mov: boolean; id: number } | null>(null);
  // Trazos de construcción: pincel libre o línea recta, enviados como un único lote al soltar.
  const trazo = useRef<Celda[]>([]);
  const trazoSet = useRef(new Set<string>());
  const pintando = useRef(false);
  const modoTrazo = useRef<Herramienta>("una");
  const estado = useRef({ modo, herr, sel, rot, moviendo, ocupado });
  const piezasRef = useRef<PiezaColocada[]>([]);
  const saldoLocal = useRef(honorInicial);
  const escriturasPendientes = useRef(0);
  const colaEscrituras = useRef<Promise<void>>(Promise.resolve());
  const idsServidor = useRef<Map<string, string>>(new Map());
  const origenesTemporales = useRef<Map<string, PiezaColocada>>(new Map());
  const idsFallidos = useRef<Set<string>>(new Set());
  useEffect(() => { estado.current = { modo, herr, sel, rot, moviendo, ocupado }; sucio.current = true; });

  // El padre crea `plaza` en cada render: se fija por coordenadas para no recalcular el reino.
  const { x: plazaX, y: plazaY } = plaza;
  const plazaFija = useMemo(() => ({ x: plazaX, y: plazaY }), [plazaX, plazaY]);
  const ctx: Contexto = useMemo(() => ({ plaza: plazaFija, nivel, lotes, piezas: srv.piezas, edificiosViejos }), [plazaFija, nivel, lotes, srv.piezas, edificiosViejos]);
  const ctxRef = useRef(ctx);
  useEffect(() => { ctxRef.current = ctx; piezasRef.current = srv.piezas; cacheVal.current.clear(); sucio.current = true; }, [ctx, srv.piezas]);
  const zonas = useMemo(() => zonasDelClan(plazaFija, nivel, lotes), [plazaFija, nivel, lotes]);
  const bordeTerritorio = useMemo(() => bordesUnion(zonas), [zonas]);
  const ocup = useMemo(() => ocupacion(srv.piezas), [srv.piezas]);
  const ocupRef = useRef(ocup); useEffect(() => { ocupRef.current = ocup; }, [ocup]);
  const cacheVal = useRef(new Map<string, string | null>());
  const vistaMapaRef = useRef<Vista | null>(vistaMapa);
  const versionTerreno = useRef(-1);
  const terrenoProcesadoAt = useRef(0);

  // Reutiliza el mismo motor/chunks/workers del mapa mundial; nunca crea una segunda copia del mundo.
  useEffect(() => suscribirVistaCompartida((v) => {
    vistaMapaRef.current = v;
    versionTerreno.current = v?.version ?? -1;
    sucio.current = true;
    setVistaMapa(v);
  }), []);
  useEffect(() => { vistaMapaRef.current = vistaMapa; sucio.current = true; }, [vistaMapa]);

  // ---- Sincronización: lectura inicial y consulta periódica (dos sesiones del mismo clan ven el mismo diseño)
  const aplicarPiezasLocales = (piezas: PiezaColocada[]) => {
    piezasRef.current = piezas;
    ctxRef.current = { ...ctxRef.current, piezas };
    ocupRef.current = ocupacion(piezas);
    cacheVal.current.clear();
    setSrv((actual) => ({ ...actual, piezas, honor: saldoLocal.current, version: undefined }));
    sucio.current = true;
  };

  const refrescar = useCallback(async () => {
    // Nunca reemplazar el estado optimista mientras haya acciones pendientes en la cola.
    if (escriturasPendientes.current > 0) return;
    const r = await llamar<EstadoServidor>("/api/el-dorado/clanes/piezas");
    if (!r.ok || escriturasPendientes.current > 0) return;
    const piezas = r.data.piezas ?? [];
    saldoLocal.current = r.data.honor ?? saldoLocal.current;
    piezasRef.current = piezas;
    ctxRef.current = { ...ctxRef.current, piezas };
    ocupRef.current = ocupacion(piezas);
    cacheVal.current.clear();
    idsServidor.current.clear();
    origenesTemporales.current.clear();
    idsFallidos.current.clear();
    setSrv({
      piezas,
      honor: saldoLocal.current,
      puede: Boolean(r.data.puede),
      activo: r.data.activo !== false,
      version: r.data.version,
    });
    sucio.current = true;
  }, []);

  const encolarEscritura = (trabajo: () => Promise<void>) => {
    escriturasPendientes.current += 1;
    setOcupado(true);
    const operacion = colaEscrituras.current.then(trabajo, trabajo);
    const finalizar = async () => {
      escriturasPendientes.current = Math.max(0, escriturasPendientes.current - 1);
      if (escriturasPendientes.current === 0) {
        setOcupado(false);
        await refrescar();
      }
    };
    colaEscrituras.current = operacion.then(finalizar, finalizar);
    return operacion;
  };

  const resolverIdPersistente = async (id: string): Promise<string> => {
    if (!id.startsWith("temp-")) return id;
    const conocido = idsServidor.current.get(id);
    if (conocido) return conocido;
    if (idsFallidos.current.has(id)) throw new Error("La construcción anterior no se guardó.");
    const origen = origenesTemporales.current.get(id);
    if (!origen) throw new Error("La pieza todavía no está sincronizada.");
    const r = await llamar<EstadoServidor>("/api/el-dorado/clanes/piezas");
    if (!r.ok) throw new Error("No se pudo sincronizar la pieza.");
    const real = (r.data.piezas ?? []).find((q) =>
      q.pieza === origen.pieza && q.gx === origen.gx && q.gy === origen.gy && q.rot === origen.rot
    );
    if (!real) {
      idsFallidos.current.add(id);
      throw new Error("La construcción anterior no se guardó.");
    }
    idsServidor.current.set(id, real.id);
    const actuales = piezasRef.current.map((q) => q.id === id ? { ...q, id: real.id } : q);
    if (actuales.some((q) => q.id === real.id)) aplicarPiezasLocales(actuales);
    return real.id;
  };

  useEffect(() => {
    const t0 = window.setTimeout(() => void refrescar(), 0);
    const t = window.setInterval(() => {
      if (!document.hidden && !estado.current.ocupado && escriturasPendientes.current === 0) void refrescar();
    }, POLL_MS);
    return () => { window.clearTimeout(t0); window.clearInterval(t); };
  }, [refrescar]);

  // Encuadra la propiedad completa (territorio base + parcelas) en el lienzo disponible.
  useEffect(() => {
    const c = cajaRef.current;
    const w = c?.clientWidth ?? 1200, h = c?.clientHeight ?? 700;
    const puntos = zonas.flat();
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const centroX = (minX + maxX) / 2, centroY = (minY + maxY) / 2;
    const anchoPx = Math.max(1, (maxX - minX) / 4 * CELDA);
    const altoPx = Math.max(1, (maxY - minY) / 4 * CELDA);
    const z = Math.max(0.25, Math.min(4, Math.min((w * 0.84) / anchoPx, (h * 0.84) / altoPx)));
    const S = CELDA * z;
    cam.current = {
      z,
      offX: Math.round((celdaDeMundo(centroX) + 0.5) * S - w / 2),
      offY: Math.round((celdaDeMundo(centroY) + 0.5) * S - h / 2),
    };
    sucio.current = true;
  }, [plaza.x, plaza.y, zonas]);

  // ---- Precarga diferida: lo más usado primero, el resto al abrir categorías
  useEffect(() => { precargar(["muro_piedra_clara", "muro_empalizada", "torre_round_baja", "casa_aldea_a"]); const t = window.setTimeout(() => precargar(CATALOGO.map((p) => p.id)), 800); return () => window.clearTimeout(t); }, []);

  const valida = useCallback((pieza: string, gx: number, gy: number, r: number, ignorarId?: string): string | null => {
    const k = `${pieza}|${gx},${gy}|${r}|${ignorarId ?? ""}`;
    const c = cacheVal.current.get(k);
    if (c !== undefined) return c;
    const resto = ignorarId ? ctxRef.current.piezas.filter((q) => q.id !== ignorarId) : ctxRef.current.piezas;
    const oc = ignorarId ? ocupacion(resto) : ocupRef.current;
    const v = validarPieza({ ...ctxRef.current, piezas: resto }, { pieza, gx, gy, rot: r }, oc, zonas);
    const out = v.ok ? null : v.motivo;
    cacheVal.current.set(k, out);
    return out;
  }, [zonas]);

  // ---- Qué se dibujaría como fantasma ahora mismo
  const fantasmas = useCallback((): { lista: Fantasma[]; items: { pieza: string; gx: number; gy: number; rot: number }[]; todoOk: boolean; motivo: string } => {
    const e = estado.current, cur = cursor.current;
    const vacio = { lista: [] as Fantasma[], items: [] as { pieza: string; gx: number; gy: number; rot: number }[], todoOk: false, motivo: "" };
    if (!cur.dentro) return vacio;
    const id = e.modo === "mover" && e.moviendo ? ctxRef.current.piezas.find((q) => q.id === e.moviendo)?.pieza : e.sel;
    if (!id || (e.modo !== "colocar" && !(e.modo === "mover" && e.moviendo))) return vacio;
    const p = PIEZA_POR_ID.get(id);
    if (!p) return vacio;
    const celdasTrazo: Celda[] = e.modo === "colocar" && trazo.current.length
      ? (modoTrazo.current === "linea" ? lineaCeldas(trazo.current[0], [cur.gx, cur.gy]) : trazo.current)
      : [];
    const celdas: Celda[] = celdasTrazo.length
      ? celdasTrazo
      : e.modo === "colocar" && e.herr === "recinto" && ancla.current
        ? recinto(ancla.current, [cur.gx, cur.gy])
        : [[cur.gx, cur.gy]];
    const lista: Fantasma[] = [], items: { pieza: string; gx: number; gy: number; rot: number }[] = [];
    let todoOk = true, motivo = "";
    const origenTrazo = trazo.current[0];
    const r = e.modo === "colocar" && p.tipo === "lineal" && origenTrazo && modoTrazo.current === "linea"
      ? (Math.abs(cur.gx - origenTrazo[0]) < Math.abs(cur.gy - origenTrazo[1]) ? 1 : 0)
      : e.rot;
    for (const [gx, gy] of celdas) {
      const mal = valida(id, gx, gy, r, e.modo === "mover" ? e.moviendo ?? undefined : undefined);
      if (mal) { todoOk = false; motivo ||= mal; }
      lista.push({ pieza: id, huella: huellaDe(p, { pieza: id, gx, gy, rot: r }), ok: !mal, rot: r });
      items.push({ pieza: id, gx, gy, rot: r });
    }
    return { lista, items, todoOk, motivo };
  }, [valida]);

  const piezaEn = useCallback((gx: number, gy: number): PiezaColocada | undefined => {
    const id = ocupRef.current.get(gx + "," + gy);
    return id ? piezasRef.current.find((q) => q.id === id) : undefined;
  }, []);

  // ---- Bucle de dibujo
  useEffect(() => {
    let raf = 0, ultimoAnim = 0;
    alCargarImagen(() => { sucio.current = true; });
    const dibujar = (t: number) => {
      raf = requestAnimationFrame(dibujar);
      if (t - ultimoAnim > 110) { ultimoAnim = t; if (piezasRef.current.some((q) => (PIEZA_POR_ID.get(q.pieza)?.frames ?? 1) > 1)) sucio.current = true; }

      // El mundo comparte caché y Web Workers con la pestaña Mapa. Se piden los chunks
      // del encuadre de esta parcela con un presupuesto pequeño para no bloquear el editor.
      const vista = vistaMapaRef.current;
      const { w: ancho, h: alto } = tam.current;
      const camara = cam.current;
      const escalaMundo = (CELDA * camara.z) / 4; // una celda del constructor equivale a 4 metros del mapa.
      const camMundo: CamaraMundo = {
        x: (camara.offX + ancho / 2) / escalaMundo,
        y: (camara.offY + alto / 2) / escalaMundo,
        z: escalaMundo,
      };
      if (vista?.listo && t - terrenoProcesadoAt.current > 80) {
        vista.procesar(3, camMundo, ancho, alto);
        terrenoProcesadoAt.current = t;
      }
      if (vista && vista.version !== versionTerreno.current) {
        versionTerreno.current = vista.version;
        sucio.current = true;
      }
      if (!sucio.current) return;
      sucio.current = false;
      const cv = canvasRef.current;
      const c2 = cv?.getContext("2d");
      if (!cv || !c2) return;
      const { w, h } = tam.current;
      const cm = cam.current, S = CELDA * cm.z;

      // Fondo exterior oscuro; el terreno real del mapa solo se revela dentro de la propiedad del clan.
      c2.imageSmoothingEnabled = true;
      c2.fillStyle = "#20351f";
      c2.fillRect(0, 0, w, h);
      c2.save();
      c2.beginPath();
      for (const poligono of zonas) {
        if (poligono.length < 3) continue;
        poligono.forEach(([x, y], i) => {
          const px = (x - camMundo.x) * camMundo.z + w / 2;
          const py = (y - camMundo.y) * camMundo.z + h / 2;
          if (i === 0) c2.moveTo(px, py); else c2.lineTo(px, py);
        });
        c2.closePath();
      }
      c2.clip();
      if (vista?.listo) {
        // Misma textura, relieve, caminos, vegetación y resolución que el mapa mundial.
        const faltanChunks = vista.dibujar(c2, camMundo, w, h, t, false);
        if (faltanChunks) vista.procesar(3, camMundo, w, h);
      } else {
        // Fallback breve mientras el mapa termina de inicializarse; nunca vuelve al tablero cuadriculado.
        c2.fillStyle = "#5d9142";
        c2.fillRect(0, 0, w, h);
      }
      c2.restore();

      // Perímetro orgánico de la propiedad (base más parcelas compradas), sin líneas interiores.
      c2.beginPath();
      for (const [x0, y0, x1, y1] of bordeTerritorio) {
        c2.moveTo((x0 - camMundo.x) * camMundo.z + w / 2, (y0 - camMundo.y) * camMundo.z + h / 2);
        c2.lineTo((x1 - camMundo.x) * camMundo.z + w / 2, (y1 - camMundo.y) * camMundo.z + h / 2);
      }
      c2.save();
      c2.lineJoin = "round";
      c2.lineCap = "round";
      c2.shadowColor = colorClan;
      c2.shadowBlur = 11;
      c2.strokeStyle = colorClan;
      c2.lineWidth = 2.5;
      c2.stroke();
      c2.shadowBlur = 0;
      c2.strokeStyle = "rgba(255,232,153,0.9)";
      c2.lineWidth = 1;
      c2.stroke();
      c2.restore();
      c2.imageSmoothingEnabled = false;
      const e = estado.current;
      // Cuadrícula solo cerca del cursor y solo al construir: no es una rejilla gigante permanente.
      if (e.modo !== "mirar" && cursor.current.dentro) {
        c2.strokeStyle = "rgba(255,255,255,0.16)";
        c2.lineWidth = 1;
        c2.beginPath();
        const R = 7, cx = cursor.current.gx, cy = cursor.current.gy;
        for (let i = -R; i <= R + 1; i++) {
          const a = (cx + i) * S - cm.offX + 0.5, b = (cy + i) * S - cm.offY + 0.5;
          c2.moveTo(a, (cy - R) * S - cm.offY); c2.lineTo(a, (cy + R + 1) * S - cm.offY);
          c2.moveTo((cx - R) * S - cm.offX, b); c2.lineTo((cx + R + 1) * S - cm.offX, b);
        }
        c2.stroke();
      }
      const f = fantasmas();
      const resaltar = new Set<string>();
      if (e.moviendo) resaltar.add(e.moviendo);
      // Pieza bajo el cursor en modos mover/quitar.
      if ((e.modo === "quitar" || (e.modo === "mover" && !e.moviendo)) && cursor.current.dentro) { const q = piezaEn(cursor.current.gx, cursor.current.gy); if (q) resaltar.add(q.id); }
      dibujarReino(c2, { piezas: piezasRef.current.filter((q) => q.id !== e.moviendo), cam: cm, ancho: w, alto: h, t, resaltar, fantasmas: f.lista });
      // Zona de borrado en curso.
      if (e.modo === "quitar" && e.herr === "recinto" && ancla.current && cursor.current.dentro) {
        const [ax, ay] = ancla.current, bx = cursor.current.gx, by = cursor.current.gy;
        c2.fillStyle = "rgba(255,90,90,0.25)"; c2.strokeStyle = "#ff5a5a"; c2.lineWidth = 2;
        const rx = Math.min(ax, bx) * S - cm.offX, ry = Math.min(ay, by) * S - cm.offY, rw = (Math.abs(ax - bx) + 1) * S, rh = (Math.abs(ay - by) + 1) * S;
        c2.fillRect(rx, ry, rw, rh); c2.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
      }
    };
    raf = requestAnimationFrame(dibujar);
    return () => { cancelAnimationFrame(raf); alCargarImagen(null); };
  }, [zonas, bordeTerritorio, colorClan, fantasmas, piezaEn]);

  // ---- Tamaño del canvas (nítido en pantallas de alta densidad sin escalar el pixel art)
  useEffect(() => {
    const caja = cajaRef.current, cv = canvasRef.current;
    if (!caja || !cv) return;
    const ajustar = () => {
      const w = caja.clientWidth, h = caja.clientHeight;
      tam.current = { w, h };
      cv.width = w; cv.height = h;
      sucio.current = true;
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(caja);
    return () => ro.disconnect();
  }, []);

  // ---- Mutaciones optimistas: el mapa cambia primero; la cola guarda en servidor sin bloquear el ratón.
  const colocar = (entrada: { pieza: string; gx: number; gy: number; rot: number }[]) => {
    if (!entrada.length) return;
    const unicos = [...new Map(entrada.map((q) => [`${q.gx},${q.gy},${q.pieza}`, q])).values()];
    if (unicos.length > MAX_LOTE) {
      setPista(`Máximo ${MAX_LOTE} tramos por trazo. Suelta y continúa con otro.`);
      return;
    }

    // Reutiliza la validación cacheada del fantasma (incluye terreno, parcelas y ocupación).
    // Las herramientas por lote solo admiten autotiles/tramos de huella 1×1; los duplicados ya se eliminaron arriba.
    const mal = unicos.map((q) => valida(q.pieza, q.gx, q.gy, q.rot)).find(Boolean);
    if (mal) { setPista(mal); return; }
    const nuevas: PiezaColocada[] = unicos.map((q, i) => {
      const p = PIEZA_POR_ID.get(q.pieza)!;
      const huella = huellaDe(p, q);
      const tempId = `temp-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + i}`;
      return { ...huella, id: tempId, pieza: q.pieza, variante: "", gx: q.gx, gy: q.gy, rot: q.rot };
    });
    const piezasSimuladas = [...piezasRef.current, ...nuevas];

    const honor = unicos.reduce((sum, q) => sum + (PIEZA_POR_ID.get(q.pieza)?.honor ?? 0), 0);
    if (!modoAdmin && saldoLocal.current < honor) {
      setPista(`Te faltan ${fmt(honor - saldoLocal.current)} de honor para colocar ${unicos.length} tramos.`);
      return;
    }

    const clave = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`)
      .replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60).padEnd(12, "x");
    const ids = nuevas.map((q) => q.id);
    for (const q of nuevas) origenesTemporales.current.set(q.id, { ...q });
    saldoLocal.current = Math.max(0, saldoLocal.current - (modoAdmin ? 0 : honor));
    aplicarPiezasLocales(piezasSimuladas);
    setPista(`${unicos.length} ${unicos.length === 1 ? "pieza colocada" : "tramos colocados"} · ${modoAdmin ? "sin costo" : `-${fmt(honor)} de honor`}.`);

    void encolarEscritura(async () => {
      let r: { ok: boolean; data: { error?: string } };
      try {
        r = await llamar<{ gastado?: number; honor_disponible?: number }>(
          "/api/el-dorado/clanes",
          { accion: "pieza_colocar", items: unicos, clave },
        );
      } catch {
        // La conexión pudo cortarse después de que el servidor guardara. Mantener el optimismo
        // hasta que el refresco final confirme el estado real, en vez de duplicar/revertir a ciegas.
        setPista("Guardando en segundo plano… sincronizando el reino.");
        return;
      }
      if (!r.ok) {
        for (const id of ids) {
          idsFallidos.current.add(id);
          origenesTemporales.current.delete(id);
        }
        aplicarPiezasLocales(piezasRef.current.filter((q) => !ids.includes(q.id)));
        saldoLocal.current += modoAdmin ? 0 : honor;
        setSrv((actual) => ({ ...actual, honor: saldoLocal.current }));
        setPista(r.data.error ?? "No se pudo guardar la construcción.");
        return;
      }

      // Resolver los UUID reales para que también se puedan mover/quitar antes del siguiente refresco.
      for (const id of ids) {
        try { await resolverIdPersistente(id); } catch { /* El refresco final reconciliará el UUID. */ }
      }
    }).catch(() => undefined);
  };

  const quitar = (ids: string[]) => {
    const unicos = [...new Set(ids)];
    const eliminadas = piezasRef.current.filter((q) => unicos.includes(q.id));
    if (!eliminadas.length) return;
    aplicarPiezasLocales(piezasRef.current.filter((q) => !unicos.includes(q.id)));
    setPista(`${eliminadas.length} ${eliminadas.length === 1 ? "pieza quitada" : "piezas quitadas"}.`);

    void encolarEscritura(async () => {
      let persistentes: string[];
      try { persistentes = await Promise.all(unicos.map(resolverIdPersistente)); }
      catch (error) {
        const restaurar = eliminadas.filter((q) => !idsFallidos.current.has(q.id));
        aplicarPiezasLocales([...piezasRef.current, ...restaurar.filter((q) => !piezasRef.current.some((p) => p.id === q.id))]);
        setPista(error instanceof Error ? error.message : "No se pudieron quitar las piezas.");
        return;
      }
      let r: { ok: boolean; data: { error?: string } };
      try { r = await llamar("/api/el-dorado/clanes", { accion: "pieza_quitar", ids: persistentes }); }
      catch {
        setPista("Eliminación enviada; sincronizando el reino.");
        return;
      }
      if (!r.ok) {
        const actuales = [...piezasRef.current];
        for (const q of eliminadas) if (!actuales.some((p) => p.id === q.id)) actuales.push(q);
        aplicarPiezasLocales(actuales);
        setPista(r.data.error ?? "No se pudieron quitar las piezas.");
        return;
      }
      for (const id of unicos) {
        idsServidor.current.delete(id);
        origenesTemporales.current.delete(id);
      }
    }).catch(() => undefined);
  };

  const mover = (gx: number, gy: number) => {
    const id = estado.current.moviendo;
    if (!id) return;
    const anterior = piezasRef.current.find((q) => q.id === id);
    if (!anterior) { setMoviendo(null); return; }
    const p = PIEZA_POR_ID.get(anterior.pieza);
    if (!p) return;
    const nuevaRot = estado.current.rot;
    const mal = valida(anterior.pieza, gx, gy, nuevaRot, id);
    if (mal) { setPista(mal); return; }
    const huella = huellaDe(p, { pieza: anterior.pieza, gx, gy, rot: nuevaRot });
    const optimista = piezasRef.current.map((q) => q.id === id
      ? { ...q, gx, gy, rot: nuevaRot, w: huella.w, h: huella.h }
      : q);
    aplicarPiezasLocales(optimista);
    setMoviendo(null);
    setPista("Pieza movida.");

    void encolarEscritura(async () => {
      let persistente: string;
      try { persistente = await resolverIdPersistente(id); }
      catch (error) {
        if (!idsFallidos.current.has(id)) {
          const actuales = piezasRef.current.map((q) => {
            if (q.id !== id) return q;
            if (q.gx !== gx || q.gy !== gy || q.rot !== nuevaRot) return q;
            return anterior;
          });
          aplicarPiezasLocales(actuales);
        }
        setPista(error instanceof Error ? error.message : "No se pudo mover la pieza.");
        return;
      }
      let r: { ok: boolean; data: { error?: string } };
      try {
        r = await llamar("/api/el-dorado/clanes", {
          accion: "pieza_mover", id: persistente, gx, gy, rot: nuevaRot,
        });
      } catch {
        setPista("Movimiento enviado; sincronizando el reino.");
        return;
      }
      if (!r.ok) {
        const actuales = piezasRef.current.map((q) => {
          if (q.id !== id && q.id !== persistente) return q;
          // No deshacer una acción posterior que ya haya vuelto a mover la pieza.
          if (q.gx !== gx || q.gy !== gy || q.rot !== nuevaRot) return q;
          return { ...anterior, id: q.id };
        });
        aplicarPiezasLocales(actuales);
        setPista(r.data.error ?? "No se pudo mover la pieza.");
      }
    }).catch(() => undefined);
  };

  const clic = (gx: number, gy: number) => {
    const e = estado.current;
    if (!srv.puede && e.modo !== "mirar") { setPista("Solo el líder y los colíderes construyen."); return; }
    if (e.modo === "colocar") {
      if (!e.sel) { setPista("Elige una pieza del catálogo."); return; }
      if (e.herr === "recinto") {
        if (!ancla.current) {
          ancla.current = [gx, gy];
          setPista("Marca la esquina opuesta. Se construirá inmediatamente.");
          return;
        }
        const celdas = recinto(ancla.current, [gx, gy]);
        ancla.current = null;
        void colocar(celdas.map(([x, y]) => ({ pieza: e.sel!, gx: x, gy: y, rot: e.rot })));
        return;
      }
      void colocar([{ pieza: e.sel, gx, gy, rot: e.rot }]);
    } else if (e.modo === "mover") {
      if (!e.moviendo) {
        const q = piezaEn(gx, gy);
        if (q) { setMoviendo(q.id); setRot(q.rot); setPista("Elige el nuevo sitio."); }
        return;
      }
      mover(gx, gy);
    } else if (e.modo === "quitar") {
      if (e.herr === "recinto") {
        if (!ancla.current) { ancla.current = [gx, gy]; setPista("Marca la esquina opuesta para quitar la zona."); return; }
        const [ax, ay] = ancla.current;
        const x0 = Math.min(ax, gx), x1 = Math.max(ax, gx), y0 = Math.min(ay, gy), y1 = Math.max(ay, gy);
        const dentro = piezasRef.current.filter((q) => q.gx <= x1 && q.gx + q.w - 1 >= x0 && q.gy <= y1 && q.gy + q.h - 1 >= y0).slice(0, MAX_LOTE);
        ancla.current = null;
        if (!dentro.length) { setPista("No hay piezas en esa zona."); return; }
        quitar(dentro.map((q) => q.id));
      } else {
        const q = piezaEn(gx, gy);
        if (q) quitar([q.id]);
      }
    }
  };

  // ---- Puntero: clic, arrastre para mover la cámara, rueda para el zoom
  const celdaDe = (ev: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect(), S = CELDA * cam.current.z;
    return { gx: Math.floor((ev.clientX - r.left + cam.current.offX) / S), gy: Math.floor((ev.clientY - r.top + cam.current.offY) / S) };
  };
  const alMover = (ev: React.PointerEvent) => {
    const c = celdaDe(ev);
    if (pintando.current) {
      cursor.current = { ...c, dentro: true };
      if (modoTrazo.current === "una" && trazo.current.length) {
        const ultimo = trazo.current[trazo.current.length - 1];
        for (const [gx, gy] of lineaCeldas(ultimo, [c.gx, c.gy]).slice(1)) {
          const k = gx + "," + gy;
          if (trazoSet.current.has(k)) continue;
          if (trazo.current.length >= MAX_LOTE) { setPista(`Máximo ${MAX_LOTE} tramos por trazo. Suelta para construir y continúa después.`); break; }
          trazoSet.current.add(k);
          trazo.current.push([gx, gy]);
        }
      }
      sucio.current = true;
      return;
    }
    const a = arrastre.current;
    if (a && a.id === ev.pointerId) {
      if (!a.mov && Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) a.mov = true;
      if (a.mov) {
        cam.current.offX = a.ox - (ev.clientX - a.x);
        cam.current.offY = a.oy - (ev.clientY - a.y);
        sucio.current = true;
        return;
      }
    }
    if (c.gx !== cursor.current.gx || c.gy !== cursor.current.gy || !cursor.current.dentro) {
      cursor.current = { ...c, dentro: true };
      sucio.current = true;
    }
  };
  const alBajar = (ev: React.PointerEvent) => {
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const c = celdaDe(ev);
    cursor.current = { ...c, dentro: true };
    const e = estado.current;
    if (!srv.puede && e.modo !== "mirar") {
      setPista("Solo el líder y los colíderes construyen.");
      arrastre.current = null;
      return;
    }
    const p = e.sel ? PIEZA_POR_ID.get(e.sel) : undefined;
    const puedePintar = ev.button === 0 && e.modo === "colocar" && Boolean(p) &&
      (e.herr === "linea" || (e.herr === "una" && (p?.tipo === "autotile" || p?.tipo === "lineal")));
    if (puedePintar) {
      pintando.current = true;
      modoTrazo.current = e.herr;
      trazo.current = [[c.gx, c.gy]];
      trazoSet.current = new Set([`${c.gx},${c.gy}`]);
      arrastre.current = null;
    } else {
      arrastre.current = { x: ev.clientX, y: ev.clientY, ox: cam.current.offX, oy: cam.current.offY, mov: ev.button !== 0, id: ev.pointerId };
    }
    sucio.current = true;
  };
  const alSubir = (ev: React.PointerEvent) => {
    const c = celdaDe(ev);
    cursor.current = { ...c, dentro: true };
    if (pintando.current && ev.button === 0) {
      const inicio = trazo.current[0];
      const celdas = modoTrazo.current === "linea" && inicio
        ? lineaCeldas(inicio, [c.gx, c.gy])
        : trazo.current.slice();
      const p = estado.current.sel ? PIEZA_POR_ID.get(estado.current.sel) : undefined;
      const rotTrazo = p?.tipo === "lineal" && modoTrazo.current === "linea" && inicio
        ? (Math.abs(c.gx - inicio[0]) < Math.abs(c.gy - inicio[1]) ? 1 : 0)
        : estado.current.rot;
      const items = p ? celdas.map(([gx, gy]) => ({ pieza: p.id, gx, gy, rot: rotTrazo })) : [];
      pintando.current = false;
      trazo.current = [];
      trazoSet.current.clear();
      arrastre.current = null;
      sucio.current = true;
      if (items.length) void colocar(items);
      return;
    }
    const a = arrastre.current;
    arrastre.current = null;
    if (!a || a.mov || ev.button !== 0) return;
    clic(c.gx, c.gy);
  };
  const cancelarTrazo = () => {
    pintando.current = false;
    trazo.current = [];
    trazoSet.current.clear();
    arrastre.current = null;
    sucio.current = true;
  };
  const alRueda = (ev: React.WheelEvent) => {
    const nz = Math.max(0.25, Math.min(4, cam.current.z + (ev.deltaY < 0 ? 0.25 : -0.25)));
    if (nz === cam.current.z) return;
    const r = canvasRef.current!.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    const Sa = CELDA * cam.current.z, Sn = CELDA * nz;
    const cx = (mx + cam.current.offX) / Sa, cy = (my + cam.current.offY) / Sa;
    cam.current = { z: nz, offX: Math.round(cx * Sn - mx), offY: Math.round(cy * Sn - my) };
    sucio.current = true;
  };
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.tagName === "INPUT") return;
      if (ev.key === "r" || ev.key === "R") { setRot((r) => (r + 1) % 4); }
      if (ev.key === "Escape") { cancelarTrazo(); ancla.current = null; setMoviendo(null); setSel(null); setModo("mirar"); setPista(""); sucio.current = true; }
      const paso = 48;
      if (ev.key === "ArrowLeft") cam.current.offX -= paso; if (ev.key === "ArrowRight") cam.current.offX += paso;
      if (ev.key === "ArrowUp") cam.current.offY -= paso; if (ev.key === "ArrowDown") cam.current.offY += paso;
      sucio.current = true;
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const cambiarModo = (m: Modo) => { cancelarTrazo(); setModo(m); ancla.current = null; setMoviendo(null); setPista(""); if (m === "mirar") setSel(null); if (m !== "colocar" && herr === "linea") setHerr("una"); };
  const elegir = (p: Pieza) => { cancelarTrazo(); setSel(p.id); setModo("colocar"); setRot(0); ancla.current = null; setPista(""); setHerr(p.tipo === "lineal" ? "linea" : "una"); if (window.innerWidth < 760) setPanelAbierto(false); };
  const girar = () => setRot((r) => (r + 1) % 4);

  const catalogoActivo = vistaCatalogo === "construcciones" ? CATALOGO_CONSTRUCCIONES : CATALOGO_DETALLES;
  const categoriasActivas = CATEGORIAS.filter((c) => catalogoActivo.some((p) => p.categoria === c.id));
  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return catalogoActivo.filter((p) => (cat === "todas" || p.categoria === cat) && (!q || p.nombre.toLowerCase().includes(q) || p.estilo.toLowerCase().includes(q)));
  }, [cat, busca, catalogoActivo]);
  const piezaSel = sel ? PIEZA_POR_ID.get(sel) : undefined;
  const puedeHerramientas = piezaSel ? piezaSel.tipo === "autotile" || piezaSel.tipo === "lineal" : false;
  const [pw, ph] = piezaSel ? huellaGirada(piezaSel, rot) : [0, 0];

  return (
    <section className={styles.editor} aria-label="Constructor del reino">
      <div className={styles.lienzo} ref={cajaRef}>
        <canvas ref={canvasRef} className={styles.canvas} data-modo={modo}
          onPointerMove={alMover} onPointerDown={alBajar} onPointerUp={alSubir} onPointerCancel={cancelarTrazo}
          onPointerLeave={() => { if (!pintando.current) { cursor.current.dentro = false; sucio.current = true; } }}
          onContextMenu={(e) => e.preventDefault()} onWheel={alRueda} />
        <div className={styles.barra} role="toolbar" aria-label="Modo de construcción">
          {(["mirar", "colocar", "mover", "quitar"] as Modo[]).map((m) => (
            <button key={m} type="button" aria-pressed={modo === m} onClick={() => cambiarModo(m)} disabled={m !== "mirar" && !srv.puede}>{m === "mirar" ? "Normal" : m === "colocar" ? "Colocar" : m === "mover" ? "Mover" : "Quitar"}</button>
          ))}
          <span className={styles.saldo}>Honor <b>{fmt(srv.honor)}</b></span>
        </div>
        {(modo === "colocar" || modo === "quitar") && (
          <div className={styles.herr} role="toolbar" aria-label="Herramienta">
            {modo === "quitar" || piezaSel?.tipo !== "prefab" ? (
              <>
                <button type="button" aria-pressed={herr === "una"} onClick={() => { setHerr("una"); ancla.current = null; }}>{modo === "quitar" ? "Una pieza" : "Pincel"}</button>
                {modo === "colocar" && <button type="button" aria-pressed={herr === "linea"} disabled={!puedeHerramientas} onClick={() => { setHerr("linea"); ancla.current = null; }}>Línea</button>}
                <button type="button" aria-pressed={herr === "recinto"} disabled={modo === "colocar" && !puedeHerramientas} onClick={() => { setHerr("recinto"); ancla.current = null; }}>{modo === "quitar" ? "Zona" : "Recinto"}</button>
              </>
            ) : <span className={styles.prefabActivo}>Estructura completa</span>}
            {modo === "colocar" && piezaSel && <button type="button" onClick={girar}>Girar {rot * 90}°</button>}
          </div>
        )}
        <p className={styles.pista} role="status">{!srv.activo ? "El constructor aún no está activo en este servidor." : pista || (modo === "mirar" ? "Arrastra para mover la vista. La rueda cambia el zoom." : modo === "colocar" ? (piezaSel ? piezaSel.tipo === "prefab" ? `${piezaSel.nombre}: ${piezaSel.prefab?.celdas.length ?? 0} bloques · ${modoAdmin ? "Gratis (modo de pruebas)" : fmt(piezaSel.honor) + " de honor"}. Haz clic para colocar toda la estructura de una vez.` : `${piezaSel.nombre}: ${pw}×${ph} celdas · ${modoAdmin ? "Gratis (modo de pruebas)" : fmt(piezaSel.honor) + " de honor por pieza"}. ${herr === "linea" ? "Arrastra para trazar una línea recta; se coloca y cobra al soltar." : herr === "recinto" ? "Marca dos esquinas; el muro se coloca y cobra al instante." : "Pinta arrastrando; se coloca y descuenta al soltar."}` : "Elige una construcción del catálogo.") : modo === "mover" ? "Toca la pieza que quieres mover." : "Toca la pieza que quieres quitar. No devuelve honor.")}</p>
        {!srv.puede && <p className={styles.soloVer}>Puedes mirar el reino. Construyen el líder y los colíderes.</p>}
        <button type="button" className={styles.togglePanel} onClick={() => setPanelAbierto((v) => !v)} aria-expanded={panelAbierto}>{panelAbierto ? "Ocultar catálogo" : "Catálogo"}</button>
      </div>

      <aside className={styles.panel} data-abierto={panelAbierto || undefined}>
        <div className={styles.vistaCatalogo} role="tablist" aria-label="Tipo de catálogo">
          <button type="button" role="tab" aria-selected={vistaCatalogo === "construcciones"} onClick={() => { setVistaCatalogo("construcciones"); setCat("todas"); setBusca(""); setSel(null); }}>Construcciones</button>
          <button type="button" role="tab" aria-selected={vistaCatalogo === "detalles"} onClick={() => { setVistaCatalogo("detalles"); setCat("todas"); setBusca(""); setSel(null); }}>Piezas sueltas</button>
        </div>
        <div className={styles.buscador}>
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pieza o estilo" aria-label="Buscar pieza" />
        </div>
        <div className={styles.cats} role="tablist" aria-label="Categorías">
          {([{ id: "todas", nombre: "Todas" }, ...categoriasActivas] as { id: Categoria | "todas"; nombre: string }[]).map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}>{c.nombre}</button>
          ))}
        </div>
        <ul className={styles.lista}>
          {visibles.map((p) => (
            <li key={p.id}>
              <button type="button" className={styles.carta} aria-pressed={sel === p.id} onClick={() => elegir(p)} disabled={!srv.puede}>
                <Miniatura p={p} />
                <span className={styles.cuerpo}>
                  <b>{p.nombre}</b>
                  <small>{p.prefab ? `estructura completa · ${p.prefab.celdas.length} bloques · ${p.huella[0]}×${p.huella[1]}` : `${p.estilo} · ${p.huella[0]}×${p.huella[1]} · ${p.tipo === "autotile" ? "se conecta sola" : p.tipo === "lineal" ? "en línea" : "pieza única"}`}</small>
                  <small className={styles.stats}>{Object.entries(p.stats).map(([k, v]) => `${k} ${v}`).join(" · ")}</small>
                </span>
                <span className={styles.precio} data-falta={!modoAdmin && srv.honor < p.honor || undefined}>{modoAdmin ? "Gratis" : fmt(p.honor)}</span>
              </button>
            </li>
          ))}
          {!visibles.length && <li className={styles.vacio}>No hay piezas con ese filtro.</li>}
        </ul>
        {vistaCatalogo === "detalles" && (
          <details className={styles.sinArte}>
            <summary>Aún sin arte ({SIN_ARTE.length})</summary>
            <ul>{SIN_ARTE.map((s) => <li key={s.pieza}><b>{s.pieza}</b><span>{s.motivo}</span></li>)}</ul>
          </details>
        )}
      </aside>


    </section>
  );
}
