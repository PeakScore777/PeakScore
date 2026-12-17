"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/browser";
import RankAvatar from "./RankAvatar";
import styles from "./ranking.module.css";

type Periodo = "semanal" | "mensual" | "general";
type Insignia = { key: string; nombre: string; descripcion: string | null; icono: string | null };
type Fila = { posicion: number; user_id: string; nombre: string; nivel: number; xp: number; insignias: Insignia[]; avatar: unknown; total: number; es_yo: boolean };
type Mio = { posicion: number; xp: number; nivel: number; total: number } | null;

const PERIODOS: { id: Periodo; label: string }[] = [
  { id: "semanal", label: "Semanal" },
  { id: "mensual", label: "Mensual" },
  { id: "general", label: "General" },
];
const TOP = 150;
const PAGINA = 50;
const VISIBLES = 4;
const fmt = new Intl.NumberFormat("es-CO");

function BadgeIcon({ b }: { b: Insignia }) {
  const icon = b.icono ?? "";
  // Solo rutas propias o https (nada de "//otro-sitio" ni otros esquemas).
  const isImage = (icon.startsWith("/") && !icon.startsWith("//")) || icon.startsWith("https://");
  return (
    <span className={styles.badge} title={b.descripcion ? `${b.nombre} · ${b.descripcion}` : b.nombre}>
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt={b.nombre} width={34} height={34} loading="lazy" />
      ) : (
        <span aria-label={b.nombre}>{icon || b.nombre.slice(0, 1)}</span>
      )}
    </span>
  );
}

function Badges({ list }: { list: Insignia[] }) {
  if (!list.length) return <span className={styles.badges} />;
  const extra = list.length - VISIBLES;
  return (
    <span className={styles.badges}>
      {/* En reposo: 4 y el contador. Al pasar el cursor por la fila, todas. */}
      <span className={styles.badgesShort}>
        {list.slice(0, VISIBLES).map((b) => <BadgeIcon key={b.key} b={b} />)}
        {extra > 0 && <span className={styles.more}>+{extra}</span>}
      </span>
      <span className={styles.badgesAll}>
        {list.map((b) => <BadgeIcon key={b.key} b={b} />)}
      </span>
    </span>
  );
}

function Row({ f, avatar }: { f: Fila; avatar: unknown }) {
  const podium = f.posicion <= 3 ? styles[`top${f.posicion}`] : "";
  return (
    <li id={`rank-${f.posicion}`} className={`${styles.row} ${podium} ${f.es_yo ? styles.me : ""}`}>
      <span className={styles.pos}>{f.posicion}.</span>
      <span className={styles.user}>
        <span className={styles.avatar}><RankAvatar config={avatar} celebrate={f.posicion <= 3} label={`Avatar de ${f.nombre}`} /></span>
        <Link href={`/perfil/ver/${f.user_id}`} className={styles.name}>{f.nombre}</Link>
      </span>
      <Badges list={f.insignias} />
      <span className={styles.level}>{f.nivel}</span>
      <span className={styles.xp}>{fmt.format(f.xp)} XP</span>
    </li>
  );
}

