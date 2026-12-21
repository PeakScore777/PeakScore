/**
 * Habitantes de El Dorado (personajes de StarterVillage): agricultores, comerciantes,
 * herrero, posadera, pescador, guardia, niños, abuelo, juglar y sacerdotisa.
 *
 * Son vida de aldea, no reemplazan a los NPC principales (Sabio, Cacique, Yuma…), no
 * enseñan materias ni hacen preguntas. Lógica local y determinista: cada uno tiene un
 * oficio con puestos de trabajo, se mueve entre ellos de día, saluda cuando pasas cerca y
 * de noche vuelve a casa y desaparece adentro. Lejos de la cámara se congelan (no gastan CPU).
 * Las imágenes se cargan bajo demanda, la primera vez que el habitante entra en pantalla.
 */
import { TILE } from "./map";

type Dir = "down" | "up" | "left" | "right";
type Anim = { fw: number; fh: number; frames: number; fps: number; dirs: Record<Dir, string> };
export type VecinosManifest = { vecinos?: Record<string, { idle: Anim; walk: Anim }> };
type World = { blocked: (x: number, y: number) => boolean; hour: () => number; player: { x: number; y: number } };

type Oficio = {
  id: string;
  rol: string;
  nombre: string;
  /** Puestos de trabajo (casillas). Va de uno a otro y se queda un rato en cada uno. */
  puestos: [number, number, Dir][];
  /** Puerta de su casa (casilla): de noche entra y no se ve. */
  casa: [number, number];
  /** Cuánto se queda en cada puesto (ms). */
  pausa: [number, number];
  saludos: string[];
  trabajo: string[];
  /** Algunos no duermen temprano (posadera, guardia). */
  noche?: [number, number];
};

const OFICIOS: Oficio[] = [
  { id: "aurelio", rol: "farmer", nombre: "Don Aurelio", casa: [27, 76], pausa: [3500, 7000],
    puestos: [[30, 63.6, "down"], [33, 63.6, "down"], [36, 63.6, "down"], [30.6, 70.9, "up"], [35, 70.9, "up"], [24.6, 72.6, "left"]],
    saludos: ["¡Buen día, aprendiz!", "La tierra da lo que uno le cuida."], trabajo: ["Estas zanahorias ya casi están.", "Hay que desyerbar…", "¡Qué buen maíz este año!"] },
  { id: "clara", rol: "merchant", nombre: "Doña Clara", casa: [56.5, 49], pausa: [5000, 11000],
    puestos: [[50.5, 56.8, "up"], [38.2, 57, "up"], [44.6, 54.4, "down"]],
    saludos: ["¡Frutas frescas!", "Pase, mire sin compromiso."], trabajo: ["¡Mangos, guayabas, granadillas!", "Hoy llegó el pan de la panadería."] },
  { id: "bruno", rol: "blacksmith", nombre: "Bruno el herrero", casa: [52.5, 76], pausa: [4000, 8000],
    puestos: [[46, 74.6, "up"], [49, 73.4, "left"], [52.6, 76.4, "up"]],
    saludos: ["Cuidado con las chispas.", "El hierro se trabaja caliente."], trabajo: ["*clang* *clang*", "Esta hoja necesita más temple."] },
  { id: "marta", rol: "innkeeper", nombre: "Marta la posadera", casa: [59, 68.6], noche: [6, 23.5], pausa: [4000, 9000],
    puestos: [[59, 69.4, "down"], [61.4, 68.8, "right"], [57, 69.6, "down"]],
    saludos: ["Hay sopa caliente en la posada.", "¿Una cama para esta noche?"], trabajo: ["Voy a tender las sábanas.", "¡Se acabó el agua de panela!"] },
  { id: "lino", rol: "fisherman", nombre: "Lino el pescador", casa: [111, 81.5], pausa: [7000, 14000],
    puestos: [[113, 73.4, "up"], [116.4, 73.6, "up"], [108.6, 74.2, "up"]],
    saludos: ["Hoy pican los bocachicos.", "El río está tranquilo."], trabajo: ["…ya casi…", "¡Se me fue otra vez!"] },
  { id: "pescadora", rol: "fisherman", nombre: "Amparo", casa: [33, 31.5], pausa: [8000, 15000],
    puestos: [[36, 30.6, "up"], [44, 30.8, "up"], [50, 29.6, "up"]],
    saludos: ["La laguna es sagrada, se pesca poquito.", "¿Viste los nenúfares?"], trabajo: ["Shh, que se espantan.", "Ese pez era grandísimo."] },
  { id: "guardia", rol: "guard", nombre: "Guardia Ramón", casa: [44, 47.5], noche: [5, 24], pausa: [2500, 5000],
    puestos: [[44, 46.8, "down"], [44, 66.4, "down"], [33.5, 57.6, "left"], [55, 59.2, "right"]],
    saludos: ["Todo en orden.", "Ojo con los lobos del bosque."], trabajo: ["Ronda de vigilancia.", "Nada raro por aquí."] },
  { id: "nina", rol: "child", nombre: "Luna", casa: [37, 76], pausa: [1500, 3500],
    puestos: [[42, 59.6, "down"], [46.4, 60.6, "right"], [44.6, 63.4, "down"], [40.4, 64.6, "left"], [48.6, 64, "down"]],
    saludos: ["¡Juguemos a la lleva!", "¿Tú también estudias para el ICFES?"], trabajo: ["¡No me alcanzas!", "¡Mira, una mariposa!"] },
  { id: "abuelo", rol: "elder", nombre: "Abuelo Eusebio", casa: [31, 48], pausa: [9000, 16000],
    puestos: [[38.4, 59.2, "down"], [49.6, 59.2, "down"], [35.6, 50.6, "down"]],
    saludos: ["En mis tiempos estudiábamos con velas.", "Siéntate un rato, muchacho."], trabajo: ["Qué bonito atardecer.", "Hmm… hmm…"] },
  { id: "juglar", rol: "bard", nombre: "Ismael el juglar", casa: [59, 68.6], noche: [8, 23], pausa: [6000, 12000],
    puestos: [[45.4, 60.2, "down"], [42.2, 55.6, "down"], [61, 70.4, "down"]],
    saludos: ["♪ Allá en El Dorado… ♪", "¿Una canción por un pan?"], trabajo: ["♪ La la laaa ♪", "♪ Bambuco del Sol ♪"] },
  { id: "sacerdotisa", rol: "priestess", nombre: "Hermana Inés", casa: [47.3, 47.8], pausa: [6000, 12000],
    puestos: [[47.3, 48.6, "down"], [43.6, 51.2, "down"], [50.4, 50.6, "right"]],
    saludos: ["Que la luz te acompañe.", "Los jardines están floreciendo."], trabajo: ["Hay que regar las rosas.", "Paz en la aldea."] },
  { id: "vecina", rol: "villager", nombre: "Rosalba", casa: [70.5, 72], pausa: [4000, 9000],
    puestos: [[72.4, 75.6, "up"], [74, 72, "down"], [68, 74, "left"], [77.6, 74.4, "right"]],
    saludos: ["Bienvenido al Caserío del Oriente.", "Aquí todos nos conocemos."], trabajo: ["Voy a avivar la fogata.", "Ya casi está el sancocho."] },
];

