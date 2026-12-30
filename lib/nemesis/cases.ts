/**
 * The cases: Nemesis accuses, the student analyses. The lore gives the
 * conflict, the Saber 11 framework gives what has to be demonstrated.
 *
 * Five cases are written by hand, one per test of Saber 11. The rest come from
 * case-bank.ts, which computes the right answer from the same figures the
 * board shows. Every figure and place is invented for the exercise and the
 * board says so. Nobody is scored for agreeing with her.
 */
import { buildCase, isTemplate, TEMPLATE_IDS } from "./case-bank";
import type { Challenge, ChallengeArea, Trap } from "./types";

export type CaseArea = "sociales" | "matematicas" | "ciencias" | "lectura" | "ingles";
export const CASE_AREAS: readonly CaseArea[] = ["lectura", "matematicas", "sociales", "ciencias", "ingles"];
export const CASE_AREA_LABEL: Record<CaseArea, string> = { lectura: "Lectura Crítica", matematicas: "Matemáticas", sociales: "Sociales y Ciudadanas", ciencias: "Ciencias Naturales", ingles: "Inglés" };

export type CaseKind = "fuentes" | "grafica" | "experimento" | "documento" | "ingles" | "mapa" | "testimonios" | "falacia" | "red-trofica" | "hipotesis" | "politicas" | "contradiccion" | "promedio" | "porcentajes";

/** What the board shows. Pictures are resources of /public/nemesis/cases; figures are always drawn from data. */
export type Evidence =
  | { k: "photo"; src: string; alt: string; title: string; marks: Array<{ text: string; at: [number, number]; to?: [number, number]; color?: "white" | "amber" | "cyan" | "red" }> }
  | { k: "chart"; type: "line" | "bar"; title: string; unit: string; labels: string[]; values: number[]; mark?: number }
  | { k: "table"; title: string; headers: string[]; rows: string[][] }
  | { k: "document"; heading: string; body: string[]; foot?: string }
  | { k: "voices"; people: Array<{ who: string; says: string }> }
  | { k: "web"; title: string; nodes: Array<{ id: string; name: string; src?: string }>; links: Array<[string, string]> };

