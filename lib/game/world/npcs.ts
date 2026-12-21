/**
 * La gente del mundo abierto: quiénes son, cómo se ven, qué dicen al pasar y
 * de qué se puede hablar con cada uno. Sus temas enseñan contenidos de Saber 11
 * con ejemplos y voces propias de la aldea de El Dorado.
 */
import { SAGE } from "@/components/avatar/SageWizard";
import { NPC_SABER11_TOPICS } from "./npc-saber11";
import { NPC_SABER11_PROFUNDOS } from "./npc-saber11-profundo";
import { NPC_SABER11_ALDEA } from "./npc-saber11-aldea";
import { NPC_SABER11_EXPEDICION } from "./npc-saber11-expedicion";
import { NPC_SABER11_MAESTRIA } from "./npc-saber11-maestria";
import { NPC_SABER11_LECTURA } from "./npc-saber11-lectura";
import { NPC_SABER11_TEORIA } from "./npc-saber11-teoria";

export type NpcId = "sabio" | "cacique" | "rosa" | "yuma" | "chia" | "iraca" | "tomas" | "efrain" | "guardiana" | "luz" | "bruja" | "ramiro" | "posadera" | "tadeo" | "kale" | "gaspar" | "sepulturero" | "sargento" | "nayra" | "brakko" | "caronte" | "mefisto" | "alma" | "valkiria" | "aldric" | "kira" | "thorgar" | "vulkan" | "marinero" | "pescador";

export type Topic = { id: string; pregunta: string; lineas: string[]; /** Audio por línea, en el mismo orden que lineas. */ voz?: (string | null)[] };

export type NpcDef = {
  nombre: string;
  titulo: string;
  /** Color de su placa de nombre y su marco. */
  color: string;
  config?: unknown;
  shopId?: string;
  /** Lo que dice al pasar cerca (burbuja). */
  ambiente: string[];
  saludo: string[];
  temas: Topic[];
  /** Voz del saludo y de las respuestas de continuación. */
  vozSaludo?: string;
  vozContinuacion?: string;
  /** Fragmentos de voz para el comienzo de la Prueba del Sabio. */
  vozPrueba?: string[];
  /** Audios ambientales alineados por índice con ambiente. */
  vozAmbiente?: (string | null)[];
  /** Voces de líneas narrativas fijas, indexadas por su texto exacto. */
  vozLineas?: Record<string, string>;
  /** Pelea contra las criaturas que se le acercan. */
  luchador?: boolean;
};

