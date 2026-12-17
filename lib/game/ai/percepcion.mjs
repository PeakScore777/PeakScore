// @ts-check
/**
 * Percepción de las criaturas: ven en un cono hacia donde miran, los árboles
 * y rocas tapan la vista, y oyen pasos (más si corres). Una criatura no sabe
 * dónde estás si no te ve ni te oye: persigue la última posición que conoce,
 * la investiga un rato y, si no te encuentra, vuelve a su territorio.
 *
 * Funciones puras para poder probarlas sin el motor.
 */

/** Dirección LPC (0 arriba, 1 izquierda, 2 abajo, 3 derecha) a ángulo en radianes. */
const DIR_ANGLE = [-Math.PI / 2, Math.PI, Math.PI / 2, 0];

/**
 * Perfil sensorial por familia. Lo que no esté aquí usa el normal.
 * - vista: alcance en px; cono: ángulo total en grados; oido: px al caminar.
 * - manada: avisa a los de su especie cercanos cuando te ve.
 * - noche: multiplicador de vista de noche.
 * @type {Record<string, { vista: number; cono: number; oido: number; manada?: boolean; noche?: number; paciencia?: number }>}
 */
export const SENTIDOS = {
  normal: { vista: 120, cono: 130, oido: 60, paciencia: 3000 },
  // Las personas también perciben el mundo: los guardias rastrean amenazas a mayor distancia y los civiles detectan peligro para huir.
  guardia: { vista: 250, cono: 210, oido: 190, paciencia: 6500 },
  civil: { vista: 145, cono: 160, oido: 125, paciencia: 2800 },
  lobo: { vista: 140, cono: 150, oido: 110, manada: true, noche: 1.3, paciencia: 4500 },
  "lobo-alfa": { vista: 160, cono: 160, oido: 120, manada: true, noche: 1.3, paciencia: 5000 },
  jaguar: { vista: 150, cono: 110, oido: 90, noche: 1.4, paciencia: 5000 },
  licantropo: { vista: 140, cono: 140, oido: 110, manada: true, noche: 1.5, paciencia: 4500 },
  calavera: { vista: 110, cono: 120, oido: 50, manada: true, paciencia: 2500 },
  esqueleto: { vista: 110, cono: 120, oido: 50, manada: true, paciencia: 2500 },
  zombi: { vista: 80, cono: 100, oido: 90, paciencia: 6000 },
  olvidadizo: { vista: 100, cono: 140, oido: 50, paciencia: 2000 },
  vampiro: { vista: 130, cono: 140, oido: 80, noche: 1.6, paciencia: 3500 },
  orco: { vista: 120, cono: 120, oido: 70, manada: true, paciencia: 3500 },
  demonio: { vista: 150, cono: 140, oido: 90, paciencia: 4000 },
  gargola: { vista: 160, cono: 200, oido: 40, paciencia: 2000 },
  troll: { vista: 90, cono: 110, oido: 70, paciencia: 2500 },
};

/** @param {string | undefined} species */
export function sensesOf(species) {
  return SENTIDOS[species ?? ""] ?? SENTIDOS.normal;
}

/**
 * ¿Ve al objetivo? Alcance, cono de visión y obstáculos en la línea.
 * @param {{ x: number; y: number; dir: number }} eye
 * @param {{ x: number; y: number }} target
 * @param {{ vista: number; cono: number }} s
 * @param {(x: number, y: number) => boolean} blocked
 * @param {number} [mult] multiplicador de alcance (noche)
 */
export function canSee(eye, target, s, blocked, mult = 1) {
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dist = Math.hypot(dx, dy);
  if (dist > s.vista * mult) return false;
  if (dist > 24) {
    let diff = Math.abs(Math.atan2(dy, dx) - DIR_ANGLE[eye.dir]);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > ((s.cono / 2) * Math.PI) / 180) return false;
  }
  // Línea de visión: un árbol o una roca en medio tapan.
  const steps = Math.floor(dist / 12);
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    if (blocked(eye.x + dx * k, eye.y - 14 + (dy + 14) * k)) return false;
  }
  return true;
}

/**
 * ¿Oye al objetivo? Quieto no hace ruido; corriendo se oye el doble de lejos.
 * @param {number} dist @param {{ oido: number }} s @param {{ moving: boolean; running: boolean }} target
 */
export function canHear(dist, s, target) {
  if (!target.moving) return false;
  return dist <= s.oido * (target.running ? 2 : 1);
}

/**
 * Siguiente estado de la criatura. Estados: patrulla, sospecha (oyó algo:
 * va a investigar), persecucion (te ve), busqueda (te perdió: va a tu última
 * posición conocida) y regreso. Devuelve el estado y a dónde ir.
 * @param {{ estado: string; ultima: { x: number; y: number } | null; desde: number }} mem
 * @param {{ ve: boolean; oye: boolean; target: { x: number; y: number }; now: number; lejosDeCasa: boolean; seguro: boolean; paciencia: number }} input
 */
export function decide(mem, input) {
  const { ve, oye, target, now, lejosDeCasa, seguro, paciencia } = input;
  if (seguro || lejosDeCasa) return { estado: "regreso", ultima: null, desde: now };
  if (ve) return { estado: "persecucion", ultima: { ...target }, desde: now };
  if (mem.estado === "persecucion") return { estado: "busqueda", ultima: mem.ultima, desde: now };
  if (mem.estado === "busqueda" || mem.estado === "sospecha") {
    if (oye) return { estado: "sospecha", ultima: { ...target }, desde: now };
    if (now - mem.desde > paciencia) return { estado: "regreso", ultima: null, desde: now };
    return mem;
  }
  if (oye) return { estado: "sospecha", ultima: { ...target }, desde: now };
  return mem.estado === "regreso" ? mem : { estado: "patrulla", ultima: null, desde: mem.desde };
}
