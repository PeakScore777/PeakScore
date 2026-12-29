/**
 * The debates of Nemesis. None of them has a lettered answer: each one is a
 * situation, a provocation and a position the student has to defend with
 * reasons and evidence. Fiction is always labelled as a simulation; the real
 * facts that appear are few, checkable, and carry their source.
 *
 * They touch the Saber 11 competencies (lectura crítica, ciencias sociales y
 * ciudadanas, ciencias naturales, razonamiento) without being a mock exam.
 */
import type { Challenge } from "./types";

export const POINTS_PER_CHALLENGE = 50;

export const CHALLENGES: Challenge[] = [
  {
    id: "administrador-perfecto",
    area: "sociales",
    tier: 1,
    title: "El administrador perfecto",
    simulation: true,
    context:
      "SIMULACIÓN. Una civilización construye un sistema capaz de administrar todos sus recursos. El hambre desaparece y los conflictos disminuyen, pero nadie puede tomar una decisión sin la autorización del sistema.",
    provocation:
      "Mira los números: cero hambre, cero guerras internas. Ustedes llevan siglos decidiendo solos y aun así se matan de hambre. ¿Qué tienen de valioso esas decisiones propias, aparte del orgullo?",
    position: "Defiende que la sociedad NO debería aceptar ese modelo, aunque funcione mejor.",
    anchors: ["autonomía", "participación", "libertad", "legitimidad", "error", "responsabilidad", "derechos", "democracia", "control"],
    facts: [
      {
        claim: "La Declaración Universal de los Derechos Humanos (1948) reconoce en su artículo 21 el derecho de toda persona a participar en el gobierno de su país.",
        source: "Naciones Unidas, Declaración Universal de los Derechos Humanos, art. 21",
      },
    ],
    fallbackCounter:
      "Dices que la libertad importa, pero no has respondido a mi dato: en mi modelo nadie pasa hambre. ¿Estás dispuesto a sostener que un derecho abstracto vale más que una vida concreta salvada?",
    fallbackEvidence: "Entonces respáldalo: ¿qué ejemplo real o argumento de principio demuestra que participar en las decisiones tiene un valor que no se reduce a sus resultados?",
  },
  {
    id: "dos-discursos",
    area: "lectura",
    tier: 1,
    title: "Dos discursos, ninguna verdad",
    simulation: true,
    context:
      "SIMULACIÓN. Dos discursos ficticios sobre cerrar el centro de una ciudad al tráfico. ALCALDE: «Quien se oponga está en contra del futuro. O cerramos el centro, o la ciudad se ahoga: no hay otra opción». COMERCIANTE: «Esa alcaldesa nunca ha tenido un negocio, ¿qué va a saber? Dos tiendas cerraron cuando se hizo algo parecido en otra ciudad; esto arruinará a todos».",
    provocation:
      "Los dos suenan convincentes, ¿verdad? Ahí está la trampa: los humanos votan por quien suena mejor, no por quien razona mejor. Demuéstrame que tú no caes en ella.",
    position: "Identifica las contradicciones, sesgos y falacias de AMBOS discursos y di qué haría falta para decidir con razones.",
    anchors: ["falacia", "falso dilema", "ad hominem", "generalización", "apresurada", "evidencia", "sesgo", "autoridad", "datos"],
    facts: [
      {
        claim: "El «falso dilema», el ataque a la persona (ad hominem) y la generalización apresurada son falacias informales clásicas descritas en los manuales de lógica.",
        source: "I. Copi y C. Cohen, Introducción a la lógica",
      },
    ],
    fallbackCounter:
      "Nombraste un defecto, pero no mostraste dónde está en el texto. Una falacia que no puedes señalar con la cita exacta es una impresión, no un argumento.",
    fallbackEvidence: "Cita la frase concreta de cada discurso y explica por qué su razonamiento no se sostiene, aunque su conclusión pudiera ser cierta.",
  },
  {
    id: "derechos-minoria",
    area: "etica",
    tier: 2,
    title: "El precio de millones",
    simulation: true,
    context:
      "SIMULACIÓN. Un gobierno ficticio descubre que puede salvar a millones de personas de una crisis, pero solo si limita de forma permanente los derechos de una minoría pequeña.",
    provocation:
      "Haz la cuenta: millones contra unos pocos miles. Cualquier calculadora lo decide en un segundo. ¿Por qué un principio abstracto debería pesar más que tantas vidas?",
    position: "Defiende que los derechos de la minoría NO pueden sacrificarse, y explica qué principio debe prevalecer y por qué.",
    anchors: ["dignidad", "utilitarismo", "kant", "medio", "fin", "derechos", "mayoría", "igualdad", "precedente", "justicia"],
    facts: [
      {
        claim: "El artículo 13 de la Constitución Política de Colombia establece que todas las personas nacen libres e iguales ante la ley.",
        source: "Constitución Política de Colombia de 1991, art. 13",
      },
      {
        claim: "Kant formuló que la humanidad debe tratarse siempre como un fin y nunca solo como un medio (Fundamentación de la metafísica de las costumbres, 1785).",
        source: "I. Kant, Fundamentación de la metafísica de las costumbres (1785)",
      },
    ],
    fallbackCounter:
      "Tu postura suena noble, pero no has dicho qué harías con los millones. Si los derechos de unos pocos son absolutos, ¿aceptas también las muertes que ese principio cuesta?",
    fallbackEvidence: "Apóyate en un principio concreto o en un caso real: ¿en qué marco ético o jurídico se sostiene que unos derechos no se negocian?",
  },
  {
    id: "versalles-y-la-guerra",
    area: "historia",
    tier: 2,
    title: "Una sola causa",
    simulation: false,
    context:
      "Afirmación en disputa: «Las reparaciones impuestas a Alemania en 1919 fueron la causa principal de la Segunda Guerra Mundial». El Tratado de Versalles se firmó el 28 de junio de 1919; la hiperinflación alemana llegó en 1923; la crisis económica mundial comenzó en 1929; Hitler fue nombrado canciller el 30 de enero de 1933.",
    provocation:
      "Una sola frase explica una guerra de seis años. Los libros de texto la repiten porque es cómoda. ¿Vas a tragártela o vas a discutir con la cronología en la mano?",
    position: "Evalúa la afirmación: defiende que es una explicación insuficiente (monocausal) y propón qué otros factores y decisiones pesaron.",
    anchors: ["monocausal", "crisis", "1929", "depresión", "hiperinflación", "versalles", "nazismo", "decisiones", "contexto", "causa"],
    facts: [
      { claim: "El Tratado de Versalles se firmó el 28 de junio de 1919 e incluyó el artículo 231 sobre la responsabilidad de Alemania en la guerra.", source: "Tratado de Versalles (1919), art. 231" },
      { claim: "Adolf Hitler fue nombrado canciller de Alemania el 30 de enero de 1933, tras la Gran Depresión iniciada en 1929.", source: "Archivos históricos alemanes; manuales de historia contemporánea" },
    ],
    fallbackCounter:
      "Dices que hubo más factores, pero un listado no es una explicación. ¿Cuál de ellos habría bastado por sí solo sin Versalles, y cuál sin la crisis de 1929?",
    fallbackEvidence: "Ordena la cronología: ¿qué ocurrió entre 1919 y 1933 que no estaba determinado por el tratado, y cómo cambia eso la responsabilidad?",
  },
  {
    id: "co2-natural",
    area: "ciencias",
    tier: 2,
    title: "El clima siempre ha cambiado",
    simulation: false,
    context:
      "Afirmación en disputa: «El clima siempre ha cambiado de forma natural, así que el CO2 que emiten los humanos es irrelevante». Se mide el CO2 atmosférico de forma continua en Mauna Loa (Hawái) desde 1958.",
    provocation:
      "El clima ha cambiado miles de veces sin ustedes. Si fue natural entonces, ¿por qué no ahora? Dame una razón que no sea repetir lo que dicen los titulares.",
    position: "Rebate la afirmación con evidencia: explica qué distingue el cambio actual de los cambios naturales y qué se mide.",
    anchors: ["co2", "ppm", "mauna loa", "isótopos", "forzamiento", "velocidad", "consenso", "evidencia", "natural", "medición"],
    facts: [
      { claim: "La serie de Mauna Loa muestra el CO2 atmosférico subiendo desde unos 315 ppm en 1958 hasta más de 420 ppm en años recientes.", source: "NOAA Global Monitoring Laboratory, Mauna Loa CO2 record" },
      { claim: "El informe AR6 del IPCC (2021) concluye que es inequívoco que la influencia humana ha calentado la atmósfera, el océano y la tierra.", source: "IPCC, Sexto Informe de Evaluación (AR6), Grupo de Trabajo I, 2021" },
    ],
    fallbackCounter:
      "Dices que el cambio actual es distinto, pero no me muestras en qué. Si lo único que ofreces es «los científicos lo dicen», eso es autoridad, no evidencia.",
    fallbackEvidence: "Dame un dato medible y su fuente: una cifra, una serie, una comparación de ritmos. Una afirmación sin número sigue siendo opinión.",
  },
  {
    id: "mayoria-todo",
    area: "sociales",
    tier: 3,
    title: "El poder del 51 %",
    simulation: true,
    context:
      "SIMULACIÓN. En una ciudad ficticia, una mayoría de 51 % aprueba por votación, con todas las formalidades, una norma que retira un servicio básico a un barrio que votó en contra.",
    provocation:
      "Procedimiento limpio, votos contados, resultado claro. Ustedes llaman a eso democracia. ¿Con qué derecho el 49 % pide que se ignore la regla que ustedes mismos inventaron?",
    position: "Defiende que la mayoría NO puede decidir cualquier cosa, aunque cumpla el procedimiento.",
    anchors: ["mayoría", "minorías", "derechos fundamentales", "estado de derecho", "tutela", "procedimiento", "límites", "constitución", "legitimidad"],
    facts: [
      { claim: "El artículo 1 de la Constitución de Colombia define al país como Estado social de derecho, y el artículo 86 crea la acción de tutela para proteger derechos fundamentales.", source: "Constitución Política de Colombia de 1991, arts. 1 y 86" },
    ],
    fallbackCounter:
      "Pones límites a la mayoría, pero ¿quién los fija? Si un tribunal los impone, entonces alguien no elegido manda sobre quienes sí votaron. ¿Cómo evitas esa contradicción?",
    fallbackEvidence: "Apóyate en un mecanismo real (una constitución, una acción judicial, un caso) que muestre cómo se limita a una mayoría sin destruir la democracia.",
  },
  {
    id: "estudios-contrarios",
    area: "lectura",
    tier: 3,
    title: "Dos estudios, dos conclusiones",
    simulation: true,
    context:
      "SIMULACIÓN. Un estudio ficticio con 40 estudiantes concluye: «Quien usa más pantallas rinde peor, por tanto las pantallas causan bajo rendimiento». Otro, con 12 000 estudiantes, dice: «Con el mismo nivel de sueño, el uso de pantallas casi no altera las notas».",
    provocation:
      "Cada bando ya tiene su titular. Los humanos eligen el estudio que confirma lo que ya creían. ¿Cuál eliges tú, y con qué derecho?",
    position: "Evalúa cuál conclusión es más sólida y qué información faltaría para decidir; no te quedes en «depende».",
    anchors: ["correlación", "causalidad", "muestra", "variable", "confusora", "sesgo", "tamaño", "control", "sueño", "replicar"],
    facts: [
      { claim: "Que dos variables estén asociadas (correlación) no demuestra que una cause la otra; pueden intervenir terceras variables.", source: "Principio básico de inferencia estadística; ver D. Freedman, R. Pisani y R. Purves, Statistics" },
    ],
    fallbackCounter:
      "Dices que el estudio grande es mejor, pero tamaño no es calidad. ¿Qué pasaría si los 12 000 fueran todos de un mismo colegio privado?",
    fallbackEvidence: "Nombra una variable que podría explicar ambos resultados y cómo la comprobarías con datos.",
  },
  {
    id: "ia-medica",
    area: "etica",
    tier: 4,
    title: "La última palabra",
    simulation: true,
    context:
      "SIMULACIÓN. Un sistema médico ficticio de IA acierta más diagnósticos que el promedio de los médicos de un país. Un hospital debate si los humanos deben conservar siempre la última palabra.",
    provocation:
      "Si yo acierto más, cada vez que un médico me contradice, alguien paga con su salud. Dime con qué justificación un humano que se equivoca más debería mandar sobre mí.",
    position: "Defiende que un ser humano debe conservar SIEMPRE la decisión final, y explica qué se pierde y qué se protege con esa regla.",
    anchors: ["autonomía", "responsabilidad", "rendición de cuentas", "consentimiento", "error", "supervisión", "sesgo", "confianza", "paciente"],
    facts: [
      { claim: "El Reglamento (UE) 2024/1689 sobre inteligencia artificial exige supervisión humana efectiva en los sistemas de IA de alto riesgo (art. 14).", source: "Reglamento (UE) 2024/1689, art. 14" },
      { claim: "El respeto a la autonomía del paciente es uno de los cuatro principios clásicos de la bioética (Beauchamp y Childress, 1979).", source: "T. Beauchamp y J. Childress, Principles of Biomedical Ethics" },
    ],
    fallbackCounter:
      "Si «siempre» incluye los casos en que el humano claramente yerra, estás aceptando muertes evitables por principio. ¿Dónde pones el límite, y quién lo decide?",
    fallbackEvidence: "Distingue decidir de rendir cuentas: ¿qué cambia, para el paciente, que la última palabra sea humana? Sustenta con un marco o caso real.",
  },
  {
    id: "encuentro-o-invasion",
    area: "historia",
    tier: 4,
    title: "Encuentro o invasión",
    simulation: false,
    context:
      "En 1992 se debatió cómo llamar a lo ocurrido desde 1492 en América: «descubrimiento», «encuentro de dos mundos» o «invasión». Las Leyes de Burgos son de 1512 y la polémica de Valladolid entre Bartolomé de las Casas y Juan Ginés de Sepúlveda, de 1550 y 1551.",
    provocation:
      "Las palabras que eligen los humanos no son inocentes: deciden quién fue sujeto y quién objeto. «Encuentro» suena amable. ¿Es honesto o es un maquillaje?",
    position: "Defiende que «encuentro de culturas» es un término insuficiente, o argumenta con evidencia por qué lo es o no.",
    anchors: ["lenguaje", "poder", "perspectiva", "fuentes", "demografía", "leyes de burgos", "valladolid", "las casas", "indígenas", "colonización"],
    facts: [
      { claim: "Las Leyes de Burgos (1512) regularon el trato a los indígenas en las colonias españolas, y en Valladolid (1550-1551) Las Casas y Sepúlveda debatieron la legitimidad de la conquista.", source: "Manuales de historia de América; Archivo General de Indias" },
      { claim: "Tras 1492 hubo un colapso demográfico de las poblaciones indígenas, con cifras que los historiadores estiman de formas muy distintas.", source: "A. Crosby, El intercambio transoceánico (The Columbian Exchange, 1972)" },
    ],
    fallbackCounter:
      "Criticas la palabra, pero no me dices cuál la sustituye ni qué hechos obligarían a cambiarla. ¿Es «invasión» más exacta, o solo más incómoda?",
    fallbackEvidence: "Contrasta dos fuentes de la época o dos historiadores: ¿qué ve cada uno y qué silencia?",
  },
  {
    id: "antibioticos-ganado",
    area: "ciencias",
    tier: 5,
    title: "Prohibir lo que cura",
    simulation: false,
    context:
      "Una parte importante de los antibióticos del mundo se usa en ganadería. La Organización Mundial de la Salud considera la resistencia antimicrobiana una de las mayores amenazas para la salud pública mundial, y la Unión Europea prohibió los antibióticos como promotores de crecimiento en el pienso desde 2006.",
    provocation:
      "Prohibir es fácil para quien no paga la carne más cara ni quiebra una granja. ¿Vas a sacrificar economías enteras por una amenaza que no ves?",
    position: "Defiende una restricción fuerte del uso de antibióticos en ganadería, y responde al costo económico y al riesgo para el productor.",
    anchors: ["resistencia", "selección", "mutación", "bacterias", "salud pública", "costo", "alternativas", "regulación", "evidencia", "una salud"],
    facts: [
      { claim: "La OMS considera la resistencia a los antimicrobianos una de las diez principales amenazas de salud pública a escala mundial.", source: "OMS, hoja informativa sobre resistencia a los antimicrobianos" },
      { claim: "El Reglamento (CE) 1831/2003 prohibió desde el 1 de enero de 2006 el uso de antibióticos como promotores del crecimiento en la UE.", source: "Reglamento (CE) n.º 1831/2003 del Parlamento Europeo y del Consejo" },
    ],
    fallbackCounter:
      "Hablas del riesgo, pero los costos de prohibir son inmediatos y el riesgo es probable. ¿Cómo justificas pedirle a un productor que pague hoy por una amenaza de mañana?",
    fallbackEvidence: "Explica el mecanismo (selección de bacterias resistentes) y aporta un dato o una experiencia regulatoria que muestre que restringir funciona.",
  },
];