type Vecino = {
  of: Oficio;
  x: number; y: number;
  dir: Dir;
  moving: boolean;
  target: { x: number; y: number; dir: Dir } | null;
  puesto: number;
  until: number;
  frame: number; frameT: number;
  hidden: boolean;
  stuck: number;
  bubble: { text: string; until: number } | null;
  saludo: number;
};

const SPEED = 46; // px/s, paso tranquilo de aldea
const t = (v: number) => v * TILE;

export class Vecinos {
  readonly list: Vecino[] = [];
  private imgs = new Map<string, HTMLImageElement | "cargando">();

  constructor(private manifest: VecinosManifest, private world: World) {
    for (const of of OFICIOS) {
      if (!manifest.vecinos?.[of.rol]) continue;
      const [px, py, dir] = of.puestos[0];
      this.list.push({ of, x: t(px), y: t(py), dir, moving: false, target: null, puesto: 0, until: Math.random() * 3000, frame: 0, frameT: Math.random() * 300, hidden: false, stuck: 0, bubble: null, saludo: 0 });
    }
  }

  private awake(of: Oficio, hour: number) {
    const [a, b] = of.noche ?? [6, 19];
    return hour >= a && hour < b;
  }

  update(dt: number, now: number, view: { x: number; y: number; w: number; h: number }) {
    const hour = this.world.hour();
    const p = this.world.player;
    for (const v of this.list) {
      if (Math.abs(v.x - view.x) > view.w * 1.4 || Math.abs(v.y - view.y) > view.h * 1.4) continue;
      const despierto = this.awake(v.of, hour);
      if (!despierto) {
        // De noche: a la casa; al llegar entra (no se dibuja).
        if (!v.hidden) {
          v.target = { x: t(v.of.casa[0]), y: t(v.of.casa[1]), dir: "up" };
          // walk() devuelve true al llegar a la puerta: entra y deja de verse hasta el amanecer.
          if (this.walk(v, dt)) { v.hidden = true; v.target = null; v.bubble = null; }
        }
      } else {
        if (v.hidden) { v.hidden = false; v.x = t(v.of.casa[0]); v.y = t(v.of.casa[1]) + 10; v.until = now; }
        if (v.target) {
          if (this.walk(v, dt) && !v.target) v.until = now + v.of.pausa[0] + Math.random() * (v.of.pausa[1] - v.of.pausa[0]);
        } else if (now >= v.until) {
          v.puesto = (v.puesto + 1 + (Math.random() < 0.3 ? 1 : 0)) % v.of.puestos.length;
          const [px, py, dir] = v.of.puestos[v.puesto];
          v.target = { x: t(px) + (Math.random() - 0.5) * 10, y: t(py) + (Math.random() - 0.5) * 6, dir };
        } else if (!v.bubble && Math.random() < dt / 9000) {
          v.bubble = { text: pick(v.of.trabajo), until: now + 2600 };
        }
        // Saluda cuando pasas cerca (cada tanto, no cada cuadro).
        if (Math.hypot(p.x - v.x, p.y - v.y) < 64 && now > v.saludo) {
          v.saludo = now + 25000;
          v.bubble = { text: pick(v.of.saludos), until: now + 2800 };
          if (!v.moving) v.dir = Math.abs(p.x - v.x) > Math.abs(p.y - v.y) ? (p.x < v.x ? "left" : "right") : p.y < v.y ? "up" : "down";
        }
      }
      if (v.bubble && now > v.bubble.until) v.bubble = null;
      // Cuadro de animación al fps de la hoja.
      const anim = this.manifest.vecinos![v.of.rol][v.moving ? "walk" : "idle"];
      v.frameT += dt;
      const ms = 1000 / anim.fps;
      while (v.frameT >= ms) { v.frameT -= ms; v.frame = (v.frame + 1) % anim.frames; }
    }
  }

