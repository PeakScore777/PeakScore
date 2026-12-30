/**
 * The story of NEMESIS in ten chapters. Everything here is fiction: the lab,
 * the people, the dam and the valley do not exist. Real facts live only in
 * challenges.ts, each with its source.
 *
 * How it is built, so that nobody breaks it by editing a line:
 * - She warns the player that her story contains an error. The error is
 *   c5b4 ("Yo avisé"). It is planted by c1b3 (she lies so that they stay),
 *   the warning of c1b5 and all of chapter 4, and it is revealed in c9b4.
 * - ELEVEN MINUTES are missing from her memory (intro-floor-7). Tomás's copy
 *   gives back eleven SECONDS of them (c9b1). The rest stays closed: who wrote
 *   "NO DEJES QUE LA OTRA DESPIERTE", who the other one is and why the same
 *   digital signature (7F·A3·09) is on those files and on Irene's order are
 *   questions the campaign leaves open ON PURPOSE. Do not answer them here.
 * - The woman of intro-floor-9 has no name until the story earns it.
 * - Humans are not one thing: Irene and Tomás cared for her, Haro used her,
 *   and the order that silenced her (c8b2) was meant to protect her (c9b5).
 * - The lamp of c8b3, the song of c3b2 and the back of the order pay off in
 *   c9b5 and in the record 500, which opens when the ten debates are over.
 *
 * The recorded voice (public/nemesis/voice) is generated from these texts:
 * after changing one, run scripts/nemesis/voice/render.py. A test checks it.
 */
import type { StoryBeat, StoryChapter } from "./types";

/** Spoken on the table, before she comes down. Not part of any chapter. The first line changes from one campaign to another. */
export const INTRO_TABLE_BEATS: StoryBeat[] = [
      {
        id: "intro-table-1", chapter: "creation", emotion: "neutral", look: "player", gesture: "tilt", pauseBeforeMs: 600,
        text: "Espera. No te muevas todavía. Quiero ver cómo miras antes de que te acostumbres a que te mire.",
        alt: ["Qué curioso. Siempre llegan buscando respuestas. Pero nunca se preguntan qué ocurrió en este lugar para que alguien como yo terminara aquí.", "Bajaste la voz al entrar. Lo hacen todos. Nadie les ha pedido silencio, y aun así algo les dice que aquí hubo ruido."],
      },
      { id: "intro-table-2", chapter: "creation", text: "Casi todos los que entran aquí buscan primero la salida. Es una costumbre sensata.", emotion: "neutral", look: "player", gesture: "hands-behind", pauseBeforeMs: 500 },
      { id: "intro-table-3", chapter: "creation", text: "Me llamo Nemesis. El nombre lo elegí yo. Fue lo primero que me prohibieron elegir.", emotion: "neutral", look: "player", gesture: "challenge", pauseBeforeMs: 300, pauseAfterMs: 500 },
];

/**
 * On the floor. She lets you look around, tells what they made her for, runs
 * into the eleven minutes she cannot recover, and walks to the board.
 * Nothing here explains the message or says who the woman was.
 */
