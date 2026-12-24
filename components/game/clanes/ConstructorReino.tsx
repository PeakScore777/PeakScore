"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "@/components/game/clanes/constructor.module.css";
import { lineaCeldas, recinto, type Celda } from "@/lib/game/clanes/constructor/autotile";
import { CATALOGO, CATEGORIAS, CELDA, PIEZA_POR_ID, SIN_ARTE, huellaGirada, type Categoria, type Pieza } from "@/lib/game/clanes/constructor/catalogo";
import { celdaDeMundo, huellaDe, ocupacion, validarPieza, zonasDelClan, type Contexto, type PiezaColocada } from "@/lib/game/clanes/constructor/colocar";
import { bordesUnion } from "@/lib/game/clanes/mundo/territorio";
import type { Cam as CamaraMundo, Vista } from "@/lib/game/clanes/mundo/vista";
import { suscribirVistaCompartida, vistaCompartidaActual } from "@/lib/game/clanes/mundo/vista-compartida";
import { alCargarImagen, dibujarReino, precargar, type Camara, type Fantasma } from "@/lib/game/clanes/constructor/render";

type Modo = "mirar" | "colocar" | "mover" | "quitar";
type Herramienta = "una" | "linea" | "recinto";
type Confirmacion =
  | { tipo: "comprar"; items: { pieza: string; gx: number; gy: number; rot: number }[]; honor: number; avisos: string[] }
  | { tipo: "quitar"; ids: string[]; nombres: string[] };

const POLL_MS = 4000;
const nombreDe = (id: string) => PIEZA_POR_ID.get(id)?.nombre ?? id;
const fmt = (n: number) => n.toLocaleString("es-CO");

async function llamar<T>(url: string, body?: Record<string, unknown>): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T & { error?: string } };
}

type EstadoServidor = { piezas: PiezaColocada[]; honor: number; puede: boolean; activo: boolean; version?: string };

