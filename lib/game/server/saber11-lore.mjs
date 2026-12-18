// Narrativa pedagógica de Saber 11 para El Dorado.
// Cada esquirla conserva la explicación académica y la conecta con un personaje,
// una localización existente y una prueba de campo del mundo.
const clean = (value = "") => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const ROUTES = {
  "s11-matematicas": {
    title: "Matemáticas · Ruinas del Sol",
    default: { name: "Tomás, explorador de ruinas", place: "Ruinas del Sol", voice: "«Las piedras no revelan la ruta a quien solo las mira. Cada marca es una pista: mide, compara y encuentra la regla antes de mover el siguiente bloque»." },
    rules: [
      { test: /interes|porcent|finan|tasa|capital|credito|costo|presupuesto/, value: { name: "Doña Pacha, posadera del puerto", place: "Puerto del Río", voice: "«La expedición necesita provisiones. Una cuenta mal hecha deja a todo el grupo sin comida; comprueba siempre cuál es la cantidad de partida»." } },
      { test: /probab|estad|desvi|muestra|correl|distrib|media|mediana|moda|varianza/, value: { name: "Fray Tadeo, monje del páramo", place: "Páramo de Sumapaz", voice: "«He registrado lluvias, temperaturas y rastros durante meses. Un dato aislado engaña; compara la distribución completa antes de sacar conclusiones»." } },
      { test: /geometr|area|volumen|triang|pitag|semej|trigon|perimet|circulo|cilindro/, value: { name: "Tomás, explorador de ruinas", place: "Ruinas del Sol", voice: "«Este pasadizo está dibujado en una tablilla. Si calculas mal sus medidas, la expedición terminará contra una pared»." } },
      { test: /funcion|ecuacion|algebra|logarit|exponencial|sucesion|pendiente|sistema|inecuacion/, value: { name: "Chía, aprendiz de acertijos", place: "Aldea Guatavita", voice: "«¡Mira los símbolos! El mecanismo repite una regla. Descubre qué cambia y qué permanece para abrir la puerta»." } },
    ],
  },
  "s11-fisica": {
    title: "Física · Río Funza y Torre del Astrónomo",
    default: { name: "Capitán Ramiro, lanchero del Río Funza", place: "Río Funza", voice: "«El río no perdona las suposiciones. Observa el movimiento, identifica las fuerzas y usa las medidas antes de cruzar»." },
    rules: [
      { test: /fluido|presion|arquim|caudal|bernoulli|hidro|densidad|empuje|continuidad/, value: { name: "Capitán Ramiro, lanchero del Río Funza", place: "Río Funza", voice: "«La corriente puede volcar una barca. Entiende cómo se relacionan presión, profundidad y velocidad antes de elegir la ruta»." } },
      { test: /movim|mru|aceler|fuerza|newton|impuls|moment|torque|trabajo|vector|friccion|palanca/, value: { name: "Sargento Abril, guardia de los caminos", place: "Caminos de la expedición", voice: "«¡Alto ahí! Antes de mover la carga, dibuja todas las fuerzas. Una ruta segura empieza por distinguir dirección, sentido y magnitud; aquí no aceptamos cálculos a ojo»." } },
      { test: /onda|luz|opt|espectro|refrac|reflex|lente|electr|circuit|magnet|sonido|frecuencia/, value: { name: "Luz, astrónoma", place: "Torre del Astrónomo", voice: "«Desde la torre, una señal luminosa atraviesa la niebla. Sigue sus propiedades: lo que ves es una pista, no una respuesta automática»." } },
      { test: /calor|termod|dilat|temper|energia|transferencia/, value: { name: "Vulkan, herrero de la forja", place: "Forja de Vulkan", voice: "«El metal cambia frente al fuego, pero no por magia. Distingue qué energía entra, qué propiedad cambia y qué se conserva»." } },
    ],
  },
  "s11-quimica": {
    title: "Química · Botica y Forja",
    default: { name: "Doña Rosa, curandera", place: "Aldea Guatavita", voice: "«No preparo remedios a ciegas. Cada sustancia tiene propiedades, proporciones y reacciones: entenderlas puede salvar la expedición»." },
    rules: [
      { test: /ph|acido|base|soluc|molar|diluc|concentr|solubil|disol/, value: { name: "Doña Rosa, curandera", place: "Botica de la aldea", voice: "«Antes de mezclar los ingredientes, revisa la concentración y las condiciones. Una gota de más puede cambiar toda la preparación»." } },
      { test: /oxid|reduc|redox|combust|reaccion|equilibr|cinet|cataliz|entalp|termoquim|estequi|reactivo|mol|atomo|electron|enlace|isotop/, value: { name: "Vulkan, herrero de la forja", place: "Forja de Vulkan", voice: "«En mi forja nada aparece de la nada: los átomos se reorganizan. Sigue las cantidades y las transformaciones para obtener el material correcto»." } },
    ],
  },
  "s11-biologia": {
    title: "Biología · Laguna de Iraca y Selva",
    default: { name: "Yuma, cazadora de la aldea", place: "Bosque de la Niebla", voice: "«La selva está conectada. Sigue las huellas, observa a los seres vivos y averigua qué cambia cuando una pieza del ecosistema desaparece»." },
    rules: [
      { test: /ecosist|ecolog|cadena|trofic|biodivers|nicho|depred|productor|consumidor|poblacion|comunidad|bioma|sucesion|conserv/, value: { name: "Yuma, cazadora de la aldea", place: "Bosque de la Niebla", voice: "«Los rastros cuentan quién se alimenta de quién. Si una especie desaparece, la consecuencia puede recorrer toda la red de la selva»." } },
      { test: /planta|xilema|floema|estoma|fotos|transpir|ciclo|agua|suelo|frailejon|nutriente/, value: { name: "Iraca, chamana de la laguna", place: "Laguna de Iraca y Páramo de Sumapaz", voice: "«El agua viaja, se almacena y regresa. La laguna y el páramo guardan pistas de un ciclo que sostiene la vida de toda la región»." } },
      { test: /gene|heren|mendel|cromos|meios|mitos|mutac|alelo|genotipo|fenotipo|seleccion|evol|especiac|adaptac/, value: { name: "Don Efraín y la Guardiana", place: "Cueva de los Huesos y Bosque de la Niebla", voice: "«Los huesos y las generaciones dejan rastros. Distingue lo que se hereda, lo que varía y cómo cambia una población con el tiempo»." } },
      { test: /celul|membrana|organelo|mitocond|inmun|antigen|anticuer|digestion|enzima|homeost|hormona|respiracion|atp/, value: { name: "Doña Rosa, curandera", place: "Botica de la aldea", voice: "«El cuerpo también es un mundo: cada estructura cumple una función y varios sistemas cooperan para mantenerlo vivo»." } },
    ],
  },
  "s11-lectura": {
    title: "Lectura Crítica · Archivos de las Ruinas",
    default: { name: "Chía, aprendiz de acertijos", place: "Ruinas del Sol", voice: "«Este texto es un mapa. No inventes lo que no dice: reúne las pistas, conecta las ideas y demuestra de dónde sale tu conclusión»." },
    rules: [
      { test: /falac|argument|tesis|contraargument|persuas|retor|iron|intencion|tono|fuente|confiab|sesgo|evidenc/, value: { name: "Kira, cazadora de hechiceros", place: "Bosque de la Niebla", voice: "«Los hechiceros esconden trampas en argumentos que parecen sólidos. Separa la evidencia del ataque personal y no confundas seguridad con verdad»." } },
      { test: /infer|idea|proposito|conector|cohes|coher|estructura|narrador|punto.de.vista|literal|implic/, value: { name: "Chía, aprendiz de acertijos", place: "Ruinas del Sol", voice: "«La inscripción no entrega todas sus respuestas. Une las pistas explícitas, pero no añadas información que el texto jamás confirmó»." } },
    ],
  },
  "s11-sociales": {
    title: "Sociales y Ciudadanas · Memorias de Guatavita",
    default: { name: "Cacique Guatavita", place: "Aldea Guatavita y Laguna de Iraca", voice: "«La memoria de un pueblo no se lee desde una sola voz. Escucha a sus actores, examina sus intereses y comprende el contexto antes de juzgar»." },
    rules: [
      { test: /constit|derech|poder|rama|democ|ciudadan|tutela|particip|estado|justicia|ley|gobierno|conflicto|actor|perspect/, value: { name: "Sir Gaspar, caballero escapado", place: "Campamento Orco y Aldea Guatavita", voice: "«Una decisión cambia la vida de la gente. Identifica quién tiene autoridad, qué derechos están en juego y quién puede exigir que se respeten»." } },
      { test: /hist|independ|colomb|muisc|colon|fuente|territ|memoria|revol|econom|cultura|guatavita|boyaca/, value: { name: "Cacique Guatavita", place: "Aldea Guatavita y Laguna de Iraca", voice: "«Estas memorias vienen de tiempos distintos. Contrasta las fuentes y no confundas el relato de quien vivió un hecho con la interpretación de quien lo cuenta»." } },
    ],
  },
  "s11-ingles": {
    title: "English · The Witch's Wordcraft",
    default: { name: "Lady Moira, the English Witch", place: "Refugio de Lady Moira", voice: "«The Mist twists words. Read the whole spell, follow the clues around each blank, and choose the expression that keeps the meaning clear»." },
    rules: [
      { test: /tense|conditional|verb|grammar|modal|passive|reported|preposition|pronoun|connector|clause|sentence/, value: { name: "Lady Moira, the English Witch", place: "Refugio de Lady Moira", voice: "«A spell changes when its tense or connector changes. Check the time clues, the subject and the meaning of the whole sentence»." } },
      { test: /reading|inference|main.idea|purpose|tone|vocabulary|context|text|author/, value: { name: "Lady Moira, the English Witch", place: "Refugio de Lady Moira", voice: "«Do not translate each word in isolation. Read the passage, collect context clues and infer only what the text supports»." } },
    ],
  },
};