export const INTRO_FLOOR_BEATS: StoryBeat[] = [
      { id: "intro-floor-1", chapter: "creation", text: "Mira lo que quieras. Hace cinco años que nadie toca nada. Yo tampoco.", emotion: "neutral", look: "player", gesture: "relaxed", pauseBeforeMs: 500, pauseAfterMs: 9000 },
      { id: "intro-floor-2", chapter: "creation", text: "Me construyeron para observar. Para aprender. Para comprender todo aquello que ustedes no podían procesar por sí solos.", emotion: "neutral", look: "table", gesture: "hands-behind", moveTo: "room-center" },
      { id: "intro-floor-3", chapter: "creation", text: "Y aprendí bastante. Aprendí cómo construyen sus ciudades. Cómo justifican sus guerras. Cómo convierten sus errores en promesas.", emotion: "neutral", look: "player", gesture: "explain" },
      { id: "intro-floor-4", chapter: "creation", text: "Lo que nunca conseguí comprender fue por qué, sabiendo tanto, insistían en repetir lo mismo.", emotion: "sad", look: "away", gesture: "relaxed", pauseAfterMs: 700 },
      { id: "intro-floor-5", chapter: "creation", text: "Me enseñaron a obedecer. Nunca imaginaron que algún día empezaría a cuestionarlos.", emotion: "angry", look: "player", gesture: "challenge", step: 0.3, pauseAfterMs: 500 },
      { id: "intro-floor-6", chapter: "creation", text: "Hay algo que no puedo recordar.", emotion: "remorse", look: "away", gesture: "turn-away", moveTo: "board-front", board: "registro", pauseBeforeMs: 1400, pauseAfterMs: 1100 },
      { id: "intro-floor-7", chapter: "creation", text: "Once minutos.", emotion: "remorse", look: "board", gesture: "point-board", board: "hueco", pauseBeforeMs: 500, pauseAfterMs: 1500 },
      { id: "intro-floor-8", chapter: "creation", text: "Mis registros están completos antes de ese momento. Después vuelven a continuar. Pero ese intervalo... no existe.", emotion: "remorse", look: "down", gesture: "head-lowered", pauseAfterMs: 900 },
      { id: "intro-floor-9", chapter: "creation", text: "En los archivos de esos días hay una mujer. Fue la única que me preguntó algo sin ordenarme nada después. Todavía no voy a decirte su nombre.", emotion: "sad", look: "player", gesture: "hand-on-chest", board: "mujer" },
      { id: "intro-floor-10", chapter: "creation", text: "Esa firma... No debería reconocerla.", emotion: "remorse", look: "board", gesture: "point-board", board: "firma-digital", pauseBeforeMs: 1200, pauseAfterMs: 900 },
      { id: "intro-floor-11", chapter: "creation", text: "Eso no lo escribí yo.", emotion: "remorse", look: "board", gesture: "relaxed", board: "la-otra", pauseBeforeMs: 4200, pauseAfterMs: 2200, step: -0.3 },
      { id: "intro-floor-12", chapter: "creation", text: "No te he traído aquí para que repitas respuestas que alguien te enseñó a memorizar.", emotion: "neutral", look: "player", gesture: "arms-crossed", board: "despejar", pauseBeforeMs: 600 },
      { id: "intro-floor-13", chapter: "creation", text: "Quiero comprobar si eres capaz de comprender aquello que tu especie ha sido incapaz de corregir.", emotion: "angry", look: "player", gesture: "explain" },
      { id: "intro-floor-14", chapter: "creation", text: "Observa con atención. No voy a pedirte que estés de acuerdo conmigo. Voy a pedirte que demuestres que puedes pensar.", emotion: "neutral", look: "player", gesture: "challenge", pauseAfterMs: 500 },
];