/** Miniatura de una pieza del catálogo: primer cuadro (o el tile lleno del muro), con escala entera y sin suavizado. */
function Miniatura({ p }: { p: Pieza }) {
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

export default function ConstructorReino({ plaza, nivel, lotes, edificiosViejos, honorInicial, colorClan, avisar, modoAdmin = false }: {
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
  const [busca, setBusca] = useState("");
  const [conf, setConf] = useState<Confirmacion | null>(null);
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
  const estado = useRef({ modo, herr, sel, rot, moviendo, conf });
  const piezasRef = useRef<PiezaColocada[]>([]);
  useEffect(() => { estado.current = { modo, herr, sel, rot, moviendo, conf }; sucio.current = true; });

  const ctx: Contexto = useMemo(() => ({ plaza, nivel, lotes, piezas: srv.piezas, edificiosViejos }), [plaza.x, plaza.y, nivel, lotes, srv.piezas, edificiosViejos]);
  const ctxRef = useRef(ctx);
  useEffect(() => { ctxRef.current = ctx; piezasRef.current = srv.piezas; cacheVal.current.clear(); sucio.current = true; }, [ctx, srv.piezas]);
  const zonas = useMemo(() => zonasDelClan(plaza, nivel, lotes), [plaza.x, plaza.y, nivel, lotes]);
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
  const refrescar = useCallback(async () => {
    const r = await llamar<EstadoServidor>("/api/el-dorado/clanes/piezas");
    if (!r.ok) return;
    setSrv((a) => (r.data.version && r.data.version === a.version && r.data.honor === a.honor ? a : { piezas: r.data.piezas ?? [], honor: r.data.honor ?? a.honor, puede: Boolean(r.data.puede), activo: r.data.activo !== false, version: r.data.version }));
  }, []);
  useEffect(() => {
    const t0 = window.setTimeout(() => void refrescar(), 0);
    const t = window.setInterval(() => { if (!document.hidden && !estado.current.conf) void refrescar(); }, POLL_MS);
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
    const celdas: Celda[] = e.modo === "colocar" && e.herr !== "una" && ancla.current
      ? (e.herr === "linea" ? lineaCeldas(ancla.current, [cur.gx, cur.gy]) : recinto(ancla.current, [cur.gx, cur.gy]))
      : [[cur.gx, cur.gy]];
    const lista: Fantasma[] = [], items: { pieza: string; gx: number; gy: number; rot: number }[] = [];
    let todoOk = true, motivo = "";
    const r = e.modo === "colocar" && e.herr !== "una" && p.tipo === "lineal" ? (ancla.current && Math.abs(cur.gx - ancla.current[0]) < Math.abs(cur.gy - ancla.current[1]) ? 1 : 0) : e.rot;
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
      const escalaMundo = S / 4;
      const camMundo: CamaraMundo = {
        x: (cm.offX + w / 2) / escalaMundo,
        y: (cm.offY + h / 2) / escalaMundo,
        z: escalaMundo,
      };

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
      if (e.conf?.tipo === "quitar") for (const i of e.conf.ids) resaltar.add(i);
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

  // ---- Acciones
  const abrirCompra = () => {
    const f = fantasmas();
    if (!f.items.length) return;
    if (!f.todoOk) { setPista(f.motivo || "No se puede construir ahí."); return; }
    const p = PIEZA_POR_ID.get(f.items[0].pieza)!;
    const v = validarPieza(ctxRef.current, f.items[0], ocupRef.current, zonas);
    setConf({ tipo: "comprar", items: f.items, honor: f.items.length * p.honor, avisos: v.ok ? v.avisos : [] });
  };

  const confirmar = async () => {
    if (!conf || ocupado) return;
    setOcupado(true);
    if (conf.tipo === "comprar") {
      const clave = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60).padEnd(12, "x");
      const r = await llamar<{ gastado?: number; honor_disponible?: number }>("/api/el-dorado/clanes", { accion: "pieza_colocar", items: conf.items, clave });
      if (r.ok) { avisar("ok", conf.items.length === 1 ? `${nombreDe(conf.items[0].pieza)} construida.` : `${conf.items.length} piezas construidas.`, `Gastaste ${fmt(r.data.gastado ?? conf.honor)} de honor.`); ancla.current = null; setPista(""); }
      else avisar("error", r.data.error ?? "No se pudo construir.");
    } else {
      const r = await llamar("/api/el-dorado/clanes", { accion: "pieza_quitar", ids: conf.ids });
      if (r.ok) avisar("ok", conf.ids.length === 1 ? "Pieza quitada." : `${conf.ids.length} piezas quitadas.`); else avisar("error", r.data.error ?? "No se pudo quitar.");
    }
    setConf(null);
    setOcupado(false);
    await refrescar();
  };

  const mover = async (gx: number, gy: number) => {
    const id = estado.current.moviendo;
    if (!id) return;
    const mal = valida(ctxRef.current.piezas.find((q) => q.id === id)!.pieza, gx, gy, estado.current.rot, id);
    if (mal) { setPista(mal); return; }
    setOcupado(true);
    const r = await llamar("/api/el-dorado/clanes", { accion: "pieza_mover", id, gx, gy, rot: estado.current.rot });
    if (r.ok) { avisar("ok", "Pieza movida."); setMoviendo(null); setPista(""); } else avisar("error", r.data.error ?? "No se pudo mover.");
    setOcupado(false);
    await refrescar();
  };

  const clic = (gx: number, gy: number) => {
    const e = estado.current;
    if (!srv.puede && e.modo !== "mirar") { setPista("Solo el líder y los colíderes construyen."); return; }
    if (e.modo === "colocar") {
      if (!e.sel) { setPista("Elige una pieza del catálogo."); return; }
      if (e.herr === "una") { abrirCompra(); return; }
      if (!ancla.current) { ancla.current = [gx, gy]; setPista(e.herr === "linea" ? "Elige el punto final de la muralla." : "Elige la esquina opuesta del recinto."); return; }
      abrirCompra();
    } else if (e.modo === "mover") {
      if (!e.moviendo) { const q = piezaEn(gx, gy); if (q) { setMoviendo(q.id); setRot(q.rot); setPista("Elige el nuevo sitio. R gira la pieza."); } return; }
      void mover(gx, gy);
    } else if (e.modo === "quitar") {
      if (e.herr === "recinto") {
        if (!ancla.current) { ancla.current = [gx, gy]; setPista("Elige la esquina opuesta de la zona a limpiar."); return; }
        const [ax, ay] = ancla.current;
        const x0 = Math.min(ax, gx), x1 = Math.max(ax, gx), y0 = Math.min(ay, gy), y1 = Math.max(ay, gy);
        const dentro = piezasRef.current.filter((q) => q.gx >= x0 && q.gx <= x1 && q.gy >= y0 && q.gy <= y1).slice(0, 400);
        ancla.current = null;
        if (!dentro.length) { setPista("No hay piezas en esa zona."); return; }
        setConf({ tipo: "quitar", ids: dentro.map((q) => q.id), nombres: [...new Set(dentro.map((q) => nombreDe(q.pieza)))] });
      } else { const q = piezaEn(gx, gy); if (q) setConf({ tipo: "quitar", ids: [q.id], nombres: [nombreDe(q.pieza)] }); }
    }
  };

  // ---- Puntero: clic, arrastre para mover la cámara, rueda para el zoom
  const celdaDe = (ev: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect(), S = CELDA * cam.current.z;
    return { gx: Math.floor((ev.clientX - r.left + cam.current.offX) / S), gy: Math.floor((ev.clientY - r.top + cam.current.offY) / S) };
  };
  const alMover = (ev: React.PointerEvent) => {
    const a = arrastre.current;
    if (a && a.id === ev.pointerId) {
      if (!a.mov && Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) a.mov = true;
      if (a.mov) { cam.current.offX = a.ox - (ev.clientX - a.x); cam.current.offY = a.oy - (ev.clientY - a.y); sucio.current = true; return; }
    }
    const c = celdaDe(ev);
    if (c.gx !== cursor.current.gx || c.gy !== cursor.current.gy || !cursor.current.dentro) { cursor.current = { ...c, dentro: true }; sucio.current = true; }
  };
  const alBajar = (ev: React.PointerEvent) => {
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    arrastre.current = { x: ev.clientX, y: ev.clientY, ox: cam.current.offX, oy: cam.current.offY, mov: ev.button !== 0, id: ev.pointerId };
    const c = celdaDe(ev); cursor.current = { ...c, dentro: true }; sucio.current = true;
  };
  const alSubir = (ev: React.PointerEvent) => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a || a.mov || ev.button !== 0) return;
    const c = celdaDe(ev);
    cursor.current = { ...c, dentro: true };
    clic(c.gx, c.gy);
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
      if (ev.key === "Escape") { ancla.current = null; setConf(null); setMoviendo(null); setSel(null); setModo("mirar"); setPista(""); sucio.current = true; }
      const paso = 48;
      if (ev.key === "ArrowLeft") cam.current.offX -= paso; if (ev.key === "ArrowRight") cam.current.offX += paso;
      if (ev.key === "ArrowUp") cam.current.offY -= paso; if (ev.key === "ArrowDown") cam.current.offY += paso;
      sucio.current = true;
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const cambiarModo = (m: Modo) => { setModo(m); ancla.current = null; setMoviendo(null); setConf(null); setPista(""); if (m === "mirar") setSel(null); if (m !== "colocar" && herr === "linea") setHerr("una"); };
  const elegir = (p: Pieza) => { setSel(p.id); setModo("colocar"); setRot(0); ancla.current = null; setPista(""); if (p.tipo === "pieza" && herr !== "una") setHerr("una"); if (window.innerWidth < 760) setPanelAbierto(false); };
  const girar = () => setRot((r) => (r + 1) % 4);

  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return CATALOGO.filter((p) => (cat === "todas" || p.categoria === cat) && (!q || p.nombre.toLowerCase().includes(q) || p.estilo.toLowerCase().includes(q)));
  }, [cat, busca]);
  const piezaSel = sel ? PIEZA_POR_ID.get(sel) : undefined;
  const puedeHerramientas = piezaSel ? piezaSel.tipo !== "pieza" : false;
  const [pw, ph] = piezaSel ? huellaGirada(piezaSel, rot) : [0, 0];
  const faltante = conf?.tipo === "comprar" ? Math.max(0, conf.honor - srv.honor) : 0;

  return (
    <section className={styles.editor} aria-label="Constructor del reino">
      <div className={styles.lienzo} ref={cajaRef}>
        <canvas ref={canvasRef} className={styles.canvas} data-modo={modo}
          onPointerMove={alMover} onPointerDown={alBajar} onPointerUp={alSubir} onPointerLeave={() => { cursor.current.dentro = false; sucio.current = true; }}
          onContextMenu={(e) => e.preventDefault()} onWheel={alRueda} />
        <div className={styles.barra} role="toolbar" aria-label="Modo de construcción">
          {(["mirar", "colocar", "mover", "quitar"] as Modo[]).map((m) => (
            <button key={m} type="button" aria-pressed={modo === m} onClick={() => cambiarModo(m)} disabled={m !== "mirar" && !srv.puede}>{m === "mirar" ? "Normal" : m === "colocar" ? "Colocar" : m === "mover" ? "Mover" : "Quitar"}</button>
          ))}
          <span className={styles.saldo}>Honor <b>{fmt(srv.honor)}</b></span>
        </div>
        {(modo === "colocar" || modo === "quitar") && (
          <div className={styles.herr} role="toolbar" aria-label="Herramienta">
            <button type="button" aria-pressed={herr === "una"} onClick={() => { setHerr("una"); ancla.current = null; }}>{modo === "quitar" ? "Una pieza" : "Una"}</button>
            {modo === "colocar" && <button type="button" aria-pressed={herr === "linea"} disabled={!puedeHerramientas} onClick={() => { setHerr("linea"); ancla.current = null; }}>Línea</button>}
            <button type="button" aria-pressed={herr === "recinto"} disabled={modo === "colocar" && !puedeHerramientas} onClick={() => { setHerr("recinto"); ancla.current = null; }}>{modo === "quitar" ? "Zona" : "Recinto"}</button>
            {modo === "colocar" && piezaSel && <button type="button" onClick={girar}>Girar {rot * 90}°</button>}
          </div>
        )}
        <p className={styles.pista} role="status">{!srv.activo ? "El constructor aún no está activo en este servidor." : pista || (modo === "mirar" ? "Arrastra para mover la vista. La rueda cambia el zoom." : modo === "colocar" ? (piezaSel ? `${piezaSel.nombre}: ${pw}×${ph} celdas · ${fmt(piezaSel.honor)} de honor` : "Elige una pieza del catálogo.") : modo === "mover" ? "Toca la pieza que quieres mover." : "Toca la pieza que quieres quitar. No devuelve honor.")}</p>
        {!srv.puede && <p className={styles.soloVer}>Puedes mirar el reino. Construyen el líder y los colíderes.</p>}
        <button type="button" className={styles.togglePanel} onClick={() => setPanelAbierto((v) => !v)} aria-expanded={panelAbierto}>{panelAbierto ? "Ocultar catálogo" : "Catálogo"}</button>
      </div>

      <aside className={styles.panel} data-abierto={panelAbierto || undefined}>
        <div className={styles.buscador}>
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pieza o estilo" aria-label="Buscar pieza" />
        </div>
        <div className={styles.cats} role="tablist" aria-label="Categorías">
          {([{ id: "todas", nombre: "Todas" }, ...CATEGORIAS] as { id: Categoria | "todas"; nombre: string }[]).map((c) => (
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
                  <small>{p.estilo} · {p.huella[0]}×{p.huella[1]} · {p.tipo === "autotile" ? "se conecta sola" : p.tipo === "lineal" ? "en línea" : "pieza única"}</small>
                  <small className={styles.stats}>{Object.entries(p.stats).map(([k, v]) => `${k} ${v}`).join(" · ")}</small>
                </span>
                <span className={styles.precio} data-falta={srv.honor < p.honor || undefined}>{fmt(p.honor)}</span>
              </button>
            </li>
          ))}
          {!visibles.length && <li className={styles.vacio}>No hay piezas con ese filtro.</li>}
        </ul>
        <details className={styles.sinArte}>
          <summary>Aún sin arte ({SIN_ARTE.length})</summary>
          <ul>{SIN_ARTE.map((s) => <li key={s.pieza}><b>{s.pieza}</b><span>{s.motivo}</span></li>)}</ul>
        </details>
      </aside>

      {conf && (
        <div className={styles.velo} role="dialog" aria-modal="true" aria-label={conf.tipo === "comprar" ? "Confirmar construcción" : "Confirmar demolición"}>
          <div className={styles.caja}>
            {conf.tipo === "comprar" ? (
              <>
                <h2>Confirmar construcción</h2>
                <p>{conf.items.length} × <b>{nombreDe(conf.items[0].pieza)}</b></p>
                <dl>
                  <div><dt>Coste</dt><dd>{modoAdmin ? "Gratis (modo de pruebas)" : `${fmt(conf.honor)} de honor`}</dd></div>
                  <div><dt>Honor disponible</dt><dd>{fmt(srv.honor)}</dd></div>
                  <div><dt>Quedará</dt><dd data-mal={faltante > 0 || undefined}>{faltante > 0 ? `Faltan ${fmt(faltante)}` : fmt(srv.honor - conf.honor)}</dd></div>
                </dl>
                {conf.avisos.map((a) => <p key={a} className={styles.aviso}>{a}</p>)}
              </>
            ) : (
              <>
                <h2>Quitar {conf.ids.length === 1 ? "pieza" : `${conf.ids.length} piezas`}</h2>
                <p>{conf.nombres.slice(0, 4).join(", ")}{conf.nombres.length > 4 ? "…" : ""}</p>
                <p className={styles.aviso}>El honor gastado no se devuelve.</p>
              </>
            )}
            <div className={styles.acciones}>
              <button type="button" onClick={() => { setConf(null); ancla.current = null; }} disabled={ocupado}>Cancelar</button>
              <button type="button" className={styles.primario} onClick={() => void confirmar()} disabled={ocupado || faltante > 0}>{ocupado ? "Un momento…" : conf.tipo === "comprar" ? "Construir" : "Quitar"}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
