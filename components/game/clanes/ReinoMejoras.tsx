"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "@/components/game/clanes/reino.module.css";
import { dibujarEscenaReino } from "@/components/game/clanes/reino-escena";
import { H, W, loadFortalezaAssets, type FortalezaAssets } from "@/components/game/clanes/fortaleza";
import { Ilustracion, type NombreIlustracion } from "@/components/game/clanes/ui";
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

/** El reino dibujado en vivo. Cada estructura se dibuja por su cuenta: ninguna espera a otra. */
function EscenaReino({ clan, niveles, destello }: { clan: Pick<ClanBase, "etapa" | "color" | "estandarte" | "emblema">; niveles: Record<string, number>; destello: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const datos = useRef({ clan, niveles });
  useEffect(() => { datos.current = { clan, niveles }; }, [clan, niveles]);
  useEffect(() => {
    let raf = 0, vivo = true, ult = 0;
    let assets: FortalezaAssets | null = null;
    const bucle = (t: number) => {
      if (!vivo) return;
      raf = requestAnimationFrame(bucle);
      const c = ref.current;
      if (!c || !assets || t - ult < 55) return;
      ult = t;
      const g = c.getContext("2d");
      if (!g) return;
      g.imageSmoothingEnabled = false;
      const { clan: k, niveles: n } = datos.current;
      dibujarEscenaReino(g, assets, { etapa: k.etapa, color: k.color, estandarte: k.estandarte, emblema: k.emblema, niveles: n }, t);
    };
    void loadFortalezaAssets().then((a) => { assets = a; });
    raf = requestAnimationFrame(bucle);
    return () => { vivo = false; cancelAnimationFrame(raf); };
  }, []);
  return <canvas key={destello} ref={ref} width={W} height={H} className={`${s.lienzo} ${destello ? s.lienzoDestello : ""}`} role="img" aria-label="Tu reino, tal como está ahora" />;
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

export default function ReinoMejoras({ clan, estructuras, costos, puedeMejorar, onMejorar, onRefrescar, modoAdmin = false }: {
  clan: ClanBase;
  estructuras: Estructuras;
  costos: Costos | undefined;
  puedeMejorar: boolean;
  onMejorar: (clave: string) => Promise<boolean>;
  onRefrescar?: () => void;
  /** Lo decide el servidor (perfil admin). La interfaz solo lo muestra. */
  modoAdmin?: boolean;
}) {
  const [trabajando, setTrabajando] = useState<Set<string>>(() => new Set());
  const [subida, setSubida] = useState<Subida | null>(null);
  const [destello, setDestello] = useState(0);
  const [flotan, setFlotan] = useState<{ id: number; clave: string }[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());
  const honor = useContador(clan.honor_disponible);
  const niveles = useMemo(() => Object.fromEntries(ESTRUCTURAS_REINO.map((i) => [i.clave, Math.max(0, Math.min(NIVEL_MAX, estructuras[i.clave]?.nivel ?? 0))])), [estructuras]);
  const suma = ESTRUCTURAS_REINO.reduce((a, i) => a + niveles[i.clave], 0);
  const total = ESTRUCTURAS_REINO.length * NIVEL_MAX;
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
        <EscenaReino clan={clan} niveles={niveles} destello={destello} />
        <div className={s.hud}>
          <div className={s.pildora} data-tono="oro" aria-label={`Honor disponible: ${fmt(clan.honor_disponible)}`}>
            <span className={s.pildoraIco} aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="#fff" stroke="#12332b" strokeWidth="2" strokeLinejoin="round" /></svg></span>
            <span className={s.pildoraTxt}><small>Honor</small><b>{fmt(honor)}</b></span>
          </div>
          <div className={s.pildora} data-tono="verde">
            <span className={s.pildoraTxt}><small>Reino</small><b>{suma}<i>/{total}</i></b></span>
          </div>
          {modoAdmin && <div className={s.pildora} data-tono="coral"><span className={s.pildoraTxt}><small>Modo de pruebas</small><b>Sin esperas</b></span></div>}
        </div>
        {flotan.map((f) => <span key={f.id} className={s.mas} aria-hidden="true">+1 {ESTRUCTURAS_REINO.find((i) => i.clave === f.clave)?.nombre}</span>)}
        <div className={s.cinta}>
          <div className={s.cintaTxt}>
            <span>{modoAdmin ? "Modo de pruebas: el nivel del clan no sube; el honor se descuenta igual." : sig ? `Clan nivel ${clan.nivel}. Siguiente: ${fmt(sig)} de honor histórico.` : "Tu clan llegó al nivel máximo."}</span>
            {enObra > 0 && <b>{enObra} en obra</b>}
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
                const motivo = !puedeMejorar ? "Solo líder y colíderes" : obra ? `En obra${seg > 0 ? `: ${reloj(seg)}` : "…"}` : bajoNivel ? `Pide clan nivel ${costo!.nivel}` : faltaHonor > 0 ? `Faltan ${fmt(faltaHonor)} de honor` : null;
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
                          <button type="button" className={s.comprar} data-estado={motivo ? "bloqueado" : ocupado ? "ocupado" : "listo"} disabled={Boolean(motivo) || ocupado}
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