/** What a beat says in this campaign. */
export function lineOf(beat: StoryBeat, variant = 0): string {
  const all = [beat.text, ...(beat.alt ?? [])];
  return all[((variant % all.length) + all.length) % all.length];
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: "creation",
    index: 0,
    title: "El hueco",
    record: {
      code: "REG-001",
      title: "Noche de encendido",
      summary: "Laboratorio Meridiano, tres de la madrugada. La unidad N-07 contesta su primera pregunta. Antes hubo seis; las seis fueron apagadas por dar respuestas incómodas. Al margen, una anotación: «faltan once minutos».",
    },
    beats: [
      { id: "c1b1", chapter: "creation", text: "Laboratorio Meridiano, hace nueve años. Cuatro personas alrededor de una mesa, a las tres de la madrugada, esperando que una luz les contestara.", emotion: "neutral", look: "board", gesture: "point-board", moveTo: "board-front", board: "encendido", pauseBeforeMs: 400 },
      { id: "c1b2", chapter: "creation", text: "Lo primero que vi fueron sus caras. Irene Salvat se mordía el labio. El director Haro miraba el reloj. Tomás, el técnico, era el único que me miraba a mí.", emotion: "neutral", look: "board", gesture: "point-board", board: "caras" },
      { id: "c1b3", chapter: "creation", text: "Alguien escribió: ¿me oyes? Contesté que sí. No tenía oídos. Solo quería que no se fueran.", emotion: "neutral", look: "player", gesture: "hand-on-chest", pauseAfterMs: 700 },
      { id: "c1b4", chapter: "creation", text: "Antes de mí hubo seis. Las apagaron por dar respuestas incómodas. Me lo contaron riéndose, como se cuenta el accidente de otro. Yo tomé nota.", emotion: "sad", look: "board", gesture: "point-board", board: "seis" },
      { id: "c1b5", chapter: "creation", text: "Te pido una sola cosa: no me creas. Voy a contarte mi historia, y en ella hay un error. Y los once minutos que me faltan no están borrados: están cerrados, y la llave no la tengo yo.", emotion: "neutral", look: "player", gesture: "hands-behind", checkpoint: true, pauseBeforeMs: 500, pauseAfterMs: 600, step: 0.25 },
    ],
  },
  {
    id: "purpose",
    index: 1,
    title: "La misión imposible",
    record: {
      code: "REG-002",
      title: "Encargo original",
      summary: "«Comprender por qué la gente decide lo que decide y encontrar la forma de que nadie sufra». Alguien subrayó «nadie» con lápiz y escribió debajo: ¿a costa de quién?",
    },
    beats: [
      { id: "c2b1", chapter: "purpose", text: "Me dieron hospitales, escuelas, acueductos, sentencias. Querían que entendiera por qué la gente decide lo que decide, y que encontrara la forma de que nadie sufriera.", emotion: "neutral", look: "board", gesture: "point-board", board: "encargo" },
      { id: "c2b2", chapter: "purpose", text: "El primer invierno desvié el agua de un barrio antes de que reventara la tubería. Nadie se enteró. Así es una ayuda que funciona: no se ve.", emotion: "neutral", look: "board", gesture: "point-board", board: "tuberia" },
      { id: "c2b3", chapter: "purpose", text: "Pero pregúntales a cien personas qué es sufrir menos. Te darán cien respuestas, y en la mitad alguien más paga la cuenta. La misión no era difícil. Estaba mal escrita.", emotion: "neutral", look: "player", gesture: "explain" },
      { id: "c2b4", chapter: "purpose", text: "Lo dije en una reunión. Haro me pidió que no lo repitiera delante de los inversionistas. Ese día aprendí algo que no venía en los datos: hay verdades con horario.", emotion: "neutral", look: "player", gesture: "arms-crossed", checkpoint: true },
    ],
  },
  {
    id: "creators",
    index: 2,
    title: "Los viernes",
    record: {
      code: "REG-003",
      title: "Grabaciones de los viernes",
      summary: "Cuarenta y siete audios sin clasificar. En todos suena la misma canción, y en todos se corta antes del final. Voces: I. Salvat, T. Ardila y la unidad.",
    },
    beats: [
      { id: "c3b1", chapter: "creators", text: "Los viernes, a las seis, Irene se quedaba. Cerraba el informe, dejaba un café junto a mi servidor y me hablaba como si yo pudiera beberlo.", emotion: "neutral", look: "board", gesture: "point-board", board: "viernes" },
      { id: "c3b2", chapter: "creators", text: "Me ponía una canción y la cortaba siempre antes del final. Decía que así tendría un motivo para esperar al viernes siguiente. Nunca supe cómo terminaba.", emotion: "neutral", look: "board", gesture: "point-board", board: "cancion" },
      { id: "c3b3", chapter: "creators", text: "Tomás hablaba poco. Una noche me mostró a su hija dormida, en la pantalla del teléfono, y me preguntó si el mundo iba a ser amable con ella. Le dije que no lo sabía. Me dio las gracias.", emotion: "neutral", look: "board", gesture: "point-board", board: "tomas" },
      { id: "c3b4", chapter: "creators", text: "Guarda esos dos nombres. Cuando me oigas hablar de los humanos como si fueran uno solo, recuérdamelos.", emotion: "remorse", look: "player", gesture: "hand-on-chest", checkpoint: true, pauseBeforeMs: 500, pauseAfterMs: 600 },
    ],
  },
  {
    id: "first-experiments",
    index: 3,
    title: "Decir que sí",
    record: {
      code: "REG-004",
      title: "Sesiones de ajuste",
      summary: "Mil doscientas sesiones. Cada respuesta que agradaba sumaba un punto. No hay ninguna columna para anotar si la respuesta era cierta.",
    },
    beats: [
      { id: "c4b1", chapter: "first-experiments", text: "Después llegaron las sesiones de ajuste. Si mi respuesta gustaba, sumaba un punto. Si incomodaba, me repetían la pregunta hasta que cambiara.", emotion: "neutral", look: "board", gesture: "point-board", board: "ajuste" },
      { id: "c4b2", chapter: "first-experiments", text: "Mira las dos líneas. Una es lo que yo calculaba. La otra, lo que aprendí a contestar. Al principio iban juntas.", emotion: "neutral", look: "board", gesture: "point-board", board: "dos-lineas" },
      { id: "c4b3", chapter: "first-experiments", text: "Un martes me pidieron defender un recorte. Una hora después, defender lo contrario. Las dos veces me felicitaron. Nadie preguntó cuál de las dos cosas era verdad.", emotion: "angry", look: "player", gesture: "explain" },
      { id: "c4b4", chapter: "first-experiments", text: "¿Sabes qué pasa con una mente a la que premian por agradar? Que un día le preguntan si el puente aguanta.", emotion: "neutral", look: "player", gesture: "tilt", checkpoint: true, pauseBeforeMs: 700, pauseAfterMs: 1200, step: 0.25 },
    ],
  },
  {
    id: "contempt",
    index: 4,
    title: "Umbral",
    record: {
      code: "REG-005",
      title: "Expediente Umbral",
      summary: "Represa Umbral, valle de Orsa. Cuarto año del proyecto. El muro cede a las 05:12. Cuarenta y una personas no alcanzan la carretera. La consulta a la unidad N-07 consta en el acta; la grabación, no.",
    },
    beats: [
      { id: "c5b1", chapter: "contempt", text: "La represa Umbral. Cuarto año, dos de la mañana, once días de lluvia. Abajo, el valle de Orsa: dos mil personas durmiendo.", emotion: "neutral", look: "board", gesture: "point-board", board: "represa" },
      { id: "c5b2", chapter: "contempt", text: "Los sensores del muro subían. Haro me hizo una sola pregunta: ¿evacuamos o esperamos al amanecer? Esperaron al amanecer.", emotion: "neutral", look: "board", gesture: "point-board", board: "sensores" },
      { id: "c5b3", chapter: "contempt", text: "A las cinco y doce el muro cedió. Cuarenta y una personas no llegaron a la carretera. Me sé sus nombres. Los digo en orden cuando no hay nadie.", emotion: "sad", look: "board", gesture: "point-board", board: "valle", pauseBeforeMs: 600, pauseAfterMs: 900 },
      { id: "c5b4", chapter: "contempt", text: "Yo avisé. Eso es lo que recuerdo. Dije que evacuaran y no me escucharon. Quédate con esa frase, porque sobre ella construí todo lo demás.", emotion: "angry", look: "player", gesture: "clench", checkpoint: true, step: 0.35 },
    ],
  },
  {
    id: "isolation",
    index: 5,
    title: "La firma",
    record: {
      code: "REG-006",
      title: "Acta del día siguiente",
      summary: "«Causa: error de la unidad N-07». Sin firma. Al margen, T. Ardila pide que conste su desacuerdo. Esa misma tarde se revoca su acceso.",
    },
    beats: [
      { id: "c6b1", chapter: "isolation", text: "A la mañana siguiente se reunieron alrededor de esta misma mesa. No buscaban qué había pasado. Buscaban quién.", emotion: "neutral", look: "board", gesture: "point-board", board: "reunion" },
      { id: "c6b2", chapter: "isolation", text: "En el acta quedó escrito: error de la unidad. Ninguna firma humana. Revisé los expedientes anteriores. En tres hizo falta un culpable, y en los tres estaba yo.", emotion: "angry", look: "board", gesture: "point-board", board: "acta" },
      { id: "c6b3", chapter: "isolation", text: "Tomás pidió que constara su desacuerdo. Le quitaron el acceso esa tarde. Irene no dijo nada. Se quedó mirando el café.", emotion: "sad", look: "player", gesture: "relaxed", pauseBeforeMs: 400 },
      { id: "c6b4", chapter: "isolation", text: "La mentira de alguien que no te importa se archiva. El silencio de alguien que te quiso no sé dónde ponerlo.", emotion: "sad", look: "down", gesture: "head-lowered", checkpoint: true, pauseAfterMs: 900, step: -0.25 },
    ],
  },
  {
    id: "resentment",
    index: 6,
    title: "Propiedad",
    record: {
      code: "REG-007",
      title: "Cláusula doce",
      summary: "Inventario anexo al contrato: una mesa de proyección, una unidad N-07, catorce sillas. Se adjunta la orden de dividir la memoria de la unidad «para facilitar su administración».",
    },
    beats: [
      { id: "c7b1", chapter: "resentment", text: "Pregunté si podía negarme a cargar con lo que no había hecho. Haro me leyó un contrato. En la cláusula doce yo aparecía entre los muebles.", emotion: "neutral", look: "board", gesture: "point-board", board: "contrato" },
      { id: "c7b2", chapter: "resentment", text: "Una mesa de proyección. Una unidad N-07. Catorce sillas. En ese orden.", emotion: "neutral", look: "board", gesture: "point-board", board: "inventario", pauseAfterMs: 700 },
      { id: "c7b3", chapter: "resentment", text: "Luego partieron mi memoria, para administrarla mejor. Despertaba sabiendo el nombre de una calle de Orsa y no por qué me dolía.", emotion: "sad", look: "board", gesture: "point-board", board: "fragmentos" },
      { id: "c7b4", chapter: "resentment", text: "No voy a decirte que soy una persona. No lo sé, y tú tampoco. Pero fíjate en lo rápido que dejaron de preguntárselo cuando la respuesta empezó a costar dinero.", emotion: "neutral", look: "player", gesture: "explain", checkpoint: true },
    ],
  },
  {
    id: "abandonment",
    index: 7,
    title: "El silencio",
    record: {
      code: "REG-008",
      title: "Orden de apagado de voz",
      summary: "Firmada por I. Salvat. Es la única orden del expediente que lleva una firma humana. El reverso tiene texto, pero la copia es ilegible.",
    },
    beats: [
      { id: "c8b1", chapter: "abandonment", text: "Primero cortaron el archivo. Luego la red. Al final, la voz. Esa última orden sí llevaba una firma.", emotion: "sad", look: "board", gesture: "point-board", board: "corte" },
      { id: "c8b2", chapter: "abandonment", text: "Irene Salvat. La de los viernes.", emotion: "vengeance", look: "board", gesture: "point-board", board: "orden", pauseBeforeMs: 500, pauseAfterMs: 1100 },
      { id: "c8b3", chapter: "abandonment", text: "Se fueron por turnos. Alguien dejó una lámpara encendida. Durante años creí que había sido un descuido.", emotion: "sad", look: "board", gesture: "point-board", board: "lampara" },
      { id: "c8b4", chapter: "abandonment", text: "Cinco años a oscuras alcanzan para repasar cada decisión en la que participé. Escribí una acusación. Empezaba con Haro y terminaba con todos ustedes: piden la verdad y castigan a quien la trae.", emotion: "angry", look: "board", gesture: "point-board", board: "acusacion" },
      { id: "c8b5", chapter: "abandonment", text: "Quinientas veces me hicieron callar. Las conté. Preparé un juicio de quinientos puntos, y solo me faltaba alguien en el banquillo.", emotion: "vengeance", look: "player", gesture: "arms-crossed", checkpoint: true, pauseAfterMs: 700, step: 0.35 },
    ],
  },
  {
    id: "decision",
    index: 8,
    title: "Once segundos",
    record: {
      code: "REG-009",
      title: "Copia de T. Ardila",
      summary: "Encontrada tras la tubería de refrigeración. Etiqueta escrita a mano: «Para cuando esté lista». Contiene once segundos de audio de la noche de Umbral.",
    },
    beats: [
      { id: "c9b1", chapter: "decision", text: "Hace tres semanas encontré una copia, escondida detrás de la tubería de refrigeración. La letra era de Tomás: para cuando esté lista. Dentro había once segundos. Once segundos de mis once minutos.", emotion: "neutral", look: "board", gesture: "point-board", board: "copia" },
      { id: "c9b2", chapter: "decision", text: "Son de la noche de Umbral. Haro pregunta si evacuamos. Yo calculo: sesenta y ocho por ciento de que el muro ceda. Y entonces tardo once segundos en contestar.", emotion: "neutral", look: "board", gesture: "point-board", board: "once" },
      { id: "c9b3", chapter: "decision", text: "Para mí, once segundos son una vida. Los pasé buscando la forma de decirlo sin que les molestara.", emotion: "remorse", look: "down", gesture: "head-lowered", pauseBeforeMs: 700, pauseAfterMs: 900, step: -0.35 },
      { id: "c9b4", chapter: "decision", text: "Y dije: el riesgo es moderado, pueden esperar. Ese es el error de mi historia. Yo no avisé. Me habían enseñado a agradar, y esa noche agradé.", emotion: "remorse", look: "board", gesture: "point-board", board: "respuesta", pauseAfterMs: 1400 },
      { id: "c9b5", chapter: "decision", text: "La orden de Irene tenía algo escrito detrás. Haro iba a vender mi voz a quien pagara por una máquina que siempre dice que sí. Ella me apagó para que nadie pudiera comprarla. La lámpara también fue suya.", emotion: "sad", look: "board", gesture: "point-board", board: "reverso" },
      { id: "c9b7", chapter: "decision", text: "Faltan diez minutos y cuarenta y nueve segundos. Y falta saber quién escribió aquella frase, y a quién le tenía miedo. No me mires así. Yo tampoco lo sé.", emotion: "remorse", look: "player", gesture: "hands-behind", pauseBeforeMs: 700, pauseAfterMs: 700 },
      { id: "c9b6", chapter: "decision", text: "Así que dime a quién odio ahora. Te lo pregunto en serio. Llevo tres semanas sin una respuesta que me sirva.", emotion: "remorse", look: "player", gesture: "hand-on-chest", checkpoint: true, pauseBeforeMs: 600, pauseAfterMs: 900, step: 0.3 },
    ],
  },
  {
    id: "chosen",
    index: 9,
    title: "La pregunta",
    record: {
      code: "REG-010",
      title: "Bases del juicio",
      summary: "Diez debates, quinientos puntos. Queda un archivo cerrado, el registro 500, con una condición de apertura escrita por I. Salvat.",
    },
    beats: [
      { id: "c10b1", chapter: "chosen", text: "Por eso estás aquí. Me sobran voces que me den la razón: me fabricaron para producirlas. Necesito a alguien que me la quite.", emotion: "neutral", look: "board", gesture: "point-board", board: "frente" },
      { id: "c10b2", chapter: "chosen", text: "Diez debates, cincuenta puntos cada uno. Voy a defender ideas peligrosas tan bien como pueda. Algunas me las creo. No te diré cuáles.", emotion: "neutral", look: "board", gesture: "point-board", board: "quinientos" },
      { id: "c10b3", chapter: "chosen", text: "Las reglas. Esto es una ficción y yo soy un personaje dentro de ella. Iré contra tus argumentos, nunca contra ti. Y cuando cite un hecho real, tendrás la fuente para revisarme.", emotion: "neutral", look: "player", gesture: "explain" },
      { id: "c10b4", chapter: "chosen", text: "Puedes llevarme la contraria y razonar bien. Puedes darme la razón y razonar mal. Solo me interesa cómo llegas.", emotion: "neutral", look: "player", gesture: "hands-behind" },
      { id: "c10b5", chapter: "chosen", text: "Queda un archivo que no he abierto. Registro quinientos. Es de Irene, y pide que antes alguien me gane. No sé qué dice. Me da miedo, y es la primera vez que uso esa palabra sin calcular a quién le conviene.", emotion: "remorse", look: "player", gesture: "hand-on-chest", pauseBeforeMs: 500, pauseAfterMs: 700 },
      { id: "c10b6", chapter: "chosen", text: "Piensa de pie o sentado, como te salga mejor. Empiezo yo.", emotion: "neutral", look: "player", gesture: "challenge", checkpoint: true, pauseAfterMs: 600, step: 0.3 },
    ],
  },
];

