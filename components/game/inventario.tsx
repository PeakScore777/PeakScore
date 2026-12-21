"use client";

import { useMemo, useRef, useState } from "react";
import { PixelIcon, type IconName } from "@/components/game/icons";
import styles from "@/components/game/inventario.module.css";
import { EQUIPO, FORMAS, ICONOS, MATERIALES, RECETAS, formaCeldas, gridMaterials, iconoEquipo, matchRecipe } from "@/lib/game/rpg/items.mjs";
import type { Loot } from "@/components/game/panels";

/**
 * Cofres y mesa de crafteo al estilo Minecraft: ranuras grises con bisel,
 * inventario de 9 × 3 más la barra rápida, y una mesa de 3 × 3 donde la forma
 * de los materiales decide qué sale. Lo que se fabrica lo cobra y lo entrega
 * el servidor (la mesa solo arma la petición).
 */

type Celda = { m: string; n: number } | null;
type Ranura = { key: string; icon: IconName; n?: number; nombre: string; texto?: string; tone?: string } | null;

function Slot({ item, onClick, onContext, selected, big, label, disabled }: {
  item: Ranura; onClick?: () => void; onContext?: () => void; selected?: boolean; big?: boolean; label?: string; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.slot}
      data-big={big || undefined}
      data-selected={selected || undefined}
      data-tone={item?.tone}
      disabled={disabled}
      aria-label={label ?? (item ? `${item.nombre}${item.n && item.n > 1 ? `, ${item.n}` : ""}` : "Ranura vacía")}
      title={item ? `${item.nombre}${item.texto ? `: ${item.texto}` : ""}` : undefined}
      onClick={onClick}
      onContextMenu={(e) => {
        if (!onContext) return;
        e.preventDefault();
        onContext();
      }}
    >
      {item && <PixelIcon name={item.icon} size={big ? 34 : 26} />}
      {item?.n !== undefined && item.n > 1 && <span className={styles.count}>{item.n}</span>}
    </button>
  );
}

/** Inventario del jugador: materiales primero, luego el equipo forjado, como en Minecraft. */
function inventorySlots(inv: Record<string, number>, forjados: string[], extra: Ranura[] = []): Ranura[] {
  const out: Ranura[] = [];
  for (const [m, n] of Object.entries(inv)) {
    if (n > 0 && MATERIALES[m]) out.push({ key: m, icon: ICONOS[m as keyof typeof ICONOS] as IconName, n, nombre: MATERIALES[m].nombre, texto: MATERIALES[m].desc });
  }
  for (const id of forjados) if (EQUIPO[id]) out.push({ key: `eq:${id}`, icon: iconoEquipo(id) as IconName, nombre: EQUIPO[id].nombre, texto: EQUIPO[id].desc, tone: "eq" });
  out.push(...extra);
  while (out.length < 36) out.push(null);
  return out.slice(0, 36);
}