export type CaseQuestion = {
  prompt: string;
  options: [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  /** Why the right one is right. Shown at the end. */
  why: string;
  /** What each wrong option overlooks. Empty for the right one. */
  wrong: [string, string, string, string];
};

export type CaseFile = {
  id: string;
  kind: CaseKind;
  area: CaseArea;
  competency: string;
  title: string;
  /** One or two sentences to place the student. On the board, not spoken. */
  context: string;
  /** Her accusation. Spoken. */
  accusation: string;
  evidence: Evidence[];
  question: CaseQuestion;
  /** What she asks the student to defend. Spoken. */
  ask: string;
  /** Ideas a sound defence touches. Missing one is where she attacks. */
  ideas: Trap[];
  anchors: string[];
  /** Her objection when every idea was seen. */
  hardest: string;
  /** Second round. Spoken, with its own evidence and question. */
  deepen: { line: string; evidence: Evidence[]; question: CaseQuestion };
  lang?: "en";
};

const P = "/nemesis/cases/";
export const CASE_IMAGES = {
  via: { src: `${P}via.webp`, alt: "Vista aérea simulada de un bosque atravesado por una vía, con un caserío y un río" },
  cuencas: { src: `${P}cuencas.webp`, alt: "Vista aérea simulada de dos ríos que se unen: uno claro que sale del bosque y otro turbio que baja de una ladera talada" },
  trucha: { src: `${P}trucha.webp`, alt: "Trucha, ilustración de espécimen" },
  ninfa: { src: `${P}ninfa.webp`, alt: "Ninfa de efímera, ilustración de espécimen" },
  hojarasca: { src: `${P}hojarasca.webp`, alt: "Hojarasca en el fondo de un arroyo" },
  mapa: { src: "/nemesis/scenes/mapa.webp", alt: "Mapa topográfico del valle de Orsa" },
} as const;

export const AUTHORED_CASES: CaseFile[] = [
  {
    id: "precio-del-progreso",
    kind: "fuentes",
    area: "sociales",
    competency: "Interpretación y análisis de perspectivas",
    title: "El precio del progreso",
    context: "Una vía nueva atraviesa una región forestal. La empresa celebra; la comunidad que vive junto al río dice que ahora le falta agua.",
    accusation: "Prometieron progreso. Presentaron cifras de empleo y crecimiento. Pero cuando preguntaron por el agua, los ecosistemas y las comunidades que vivían allí, curiosamente dejaron de hablar.",
    evidence: [
      { k: "photo", ...CASE_IMAGES.via, title: "REGIÓN FORESTAL, VISTA AÉREA", marks: [{ text: "VÍA NUEVA", at: [250, 330], to: [420, 478], color: "amber" }, { text: "COMUNIDAD", at: [990, 592], to: [945, 520], color: "white" }, { text: "RÍO, FUENTE DE AGUA", at: [1060, 205], to: [1085, 300], color: "cyan" }] },
      { k: "voices", people: [{ who: "Vocera de la comunidad", says: "Desde que abrieron la vía, el nivel de la quebrada baja más cada verano. Antes no guardábamos agua en canecas." }, { who: "Empresa constructora", says: "El proyecto dio trabajo a 300 personas y redujo a la mitad el tiempo de viaje al hospital." }] },
    ],
    question: {
      prompt: "Una comunidad afirma que la construcción de una vía redujo la disponibilidad de agua en sus fuentes locales. La empresa sostiene que el proyecto generó empleo y redujo los tiempos de transporte. ¿Cuál evidencia permitiría evaluar con mayor rigor si la vía produjo cambios en la disponibilidad de agua?",
      options: ["Una encuesta aplicada únicamente a los empleados de la empresa.", "Mediciones del nivel del agua antes y después de la obra, comparadas con una cuenca semejante no intervenida y considerando las lluvias.", "Una declaración del alcalde sobre los beneficios económicos del proyecto.", "Un conjunto de fotografías publicitarias de la carretera."],
      correct: 1,
      why: "Solo B mide lo que está en discusión (el agua), en dos momentos, y lo compara con un lugar donde no hubo vía. Las demás hablan de otra cosa o vienen de una sola parte interesada.",
      wrong: ["Preguntas a quienes dependen de la empresa. ¿Y qué saben sus nóminas del nivel del río?", "", "El alcalde habla de dinero. La pregunta era por el agua.", "Una foto hecha para vender la carretera no mide un río."],
    },
    ask: "Elegiste una prueba. Ahora defiéndela: que el agua baje después de la obra no demuestra que baje por la obra. ¿Cómo separarías una cosa de la otra?",
    ideas: [
      { id: "control", name: "Comparar con una cuenca no intervenida", seen: ["compar", "otra cuenca", "no intervenida", "grupo de control", "cuenca semejante", "cuenca similar", "sin via", "donde no"], counter: "Mides un río y me das la conclusión. ¿Con qué lo comparas? Si todos los ríos de la región bajaron igual, tu vía es inocente." },
      { id: "lluvia", name: "Descontar el efecto de las lluvias", seen: ["lluvia", "precipitacion", "clima", "sequia", "verano", "temporada", "estacion"], counter: "Olvidaste mirar al cielo. ¿Y si ese año simplemente llovió menos? Dime qué harías con ese dato." },
      { id: "tiempo", name: "Medir antes y después, más de una vez", seen: ["antes y despues", "antes de la", "varias veces", "serie", "anos", "repetid", "a lo largo", "meses"], counter: "Una medición es una anécdota con decimales. ¿Desde cuándo medirías, y cuántas veces?" },
    ],
    anchors: ["agua", "medir", "comparar", "causa", "lluvia", "cuenca", "antes", "despues"],
    hardest: "Supongamos que lo demuestras: la vía quitó agua. También acercó el hospital. Tu prueba no dice cuál de las dos vidas pesa más. ¿Quién debería decidirlo, y con qué voz en la mesa?",
    deepen: {
      line: "Bien. Aquí tienes las mediciones que nadie quiso leer en voz alta. Míralas antes de contestar.",
      evidence: [{ k: "table", title: "Nivel medio de la quebrada (cm), datos hipotéticos", headers: ["Cuenca", "Antes de la vía", "Después de la vía", "Lluvia del periodo"], rows: [["Con vía", "84", "61", "similar"], ["Sin vía, semejante", "82", "80", "similar"]] }],
      question: {
        prompt: "Según la tabla, ¿qué conclusión está mejor sustentada?",
        options: ["La vía no tuvo ningún efecto, porque el nivel también bajó en la cuenca sin vía.", "La disminución fue mucho mayor en la cuenca con vía, con lluvias similares; eso apoya que la obra influyó, aunque no descarta otras causas.", "Queda demostrado que toda vía destruye las fuentes de agua.", "La empresa mintió sobre el número de empleos."],
        correct: 1,
        why: "Una bajó 23 cm y la otra 2 cm, con lluvia parecida. Eso apoya la influencia de la obra, pero con dos cuencas no se prueba una ley general.",
        wrong: ["Bajaron las dos, sí: una 2 centímetros y la otra 23. ¿Te parecen iguales?", "", "Dos cuencas no son todas las vías del mundo. Generalizas igual que ellos.", "La tabla habla de agua, no de empleos."],
      },
    },
  },
  {
    id: "cifras-de-la-humanidad",
    kind: "grafica",
    area: "matematicas",
    competency: "Interpretación y representación; argumentación",
    title: "Las cifras de la humanidad",
    context: "Un informe asegura que la deforestación de una región está bajo control. Estos son sus propios datos.",
    accusation: "Parece que sus informes siempre consiguen que un desastre parezca manejable. Observa estos números. Quiero saber si realmente cuentan la historia que ellos dicen.",
    evidence: [
      { k: "chart", type: "line", title: "Área deforestada por año", unit: "ha", labels: ["2018", "2020", "2022", "2024"], values: [1200, 1500, 1800, 2700] },
      { k: "table", title: "Datos hipotéticos", headers: ["Año", "Área deforestada"], rows: [["2018", "1.200 ha"], ["2020", "1.500 ha"], ["2022", "1.800 ha"], ["2024", "2.700 ha"]] },
    ],
    question: {
      prompt: "Según los datos, ¿en cuál intervalo se presentó el mayor incremento absoluto del área deforestada?",
      options: ["2018-2020.", "2020-2022.", "2022-2024.", "En todos los intervalos ocurrió el mismo incremento."],
      correct: 2,
      why: "Los incrementos fueron 300, 300 y 900 hectáreas. El mayor es el de 2022-2024.",
      wrong: ["De 1.200 a 1.500 van 300. Mira los otros dos intervalos antes de quedarte con el primero.", "300 otra vez. Hay uno que se separa de la línea.", "", "Dos son iguales. El tercero no. Resta."],
    },
    ask: "Has identificado el periodo con mayor aumento. Ahora explícame algo: ¿por qué una gráfica que muestra el aumento total puede ocultar la aceleración del problema?",
    ideas: [
      { id: "ritmo", name: "Distinguir el total del ritmo al que cambia", seen: ["ritmo", "velocidad", "aceler", "cada vez", "mas rapido", "tendencia", "triplic", "tres veces"], counter: "Me hablas del total. Yo pregunté por la velocidad. Entre el segundo intervalo y el tercero pasó algo: dime cuántas veces mayor fue." },
      { id: "calculo", name: "Mostrar las diferencias entre intervalos", seen: ["300", "900", "diferencia", "resta", "restar", "incremento de"], counter: "Hablas de números sin decir ninguno. Hazme las restas delante, una por una." },
      { id: "relativo", name: "Diferenciar cambio absoluto y relativo", seen: ["porcent", "%", "relativ", "proporcion", "absolut", "por ciento", "respecto"], counter: "Novecientas hectáreas. ¿Es mucho o es poco? Depende de contra qué lo midas, y eso no me lo has dicho." },
    ],
    anchors: ["incremento", "total", "ritmo", "300", "900", "porcentaje", "tendencia", "intervalo"],
    hardest: "Lo ves claro. Entonces ponte en su lugar: si tuvieras que defender ese informe sin mentir en ninguna cifra, ¿qué gráfica escogerías y qué dejarías fuera? Quiero saber si reconoces el truco cuando lo haces tú.",
    deepen: {
      line: "Ahora sin gráfica, que las gráficas consuelan. De dos mil dieciocho a dos mil veinticuatro. Quiero el cambio relativo.",
      evidence: [{ k: "table", title: "Datos hipotéticos", headers: ["Año", "Área deforestada"], rows: [["2018", "1.200 ha"], ["2024", "2.700 ha"]] }],
      question: {
        prompt: "¿Cuál fue el incremento porcentual del área deforestada entre 2018 y 2024, respecto al valor de 2018?",
        options: ["55,6 %.", "125 %.", "150 %.", "225 %."],
        correct: 1,
        why: "Aumentó 2.700 − 1.200 = 1.500 ha. 1.500 ÷ 1.200 = 1,25, es decir, 125 % del valor inicial.",
        wrong: ["Dividiste entre el valor final. La pregunta dice respecto a 2018.", "", "1.500 son las hectáreas que aumentó, no un porcentaje.", "225 % es lo que representa 2024 frente a 2018. El incremento es lo que sobra de 100."],
      },
    },
  },
  {
    id: "ecosistema-que-dejaron",
    kind: "experimento",
    area: "ciencias",
    competency: "Explicación de fenómenos e indagación",
    title: "El ecosistema que dejaron de comprender",
    context: "Dos cuencas vecinas se unen en el mismo río. Una conserva el bosque; la otra perdió la mayor parte de su cobertura vegetal.",
    accusation: "Ustedes pueden observar una especie desaparecer y seguir preguntándose por qué algo cambió. Nunca parecen comprender que la naturaleza no funciona mediante piezas aisladas.",
    evidence: [
      { k: "photo", ...CASE_IMAGES.cuencas, title: "CONFLUENCIA DE LAS DOS CUENCAS", marks: [{ text: "ZONA A", at: [210, 150], color: "cyan" }, { text: "ZONA B", at: [1330, 190], color: "amber" }, { text: "AGUA CLARA", at: [300, 250], to: [560, 300], color: "cyan" }, { text: "SEDIMENTOS", at: [1130, 480], to: [975, 365], color: "amber" }] },
      { k: "web", title: "Red trófica del arroyo", nodes: [{ id: "h", name: "Hojarasca", src: CASE_IMAGES.hojarasca.src }, { id: "n", name: "Ninfa de efímera", src: CASE_IMAGES.ninfa.src }, { id: "t", name: "Trucha", src: CASE_IMAGES.trucha.src }], links: [["h", "n"], ["n", "t"]] },
      { k: "table", title: "Datos hipotéticos", headers: ["Variable", "Zona A", "Zona B"], rows: [["Cobertura forestal", "88 %", "32 %"], ["Turbidez del agua", "7 NTU", "24 NTU"], ["Macroinvertebrados (especies)", "17", "9"]] },
    ],
    question: {
      prompt: "La zona B presenta mayor turbidez y menor diversidad de macroinvertebrados. ¿Cuál sería el procedimiento más apropiado para evaluar si la reducción de cobertura forestal contribuye al aumento de turbidez?",
      options: ["Medir una sola vez la turbidez de la zona B y concluir que la deforestación es su única causa.", "Comparar mediciones repetidas de ambas cuencas en diferentes épocas, controlando precipitación, tipo de suelo y actividades humanas.", "Contar únicamente los árboles existentes en la zona A.", "Utilizar la cantidad de especies de mamíferos como única medida de turbidez."],
      correct: 1,
      why: "B repite las mediciones, compara las dos cuencas y controla otras variables que también enturbian el agua. Es la única que permite atribuir parte del cambio a la cobertura.",
      wrong: ["Una medida, una causa y a dormir. Así empezaron casi todos sus errores.", "", "Los árboles de A no te dicen nada del agua de B.", "Un mamífero no es un turbidímetro."],
    },
    ask: "Los datos muestran una asociación. Pero dime: ¿demuestran por sí solos que la pérdida de cobertura forestal causó todos los cambios observados?",
    ideas: [
      { id: "asociacion", name: "Asociación no es causalidad", seen: ["no demuestra", "no prueba", "asociacion", "correlacion", "no es causa", "no significa", "no basta", "no necesariamente", "por si sol"], counter: "Dijiste causa muy rápido. Dos cosas que ocurren juntas pueden tener una tercera detrás. ¿Cuál podría ser aquí?" },
      { id: "variables", name: "Identificar otras variables", seen: ["lluvia", "precipitacion", "suelo", "pendiente", "mineria", "ganad", "actividad", "otras variables", "otros factores", "vertimiento"], counter: "¿Otras causas? Nómbralas. Una ladera más empinada, una mina río arriba. Si no las controlas, no sabes qué estás midiendo." },
      { id: "mecanismo", name: "Explicar el mecanismo: raíces, erosión, sedimento", seen: ["raices", "erosion", "sediment", "arrastr", "retien", "suelo desnudo", "luz", "branquias"], counter: "Me das datos sin explicar cómo. ¿Qué hace una raíz por el agua? Cuéntame el camino desde el árbol hasta el río." },
    ],
    anchors: ["turbidez", "cobertura", "bosque", "variable", "comparar", "causa", "sedimento", "raices"],
    hardest: "Tienes la causa, el mecanismo y las variables. Una última grieta: solo hay dos cuencas en tu estudio. ¿Cuántas necesitarías para que yo no pudiera llamarlo casualidad?",
    deepen: {
      line: "Hay algo que no estás considerando. La ninfa se alimenta de las hojas que caen, y respira por branquias. La trucha se alimenta de la ninfa.",
      evidence: [{ k: "web", title: "Red trófica del arroyo", nodes: [{ id: "h", name: "Hojarasca", src: CASE_IMAGES.hojarasca.src }, { id: "n", name: "Ninfa de efímera", src: CASE_IMAGES.ninfa.src }, { id: "t", name: "Trucha", src: CASE_IMAGES.trucha.src }], links: [["h", "n"], ["n", "t"]] }],
      question: {
        prompt: "Si se tala el bosque de la ribera, ¿qué explicación describe mejor el efecto sobre la población de truchas?",
        options: ["Aumenta, porque con menos hojas el agua tiene más espacio para los peces.", "No cambia, porque la trucha no come hojas.", "Tiende a disminuir: llegan menos hojas y más sedimento, se reducen las ninfas y con ellas el alimento de la trucha.", "Disminuye solo porque las truchas comen tierra."],
        correct: 2,
        why: "El efecto viaja por la red: menos hojarasca y más sedimento afectan a las ninfas, y la trucha depende de ellas aunque nunca pruebe una hoja.",
        wrong: ["¿Más espacio? Un río vacío también es muy espacioso.", "No come hojas. Come lo que come hojas. Sigue la flecha.", "", "El sedimento importa, pero no porque sea su comida."],
      },
    },
  },
  {
    id: "verdad-en-los-informes",
    kind: "documento",
    area: "lectura",
    competency: "Reflexión y evaluación crítica del texto",
    title: "La verdad en los informes",
    context: "Un informe público presenta una intervención como un éxito. Otro texto lo comenta. Este es el segundo.",
    accusation: "No siempre necesitan mentir. A veces basta con seleccionar las cifras que les convienen y dejar el resto fuera del documento.",
    evidence: [
      { k: "document", heading: "Sobre la nueva vía", body: ["El informe municipal presenta la nueva vía como sinónimo de desarrollo. Entre sus beneficios destaca la creación de [azul:300 empleos temporales]. Sin embargo, no estima cuántos de estos puestos permanecerán después de la construcción.", "Por otra parte, un estudio de la cuenca advierte que la remoción de vegetación [rojo:podría aumentar] el arrastre de sedimentos hacia el acueducto. Evaluar el proyecto exige comparar sus beneficios inmediatos con los posibles costos ambientales y sociales de largo plazo."], foot: "Texto elaborado para el ejercicio" },
    ],
    question: {
      prompt: "¿Cuál es la idea central del texto?",
      options: ["La creación de empleos demuestra que cualquier proyecto de infraestructura debe aprobarse.", "Los proyectos viales necesariamente producen daños ambientales irreversibles.", "Los efectos ambientales siempre tienen mayor importancia que los económicos.", "La evaluación del proyecto debe considerar tanto los beneficios inmediatos como sus posibles consecuencias ambientales y sociales a largo plazo."],
      correct: 3,
      why: "La última oración reúne todo lo anterior: el texto pide comparar beneficios y costos, no aprobar ni rechazar.",
      wrong: ["Eso lo diría el informe, no quien lo está cuestionando.", "«Podría» no es «necesariamente». Cambiaste una palabra y con ella todo el texto.", "El texto dice comparar. Tú ya declaraste un ganador.", ""],
    },
    ask: "El texto no afirma que la carretera deba cancelarse. ¿Por qué hay quien interpreta una advertencia sobre evaluación como si fuera una conclusión definitiva? Muéstrame en qué palabras te apoyas.",
    ideas: [
      { id: "modal", name: "Notar el verbo «podría»: posibilidad, no hecho", seen: ["podria", "posib", "no afirma", "no asegura", "condicional", "hipote", "probab"], counter: "Pasaste por encima de una palabra: podría. ¿Qué cambia si la quitas?" },
      { id: "tesis", name: "Separar la tesis de sus evidencias", seen: ["tesis", "idea central", "conclusion", "evidencia", "argumento", "comparar", "evaluar", "exige"], counter: "Me citas un dato y lo llamas conclusión. ¿Qué parte del texto es la idea, y cuáles solo la sostienen?" },
      { id: "omision", name: "Ver lo que el informe deja fuera", seen: ["no estima", "omite", "no dice", "falta", "temporal", "deja fuera", "selecc", "despues de la construccion"], counter: "Trescientos empleos. Hay una palabra pegada a ese número que el informe preferiría que no leyeras. ¿Cuál?" },
    ],
    anchors: ["texto", "podria", "evaluar", "beneficios", "costos", "empleos temporales", "conclusion"],
    hardest: "Leíste bien al autor. Ahora sospecha de él: también eligió qué contar. ¿Qué dato favorable a la vía pudo haber callado, y cómo lo buscarías?",
    deepen: {
      line: "Una sola palabra puede mover a trescientas personas de un lado al otro. Vuelve sobre la primera parte.",
      evidence: [{ k: "document", heading: "Fragmento", body: ["Entre sus beneficios destaca la creación de [azul:300 empleos temporales]. [naranja:Sin embargo], no estima cuántos de estos puestos permanecerán después de la construcción."], foot: "Texto elaborado para el ejercicio" }],
      question: {
        prompt: "En el fragmento, la expresión «sin embargo» cumple la función de",
        options: ["agregar un segundo beneficio a la lista.", "introducir una limitación que matiza el beneficio que se acaba de mencionar.", "explicar la causa de la creación de empleos.", "resumir todo lo dicho en el texto."],
        correct: 1,
        why: "«Sin embargo» es un conector de contraste: tras el dato favorable, señala lo que el informe no estimó.",
        wrong: ["Lo que sigue no es un beneficio, es un hueco.", "", "No hay ninguna causa ahí. Hay una objeción.", "Un resumen llega al final. Esto es un giro."],
      },
    },
  },
  {
    id: "warning-they-ignored",
    kind: "ingles",
    area: "ingles",
    competency: "Comprensión y comunicación en lengua inglesa",
    title: "The warning they ignored",
    context: "A public notice for a community that monitors the water of its river. The document is in English.",
    lang: "en",
    accusation: "They claim that everyone was informed. Let's see whether that is true.",
    evidence: [
      { k: "document", heading: "RIVER WATCH: COMMUNITY NOTICE", body: ["Volunteers meet at the north bridge every Saturday at 7:00 a.m. to collect water samples. Participants must wear closed shoes and bring a reusable bottle.", "The team provides [azul:testing kits], but participants must arrange [rojo:their own transportation]. Results are published on the community website at the end of each month."], foot: "Written for this exercise" },
    ],
    question: {
      prompt: "What is the main purpose of the notice?",
      options: ["To recruit volunteers and explain the requirements for participating in the water-monitoring program.", "To explain how to build a water-treatment plant.", "To announce the cancellation of the community program.", "To advertise transportation services for volunteers."],
      correct: 0,
      why: "The notice says when and where volunteers meet, what they must wear and bring, and what the team provides: it invites people and sets the conditions.",
      wrong: ["", "They collect samples. Nobody is building anything.", "Every Saturday. That does not sound cancelled.", "Read it again: transportation is exactly what they do not offer."],
    },
    ask: "You understood the announcement. But did you notice that providing equipment does not mean providing transportation? Explain the difference, in English or in Spanish.",
    ideas: [
      { id: "provide", name: "What the team provides", seen: ["kit", "equipment", "equipo", "provide", "testing", "materiales", "entrega", "da los"], counter: "You skipped half of it. What does the team actually give them? One thing. Name it." },
      { id: "arrange", name: "What volunteers must arrange", seen: ["own", "arrange", "their own", "por su cuenta", "transporte propio", "propio", "organiz", "ellos mismos", "must"], counter: "Then who takes them to the bridge? The notice says it with a single verb. Find it." },
      { id: "but", name: "The word but marks the contrast", seen: ["but", "pero", "however", "sin embargo", "contrast"], counter: "There is a small word between the kits and the transportation. Three letters. It changes everything." },
    ],
    anchors: ["kit", "transport", "volunteer", "provide", "arrange", "own", "bridge"],
    hardest: "Good. Now tell me who could not come. An old man with no car, at seven in the morning. Was he informed, or was he excluded politely?",
    deepen: {
      line: "Read the second paragraph again. Slowly. Most people answer what they expected to read.",
      evidence: [{ k: "document", heading: "RIVER WATCH: COMMUNITY NOTICE", body: ["The team provides [azul:testing kits], but participants must arrange [rojo:their own transportation]. Results are published on the community website at the end of each month."], foot: "Written for this exercise" }],
      question: {
        prompt: "What does the notice imply about transportation?",
        options: ["The team provides free transportation.", "Volunteers must organize their own transportation.", "Volunteers are not allowed to use private vehicles.", "Transportation is included in the testing kit."],
        correct: 1,
        why: "«Participants must arrange their own transportation» means each volunteer is responsible for getting there.",
        wrong: ["Kits, yes. Rides, no. You mixed them up.", "", "It says nothing about forbidding cars.", "A bus does not fit in a testing kit."],
      },
    },
  },
];

const AUTHORED = new Map(AUTHORED_CASES.map((c) => [c.id, c]));

const built = new Map<string, CaseFile>();

/** Any case by its id. A generated one ("template:seed") is built once: the panel depends on getting the same object every time. */
export function getCase(id: string | null | undefined): CaseFile | undefined {
  if (!id) return undefined;
  const written = AUTHORED.get(id);
  if (written) return written;
  const [template, seed] = id.split(":");
  if (!isTemplate(template) || !/^\d{1,9}$/.test(seed ?? "")) return undefined;
  const known = built.get(id);
  if (known) return known;
  if (built.size > 60) built.clear();
  const made = buildCase(template, Number(seed));
  built.set(id, made);
  return made;
}

/** One case before each chapter: the five written ones fixed, the others drawn without repeating a template. */
export function planCases(seed: number): string[] {
  const pool = [...TEMPLATE_IDS];
  let s = (seed % 2147483646) + 1;
  const next = () => (s = (s * 48271) % 2147483647);
  const draw = () => {
    const [t] = pool.splice(next() % pool.length, 1);
    return `${t}:${next() % 1_000_000}`;
  };
  const w = AUTHORED_CASES.map((c) => c.id);
  return [w[0], w[1], draw(), w[2], draw(), w[3], draw(), w[4], draw(), draw()];
}

const AREA: Record<CaseArea, ChallengeArea> = { sociales: "sociales", matematicas: "matematicas", ciencias: "ciencias", lectura: "lectura", ingles: "lectura" };

/** The same case for the evaluator and the model of the debates: her ideas are the traps, the board is the table. */
export function caseAsChallenge(c: CaseFile): Challenge {
  const table = [...c.evidence, ...c.deepen.evidence].find((e): e is Extract<Evidence, { k: "table" }> => e.k === "table");
  const q = c.question;
  return {
    id: c.id,
    area: AREA[c.area],
    tier: 3,
    title: c.title,
    simulation: true,
    context: c.context,
    provocation: c.accusation,
    position: `${q.prompt} La respuesta correcta es: ${q.options[q.correct]} Ella le pidió: ${c.ask}`,
    ...(table ? { data: { caption: table.title, headers: table.headers, rows: table.rows } } : {}),
    traps: c.ideas,
    anchors: c.anchors,
    facts: [{ claim: q.why, source: "Datos del ejercicio" }],
    fallbackCounter: c.hardest,
    fallbackEvidence: c.deepen.line,
  };
}
