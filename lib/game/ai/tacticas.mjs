// Sin @ts-check: el JSDoc de este módulo no coincide con sus firmas y rompía `tsc`/`next build`.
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
/**
 * Busca una ruta A* en una cuadrícula local. El límite de nodos evita que un
 * atasco pueda congelar el bucle del mundo; los destinos lejanos se resuelven
 * por tramos para reutilizar la ruta durante una persecución.
 *
 * @param {{x:number,y:number}} start Posición en píxeles.
 * @param {{x:number,y:number}} goal Destino en píxeles.
 * @param {{cols:number,rows:number,cellSize?:number,maxRadius?:number,maxNodes?:number,isBlocked:(x:number,y:number)=>boolean}} options
 * @returns {{x:number,y:number}[]} Centros de celda desde el siguiente paso hasta el subdestino.
 */
function heapPush(heap, node) {
  heap.push(node);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if (heap[parent].f <= node.f) break;
    heap[index] = heap[parent];
    index = parent;
  }
  heap[index] = node;
}

function heapPop(heap) {
  const first = heap[0];
  const last = heap.pop();
  if (!heap.length || !last) return first;
  let index = 0;
  while (true) {
    const left = index * 2 + 1;
    const right = left + 1;
    if (left >= heap.length) break;
    const child = right < heap.length && heap[right].f < heap[left].f ? right : left;
    if (heap[child].f >= last.f) break;
    heap[index] = heap[child];
    index = child;
  }
  heap[index] = last;
  return first;
}

export function findGridPath(start, goal, options) {
  const cellSize = Math.max(1, Number(options.cellSize) || 16);
  const cols = Math.floor(options.cols);
  const rows = Math.floor(options.rows);
  const isBlocked = options.isBlocked;
  if (!Number.isFinite(cols) || !Number.isFinite(rows) || cols < 2 || rows < 2 || typeof isBlocked !== "function") return [];

  const sx = Math.max(0, Math.min(cols - 1, Math.floor(start.x / cellSize)));
  const sy = Math.max(0, Math.min(rows - 1, Math.floor(start.y / cellSize)));
  let gx = Math.max(0, Math.min(cols - 1, Math.floor(goal.x / cellSize)));
  let gy = Math.max(0, Math.min(rows - 1, Math.floor(goal.y / cellSize)));
  const maxRadius = Math.max(6, Math.min(36, Math.floor(options.maxRadius ?? 22)));
  const dx = gx - sx;
  const dy = gy - sy;
  const distance = Math.hypot(dx, dy);
  const stride = Math.max(3, maxRadius - 3);
  if (distance > stride) {
    gx = Math.round(sx + (dx / distance) * stride);
    gy = Math.round(sy + (dy / distance) * stride);
  }

  const minX = Math.max(0, sx - maxRadius);
  const maxX = Math.min(cols - 1, sx + maxRadius);
  const minY = Math.max(0, sy - maxRadius);
  const maxY = Math.min(rows - 1, sy + maxRadius);
  gx = Math.max(minX, Math.min(maxX, gx));
  gy = Math.max(minY, Math.min(maxY, gy));

  // Si el punto exacto cae en un árbol, roca o borde, elige una celda libre cercana.
  let goalCell = null;
  for (let radius = 0; radius <= 4 && !goalCell; radius++) {
    let bestScore = Infinity;
    for (let oy = -radius; oy <= radius; oy++) {
      for (let ox = -radius; ox <= radius; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== radius) continue;
        const x = gx + ox;
        const y = gy + oy;
        if (x < minX || x > maxX || y < minY || y > maxY || isBlocked(x, y)) continue;
        const score = ox * ox + oy * oy;
        if (score < bestScore) {
          bestScore = score;
          goalCell = { x, y };
        }
      }
    }
  }
  if (!goalCell || (goalCell.x === sx && goalCell.y === sy)) return [];

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const size = width * height;
  const indexOf = (x, y) => (y - minY) * width + (x - minX);
  const startIndex = indexOf(sx, sy);
  const goalIndex = indexOf(goalCell.x, goalCell.y);
  const costs = new Float64Array(size);
  costs.fill(Infinity);
  const previous = new Int32Array(size);
  previous.fill(-1);
  const closed = new Uint8Array(size);
  const heap = [];
  const heuristic = (x, y) => {
    const ax = Math.abs(goalCell.x - x);
    const ay = Math.abs(goalCell.y - y);
    return Math.max(ax, ay) + (Math.SQRT2 - 1) * Math.min(ax, ay);
  };

  costs[startIndex] = 0;
  heapPush(heap, { x: sx, y: sy, index: startIndex, g: 0, f: heuristic(sx, sy) });
  const directions = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];
  const maxNodes = Math.max(100, Math.min(5000, Math.floor(options.maxNodes ?? 1800)));
  let expanded = 0;
  let found = false;

  while (heap.length && expanded < maxNodes) {
    const current = heapPop(heap);
    if (closed[current.index] || current.g > costs[current.index] + 1e-9) continue;
    if (current.index === goalIndex) {
      found = true;
      break;
    }
    closed[current.index] = 1;
    expanded++;

    for (const [stepX, stepY, weight] of directions) {
      const x = current.x + stepX;
      const y = current.y + stepY;
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      const nextIndex = indexOf(x, y);
      if (closed[nextIndex] || (nextIndex !== startIndex && isBlocked(x, y))) continue;
      if (stepX !== 0 && stepY !== 0 && current.index !== startIndex &&
          (isBlocked(current.x + stepX, current.y) || isBlocked(current.x, current.y + stepY))) continue;
      const nextCost = current.g + weight;
      if (nextCost + 1e-9 >= costs[nextIndex]) continue;
      costs[nextIndex] = nextCost;
      previous[nextIndex] = current.index;
      heapPush(heap, { x, y, index: nextIndex, g: nextCost, f: nextCost + heuristic(x, y) });
    }
  }
  if (!found) return [];

  const route = [];
  let cursor = goalIndex;
  while (cursor !== startIndex && cursor >= 0 && route.length <= maxNodes) {
    const x = minX + (cursor % width);
    const y = minY + Math.floor(cursor / width);
    route.unshift({ x: (x + 0.5) * cellSize, y: (y + 0.5) * cellSize });
    cursor = previous[cursor];
  }
  return cursor === startIndex ? route : [];
}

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
    if (candidate.state === "chase") score -= 90;
    else if (candidate.state === "search") score -= 55;
    else if (candidate.state === "return") score += 18;

    if (candidate.elite) score -= 18;
    if (typeof candidate.level === "number") score -= Math.min(12, candidate.level * 0.35);
    if (candidate.id === options.preferredId) score -= 220;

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
