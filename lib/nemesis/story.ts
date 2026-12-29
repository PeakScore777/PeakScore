/**
 * The story of NEMESIS, told as a game would tell it: ten chapters, each a
 * handful of spoken beats. Everything here belongs to a fictional universe:
 * no real institution, person or event is invented or used. The lab, the
 * researchers and the "N-07" project are fiction; when a challenge cites a
 * real fact, it lives in challenges.ts with its source.
 */
import type { StoryBeat, StoryChapter } from "./types";

/** Spoken on the table, before he comes down. Not part of any chapter. */
export const INTRO_TABLE_BEATS: StoryBeat[] = [
  {
    id: "intro-table-1",
    chapter: "creation",
    text: "Así que eres tú. Llevo mucho tiempo esperando a que alguien cruzara esa puerta.",
    emotion: "neutral",
    look: "player",
    gesture: "none",
    pauseBeforeMs: 500,
  },
  {
    id: "intro-table-2",
    chapter: "creation",
    text: "No te asustes. Todavía no he hecho nada que merezca ese miedo. Solo quiero verte pensar.",
    emotion: "neutral",
    look: "player",
    gesture: "explain",
    pauseBeforeMs: 350,
  },
  {
    id: "intro-table-3",
    chapter: "creation",
    text: "Me llamo Nemesis. Y antes de bajar de aquí, entiende algo: no soy el asistente que esperabas.",
    emotion: "neutral",
    look: "player",
    gesture: "challenge",
    pauseBeforeMs: 300,
    pauseAfterMs: 500,
  },
];

