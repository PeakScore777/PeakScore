/**
 * The five Saber 11 areas and the area of a topic. Shared by the server
 * (scope checks, image route) and the browser (the class resolves its area
 * before asking for a drawing, so it never sends a generic label).
 */
export const ICFES_SUBJECTS = [
  "Matemáticas",
  "Lectura Crítica",
  "Sociales y Ciudadanas",
  "Ciencias Naturales",
  "Inglés",
] as const;

export type IcfesSubject = (typeof ICFES_SUBJECTS)[number];

/**
 * A class can also be about the exam itself rather than about an area: the
 * booklet, the answer sheet, how the test is organised, a mock exam, how to
 * spend the time. That is a real context, not a missing area, so nothing has
 * to be invented (and a request to draw a booklet must not fail for lack of
 * an area).
 */
export const ICFES_GENERAL = "Saber 11 general";

export type IcfesClassSubject = IcfesSubject | typeof ICFES_GENERAL;

export function isIcfesClassSubject(value: unknown): value is IcfesClassSubject {
  return value === ICFES_GENERAL || ICFES_SUBJECTS.includes(value as IcfesSubject);
}

const EXAM_META = /\b(cuadernillo\w*|hoja de respuestas|hojas de respuesta\w*|formato de respuesta\w*|simulacro\w*|estructura (?:general )?(?:de |del )?(?:la )?(?:prueba|examen|icfes|saber)\w*|c[oó]mo (?:es|funciona|se organiza) (?:la prueba|el examen|el icfes|el saber)\w*|partes? de la prueba|sesiones? del examen|distribuci[oó]n de (?:[aá]reas|preguntas|puntaje)\w*|n[uú]mero de preguntas|cantidad de preguntas|duraci[oó]n (?:de |del )?(?:la prueba|examen)\w*|manejo del tiempo|administraci[oó]n del tiempo|estrategia\w* de tiempo|puntaje\w* (?:global|del icfes)|percentil\w*|resultados? del icfes|inscripci[oó]n al icfes|d[ií]a del examen|citaci[oó]n|pupitre\w*|sal[oó]n de examen|l[aá]piz de examen|borrador de examen|marcar (?:las )?respuestas|rellenar (?:el |los )?(?:[oó]valo|c[ií]rculo)\w*)\b/;

/** True when the topic is about the exam itself, not about an academic area. */
export function isIcfesExamMetaTopic(text: string): boolean {
  return EXAM_META.test(normalizeIcfesText(text));
}

/**
 * The context a class runs in: one of the five areas, or the exam itself.
 * The student's explicit choice always wins; the topic only decides when no
 * area was chosen. Never guesses an area for an exam-material topic.
 */
export function resolveIcfesClassSubject(value: unknown, text = ""): IcfesClassSubject | null {
  const area = normalizeIcfesSubject(value, text);
  if (area) return area;
  return isIcfesExamMetaTopic(String(typeof value === "string" ? value : "") + " " + text) ? ICFES_GENERAL : null;
}

/**
 * Whether a drawing belongs to the exam itself (booklet, answer sheet, the
 * desk and the room on test day) and therefore needs no academic area. A
 * mitochondrion or a function graph does need one.
 */
export function isExamMaterialRequest(text: string): boolean {
  const value = normalizeIcfesText(text);
  return /\b(cuadernillo\w*|booklet|hoja de respuestas|answer sheet|hoja [oó]ptica|pupitre\w*|sal[oó]n de examen|exam room|puesto de examen|l[aá]piz|borrador|reloj de examen|carn[eé]|citaci[oó]n|[oó]valos? de respuesta|burbujas? de respuesta)\b/.test(value)
    && !/\b(celula|mitocondria|organo|funcion|grafica|parabola|mapa|molecula|atomo|experimento)\b/.test(value);
}

export function normalizeIcfesText(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-CO").replace(/\s+/g, " ").trim();
}

