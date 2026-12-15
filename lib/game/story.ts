/**
 * Guion y reparto de "El Dorado: Los Saberes Perdidos" — Zona 1, La Selva.
 *
 * Los datos de la prueba de Ciencias Naturales que dice Tomás salen de la
 * infografía oficial del Icfes (Saber 11): 3 competencias y 4 componentes; el
 * componente biológico cubre homeostasis, herencia y reproducción, relaciones
 * ecológicas, evolución y conservación de la energía.
 */
import { SAGE } from "@/components/avatar/SageWizard";
import type { AttackAnim } from "@/lib/game/sprites";

export type Line = { quien: SpeakerId; texto: string };
export type SpeakerId = "sabio" | "tomas" | "chamana" | "jaguar" | "heroe" | EnemyId;

export type EnemyId = "olvidadizo" | "calavera" | "lobo" | "lobo-alfa" | "jaguar" | "rey-huesos" | "orco" | "minotauro" | "licantropo" | "vampiro" | "zombi" | "esqueleto" | "caudillo" | "diablillo" | "segador" | "lich" | "dracoide" | "demonio" | "troll" | "cerbero" | "reina-lich" | "zarkhul" | "gargola" | "hechicero" | "nigromante" | "forjador";

export type EnemyDef = {
  nombre: string;
  /** Config del avatar (se valida contra el catálogo al cargar). */
  config: unknown;
  /** Si es un personaje del Mercado, se toma su vista previa de shop.json. */
  shopId?: string;
  hp: number;
  atk: number;
  /** Color de la niebla que lo envuelve. */
  niebla: string;
  ataque?: AttackAnim;
  escala?: number;
  frase: string;
};