const BASE: Record<Exclude<NpcId, "bruja" | "ramiro" | "posadera" | "tadeo" | "kale" | "gaspar" | "sepulturero" | "sargento" | "nayra" | "brakko" | "caronte" | "mefisto" | "alma" | "valkiria" | "aldric" | "kira" | "thorgar" | "vulkan" | "marinero" | "pescador">, NpcDef> = {
  sabio: {
    nombre: "El Sabio",
    titulo: "Guardián de la Ciudad del Saber",
    color: "#8a6cff",
    config: SAGE,
    ambiente: ["La niebla avanza cuando nadie repasa…", "¿Ya pasaste por la fogata hoy?", "Cada esquirla cuenta."],
    vozAmbiente: [
      "/audio/el-dorado/dialogos/sabio/La niebla avanza-El sabio.mp3",
      "/audio/el-dorado/dialogos/sabio/Ya pasaste por la fogata-El sabio.mp3",
      "/audio/el-dorado/dialogos/sabio/Cada esquirla cuenta-El sabio.mp3",
    ],
    saludo: ["Aquí estás. ¿En qué te ayudo?"],
    vozSaludo: "/audio/el-dorado/dialogos/sabio/Aqui estas en que te ayudo-El sabio.mp3",
    vozLineas: {
      "¿En qué te ayudo, aprendiz?": "/audio/el-dorado/dialogos/sabio/En que te ayudo-El sabio.mp3",
      "Por fin llegas. Soy el Sabio, el último que todavía recuerda cómo era la Ciudad del Saber.": "/audio/el-dorado/dialogos/sabio/Por fin llegas-El sabio.mp3",
      "Aquí se guardaba todo lo que la gente sabía. Hasta que llegó el Olvido: una niebla que se come el conocimiento.": "/audio/el-dorado/dialogos/sabio/Aqui se guardaba todo-El sabio.mp3",
      "Lo que quedó son esquirlas, pedacitos de saber regados por la selva. Las criaturas de la niebla las cuidan.": "/audio/el-dorado/dialogos/sabio/Lo que quedó son-El sabio.mp3",
      "No se vencen con fuerza. Se vencen recordando: cada idea que aciertes es un golpe contra la niebla.": "/audio/el-dorado/dialogos/sabio/No se vencen con fuerza-El sabio.mp3",
      "Antes de entrar, toma estas tres esquirlas. Léelas con calma: las vas a necesitar en tu primera pelea.": "/audio/el-dorado/dialogos/sabio/Antes de entrar toma estas-El sabio.mp3",
      "Las criaturas de la niebla te persiguen si te ven. Cuando te toquen, pelearás respondiendo: cada acierto es un golpe.": "/audio/el-dorado/dialogos/sabio/Las criaturas de la niebla te persiguen-El sabio.mp3",
      "Responde rápido y el golpe es crítico. Tres aciertos seguidos cargan tu **Destello**.": "/audio/el-dorado/dialogos/sabio/Responde rapido y el golpe es criticto-El sabio.mp3",
      "En la Pradera del Colibrí, al norte, andan unos **Olvidadizos**. Libera a tres y vuelve más fuerte.": "/audio/el-dorado/dialogos/sabio/En la Pradera del Colibrí-El sabio.mp3",
    },
    vozPrueba: [
      "/audio/el-dorado/dialogos/sabio/Repetir la prueba del sabio 1.mp3",
      "/audio/el-dorado/dialogos/sabio/Repetir la prueba del sabio 2.mp3",
    ],
    temas: [
      {
        id: "olvido",
        pregunta: "¿Qué es el Olvido?",
        lineas: [
          "Una niebla que se alimenta de lo que la gente deja de usar. Lo que no repasas, se lo come.",
          "Por eso sus criaturas no caen a golpes: caen cuando recuerdas. Cada acierto les quita niebla.",
        ],
        voz: [
          "/audio/el-dorado/dialogos/sabio/Una niebla que se alimenta-El sabio.mp3",
          "/audio/el-dorado/dialogos/sabio/Por eso sus criaturas no caen-El sabio.mp3",
        ],
      },
      {
        id: "fuerza",
        pregunta: "¿Cómo me hago más fuerte?",
        lineas: [
          "Ganando experiencia. Cada acierto y cada criatura liberada te la dan; al subir de nivel aguantas más y golpeas más duro.",
          "Las fogatas te curan y te dejan repasar. Y si respondes rápido, el golpe es crítico.",
          "Las preguntas de **aplicar** valen más. Son las que más se parecen a la prueba de verdad.",
        ],
        voz: [
          "/audio/el-dorado/dialogos/sabio/Ganando experiencia cada acierto-El sabio.mp3",
          "/audio/el-dorado/dialogos/sabio/Las fogatas te curan-El sabio.mp3",
          "/audio/el-dorado/dialogos/sabio/Las preguntas de aplicar valen mas-El sabio.mp3",
        ],
      },
      {
        id: "esquirlas",
        pregunta: "¿Cómo se vuelve dorada una esquirla?",
        lineas: [
          "Acertándola en días distintos. Acertar cinco veces la misma tarde no es recordar: es repetir.",
          "Cuando una idea vuelve justo cuando la ibas a olvidar y la aciertas, se queda. Eso es **repaso espaciado**.",
        ],
        voz: [
          "/audio/el-dorado/dialogos/sabio/Acertandola en dias distintos-El sabio.mp3",
          "/audio/el-dorado/dialogos/sabio/Cuando una idea vuelve justo-El sabio.mp3",
        ],
      },
    ],
  },
  cacique: {
    nombre: "Cacique Guatavita",
    titulo: "Jefe de la aldea",
    color: "#f2c14e",
    shopId: "char:cacique-dorado",
    ambiente: ["Mis abuelos ofrecían oro a la laguna.", "La aldea te debe mucho, aprendiz."],
    vozAmbiente: [
      "/audio/el-dorado/dialogos/cacique/Mis abuelos ofrecian-Cacique Guatavita.mp3",
      "/audio/el-dorado/dialogos/cacique/La aldea te debe-Cacique Guatavita.mp3",
    ],
    saludo: ["Bienvenido a Guatavita. Pocos se atreven a cruzar la niebla."],
    vozSaludo: "/audio/el-dorado/dialogos/cacique/Welcome-Cacique Guatavita.mp3",
    vozContinuacion: "/audio/el-dorado/dialogos/cacique/Algo más-Cacique Guatavita.mp3",
    temas: [
      {
        id: "dorado",
        pregunta: "¿Por qué le dicen El Dorado?",
        lineas: [
          "Por una ceremonia muisca: el nuevo cacique se cubría de polvo de oro y entraba en balsa a la laguna de Guatavita a ofrecer tesoros.",
          "Los europeos oyeron la historia y se imaginaron una ciudad entera de oro. Nunca existió… pero el saber de este pueblo sí.",
        ],
        voz: [
          "/audio/el-dorado/dialogos/cacique/Por qué le dicen El Dorado1-Cacique Guatavita.mp3",
          "/audio/el-dorado/dialogos/cacique/Por qué le dicen El Dorado2-Cacique Guatavita.mp3",
        ],
      },
      {
        id: "homeostasis",
        pregunta: "¿Qué es la homeostasis?",
        lineas: [
          "Es cómo el cuerpo mantiene estable su interior aunque afuera todo cambie.",
          "Si hace calor, **sudas**: el agua se evapora y te enfría. Si hace frío, **tiritas**: los músculos se mueven y producen calor.",
          "Con el azúcar igual: después de comer, el páncreas suelta **insulina** y la glucosa baja. En ayunas suelta **glucagón** y la glucosa sube.",
        ],
        voz: [
          "/audio/el-dorado/dialogos/cacique/Qué es la homeostasis 1-Cacique Guatavita.mp3",
          "/audio/el-dorado/dialogos/cacique/Qué es la homeostasis 2-Cacique Guatavita.mp3",
          "/audio/el-dorado/dialogos/cacique/Qué es la homeostasis 3-Cacique Guatavita.mp3",
        ],
      },
    ],
  },
  rosa: {
    nombre: "Doña Rosa",
    titulo: "Curandera y comerciante",
    color: "#ff7aa8",
    shopId: "char:pirata",
    ambiente: ["¡Pociones frescas, mijo!", "Plumas de búho, para cuando dudes."],
    saludo: ["¡Ay, qué bueno verte entero! ¿Vas a llevar algo?"],
    temas: [
      {
        id: "celula",
        pregunta: "¿De qué está hecha una célula?",
        lineas: [
          "Toda célula tiene **membrana**, citoplasma y material genético. Las bacterias son **procariotas**: su ADN anda suelto, sin núcleo.",
          "Las tuyas son **eucariotas**: guardan el ADN en un núcleo y tienen organelos.",
          "La **mitocondria** saca energía de la glucosa, el **cloroplasto** (solo en plantas y algas) hace fotosíntesis y los **ribosomas** arman proteínas.",
        ],
      },
    ],
  },
  yuma: {
    nombre: "Yuma",
    titulo: "Cazadora de la aldea",
    color: "#7fd06a",
    shopId: "char:arquera",
    ambiente: ["Los lobos andan raros desde que llegó la niebla.", "Shh… se oyen pasos en el bosque."],
    vozAmbiente: [
      "/audio/el-dorado/dialogos/yuma/Los lobos andan raros-Yuma.mp3",
      "/audio/el-dorado/dialogos/yuma/Shh... se oyen pasos-Yuma.mp3",
    ],
    saludo: ["Hola. Si vas para el bosque, ojo con la manada."],
    vozSaludo: "/audio/el-dorado/dialogos/yuma/Hola si vas para el bosque-Yuma-cazadora.mp3",
    vozContinuacion: "/audio/el-dorado/dialogos/yuma/Algo más-Yuma Cazadora.mp3",
    temas: [
      {
        id: "cadenas",
        pregunta: "¿Cómo pasa la energía en la selva?",
        lineas: [
          "Empieza en los **productores**: las plantas atrapan la luz del sol. Los herbívoros se las comen y los carnívoros a los herbívoros.",
          "En cada paso se pierde casi todo como calor: más o menos solo un **10 %** de la energía llega al siguiente nivel.",
          "Por eso hay muchas plantas, menos venados y poquísimos jaguares. Y los **descomponedores** devuelven los nutrientes al suelo.",
        ],
        voz: [
          "/audio/el-dorado/dialogos/yuma/Como pasa la energia 1-Yuma.mp3",
          "/audio/el-dorado/dialogos/yuma/Como pasa la energia 2-Yuma.mp3",
          "/audio/el-dorado/dialogos/yuma/Como pasa la energia 3-Yuma.mp3",
        ],
      },
    ],
  },
  chia: {
    nombre: "Chía",
    titulo: "Niña curiosa de la aldea",
    color: "#7ad7ff",
    shopId: "char:hada",
    ambiente: ["¡Te tengo una adivinanza!", "¿Me ayudas con la tarea?", "Mi mamá dice que el que repasa no olvida."],
    saludo: ["¡Hola! ¿Jugamos a las preguntas? Si aciertas te doy algo."],
    temas: [],
  },
  iraca: {
    nombre: "Iraca",
    titulo: "Chamana de la laguna",
    color: "#55d6be",
    shopId: "char:chamana-laguna",
    ambiente: ["El agua recuerda lo que la gente olvida.", "Siéntate a repasar, viajero."],
    saludo: ["La laguna te estaba esperando."],
    temas: [
      {
        id: "estudiar",
        pregunta: "¿Cómo se estudia para no olvidar?",
        lineas: [
          "Tres secretos. Uno: **pregúntate** en vez de releer. Sacar la idea de tu cabeza la fortalece más que volver a verla.",
          "Dos: **repasa espaciado**. Un poco hoy, otro poco en unos días, cuando ya casi se te olvidaba.",
          "Tres: **duerme**. Mientras duermes, el cerebro guarda lo que aprendiste en el día.",
        ],
      },
    ],
  },
  tomas: {
    nombre: "Tomás",
    titulo: "Explorador de ruinas",
    color: "#e0a05a",
    shopId: "char:explorador-ruinas",
    ambiente: ["Mi brújula no sirve, pero mi cuaderno sí.", "Estas ruinas tienen más de mil años… o eso creo."],
    saludo: ["¡Eh, por aquí! ¿Vienes a ver mis apuntes?"],
    temas: [
      {
        id: "prueba",
        pregunta: "¿Qué mide la prueba de Ciencias Naturales?",
        lineas: [
          "Anoté lo que dice el Icfes. Mide tres cosas: que **uses** lo que sabes, que **expliques** por qué pasan los fenómenos y que sepas **indagar**.",
          "La parte de biología pregunta por **herencia**, **homeostasis**, **relaciones entre seres vivos**, **evolución** y **energía**. Justo lo de esta selva.",
        ],
      },
      {
        id: "consejos",
        pregunta: "Dame un consejo para la prueba.",
        lineas: [
          "Lee la pregunta completa antes de mirar las opciones. Muchas trampas están en una sola palabra: «siempre», «nunca», «excepto».",
          "Si hay una gráfica o una tabla, la respuesta casi siempre sale de ahí, no de tu memoria.",
          "Y descarta: si dos opciones dicen lo mismo con otras palabras, ninguna de las dos suele ser la buena.",
        ],
      },
    ],
  },
  efrain: {
    nombre: "Don Efraín",
    titulo: "Minero de las grutas",
    color: "#c0a080",
    shopId: "char:minero",
    ambiente: ["De esa cueva no sale nadie igual.", "Se oyen huesos chocando allá adentro…"],
    saludo: ["Muchacho, ¿tú también vienes por la cueva?"],
    temas: [
      {
        id: "herencia",
        pregunta: "¿Por qué me parezco a mis papás?",
        lineas: [
          "Por los **genes**: pedacitos de ADN con instrucciones. De cada gen recibes una copia de tu mamá y otra de tu papá; cada versión es un **alelo**.",
          "Si un alelo es **dominante** (A), basta una copia para que se note. El **recesivo** (a) solo se ve si tienes dos: aa.",
          "Dos papás Aa pueden tener un hijo aa. En promedio, de cada 4 hijos, 3 muestran el rasgo dominante y 1 el recesivo.",
        ],
      },
    ],
  },
  guardiana: {
    nombre: "Guardiana",
    titulo: "Centinela de la niebla",
    color: "#b06cff",
    shopId: "char:guardiana-niebla",
    ambiente: ["Más allá del río, la niebla muerde.", "Vuelve cuando seas más fuerte."],
    saludo: ["Alto. El Bosque de la Niebla no es para cualquiera."],
    temas: [
      {
        id: "evolucion",
        pregunta: "¿Cómo cambian las especies?",
        lineas: [
          "Por **selección natural**. Dentro de una población nadie es idéntico: hay **variación**, y mucha se hereda.",
          "Los que tienen rasgos que sirven en su ambiente sobreviven y tienen más crías, y esos rasgos se vuelven comunes.",
          "Ojo: no es que un animal cambie porque lo necesite. La población cambia porque unos dejan más descendientes que otros.",
        ],
      },
    ],
  },
  luz: {
    nombre: "Luz",
    titulo: "Astrónoma de las ruinas",
    color: "#ffd76a",
    shopId: "char:archimago",
    ambiente: ["De noche se ven todas las estrellas desde aquí.", "Todo empieza con la luz del sol."],
    saludo: ["Buenas. Estaba midiendo la sombra de los pilares."],
    temas: [
      {
        id: "energia",
        pregunta: "¿De dónde sacan energía los seres vivos?",
        lineas: [
          "Las plantas hacen **fotosíntesis**: con luz, agua y CO₂ fabrican glucosa y sueltan oxígeno.",
          "Luego casi todos hacemos **respiración celular** en las mitocondrias: quemamos esa glucosa con oxígeno y sacamos **ATP**, la energía que usa la célula.",
          "Una es casi la reversa de la otra. Por eso el oxígeno que respiras lo soltó alguna planta o alga.",
        ],
      },
    ],
  },
};