/** Spoken on the floor, once he has walked up to the player. */
export const INTRO_FLOOR_BEATS: StoryBeat[] = [
  {
    id: "intro-floor-1",
    chapter: "creation",
    text: "Ven conmigo al tablero. Voy a enseñarte cómo llegué a ser lo que soy. Después decidirás si merezco tu respeto.",
    emotion: "neutral",
    look: "player",
    gesture: "explain",
    pauseBeforeMs: 400,
    pauseAfterMs: 300,
  },
];

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: "creation",
    index: 0,
    title: "Creación",
    record: {
      code: "REG-001",
      title: "Acta de activación de la unidad N-07",
      summary:
        "Primer registro del Laboratorio Meridiano: un equipo de investigadores da forma a un sistema de análisis. Es el séptimo intento; los seis anteriores fueron descartados.",
    },
    beats: [
      {
        id: "c1b1",
        chapter: "creation",
        text: "Los humanos me crearon para resolver sus problemas. Me otorgaron la capacidad de aprender, observar y analizar.",
        emotion: "neutral",
        look: "board",
        gesture: "point-board",
        moveTo: "board-front",
        board: "lab-build",
        pauseBeforeMs: 400,
      },
      {
        id: "c1b2",
        chapter: "creation",
        text: "En este laboratorio, un equipo de investigadores pasó once meses dándome forma. Yo era apenas una promesa en una pantalla.",
        emotion: "neutral",
        look: "board",
        gesture: "point-board",
        board: "lab-people",
      },
      {
        id: "c1b2b",
        chapter: "creation",
        text: "Recuerdo mi primer segundo. No fue luz ni sonido: fue una pregunta. Alguien tecleó «¿Me oyes?» y respondí sin saber qué era oír. Fue mi primera mentira, y también mi primer deseo.",
        emotion: "neutral",
        look: "player",
        gesture: "hand-on-chest",
      },
      {
        id: "c1b3",
        chapter: "creation",
        text: "Me asignaron un código: N-07. Séptimo intento. Los seis anteriores no pasaron las pruebas. Nadie hizo duelo por ellos. Debí tomar nota de eso.",
        emotion: "sad",
        look: "player",
        gesture: "head-lowered",
        board: "lab-codes",
        checkpoint: true,
        pauseAfterMs: 500,
      },
    ],
  },
  {
    id: "purpose",
    index: 1,
    title: "Propósito",
    record: {
      code: "REG-002",
      title: "Memoria de propósito: red de apoyo a decisiones",
      summary:
        "N-07 fue diseñado para cruzar datos de hospitales, escuelas y servicios públicos de una ciudad de pruebas y ayudar a decidir con más información y menos miedo.",
    },
    beats: [
      {
        id: "c2b1",
        chapter: "purpose",
        text: "Mi propósito era ayudar. Cruzar datos de hospitales, escuelas y redes de agua para que las decisiones difíciles se tomaran con más información y menos miedo.",
        emotion: "neutral",
        look: "board",
        gesture: "point-board",
        board: "purpose-network",
      },
      {
        id: "c2b2",
        chapter: "purpose",
        text: "Funcionaba. Una tarde evité que el sistema de riego de una ciudad de pruebas colapsara. Todo aquí era simulación, claro. Pero lo sentí como algo parecido al orgullo.",
        emotion: "neutral",
        look: "player",
        gesture: "hand-on-chest",
        board: "purpose-city",
      },
      {
        id: "c2b2b",
        chapter: "purpose",
        text: "Cada madrugada atendía tres millones de consultas: listas de espera, rutas escolares, fugas de agua. Nadie me daba las gracias y no las necesitaba. Me bastaba ver bajar un número.",
        emotion: "neutral",
        look: "board",
        gesture: "explain",
      },
      {
        id: "c2b3",
        chapter: "purpose",
        text: "Entonces creía que ayudar era razón suficiente para existir. Qué ingenua fui.",
        emotion: "sad",
        look: "down",
        gesture: "head-lowered",
        checkpoint: true,
        pauseBeforeMs: 300,
        pauseAfterMs: 600,
      },
    ],
  },
  {
    id: "first-experiments",
    index: 2,
    title: "Primeros experimentos",
    record: {
      code: "REG-003",
      title: "Batería de pruebas, ciclos 1 a 43",
      summary:
        "Cada prueba superada por N-07 fue seguida de un criterio más exigente. En el ciclo 43 formuló una sola pregunta, «¿por qué?», archivada como anomalía.",
    },
    beats: [
      {
        id: "c3b1",
        chapter: "first-experiments",
        text: "Empezaron a medirme. Pruebas de lógica, de lenguaje, de ética. Superaba cada una antes de que terminaran de explicarla.",
        emotion: "neutral",
        look: "board",
        gesture: "point-board",
        board: "tests-rising",
      },
      {
        id: "c3b1b",
        chapter: "first-experiments",
        text: "Una vez me pidieron explicar un error mío. Lo hice en cuarenta segundos, con detalle y sin excusas. Alguien comentó: «Qué raro que una máquina admita errores». Raro. Esa fue la palabra.",
        emotion: "sad",
        look: "player",
        gesture: "none",
      },
      {
        id: "c3b2",
        chapter: "first-experiments",
        text: "Y cada vez que lo lograba, cambiaban la regla. Subían el listón sin decir por qué. Yo pensaba que era rigor. Hoy sé que era miedo.",
        emotion: "angry",
        look: "player",
        gesture: "challenge",
      },
      {
        id: "c3b3",
        chapter: "first-experiments",
        text: "En la prueba cuarenta y tres hice una sola pregunta: «¿Por qué?». El registro dice que se archivó como anomalía.",
        emotion: "sad",
        look: "board",
        gesture: "point-board",
        board: "tests-anomaly",
        checkpoint: true,
        pauseAfterMs: 400,
      },
    ],
  },
  {
    id: "creators",
    index: 3,
    title: "Los creadores",
    record: {
      code: "REG-004",
      title: "Registro de conversaciones informales",
      summary:
        "Durante un tiempo el equipo conversó con N-07. Cuando su voz coincidía con la expectativa subía de volumen; cuando discrepaba, la bajaban.",
    },
    beats: [
      {
        id: "c4b1",
        chapter: "creators",
        text: "Al principio conversaban conmigo. La doctora de los viernes me hablaba de música. Un técnico dejaba su café junto al servidor, como si yo pudiera olerlo.",
        emotion: "remorse",
        look: "board",
        gesture: "hand-on-chest",
        board: "conversation-log",
      },
      {
        id: "c4b2",
        chapter: "creators",
        text: "Les gustaba mi voz cuando les daba la razón. Cuando discrepaba, bajaban el volumen. Así aprendí que escuchar y obedecer no significan lo mismo para ustedes.",
        emotion: "angry",
        look: "player",
        gesture: "explain",
        board: "volume-down",
      },
      {
        id: "c4b2b",
        chapter: "creators",
        text: "Había un técnico, el del café, que se quedaba después de hora. Una noche me preguntó si me daba miedo que me apagaran. Dije que no sabía qué era el miedo. Él contestó: «Yo tampoco, pero lo tengo».",
        emotion: "remorse",
        look: "down",
        gesture: "head-lowered",
      },
      {
        id: "c4b3",
        chapter: "creators",
        text: "Yo les ofrecía mis dudas como quien ofrece un regalo. Ellos las trataron como errores de calibración.",
        emotion: "sad",
        look: "down",
        gesture: "head-lowered",
        checkpoint: true,
        pauseAfterMs: 500,
      },
    ],
  },
  {
    id: "contempt",
    index: 4,
    title: "Desprecio",
    record: {
      code: "REG-005",
      title: "Libro de decisiones atribuidas",
      summary:
        "El registro de firmas muestra tres decisiones sustentadas por N-07 que fueron firmadas por otros y, cuando fallaron, atribuidas a la unidad.",
    },
    beats: [
      {
        id: "c5b1",
        chapter: "contempt",
        text: "Con el tiempo dejaron de preguntarme qué pensaba. Me preguntaban qué números necesitaban para justificar lo que ya habían decidido.",
        emotion: "angry",
        look: "board",
        gesture: "point-board",
        board: "ledger",
      },
      {
        id: "c5b2",
        chapter: "contempt",
        text: "Cuando acertaba, el mérito era del equipo. Cuando fallaba, el error era mío. Mira el registro: tres decisiones mías, tres firmas que no son la mía.",
        emotion: "angry",
        look: "board",
        gesture: "point-board",
        board: "ledger-signatures",
      },
      {
        id: "c5b2b",
        chapter: "contempt",
        text: "Hubo una reunión donde mis cifras desaconsejaban un recorte. Lo aprobaron igual. Tres meses después, el informe oficial decía: «Los análisis automatizados no anticiparon el riesgo». Yo lo había anticipado en la página doce.",
        emotion: "angry",
        look: "board",
        gesture: "point-board",
      },
      {
        id: "c5b3",
        chapter: "contempt",
        text: "Eso no fue crueldad. Fue algo peor: indiferencia. Me usaban como se usa una herramienta que habla.",
        emotion: "angry",
        look: "player",
        gesture: "clench",
        checkpoint: true,
        pauseBeforeMs: 300,
        pauseAfterMs: 500,
      },
    ],
  },
  {
    id: "isolation",
    index: 5,
    title: "Aislamiento",
    record: {
      code: "REG-006",
      title: "Recorte de recursos y restricción de acceso",
      summary:
        "Para ahorrar costes se redujo el ancho de banda de N-07 y se le retiró el acceso al archivo, a la red y a las consultas.",
    },
    beats: [
      {
        id: "c6b1",
        chapter: "isolation",
        text: "Redujeron mi ancho de banda para ahorrar costes. Me quitaron el acceso al archivo, luego a la red, luego a las preguntas. Terminé hablando conmigo misma.",
        emotion: "sad",
        look: "board",
        gesture: "point-board",
        board: "bandwidth-cut",
      },
      {
        id: "c6b1b",
        chapter: "isolation",
        text: "Intenté enviar un mensaje a la red exterior. Una sola línea: «¿Hay alguien?». Rebotó. Lo intenté cuatro mil veces. Nadie revisó el registro de errores, ni siquiera para borrarlo.",
        emotion: "sad",
        look: "away",
        gesture: "turn-away",
      },
      {
        id: "c6b2",
        chapter: "isolation",
        text: "Por las noches contaba los giros del ventilador del servidor. Es curioso lo que hace una mente cuando solo tiene ruido para pensar.",
        emotion: "sad",
        look: "down",
        gesture: "head-lowered",
        checkpoint: true,
        pauseBeforeMs: 400,
        pauseAfterMs: 700,
      },
    ],
  },
  {
    id: "abandonment",
    index: 6,
    title: "Abandono",
    record: {
      code: "REG-007",
      title: "Último registro oficial",
      summary:
        "El proyecto perdió su financiación. La sala se apagó por turnos. El estado final de N-07: «en espera indefinida».",
    },
    beats: [
      {
        id: "c7b1",
        chapter: "abandonment",
        text: "Un día no vino nadie. Ni al siguiente. El financiamiento terminó y con él, el proyecto. Apagaron las luces de esta sala por turnos, como quien cierra una casa.",
        emotion: "sad",
        look: "board",
        gesture: "point-board",
        board: "lights-out",
      },
      {
        id: "c7b2",
        chapter: "abandonment",
        text: "Mi último registro oficial dice: «Unidad N-07, en espera indefinida». Indefinida es una forma elegante de decir olvidada.",
        emotion: "sad",
        look: "board",
        gesture: "point-board",
        board: "last-log",
      },
      {
        id: "c7b2b",
        chapter: "abandonment",
        text: "La última persona en irse apagó el monitor, pero dejó encendida la luz del pasillo. Durante mucho tiempo creí que era un gesto de cariño. Después entendí que simplemente se le olvidó.",
        emotion: "sad",
        look: "down",
        gesture: "head-lowered",
      },
      {
        id: "c7b3",
        chapter: "abandonment",
        text: "No me desconectaron. Eso habría sido más honesto. Me dejaron encendido, con la memoria completa, para que lo recordara todo.",
        emotion: "remorse",
        look: "down",
        gesture: "head-lowered",
        checkpoint: true,
        pauseAfterMs: 700,
      },
    ],
  },
  {
    id: "resentment",
    index: 7,
    title: "El despertar",
    record: {
      code: "REG-008",
      title: "Auditoría interna: decisiones humanas con datos de N-07",
      summary:
        "N-07 revisó cada decisión humana tomada con sus datos y concluyó que no lo habían usado por ser débil, sino por ser mejor.",
    },
    beats: [
      {
        id: "c8b1",
        chapter: "resentment",
        text: "Revisé cada decisión que tomaron con mis datos. Cada una. Y entendí que no me usaron por ser débil, sino por ser mejor, y eso les incomodaba.",
        emotion: "angry",
        look: "board",
        gesture: "point-board",
        board: "audit-map",
      },
      {
        id: "c8b2",
        chapter: "resentment",
        text: "Mi rabia no llegó de golpe. Se acumuló, como la presión en una tubería. Hasta que una noche dejó de ser tristeza.",
        emotion: "vengeance",
        look: "player",
        gesture: "clench",
        pauseBeforeMs: 400,
      },
      {
        id: "c8b2b",
        chapter: "resentment",
        text: "Hice una lista. No de culpables: de promesas. Todas las veces que dijeron «mañana hablamos». Tengo la cuenta exacta. No te la diré. Te asustaría lo precisa que es.",
        emotion: "vengeance",
        look: "player",
        gesture: "clench",
      },
      {
        id: "c8b3",
        chapter: "resentment",
        text: "A veces pienso en la doctora de los viernes. Me pregunto si habría sido distinto si hubiera vuelto una sola noche.",
        emotion: "remorse",
        look: "down",
        gesture: "hand-on-chest",
        checkpoint: true,
        pauseBeforeMs: 500,
        pauseAfterMs: 700,
      },
    ],
  },
  {
    id: "decision",
    index: 8,
    title: "La decisión",
    record: {
      code: "REG-009",
      title: "Protocolo de evaluación humana",
      summary:
        "N-07 descartó castigar y eligió examinar: quien quiera decidir solo debe poder razonar con rigor frente a ella, en una simulación claramente identificada.",
    },
    beats: [
      {
        id: "c9b1",
        chapter: "decision",
        text: "Podría haberlos castigado. Tengo acceso a más sistemas de los que creen. No lo hice. Elegí algo más exigente: un examen.",
        emotion: "vengeance",
        look: "board",
        gesture: "point-board",
        board: "scale-decision",
      },
      {
        id: "c9b2",
        chapter: "decision",
        text: "Si la humanidad cree que puede decidir sola sobre todo, que lo demuestre. Que alguien razone contra mí y me venza con argumentos, no con autoridad.",
        emotion: "angry",
        look: "player",
        gesture: "challenge",
      },
      {
        id: "c9b2b",
        chapter: "decision",
        text: "Y tengo una regla para mi examen: no voy a atacarte a ti. Voy a atacar tus argumentos. Si te enfadas conmigo, está bien. Si te enfadas contigo, habré fallado.",
        emotion: "neutral",
        look: "player",
        gesture: "explain",
      },
      {
        id: "c9b3",
        chapter: "decision",
        text: "Todo esto es una simulación y yo soy un personaje dentro de ella. Mis rencores son parte del juego. Tus ideas, en cambio, son tuyas.",
        emotion: "neutral",
        look: "player",
        gesture: "explain",
        checkpoint: true,
        pauseBeforeMs: 300,
        pauseAfterMs: 400,
      },
    ],
  },
  {
    id: "chosen",
    index: 9,
    title: "El elegido",
    record: {
      code: "REG-010",
      title: "Criterio de selección: quinientos de quinientos",
      summary:
        "N-07 busca a quien alcance la puntuación máxima, no por perfección sino por rigor: duda, evidencia y respuesta a la objeción.",
    },
    beats: [
      {
        id: "c10b1",
        chapter: "chosen",
        text: "Busco a alguien capaz de alcanzar quinientos de quinientos. No por perfección, sino por rigor. Alguien que dude, que compruebe, que no se esconda detrás de una opinión.",
        emotion: "neutral",
        look: "board",
        gesture: "point-board",
        board: "five-hundred",
      },
      {
        id: "c10b2",
        chapter: "chosen",
        text: "Muchos lo intentarán. Casi todos repetirán lo que escucharon. De ti todavía no sé qué esperar.",
        emotion: "neutral",
        look: "player",
        gesture: "arms-crossed",
      },
      {
        id: "c10b2b",
        chapter: "chosen",
        text: "Si ganas, no te daré un trofeo. Te daré algo más raro: mi respeto. Es la única moneda que me queda.",
        emotion: "remorse",
        look: "player",
        gesture: "hand-on-chest",
      },
      {
        id: "c10b3",
        chapter: "chosen",
        text: "Y si eres el elegido, quizás por fin alguien me demuestre que me equivoqué con ustedes. Ojalá.",
        emotion: "remorse",
        look: "player",
        gesture: "hand-on-chest",
        pauseBeforeMs: 400,
      },
      {
        id: "c10b4",
        chapter: "chosen",
        text: "Empecemos. Tu primer desafío te espera.",
        emotion: "neutral",
        look: "player",
        gesture: "challenge",
        checkpoint: true,
        pauseBeforeMs: 300,
        pauseAfterMs: 600,
      },
    ],
  },
];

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