function Inventory({ slots, onSlot, selected }: { slots: Ranura[]; onSlot?: (i: number) => void; selected?: string | null }) {
  return (
    <>
      <h3 className={styles.label}>Inventario</h3>
      <div className={styles.grid9}>
        {slots.slice(0, 27).map((it, i) => (
          <Slot key={i} item={it} selected={Boolean(it && it.key === selected)} onClick={onSlot ? () => onSlot(i) : undefined} />
        ))}
      </div>
      <div className={`${styles.grid9} ${styles.hotbar}`}>
        {slots.slice(27, 36).map((it, i) => (
          <Slot key={i} item={it} selected={Boolean(it && it.key === selected)} onClick={onSlot ? () => onSlot(27 + i) : undefined} />
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Cofre

const LOOT_ICON: Record<Loot["icon"], IconName> = { amuleto: "amulet", pocion: "potion", pluma: "feather", oro: "goldbar" };

export function MinecraftChest({ titulo, offer, inv, forjados, onPick }: {
  titulo: string; offer: Loot[]; inv: Record<string, number>; forjados: string[]; onPick: (id: string) => void;
}) {
  const picked = useRef(false);
  const [taken, setTaken] = useState<Loot | null>(null);
  // Los premios quedan repartidos por el cofre (siempre en las mismas casillas para el mismo cofre).
  const positions = useMemo(() => {
    const spots = [3, 10, 14, 19, 5, 22, 1, 25];
    return offer.map((_, i) => spots[i % spots.length]);
  }, [offer]);
  const chest: Ranura[] = Array(27).fill(null);
  offer.forEach((o, i) => {
    if (taken?.id === o.id) return;
    chest[positions[i]] = { key: o.id, icon: LOOT_ICON[o.icon], nombre: o.nombre, texto: o.texto, tone: o.icon };
  });
  const extra: Ranura[] = taken ? [{ key: taken.id, icon: LOOT_ICON[taken.icon], nombre: taken.nombre, texto: taken.texto, tone: taken.icon }] : [];
  const take = (o: Loot) => {
    if (picked.current) return;
    picked.current = true;
    setTaken(o);
    // Se ve cómo pasa al inventario y luego sigue el juego.
    window.setTimeout(() => onPick(o.id), 450);
  };
  return (
    <div className={styles.window} role="dialog" aria-label={titulo}>
      <h3 className={styles.label}>{titulo}</h3>
      <div className={styles.grid9}>
        {chest.map((it, i) => (
          <Slot key={i} item={it} onClick={it ? () => take(offer.find((o) => o.id === it.key)!) : undefined} disabled={!it || Boolean(taken)} />
        ))}
      </div>
      <p className={styles.hint}>{taken ? `Tomaste: ${taken.nombre}.` : "Toma una sola cosa. Los amuletos son para siempre."}</p>
      <Inventory slots={inventorySlots(inv, forjados, extra)} />
    </div>
  );
}

// ---------------------------------------------------------------- Mesa de crafteo

export function CraftingTable({ herrero, inv, oro, level, flags, forjados, busy, onCraft, onClose }: {
  herrero: "gaspar" | "vulkan";
  inv: Record<string, number>;
  oro: number;
  level: number;
  flags: Record<string, boolean>;
  forjados: string[];
  busy: boolean;
  onCraft: (recetaId: string, mesa: Celda[]) => void;
  onClose: () => void;
}) {
  const [grid, setGrid] = useState<Celda[]>(Array(9).fill(null));
  const [hand, setHand] = useState<string | null>(null);
  const [book, setBook] = useState(false);
  const used = gridMaterials(grid);
  const left = (m: string) => (inv[m] ?? 0) - (used[m] ?? 0);
  const recetas = RECETAS.filter((r) => r.herrero === herrero);
  const match = matchRecipe(grid, recetas);
  const eq = match ? EQUIPO[match.resultado] : null;
  const blocked = match
    ? forjados.includes(match.resultado) ? "Ya lo tienes."
      : oro < match.oro ? `Faltan ${match.oro - oro} de oro.`
      : eq && level < eq.nivel ? `Necesitas nivel ${eq.nivel}.`
      : match.requiere && !flags[match.requiere] ? "Vulkan aún no recupera su forja mayor."
      : null
    : null;

  // Inventario sin lo que ya está en la mesa (como en Minecraft).
  const shown: Record<string, number> = {};
  for (const m of Object.keys(inv)) if (left(m) > 0) shown[m] = left(m);
  const slots = inventorySlots(shown, forjados);

  const place = (i: number) => {
    const cell = grid[i];
    if (hand && left(hand) > 0) {
      if (cell && cell.m !== hand) return;
      const next = [...grid];
      next[i] = { m: hand, n: (cell?.n ?? 0) + 1 };
      setGrid(next);
      return;
    }
    if (cell) remove(i);
  };
  const remove = (i: number) => {
    const cell = grid[i];
    if (!cell) return;
    const next = [...grid];
    next[i] = cell.n > 1 ? { m: cell.m, n: cell.n - 1 } : null;
    setGrid(next);
  };
  const fill = (id: string) => {
    const forma = formaCeldas(id);
    const need = gridMaterials(forma);
    if (Object.entries(need).every(([m, n]) => (inv[m] ?? 0) >= n)) setGrid(forma);
    setBook(false);
  };
  const craft = () => {
    if (!match || blocked || busy) return;
    onCraft(match.id, grid);
    setGrid(Array(9).fill(null));
  };

  return (
    <div className={styles.window} role="dialog" aria-label="Mesa de crafteo">
      <div className={styles.craftHead}>
        <h3 className={styles.label}>Fabricación · {herrero === "vulkan" ? "Yunque de Vulkan" : "Forja de Gaspar"}</h3>
        <span className={styles.gold}><PixelIcon name="goldbar" size={14} /> {oro}</span>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">×</button>
      </div>
      <div className={styles.craftRow}>
        <button type="button" className={styles.bookBtn} aria-pressed={book} onClick={() => setBook((b) => !b)} aria-label="Libro de recetas">
          <PixelIcon name="craftBook" size={30} />
        </button>
        <div className={styles.grid3}>
          {grid.map((c, i) => (
            <Slot key={i}
              item={c ? { key: c.m, icon: ICONOS[c.m as keyof typeof ICONOS] as IconName, n: c.n, nombre: MATERIALES[c.m].nombre } : null}
              label={c ? `${MATERIALES[c.m].nombre} × ${c.n}. Toca para quitar uno.` : hand ? `Poner ${MATERIALES[hand].nombre}` : "Casilla vacía"}
              onClick={() => place(i)} onContext={() => remove(i)} />
          ))}
        </div>
        <span className={styles.arrow} aria-hidden="true" />
        <Slot big item={match && eq ? { key: match.id, icon: iconoEquipo(match.resultado) as IconName, nombre: eq.nombre, texto: eq.desc, tone: blocked ? "blocked" : "eq" } : null}
          label={match && eq ? `Fabricar ${eq.nombre} por ${match.oro} de oro` : "Resultado"}
          onClick={craft} disabled={!match || Boolean(blocked) || busy} />
      </div>
      <p className={styles.hint} aria-live="polite">
        {match && eq ? (blocked ? `${eq.nombre}: ${blocked}` : `${eq.nombre} · ${match.oro} de oro. ${eq.desc} Toca el resultado para fabricarlo.`)
          : hand ? `Tienes en la mano: ${MATERIALES[hand].nombre}. Toca casillas de la mesa para ponerlo; toca otra vez para apilar.`
          : "Elige un material del inventario y colócalo en la mesa. La forma decide lo que sale."}
      </p>
      {book && (
        <ul className={styles.book} aria-label="Recetas">
          {recetas.map((r) => {
            const e = EQUIPO[r.resultado];
            const forma = formaCeldas(r.id);
            const can = Object.entries(r.materiales).every(([m, n]) => (inv[m] ?? 0) >= n);
            return (
              <li key={r.id}>
                <button type="button" className={styles.recipe} disabled={!can || forjados.includes(r.resultado)} onClick={() => fill(r.id)}>
                  <span className={styles.mini}>
                    {forma.map((c, i) => <span key={i} data-on={Boolean(c) || undefined}>{c && <PixelIcon name={ICONOS[c.m as keyof typeof ICONOS] as IconName} size={12} />}</span>)}
                  </span>
                  <span>
                    <b>{e.nombre}</b>
                    <small>{Object.entries(r.materiales).map(([m, n]) => `${n} ${MATERIALES[m].nombre.toLowerCase()}`).join(", ")} · {r.oro} oro{forjados.includes(r.resultado) ? " · ya lo tienes" : ""}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Inventory slots={slots} selected={hand}
        onSlot={(i) => {
          const it = slots[i];
          if (!it || it.key.startsWith("eq:")) return;
          setHand((h) => (h === it.key ? null : it.key));
        }} />
    </div>
  );
}

export { FORMAS };