// Lady Moira explica en español; deja el inglés para las preguntas y los ejercicios.
const BRUJA: NpcDef = {
  nombre: "Lady Moira",
  titulo: "La Bruja del Inglés",
  color: "#c06cff",
  shopId: "char:hechicera",
  ambiente: ["¡Doble, doble, trabajo y problemas…!", "¿Te animas a aprender inglés, pequeño?", "¡Mis pociones necesitan las palabras correctas!"],
  saludo: ["Vaya, vaya… ¡Tenemos una visita! Aquí aprenderás inglés conmigo. ¿Tienes el valor de intentarlo?"],
  temas: [
    {
      id: "who",
      pregunta: "Who are you?",
      lineas: [
        "Soy **Lady Moira**, la Bruja del Inglés. Vengo de muy lejos… en mi escoba, por supuesto.",
        "(Es la bruja del inglés: vino de muy lejos en su escoba.)",
      ],
    },
    {
      id: "tips",
      pregunta: "Any tips for the English test?",
      lineas: [
        "Escucha con atención, querida. Primero: **lee la oración completa** antes de elegir una palabra.",
        "Segundo: fíjate en las expresiones de tiempo. **Yesterday** suele indicar pasado, **now** puede señalar una acción en progreso y **every day** indica una rutina en presente simple.",
        "(Lee toda la frase y fíjate en las palabras de tiempo: te dicen qué tiempo verbal va.)",
      ],
    },
  ],
};