export default function RankingPage() {
  const [periodo, setPeriodo] = useState<Periodo>("general");
  const [filas, setFilas] = useState<Fila[]>([]);
  const [ventana, setVentana] = useState<Fila[]>([]);
  const [mio, setMio] = useState<Mio>(null);
  const [yo, setYo] = useState<{ id: string; nombre: string; avatar: unknown } | null>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error" | "sin-sesion">("cargando");
  const [error, setError] = useState("");
  const [avatares, setAvatares] = useState<Record<string, unknown>>({});
  const cargadas = useRef(0);
  const centinela = useRef<HTMLDivElement>(null);
  const cargando = useRef(false);

  const total = filas[0]?.total ?? mio?.total ?? 0;

  const pagina = useCallback(async (p: Periodo, desde: number, cantidad = PAGINA) => {
    const { data, error: e } = await supabase.rpc("get_community_ranking", { p_periodo: p, p_desde: desde, p_cantidad: cantidad });
    if (e) throw e;
    return (data ?? []) as Fila[];
  }, []);

  // Primera página y mi puesto, cada vez que cambia el periodo.
  useEffect(() => {
    let cancel = false;
    (async () => {
      setEstado("cargando");
      setVentana([]);
      cargadas.current = 0;
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        if (!cancel) setEstado("sin-sesion");
        return;
      }
      try {
        const [first, me] = await Promise.all([
          pagina(periodo, 0),
          supabase.rpc("get_my_community_rank", { p_periodo: periodo }),
        ]);
        if (cancel) return;
        cargadas.current = first.length;
        setFilas(first);
        setMio(((me.data ?? []) as NonNullable<Mio>[])[0] ?? null);
        setAvatares((a) => ({ ...a, ...Object.fromEntries(first.map((f) => [f.user_id, f.avatar])) }));
        setEstado("listo");
      } catch (e) {
        if (cancel) return;
        const code = (e as { code?: string })?.code;
        setError(code === "42501" ? "Tu acceso a la comunidad está restringido en este momento." : code === "PGRST202" ? "El ranking aún no está activo." : "No se pudo cargar el ranking. Intenta de nuevo.");
        setEstado("error");
      }
    })();
    return () => { cancel = true; };
  }, [periodo, pagina]);

  // Mi nombre y avatar para la barra "Tu posición".
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const [{ data: prof }, { data: av }] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", auth.user.id).maybeSingle(),
        supabase.from("user_avatars").select("config").eq("user_id", auth.user.id).maybeSingle(),
      ]);
      setYo({ id: auth.user.id, nombre: prof?.full_name?.trim() || "Tú", avatar: av?.config ?? null });
    })().catch(() => {});
  }, []);

  // Más filas al bajar, hasta el top 150.
  useEffect(() => {
    const el = centinela.current;
    if (!el || estado !== "listo") return;
    const io = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || cargando.current) return;
      const desde = cargadas.current;
      if (desde >= TOP || desde >= total) return;
      cargando.current = true;
      try {
        const more = await pagina(periodo, desde, Math.min(PAGINA, TOP - desde));
        cargadas.current = desde + more.length;
        setFilas((f) => [...f, ...more]);
        setAvatares((a) => ({ ...a, ...Object.fromEntries(more.map((m) => [m.user_id, m.avatar])) }));
      } catch {
        // se reintenta al volver a llegar al final
      } finally {
        cargando.current = false;
      }
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [estado, periodo, pagina, total]);

  // Avatares en tiempo real: cuando alguien guarda su avatar, se ve aquí al instante.
  useEffect(() => {
    const channel = supabase
      .channel("ranking-avatares")
      .on("postgres_changes", { event: "*", schema: "public", table: "user_avatars" }, (payload) => {
        const row = (payload.new ?? {}) as { user_id?: string; config?: unknown };
        if (!row.user_id) return;
        // Solo jugadores que ya están en la tabla (no crece sin límite).
        setAvatares((a) => (row.user_id && row.user_id in a ? { ...a, [row.user_id]: row.config ?? null } : a));
        setYo((y) => (y && y.id === row.user_id ? { ...y, avatar: row.config ?? null } : y));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  const irAMiPosicion = useCallback(async () => {
    if (!mio) return;
    if (mio.posicion <= TOP) {
      // Asegura que esté cargada y baja hasta la fila.
      while (cargadas.current < mio.posicion && cargadas.current < TOP) {
        const desde = cargadas.current;
        const more = await pagina(periodo, desde, Math.min(PAGINA, TOP - desde));
        if (!more.length) break;
        cargadas.current = desde + more.length;
        setFilas((f) => [...f, ...more]);
        setAvatares((a) => ({ ...a, ...Object.fromEntries(more.map((m) => [m.user_id, m.avatar])) }));
      }
    } else {
      const desde = Math.max(TOP, mio.posicion - 26);
      const rows = await pagina(periodo, desde, Math.min(50, mio.posicion + 25 - desde));
      setVentana(rows);
      setAvatares((a) => ({ ...a, ...Object.fromEntries(rows.map((m) => [m.user_id, m.avatar])) }));
    }
    window.setTimeout(() => document.getElementById(`rank-${mio.posicion}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }, [mio, pagina, periodo]);

  const subtitulo = useMemo(() => (total ? `(${fmt.format(total)} jugadores)` : ""), [total]);

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <h1 className={styles.title}>Ranking General</h1>
          <p className={styles.subtitle}>Los mejores aventureros del reino ordenados por experiencia <span>{subtitulo}</span></p>
        </header>

        <div className={styles.toolbar}>
          <div className={styles.tabs} role="tablist" aria-label="Periodo del ranking">
            {PERIODOS.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={periodo === p.id} className={styles.tab} onClick={() => setPeriodo(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
          <button type="button" className={styles.goMe} onClick={irAMiPosicion} disabled={!mio}>
            Ir a mi posición
          </button>
        </div>

        <div className={styles.head} aria-hidden="true">
          <span>#</span>
          <span>Usuario</span>
          <span />
          <span>Nivel</span>
          <span>XP</span>
        </div>

        {estado === "cargando" && <p className={styles.note}>Cargando ranking…</p>}
        {estado === "sin-sesion" && <p className={styles.note}>Inicia sesión para ver el ranking. <Link href="/login">Iniciar sesión</Link></p>}
        {estado === "error" && <p className={styles.note}>{error}</p>}
        {estado === "listo" && filas.length === 0 && <p className={styles.note}>Todavía nadie gana experiencia en este periodo. ¡Sé el primero!</p>}

        <ol className={styles.list}>
          {filas.map((f) => <Row key={`${periodo}-${f.user_id}`} f={f} avatar={avatares[f.user_id] ?? f.avatar} />)}
        </ol>
        {ventana.length > 0 && (
          <>
            <p className={styles.gap}>⋯</p>
            <ol className={styles.list}>
              {ventana.map((f) => <Row key={`v-${periodo}-${f.user_id}`} f={f} avatar={avatares[f.user_id] ?? f.avatar} />)}
            </ol>
          </>
        )}
        <div ref={centinela} className={styles.sentinel} />
      </div>

      {yo && estado === "listo" && (
        <aside className={styles.mine} aria-label="Tu posición">
          <span className={styles.mineLabel}>Tu posición</span>
          <div className={styles.mineRow}>
            <span className={styles.pos}>{mio ? `${fmt.format(mio.posicion)}.` : "—"}</span>
            <span className={styles.user}>
              <span className={styles.avatar}><RankAvatar config={yo.avatar} celebrate={Boolean(mio && mio.posicion <= 3)} label="Tu avatar" size={72} /></span>
              <span className={`${styles.name} ${styles.mineName}`}>{yo.nombre}</span>
            </span>
            <span />
            <span className={styles.level}>{mio?.nivel ?? "—"}</span>
            <span className={styles.xp}>{fmt.format(mio?.xp ?? 0)} XP</span>
          </div>
        </aside>
      )}
    </main>
  );
}