const base = (pieces: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  v: 1,
  bodyType: "male",
  skin: "body.ulpc.light",
  eyes: "eye.ulpc.red",
  animation: "idle",
  ...extra,
  pieces: { shadow: { id: "shadow" }, ...pieces },
});

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  olvidadizo: {
    nombre: "Olvidadizo",
    config: base({
      body: { id: "body_zombie", variant: "zombie" },
      head: { id: "heads_zombie" },
      clothes: { id: "torso_clothes_shortsleeve", colors: { color_1: "cloth.ulpc.slate" } },
      legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.charcoal" } },
      cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.gray" } },
    }),
    hp: 84,
    atk: 12,
    niebla: "#8b6cff",
    ataque: "slash",
    frase: "¿Qué… estaba… buscando?",
  },
  calavera: {
    nombre: "Calavera de niebla",
    config: base({
      body: { id: "body_skeleton" },
      head: { id: "heads_skeleton" },
      cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.black" } },
      hood: { id: "hat_hood_cloth", colors: { color_1: "cloth.ulpc.black" } },
      weapon: { id: "weapon_polearm_scythe" },
    }),
    hp: 90,
    atk: 14,
    niebla: "#5fd4ff",
    frase: "Todo lo que aprendiste… se va a borrar.",
  },
  lobo: {
    nombre: "Lobo del olvido",
    config: base({
      body: { id: "body" },
      head: { id: "heads_wolf_male" },
      armour: { id: "torso_armour_leather" },
      legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.brown" } },
    }, { skin: "body.ulpc.fur_grey" }),
    hp: 96,
    atk: 15,
    niebla: "#b06cff",
    ataque: "slash",
    frase: "Huelo dudas. Muchas dudas.",
  },
  "lobo-alfa": {
    nombre: "Alfa de la bruma",
    config: base({
      body: { id: "body" },
      head: { id: "heads_wolf_male" },
      armour: { id: "torso_armour_leather" },
      legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.black" } },
      cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.maroon" } },
    }, { bodyType: "muscular", skin: "body.ulpc.fur_black" }),
    hp: 150,
    atk: 18,
    niebla: "#ff5c8a",
    ataque: "slash",
    escala: 1.15,
    frase: "La manada entera olvidó su nombre. Tú serás el siguiente.",
  },
  "rey-huesos": {
    nombre: "Rey de los Huesos",
    config: base({
      body: { id: "body_skeleton" },
      head: { id: "heads_skeleton" },
      cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.maroon" } },
      hat: { id: "hat_formal_crown" },
      weapon: { id: "weapon_polearm_scythe" },
    }),
    hp: 120,
    atk: 15,
    niebla: "#5fd4ff",
    escala: 1.25,
    frase: "Esta cueva guarda todo lo que la aldea olvidó. Y no lo voy a devolver.",
  },
  orco: { nombre: "Orco de la bruma", config: null, shopId: "char:orco", hp: 110, atk: 17, niebla: "#ff8a3a", frase: "¡Los orcos no necesitan libros!" },
  minotauro: { nombre: "Minotauro de la Tatacoa", config: null, shopId: "char:minotauro", hp: 120, atk: 16, niebla: "#ff5a3a", escala: 1.05, frase: "Este desierto es un laberinto. Y tú ya te perdiste." },
  licantropo: { nombre: "Licántropo del páramo", config: null, shopId: "char:licantropo", hp: 104, atk: 16, niebla: "#9ad7ff", frase: "La luna me hizo olvidar quién era. ¿Y a ti?" },
  vampiro: { nombre: "Conde del olvido", config: null, shopId: "char:vampiro", hp: 108, atk: 17, niebla: "#c0306a", frase: "Me alimento de lo que no repasas, querido." },
  zombi: { nombre: "Zombi del pantano", config: null, shopId: "char:zombi", hp: 96, atk: 14, niebla: "#7ad06a", frase: "Ceeerebros… digo… respuestaaas…" },
  esqueleto: { nombre: "Esqueleto guardián", config: null, shopId: "char:esqueleto", hp: 100, atk: 15, niebla: "#e8e0d0", frase: "Tengo todo el tiempo del mundo. Tú no." },

  // ---------------------------------------------------------- Inframundo
  diablillo: {
    nombre: "Diablillo tramposo",
    config: base({
      body: { id: "body" }, head: { id: "heads_goblin" }, horns: { id: "head_horns_curled" },
      wings: { id: "wings_bat" }, tail: { id: "tail_lizard" },
      legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.black" } },
      weapon: { id: "weapon_polearm_trident" },
    }, { skin: "body.ulpc.lavender", eyes: "eye.ulpc.yellow" }),
    hp: 150, atk: 22, niebla: "#ff3a6a", ataque: "thrust",
    frase: "Je je… ¿Seguro que esa era la respuesta? Piénsalo otra vez… o no.",
  },
  segador: {
    nombre: "Segador de almas",
    config: base({
      body: { id: "body_skeleton" }, head: { id: "heads_skeleton" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.black" } },
      cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.black" } },
      hat: { id: "hat_hood_cloth", colors: { color_1: "cloth.ulpc.black" } },
      weapon: { id: "weapon_polearm_scythe" },
    }, { eyes: "eye.ulpc.red" }),
    hp: 165, atk: 24, niebla: "#9a5cff", ataque: "slash",
    frase: "Cada pregunta que fallaste… la tengo anotada.",
  },
  lich: {
    nombre: "Lich del Osario",
    config: base({
      body: { id: "body_skeleton" }, head: { id: "heads_skeleton" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.purple" } },
      cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.purple" } },
      hat: { id: "hat_formal_crown" },
      weapon: { id: "weapon_magic_crystal" },
    }, { eyes: "eye.ulpc.blue" }),
    hp: 150, atk: 27, niebla: "#5affd4", ataque: "spellcast",
    frase: "Estudié mil años. Morí estudiando. Ahora te toca a ti.",
  },
  dracoide: {
    nombre: "Dracoide de lava",
    config: base({
      body: { id: "body" }, head: { id: "heads_lizard_male" },
      wings: { id: "wings_lizard_bat" }, tail: { id: "tail_lizard" },
      armour: { id: "torso_armour_plate" }, legs: { id: "legs_armour" },
      weapon: { id: "weapon_polearm_halberd" },
    }, { skin: "body.ulpc.bright_green", eyes: "eye.ulpc.orange" }),
    hp: 190, atk: 25, niebla: "#ff7a1a", ataque: "thrust", escala: 1.1,
    frase: "Sssss… la lava no perdona y yo tampoco.",
  },
  demonio: {
    nombre: "Demonio del Abismo",
    config: base({
      body: { id: "body" }, head: { id: "heads_wartotaur" }, horns: { id: "head_horns_curled" },
      wings: { id: "wings_bat" }, tail: { id: "tail_lizard" },
      armour: { id: "torso_armour_plate" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      weapon: { id: "weapon_blunt_waraxe" },
    }, { skin: "body.ulpc.black", eyes: "eye.ulpc.red" }),
    hp: 230, atk: 28, niebla: "#ff1a1a", ataque: "slash", escala: 1.2,
    frase: "¿Un aprendiz? Aquí abajo hasta los sabios lloran.",
  },
  troll: {
    nombre: "Troll de ceniza",
    config: base({
      body: { id: "body" }, head: { id: "heads_troll" },
      armour: { id: "torso_armour_leather" }, legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.charcoal" } },
      weapon: { id: "weapon_blunt_mace" },
    }, { skin: "body.ulpc.zombie", eyes: "eye.ulpc.red" }),
    hp: 260, atk: 21, niebla: "#c8a06a", ataque: "slash", escala: 1.25,
    frase: "TROLL NO PIENSA. TROLL APLASTA. ¿TÚ PIENSAS? QUÉ ASCO.",
  },
  cerbero: {
    nombre: "Cerbero, guardián de la Fortaleza",
    config: base({
      body: { id: "body" }, head: { id: "heads_wolf_male" }, horns: { id: "head_horns_backwards" },
      wings: { id: "wings_lizard_bat" }, tail: { id: "tail_wolf" },
      armour: { id: "torso_armour_plate" }, arms: { id: "arms_armour" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      weapon: { id: "weapon_polearm_dragonspear" },
    }, { skin: "body.ulpc.fur_black", eyes: "eye.ulpc.red" }),
    hp: 260, atk: 30, niebla: "#ff3a00", ataque: "thrust", escala: 1.45,
    frase: "Tres cabezas, tres preguntas, cero piedad.",
  },
  "reina-lich": {
    nombre: "Reina Lich Morvanna",
    config: base({
      body: { id: "body_skeleton" }, head: { id: "heads_skeleton" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.red" } },
      cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.black" } },
      wings: { id: "wings_lunar" },
      hat: { id: "hat_formal_crown" },
      weapon: { id: "weapon_magic_gnarled" },
    }, { bodyType: "female", eyes: "eye.ulpc.purple" }),
    hp: 250, atk: 31, niebla: "#c35aff", ataque: "spellcast", escala: 1.35,
    frase: "Te haré la pregunta que nadie ha respondido en mil años.",
  },
  zarkhul: {
    nombre: "Zarkhul, Rey del Abismo",
    config: base({
      body: { id: "body" }, head: { id: "heads_minotaur" }, horns: { id: "head_horns_curled" },
      wings: { id: "wings_bat" }, tail: { id: "tail_lizard" },
      armour: { id: "torso_armour_plate" }, arms: { id: "arms_armour" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      hat: { id: "hat_formal_crown" }, cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.red" } },
      weapon: { id: "weapon_blunt_waraxe" },
    }, { skin: "body.ulpc.black", eyes: "eye.ulpc.yellow" }),
    hp: 300, atk: 34, niebla: "#ff0040", ataque: "slash", escala: 1.6,
    frase: "Yo me comí la Ciudad del Saber. Tú eres un bocado más.",
  },
  gargola: {
    nombre: "Gárgola de obsidiana",
    config: base({
      body: { id: "body" }, head: { id: "heads_alien" }, horns: { id: "head_horns_backwards" },
      wings: { id: "wings_lizard_bat" }, tail: { id: "tail_lizard" },
      legs: { id: "legs_armour" }, weapon: { id: "weapon_blunt_flail" },
    }, { skin: "body.ulpc.zombie", eyes: "eye.ulpc.orange" }),
    hp: 210, atk: 26, niebla: "#ffb03a", ataque: "slash", escala: 1.15,
    frase: "Mil años de piedra. Mil años esperando a alguien que fallara.",
  },
  hechicero: {
    nombre: "Hechicero del Abismo",
    config: base({
      body: { id: "body" }, head: { id: "heads_human_male_gaunt" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.navy" } },
      cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.purple" } },
      mask: { id: "facial_mask_plain" }, hat: { id: "hat_hood_cloth", colors: { color_1: "cloth.ulpc.purple" } },
      weapon: { id: "weapon_magic_diamond" },
    }, { skin: "body.ulpc.lavender", eyes: "eye.ulpc.purple" }),
    hp: 160, atk: 29, niebla: "#a35cff", ataque: "spellcast",
    frase: "Las respuestas cambian de lugar cuando no las miras… ¿o era al revés?",
  },
  nigromante: {
    nombre: "Malakar el Nigromante",
    config: base({
      body: { id: "body_skeleton" }, head: { id: "heads_skeleton" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.black" } },
      cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.green" } },
      wings: { id: "wings_bat" }, hat: { id: "hat_formal_crown" },
      weapon: { id: "weapon_polearm_scythe" },
    }, { eyes: "eye.ulpc.green" }),
    hp: 270, atk: 32, niebla: "#3aff7a", ataque: "slash", escala: 1.4,
    frase: "Cada alma de esta cripta olvidó algo. Tú serás la siguiente.",
  },
  forjador: {
    nombre: "Vorgrim, Señor de la Forja",
    config: base({
      body: { id: "body" }, head: { id: "heads_troll" }, horns: { id: "head_horns_curled" },
      armour: { id: "torso_armour_plate" }, arms: { id: "arms_armour" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      hat: { id: "hat_helmet_horned" }, weapon: { id: "weapon_blunt_waraxe" },
    }, { skin: "body.ulpc.black", eyes: "eye.ulpc.orange" }),
    hp: 320, atk: 30, niebla: "#ff6a00", ataque: "slash", escala: 1.55,
    frase: "Forjo armas con lo que la gente olvida. Hoy forjo una con tu cabeza.",
  },
  caudillo: { nombre: "Caudillo Orco", config: null, shopId: "char:orco", hp: 160, atk: 19, niebla: "#ff4a1a", escala: 1.3, frase: "¡Quemamos la biblioteca de la ciudad! ¿Qué vas a hacer, niño?" },
  jaguar: {
    nombre: "Guerrero jaguar",
    config: null,
    shopId: "char:guerrero-jaguar",
    hp: 230,
    atk: 17,
    niebla: "#ffb43d",
    escala: 1.1,
    frase: "Nadie… cruza… al Saber de la Vida.",
  },
};

export const ENEMY_POOL = { normal: ["olvidadizo", "calavera", "lobo"] as EnemyId[], elite: "lobo-alfa" as EnemyId, guardian: "jaguar" as EnemyId };

/** Personajes que hablan (los del Mercado salen de shop.json). */
export const CAST: Record<"sabio" | "tomas" | "chamana", { nombre: string; config: unknown; shopId?: string }> = {
  sabio: { nombre: "El Sabio", config: SAGE },
  tomas: { nombre: "Tomás, el explorador", config: null, shopId: "char:explorador-ruinas" },
  chamana: { nombre: "Iraca, la chamana", config: null, shopId: "char:chamana-laguna" },
};

export const NAMES: Record<SpeakerId, string> = {
  sabio: CAST.sabio.nombre,
  tomas: CAST.tomas.nombre,
  chamana: CAST.chamana.nombre,
  heroe: "Tú",
  olvidadizo: ENEMIES.olvidadizo.nombre,
  calavera: ENEMIES.calavera.nombre,
  lobo: ENEMIES.lobo.nombre,
  "lobo-alfa": ENEMIES["lobo-alfa"].nombre,
  jaguar: ENEMIES.jaguar.nombre,
  "rey-huesos": ENEMIES["rey-huesos"].nombre,
  orco: ENEMIES.orco.nombre,
  minotauro: ENEMIES.minotauro.nombre,
  licantropo: ENEMIES.licantropo.nombre,
  vampiro: ENEMIES.vampiro.nombre,
  zombi: ENEMIES.zombi.nombre,
  esqueleto: ENEMIES.esqueleto.nombre,
  caudillo: ENEMIES.caudillo.nombre,
  diablillo: ENEMIES["diablillo"].nombre,
  segador: ENEMIES["segador"].nombre,
  lich: ENEMIES["lich"].nombre,
  dracoide: ENEMIES["dracoide"].nombre,
  demonio: ENEMIES["demonio"].nombre,
  troll: ENEMIES["troll"].nombre,
  cerbero: ENEMIES["cerbero"].nombre,
  "reina-lich": ENEMIES["reina-lich"].nombre,
  zarkhul: ENEMIES["zarkhul"].nombre,
  gargola: ENEMIES.gargola.nombre,
  hechicero: ENEMIES.hechicero.nombre,
  nigromante: ENEMIES.nigromante.nombre,
  forjador: ENEMIES.forjador.nombre,
};

const l = (quien: SpeakerId, texto: string): Line => ({ quien, texto });

export const DIALOGUE = {
  prologo: [
    l("sabio", "Por fin llegas. Soy el Sabio, el último que todavía recuerda cómo era la Ciudad del Saber."),
    l("sabio", "Aquí se guardaba todo lo que la gente sabía. Hasta que llegó el Olvido: una niebla que se come el conocimiento."),
    l("sabio", "Lo que quedó son esquirlas, pedacitos de saber regados por la selva. Las criaturas de la niebla las cuidan."),
    l("sabio", "No se vencen con fuerza. Se vencen recordando: cada idea que aciertes es un golpe contra la niebla."),
  ],
  prologoLeccion: [
    l("sabio", "Antes de entrar, toma estas tres esquirlas. Léelas con calma: las vas a necesitar en tu primera pelea."),
  ],
  prologoReglas: [
    l("sabio", "Responde rápido y golpearás más fuerte. Si fallas, te diré por qué, y esa idea volverá a buscarte."),
    l("sabio", "Acierta tres seguidas y se carga tu Destello: el próximo acierto será un golpe enorme."),
    l("sabio", "La selva guarda el Saber de la Vida. Al fondo te espera su guardián. Ve con cuidado."),
  ],
  prologoCorto: [
    l("sabio", "Volviste. La niebla también. Las ideas que más te costaron siguen ahí afuera esperándote."),
  ],
  tomas: [
    l("tomas", "¡Eh, por aquí! Llevo tres días perdido en esta niebla. Soy Tomás, explorador."),
    l("tomas", "Mi brújula no sirve, pero mi cuaderno sí. Anoté lo que dice el Icfes de la prueba de Ciencias Naturales."),
    l("tomas", "Mide tres cosas: que uses lo que sabes, que expliques por qué pasan los fenómenos y que sepas indagar."),
    l("tomas", "La parte de biología pregunta por herencia, homeostasis, relaciones entre seres vivos, evolución y energía. Justo lo de esta selva."),
    l("tomas", "Y un consejo de viejo: en esas preguntas casi nunca basta con un nombre. Te piden explicar qué pasaría si algo cambia."),
    l("tomas", "Toma, encontré esta poción. Yo no la voy a necesitar… espero."),
  ],
  chamana: [
    l("chamana", "Siéntate junto al agua, viajero. La laguna cura a quien viene a aprender."),
    l("chamana", "Un secreto: lo que repasas justo antes de olvidarlo se queda contigo mucho más tiempo."),
    l("chamana", "Repasa conmigo. Cada idea que recuerdes te devolverá fuerzas."),
  ],
  chamanaDespues: [
    l("chamana", "Bien. El guardián no está lejos, y la niebla lo tiene atrapado. No lo odies: él también olvidó quién era."),
  ],
  fuente: [
    l("heroe", "Una fuente de agua clara entre la niebla. Aquí puedo descansar y repasar."),
  ],
  jaguarAntes: [
    l("jaguar", "Nadie… cruza… al Saber de la Vida."),
    l("jaguar", "La niebla me dijo que el conocimiento pesa. Que es mejor olvidar."),
    l("jaguar", "Demuéstrame que entiendes. No que repites."),
  ],
  jaguarMitad: [
    l("jaguar", "¡Basta de nombres! Veamos si sabes usarlos."),
  ],
  jaguarDespues: [
    l("jaguar", "La niebla… se va. Puedo ver otra vez."),
    l("jaguar", "Gracias, aprendiz. Llevaba tanto tiempo olvidando quién era…"),
    l("jaguar", "Río abajo hay otra parte de la ciudad. Allá el Olvido es más fuerte. Cuando estés listo, te espero."),
  ],
  epilogo: [
    l("sabio", "Recuperaste el Saber de la Vida. Las esquirlas que más te costaron volverán en tus próximas partidas: así se vuelven tuyas."),
  ],
  derrota: [
    l("sabio", "La niebla te alcanzó, pero lo que aprendiste no se lo lleva. Descansa y vuelve: las esquirlas siguen aquí."),
  ],
} satisfies Record<string, Line[]>;

/** Fondos de la zona (escenas de El Dorado). */
export const SCENES = {
  camino: "/images/battle-pass/el-dorado-expedition.webp",
  combate: "/images/battle-pass/el-dorado-temple.webp",
  elite: "/images/battle-pass/el-dorado-storm.webp",
  laguna: "/images/battle-pass/el-dorado-lagoon.webp",
  guardian: "/images/battle-pass/el-dorado-sunset.webp",
} as const;