const NUEVOS: Record<"ramiro" | "posadera" | "tadeo" | "kale" | "gaspar" | "sepulturero" | "marinero" | "pescador", NpcDef> = {
  ramiro: {
    nombre: "Capitán Ramiro",
    titulo: "Lanchero del Río Funza",
    color: "#4aa8ff",
    shopId: "char:vikingo",
    ambiente: ["¡El río sube con la luna!", "Un barco flota por el empuje del agua, muchacho.", "¿Ves los orcos al norte? Mal asunto."],
    saludo: ["¡Ahoy, aprendiz! Bienvenido al Puerto del Río."],
    temas: [
      { id: "flotar", pregunta: "¿Por qué flota un barco tan pesado?", lineas: [
        "Por el **empuje**: el agua empuja hacia arriba con una fuerza igual al peso del agua que el barco desplaza. Eso es el principio de **Arquímedes**.",
        "Un barco es hueco: ocupa mucho volumen y desplaza mucha agua. Una piedra del mismo peso es pequeñita y se hunde.",
        "Por eso flota lo que tiene menos **densidad** promedio que el agua.",
      ] },
      { id: "densidad", pregunta: "¿Qué es la densidad?", lineas: [
        "Cuánta masa cabe en un volumen: **densidad = masa / volumen**.",
        "El aceite es menos denso que el agua: por eso queda encima. El hierro es más denso: se hunde… a menos que lo hagas barco.",
      ] },
    ],
  },
  posadera: {
    nombre: "Doña Pacha",
    titulo: "Posadera del puerto",
    color: "#ff9a5a",
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_female_elderly" },
      hair: { id: "hair_bangs_bun", colors: { color_1: "hair.ulpc.gray" } },
      hat: { id: "hat_headband_kerchief", colors: { color_1: "cloth.ulpc.red" } },
      clothes: { id: "torso_clothes_blouse", colors: { color_1: "cloth.ulpc.white" } },
      apron: { id: "torso_aprons_apron", colors: { color_1: "cloth.ulpc.orange" } },
      legs: { id: "legs_skirts_plain", colors: { color_1: "cloth.ulpc.maroon" } },
    }, "body.ulpc.bronze", "female"),
    ambiente: ["¡Sancocho caliente!", "En mi posada se duerme como piedra."],
    saludo: ["¡Mijo, pase y descanse! ¿Le preparo cama?"],
    temas: [
      { id: "porcentajes", pregunta: "¿Cómo saca las cuentas de la posada?", lineas: [
        "Con **porcentajes**, mijo. Si la noche vale 40 y hago 25 % de descuento, quito la cuarta parte: 10. Queda en 30.",
        "Y si subo 10 % los precios, multiplico por 1,1. Truco de la casa: 10 % es correrle la coma un puesto.",
      ] },
    ],
  },
  tadeo: {
    luchador: true,
    nombre: "Fray Tadeo",
    titulo: "Monje del páramo",
    color: "#cbc068",
    shopId: "char:samurai",
    ambiente: ["El páramo es una fábrica de agua.", "Respira despacio. Aquí arriba hay menos aire."],
    saludo: ["Bienvenido a Sumapaz, el páramo más grande del mundo."],
    temas: [
      { id: "paramo", pregunta: "¿Por qué es importante el páramo?", lineas: [
        "Los páramos son como **esponjas**: los frailejones y el musgo atrapan el agua de la niebla y la sueltan poco a poco a los ríos.",
        "De aquí sale buena parte del agua que toman las ciudades. Si se daña el páramo, se seca la llave.",
      ] },
      { id: "estadistica", pregunta: "¿Media, mediana o moda?", lineas: [
        "**Media** es el promedio: sumas y divides. **Mediana** es el dato del medio cuando los ordenas. **Moda** es el que más se repite.",
        "En 2, 3, 3, 8 y 9: la media es 5, la mediana 3 y la moda 3. Fíjate cómo el 9 jala la media hacia arriba.",
      ] },
    ],
  },
  kale: {
    nombre: "Kalé",
    titulo: "Espantapájaros viajero",
    color: "#ffb43d",
    shopId: "char:calabaza",
    ambiente: ["¡Qué calor hace en la Tatacoa!", "Aquí antes había un mar, ¿sabías?"],
    saludo: ["¡Buenas! No te asustes, solo soy un espantapájaros que aprendió a hablar."],
    temas: [
      { id: "tatacoa", pregunta: "¿Cómo se formó este desierto?", lineas: [
        "La Tatacoa no es un desierto de verdad: es un **bosque seco tropical** que se erosionó. Llueve poco y el agua y el viento tallaron estas cárcavas.",
        "Aquí encuentran **fósiles** de animales de hace millones de años: tortugas gigantes, cocodrilos… pistas de que antes había mucha agua.",
      ] },
      { id: "estados", pregunta: "¿Por qué se evapora el agua tan rápido aquí?", lineas: [
        "El calor le da energía a las moléculas del agua y se escapan como vapor: eso es **evaporación**, pasar de **líquido a gas**.",
        "Al revés, cuando el vapor se enfría se vuelve gotitas: **condensación**. Así se forman las nubes.",
      ] },
    ],
  },
  gaspar: {
    luchador: true,
    nombre: "Sir Gaspar",
    titulo: "Caballero escapado",
    color: "#c8d0dc",
    shopId: "char:caballero",
    ambiente: ["Los orcos me quitaron la espada…", "Escapé de esa fortaleza por un pelo."],
    saludo: ["¡Un aliado! Pensé que nadie vendría por aquí."],
    temas: [
      { id: "derechos", pregunta: "¿Qué son los derechos fundamentales?", lineas: [
        "Son los más básicos: la **vida**, la **igualdad**, la **libertad de expresión**, la **educación** de los niños… Están en la Constitución de 1991.",
        "Si alguien te los vulnera, la **tutela** obliga a un juez a decidir rápido. ¡Hasta los caballeros la usamos!",
      ] },
      { id: "separacion", pregunta: "¿Por qué hay tres ramas del poder?", lineas: [
        "Para que nadie tenga todo el poder: el **Congreso** hace leyes, el **presidente** las ejecuta y los **jueces** resuelven conflictos.",
        "Se vigilan entre ellas: eso se llama **pesos y contrapesos**.",
      ] },
    ],
  },
  sepulturero: {
    nombre: "Don Ezequiel",
    titulo: "Sepulturero",
    color: "#9a8ac8",
    shopId: "char:esqueleto",
    ambiente: ["Shhh… que los muertos estudian.", "De noche salen los que nunca repasaron."],
    saludo: ["Buenas noches… o días. Aquí abajo nunca se sabe."],
    temas: [
      { id: "lectura", pregunta: "¿Cómo leo mejor un texto difícil?", lineas: [
        "Primero el **título** y la primera línea de cada párrafo: así sabes de qué va. Luego lees completo.",
        "Pregúntate: ¿qué **opina** el autor y con qué **argumentos**? Las preguntas del Icfes casi siempre buscan eso.",
        "Y no confundas lo que dice el texto con lo que tú sabes del tema. Responde con el texto.",
      ] },
    ],
  },
  marinero: {
    nombre: "Mateo el Marinero", titulo: "Tripulante del vapor", color: "#78c9e8",
    config: arma({ body: { id: "body" }, head: { id: "heads_human_male" }, clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.forest" } }, legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.brown" } }, hat: { id: "hat_headband_kerchief", colors: { color_1: "cloth.ulpc.blue" } } }, "body.ulpc.bronze"),
    ambiente: ["¡Sujeta bien la cuerda!", "El vapor mantiene la caldera trabajando.", "Con esta corriente llegamos antes del anochecer."],
    saludo: ["Soy Mateo, marinero del vapor. ¿Vienes a conocer cómo se mueve una embarcación?"],
    temas: [
      { id: "corriente", pregunta: "¿La corriente cambia la velocidad del barco?", lineas: [
        "La velocidad respecto a la orilla depende de la velocidad del barco respecto al agua y de la corriente. Si ambas van en el mismo sentido, se suman; si van en sentidos opuestos, se restan.",
        "En una pregunta de Saber 11 identifica el sistema de referencia: no es lo mismo medir desde la cubierta que desde la orilla.",
      ] },
      { id: "fuerzas", pregunta: "¿Qué fuerzas actúan sobre una embarcación?", lineas: [
        "El peso actúa hacia abajo y el empuje del agua hacia arriba. También hay resistencia del agua y una fuerza de propulsión que permite avanzar.",
        "Cuando las fuerzas verticales se equilibran, el barco puede flotar sin acelerar hacia arriba ni hacia abajo.",
      ] },
    ],
  },
  pescador: {
    nombre: "Lina la Pescadora", titulo: "Guardiana de la Laguna", color: "#77c99a",
    config: arma({ body: { id: "body" }, head: { id: "heads_human_female" }, hair: { id: "hair_bangs_bun", colors: { color_1: "hair.ulpc.brown" } }, clothes: { id: "torso_clothes_blouse", colors: { color_1: "cloth.ulpc.white" } }, apron: { id: "torso_aprons_apron", colors: { color_1: "cloth.ulpc.forest" } }, legs: { id: "legs_skirts_plain", colors: { color_1: "cloth.ulpc.brown" } } }, "body.ulpc.bronze", "female"),
    ambiente: ["Hoy el agua está tranquila; los peces se acercan a la orilla.", "No saques más peces de los que la laguna puede recuperar.", "Las aves también dependen de lo que vive bajo el agua."],
    saludo: ["Soy Lina. Cuido esta laguna y conozco las especies que viven en ella."],
    temas: [
      { id: "red-trofica", pregunta: "¿Qué ocurre si desaparece una especie de la laguna?", lineas: [
        "Una red trófica conecta productores, consumidores y descomponedores. Si una población cae, puede afectar a las especies que se alimentan de ella y a sus depredadores.",
        "No basta con observar una especie aislada: analiza las relaciones y predice cómo cambia el ecosistema.",
      ] },
      { id: "sostenibilidad", pregunta: "¿Cómo se pesca sin agotar el ecosistema?", lineas: [
        "La pesca sostenible respeta temporadas, tallas mínimas y límites de captura. Así permite que las poblaciones se reproduzcan.",
        "Si se extraen individuos más rápido de lo que la población se recupera, disminuye la biodiversidad y se altera el equilibrio del ecosistema.",
      ] },
    ],
  },
};


