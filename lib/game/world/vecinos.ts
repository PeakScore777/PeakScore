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
type PathPoint = { x: number; y: number };
type Threat = { id: string; x: number; y: number; state: string };
type World = {
  blocked: (x: number, y: number) => boolean;
  hour: () => number;
  player: { x: number; y: number };
  threats?: () => Threat[];
  alertFighters?: (resident: { x: number; y: number; alertCooldown?: number }, enemyId: string) => void;
  findPath?: (start: PathPoint, goal: PathPoint, isBlocked: (x: number, y: number) => boolean) => PathPoint[];
};

export type Oficio = {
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

export const OFICIOS: Oficio[] = [
  { id: "aurelio", rol: "farmer", nombre: "Don Aurelio", casa: [27, 76], pausa: [3500, 7000],
    puestos: [[30, 63.6, "down"], [33, 63.6, "down"], [36, 63.6, "down"], [30.6, 70.9, "up"], [35, 70.9, "up"], [24.6, 72.6, "left"]],
    saludos: ["¡Buen día! La huerta ya está despierta.", "Ven, mira cómo van las zanahorias.", "Si cuidas la tierra, ella te devuelve el favor."], trabajo: ["Este surco necesita agua antes del mediodía.", "Las zanahorias estarán listas en unos días.", "El maíz crece fuerte cuando el suelo está bien cuidado."] },
  { id: "clara", rol: "merchant", nombre: "Doña Clara", casa: [56.5, 49], pausa: [5000, 11000],
    puestos: [[50.5, 56.8, "up"], [38.2, 57, "up"], [44.6, 54.4, "down"]],
    saludos: ["¡Pase sin afán! Hoy llegaron frutas del puerto.", "¿Busca algo para el camino? Tengo de todo un poquito.", "La mejor mercancía llega temprano."], trabajo: ["Voy a acomodar las guayabas; las más maduras van adelante.", "Hoy llegaron canastos nuevos desde el río.", "No todo lo barato sale bueno; fíjese en la calidad."] },
  { id: "bruno", rol: "blacksmith", nombre: "Bruno el herrero", casa: [52.5, 76], pausa: [4000, 8000],
    puestos: [[46, 74.6, "up"], [49, 73.4, "left"], [52.6, 76.4, "up"]],
    saludos: ["Cuidado con las chispas; la forja está encendida.", "¿Necesita reparar algo? Déjelo conmigo.", "El buen acero exige paciencia."], trabajo: ["Esta hoja necesita un último temple.", "Primero caliento el metal; después lo golpeo con cuidado.", "Un martillazo mal dado puede arruinar horas de trabajo."] },
  { id: "marta", rol: "innkeeper", nombre: "Marta la posadera", casa: [59, 68.6], noche: [6, 23.5], pausa: [4000, 9000],
    puestos: [[59, 69.4, "down"], [61.4, 68.8, "right"], [57, 69.6, "down"]],
    saludos: ["Pase, viajero; hay sopa caliente y un lugar para descansar.", "¿Viene de lejos? Deje el morral junto a la puerta.", "Cuando cae la tarde, siempre queda una cama libre."], trabajo: ["Voy a cambiar las sábanas antes de que llegue la noche.", "La olla necesita otro poco de leña.", "No hay mejor descanso que una comida caliente después del camino."] },
  { id: "lino", rol: "fisherman", nombre: "Lino el pescador", casa: [111, 81.5], pausa: [7000, 14000],
    puestos: [[113, 73.4, "up"], [116.4, 73.6, "up"], [108.6, 74.2, "up"]],
    saludos: ["El río está tranquilo; hoy puede ser un buen día de pesca.", "Mire las corrientes antes de lanzar la red.", "A veces toca esperar más que pescar."], trabajo: ["Creo que vi movimiento junto a las piedras.", "La corriente cambió; voy a probar un poco más arriba.", "Ese bocachico casi se lleva la cuerda."] },
  { id: "pescadora", rol: "fisherman", nombre: "Amparo", casa: [33, 31.5], pausa: [8000, 15000],
    puestos: [[36, 30.6, "up"], [44, 30.8, "up"], [50, 29.6, "up"]],
    saludos: ["La laguna nos da alimento; por eso la cuidamos.", "¿Viste cómo se abren las flores sobre el agua?", "Pesco solo lo necesario. Mañana también habrá que comer."], trabajo: ["Despacio… no quiero espantar a los peces.", "Hoy el agua está clara; se alcanza a ver el fondo.", "Voy a revisar la red antes de que suba la corriente."] },
  { id: "guardia", rol: "guard", nombre: "Guardia Ramón", casa: [44, 47.5], noche: [5, 24], pausa: [2500, 5000],
    puestos: [[44, 46.8, "down"], [44, 66.4, "down"], [33.5, 57.6, "left"], [55, 59.2, "right"]],
    saludos: ["Buenas. Mantenga despejado el camino, por favor.", "Si escucha aullidos desde el bosque, avise de inmediato.", "Mi turno termina al anochecer; hasta entonces vigilo la plaza."], trabajo: ["Voy a revisar el sendero que lleva al puente.", "No he visto movimiento extraño por ahora.", "Un buen guardia observa primero y actúa después."] },
  { id: "nina", rol: "child", nombre: "Luna", casa: [37, 76], pausa: [1500, 3500],
    puestos: [[42, 59.6, "down"], [46.4, 60.6, "right"], [44.6, 63.4, "down"], [40.4, 64.6, "left"], [48.6, 64, "down"]],
    saludos: ["¡Te vi pasar por el puente! ¡Pensé que ibas al bosque!", "¿Jugamos un rato? Conozco un atajo por los árboles.", "Abuelo dice que detrás de las ruinas hay historias olvidadas."], trabajo: ["¡No me alcanzas! Bueno… ¡tal vez sí!", "¡Mira esa mariposa! Lleva un montón de colores.", "Estoy buscando piedritas bonitas para mi colección."] },
  { id: "abuelo", rol: "elder", nombre: "Abuelo Eusebio", casa: [31, 48], pausa: [9000, 16000],
    puestos: [[38.4, 59.2, "down"], [49.6, 59.2, "down"], [35.6, 50.6, "down"]],
    saludos: ["Ven, siéntate un momento. El camino se disfruta sin afán.", "He visto cambiar esta aldea muchas veces, pero el río sigue cantando igual.", "Cada generación deja algo bueno y algo por aprender."], trabajo: ["La tarde está fresca; buen momento para descansar.", "Aún recuerdo quién construyó cada casa de esta calle.", "Los años enseñan a escuchar antes de responder."] },
  { id: "juglar", rol: "bard", nombre: "Ismael el juglar", casa: [59, 68.6], noche: [8, 23], pausa: [6000, 12000],
    puestos: [[45.4, 60.2, "down"], [42.2, 55.6, "down"], [61, 70.4, "down"]],
    saludos: ["¿Le regalo una copla? La compuse anoche junto al río.", "Toda aldea necesita una canción que la recuerde.", "Si conoce un buen verso, ¡compártalo conmigo!"], trabajo: ["♪ El río lleva historias que no caben en un baúl… ♪", "Estoy buscando una melodía para la fiesta del pueblo.", "Un buen ritmo hace más corto cualquier camino."] },
  { id: "sacerdotisa", rol: "priestess", nombre: "Hermana Inés", casa: [47.3, 47.8], pausa: [6000, 12000],
    puestos: [[47.3, 48.6, "down"], [43.6, 51.2, "down"], [50.4, 50.6, "right"]],
    saludos: ["Que encuentres calma en tu camino.", "Las flores del jardín necesitan agua antes del calor.", "La aldea se cuida con pequeños actos de bondad."], trabajo: ["Estas plantas florecen mejor cuando reciben agua temprano.", "Voy a retirar las hojas secas del jardín.", "Un lugar tranquilo también necesita manos que lo cuiden."] },
  { id: "vecina", rol: "villager", nombre: "Rosalba", casa: [70.5, 72], pausa: [4000, 9000],
    puestos: [[72.4, 75.6, "up"], [74, 72, "down"], [68, 74, "left"], [77.6, 74.4, "right"]],
    saludos: ["Bienvenido al caserío. Si necesita algo, pregunte por aquí.", "La fogata reúne a todos cuando baja el sol.", "No hay vecino extraño después de compartir una comida."], trabajo: ["Voy a avivar el fuego antes de que lleguen los demás.", "El sancocho necesita unos minutos más.", "Hay que barrer la entrada; el viento dejó hojas por todas partes."] },
];

export type Vecino = {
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
  saludo: number;
  /** Frase breve sobre el personaje, sin abrir el panel de diálogo. */
  bubble: { text: string; until: number } | null;
  playerNearby: boolean;
  proximoComentario: number;
  /** Reacción de miedo ante enemigos: no ataca, huye y pide ayuda. */
  fleeTarget: PathPoint | null;
  fleeUntil: number;
  fearUntil: number;
  nextThreatCheck: number;
  alertCooldown: number;
  lastThreat: PathPoint | null;
  route: PathPoint[];
  routeGoal: PathPoint | null;
  routeRetryAt: number;
  pathFailures: number;
  retryTargetUntil: number;
  chatAt: number;

};

const SPEED = 46; // px/s, paso tranquilo de aldea
const t = (v: number) => v * TILE;

export class Vecinos {
  readonly list: Vecino[] = [];
  private imgs = new Map<string, HTMLImageElement | "cargando">();
  /** Evita que todos los habitantes hablen encima unos de otros al pasar por la aldea. */
  private nextAmbientAllowed = 0;

  constructor(private manifest: VecinosManifest, private world: World) {
    for (const of of OFICIOS) {
      if (!manifest.vecinos?.[of.rol]) continue;
      const [px, py, dir] = of.puestos[0];
      this.list.push({ of, x: t(px), y: t(py), dir, moving: false, target: null, puesto: 0, until: Math.random() * 3000, frame: 0, frameT: Math.random() * 300, hidden: false, stuck: 0, saludo: 0, bubble: null, playerNearby: false, proximoComentario: 9000 + Math.random() * 9000, fleeTarget: null, fleeUntil: 0, fearUntil: 0, nextThreatCheck: 0, alertCooldown: 0, lastThreat: null, route: [], routeGoal: null, routeRetryAt: 0, pathFailures: 0, retryTargetUntil: 0, chatAt: 0 });
    }
  }

  private awake(of: Oficio, hour: number) {
    const [a, b] = of.noche ?? [6, 19];
    return hour >= a && hour < b;
  }

  update(dt: number, now: number, view: { x: number; y: number; w: number; h: number }) {
    const hour = this.world.hour();
    const p = this.world.player;
    const threats = this.world.threats?.() ?? [];

    for (const v of this.list) {
      if (Math.abs(v.x - view.x) > view.w * 1.4 || Math.abs(v.y - view.y) > view.h * 1.4) continue;

      const threat = this.closestThreat(v, threats);
      if (!v.hidden && now >= v.nextThreatCheck) {
        v.nextThreatCheck = now + 180 + Math.random() * 100;
        if (threat && !v.fleeTarget && now >= v.fearUntil) this.startFlee(v, threat, now);
      }

      // Durante el pánico se interrumpe la rutina: corre hacia una posición
      // alejada, sin atacar a la criatura ni detenerse a trabajar.
      if (!v.hidden && v.fleeTarget) {
        if (!v.target) this.setTarget(v, { ...v.fleeTarget, dir: v.lastThreat ? face(v.fleeTarget, v.lastThreat) : v.dir });
        const arrived = this.walk(v, dt, now, SPEED * 2.25);
        if (arrived || now >= v.fleeUntil) {
          v.fleeTarget = null;
          v.fleeUntil = 0;
          v.target = null;
          v.route = [];
          v.routeGoal = null;
          v.moving = false;
          v.fearUntil = Math.max(v.fearUntil, now + 2200);
          v.bubble = { text: pick(["¡Uf… pensé que me alcanzaba!", "¡Qué susto! No voy a salir de aquí todavía.", "¡Que alguien mantenga esa cosa lejos!"]), until: now + 2600 };
        }
        this.advanceFrame(v, dt);
        continue;
      }

      // Después de huir se queda paralizado un momento, mirando hacia el peligro.
      if (!v.hidden && v.fearUntil > now) {
        v.moving = false;
        v.target = null;
        v.route = [];
        v.routeGoal = null;
        if (v.lastThreat) v.dir = face(v, v.lastThreat);
        this.advanceFrame(v, dt);
        continue;
      }

      const awake = this.awake(v.of, hour);
      if (!awake) {
        if (!v.hidden && now >= v.retryTargetUntil) {
          const home = { x: t(v.of.casa[0]), y: t(v.of.casa[1]), dir: "up" as Dir };
          if (!v.target || Math.hypot(v.target.x - home.x, v.target.y - home.y) > 8) this.setTarget(v, home);
          if (this.walk(v, dt, now)) {
            v.hidden = true;
            v.target = null;
            v.route = [];
            v.routeGoal = null;
          } else if (!v.target) {
            v.until = now + 1200;
          }
        }
      } else {
        if (v.hidden) {
          const door = this.freeDoor(v);
          v.x = door.x;
          v.y = door.y;
          v.hidden = false;
          v.until = now;
        }

        if (v.target) {
          if (this.walk(v, dt, now)) {
            v.until = now + v.of.pausa[0] + Math.random() * (v.of.pausa[1] - v.of.pausa[0]);
          } else if (!v.target) {
            v.until = Math.max(v.until, now + 700);
          }
        } else if (now >= v.until) {
          this.chooseNextPost(v, now);
        }

        // Al entrar en su radio, el habitante suelta un saludo espontáneo.
        // No se abre ningún menú ni hace falta pulsar E.
        const playerDistance = Math.hypot(p.x - v.x, p.y - v.y);
        if (v.bubble && now >= v.bubble.until) v.bubble = null;
        const playerNearby = playerDistance < 136;
        if (playerNearby) {
          if (!v.moving) v.dir = face(v, p);
          if (!v.playerNearby && now >= v.saludo && now >= this.nextAmbientAllowed && v.of.saludos.length) {
            v.playerNearby = true;
            v.saludo = now + 24_000 + Math.random() * 12_000;
            v.bubble = { text: pick(v.of.saludos), until: now + 3600 };
            this.nextAmbientAllowed = now + 1900 + Math.random() * 1100;
          }
        } else {
          v.playerNearby = false;
        }

        // Entre saludos, comenta su oficio cuando el jugador está cerca y tiene un momento libre.
        if (playerDistance < 220 && (playerDistance >= 136 || v.playerNearby) && !v.bubble && !v.moving && now >= v.proximoComentario &&
            now >= this.nextAmbientAllowed && v.of.trabajo.length) {
          v.bubble = { text: pick(v.of.trabajo), until: now + 3200 };
          v.proximoComentario = now + 16_000 + Math.random() * 14_000;
          this.nextAmbientAllowed = now + 1900 + Math.random() * 1100;
        }
      }

      this.advanceFrame(v, dt);
    }
    this.socialize(now);
  }

  private closestThreat(v: Vecino, threats: Threat[]): Threat | null {
    let best: Threat | null = null;
    let bestDistance = Infinity;
    for (const enemy of threats) {
      if (enemy.state === "dead") continue;
      const distance = Math.hypot(enemy.x - v.x, enemy.y - v.y);
      const active = enemy.state === "chase" || enemy.state === "search" || enemy.state === "duel";
      const radius = active ? 245 : 165;
      if (distance <= radius && distance < bestDistance) {
        best = enemy;
        bestDistance = distance;
      }
    }
    return best;
  }

  private startFlee(v: Vecino, threat: Threat, now: number) {
    const away = Math.atan2(v.y - threat.y, v.x - threat.x);
    const offsets = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4, Math.PI];
    const distances = [190, 155, 220, 125];
    let goal: PathPoint | null = null;
    let bestScore = -Infinity;

    for (const distance of distances) {
      for (const offset of offsets) {
        const angle = away + offset;
        const point = { x: v.x + Math.cos(angle) * distance, y: v.y + Math.sin(angle) * distance };
        if (this.world.blocked(point.x, point.y) || this.isCrowded(v, point.x, point.y)) continue;
        const separation = Math.hypot(point.x - threat.x, point.y - threat.y);
        const travelPenalty = Math.abs(offset) * 7 + Math.abs(distance - 190) * 0.08;
        const score = separation - travelPenalty;
        if (score > bestScore) { bestScore = score; goal = point; }
      }
    }

    v.lastThreat = { x: threat.x, y: threat.y };
    v.fearUntil = now + 7000;
    v.alertCooldown = now + 3200;
    v.bubble = {
      text: pick(["¡Auxilio! ¡Una criatura!", "¡Guardias! ¡Ayuda, por favor!", "¡Aléjate de mí!", "¡Socorro! ¡Hay un monstruo!"]),
      until: now + 2200,
    };
    this.world.alertFighters?.(v, threat.id);

    if (goal) {
      v.fleeTarget = goal;
      v.fleeUntil = now + 6500;
      this.setTarget(v, { ...goal, dir: face(goal, threat) });
      v.until = 0;
    } else {
      // Si todos los puntos alrededor están bloqueados, conserva el grito
      // de auxilio y vuelve a intentar buscar salida en el próximo ciclo.
      v.fleeTarget = null;
      v.fleeUntil = 0;
      v.nextThreatCheck = now + 350;
    }
  }

  private advanceFrame(v: Vecino, dt: number) {
    const anim = this.manifest.vecinos![v.of.rol][v.moving ? "walk" : "idle"];
    v.frameT += dt;
    const frameMs = 1000 / Math.max(1, anim.fps);
    while (v.frameT >= frameMs) {
      v.frameT -= frameMs;
      v.frame = (v.frame + 1) % anim.frames;
    }
  }

  private setTarget(v: Vecino, target: { x: number; y: number; dir: Dir }) {
    if (!v.target || Math.hypot(v.target.x - target.x, v.target.y - target.y) > 8) {
      v.route = []; v.routeGoal = null; v.pathFailures = 0; v.stuck = 0;
    }
    v.target = target;
  }

  private chooseNextPost(v: Vecino, now: number) {
    for (let attempt = 0; attempt < v.of.puestos.length; attempt++) {
      const next = (v.puesto + 1 + attempt) % v.of.puestos.length;
      const [px, py, dir] = v.of.puestos[next];
      const target = { x: t(px) + (Math.random() - 0.5) * 8, y: t(py) + (Math.random() - 0.5) * 6, dir };
      if (this.world.blocked(target.x, target.y)) continue;
      this.setTarget(v, target); v.puesto = next; return;
    }
    v.until = now + 1800;
  }

  private freeDoor(v: Vecino) {
    const cx = t(v.of.casa[0]);
    const cy = t(v.of.casa[1]) + 14;
    if (!this.world.blocked(cx, cy)) return { x: cx, y: cy };
    for (let radius = 8; radius <= 48; radius += 8) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        if (!this.world.blocked(x, y)) return { x, y };
      }
    }
    return { x: v.x, y: v.y };
  }

  private isCrowded(v: Vecino, x: number, y: number) {
    return this.list.some((other) => other !== v && !other.hidden && Math.hypot(other.x - x, other.y - y) < 11);
  }

  private requestRoute(v: Vecino, target: PathPoint, now: number) {
    if (!this.world.findPath) return false;
    const path = this.world.findPath({ x: v.x, y: v.y }, target, (x, y) =>
      this.world.blocked(x, y) || this.isCrowded(v, x, y)
    );
    v.route = path; v.routeGoal = { x: target.x, y: target.y };
    v.routeRetryAt = now + (path.length ? 1100 : 550);
    if (path.length) { v.pathFailures = 0; return true; }
    v.pathFailures++;
    return false;
  }

  /** Movimiento por waypoints A*. Nunca salta de posición si se atasca. */
  private walk(v: Vecino, dt: number, now: number, speed = SPEED) {
    const target = v.target;
    if (!target) return false;
    const targetPoint = { x: target.x, y: target.y };
    let goalDistance = Math.hypot(target.x - v.x, target.y - v.y);
    if (goalDistance <= 7 || (!v.route.length && this.world.blocked(target.x, target.y) && goalDistance <= 52)) {
      v.moving = false; v.dir = target.dir; v.target = null; v.route = []; v.routeGoal = null;
      v.frame = 0; v.stuck = 0; v.pathFailures = 0;
      return true;
    }
    if (v.routeGoal && Math.hypot(v.routeGoal.x - target.x, v.routeGoal.y - target.y) > 12) {
      v.route = []; v.routeGoal = null;
    }

    const maxStep = Math.max(0, (speed * dt) / 1000);
    if (v.route.length && Math.hypot(v.route[0].x - v.x, v.route[0].y - v.y) <= Math.max(7, maxStep * 1.8)) v.route.shift();

    let destination = v.route[0] ?? targetPoint;
    let dx = destination.x - v.x;
    let dy = destination.y - v.y;
    let distance = Math.hypot(dx, dy);
    let nx = distance > 0 ? v.x + (dx / distance) * Math.min(distance, maxStep) : v.x;
    let ny = distance > 0 ? v.y + (dy / distance) * Math.min(distance, maxStep) : v.y;
    let canMove = !this.world.blocked(nx, ny) && !this.isCrowded(v, nx, ny);

    if (!canMove && now >= v.routeRetryAt && this.requestRoute(v, targetPoint, now)) {
      destination = v.route[0]; dx = destination.x - v.x; dy = destination.y - v.y;
      distance = Math.hypot(dx, dy);
      nx = distance > 0 ? v.x + (dx / distance) * Math.min(distance, maxStep) : v.x;
      ny = distance > 0 ? v.y + (dy / distance) * Math.min(distance, maxStep) : v.y;
      canMove = !this.world.blocked(nx, ny) && !this.isCrowded(v, nx, ny);
    }

    if (!canMove || maxStep <= 0) {
      v.moving = false; v.stuck += dt;
      if (v.stuck > 1700 && now >= v.routeRetryAt) {
        v.route = []; v.routeGoal = null;
        this.requestRoute(v, targetPoint, now);
      }
      if (v.pathFailures >= 4 && v.stuck > 2600) {
        v.target = null; v.route = []; v.routeGoal = null;
        v.moving = false; v.pathFailures = 0; v.stuck = 0;
        v.retryTargetUntil = now + 4500;
      }
      return false;
    }

    v.x = nx; v.y = ny; v.moving = true; v.stuck = 0; v.pathFailures = 0;
    v.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    if (v.route.length && Math.hypot(v.route[0].x - v.x, v.route[0].y - v.y) <= Math.max(7, maxStep * 1.8)) v.route.shift();

    goalDistance = Math.hypot(target.x - v.x, target.y - v.y);
    if (goalDistance <= 7 || (!v.route.length && this.world.blocked(target.x, target.y) && goalDistance <= 52)) {
      v.moving = false; v.dir = target.dir; v.target = null; v.route = []; v.routeGoal = null; v.frame = 0;
      return true;
    }
    return false;
  }

  private socialize(now: number) {
    // Los habitantes que se encuentran se miran sin abrir una conversación formal.
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.hidden || a.moving || a.target || now < a.chatAt) continue;
      for (let j = i + 1; j < this.list.length; j++) {
        const b = this.list[j];
        if (b.hidden || b.moving || b.target || now < b.chatAt) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > 30) continue;
        a.chatAt = b.chatAt = now + 24_000;
        a.dir = face(a, b);
        b.dir = face(b, a);
        return;
      }
    }
  }

  facePlayer(v: Vecino, player: { x: number; y: number }) {
    if (!v.moving && !v.hidden) v.dir = face(v, player);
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
    const scale = 0.78;
    const width = Math.max(1, Math.round(anim.fw * scale));
    const height = Math.max(1, Math.round(anim.fh * scale));
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath(); g.ellipse(Math.round(v.x), Math.round(v.y), 8.5, 3.2, 0, 0, Math.PI * 2); g.fill();
    if (img) g.drawImage(img, (v.frame % anim.frames) * anim.fw, 0, anim.fw, anim.fh,
      Math.round(v.x - width / 2), Math.round(v.y - height + 3), width, height);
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


function face(a: { x: number; y: number }, b: { x: number; y: number }): Dir {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
}