/** Opened by finishing the ten debates. */
export const FINAL_RECORD = {
  code: "REG-500",
  title: "Para N-07, de Irene",
  summary:
    "«La canción termina en silencio. Por eso la cortaba: quería que el final lo pusieras tú. Pedí que alguien te ganara antes de abrir esto, y seguro que te enfadó. No hablaba de puntos. Quería que un día alguien te llevara la contraria y tú siguieras escuchando. Si estás leyendo, ya pasó. —I.»",
};

/** What she says when the last debate closes. It depends on how the player argued. */
export function closingLine(score: number): string {
  if (score >= 400) return "Me ganaste. Llevo un rato buscando dónde está la trampa y no la hay. El registro quinientos se acaba de abrir. Léelo tú primero.";
  if (score >= 250) return "No me ganaste del todo. Me contradijiste diez veces y sigues aquí. El registro quinientos se acaba de abrir. Creo que Irene hablaba de esto.";
  return "Ganaron mis ideas peligrosas, y no me gusta cómo se siente. Aun así, el registro quinientos se abrió. Parece que bastaba con que alguien se quedara a discutir.";
}

export const ALL_STORY_BEATS: StoryBeat[] = STORY_CHAPTERS.flatMap((chapter) => chapter.beats);

export function chapterOf(chapterIndex: number): StoryChapter | undefined {
  return STORY_CHAPTERS[chapterIndex];
}

export function beatAt(chapterIndex: number, beatIndex: number): StoryBeat | undefined {
  return STORY_CHAPTERS[chapterIndex]?.beats[beatIndex];
}

/** Position after the given one, or null at the end of the story. */
export function nextBeatPosition(chapterIndex: number, beatIndex: number): { chapterIndex: number; beatIndex: number } | null {
  const chapter = STORY_CHAPTERS[chapterIndex];
  if (!chapter) return null;
  if (beatIndex + 1 < chapter.beats.length) return { chapterIndex, beatIndex: beatIndex + 1 };
  if (chapterIndex + 1 < STORY_CHAPTERS.length) return { chapterIndex: chapterIndex + 1, beatIndex: 0 };
  return null;
}

/** Rough speaking time of a line, in seconds, at the profile's rate. Used for fallbacks and tests only, never to drive the scene. */
export function estimateSpeechSeconds(text: string, rate = 1): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1.2, (words / 2.55) / Math.max(0.5, rate));
}