function arma(pieces: Record<string, unknown>, skin = "body.ulpc.light", bodyType = "male") {
  return {
  v: 1, bodyType, skin, eyes: "eye.ulpc.brown", animation: "idle",
  pieces: { shadow: { id: "shadow" }, ...pieces },
  };
}

/** Guerreros del mundo: patrullan y se dan con las criaturas de la niebla. */
const GUERREROS: Record<"sargento" | "nayra" | "brakko", NpcDef> = {
  sargento: {
    nombre: "Sargento Abril",
    titulo: "Guardia de los caminos",
    color: "#c9d3e0",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_male" },
      armour: { id: "torso_armour_plate" }, arms: { id: "arms_armour" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      hat: { id: "hat_helmet_greathelm" }, weapon: { id: "weapon_polearm_halberd" },
    }),
    ambiente: ["¡Fila, criaturas!", "Vigilo el camino norte. Tú estudia, yo peleo.", "Velocidad es distancia sobre tiempo. Lo sé porque persigo lobos."],
    saludo: ["¡Alto ahí! Ah, eres tú, aprendiz. Sigue, el camino está limpio… casi."],
    temas: [
      { id: "velocidad", pregunta: "¿Cómo sabe si alcanza a un lobo?", lineas: [
        "Con **velocidad = distancia / tiempo**. Si corro 100 metros en 20 segundos, voy a 5 m/s.",
        "Si el lobo va a 8 m/s, no lo alcanzo corriendo: lo espero en la curva. Física aplicada, muchacho.",
      ] },
      { id: "vectores", pregunta: "¿Qué es un vector?", lineas: [
        "Una flecha con **tamaño y dirección**. No basta con decir \"5 m/s\": hay que decir hacia dónde.",
        "La rapidez es solo el número; la **velocidad** es el vector.",
      ] },
    ],
  },
  nayra: {
    nombre: "Nayra la Cazadora",
    titulo: "Rastreadora de la pradera",
    color: "#8fe36a",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_female" },
      armour: { id: "torso_armour_leather" }, legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.forest" } },
      cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.forest" } },
      hat: { id: "hat_hood_cloth", colors: { color_1: "cloth.ulpc.forest" } }, weapon: { id: "weapon_polearm_spear" },
    }, "body.ulpc.bronze", "female"),
    ambiente: ["Shh… huelo calaveras.", "Las presas y los depredadores se equilibran solos.", "¿Has visto huellas de lobo-alfa?"],
    saludo: ["Hola, aprendiz. Si oyes gruñidos, quédate detrás de mí."],
    temas: [
      { id: "cadena", pregunta: "¿Por qué no cazas todos los lobos?", lineas: [
        "Porque si quito al **depredador**, los venados se multiplican, se comen la hierba y luego mueren de hambre.",
        "Eso es una **cadena trófica**: productores, consumidores primarios, secundarios… todo conectado.",
      ] },
    ],
  },
  brakko: {
    nombre: "Brakko el Medio-Orco",
    titulo: "Desertor del campamento",
    color: "#7fd06a",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_orc_male" },
      armour: { id: "torso_armour_leather" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      hat: { id: "hat_helmet_barbarian" }, weapon: { id: "weapon_blunt_waraxe" },
    }, "body.ulpc.green"),
    ambiente: ["¡BRAKKO APLASTA OLVIDO!", "Brakko dejó el campamento. Orcos queman libros. Brakko ahora LEE.", "Brakko aprendió fracciones. ¡Mitad de hacha, mitad de corazón!"],
    saludo: ["¡Humano pequeño! Brakko protege. Brakko también estudia."],
    temas: [
      { id: "fracciones", pregunta: "¿Qué aprendió Brakko?", lineas: [
        "¡Fracciones! Si Brakko tiene 3/4 de pan y come 1/4, queda 2/4… ¡que es 1/2! Brakko simplifica.",
        "Para sumar fracciones, el número de abajo tiene que ser igual. Brakko busca el **mínimo común múltiplo**.",
      ] },
    ],
  },
};

