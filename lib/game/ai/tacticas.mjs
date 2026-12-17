// @ts-check
/**
 * Utilidades ligeras de decisión táctica para los actores del mundo abierto.
 * No usa un LLM ni llamadas de red: todas las decisiones son locales,
 * deterministas y baratas para poder ejecutarse durante el juego.
 */

/**
 * Elige una amenaza por urgencia, no solo por distancia. Un enemigo que ya
 * persigue a alguien o que está atacando tiene prioridad sobre uno dormido.
 *
 * @template {{ id: string; x: number; y: number; state?: string; duel?: string | null; elite?: boolean; level?: number }} T
 * @param {{ id?: string; x: number; y: number }} observer
 * @param {T[]} candidates
 * @param {{
 *   radius?: number;
 *   preferredId?: string | null;
 *   canPerceive?: (candidate: T, distance: number) => boolean;
 *   includeEngaged?: boolean;
 * }} [options]
 * @returns {T | null}
 */
export function chooseThreat(observer, candidates, options = {}) {
  const radius = Math.max(0, options.radius ?? 220);
  let best = null;
  let bestScore = Infinity;

  for (const candidate of candidates) {
    if (!candidate || candidate.id === observer.id) continue;
    if (candidate.state === "dead") continue;
    if (!options.includeEngaged && (candidate.state === "duel" || candidate.duel)) continue;

    const distance = Math.hypot(candidate.x - observer.x, candidate.y - observer.y);
    if (!Number.isFinite(distance) || distance > radius) continue;
    if (options.canPerceive && !options.canPerceive(candidate, distance)) continue;

    let score = distance;
    if (candidate.state === "chase") score -= 58;
    else if (candidate.state === "search") score -= 30;
    else if (candidate.state === "return") score += 12;

    if (candidate.elite) score -= 18;
    if (typeof candidate.level === "number") score -= Math.min(12, candidate.level * 0.35);
    if (candidate.id === options.preferredId) score -= 110;

    // Desempate estable: la IA no cambia de objetivo por ruido de iteración.
    if (
      score < bestScore ||
      (score === bestScore && candidate.id.localeCompare(best?.id ?? "") < 0)
    ) {
      best = candidate;
      bestScore = score;
    }
  }

  return best;
}

/**
 * Calcula una posición de escape que se aleja de todas las amenazas conocidas.
 * Prueba varios rumbos y descarta los que terminan dentro de obstáculos.
 *
 * @param {{ x: number; y: number }} origin
 * @param {{ x: number; y: number }[]} threats
 * @param {number} [distance]
 * @param {(x: number, y: number) => boolean} [blocked]
 * @returns {{ x: number; y: number } | null}
 */
export function fleePoint(origin, threats, distance = 150, blocked = () => false) {
  const nearby = threats.filter((t) =>
    t && Number.isFinite(t.x) && Number.isFinite(t.y) &&
    Math.hypot(t.x - origin.x, t.y - origin.y) < 500
  );
  if (!nearby.length) return null;

  let awayX = 0;
  let awayY = 0;
  for (const threat of nearby) {
    const dx = origin.x - threat.x;
    const dy = origin.y - threat.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const weight = 1 / Math.max(0.35, d / 80);
    awayX += (dx / d) * weight;
    awayY += (dy / d) * weight;
  }

  let baseAngle = Math.hypot(awayX, awayY) > 0.001
    ? Math.atan2(awayY, awayX)
    : -Math.PI / 2;
  if (!Number.isFinite(baseAngle)) baseAngle = -Math.PI / 2;

  let best = null;
  let bestScore = -Infinity;
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const angle = baseAngle + (i / steps) * Math.PI * 2;
    const point = {
      x: origin.x + Math.cos(angle) * distance,
      y: origin.y + Math.sin(angle) * distance,
    };
    if (blocked(point.x, point.y)) continue;

    const nearest = Math.min(...nearby.map((t) => Math.hypot(point.x - t.x, point.y - t.y)));
    const alignment = Math.cos(angle - baseAngle);
    const score = nearest + alignment * 18;
    if (score > bestScore) {
      best = point;
      bestScore = score;
    }
  }

  return best;
}