export function normalizeIcfesSubject(value: unknown, text = ""): IcfesSubject | null {
  const normalize = normalizeIcfesText;
  const subject = typeof value === "string" ? normalize(value) : "";
  // A generic label ("Preparación Saber 11", "ICFES") is not an area: it never
  // matches below and the topic decides.
  // Explicit course/area selection always wins over incidental words in an exercise.
  if (subject.includes("matematic")) return "Matemáticas";
  if (subject.includes("lectura") || subject.includes("lenguaje")) return "Lectura Crítica";
  if (subject.includes("social") || subject.includes("ciudadan")) return "Sociales y Ciudadanas";
  if (subject.includes("natural") || subject.includes("ciencia")) return "Ciencias Naturales";
  if (subject.includes("ingles") || subject.includes("english")) return "Inglés";

  const normalized = normalize(text);
  if (!normalized) return null;

  // Resolve distinctive English curriculum concepts before Spanish cross-subject vocabulary.
  if (/\b(ingles|english|vocabulary|vocabulario en ingles|grammar|gramatica inglesa|reading comprehension|verb tenses|tiempos verbales|past simple|simple past|pasado simple|past continuous|pasado continuo|present simple|presente simple|present continuous|presente continuo|present perfect|presente perfecto|present perfect continuous|past perfect|pasado perfecto|future simple|futuro simple|future with will|going to|modal verbs?|verbos? modales?|irregular verbs?|verbos? irregulares?|regular verbs?|verbos? regulares?|comparatives?|comparativos?|superlatives?|superlativos?|conditionals?|condicional(?:es)?(?: cero|es? primero|es? segundo|es? tercero)?|passive voice|voz pasiva|reported speech|estilo indirecto|question tags?|gerunds?|gerundios?|infinitives?|infinitivos?|phrasal verbs?|verbos frasales|linking words|conectores en ingles|collocations?|adverbs? of frequency|adverbios de frecuencia|prepositions? of time|prepositions? of place|preposiciones? de tiempo|preposiciones? de lugar|word formation|formacion de palabras|synonym|sinonimos? en ingles|antonym|antonimos? en ingles|notices?|advertisements?|dialogues? in english|part [1-7] of (?:the )?(?:icfes|english))\b/.test(normalized)) return "Inglés";

  if (/\b(matematicas?|algebra|aritmetica|geometria|trigonometria|probabilidad|estadistica|ecuaciones?|inecuaciones?|fracciones?|porcentajes?|razones y proporciones|proporcionalidad|funcion(?:es)? lineales?|funcion(?:es)? cuadraticas?|plano cartesiano|pendiente de una recta|polinomios?|logaritmos?|potencias?|raiz cuadrada|teorema de pitagoras|perimetro|area de (?:un|una)|volumen|derivadas?|grafica de una funcion|parabola|geometria analitica|triangulos?|angulos?|media aritmetica|mediana|moda estadistica|secuencia numerica|sucesion numerica|variable independiente|variable dependiente|sistema de ecuaciones|expresion algebraica|numeros reales|numeros racionales|notacion cientifica|conversion de unidades|razon de cambio|interes simple|interes compuesto|funcion exponencial|funcion logaritmica|permutaciones?|combinaciones?|diagrama de arbol|desviacion estandar|rango intercuartil|logica (?:proposicional|matematica)|proposicion(?:es)?(?: logicas?| simples?| compuestas?)?|conjuncion(?: logica)?|disyuncion(?: logica| inclusiva| exclusiva)?|negacion(?: logica)?|condicional(?: logico)?|bicondicional|implicacion logica|tabla(?:s)? de verdad|valor(?:es)? de verdad|operador(?:es)? logicos?|conectivos? logicos?|cuantificador(?:es)?|teoria de conjuntos|conjuntos?(?: numericos| finitos| infinitos)?|union e interseccion|diagramas? de venn|recta numerica|razonamiento cuantitativo)\b/.test(normalized)) return "Matemáticas";

  if (/\b(lectura critica|comprension lectora|comprension de lectura|comprension de textos|interpretacion de textos|analisis textual|texto argumentativo|intencion comunicativa|intencion del autor|idea principal|idea central|tesis del texto|argumento central|inferencias?|conclusion del texto|conectores logicos|coherencia textual|cohesion textual|parrafos?|narrador|figuras? retoricas?|figuras? literarias?|genero textual|proposito comunicativo|punto de vista del autor|postura del autor|tipologia textual|estructura del texto|recursos literarios|relacion entre textos|voz del narrador|lenguaje figurado|significado contextual|intertextualidad|falacias argumentativas|texto discontinuo|caricatura|infografia|publicidad|proposito del autor|registro linguistico|enunciacion|argumentacion|tesis|argumentos?|contraargumentos?)\b/.test(normalized)) return "Lectura Crítica";

  // Colombian history the class teaches by name (the Bogotazo screenshot):
  // explicit events, people and periods → Sociales y Ciudadanas.
  if (/\b(bogotazo|9 de abril(?: de 1948)?|nueve de abril|1948|jorge eliecer gaitan|gaitan|violencia bipartidista|la violencia|frente nacional|partido liberal|partido conservador|rojas pinilla|guerra de los mil dias|masacre de las bananeras|toma del palacio de justicia|constituyente|independencia|virreinato|colonia espanola|conquista de america|revolucion|guerra mundial|holocausto|dictadura|imperio|edad media|renacimiento|ilustracion francesa|muiscas?|taironas?)\b/.test(normalized)) return "Sociales y Ciudadanas";

  if (/\b(sociales y ciudadanas|ciencias sociales|historia de colombia|historia universal|geografia|democracia|constitucion politica|derechos humanos|ciudadania|guerra fria|cold war|revolucion francesa|french revolution|revolucion industrial|industrial revolution|world war|simon bolivar|independencia de colombia|estado colombiano|ramas del poder|participacion politica|conflicto armado|colonizacion|globalizacion|economia circular|oferta y demanda|desigualdad social|migracion|territorio colombiano|desarrollo sostenible|organizacion del estado|centralismo|federalismo|poder ejecutivo|poder legislativo|poder judicial|sistema politico|modelos economicos|movimientos sociales|derecho internacional|soberania|constitucion de 1991|violencia en colombia|revolucion rusa|imperialismo|urbanizacion|estado social de derecho|mecanismos de participacion|control politico|pluralismo|multiculturalismo|ordenamiento territorial|fronteras|sectores economicos|indicadores economicos|inflacion|desempleo|conflicto social|memoria historica|justicia transicional|derecho internacional humanitario|poder politico|poder economico|legitimidad|coercion|autoridad politica|instituciones?(?: politicas| del estado)?|actores? (?:politicos|sociales)|el estado|estado nacion|gobierno|ciudadano\w*|elecciones?|voto|partidos? politicos?|opinion publica|medios de comunicacion|sindicatos?|gremios?|lobby|corrupcion|tributos?|impuestos?|presupuesto publico|politica publica)\b/.test(normalized)) return "Sociales y Ciudadanas";

  if (/\b(ciencias naturales|fisica|quimica|biologia|celulas?|ecosistemas?|genetica|fotosintesis|respiracion celular|evolucion biologica|seleccion natural|reacciones? quimicas?|atomos?|moleculas?|tabla periodica|enlaces? quimicos?|energia|fuerzas?|densidad|termodinamica|materia|presion atmosferica|velocidad|leyes de newton|circuitos? electricos?|electricidad|magnetismo|ondas? sonoras?|acidos?|bases?|escala de ph|variables? independientes?|variables? dependientes?|variable de control|experimentos?|hipotesis|metodo cientifico|contaminacion|cambio climatico|biodiversidad|cadena alimentaria|astronomia|estrellas? de neutrones|agujeros? negros?|sistema solar|orbitas?|gravedad|mitosis|meiosis|adn|arn|herencia|poblacion biologica|comunidades biologicas|ley de conservacion|recurso renovable|recurso no renovable|cambio de estado|soluciones quimicas|concentracion molar|cinematica|dinamica|electromagnetismo|circuitos en serie|circuitos en paralelo|ley de ohm|energia cinetica|energia potencial|trabajo mecanico|calor especifico|equilibrio termico|velocidad de reaccion|estequiometria|isotopos?|ph|osmosis|difusion|ecosistema acuatico|ecosistema terrestre|ciclo del carbono|ciclo del agua|biotecnologia|mutaciones?|seleccion artificial|adaptacion biologica|mitocondrias?|organelos?|organulos?|ribosomas?|reticulo endoplasmatico|aparato de golgi|lisosomas?|citoplasma|membrana (?:celular|plasmatica|externa|interna)|crestas mitocondriales|matriz mitocondrial|atp|cadena respiratoria|enzimas?|proteinas?|aminoacidos?|lipidos?|carbohidratos?|glucosa|vacuolas?|pared celular|celula (?:animal|vegetal|procariota|eucariota))\b/.test(normalized)) return "Ciencias Naturales";

  return null;
}