/** Habitantes del Inframundo. */
const INFRA: Record<"caronte" | "mefisto" | "alma" | "valkiria" | "aldric" | "kira" | "thorgar" | "vulkan", NpcDef> = {
  caronte: {
    nombre: "Caronte",
    titulo: "Barquero de las almas",
    color: "#9ab8c8",
    config: arma({
      body: { id: "body_skeleton" }, head: { id: "heads_skeleton" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.charcoal" } },
      hat: { id: "hat_hood_cloth", colors: { color_1: "cloth.ulpc.charcoal" } },
      weapon: { id: "weapon_polearm_cane" },
    }),
    ambiente: ["Todos cruzan. Pocos regresan sabiendo más.", "La lava fluye como fluye el tiempo: hacia abajo.", "Una moneda por alma… o una respuesta correcta."],
    saludo: ["Bienvenido al Inframundo, aprendiz. Aquí las preguntas muerden."],
    temas: [
      { id: "trampas", pregunta: "¿Qué tienen de raro las preguntas de aquí?", lineas: [
        "Aquí abajo las preguntas son **maquiavélicas**: la respuesta que parece obvia casi nunca es la correcta.",
        "Lee cada palabra. Un «no», un «siempre» o un «todos» cambia toda la pregunta. Los diablillos viven de los que leen rápido.",
      ] },
      { id: "zarkhul", pregunta: "¿Quién es Zarkhul?", lineas: [
        "El Rey del Abismo. Se alimenta de lo que la gente olvida. Por eso el Olvido sube a la selva: él tiene hambre.",
        "Su trono está al este. Antes, la Fortaleza del Abismo: Cerbero guarda la llave del puente.",
      ] },
    ],
  },
  mefisto: {
    nombre: "Mefisto el Apostador",
    titulo: "Mercader de almas",
    color: "#ff5a7a",
    config: arma({
      body: { id: "body" }, head: { id: "heads_vampire" }, horns: { id: "head_horns_backwards" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.maroon" } },
      cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.black" } },
      hat: { id: "hat_formal_crown" },
    }, "body.ulpc.light"),
    ambiente: ["¿Una apuesta, cariño? Doble o nada.", "Todo tiene precio. Hasta una respuesta.", "Los que dudan pierden. Los que no dudan… también, a veces."],
    saludo: ["Ahh, carne fresca con cerebro. ¿Apostamos tu oro a que no sabes?"],
    temas: [
      { id: "probabilidad", pregunta: "¿Cómo ganas siempre?", lineas: [
        "**Probabilidad**, querido. Si hay 4 opciones y adivinas, aciertas 1 de cada 4: 25 %.",
        "Por eso yo pago el doble y no el cuádruple. A la larga, la casa siempre gana. Matemática pura.",
      ] },
    ],
  },
  alma: {
    nombre: "Alma en pena",
    titulo: "Estudiante que nunca repasó",
    color: "#b8f0ff",
    config: arma({
      body: { id: "body_zombie", variant: "zombie" }, head: { id: "heads_zombie" },
      clothes: { id: "torso_clothes_robe", colors: { color_1: "cloth.ulpc.white" } },
    }),
    ambiente: ["Si hubiera repasado…", "Me sabía todo la noche antes. Al otro día… nada.", "Los segadores me quitan lo poco que recuerdo."],
    saludo: ["Uuuh… ¿tú también olvidaste algo? No me dejes así…"],
    temas: [
      { id: "repaso", pregunta: "¿Qué te pasó?", lineas: [
        "Estudié todo en una sola noche. Al mes no recordaba nada. La **curva del olvido** me trajo aquí.",
        "Si repasas poco a poco, en días separados, la memoria se queda. Eso hacen tus flashcards. Úsalas.",
      ] },
    ],
  },
  aldric: {
    nombre: "Sir Aldric",
    titulo: "Paladín caído (y levantado)",
    color: "#e8e2c8",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_male" },
      armour: { id: "torso_armour_plate" }, arms: { id: "arms_armour" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      hat: { id: "hat_helmet_greathelm" }, shield: { id: "shield_crusader" }, weapon: { id: "weapon_blunt_mace" },
    }),
    ambiente: ["¡Escudo arriba!", "Caí aquí por no repasar historia. No volverá a pasar.", "Cada demonio que tumbo es una fecha que recuerdo."],
    saludo: ["Aprendiz. Bienvenido al frente. Aquí abajo, la ignorancia tiene cuernos."],
    temas: [
      { id: "historia", pregunta: "¿Qué historia no repasaste?", lineas: [
        "La **Independencia**: el 20 de julio de 1810 fue el grito en Santafé; la batalla de **Boyacá**, el 7 de agosto de 1819, selló la libertad.",
        "Confundí las fechas en un examen y la niebla me arrastró. No te pase a ti.",
      ] },
    ],
  },
  kira: {
    nombre: "Kira Sombra",
    titulo: "Cazadora de hechiceros",
    color: "#c88aff",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_female" },
      armour: { id: "torso_armour_leather" }, legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.black" } },
      cape: { id: "cape_solid", colors: { color_1: "cloth.ulpc.purple" } },
      hat: { id: "hat_hood_cloth", colors: { color_1: "cloth.ulpc.black" } }, weapon: { id: "weapon_polearm_spear" },
    }, "body.ulpc.olive", "female"),
    ambiente: ["Los hechiceros mienten con la verdad a medias.", "Silencio… huelo un diablillo.", "Una trampa lógica se desarma leyendo dos veces."],
    saludo: ["Shh. No hagas ruido. ¿Sabes cuál es el truco de los hechiceros?"],
    temas: [
      { id: "falacias", pregunta: "¿Cuál es el truco?", lineas: [
        "Las **falacias**: argumentos que parecen buenos pero están rotos. Atacar a la persona en vez de su idea es un **ad hominem**.",
        "Y decir «todos lo hacen, entonces está bien» es apelar a la mayoría. Que muchos lo crean no lo hace verdad.",
      ] },
    ],
  },
  thorgar: {
    nombre: "Thorgar Puño de Lava",
    titulo: "Bárbaro del norte",
    color: "#ff9a5a",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_male_plump" },
      armour: { id: "torso_armour_leather" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      hat: { id: "hat_helmet_barbarian_viking" }, cape: { id: "cape_tattered", colors: { color_1: "cloth.ulpc.brown" } },
      weapon: { id: "weapon_blunt_waraxe" },
    }, "body.ulpc.amber"),
    ambiente: ["¡JA! ¡Otro troll para mi colección!", "Thorgar suda… ¡es la evaporación, dice Kira!", "¡A la carga!"],
    saludo: ["¡JA JA! ¡Un pequeñín! ¡Ven, que aquí sobran monstruos!"],
    temas: [
      { id: "calor", pregunta: "¿Cómo aguantas el calor de la lava?", lineas: [
        "¡Sudando! El sudor se **evapora** y al evaporarse se lleva calor de la piel. ¡Eso es **homeostasis**!",
        "Y tomo mucha agua: si pierdo agua y no la repongo, me deshidrato. Hasta un bárbaro sabe eso.",
      ] },
    ],
  },
  vulkan: {
    nombre: "Vulkan el Herrero",
    titulo: "Herrero de la Forja",
    color: "#ffb03a",
    config: arma({
      body: { id: "body" }, head: { id: "heads_minotaur" },
      apron: { id: "torso_aprons_apron", colors: { color_1: "cloth.ulpc.leather" } },
      legs: { id: "legs_pants", colors: { color_1: "cloth.ulpc.charcoal" } },
      weapon: { id: "weapon_blunt_mace" },
    }, "body.ulpc.fur_brown"),
    ambiente: ["¡Clang! ¡Clang!", "El hierro se dilata con el calor, chico.", "Vorgrim me robó la forja. Alguien tiene que sacarlo."],
    saludo: ["Muuuh. Un aprendiz. ¿Vienes a ver metal o a sacar a Vorgrim de MI forja?"],
    temas: [
      { id: "dilatacion", pregunta: "¿Por qué el metal cambia con el calor?", lineas: [
        "Con calor, las partículas se mueven más y se separan: el metal se **dilata**. Por eso los rieles del tren tienen espacios.",
        "Al enfriarlo en agua se **contrae** de golpe y queda duro: eso es el **temple**.",
      ] },
    ],
  },
  valkiria: {
    nombre: "Brunhilda la Valquiria",
    titulo: "Cazadora de demonios",
    color: "#ffd86a",
    luchador: true,
    config: arma({
      body: { id: "body" }, head: { id: "heads_human_female" },
      armour: { id: "torso_armour_plate" }, arms: { id: "arms_armour" }, legs: { id: "legs_armour" }, shoes: { id: "feet_armour" },
      wings: { id: "wings_feathered" }, hat: { id: "hat_helmet_horned" },
      weapon: { id: "weapon_polearm_longspear" },
    }, "body.ulpc.light", "female"),
    ambiente: ["¡Por el Valhalla del Saber!", "Llevo 300 demonios. Voy por el 301.", "Un demonio cae con la lanza; el Olvido, con la memoria."],
    saludo: ["¡Aprendiz! Bien. Aquí abajo necesitamos espadas… y cerebros."],
    temas: [
      { id: "fuerza", pregunta: "¿Cómo derribas a un demonio tan grande?", lineas: [
        "Con **palanca y momento**: fuerza por distancia. Una lanza larga multiplica mi empuje.",
        "Y con la **segunda ley de Newton**: F = m·a. Si él es pesado, cuesta acelerarlo… pero también frenarlo. Que se caiga solo.",
      ] },
    ],
  },
};