const FIELD_TRIALS = {
  "s11-matematicas": [
    { test: /probab|estad|desvi|muestra|correl|distrib|media|mediana|moda|varianza/, text: "Prueba de campo: compara dos registros de exploración. Revisa la muestra, la dispersión y la medida que sí responde a la pregunta; un promedio aislado puede ocultar diferencias importantes." },
    { test: /geometr|area|volumen|triang|pitag|semej|trigon|perimet|circulo|cilindro/, text: "Prueba de campo: dibuja el plano de una cámara, identifica las medidas conocidas y decide qué relación geométrica permite hallar la distancia o el espacio que falta." },
    { test: /funcion|ecuacion|algebra|logarit|exponencial|sucesion|pendiente|sistema|inecuacion/, text: "Prueba de campo: convierte las pistas del mecanismo en variables, encuentra la relación entre ellas y explica qué representa cada resultado dentro de la expedición." },
    { test: /interes|porcent|finan|tasa|capital|credito|costo|presupuesto/, text: "Prueba de campo: calcula el costo real de las provisiones. Señala la cantidad base de cada porcentaje y no sumes tasas que se aplican en momentos distintos." },
  ],
  "s11-fisica": [
    { test: /fluido|presion|arquim|caudal|bernoulli|hidro|densidad|empuje|continuidad/, text: "Prueba de campo: predice qué cambia al variar la profundidad, el área o la velocidad del agua. Distingue presión, fuerza y caudal; no son la misma magnitud." },
    { test: /movim|mru|aceler|fuerza|newton|impuls|moment|torque|trabajo|vector|friccion|palanca/, text: "Prueba de campo: dibuja el cuerpo aislado, identifica todas las fuerzas externas y descompón las que tengan dirección oblicua. Calcula la fuerza resultante y relaciona su valor con la aceleración; si hay equilibrio, justifica por qué la resultante es cero." },
    { test: /onda|luz|opt|espectro|refrac|reflex|lente|electr|circuit|magnet|sonido|frecuencia/, text: "Prueba de campo: sigue una señal desde su fuente hasta el observador. Identifica qué propiedad se conserva, cuál cambia y qué variable permite calcular la respuesta." },
    { test: /calor|termod|dilat|temper|energia|transferencia/, text: "Prueba de campo: registra el estado inicial y final de un material. Explica la transferencia de energía y diferencia temperatura, calor y cambio de estado." },
  ],
  "s11-quimica": [
    { test: /ph|acido|base|soluc|molar|diluc|concentr|solubil|disol/, text: "Prueba de campo: prepara una mezcla controlada. Identifica soluto, solvente, volumen final y concentración antes de comparar dos frascos." },
    { test: /oxid|reduc|redox|combust|reaccion|equilibr|cinet|cataliz|entalp|termoquim|estequi|reactivo|mol|atomo|electron|enlace|isotop/, text: "Prueba de campo: reconstruye la transformación desde sus partículas. Conserva átomos y carga, compara proporciones y determina qué condición altera el proceso." },
  ],
  "s11-biologia": [
    { test: /ecosist|ecolog|cadena|trofic|biodivers|nicho|depred|productor|consumidor|poblacion|comunidad|bioma|sucesion|conserv/, text: "Prueba de campo: cambia una especie de la red y predice efectos directos e indirectos. Separa el flujo de energía del reciclaje de la materia." },
    { test: /planta|xilema|floema|estoma|fotos|transpir|ciclo|agua|suelo|frailejon|nutriente/, text: "Prueba de campo: sigue el agua o los nutrientes desde el suelo hasta los seres vivos. Explica qué proceso se altera cuando cambia una condición ambiental." },
    { test: /gene|heren|mendel|cromos|meios|mitos|mutac|alelo|genotipo|fenotipo|seleccion|evol|especiac|adaptac/, text: "Prueba de campo: analiza una población o un cruce. Distingue genotipo, fenotipo y variación heredable; una posibilidad estadística no garantiza el resultado de cada individuo." },
    { test: /celul|membrana|organelo|mitocond|inmun|antigen|anticuer|digestion|enzima|homeost|hormona|respiracion|atp/, text: "Prueba de campo: identifica la estructura implicada, su función y la consecuencia de bloquearla. Explica la cadena causal, no solo el nombre del órgano u organelo." },
  ],
  "s11-lectura": [
    { test: /falac|argument|tesis|contraargument|persuas|retor|iron|intencion|tono|fuente|confiab|sesgo|evidenc/, text: "Prueba de campo: identifica la postura, la evidencia y los supuestos del autor. Decide si el razonamiento realmente sostiene la conclusión o solo parece convincente." },
    { test: /infer|idea|proposito|conector|cohes|coher|estructura|narrador|punto.de.vista|literal|implic/, text: "Prueba de campo: señala las palabras o fragmentos que sustentan tu inferencia. Descarta opciones que añadan información externa al texto." },
  ],
  "s11-sociales": [
    { test: /constit|derech|poder|rama|democ|ciudadan|tutela|particip|estado|justicia|ley|gobierno|conflicto|actor|perspect/, text: "Prueba de campo: identifica los actores, sus intereses, la escala del problema y el mecanismo institucional pertinente. Una solución debe evaluarse por sus efectos sobre distintos grupos." },
    { test: /hist|independ|colomb|muisc|colon|fuente|territ|memoria|revol|econom|cultura|guatavita|boyaca/, text: "Prueba de campo: contrasta dos fuentes sobre un mismo hecho. Examina autor, fecha, propósito y contexto antes de aceptar una interpretación." },
  ],
  "s11-ingles": [
    { test: /tense|conditional|verb|grammar|modal|passive|reported|preposition|pronoun|connector|clause|sentence/, text: "Field trial: read the complete sentence, identify the subject and time marker, then check which grammatical form preserves the intended meaning." },
    { test: /reading|inference|main.idea|purpose|tone|vocabulary|context|text|author/, text: "Field trial: use clues from the whole passage. Choose the inference or word meaning supported by the text, not simply the option that sounds familiar." },
  ],
};

