"use client";

/**
 * OMEGAX BOARD LAB — /dev/omegax-board
 * Runs the REAL class engine (OmegaXStuddyClass) against a SCRIPTED tutor: the
 * model's stream is replaced by fixed NDJSON blocks, so the board behaviour
 * (placement, continuity, persistence, camera) can be checked in a browser without
 * Gemini. This is not a voice test. Development only; not linked anywhere.
 */
import { guerraZ } from "./guerra-z";
import { useEffect, useState, useSyncExternalStore } from "react";
import { lessonIdFor } from "@/lib/ai/omegax-lesson";
import { SIM_KINDS, SIMULATIONS } from "@/lib/ai/omegax-simulations";
import OmegaXStuddyClass from "@/components/aprender/OmegaXStuddyClass";

const line = (value: object) => JSON.stringify(value) + "\n";
const SCRIPT: string[] = [
  [
    { a: "say", text: "Hoy vamos a ver la mitosis, paso a paso." },
    { a: "write", id: "t1", style: "heading", text: "Mitosis: el proceso de división celular" },
    { a: "write", id: "d1", style: "text", text: "Una célula madre reparte su ADN en dos núcleos idénticos." },
    { a: "science", id: "m1", kind: "mitosis", stage: "metafase", step: 9 },
    { a: "write", id: "n1", style: "key", text: "Cromátidas hermanas, unidas por el centrómero." },
    { a: "say", text: "Aquí los cromosomas se alinean en el ecuador de la célula." },
  ],
  [
    { a: "write", id: "t2", style: "heading", text: "El ciclo de la célula" },
    { a: "write", id: "d2", style: "text", text: "Interfase, mitosis y citocinesis forman un ciclo continuo." },
    { a: "science", id: "m2", kind: "mitosis-overview", step: 6 },
    { a: "write", id: "q1", style: "question", text: "¿En qué fase se alinean los cromosomas en el ecuador?" },
    { a: "say", text: "Este es el ciclo completo en tres grupos." },
  ],
  [
    { a: "write", id: "t3", style: "heading", text: "Célula animal y vegetal" },
    { a: "science", id: "c1", kind: "cell", variant: "animal", step: 10 },
    { a: "say", text: "Así es una célula animal por dentro." },
  ],
  [
    { a: "write", id: "t5", style: "heading", text: "Célula vegetal" },
    { a: "science", id: "c2", kind: "cell", variant: "vegetal", step: 10 },
    { a: "say", text: "La vegetal tiene pared, vacuola central y cloroplastos." },
  ],
  [
    { a: "write", id: "t6", style: "heading", text: "La mitocondria" },
    { a: "science", id: "x1", kind: "mitochondria", step: 7 },
    { a: "say", text: "Las crestas son pliegues de la membrana interna." },
  ],
  [
    { a: "write", id: "t7", style: "heading", text: "La neurona" },
    { a: "science", id: "ne1", kind: "neuron", step: 10 },
    { a: "say", text: "El impulso viaja del soma a los terminales." },
  ],
  [
    { a: "write", id: "t4", style: "heading", text: "Citocinesis" },
    { a: "write", id: "d4", style: "text", text: "El citoplasma se divide y quedan dos células hijas." },
    { a: "science", id: "m4", kind: "mitosis", stage: "citocinesis", step: 6 },
    { a: "say", text: "Y así termina la división." },
  ],
].map((block) => block.map(line).join(""));
// "?point=1": every block ends by pointing at one structure of its drawing (the attention glow and dimming of the rest).
const POINTS: Record<string, [string, string]> = { m1: ["m1", "cinetocoros"], c1: ["c1", "nucleo"], c2: ["c2", "vacuola"], x1: ["x1", "crestas"], ne1: ["ne1", "nodo-ranvier"] };
// "?scenario=A|B|C|D|F|G": one way of teaching each (A complete + guided, B progressive build, C layers, D comparison,
// F circuit, G Bogotazo); "&blocks=N" stops the class after N blocks so the state can be captured.
const sci = (value: object) => value;
const CELL = { id: "a1", kind: "cell", variant: "animal" };
const SCENARIOS: Record<string, string[]> = Object.fromEntries(Object.entries({
  A: [
    [{ a: "write", id: "ta", style: "heading", text: "La célula animal" }, { ...sci(CELL), a: "science", step: 1 }, { a: "point", target: "a1", part: "membrana" }, { a: "say", text: "Aquí está la célula completa. Empezamos por su membrana." }],
    [{ ...sci(CELL), a: "science", step: 4 }, { a: "point", target: "a1", part: "nucleo", zoom: true }, { a: "say", text: "Acercamos el núcleo y su nucléolo." }],
    [{ a: "point", target: "a1", part: "vista-general" }, { ...sci(CELL), a: "science", step: 7 }, { a: "point", target: "a1", part: "mitocondria" }, { a: "say", text: "Volvemos a la vista general y miramos las mitocondrias." }],
    [{ ...sci(CELL), a: "science", step: 10 }, { a: "point", target: "a1", part: "golgi", zoom: true }, { a: "say", text: "El aparato de Golgi empaqueta las proteínas." }],
  ],
  B: [1, 2, 3, 4, 5, 6, 7].map((step) => [
    ...(step === 1 ? [{ a: "write", id: "tb", style: "heading", text: "Construimos una célula" }] : []),
    { ...sci(CELL), a: "science", reveal: "build", step },
    { a: "say", text: "Capa " + step + " de la construcción." },
  ]),
  C: [1, 3, 5, 7].map((step) => [
    ...(step === 1 ? [{ a: "write", id: "tc", style: "heading", text: "La célula por capas" }] : []),
    { ...sci(CELL), a: "science", reveal: "layers", step },
    { a: "say", text: "Se revela la capa " + step + "." },
  ]),
  D: [
    [{ a: "write", id: "td", style: "heading", text: "Célula animal frente a vegetal" }, { a: "science", id: "cmp", kind: "cell", variant: "compare" }, { a: "say", text: "Las dos células, a la misma altura." }],
    [{ a: "point", target: "cmp", part: "nucleo" }, { a: "say", text: "Las dos tienen núcleo." }],
    [{ a: "point", target: "cmp", part: "pared" }, { a: "say", text: "Solo la vegetal tiene pared celular." }],
  ],
  F: [
    [{ a: "write", id: "tf", style: "heading", text: "Un circuito eléctrico" }, { a: "science", id: "ci", kind: "circuit", step: 6 }, { a: "say", text: "El interruptor está cerrado: la corriente convencional sale del positivo de la pila y recorre el circuito." }],
    [{ a: "science", id: "ci", kind: "circuit", step: 7 }, { a: "say", text: "Los electrones se mueven en sentido contrario a la corriente convencional." }],
    [{ a: "write", id: "tf2", style: "heading", text: "Con el interruptor abierto" }, { a: "science", id: "ci2", kind: "circuit", step: 5, items: ["abierto"] }, { a: "say", text: "Abierto el interruptor, el circuito se rompe y el bombillo se apaga." }],
  ],
  G: [
    [{ a: "write", id: "tg", style: "heading", text: "El Bogotazo" }, { a: "science", id: "hb", kind: "history" }, { a: "say", text: "Esta es una reconstrucción ilustrativa de la Plaza de Bolívar en 1948. A la izquierda está la Catedral Primada, y detrás los cerros." }],
    [{ a: "say", text: "El 9 de abril la multitud llenó las calles después del asesinato de Jorge Eliécer Gaitán." }],
    [{ a: "say", text: "Varios tranvías fueron incendiados. Acerquémonos a uno." }, { a: "point", target: "hb", part: "tranvia", zoom: true }],
    [{ a: "say", text: "Ahora regresemos a la escena completa." }],
  ],
  // Built plane by plane, from the background to the people.
  H: [1, 2, 3, 4, 5].map((step) => [...(step === 1 ? [{ a: "write", id: "th", style: "heading", text: "Bogotá, 9 de abril de 1948" }] : []), { a: "science", id: "hc", kind: "history", reveal: "build", step }, { a: "say", text: ["Primero, la ciudad al pie de los cerros orientales, bajo un cielo de lluvia.", "Esta es la Plaza de Bolívar: la Catedral al oriente y el Capitolio al sur.", "Por aquí pasaba el tranvía, el transporte de la ciudad.", "Al conocerse el asesinato de Gaitán, la multitud salió a la calle.", "Hubo incendios en tranvías y edificios del centro."][step - 1] }]),
  // The tutor's own hand: a lever drawn with validated operations, then changed and annotated.
  I: [
    [{ a: "write", id: "ti0", style: "heading", text: "La palanca" }, { a: "draw", id: "pal", title: "Una palanca", ops: [{ op: "DRAW_SHAPE", id: "apoyo", shape: "triangulo", x: 520, y: 470, w: 130, h: 120, color: "cafe", label: "Punto de apoyo" }, { op: "DRAW_SHAPE", id: "barra", shape: "rectangulo", x: 500, y: 398, w: 760, h: 22, color: "gris", label: "Barra" }] }, { a: "say", text: "Una palanca es una barra rígida que gira sobre un punto de apoyo." }],
    [{ a: "draw", id: "pal", title: "Una palanca", ops: [{ op: "DRAW_SHAPE", id: "carga", shape: "caja", x: 200, y: 326, w: 130, h: 118, color: "azul", label: "Carga" }] }, { a: "say", text: "En un extremo ponemos la carga que queremos levantar." }],
    [{ a: "draw", id: "pal", title: "Una palanca", ops: [{ op: "DRAW_LINE", id: "fuerza", points: [[850, 210], [850, 378]], arrow: true, color: "rojo", label: "Fuerza" }, { op: "CONNECT", id: "brazo", from: "fuerza", to: "apoyo", color: "verde", label: "Brazo de fuerza", dashed: true }] }, { a: "say", text: "Y en el otro aplicamos la fuerza. Mientras más lejos del apoyo, menos fuerza necesitas." }],
  ],
}).map(([name, blocks]) => [name, (blocks as object[][]).map((block) => block.map(line).join(""))]));
// One entry per class the lab can teach. Title, subject and topic belong to the lesson, never to the page, and each
// lesson keeps its own block counter (keyed by the lessonId the engine sends with every request).
type Lesson = { key: string; subject: string; topic: string; title: string; blocks: string[] };
const CELULA = { subject: "Ciencias Naturales", topic: "La célula" };
const QUIMICA: string[] = [
  [
    { a: "write", id: "tq", style: "heading", text: "Estructura atómica" },
    { a: "write", id: "tq1", style: "text", text: "El número de protones decide qué elemento es." },
    { a: "science", id: "at", kind: "atom", step: 4 },
    { a: "say", text: "El núcleo tiene protones y neutrones. Las capas son un modelo útil: en el átomo real los electrones no siguen órbitas fijas." },
  ],
  [
    { a: "write", id: "tq2", style: "heading", text: "Enlace covalente: el agua" },
    { a: "science", id: "mol", kind: "molecule", step: 6 },
    { a: "say", text: "Oxígeno e hidrógeno comparten electrones. El oxígeno los atrae más: la molécula queda polar." },
  ],
  [
    { a: "write", id: "tq3", style: "heading", text: "Tipos de enlace" },
    { a: "table", id: "tqt", title: "Qué pasa con los electrones", headers: ["Enlace", "Electrones", "Ejemplo", "Propiedad"], rows: [["Iónico", "Se transfieren", "NaCl", "Conduce disuelto o fundido"], ["Covalente", "Se comparten", "H₂O", "Muchos no conducen"], ["Metálico", "Se mueven entre los átomos", "Cu", "Conduce sólido"]] },
    { a: "say", text: "Compara qué hacen los electrones en cada caso y de ahí deduce la propiedad." },
  ],
].map((block) => block.map(line).join(""));
const MOVIMIENTO: string[] = [
  [
    { a: "write", id: "tv", style: "heading", text: "Una moto que acelera" },
    { a: "write", id: "tv1", style: "text", text: "Parte del reposo con aceleración constante de 2 m/s²." },
    { a: "plot", id: "pv", title: "Posición (m) y velocidad (m/s) en el tiempo (s)", x: [0, 6], y: [0, 36], functions: [{ expr: "x^2", label: "posición = t²", color: "blue" }, { expr: "2*x", label: "velocidad = 2t", color: "red" }], points: [{ x: 3, y: 9, label: "a los 3 s: 9 m" }] },
    { a: "say", text: "La velocidad sube en línea recta; la posición se curva porque cada segundo recorre más." },
  ],
].map((block) => block.map(line).join(""));
const ESTADISTICA: string[] = [
  [
    { a: "write", id: "te", style: "heading", text: "Leer datos sin caer en la trampa" },
    { a: "chart", id: "ce", title: "Libros leídos por seis estudiantes (datos inventados)", type: "bar", labels: ["Ana", "Beto", "Caro", "Dani", "Eva", "Fede"], values: [2, 3, 3, 4, 5, 25], unit: "libros en el año", stats: true },
    { a: "say", text: "Un solo valor muy alto arrastra la media; la mediana casi no se mueve." },
  ],
  [
    { a: "write", id: "te2", style: "heading", text: "Fracciones en la recta" },
    { a: "chart", id: "nl", title: "Ordena de menor a mayor", type: "numberline", labels: ["1/4", "0,5", "3/4", "125 %"], values: [0.25, 0.5, 0.75, 1.25], unit: "" },
    { a: "say", text: "Fracción, decimal y porcentaje son tres escrituras de un mismo punto." },
  ],
].map((block) => block.map(line).join(""));
const GEOGRAFIA: string[] = [
  [
    { a: "write", id: "tge", style: "heading", text: "Regiones naturales de Colombia" },
    { a: "map", id: "mc", preset: "regiones-colombia" },
    { a: "say", text: "Observa dónde se concentran las ciudades: casi todas en la región Andina y la Caribe." },
  ],
].map((block) => block.map(line).join(""));
const INGLES: string[] = [
  [
    { a: "write", id: "ti", style: "heading", text: "Reading a notice" },
    { a: "write", id: "ti1", style: "quote", text: "NO RUNNING NEAR THE WATER. Children under 10 must be with an adult. Showers before you swim, please." },
    { a: "highlight", target: "ti1", words: "before you swim", color: "yellow" },
    { a: "underline", target: "ti1", words: "must be with an adult" },
    { a: "say", text: "Three clues, water, showers and swim, tell you where this notice is." },
  ],
  [
    { a: "write", id: "ti2", style: "heading", text: "Words you need" },
    { a: "table", id: "tit", title: "Rules in a notice", headers: ["In the notice", "Meaning", "Another example"], rows: [["No running", "You can't run here", "No parking"], ["must be with", "It is an obligation", "You must wear a helmet"], ["please", "A polite request", "Quiet, please"]] },
    { a: "say", text: "Must means obligation. No plus a verb in i-n-g means it is not allowed." },
  ],
].map((block) => block.map(line).join(""));
const ADN: string[] = [
  [{ a: "write", id: "td", style: "heading", text: "El ADN" }, { a: "science", id: "dn", kind: "dna", step: 6 }, { a: "say", text: "Esta es la doble hélice completa del ADN." }],
  [{ a: "point", target: "dn", part: "nucleotido", zoom: true }, { a: "say", text: "Acerquemos un nucleótido: fosfato, azúcar y base, con su pareja unida por puentes de hidrógeno." }],
  [{ a: "point", target: "dn", part: "vista-general" }, { a: "say", text: "Ahora regresemos a la hélice completa." }],
].map((block) => block.map(line).join(""));
const MATE: string[] = [
  [
    { a: "write", id: "tm", style: "heading", text: "Función lineal y cuadrática" },
    { a: "plot", id: "pl", title: "y = x² − 4 y y = 2x + 1", x: [-5, 6], y: [-6, 10], functions: [{ expr: "x^2-4", label: "y = x² − 4", color: "blue" }, { expr: "2*x+1", label: "y = 2x + 1", color: "red" }], points: [{ x: 3.449, y: 7.899, label: "(3,45; 7,90)" }, { x: -1.449, y: -1.899, label: "(−1,45; −1,90)" }] },
    { a: "say", text: "Las curvas se calculan desde la expresión; sus cortes salen de resolver x al cuadrado menos 2x menos 5." },
  ],
].map((block) => block.map(line).join(""));
const LECTURA: string[] = [
  [
    { a: "write", id: "tl", style: "heading", text: "Tesis y conectores" },
    { a: "write", id: "tx", style: "quote", text: "Los videojuegos no empobrecen la lectura: la amplían, porque exigen interpretar historias complejas. Sin embargo, solo lo logran cuando se juegan con criterio." },
    { a: "highlight", target: "tx", words: "la amplían", color: "yellow" },
    { a: "underline", target: "tx", words: "Sin embargo" },
    { a: "say", text: "La tesis es que los videojuegos amplían la lectura; el conector «sin embargo» introduce una condición." },
  ],
  [
    { a: "write", id: "tl2", style: "heading", text: "¿Alcanzan las razones?" },
    { a: "table", id: "tlt", title: "Mapa del argumento", headers: ["Parte", "En el texto", "Pregunta para evaluarla"], rows: [["Tesis", "Los videojuegos amplían la lectura", "¿Qué defiende el autor?"], ["Razón", "Exigen interpretar historias complejas", "¿Ocurre con todos los videojuegos?"], ["Condición", "Solo cuando se juegan con criterio", "¿Limita o contradice la tesis?"]] },
    { a: "say", text: "El autor da una razón, pero ninguna evidencia: eso es lo que un lector crítico debe notar." },
  ],
].map((block) => block.map(line).join(""));
const STAGES = ["interfase", "profase", "prometafase", "metafase", "anafase", "telofase", "citocinesis"] as const;
const STAGE_SAY: Record<(typeof STAGES)[number], string> = {
  interfase: "Interfase: antes de la mitosis la célula crece y copia su ADN. No es una fase de la mitosis.",
  profase: "Profase: los cromosomas se condensan y se organiza el huso mitótico.",
  prometafase: "Prometafase: la envoltura nuclear se desintegra y los microtúbulos se unen a los cinetocoros.",
  metafase: "Metafase: los cromosomas duplicados se alinean en la placa metafásica.",
  anafase: "Anafase: las cromátidas hermanas se separan hacia polos opuestos.",
  telofase: "Telofase: se reorganizan los núcleos hijos y los cromosomas se descondensan.",
  citocinesis: "Citocinesis: en la célula animal un surco de segmentación divide el citoplasma; en la vegetal se forma una placa celular.",
};
const MITOSIS: string[] = STAGES.map((stage, index) => [
  ...(index === 0 ? [{ a: "write", id: "tmi", style: "heading", text: "La mitosis, etapa por etapa" }, { a: "write", id: "tmi2", style: "text", text: "La interfase es parte del ciclo celular, no una fase de la mitosis." }] : []),
  { a: "science", id: "mi", kind: "mitosis", stage, step: 9 },
  { a: "say", text: STAGE_SAY[stage] },
]).map((block) => block.map(line).join(""));
const GUERRA_FECHAS = [
  "28 jun 1914 [detonante]: Asesinato en Sarajevo", "28 jul 1914 [guerra]: Austria-Hungría contra Serbia", "3 ago 1914 [neutral]: Italia se declara neutral", "4 ago 1914 [guerra]: Entra el Reino Unido", "26 ago 1914 [frente]: Tannenberg, frente oriental",
  "5 nov 1914 [guerra]: Aliados contra el Imperio otomano", "25 abr 1915 [frente]: Desembarco en Galípoli", "23 may 1915 [guerra]: Italia contra Austria-Hungría", "21 feb 1916 [frente]: Empieza Verdún", "1 jul 1916 [frente]: Empieza el Somme", "28 ago 1916 [guerra]: Italia contra Alemania",
  "8 mar 1917 [revolucion]: Revolución de Febrero (23 feb juliano)", "6 abr 1917 [guerra]: Entra Estados Unidos", "7 nov 1917 [revolucion]: Revolución de Octubre (25 oct juliano)",
  "3 mar 1918 [salida]: Brest-Litovsk: Rusia sale", "11 nov 1918 [armisticio]: Armisticio de Alemania",
];
const TRATADOS = [
  "11 nov 1918 [armisticio]: Armisticio de Alemania", "28 jun 1919 [tratado]: Versalles: Alemania", "10 sep 1919 [tratado]: Saint-Germain: Austria", "27 nov 1919 [tratado]: Neuilly: Bulgaria", "4 jun 1920 [tratado]: Trianon: Hungría",
  "10 ago 1920 [tratado]: Sèvres: Imperio otomano. No entró en vigor", "24 jul 1923 [tratado]: Lausana: Turquía. Sustituye a Sèvres",
];
const GUERRA_VOZ = [
  "Antes de 1914 hay dos sistemas de alianzas: la Triple Alianza y la Triple Entente. Todavía no son bandos en guerra.",
  "En agosto de 1914 estalla la guerra. Italia, aunque era de la Triple Alianza, se declara neutral.",
  "En 1915 Italia entra con los Aliados. El Imperio otomano y Bulgaria ya están con las Potencias Centrales, y hay ocho frentes.",
  "1917: entra Estados Unidos, y Rusia vive dos revoluciones, la de Febrero y la de Octubre.",
  "En marzo de 1918 Rusia sale de la guerra con el tratado de Brest-Litovsk. En noviembre llega el armisticio.",
  "Los tratados cambian el mapa: desaparecen imperios y aparecen Estados nuevos.",
];
const GUERRA: string[] = [
  ...GUERRA_VOZ.map((text, period) => [
    ...(period === 0 ? [{ a: "write", id: "tgm", style: "heading", text: "La Primera Guerra Mundial" }] : []),
    { a: "map", id: "gmm", preset: "primera-guerra", period },
    { a: "say", text },
  ]),
  [
    { a: "write", id: "gm3", style: "heading", text: "Cronología" },
    { a: "science", id: "gmh", kind: "timeline", items: GUERRA_FECHAS },
    { a: "say", text: "Cada punto está en su fecha real. Italia aparece tres veces: neutral en 1914, contra Austria-Hungría en 1915 y contra Alemania en 1916." },
  ],
  [
    { a: "write", id: "gm4", style: "heading", text: "Los tratados de paz" },
    { a: "science", id: "gmt", kind: "timeline", items: TRATADOS },
    { a: "say", text: "Cinco tratados, uno por cada vencido. El de Sèvres nunca se aplicó: lo sustituyó el de Lausana en 1923." },
  ],
  [
    { a: "write", id: "gm5", style: "heading", text: "Vivir en la trinchera" },
    { a: "science", id: "gmf", kind: "trench" },
    { a: "say", text: "Esta es una reconstrucción de una trinchera hacia 1916. Un soldado vigila con un periscopio mientras otro escribe una carta." },
  ],
].map((block) => block.map(line).join(""));
/** The two history classes with their new scenes, each moment with its own picture. */
const sc = (id: string, ...items: string[]) => ({ a: "science", id, kind: "scene", items }), h = (id: string, text: string) => ({ a: "write", id, style: "heading", text }), say = (text: string) => ({ a: "say", text });
const PRIMERA: string[] = [
  [h("p1", "Sarajevo, 28 de junio de 1914"), sc("sar", "sarajevo"), say("Esta es una reconstrucción de Sarajevo, el 28 de junio de 1914. En el automóvil van Francisco Fernando, heredero de Austria-Hungría, y Sofía, su esposa.")],
  [say("A pocos pasos espera Princip, de la organización Joven Bosnia."), { a: "point", target: "sar", part: "atacante" }],
  [h("p2", "El efecto dominó"), sc("dom", "domino"), say("Imagina siete fichas en fila. Es una metáfora: ningún gobierno estaba obligado, cada uno decidió.")],
  [sc("dom", "domino", "austria-serbia"), say("El 28 de julio Austria-Hungría le declara la guerra a Serbia.")],
  [sc("dom", "domino", "alemania"), say("Rusia moviliza el 30 de julio, y el primero de agosto Alemania le declara la guerra.")],
  [sc("dom", "domino", "reino-unido"), say("Alemania ataca a Francia pasando por Bélgica, y el 4 de agosto entra el Reino Unido.")],
  [h("p3", "Europa en 1914"), { a: "map", id: "gmm", preset: "primera-guerra", period: 1 }, say("En agosto de 1914 estalla la guerra. Italia se declara neutral.")],
  [h("p4", "La guerra bajo tierra"), sc("cor", "corte"), say("Si cortamos el terreno se entiende el sistema: primera línea, trinchera de comunicación y segunda línea.")],
  [h("p5", "Vivir en la trinchera"), { a: "science", id: "gmf", kind: "trench" }, say("Y así se veía desde adentro, hacia 1916.")],
  [h("p6", "Los tratados de paz"), { a: "science", id: "gmt", kind: "timeline", items: TRATADOS }, say("Cinco tratados, uno por cada vencido.")],
  [h("p7", "Lo que dejó la guerra"), sc("pos", "posguerra"), say("Esto es lo que quedó: millones de cruces, pueblos en ruinas y familias que regresan a un campo que vuelve a crecer.")],
].map((block) => block.map(line).join(""));
const ABRIL: string[] = [
  [h("b1", "¿Quién era Gaitán?"), sc("gai", "gaitan"), say("Jorge Eliécer Gaitán era el jefe del Partido Liberal. Míralo con el puño en alto, frente a la multitud que lo seguía.")],
  [h("b2", "La Plaza de Bolívar"), { a: "science", id: "hb", kind: "history" }, say("El 9 de abril de 1948 lo asesinaron en el centro de Bogotá, y la multitud llegó hasta la Plaza de Bolívar.")],
  [h("b3", "La carrera Séptima"), sc("sep", "septima"), say("Por la carrera Séptima ardieron tranvías, comercios y edificios públicos.")],
  [h("b4", "La ciudad, después"), sc("rui", "ruinas"), say("Cuando el fuego se apagó, buena parte del centro estaba en ruinas.")],
  [h("b5", "Las consecuencias"), { a: "science", id: "bt", kind: "timeline", items: ["1948: Asesinato de Gaitán y Bogotazo", "1953: Golpe de Rojas Pinilla", "1957: Plebiscito", "1958: Comienza el Frente Nacional"] }, say("La violencia ya existía en los campos desde antes. Después del 9 de abril se agravó, y diez años más tarde los dos partidos pactaron el Frente Nacional.")],
].map((block) => block.map(line).join(""));
const CORAZON: string[] = [["Estas son las venas que traen la sangre: las cavas, del cuerpo, y las pulmonares, de los pulmones.", "Todo el corazón es un músculo, el miocardio, con una pared en el medio que separa los dos lados."], ["El lado derecho recibe la sangre con poco oxígeno: entra a la aurícula derecha y baja al ventrículo derecho."], ["El lado izquierdo recibe la que ya se cargó de oxígeno."], ["Por la aorta sale hacia todo el cuerpo, y por la arteria pulmonar, hacia los pulmones."], ["Las válvulas son puertas de una sola vía: cuando el ventrículo aprieta, se cierran."], ["Sigue las flechas: azul para la que va a los pulmones y rojo para la que vuelve. Es una convención: la sangre siempre es roja."]].map((lines, i) => [...(i ? [] : [h("co1", "Un músculo con cuatro cuartos")]), ...(i ? [] : [{ a: "science", id: "cz", kind: "scene", items: ["corazon"], reveal: "build", step: 1 }, say(lines[0])]), { a: "science", id: "cz", kind: "scene", items: ["corazon"], reveal: "build", step: i + 2 }, say(lines[lines.length - 1])].map(line).join(""));
const VEGETAL: string[] = (["anafase", "telofase", "citocinesis"] as const).map((stage, i) => [...(i ? [] : [{ a: "write", id: "tve", style: "heading", text: "La división en una célula vegetal" }]), { a: "science", id: "mv", kind: "mitosis", stage, variant: "vegetal", step: 9 }, { a: "say", text: ["En la célula vegetal hay huso, pero no centrosomas.", "Las vesículas de Golgi llegan al centro.", "La pared impide el surco: las vesículas forman una placa celular que crece hacia los bordes."][i] }]).map((block) => block.map(line).join(""));
const NEURONA: string[] = [[{ a: "write", id: "tne", style: "heading", text: "La neurona" }, { a: "science", id: "nn", kind: "neuron" }, { a: "say", text: "La neurona recibe señales por las dendritas y las envía por el axón hasta los terminales." }], [{ a: "say", text: "Acerquémonos a la vaina de mielina, que acelera el impulso." }]].map((block) => block.map(line).join(""));
// "trazos": 120 short blocks over ONE drawing (add, move, mark, erase): hundreds of operations, the same objects.
const TRAZOS: string[] = Array.from({ length: 120 }, (_, i) => {
  const color = ["azul", "rojo", "verde", "naranja", "morado"][i % 5], ops: object[] = [{ op: "DRAW_SHAPE", id: "p" + (i % 24), shape: ["circulo", "rectangulo", "triangulo"][i % 3], x: 110 + (i % 8) * 110, y: 110 + (Math.floor(i / 8) % 3) * 190, w: 74, h: 74, color, ...(i < 24 ? { label: i % 6 ? undefined : "Pieza " + (i + 1) } : {}) }];
  if (i > 2) ops.push({ op: "TRANSFORM", id: "p" + ((i - 1) % 24), x: 14, y: i % 2 ? 12 : -12, rot: 15 }, { op: "ANIMATE", id: "p" + ((i - 2) % 24), points: [[110 + ((i - 2) % 8) * 110, 110 + (Math.floor((i - 2) / 8) % 3) * 190]] });
  if (i % 5 === 4) ops.push({ op: "CONNECT", id: "u" + (i % 10), from: "p" + (i % 24), to: "p" + ((i - 3) % 24), color: "negro" }); if (i % 20 === 19) ops.push({ op: "ERASE", id: "u" + ((i - 5) % 10) });
  return [...(i ? [] : [{ a: "write", id: "ttr", style: "heading", text: "Un dibujo de muchos trazos" }]), { a: "draw", id: "tz", title: "Piezas", ops }, { a: "say", text: "Paso " + (i + 1) + "." }].map(line).join("");
});
const LESSONS: Record<string, Lesson> = {
  bio: { key: "bio", subject: "Ciencias Naturales", topic: "Mitosis", title: "Mitosis", blocks: SCRIPT },
  A: { key: "A", ...CELULA, title: "La célula animal", blocks: SCENARIOS.A },
  B: { key: "B", ...CELULA, title: "Construimos una célula", blocks: SCENARIOS.B },
  C: { key: "C", ...CELULA, title: "La célula por capas", blocks: SCENARIOS.C },
  D: { key: "D", ...CELULA, title: "Célula animal frente a vegetal", blocks: SCENARIOS.D },
  fis: { key: "fis", subject: "Ciencias Naturales", topic: "Circuitos eléctricos", title: "Un circuito eléctrico", blocks: SCENARIOS.F },
  soc: { key: "soc", subject: "Ciencias Sociales", topic: "El Bogotazo", title: "El Bogotazo", blocks: SCENARIOS.G },
  bog: { key: "bog", subject: "Ciencias Sociales", topic: "El Bogotazo", title: "Bogotá, 9 de abril de 1948", blocks: SCENARIOS.H },
  g14: { key: "g14", subject: "Ciencias Sociales", topic: "La Primera Guerra Mundial (1914-1918)", title: "La Primera Guerra Mundial", blocks: PRIMERA },
  abr: { key: "abr", subject: "Ciencias Sociales", topic: "El Bogotazo (9 de abril de 1948)", title: "El Bogotazo", blocks: ABRIL },
  cor: { key: "cor", subject: "Ciencias Naturales", topic: "El corazón", title: "El corazón", blocks: CORAZON },
  tri: { key: "tri", subject: "Ciencias Sociales", topic: "La guerra de trincheras", title: "La guerra de trincheras", blocks: GUERRA.slice(-1) },
  pal: { key: "pal", subject: "Ciencias Naturales", topic: "Máquinas simples", title: "La palanca", blocks: SCENARIOS.I },
  trazos: { key: "trazos", subject: "Matemáticas", topic: "Transformaciones en el plano", title: "Muchos trazos", blocks: TRAZOS },
  neu: { key: "neu", subject: "Ciencias Naturales", topic: "La neurona", title: "La neurona", blocks: NEURONA },
  adn: { key: "adn", subject: "Ciencias Naturales", topic: "El ADN", title: "El ADN", blocks: ADN },
  mat: { key: "mat", subject: "Matemáticas", topic: "Funciones", title: "Función lineal y cuadrática", blocks: MATE },
  mit: { key: "mit", subject: "Ciencias Naturales", topic: "La mitosis", title: "La mitosis", blocks: MITOSIS },
  veg: { key: "veg", subject: "Ciencias Naturales", topic: "La citocinesis vegetal", title: "Citocinesis vegetal", blocks: VEGETAL },
  gm: { key: "gm", subject: "Ciencias Sociales", topic: "La Primera Guerra Mundial", title: "La Primera Guerra Mundial", blocks: GUERRA },
  lec: { key: "lec", subject: "Lectura Crítica", topic: "Tesis y conectores", title: "Tesis y conectores", blocks: LECTURA },
  mov: { key: "mov", subject: "Ciencias Naturales", topic: "Movimiento uniformemente acelerado", title: "Movimiento acelerado", blocks: MOVIMIENTO },
  est: { key: "est", subject: "Matemáticas", topic: "Media y mediana", title: "Media, mediana y fracciones", blocks: ESTADISTICA },
  geo: { key: "geo", subject: "Ciencias Sociales", topic: "Regiones naturales de Colombia", title: "Regiones naturales", blocks: GEOGRAFIA },
  ing: { key: "ing", subject: "Inglés", topic: "Reading a notice", title: "Reading a notice", blocks: INGLES },
  qui: { key: "qui", subject: "Ciencias Naturales", topic: "Estructura atómica", title: "Estructura atómica", blocks: QUIMICA },
};
// "?scenario=sim-ohm": one class per simulation, with its heading, its note and the control panel.
for (const kind of SIM_KINDS) {
  const def = SIMULATIONS[kind];
  const subject = def.subjects[0] === "mat" ? "Matemáticas" : def.subjects[0] === "soc" ? "Ciencias Sociales" : "Ciencias Naturales";
  LESSONS["sim-" + kind] = { key: "sim-" + kind, subject, topic: def.title, title: def.title, blocks: [[
    { a: "say", text: "Antes de mover nada, dime qué crees que va a pasar." },
    { a: "write", id: "h1", style: "text", text: "Primero predice; después mueve una sola variable y compara." },
    { a: "sim", id: "sm1", kind },
    { a: "say", text: "Mueve un control y fíjate en qué cambia y en qué se queda igual." },
  ].map(line).join("")] };
}
// "?scenario=larga": a class of many blocks, to measure what hours of board cost (memory, saved copy, drawing time).
LESSONS.larga = { key: "larga", subject: "Ciencias Naturales", topic: "La célula por dentro", title: "La célula por dentro", blocks: Array.from({ length: 60 }, (_, i) => [
  ...(i === 0 ? [{ a: "plan", approach: "conceptual", visual: "science", question: "none", outline: ["Subtema 1", "Subtema 2", "Subtema 3", "Aparato de Golgi", "Lisosomas"] }] : []),
  { a: "say", text: `Vamos con el punto ${i + 1}.` },
  { a: "write", id: "lh" + i, style: "heading", text: `Subtema ${i + 1}` },
  { a: "write", id: "ln" + i, style: "text", text: `Nota breve número ${i + 1} de esta clase.` },
  ...(i % 3 === 0 ? [{ a: "science", id: "ls" + i, kind: ["cell", "neuron", "mitochondria", "dna"][(i / 3) % 4], variant: "animal", step: 10 }] : []),
  ...(i === 4 ? [{ a: "sim", id: "lsim", kind: "ohm" }] : []),
  { a: "say", text: `Cierro la idea ${i + 1} aquí.` },
].map(line).join("")) };
// "?scenario=regreso": three subtopics heard, one drawing brought close, two still to come: what the card says on return.
LESSONS.regreso = { key: "regreso", subject: "Ciencias Naturales", topic: "La célula animal", title: "La célula animal", blocks: [
  [{ a: "plan", approach: "conceptual", visual: "science", question: "none", outline: ["La membrana", "El núcleo", "El aparato de Golgi", "Las mitocondrias", "Los lisosomas"] }, { a: "write", id: "r1", style: "heading", text: "La membrana" }, { a: "say", text: "La membrana decide qué entra y qué sale." }, { a: "science", id: "rc", kind: "cell", variant: "animal", step: 10 }, { a: "point", target: "rc", part: "membrana" }, { a: "say", text: "Por eso no es solo una envoltura." }],
  [{ a: "write", id: "r2", style: "heading", text: "El núcleo" }, { a: "say", text: "El núcleo guarda el ADN." }, { a: "point", target: "rc", part: "nucleo" }, { a: "say", text: "Y controla qué genes se leen." }],
  [{ a: "write", id: "r3", style: "heading", text: "El aparato de Golgi" }, { a: "say", text: "El Golgi recibe proteínas del retículo." }, { a: "point", target: "rc", part: "golgi", zoom: true }, { a: "say", text: "Las modifica, las empaca y las envía a su destino." }],
].map((block) => block.map(line).join("")) };
// "?scenario=historia&imagen=ok|falla|cuota": history told with pictures that arrive whole. The picture is a TEST CARD made here (a JPEG,
// like the provider's), never an output of the image model: it shows where a picture lands, its name pills, and what happens without it.
const FICHA = (moment: string, who: string, position: string) => ({ v: 1, framing: "scene", moment, setting: { place: "downtown Bogotá", year: "1948" }, subjects: [{ who, role: "protagonist", position, look: "broad face, olive-tan skin, dark hair combed straight back", clothing: "grey double-breasted suit" }] });
LESSONS.historia = { key: "historia", subject: "Ciencias Sociales", topic: "Jorge Eliécer Gaitán", title: "Jorge Eliécer Gaitán", blocks: [
  [{ a: "write", id: "g0", style: "text", text: "El 9 de abril de 1948, el asesinato de Gaitán desencadenó el Bogotazo." }, { a: "say", text: "Eso pasó el 9 de abril de 1948, pero antes hay que conocer al hombre." }, { a: "say", text: "Miren esta imagen de Gaitán en el balcón." }, { a: "image", id: "g1", mode: "scene", caption: "Gaitán ante la multitud", prompt: "Gaitán en el balcón", spec: FICHA("Gaitán speaks from a balcony to a large crowd", "Jorge Eliécer Gaitán", "center foreground") }, { a: "say", text: "Hablaba para los trabajadores, los estudiantes y los campesinos." }],
  [{ a: "newcol" }, { a: "write", id: "h1", style: "heading", text: "Causa y detonante" }, { a: "write", id: "h2", style: "warn", text: "El asesinato fue el detonante, no la causa estructural." }, { a: "say", text: "Ojo con esto para el ICFES." }],
  [{ a: "newcol" }, { a: "write", id: "i1", style: "heading", text: "Bogotá ese día" }, { a: "science", id: "hb", kind: "history" }, { a: "say", text: "La ciudad entera cambió en unas horas." }],
  [{ a: "newcol" }, { a: "write", id: "j1", style: "heading", text: "Lo que vino después" }, { a: "write", id: "j2", style: "text", text: "La Violencia se extendió y en 1953 Rojas Pinilla tomó el poder." }, { a: "say", text: "Y así llegamos a los años cincuenta." }],
].map((block) => block.map(line).join("")) };
// "?scenario=forense": the failures of the forensic round on purpose — an incomplete Saber 11 question (it must not appear), the same
// one complete, and a repeated sentence. With "&voz=live" the token and the socket of Live go out, for a browser test to answer them.
const CASO = { a: "write", id: "f-c", q: "q3", style: "quote", text: "En abril de 1948 los periódicos de Bogotá informaron que los tranvías dejaron de circular, los comercios del centro cerraron y miles de personas llegaron a pie desde los barrios obreros para saber qué había ocurrido con Gaitán." };
LESSONS.forense = { key: "forense", subject: "Ciencias Sociales", topic: "Gaitán y los barrios obreros", title: "Gaitán y los barrios obreros", blocks: [
  [{ a: "write", id: "f1", style: "heading", text: "Antes del 9 de abril" }, { a: "say", text: "Gaitán hablaba en la plaza, y la gente lo seguía porque prometía un país distinto para los trabajadores." }, { a: "write", id: "f2", style: "text", text: "Gaitán reunía a obreros y campesinos en torno a una promesa: la justicia social." }, { a: "say", text: "Su muerte no creó el conflicto: encendió uno que ya venía creciendo desde hacía años." }],
  [{ a: "say", text: "Pongamos a prueba lo que llevamos." }, { a: "write", id: "f-h2", q: "q2", style: "heading", text: "Pregunta tipo Saber 11" }, { a: "ask", kind: "icfes", q: "q2", answer: "B", text: "Tienes un minuto y quince segundos." }],
  [{ a: "say", text: "Lee con calma este caso." }, { a: "write", id: "f-h3", q: "q3", style: "heading", text: "Pregunta tipo Saber 11" }, CASO, { a: "write", id: "f-s", q: "q3", style: "text", text: "A partir del texto, la reacción de los barrios obreros se explica porque" }, { a: "write", id: "f-o", q: "q3", style: "list", text: "Opciones:\nA. los tranvías eran gratuitos ese día.\nB. Gaitán representaba sus demandas sociales.\nC. los comercios regalaban mercancía.\nD. el Gobierno los convocó al centro." }, { a: "ask", kind: "icfes", q: "q3", answer: "B", skill: "Interpretación de fuentes", why: "Llegan por Gaitán, no por los tranvías ni por el comercio.", text: "Tienes un minuto y quince segundos. ¿Cuál escoges y por qué?" }],
].map((block) => block.map(line).join("")) };
LESSONS.gmz = { key: "gmz", subject: "Ciencias Naturales", topic: "Guerra mundial Z", title: "Guerra Mundial Z: así se propaga una epidemia", blocks: [] };
function testCard(): string {
  const canvas = document.createElement("canvas"); canvas.width = 1152; canvas.height = 864;
  const c = canvas.getContext("2d")!; const sky = c.createLinearGradient(0, 0, 0, 864); sky.addColorStop(0, "#c9d3dd"); sky.addColorStop(0.6, "#efe3cc"); sky.addColorStop(1, "#b9a98c");
  c.fillStyle = sky; c.fillRect(0, 0, 1152, 864); c.fillStyle = "#8a7f70"; c.beginPath(); c.ellipse(438, 280, 62, 78, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(438, 560, 150, 200, 0, 0, 7); c.fill();
  c.fillStyle = "#4f4a42"; c.font = "600 54px system-ui"; c.textAlign = "center"; c.fillText("IMAGEN DE PRUEBA", 576, 700); c.font = "400 30px system-ui"; c.fillText("no la hizo el modelo", 576, 748);
  return canvas.toDataURL("image/jpeg", 0.9);
}
LESSONS.F = LESSONS.fis;
LESSONS.G = LESSONS.soc;
function lessonFromUrl(): Lesson {
  const params = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
  return LESSONS[params?.get("scenario") ?? params?.get("lesson") ?? ""] ?? LESSONS.bio;
}
function scriptFor(lesson: Lesson, call: number): string {
  const params = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
  if (lesson.key !== "bio") {
    const limit = Number(params?.get("blocks") ?? lesson.blocks.length);
    return call >= limit || call >= lesson.blocks.length ? line({ a: "say", text: "Listo." }) : lesson.blocks[call];
  }
  const text = SCRIPT[Math.min(call, SCRIPT.length - 1)];
  if (typeof window === "undefined" || !window.location.search.includes("point")) return text;
  const extra = Object.values(POINTS).filter(([id]) => text.includes(`"id":"${id}"`)).map(([target, part]) => line({ a: "point", target, part })).join("");
  return text + extra;
}

function studentReply(message: string): string {
  const actions = /ampl[ií]a|acerca/i.test(message) ? [{ a: "say", text: "Acerquemos los cinetocoros." }, { a: "point", target: "mi", part: "cinetocoros", zoom: true }]
    : /interfase/i.test(message) ? [{ a: "say", text: "Casi. La interfase es parte del ciclo celular, pero ocurre antes de la mitosis." }, { a: "write", id: "rs" + message.length, style: "warn", text: "La interfase va antes de la mitosis: no es una de sus fases." }, { a: "ask", text: "¿Cuál es entonces la primera fase de la mitosis?" }]
    : [{ a: "say", text: "Buena pregunta. La colchicina impide que se formen los microtúbulos del huso." }, { a: "write", id: "rs" + message.length, style: "text", text: "Sin huso, los cromosomas no se reparten." }];
  return actions.map(line).join("");
}

function installScriptedTutor(): boolean {
  if (typeof window === "undefined" || process.env.NODE_ENV === "production") return false;
  const w = window as unknown as { __omxInstalled?: boolean; __omxCalls?: Record<string, number>; __omxTeaching?: string[]; __omxLessons?: Record<string, Lesson>; __omxRequests?: unknown[] };
  if (w.__omxInstalled) return true;
  w.__omxInstalled = true;
  // "?elegir=1" shows the choice of teacher; "?profe=simon" opens with him. Otherwise the lab goes straight to the board.
  { const q = new URLSearchParams(window.location.search); try { if (q.get("elegir")) window.localStorage.removeItem("omegax-tutor"); else window.localStorage.setItem("omegax-tutor", q.get("profe") === "simon" ? "simon" : q.get("profe") === "abril" ? "abril" : window.localStorage.getItem("omegax-tutor") ?? "abril"); } catch { /* no storage */ } }
  w.__omxRequests = [];
  w.__omxTeaching = [];
  w.__omxLessons = LESSONS;
  const real = window.fetch.bind(window);
  // Block counter PER LESSON: a class that opens later starts from its own first block.
  const calls: Record<string, number> = {};
  let failed = 0;
  const broken = { left: Number(new URLSearchParams(window.location.search).get("rota") ?? 0) };
  w.__omxCalls = calls;
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const asked = new URLSearchParams(window.location.search);
    // "&fallos=2" (or "&fallos=2&estado=401"): the first requests of the class fail that way.
    if (url.includes("/api/orby/studdy-stream") && failed < Number(asked.get("fallos") ?? 0)) { failed += 1; const status = Number(asked.get("estado") ?? 503); return Promise.resolve(new Response(JSON.stringify({ error: status === 401 ? "Inicia sesión para continuar la clase." : "Se cortó la conexión un momento. Reintentando…" }), { status })); }
    if (url.includes("/api/orby/class-state") && asked.get("nube") === "1") return real(input, init);
    if (url.includes("/api/orby/class-voice") && asked.get("voz") === "live") return real(input, init);
    if (url.includes("/api/orby/studdy-stream")) {
      // The class solves the question apart before showing it: "&clave=no" gives another letter, "&clave=nada" gives none.
      if (lessonFromUrl().key === "gmz" && String(init?.body ?? "").includes("answer-key")) { const how = asked.get("clave"); return Promise.resolve(how === "nada" ? new Response("", { status: 500 }) : new Response(line({ a: "key", answer: how === "no" ? "D" : "B", skill: "Explicación de fenómenos", why: "La incubación dura dos días: faltó la cuarentena de los contactos." }), { status: 200 })); }
      if (String(init?.body ?? "").includes("answer-key")) return Promise.resolve(new Response("", { status: 500 }));
      let body: { teaching?: string; lessonId?: string } = {};
      try { body = JSON.parse(String(init?.body ?? "{}")) as typeof body; } catch { /* not JSON */ }
      // What the engine really sends the tutor with every block (pedagogy first): proof that the machine is wired.
      w.__omxTeaching?.push(String(body.teaching ?? "").slice(0, 5_000));
      const id = body.lessonId ?? "";
      const lesson = Object.values(LESSONS).find((l) => id.split("#")[0] === lessonIdFor(l)) ?? lessonFromUrl();
      const sent = body as { event?: string; message?: string };
      (w.__omxRequests ??= []).push(body);
      if (lesson.key === "gmz") return Promise.resolve(new Response(guerraZ(sent as Parameters<typeof guerraZ>[0], broken).map(line).join(""), { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
      // A message of the student gets a SCRIPTED reply (it proves what the class does with it, not that a model understood it).
      if (sent.event === "student") return Promise.resolve(new Response(studentReply(sent.message ?? ""), { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
      // A class that is picked up goes on from its own block, not from the first one.
      const n = sent.event === "resume" ? Number((body as { blockIndex?: number }).blockIndex ?? 1) : calls[id] ?? 0;
      calls[id] = n + 1;
      if (sent.event === "resume") return Promise.resolve(new Response(line({ a: "say", text: "Qué bueno que volviste. Seguimos justo en esa idea." }) + scriptFor(lesson, n), { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
      // The script is over: the stream stays open, like a teacher who is thinking, instead of inventing failures.
      if (n > Math.min(lesson.blocks.length, Number(new URLSearchParams(window.location.search).get("blocks") ?? 99)) && lesson.key !== "bio") return Promise.resolve(new Response(new ReadableStream(), { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
      return Promise.resolve(new Response(scriptFor(lesson, n), { status: 200, headers: { "Content-Type": "application/x-ndjson" } }));
    }
    // "&voz=1" lets the request for a line of voice go out: with a key it is Gemini's; the browser test answers it with a synthetic one.
    if (url.includes("/api/orby/voice-speech") && ["1", "live"].includes(new URLSearchParams(window.location.search).get("voz") ?? "")) return real(input, init);
    if (url.includes("/api/orby/generate-image") && new URLSearchParams(window.location.search).get("imagen")) {
      const how = new URLSearchParams(window.location.search).get("imagen"), answer = (body: object, status: number) => new Promise<Response>((done) => window.setTimeout(() => done(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })), 1_500));
      if (how === "ok") return answer({ imageDataUrl: testCard(), labels: [], people: [{ name: "Jorge Eliécer Gaitán", x: 38, top: 24 }], seen: "Una figura de prueba en un balcón." }, 200);
      return how === "cuota" ? answer({ error: "Se agotó la cuota gratuita diaria de imágenes de OmegaX.", code: "FREE_QUOTA_EXCEEDED", category: "quota", transient: false }, 429) : answer({ error: "OmegaX no pudo preparar la imagen esta vez.", category: "decode", transient: false }, 502);
    }
    if (url.includes("/api/orby/")) return Promise.resolve(new Response("{}", { status: 503 }));
    return real(input, init);
  };
  return true;
}

export default function OmegaXBoardLab() {
  // The scripted tutor lives only in the browser; the server renders nothing, so there is no hydration mismatch.
  const ready = useSyncExternalStore(() => () => undefined, installScriptedTutor, () => false);
  // "?playlist=bio,fis,soc,qui" opens those classes one after another in the SAME page (window.__omxNextLesson()),
  // which is exactly how contamination between classes would show up.
  const [playlist] = useState(() => (typeof window === "undefined" ? [] : (new URLSearchParams(window.location.search).get("playlist") ?? "").split(",").filter((k) => LESSONS[k])));
  const [position, setPosition] = useState(0);
  const [opened, setOpened] = useState(0);
  useEffect(() => {
    const w = window as unknown as { __omxNextLesson?: () => void };
    w.__omxNextLesson = () => { setPosition((p) => Math.min(p + 1, Math.max(0, playlist.length - 1))); setOpened((n) => n + 1); };
    return () => { delete w.__omxNextLesson; };
  }, [playlist]);
  if (process.env.NODE_ENV === "production" || !ready) return null;
  const lesson = playlist.length ? LESSONS[playlist[position]] : lessonFromUrl();
  const lessonId = lessonIdFor({ subject: lesson.subject, topic: lesson.topic, title: lesson.title, nonce: opened });
  return <><p style={{ position: "fixed", zIndex: 2147483000, top: 0, left: "50%", transform: "translateX(-50%)", margin: 0, padding: "2px 12px", background: "#a86a00", color: "#fff", font: "600 12.5px system-ui", borderRadius: "0 0 6px 6px", whiteSpace: "nowrap" }}>{"Guion simulado · sin modelo · " + (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("voz")  ? "voz de prueba" : "sin voz")}</p><OmegaXStuddyClass key={lessonId} lessonId={lessonId} topic={lesson.topic} title={lesson.title} subject={lesson.subject} onExit={() => undefined} /></>;
}