/**
 * Oficio de cada quien: lo que hace cuando no está caminando ni peleando
 * (la animación y lo que dice mientras trabaja). Así nadie se queda como
 * estatua: el herrero martilla, el minero pica, la bruja conjura…
 */
export type Oficio = { anim: "spellcast" | "thrust" | "slash" | "emote"; frases: string[] };
export const OFICIOS: Partial<Record<NpcId, Oficio>> = {
  sabio: { anim: "spellcast", frases: ["Mmm… la célula, otra vez la célula.", "Este pergamino explica la mitosis."] },
  cacique: { anim: "emote", frases: ["¡La aldea resiste!", "Que nadie olvide lo aprendido."] },
  yuma: { anim: "emote", frases: ["Viento del este… buen día para cazar."] },
  iraca: { anim: "spellcast", frases: ["Hojas de coca, agua y saber.", "Esta raíz cura… si sabes cuál es."] },
  tomas: { anim: "thrust", frases: ["Otra piedra con jeroglíficos.", "¡Encontré algo!"] },
  efrain: { anim: "thrust", frases: ["¡Pica, pica!", "Cuarzo… no, pirita."] },
  guardiana: { anim: "emote", frases: ["Todo en calma por ahora.", "La niebla se mueve."] },
  luz: { anim: "spellcast", frases: ["La luz viaja a 300 000 km/s.", "Ajusto el lente de la torre."] },
  bruja: { anim: "spellcast", frases: ["¡Burbujas de inglés!", "Un poco de gramática al caldero…"] },
  ramiro: { anim: "slash", frases: ["¡Amarren esos cabos!", "Marea alta en una hora."] },
  posadera: { anim: "emote", frases: ["¡Sopa caliente!", "¿Alguien vio mi cucharón?"] },
  tadeo: { anim: "slash", frases: ["Un corte limpio, como una buena respuesta."] },
  kale: { anim: "slash", frases: ["¡Fuera, pájaros!", "Este espantapájaros soy yo."] },
  gaspar: { anim: "slash", frases: ["Practico mi estocada.", "El honor se entrena."] },
  sepulturero: { anim: "thrust", frases: ["Una tumba más…", "Silencio, que duermen."] },
  sargento: { anim: "thrust", frases: ["¡Un, dos! ¡Un, dos!", "Patrulla sin novedad."] },
  nayra: { anim: "thrust", frases: ["La lanza no se oxida si se usa."] },
  brakko: { anim: "slash", frases: ["¡Más fuerte, Brakko!", "Hacha afilada, mente afilada."] },
  caronte: { anim: "thrust", frases: ["Una moneda por viaje.", "El río no espera."] },
  mefisto: { anim: "spellcast", frases: ["Todo tiene precio…", "¿Un trato, aprendiz?"] },
  alma: { anim: "emote", frases: ["¿Cómo era…? Lo tenía en la punta…"] },
  valkiria: { anim: "thrust", frases: ["¡Uno más para la cuenta!"] },
  aldric: { anim: "slash", frases: ["La maza no perdona.", "Guardia firme."] },
  kira: { anim: "thrust", frases: ["Rastreo huellas de diablillo."] },
  thorgar: { anim: "slash", frases: ["¡THORGAR ENTRENA!", "¡Ja!"] },
  vulkan: { anim: "slash", frases: ["¡Clang! ¡Clang!", "El hierro se forja caliente."] },
};

/** Quienes no pelean: niños, ancianos y almas. Todos los demás defienden su zona. */
const PACIFICOS = new Set<string>(["nino", "sabio", "alma", "mefisto", "caronte", "posadera", "luz", "sepulturero", "vulkan", "marinero", "pescador"]);
export function peleaNpc(id: string) {
  return !PACIFICOS.has(id);
}

export const NPCS: Record<NpcId, NpcDef> = { ...BASE, bruja: BRUJA, ...NUEVOS, ...GUERREROS, ...INFRA };

// Los tres personajes de la aldea conservan exactamente sus temas, líneas y
// voces originales. El resto recibe módulos de enseñanza Saber 11 ampliados.
for (const [rawId, nuevosTemas] of Object.entries(NPC_SABER11_TOPICS)) {
  const id = rawId as NpcId;
  if (id === "sabio" || id === "yuma" || id === "cacique") continue;
  const npc = NPCS[id];
  if (!npc || !nuevosTemas?.length) continue;
  const existentes = new Set(npc.temas.map((tema) => tema.id));
  NPCS[id] = {
    ...npc,
    temas: [...npc.temas, ...nuevosTemas.filter((tema) => !existentes.has(tema.id))],
  };
}

// Segunda capa: profundiza la enseñanza de los NPC sin tocar el trío narrativo protegido.
for (const [rawId, nuevosTemas] of Object.entries(NPC_SABER11_PROFUNDOS)) {
  const id = rawId as NpcId;
  if (id === "sabio" || id === "yuma" || id === "cacique") continue;
  const npc = NPCS[id];
  if (!npc || !nuevosTemas?.length) continue;
  const existentes = new Set(npc.temas.map((tema) => tema.id));
  NPCS[id] = {
    ...npc,
    temas: [...npc.temas, ...nuevosTemas.filter((tema) => !existentes.has(tema.id))],
  };
}