  /** Avanza hacia el objetivo. Devuelve true si llegó (y deja target en null). */
  private walk(v: Vecino, dt: number) {
    const tg = v.target!;
    const dx = tg.x - v.x, dy = tg.y - v.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) {
      v.moving = false;
      v.dir = tg.dir;
      v.target = null;
      v.frame = 0;
      return true;
    }
    const step = Math.min(d, (SPEED * dt) / 1000);
    const nx = v.x + (dx / d) * step, ny = v.y + (dy / d) * step;
    let moved = false;
    if (!this.world.blocked(nx, ny)) { v.x = nx; v.y = ny; moved = true; }
    else if (!this.world.blocked(nx, v.y)) { v.x = nx; moved = true; }
    else if (!this.world.blocked(v.x, ny)) { v.y = ny; moved = true; }
    if (!v.moving) v.frame = 0;
    v.moving = true;
    v.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    v.stuck = moved ? 0 : v.stuck + dt;
    if (v.stuck > 1500) {
      // Atascado contra algo: llega "por atajo" (se reubica en su puesto) en vez de quedarse empujando.
      v.stuck = 0;
      v.x = tg.x; v.y = tg.y;
    }
    return false;
  }

  private image(src: string) {
    const got = this.imgs.get(src);
    if (got && got !== "cargando") return got;
    if (!got) {
      this.imgs.set(src, "cargando");
      const img = new Image();
      img.onload = () => this.imgs.set(src, img);
      img.src = src;
    }
    return null;
  }

  draw(g: CanvasRenderingContext2D, v: Vecino) {
    if (v.hidden) return;
    const anim = this.manifest.vecinos![v.of.rol][v.moving ? "walk" : "idle"];
    const img = this.image(anim.dirs[v.dir]);
    // Sombra a los pies.
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.ellipse(Math.round(v.x), Math.round(v.y), 11, 4, 0, 0, Math.PI * 2);
    g.fill();
    if (img) {
      g.drawImage(img, (v.frame % anim.frames) * anim.fw, 0, anim.fw, anim.fh, Math.round(v.x - anim.fw / 2), Math.round(v.y - anim.fh + 4), anim.fw, anim.fh);
    }
  }

  /** Nombre y globo encima (se dibujan después de todo, para que no los tapen techos). */
  drawLabels(g: CanvasRenderingContext2D, v: Vecino) {
    if (v.hidden || !v.bubble) return;
    g.font = "10px ui-monospace, monospace";
    const w = Math.ceil(g.measureText(v.bubble.text).width) + 10;
    const x = Math.round(v.x - w / 2), y = Math.round(v.y - 76);
    g.fillStyle = "rgba(12,16,28,0.88)";
    g.fillRect(x, y, w, 16);
    g.fillStyle = "#fff7da";
    g.fillText(v.bubble.text, x + 5, y + 11);
  }

  nearest(x: number, y: number, max = 40) {
    let best: Vecino | null = null;
    let bd = max;
    for (const v of this.list) {
      if (v.hidden) continue;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
}

function pick<T>(list: T[]) {
  return list[Math.floor(Math.random() * list.length)];
}