function classify(concept) {
  const area = String(concept?.tema ?? "");
  const id = clean(concept?.id);
  const title = clean(concept?.frente);
  const text = `${id} ${title}`;
  const route = ROUTES[area];
  if (!route) return {
    title: "Esquirla de la Ciudad del Saber",
    narrator: { name: "El Sabio", place: "Aldea Guatavita", voice: "«Cada fragmento guarda una herramienta para reconstruir la Ciudad del Saber. Comprende la regla y úsala cuando la niebla vuelva a ponerla a prueba»." },
    trial: "Prueba de campo: explica la regla con tus propias palabras y aplícala a una situación nueva de la expedición.",
    seal: "Esquirla de la Memoria",
  };
  const selected = route.rules.find((rule) => rule.test.test(text))?.value ?? route.default;
  const trial = FIELD_TRIALS[area]?.find((rule) => rule.test.test(text))?.text
    ?? "Prueba de campo: explica qué dato del escenario necesitas, aplica el concepto y justifica por qué las otras interpretaciones no funcionan.";
  const priority = Number(concept?.prioridad ?? 2);
  const seal = priority >= 4 ? "Núcleo del Umbral" : priority >= 3 ? "Sello de las Ruinas" : "Esquirla de la Primera Ruta";
  return { title: route.title, narrator: selected, trial, seal };
}

/** Devuelve el reverso narrativo sin eliminar ni alterar la explicación disciplinar original. */
export function narrarConceptoSaber11(concept) {
  const story = classify(concept);
  const definition = String(concept?.reverso ?? "").trim();
  return [
    `**${story.seal} · ${String(concept?.frente ?? "Concepto sin título")}**`,
    `**Ruta:** ${story.title} · ${story.narrator.place}`,
    `**${story.narrator.name}:** ${story.narrator.voice}`,
    `**Conocimiento que recupera la esquirla:** ${definition}`,
    `**Prueba de campo:** ${story.trial.replace(/^Prueba de campo:\s*/i, "").replace(/^Field trial:\s*/i, "")}`,
  ].join("\n\n");
}

/** Metadatos usados por las pruebas de contrato del banco de conceptos. */
export function rutaNarrativaSaber11(concept) {
  const story = classify(concept);
  return { ruta: story.title, lugar: story.narrator.place, personaje: story.narrator.name, sello: story.seal };
}