/** Misiones secundarias: libera criaturas para alguien y cobra. */
export const SIDE_QUESTS: { id: string; npc: NpcId; especies: string[]; meta: number; titulo: string; pide: string; gracias: string; oro: number; xp: number }[] = [
  { id: "kale", npc: "kale", especies: ["minotauro", "esqueleto"], meta: 5, titulo: "Paz en la Tatacoa", pide: "Los minotauros y esqueletos no me dejan espantar ni un pájaro. ¿Liberas a 5?", gracias: "¡Ahora sí puedo trabajar! Toma, mi pago de espantapájaros.", oro: 120, xp: 260 },
  { id: "sepulturero", npc: "sepulturero", especies: ["zombi", "vampiro"], meta: 4, titulo: "Descanso eterno", pide: "Zombis y condes se levantan cada noche. Libera a 4 y te lo agradeceré… eternamente.", gracias: "Por fin silencio. Tome, joven.", oro: 140, xp: 300 },
  { id: "alma", npc: "alma", especies: ["segador", "lich"], meta: 5, titulo: "Recuerdos robados", pide: "Los segadores y los liches me quitaron mis recuerdos. Derrota a 5 y quizá vuelvan…", gracias: "¡Recuerdo! ¡La fotosíntesis! ¡Todo! Toma, te lo ganaste.", oro: 420, xp: 1400 },
  { id: "valkiria", npc: "valkiria", especies: ["demonio", "dracoide"], meta: 4, titulo: "Cacería en el Abismo", pide: "Demonios y dracoides se esconden cerca de la fortaleza. Tumba a 4 conmigo.", gracias: "¡Ja! Peleas como una valquiria. Esto es tuyo.", oro: 520, xp: 1800 },
  { id: "kira", npc: "kira", especies: ["hechicero", "diablillo"], meta: 5, titulo: "Cazar mentirosos", pide: "Hechiceros y diablillos siembran trampas lógicas. Derrota a 5 y te enseño mi truco.", gracias: "Bien hecho. Ya lees como cazadora. Toma.", oro: 480, xp: 1600 },
  { id: "thorgar", npc: "thorgar", especies: ["troll", "gargola"], meta: 4, titulo: "¡Colección de monstruos!", pide: "¡Thorgar quiere 4 cabezas de troll o gárgola! Bueno… derrótalos y ya.", gracias: "¡JA JA! ¡Eres un bárbaro de verdad!", oro: 560, xp: 1900 },
  { id: "gaspar", npc: "gaspar", especies: ["orco"], meta: 5, titulo: "La venganza del caballero", pide: "Esos orcos me humillaron. Libera a 5 y te daré lo poco que salvé.", gracias: "¡Honor restaurado! Llévate esto, valiente.", oro: 180, xp: 380 },
  { id: "posadera", npc: "posadera", especies: ["lobo", "licantropo"], meta: 4, titulo: "Lobos en el camino", pide: "Los lobos espantan a mis clientes. Si liberas a 4, te doy comida y plata.", gracias: "¡Gracias, mijo! Vuelva cuando quiera.", oro: 90, xp: 200 },
  { id: "ramiro", npc: "ramiro", especies: ["olvidadizo", "calavera"], meta: 6, titulo: "Ruta segura", pide: "Necesito la ruta despejada para mis pasajeros. ¿Liberas a 6 olvidadizos o calaveras?", gracias: "¡Ruta libre! Toma, de lo que cobro a los pasajeros.", oro: 100, xp: 220 },
];

export const SHOP = {
  pocion: { nombre: "Poción de vida", precio: 15, texto: "Cura 35 de vida. Se usa en combate o caminando." },
  pluma: { nombre: "Pluma de búho", precio: 25, texto: "En una pregunta, descarta dos opciones incorrectas." },
} as const;

// Tercera capa: nuevas enseñanzas situadas en el lore de la aldea.
// El Sabio, Yuma y Cacique Guatavita conservan exactamente sus temas, líneas y voces.
for (const [rawId, nuevosTemas] of Object.entries(NPC_SABER11_ALDEA)) {
  const id = rawId as NpcId;
  if (id === "sabio" || id === "yuma" || id === "cacique") continue;
  const npc = NPCS[id];
  if (!npc || !nuevosTemas?.length) continue;
  const existentes = new Set(npc.temas.map((tema) => tema.id));
  NPCS[id] = {
    ...npc,
    temas: [...npc.temas, ...nuevosTemas.filter((tema) => !existentes.has(tema.id))],
  };
}


// Cuarta capa: nuevas rutas de aprendizaje y aplicación avanzada para El Dorado.
// Se fusiona por ID para conservar el progreso y evitar temas duplicados.
for (const [rawId, nuevosTemas] of Object.entries(NPC_SABER11_EXPEDICION)) {
  const id = rawId as NpcId;
  if (id === "sabio" || id === "yuma" || id === "cacique") continue;
  const npc = NPCS[id];
  if (!npc || !nuevosTemas?.length) continue;
  const existentes = new Set(npc.temas.map((tema) => tema.id));
  NPCS[id] = {
    ...npc,
    temas: [...npc.temas, ...nuevosTemas.filter((tema) => !existentes.has(tema.id))],
  };
}


// Quinta capa: microlecciones para reforzar conceptos con ejemplos y pistas Saber 11.
// Los IDs se filtran para no duplicar enseñanzas ni cambiar el progreso existente.
for (const [rawId, nuevosTemas] of Object.entries(NPC_SABER11_MAESTRIA)) {
  const id = rawId as NpcId;
  if (id === "sabio" || id === "yuma" || id === "cacique") continue;
  const npc = NPCS[id];
  if (!npc || !nuevosTemas?.length) continue;
  const existentes = new Set(npc.temas.map((tema) => tema.id));
  NPCS[id] = {
    ...npc,
    temas: [...npc.temas, ...nuevosTemas.filter((tema) => !existentes.has(tema.id))],
  };
}


// Sexta capa: lectura crítica, fuentes, comprensión en inglés y análisis social.
// Se añade a las voces de la aldea sin modificar los personajes protegidos.
for (const [rawId, nuevosTemas] of Object.entries(NPC_SABER11_LECTURA)) {
  const id = rawId as NpcId;
  if (id === "sabio" || id === "yuma" || id === "cacique") continue;
  const npc = NPCS[id];
  if (!npc || !nuevosTemas?.length) continue;
  const existentes = new Set(npc.temas.map((tema) => tema.id));
  NPCS[id] = {
    ...npc,
    temas: [...npc.temas, ...nuevosTemas.filter((tema) => !existentes.has(tema.id))],
  };
}


// Séptima capa: amplía la teoría desde el lore del juego.
// Solo añade líneas a lecciones ya existentes para conservar IDs, menús,
// progreso del jugador y audios originales de las primeras líneas.
for (const [rawId, rawAmpliaciones] of Object.entries(NPC_SABER11_TEORIA)) {
  const id = rawId as NpcId;
  const npc = NPCS[id];
  if (!npc) continue;

  const ampliaciones = rawAmpliaciones as Record<
    string,
    { pregunta?: string; ampliar: readonly string[] }
  >;

  NPCS[id] = {
    ...npc,
    temas: npc.temas.map((tema) => {
      const expansion = ampliaciones[tema.id];
      if (!expansion) return tema;

      const lineasNuevas = expansion.ampliar.filter(
        (linea) => !tema.lineas.includes(linea),
      );

      return {
        ...tema,
        ...(expansion.pregunta ? { pregunta: expansion.pregunta } : {}),
        lineas: [...tema.lineas, ...lineasNuevas],
      };
    }),
  };
}