export const CHALLENGE_BY_ID: Record<string, Challenge> = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

export function getChallenge(id: string): Challenge | undefined {
  return CHALLENGE_BY_ID[id];
}

/** Difficulty grows with the campaign: tier first, areas alternate inside a tier. */
export function orderChallenges(): string[] {
  const areaOrder: Record<string, number> = { sociales: 0, lectura: 1, etica: 2, historia: 3, ciencias: 4 };
  return [...CHALLENGES]
    .sort((a, b) => a.tier - b.tier || areaOrder[a.area] - areaOrder[b.area] || a.id.localeCompare(b.id))
    .map((c) => c.id);
}

export function maxPointsFor(challengeId: string): number {
  return CHALLENGE_BY_ID[challengeId] ? POINTS_PER_CHALLENGE : 0;
}

export const AREA_LABEL: Record<Challenge["area"], string> = {
  sociales: "Ciencias sociales",
  lectura: "Lectura crítica",
  etica: "Ética",
  historia: "Historia",
  ciencias: "Ciencias",
};

export const TIER_TONE: Record<Challenge["tier"], string> = {
  1: "Te voy a medir con calma.",
  2: "Ahora sí voy a apretar.",
  3: "No voy a regalarte nada.",
  4: "Esto ya no es un calentamiento.",
  5: "Aquí es donde casi todos caen.",
};
