/**
 * Habitantes del mapa del mundo: cada edificio que un clan coloca trae a su gente (la casa a su familia, la forja a su
 * herrero, el molino a su campesino…) y cada plaza de clan tiene vecinos que van y vienen según el nivel del clan.
 *
 * Puro y determinista: la posición sale del reloj y del id, sin estado guardado, así que no cuesta memoria ni red y dos
 * jugadores ven a los mismos vecinos haciendo lo mismo. Unidades: metros del mundo.
 */
export type Oficio = "villager" | "child" | "elder" | "merchant" | "innkeeper" | "blacksmith" | "guard" | "farmer" | "priestess" | "bard" | "fisherman" | "hero";
export const OFICIOS: Oficio[] = ["villager", "child", "elder", "merchant", "innkeeper", "blacksmith", "guard", "farmer", "priestess", "bard", "fisherman", "hero"];
export type Dir = "down" | "up" | "right" | "left";
export type Habitante = { clave: string; oficio: Oficio; x: number; y: number; dir: Dir; cuadro: number; quieto: boolean; tarea: string };

/** Quién vive o trabaja en cada tipo de edificio, y qué hace cuando está en la puerta. */
const GENTE: Record<string, { oficio: Oficio; tarea: string }[]> = {
  casa_pequena: [{ oficio: "villager", tarea: "Barriendo la entrada" }],
  casa_roja: [{ oficio: "villager", tarea: "Regando las flores" }],
  casa_familiar: [{ oficio: "villager", tarea: "Volviendo del mercado" }, { oficio: "child", tarea: "Jugando frente a casa" }],
  casa_comerciante: [{ oficio: "merchant", tarea: "Contando monedas" }, { oficio: "child", tarea: "Persiguiendo gallinas" }],
  posada: [{ oficio: "innkeeper", tarea: "Recibiendo viajeros" }, { oficio: "bard", tarea: "Cantando en la puerta" }],
  mercado: [{ oficio: "merchant", tarea: "Vendiendo pan" }],
  puesto_fruta: [{ oficio: "merchant", tarea: "Pregonando la fruta" }],
  tienda: [{ oficio: "merchant", tarea: "Horneando" }],
  pociones: [{ oficio: "elder", tarea: "Mezclando remedios" }],
  herreria: [{ oficio: "blacksmith", tarea: "Afilando espadas" }],
  forja: [{ oficio: "blacksmith", tarea: "Martillando en la forja" }],
  establo: [{ oficio: "hero", tarea: "Cepillando caballos" }],
  molino: [{ oficio: "farmer", tarea: "Llevando sacos de harina" }],
  granero: [{ oficio: "farmer", tarea: "Guardando la cosecha" }],
  escuela: [{ oficio: "priestess", tarea: "Dando clase" }, { oficio: "child", tarea: "Llegando a clase" }],
  fuente: [{ oficio: "child", tarea: "Jugando con el agua" }],
};
const GENERICO = [{ oficio: "villager" as Oficio, tarea: "Paseando" }];

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Recorre un rectángulo (sentido horario) a `vel` m/s, con una pausa en la esquina de partida (la puerta). */
function rodear(clave: string, cx: number, cy: number, rx: number, ry: number, t: number, vel: number, pausaMs: number) {
  const h = hash(clave);
  const lados = [2 * rx, 2 * ry, 2 * rx, 2 * ry];
  const per = lados.reduce((a, b) => a + b, 0);
  const andar = (per / vel) * 1000;
  const total = andar + pausaMs;
  const k = ((t + (h % 60000)) % total);
  if (k >= andar) return { x: cx - rx, y: cy + ry, dir: "down" as Dir, quieto: true, d: 0 };
  let d = (k / andar) * per;
  const esquinas: [number, number, Dir][] = [[cx - rx, cy + ry, "right"], [cx + rx, cy + ry, "up"], [cx + rx, cy - ry, "left"], [cx - rx, cy - ry, "down"]];
  const dist = d;
  for (let i = 0; i < 4; i++) {
    if (d <= lados[i]) {
      const [x0, y0, dir] = esquinas[i];
      const dx = dir === "right" ? 1 : dir === "left" ? -1 : 0, dy = dir === "down" ? 1 : dir === "up" ? -1 : 0;
      return { x: x0 + dx * d, y: y0 + dy * d, dir, quieto: false, d: dist };
    }
    d -= lados[i];
  }
  return { x: cx - rx, y: cy + ry, dir: "down" as Dir, quieto: true, d: 0 };
}

/** La gente de un edificio colocado en el mapa. `w`/`h` son la huella del edificio en metros. */
export function habitantesEdificio(e: { id: string; tipo: string; x: number; y: number }, w: number, h: number, t: number): Habitante[] {
  const gente = GENTE[e.tipo] ?? GENERICO;
  return gente.map((p, i) => {
    const clave = `${e.id}:${i}`;
    // Rodean el edificio por fuera, sin pisarlo: medio metro de margen.
    const q = rodear(clave, e.x, e.y + h * 0.1, w / 2 + 1.5 + i, h / 2 + 1.2 + i * 0.6, t, 1.1 + (hash(clave) % 5) / 10, 3500 + (hash(clave) % 4) * 900);
    return { clave, oficio: p.oficio, x: q.x, y: q.y, dir: q.dir, cuadro: q.quieto ? 0 : Math.floor(q.d / 0.55) % 6, quieto: q.quieto, tarea: q.quieto ? p.tarea : "Caminando por el barrio" };
  });
}

/** Vecinos alrededor de la plaza de un clan: más cuanto más nivel tiene (de 2 a 8). */
export function habitantesPlaza(f: { id: string; x: number; y: number; nivel: number }, radio: number, t: number): Habitante[] {
  const n = Math.min(8, 2 + Math.floor(Math.max(0, f.nivel) / 5));
  const oficios: Oficio[] = ["villager", "child", "elder", "merchant", "guard", "farmer", "bard", "fisherman"];
  const tareas = ["Charlando en la plaza", "Jugando a la pelota", "Contando historias", "Vendiendo en la plaza", "Haciendo la ronda", "Volviendo del campo", "Tocando para los vecinos", "Volviendo del río"];
  const out: Habitante[] = [];
  for (let i = 0; i < n; i++) {
    const clave = `${f.id}:plaza:${i}`;
    const r = radio * (0.35 + (i % 4) * 0.14);
    const q = rodear(clave, f.x, f.y, r, r * 0.7, t, 1 + (i % 3) * 0.25, 4000 + i * 700);
    out.push({ clave, oficio: oficios[i % oficios.length], x: q.x, y: q.y, dir: q.dir, cuadro: q.quieto ? 0 : Math.floor(q.d / 0.55) % 6, quieto: q.quieto, tarea: q.quieto ? tareas[i % tareas.length] : "Paseando" });
  }
  return out;
}
