// Banco de lectura con estímulos completos para los combates de El Dorado.
// Los pasajes son originales y didácticos: se evalúan interpretación, evidencia y transferencia,
// no la memorización de definiciones ni la repetición de preguntas sin contexto.

const tarjeta = (id, tema, frente, reverso, pregunta, correcta, distractores, explicacion) => ({
  id, tema, frente, reverso, pregunta, correcta, distractores, explicacion, prioridad: 4,
});

const reto = (id, conceptos, competencia, contexto, dificultad, pregunta, correcta, distractores, porque, explicacion, pasajeTitulo, pasaje) => ({
  id, conceptos, modo: "aplicar", competencia, contexto, dificultad, pregunta, correcta,
  distractores, porque, explicacion, revision: "revisado", prioridad: 4, pasajeTitulo, pasaje,
});

export const SABER11_PASAJES_TEMAS = {
  "s11-matematicas": "Matemáticas · razonamiento cuantitativo",
  "s11-lectura": "Lectura Crítica · lectura de textos y argumentación",
  "s11-sociales": "Sociales y Ciudadanas · fuentes, ciudadanía y territorio",
  "s11-ingles": "Inglés · comprensión de textos A2–B1",
};

export const SABER11_PASAJES_CONCEPTOS = [
  tarjeta("pas-lc-modalidades", "s11-lectura", "Modalidades y tipos de texto",
    "La narración relata acontecimientos; la descripción presenta rasgos; el diálogo reproduce intercambios; la exposición explica un tema; la argumentación defiende una tesis con razones. Un mismo texto puede combinar modalidades, así que se clasifica por el propósito y la organización que predominan.",
    "Un escrito presenta un problema, explica sus causas y defiende una solución con razones. ¿Qué modalidad predomina?",
    "Argumentativa", ["Narrativa", "Descriptiva", "Dialogada"],
    "La presencia de una tesis defendida mediante razones indica argumentación, aunque el texto también explique hechos."
  ),
  tarjeta("pas-lc-propiedades", "s11-lectura", "Adecuación, coherencia y cohesión",
    "La adecuación ajusta registro y lenguaje a la situación; la coherencia mantiene un sentido global y ordena las ideas; la cohesión enlaza frases con conectores, repeticiones y referentes. La corrección atiende las normas gramaticales y ortográficas. Son propiedades distintas, aunque se apoyan entre sí.",
    "Un texto tiene ideas pertinentes, pero sus párrafos no se conectan y sus pronombres no tienen referente claro. ¿Qué propiedad está más comprometida?",
    "La cohesión", ["La adecuación", "La extensión", "La intención del autor"],
    "Los conectores y referentes enlazan formalmente las partes; por eso el problema principal es de cohesión."
  ),
  tarjeta("pas-lc-tesis", "s11-lectura", "Tesis, argumentos y evidencias",
    "La tesis es la postura que el autor quiere que el lector acepte. Los argumentos son las razones que la apoyan; los datos, ejemplos, testimonios y estudios pueden funcionar como evidencias. Una frase contundente no se vuelve evidencia solo por sonar segura: debe ser pertinente y verificable.",
    "En una columna, ¿qué debes buscar para distinguir la tesis de un argumento?",
    "La tesis expresa qué postura se defiende; el argumento explica por qué debería aceptarse",
    ["La tesis siempre es el título; el argumento siempre es la última oración", "La tesis es un dato estadístico y el argumento una opinión sin respaldo", "Tesis y argumento significan exactamente lo mismo"],
    "La tesis es la idea defendida y los argumentos son las razones que sostienen esa idea; su ubicación puede variar."
  ),
  tarjeta("pas-lc-contraargumento", "s11-lectura", "Contraargumento y refutación",
    "Un contraargumento presenta una objeción relevante a la tesis. La refutación responde esa objeción con razones o evidencia; también puede limitar el alcance de la postura. Reconocer la postura rival no significa que el autor haya abandonado su tesis.",
    "¿Qué función cumple un párrafo que presenta una objeción y luego explica por qué no invalida la tesis?",
    "Reconoce un contraargumento y lo responde mediante una refutación",
    ["Cambia automáticamente la tesis por la postura rival", "Introduce un personaje y el inicio de una narración", "Sustituye toda evidencia por una descripción"],
    "El autor considera una objeción y responde a ella; esa estructura fortalece o precisa su argumentación."
  ),
  tarjeta("pas-lc-evidencia-falacia", "s11-lectura", "Calidad de evidencia y falacias",
    "Una evidencia debe ser pertinente a la afirmación, suficiente para respaldarla y obtenida con un método confiable. Una generalización apresurada concluye algo amplio a partir de pocos casos; un ataque personal desacredita a quien habla en vez de responder sus razones.",
    "¿Qué pregunta ayuda más a evaluar un argumento basado en una encuesta?",
    "Quién fue encuestado, cómo se seleccionó la muestra y si representa a la población sobre la que se concluye",
    ["Si el informe tiene muchas páginas", "Si el autor usa palabras difíciles", "Si el resultado coincide con lo que yo ya pensaba"],
    "La calidad de una conclusión depende de cómo se obtuvieron los datos y del alcance que permite la muestra."
  ),
  tarjeta("pas-lc-conectores", "s11-lectura", "Conectores y relaciones lógicas",
    "Los conectores anuncian relaciones entre ideas: contraste (sin embargo), consecuencia (por lo tanto), causa (porque), adición (además), concesión (aunque) y orden (en primer lugar). No se eligen por sonar elegantes, sino por la relación lógica que realmente existe.",
    "Si la segunda oración expresa una consecuencia de la primera, ¿qué tipo de conector corresponde?",
    "Uno de consecuencia, como «por lo tanto»", ["Uno de contraste, como «sin embargo»", "Uno de comparación, como «de igual forma»", "Uno de concesión, como «aunque»"],
    "El conector debe expresar que la segunda idea se deriva de la primera, no que se opone o se parece a ella."
  ),
  tarjeta("pas-lc-narrador", "s11-lectura", "Narrador y focalización",
    "El narrador es la voz que cuenta, no necesariamente el autor real. La focalización determina desde qué conocimiento o perspectiva se presentan los hechos: puede limitarse a lo que sabe un personaje o ofrecer información más amplia. Esa elección controla lo que el lector conoce.",
    "¿Qué efecto produce un relato contado por un personaje que desconoce lo que ocurre fuera de su habitación?",
    "Limita la información a lo que ese personaje percibe o conoce",
    ["Demuestra que el autor vivió los hechos", "Permite conocer todos los pensamientos de los demás", "Elimina la perspectiva del relato"],
    "La información queda restringida al conocimiento del personaje; el lector comparte esa limitación."
  ),
  tarjeta("pas-lc-discontinuos", "s11-lectura", "Textos discontinuos y lectura de datos",
    "Tablas, gráficas, mapas, avisos e infografías distribuyen información sin seguir párrafos continuos. Para interpretarlos, revisa título, fuente, leyenda, unidades, escala y notas; después relaciona los datos. Una imagen llamativa no sustituye la lectura de sus valores.",
    "¿Qué debes comprobar antes de comparar dos barras de una gráfica?",
    "Que representen la misma variable, unidad, periodo y escala",
    ["Que tengan colores distintos", "Que el eje comience siempre en cero, sin excepción", "Que la barra más alta sea necesariamente la más importante"],
    "La comparación solo es válida cuando las variables y sus condiciones de representación son comparables."
  ),
  tarjeta("pas-sc-perspectivas", "s11-sociales", "Perspectiva, actor e interés social",
    "Analizar una perspectiva implica identificar quién habla, qué posición ocupa, qué intereses tiene y qué experiencias puede conocer. Una fuente puede aportar información valiosa sin representar a toda la sociedad. Contrastar perspectivas permite reconocer acuerdos, conflictos, silencios y límites.",
    "¿Por qué conviene comparar testimonios de actores distintos sobre un mismo proceso histórico?",
    "Porque cada actor puede revelar intereses, experiencias y efectos diferentes del proceso",
    ["Porque una fuente individual siempre es falsa", "Porque todas las fuentes deben decir exactamente lo mismo", "Porque la fecha de una fuente elimina su perspectiva"],
    "Las perspectivas permiten comprender dimensiones distintas; ninguna voz aislada resume automáticamente a toda la sociedad."
  ),
  tarjeta("pas-sc-constitucion", "s11-sociales", "Constitución y mecanismos de protección",
    "La Constitución de 1991 define a Colombia como Estado social de derecho y reconoce mecanismos de protección. La tutela busca proteger derechos fundamentales ante amenaza o vulneración; la acción popular protege derechos e intereses colectivos; el habeas corpus protege la libertad personal frente a una privación ilegal.",
    "¿Qué criterio debe orientar la elección de un mecanismo de protección?",
    "El tipo de derecho afectado y la finalidad concreta de la protección solicitada",
    ["Escoger siempre la acción más conocida", "Usar tutela para cualquier desacuerdo comercial", "Usar habeas corpus para proteger el ambiente"],
    "Cada mecanismo responde a una finalidad jurídica distinta; no son intercambiables."
  ),
  tarjeta("pas-sc-causalidad", "s11-sociales", "Causa, consecuencia y multicausalidad histórica",
    "Los procesos sociales suelen tener varias causas y consecuencias. Una secuencia temporal no basta para probar causalidad: se deben analizar condiciones económicas, políticas, culturales y territoriales, así como los actores implicados y las explicaciones alternativas.",
    "¿Qué hace más sólida una explicación sobre el origen de un conflicto social?",
    "Relacionar varios factores y mostrar cómo interactúan sin reducir el proceso a una sola causa",
    ["Afirmar que todo ocurrió por una única decisión", "Elegir la causa que aparece primero en una cronología", "Ignorar las diferencias entre los actores"],
    "Una explicación multicausal considera las relaciones entre condiciones y decisiones, y evalúa sus efectos."
  ),
  tarjeta("pas-en-main-idea", "s11-ingles", "Main idea and supporting details",
    "The main idea is the central message of a passage. Supporting details explain, illustrate or provide evidence for it. A title or repeated word may offer a clue, but the correct answer must account for the whole passage, not just one sentence.",
    "When you read a short English passage, how can you identify its main idea?",
    "Choose the statement that connects the most important information across the whole passage",
    ["Choose the first unfamiliar word", "Copy the longest sentence without checking the rest", "Choose a detail that appears only once"],
    "The main idea summarizes the passage as a whole; a single example or sentence may be only supporting information."
  ),
  tarjeta("pas-en-inference-reference", "s11-ingles", "Inference, reference and context clues",
    "An inference combines clues from the passage to reach a supported conclusion. Reference words such as it, they, this and those point to earlier ideas. Context clues help infer an unfamiliar word, but the answer must fit the sentence and the passage.",
    "What should you do when a question asks what «they» refers to in a reading?",
    "Look back for the noun or group of people that agrees in meaning and number",
    ["Translate «they» without reading the sentence", "Assume it always refers to the last word", "Choose a new subject that is not mentioned"],
    "Reference is resolved through grammar and meaning; number agreement and the surrounding sentences help locate the antecedent."
  ),
  tarjeta("pas-en-purpose-tone", "s11-ingles", "Writer's purpose and attitude",
    "A writer may inform, explain, persuade, warn, entertain or describe. Attitude is the position or tone conveyed through word choice and contrast. Words such as however, although and therefore show how ideas relate; do not infer an extreme opinion from a neutral passage.",
    "How can you identify a writer's purpose in an English passage?",
    "Connect the content, language and intended effect on the reader",
    ["Look only at the passage length", "Assume every text is trying to persuade", "Choose the option with the strongest emotion"],
    "Purpose is inferred from what the writer does with the information and how the passage addresses its audience."
  ),
  tarjeta("pas-en-grammar-context", "s11-ingles", "Grammar in context",
    "Choose a verb form by combining its meaning with time expressions, subject agreement and the relationship between events. Present perfect connects past events with the present; past simple places a completed event in a finished past time. In a cloze task, every option must fit the sentence and the whole paragraph.",
    "What should you check before selecting a verb form in a passage?",
    "Time reference, subject agreement and the meaning of the whole sentence",
    ["Only the length of the verb", "Only whether the sentence has a comma", "The first option that looks familiar"],
    "Grammar in context requires the form to match the timeline, subject and intended meaning."
  ),
];

export const SABER11_PASAJES_RETOS = [
  // LECTURA CRÍTICA · textos continuos, tesis, evidencias, inferencias y discontinuos.
  reto("pas-r-lc-tesis-bosque", ["pas-lc-tesis", "pas-lc-evidencia-falacia"], "lectura.global", "columna de opinión", 3,
    "¿Cuál enunciado expresa la tesis central de la autora?",
    "La restauración del bosque debe acompañarse de acuerdos que permitan a la comunidad conservarlo y vivir de él",
    ["La vereda tiene dos quebradas y una escuela", "Los árboles jóvenes necesitan agua durante el verano", "La alcaldía registró 120 hectáreas de bosque"],
    [
      "Esta opción recupera la postura que organiza todo el texto: restauración con participación y sostenibilidad comunitaria.",
      "Es un dato de contexto, no la postura defendida.",
      "Es una cifra que puede servir como evidencia, pero no expresa lo que la autora propone."
    ],
    "La tesis no es el dato más llamativo: es la propuesta que la autora intenta justificar. Las razones sobre agua, empleo y vigilancia la respaldan.",
    "La restauración no se hace sola",
    "Documento de opinión publicado en el boletín de una vereda ficticia.\n\nDurante años, la tala redujo la cobertura del bosque que protege las quebradas. La alcaldía propone sembrar diez mil árboles en la ladera. La meta es valiosa, pero plantar no basta: algunas campañas anteriores fracasaron porque no hubo mantenimiento ni acuerdos con quienes viven allí.\n\nLa restauración debe combinar reforestación, vigilancia comunitaria y alternativas económicas sostenibles. Los habitantes conocen los caminos, las temporadas de lluvia y los puntos donde el suelo se erosiona. Además, si las familias reciben formación y apoyo para desarrollar actividades compatibles con el bosque, tendrán más razones para protegerlo.\n\nEl proyecto debería medir la supervivencia de los árboles y la recuperación del agua, no solo contar cuántos fueron sembrados."
  ),
  reto("pas-r-lc-evidencia", ["pas-lc-tesis", "pas-lc-evidencia-falacia"], "lectura.critica", "evaluación de evidencia", 3,
    "¿Cuál evidencia respaldaría de manera más sólida la propuesta de la autora?",
    "Un seguimiento de varios años que compare supervivencia de árboles, calidad del agua y participación de familias en zonas con y sin el programa",
    ["Una fotografía del día de la siembra", "La opinión de una sola persona que asistió al lanzamiento", "El número total de árboles comprados, sin saber cuántos sobrevivieron"],
    [
      "Combina indicadores relacionados con la tesis y permite observar resultados a lo largo del tiempo.",
      "La fotografía registra una actividad, pero no demuestra sus efectos.",
      "Comprar árboles no prueba que se hayan establecido ni que el ecosistema se haya recuperado."
    ],
    "La evidencia debe corresponder a lo que se afirma. Para evaluar una restauración se requieren resultados ecológicos y sociales, no solo registros del evento inicial.",
    "La restauración no se hace sola",
    "Documento de opinión publicado en el boletín de una vereda ficticia.\n\nDurante años, la tala redujo la cobertura del bosque que protege las quebradas. La alcaldía propone sembrar diez mil árboles en la ladera. La meta es valiosa, pero plantar no basta: algunas campañas anteriores fracasaron porque no hubo mantenimiento ni acuerdos con quienes viven allí.\n\nLa restauración debe combinar reforestación, vigilancia comunitaria y alternativas económicas sostenibles. Los habitantes conocen los caminos, las temporadas de lluvia y los puntos donde el suelo se erosiona. Además, si las familias reciben formación y apoyo para desarrollar actividades compatibles con el bosque, tendrán más razones para protegerlo.\n\nEl proyecto debería medir la supervivencia de los árboles y la recuperación del agua, no solo contar cuántos fueron sembrados."
  ),
  reto("pas-r-lc-contraargumento", ["pas-lc-contraargumento"], "lectura.global", "estructura argumentativa", 3,
    "¿Qué función cumple la frase «La meta es valiosa, pero plantar no basta» dentro del razonamiento?",
    "Reconoce el valor de la propuesta y limita una solución incompleta antes de presentar una alternativa más amplia",
    ["Abandona la tesis y defiende que no se planten árboles", "Introduce una narración sobre el origen de la vereda", "Presenta una cifra que demuestra por sí sola el éxito del proyecto"],
    [
      "La autora concede que la siembra es valiosa, pero argumenta que necesita mantenimiento y participación.",
      "No rechaza la reforestación; cuestiona que sea la única acción.",
      "La frase no contiene una cifra ni evidencia cuantitativa."
    ],
    "La palabra «pero» marca un contraste: acepta una parte de la propuesta y señala su límite para precisar la tesis.",
    "La restauración no se hace sola",
    "Documento de opinión publicado en el boletín de una vereda ficticia.\n\nDurante años, la tala redujo la cobertura del bosque que protege las quebradas. La alcaldía propone sembrar diez mil árboles en la ladera. La meta es valiosa, pero plantar no basta: algunas campañas anteriores fracasaron porque no hubo mantenimiento ni acuerdos con quienes viven allí.\n\nLa restauración debe combinar reforestación, vigilancia comunitaria y alternativas económicas sostenibles. Los habitantes conocen los caminos, las temporadas de lluvia y los puntos donde el suelo se erosiona. Además, si las familias reciben formación y apoyo para desarrollar actividades compatibles con el bosque, tendrán más razones para protegerlo.\n\nEl proyecto debería medir la supervivencia de los árboles y la recuperación del agua, no solo contar cuántos fueron sembrados."
  ),
  reto("pas-r-lc-conector", ["pas-lc-conectores"], "lectura.local", "relación lógica entre enunciados", 2,
    "En el último párrafo, ¿qué relación introduce «no solo… sino»?",
    "Contrasta un indicador limitado (contar siembras) con otros resultados más completos que también deben evaluarse",
    ["Presenta una causa que explica por qué se sembraron árboles", "Ordena dos hechos cronológicos", "Introduce una conclusión que elimina los indicadores ecológicos"],
    [
      "La estructura contrapone el conteo de siembras con supervivencia y recuperación del agua, ampliando la evaluación.",
      "No hay una relación temporal ni se explica la causa de la siembra.",
      "La autora no elimina indicadores: propone medir resultados adicionales."
    ],
    "Los conectores se interpretan por la relación que construyen. Aquí se critica usar un solo indicador y se propone una evaluación más completa.",
    "La restauración no se hace sola",
    "Documento de opinión publicado en el boletín de una vereda ficticia.\n\nDurante años, la tala redujo la cobertura del bosque que protege las quebradas. La alcaldía propone sembrar diez mil árboles en la ladera. La meta es valiosa, pero plantar no basta: algunas campañas anteriores fracasaron porque no hubo mantenimiento ni acuerdos con quienes viven allí.\n\nLa restauración debe combinar reforestación, vigilancia comunitaria y alternativas económicas sostenibles. Los habitantes conocen los caminos, las temporadas de lluvia y los puntos donde el suelo se erosiona. Además, si las familias reciben formación y apoyo para desarrollar actividades compatibles con el bosque, tendrán más razones para protegerlo.\n\nEl proyecto debería medir la supervivencia de los árboles y la recuperación del agua, no solo contar cuántos fueron sembrados."
  ),
  reto("pas-r-lc-texto-modalidad", ["pas-lc-modalidades"], "lectura.global", "identificación de modalidad textual", 2,
    "¿Por qué el fragmento se clasifica principalmente como argumentativo y no como expositivo?",
    "Porque sostiene una propuesta y presenta razones para que el lector la acepte",
    ["Porque contiene únicamente una lista neutral de características del bosque", "Porque relata en orden temporal una aventura de un personaje", "Porque reproduce una conversación entre dos habitantes"],
    [
      "La autora defiende una propuesta y usa razones; esa finalidad persuasiva caracteriza la argumentación.",
      "El fragmento sí informa, pero la información sirve a una postura defendida.",
      "No hay personajes ni una secuencia de acontecimientos narrados.",
      "No se presenta un diálogo entre interlocutores."
    ],
    "Los textos pueden combinar modalidades. Para clasificar, observa la finalidad dominante: aquí se intenta convencer sobre cómo restaurar el bosque.",
    "La restauración no se hace sola",
    "Documento de opinión publicado en el boletín de una vereda ficticia.\n\nDurante años, la tala redujo la cobertura del bosque que protege las quebradas. La alcaldía propone sembrar diez mil árboles en la ladera. La meta es valiosa, pero plantar no basta: algunas campañas anteriores fracasaron porque no hubo mantenimiento ni acuerdos con quienes viven allí.\n\nLa restauración debe combinar reforestación, vigilancia comunitaria y alternativas económicas sostenibles. Los habitantes conocen los caminos, las temporadas de lluvia y los puntos donde el suelo se erosiona. Además, si las familias reciben formación y apoyo para desarrollar actividades compatibles con el bosque, tendrán más razones para protegerlo.\n\nEl proyecto debería medir la supervivencia de los árboles y la recuperación del agua, no solo contar cuántos fueron sembrados."
  ),
  reto("pas-r-lc-narrador", ["pas-lc-narrador"], "lectura.critica", "focalización narrativa", 2,
    "¿Qué efecto produce que el relato esté narrado desde lo que sabe Mara?",
    "El lector comparte su conocimiento limitado y descubre el peligro al mismo tiempo que ella",
    ["El narrador puede revelar todos los pensamientos de cualquier habitante", "Mara se convierte automáticamente en la autora real del relato", "El lector conoce desde el principio todo lo que ocurre en la montaña"],
    [
      "La focalización interna restringe la información a lo que Mara percibe o comprende.",
      "El narrador y el personaje no son la misma figura que el autor real.",
      "La información no es omnisciente: el texto limita lo que el lector sabe."
    ],
    "La focalización controla cuánto sabe el lector. Si sigue la perspectiva de Mara, no recibe información que ella todavía desconoce.",
    "La luz en la montaña",
    "Mara subió al mirador antes del amanecer. Desde allí alcanzaba a ver la quebrada, pero la neblina cubría el sendero del norte. Oyó tres golpes secos detrás de las piedras. Pensó que era el eco de una rama, aunque los golpes se repitieron con el mismo intervalo. No vio a nadie. Guardó la brújula y decidió esperar a que aclarara. Solo entonces notó que la luz de su linterna ya no estaba detrás de ella, sino al otro lado del camino."
  ),
  reto("pas-r-lc-tabla", ["pas-lc-discontinuos"], "lectura.local", "interpretación de tabla", 3,
    "Según la tabla, ¿qué zona tuvo la mayor reducción de turbidez entre abril y junio?",
    "Zona C",
    ["Zona A", "Zona B", "Las tres zonas redujeron lo mismo"],
    [
      "La zona C bajó de 32 a 14 unidades: una reducción de 18, la mayor de las tres.",
      "La zona A bajó 8 unidades, de 20 a 12.",
      "La zona B bajó 12 unidades, de 26 a 14; no supera la reducción de C.",
      "Las reducciones fueron distintas: 8, 12 y 18 unidades."
    ],
    "Lee las columnas y resta junio a abril para cada zona. La comparación exige usar la misma variable y unidad.",
    "Registro de turbidez de tres quebradas",
    "Una brigada de la aldea midió la turbidez del agua en unidades NTU. Los registros se presentan a continuación.\n\nZona | Abril | Junio\nA | 20 NTU | 12 NTU\nB | 26 NTU | 14 NTU\nC | 32 NTU | 14 NTU\n\nLa turbidez indica cuán turbia está el agua por partículas suspendidas. Una reducción es compatible con una mejora, pero por sí sola no demuestra que el agua sea potable: también deben evaluarse microorganismos y sustancias químicas."
  ),
  reto("pas-r-lc-fuente", ["pas-lc-evidencia-falacia"], "lectura.critica", "evaluación de fuente periodística", 3,
    "¿Cuál es la lectura crítica más razonable del titular?",
    "El titular puede orientar la atención del lector, pero la noticia debe revisarse para comprobar qué datos y fuentes sustentan la afirmación",
    ["El titular garantiza que la causa fue demostrada científicamente", "La noticia es falsa porque usa una frase llamativa", "La cantidad de clics prueba la exactitud de la información"],
    [
      "El titular resume y selecciona un ángulo; la verificación depende del cuerpo, fuentes, método y evidencia.",
      "Un título atractivo no vuelve falsa automáticamente una noticia.",
      "La popularidad no es un criterio de verificación factual."
    ],
    "La lectura crítica distingue encuadre periodístico de evidencia. Busca cifras, método, fuentes independientes y explicaciones alternativas.",
    "La noticia sobre la quebrada",
    "Titular: «La nueva cerca salvó la quebrada en solo dos semanas».\n\nLa nota informa que, después de instalar una cerca, vecinos observaron menos ganado en la orilla y el agua pareció más clara. Sin embargo, el artículo no presenta mediciones anteriores comparables, no indica quién tomó las muestras y tampoco descarta que las lluvias recientes hayan reducido el arrastre de sedimentos. Una investigadora entrevistada recomienda continuar el monitoreo durante varios meses antes de atribuir el cambio a una sola medida."
  ),

  // INGLÉS · textos originales con lectura literal, referencia, inferencia y propósito.
  reto("pas-r-en-main", ["pas-en-main-idea"], "ingles.parte5", "A2 reading · main idea", 2,
    "What is the main idea of the passage?",
    "A small community garden can provide food and help neighbours work together",
    ["The town plans to close its public library", "Only professional farmers can grow vegetables", "The garden is useful because it sells expensive food"],
    [
      "The passage mentions food, shared work and community activities; these details support the overall message.",
      "The library is not mentioned.",
      "The passage says the harvest is shared, not sold at high prices.",
      "The text does not say that only trained farmers can participate."
    ],
    "A main-idea answer must cover the whole passage. Do not choose one detail and treat it as the central message.",
    "A garden for everyone",
    "Last spring, the people of Green Hill started a community garden on an empty piece of land. At first, only six families joined the project. Now, students, older residents and shop owners work there every Saturday. They grow tomatoes, beans and herbs. The food is shared with families who need it, and the garden has become a place where neighbours exchange ideas. The project has not solved every problem in the town, but it has brought people together."
  ),
  reto("pas-r-en-reference", ["pas-en-inference-reference"], "ingles.parte5", "A2 reading · reference words", 2,
    "In the sentence «They grow tomatoes, beans and herbs», who does «They» refer to?",
    "The students, older residents and shop owners who work in the garden",
    ["The families who receive the food only", "The people who live in another town", "The vegetables in the garden"],
    [
      "The previous sentence names the groups who work there; they are the subject that grows the vegetables.",
      "The families are described as receiving food, not as the referent of this pronoun.",
      "The town is not identified as the group doing the action.",
      "Vegetables cannot be the subject of the verb grow in this sentence's meaning."
    ],
    "To identify a reference word, look back to the nearest noun phrase that agrees in meaning and number.",
    "A garden for everyone",
    "Last spring, the people of Green Hill started a community garden on an empty piece of land. At first, only six families joined the project. Now, students, older residents and shop owners work there every Saturday. They grow tomatoes, beans and herbs. The food is shared with families who need it, and the garden has become a place where neighbours exchange ideas. The project has not solved every problem in the town, but it has brought people together."
  ),
  reto("pas-r-en-inference", ["pas-en-inference-reference"], "ingles.parte6", "A2–B1 reading · inference", 3,
    "What can be inferred about the garden project?",
    "It has expanded beyond the small group that first started it",
    ["It has solved every problem in Green Hill", "It is managed only by professional farmers", "It has stopped people from sharing ideas"],
    [
      "The passage says it began with six families and now includes several groups, so participation has grown.",
      "The last sentence explicitly says it has not solved every problem.",
      "The participants include students, older residents and shop owners, not only professional farmers.",
      "The passage says neighbours exchange ideas."
    ],
    "An inference combines clues from different sentences. It must be supported, but it is not always stated word for word.",
    "A garden for everyone",
    "Last spring, the people of Green Hill started a community garden on an empty piece of land. At first, only six families joined the project. Now, students, older residents and shop owners work there every Saturday. They grow tomatoes, beans and herbs. The food is shared with families who need it, and the garden has become a place where neighbours exchange ideas. The project has not solved every problem in the town, but it has brought people together."
  ),
  reto("pas-r-en-contrast", ["pas-en-purpose-tone"], "ingles.parte6", "B1 reading · contrast and attitude", 3,
    "What does the phrase «but it has brought people together» suggest?",
    "The writer recognises a limitation while emphasising a positive social result",
    ["The writer claims that the project has no value", "The writer says every local problem has disappeared", "The writer introduces an unrelated topic"],
    [
      "The contrast limits the claim: the garden has not solved everything, yet it has created a social benefit.",
      "The sentence highlights a positive effect rather than dismissing the project.",
      "The connector links the limitation to the project's contribution."
    ],
    "Read the whole contrast. «But» does not erase the limitation; it adds a result the writer considers meaningful.",
    "A garden for everyone",
    "Last spring, the people of Green Hill started a community garden on an empty piece of land. At first, only six families joined the project. Now, students, older residents and shop owners work there every Saturday. They grow tomatoes, beans and herbs. The food is shared with families who need it, and the garden has become a place where neighbours exchange ideas. The project has not solved every problem in the town, but it has brought people together."
  ),
  reto("pas-r-en-notice", ["pas-en-purpose-tone"], "ingles.parte2", "A2 notice · purpose and action", 2,
    "What must visitors do before entering the archive room?",
    "Leave their bags at the reception desk",
    ["Take photographs of every document", "Drink water inside the archive room", "Move the historical boxes to another shelf"],
    [
      "The notice uses «must» to state an obligation before entry.",
      "The notice does not allow photography; it says bags must be left outside.",
      "Drinks are prohibited in the archive room.",
      "Visitors are not asked to handle or move historical boxes."
    ],
    "Identify the audience, required action and timing. «Must» expresses obligation, while «before entering» sets the moment.",
    "Archive room notice",
    "GUATAVITA COMMUNITY ARCHIVE\n\nVISITORS: Please leave bags and drinks at the reception desk before entering. Keep your hands clean and do not touch the oldest documents. Photography is allowed only when a guide gives permission. The archive closes at 4:30 p.m.\n\nThank you for helping us protect local records."
  ),
  reto("pas-r-en-tense", ["pas-en-grammar-context"], "ingles.parte7", "B1 reading · grammar in context", 3,
    "Choose the option that best completes the passage: «Since the project began, local volunteers ___ more than two hundred native plants.»",
    "have planted",
    ["planted yesterday", "has plant", "are planted"],
    [
      "Present perfect fits an action that began in the past and has a result up to now; the plural subject takes have.",
      "Yesterday would require a finished past-time reference and simple past; it is not used here.",
      "The plural subject «volunteers» takes have, and the past participle is planted.",
      "The sentence requires an active verb phrase, not this passive form."
    ],
    "Use the time expression «since the project began» to connect past activity with the present; check subject–verb agreement.",
    "The river restoration project",
    "The restoration project started three years ago. Since then, local volunteers have planted native trees along the river and have removed rubbish from the banks. The work is not finished yet. This year, the team is also measuring water quality every month. They hope the results will help the council decide which areas need more protection."
  ),
  reto("pas-r-en-purpose", ["pas-en-purpose-tone"], "ingles.parte6", "B1 reading · writer's purpose", 3,
    "What is the writer mainly trying to do?",
    "Explain the progress of a river restoration project and show that more work is still needed",
    ["Advertise a company that sells water filters", "Prove that the river is already completely clean", "Describe a holiday trip along the river"],
    [
      "The passage reports actions, monitoring and unfinished work, so its purpose is informative and cautiously encouraging.",
      "No company or product is mentioned.",
      "The text says the project is not finished, so it does not claim complete recovery.",
      "There is no travel narrative or holiday description."
    ],
    "The writer's purpose comes from the passage as a whole, not from one isolated verb or noun.",
    "The river restoration project",
    "The restoration project started three years ago. Since then, local volunteers have planted native trees along the river and have removed rubbish from the banks. The work is not finished yet. This year, the team is also measuring water quality every month. They hope the results will help the council decide which areas need more protection."
  ),

  // SOCIALES Y CIUDADANAS · fuentes, posiciones, derechos y pensamiento sistémico.
  reto("pas-r-sc-perspectivas", ["pas-sc-perspectivas"], "sociales.perspectivas", "fuentes históricas y actores sociales", 3,
    "¿Cuál conclusión compara mejor las dos perspectivas?",
    "El funcionario prioriza la reorganización y el control territorial, mientras la lideresa destaca el impacto sobre la autonomía y la tierra comunal",
    ["Ambos documentos demuestran que todas las comunidades apoyaron la medida", "La lideresa habla desde una posición neutral sin intereses", "El funcionario prueba que no hubo pérdida de tierras"],
    [
      "La respuesta reconoce la posición institucional del funcionario y la experiencia de la comunidad, sin convertir una voz en verdad total.",
      "Los textos expresan perspectivas distintas y no permiten afirmar apoyo unánime.",
      "La lideresa describe pérdida de acceso y el funcionario no ofrece evidencia suficiente para descartarla.",
      "La explicación del funcionario es una justificación oficial, no una medición de los efectos."
    ],
    "En análisis de perspectivas identifica quién produce cada fuente, su posición, propósito e intereses. Contrastar no significa elegir automáticamente una como verdadera.",
    "Dos miradas sobre una misma medida",
    "DOCUMENTO A · Informe de una autoridad colonial (recreación didáctica, no cita histórica).\n«La reorganización de los poblados facilitará el cobro de tributos, la administración de la población y la disponibilidad de trabajadores para las actividades autorizadas por la Corona».\n\nDOCUMENTO B · Relato comunitario recreado para esta práctica.\n«La nueva distribución nos aleja de algunas tierras de cultivo y de los lugares donde celebramos nuestros encuentros. Las autoridades dicen que así habrá orden, pero nuestras decisiones se toman cada vez más lejos de la comunidad».\n\nLos documentos describen la misma medida desde posiciones diferentes. Ninguno, por sí solo, representa todas las experiencias del periodo."
  ),
  reto("pas-r-sc-colonia-evidencia", ["pas-sc-perspectivas", "pas-sc-causalidad"], "sociales.perspectivas", "contraste de fuentes coloniales", 3,
    "¿Qué información adicional permitiría evaluar mejor los efectos de la reorganización?",
    "Registros de tierras y tributos, testimonios de varias comunidades y datos sobre cambios en el trabajo y los asentamientos",
    ["Una segunda copia del informe oficial sin nuevos datos", "La opinión de un funcionario de otro territorio como si fuera prueba de esta comunidad", "Una lista de fechas que no indique qué cambió"],
    [
      "La triangulación de fuentes diversas permite contrastar objetivos oficiales con consecuencias observadas en distintos grupos.",
      "Repetir la misma fuente no aporta corroboración independiente.",
      "Una opinión distante no demuestra el efecto local sin conexión documental.",
      "La cronología ayuda, pero no explica por sí sola la naturaleza ni el alcance de los cambios."
    ],
    "La investigación histórica gana solidez al triangular fuentes y distinguir propósitos declarados de consecuencias documentadas.",
    "Dos miradas sobre una misma medida",
    "DOCUMENTO A · Informe de una autoridad colonial (recreación didáctica, no cita histórica).\n«La reorganización de los poblados facilitará el cobro de tributos, la administración de la población y la disponibilidad de trabajadores para las actividades autorizadas por la Corona».\n\nDOCUMENTO B · Relato comunitario recreado para esta práctica.\n«La nueva distribución nos aleja de algunas tierras de cultivo y de los lugares donde celebramos nuestros encuentros. Las autoridades dicen que así habrá orden, pero nuestras decisiones se toman cada vez más lejos de la comunidad».\n\nLos documentos describen la misma medida desde posiciones diferentes. Ninguno, por sí solo, representa todas las experiencias del periodo."
  ),
  reto("pas-r-sc-tutela", ["pas-sc-constitucion"], "sociales.pensamiento", "Constitución y protección de derechos", 2,
    "Una estudiante solicita atención médica urgente y la entidad responsable la niega, poniendo en riesgo un derecho fundamental. ¿Qué mecanismo busca proteger ese derecho de manera inmediata, si se cumplen sus requisitos?",
    "La acción de tutela",
    ["La acción popular", "El habeas corpus", "La revocatoria del mandato"],
    [
      "La tutela protege derechos fundamentales ante amenazas o vulneraciones, conforme a los requisitos legales.",
      "La acción popular protege derechos e intereses colectivos.",
      "El habeas corpus protege la libertad personal frente a privación ilegal.",
      "La revocatoria es un mecanismo de participación para terminar el mandato de un gobernante elegido."
    ],
    "El mecanismo se selecciona por el derecho afectado y la finalidad: salud fundamental en riesgo conduce a analizar tutela.",
    "Tres mecanismos, tres finalidades",
    "En la aldea se presentan tres situaciones.\n\nCASO 1: Una estudiante necesita un tratamiento urgente y la entidad responsable se lo niega, con riesgo para su salud.\nCASO 2: Varias familias denuncian que una descarga está contaminando el río del que depende el municipio.\nCASO 3: Un ciudadano permanece detenido sin que se explique legalmente la razón de su privación de libertad.\n\nLa Constitución y la ley contemplan mecanismos distintos para proteger derechos fundamentales, intereses colectivos y libertad personal."
  ),
  reto("pas-r-sc-accion-popular", ["pas-sc-constitucion"], "sociales.pensamiento", "mecanismos constitucionales", 2,
    "¿Qué mecanismo corresponde analizar principalmente en el caso de las familias que buscan proteger el río como bien colectivo?",
    "La acción popular",
    ["La tutela para exigir una preferencia individual", "El habeas corpus", "La revocatoria del mandato"],
    [
      "La acción popular se orienta a proteger derechos e intereses colectivos, como el ambiente sano.",
      "La tutela protege derechos fundamentales; el caso plantea un interés colectivo ambiental.",
      "El habeas corpus se relaciona con la libertad personal, no con la protección ambiental.",
      "La revocatoria se refiere al mandato de un gobernante elegido, no a la contaminación del río."
    ],
    "Reconoce la naturaleza colectiva del derecho y la finalidad del mecanismo, no solo quién presenta la solicitud.",
    "Tres mecanismos, tres finalidades",
    "En la aldea se presentan tres situaciones.\n\nCASO 1: Una estudiante necesita un tratamiento urgente y la entidad responsable se lo niega, con riesgo para su salud.\nCASO 2: Varias familias denuncian que una descarga está contaminando el río del que depende el municipio.\nCASO 3: Un ciudadano permanece detenido sin que se explique legalmente la razón de su privación de libertad.\n\nLa Constitución y la ley contemplan mecanismos distintos para proteger derechos fundamentales, intereses colectivos y libertad personal."
  ),
  reto("pas-r-sc-habeas", ["pas-sc-constitucion"], "sociales.pensamiento", "mecanismos constitucionales", 2,
    "¿Qué mecanismo protege de manera específica la libertad personal del ciudadano detenido ilegalmente?",
    "El habeas corpus",
    ["La acción popular", "La acción de tutela como sustituto automático en cualquier caso", "La consulta popular"],
    [
      "El habeas corpus se dirige a proteger la libertad personal frente a privaciones ilegales de la libertad.",
      "La acción popular protege intereses colectivos.",
      "La tutela no sustituye automáticamente el mecanismo específico para proteger la libertad personal.",
      "La consulta popular plantea decisiones de interés general, no revisa una detención individual."
    ],
    "Distingue los mecanismos por su objeto. Habeas corpus se relaciona directamente con la libertad física.",
    "Tres mecanismos, tres finalidades",
    "En la aldea se presentan tres situaciones.\n\nCASO 1: Una estudiante necesita un tratamiento urgente y la entidad responsable se lo niega, con riesgo para su salud.\nCASO 2: Varias familias denuncian que una descarga está contaminando el río del que depende el municipio.\nCASO 3: Un ciudadano permanece detenido sin que se explique legalmente la razón de su privación de libertad.\n\nLa Constitución y la ley contemplan mecanismos distintos para proteger derechos fundamentales, intereses colectivos y libertad personal."
  ),
  reto("pas-r-sc-frente-nacional", ["pas-sc-perspectivas", "pas-sc-causalidad"], "sociales.perspectivas", "interpretación histórica del Frente Nacional", 3,
    "¿Qué interpretación recoge mejor la tensión que señala el texto?",
    "El pacto contribuyó a reducir la confrontación entre los partidos firmantes, pero restringió la competencia política de otras fuerzas",
    ["El pacto terminó toda forma de violencia y garantizó representación igualitaria a todos los movimientos", "El pacto eliminó la alternancia presidencial", "El pacto fue un acuerdo exclusivamente económico sin efectos políticos"],
    [
      "La interpretación reconoce un efecto institucional y un límite de representación, sin presentar el proceso como éxito o fracaso absoluto.",
      "El texto afirma que hubo exclusión de otras fuerzas y que continuaron conflictos sociales.",
      "La alternancia fue una característica central del acuerdo.",
      "El acuerdo tuvo reglas de alternancia y reparto del poder político."
    ],
    "Las interpretaciones históricas rigurosas consideran logros, límites y efectos no previstos; evita los juicios absolutos.",
    "Un pacto con efectos distintos",
    "Texto explicativo para el archivo de la aldea.\n\nEl Frente Nacional fue un acuerdo entre los partidos Liberal y Conservador que se desarrolló entre 1958 y 1974. Estableció alternancia presidencial y reparto paritario de cargos entre los dos partidos. El pacto contribuyó a tramitar la confrontación institucional entre sus dirigentes, pero limitó la competencia de otras fuerzas políticas. Además, no eliminó las desigualdades, las tensiones regionales ni todas las expresiones de violencia.\n\nPara valorar el periodo es necesario observar tanto su efecto sobre el sistema bipartidista como sus límites de representación y los conflictos que continuaron."
  ),
  reto("pas-r-sc-frente-perspective", ["pas-sc-perspectivas"], "sociales.perspectivas", "perspectiva histórica", 3,
    "¿Qué fuente permitiría ampliar la interpretación del periodo más allá de los acuerdos entre las dirigencias partidistas?",
    "Testimonios y estudios sobre movimientos sociales, organizaciones excluidas y comunidades afectadas por la violencia",
    ["Solo las actas de las reuniones entre los dos partidos", "Una lista de nombres de presidentes sin contexto", "Una repetición del mismo resumen institucional"],
    [
      "Permite conocer experiencias de actores que quedaron por fuera del pacto y observar efectos sociales no cubiertos por los acuerdos.",
      "Las actas son útiles para estudiar las dirigencias, pero no sustituyen otras experiencias.",
      "Una lista de presidentes no permite analizar perspectivas ni consecuencias sociales.",
      "Repetir el mismo resumen no agrega perspectivas ni evidencia independiente."
    ],
    "La perspectiva se amplía buscando fuentes de actores con experiencias e intereses distintos.",
    "Un pacto con efectos distintos",
    "Texto explicativo para el archivo de la aldea.\n\nEl Frente Nacional fue un acuerdo entre los partidos Liberal y Conservador que se desarrolló entre 1958 y 1974. Estableció alternancia presidencial y reparto paritario de cargos entre los dos partidos. El pacto contribuyó a tramitar la confrontación institucional entre sus dirigentes, pero limitó la competencia de otras fuerzas políticas. Además, no eliminó las desigualdades, las tensiones regionales ni todas las expresiones de violencia.\n\nPara valorar el periodo es necesario observar tanto su efecto sobre el sistema bipartidista como sus límites de representación y los conflictos que continuaron."
  ),
  reto("pas-r-sc-dih", ["pas-sc-perspectivas"], "sociales.pensamiento", "Derecho Internacional Humanitario", 3,
    "¿Qué principio del DIH se relaciona de manera más directa con la obligación descrita en el texto?",
    "Distinción entre población civil y objetivos militares",
    ["Alternancia presidencial", "Soberanía fiscal", "Libre competencia económica"],
    [
      "El principio de distinción exige diferenciar civiles y combatientes, así como bienes civiles y objetivos militares.",
      "La alternancia presidencial pertenece a reglas del sistema político, no al DIH.",
      "La soberanía fiscal no corresponde al principio humanitario descrito.",
      "La libre competencia es un principio económico ajeno a la protección de civiles en hostilidades."
    ],
    "Relaciona la regla con la conducta exigida: diferenciar personas y bienes protegidos de objetivos militares.",
    "Protección de quienes no combaten",
    "Extracto explicativo didáctico.\n\nDurante un conflicto armado, las partes deben distinguir entre quienes participan directamente en las hostilidades y la población civil. También deben diferenciar los bienes civiles de los objetivos militares. Las operaciones deben adoptar precauciones para reducir daños a civiles, y el daño incidental previsto no puede ser excesivo frente a la ventaja militar concreta y directa esperada.\n\nEl Derecho Internacional Humanitario protege a quienes no participan o han dejado de participar directamente en las hostilidades. Este marco regula la conducta durante el conflicto; no decide por sí mismo si fue legítimo iniciar la guerra."
  ),
  reto("pas-r-sc-territorio", ["pas-sc-causalidad"], "sociales.sistemico", "geografía, riesgo y vulnerabilidad", 3,
    "¿Qué explica mejor que el municipio B tenga daños mucho mayores pese a recibir lluvias similares?",
    "La alta exposición y vulnerabilidad derivadas de la ocupación de rondas y del drenaje insuficiente",
    ["Que la amenaza natural no influye en ningún municipio", "Que el desastre depende únicamente del número total de habitantes", "Que la lluvia necesariamente fue más intensa en B"],
    [
      "La información indica amenaza semejante, pero condiciones territoriales diferentes que amplifican el impacto.",
      "La lluvia sigue siendo una amenaza física; el caso muestra que no explica por sí sola el daño.",
      "La población influye, pero no basta para explicar los daños sin considerar exposición e infraestructura.",
      "El texto indica que las lluvias fueron similares, así que no puede afirmarse mayor intensidad en B."
    ],
    "El riesgo depende de amenaza, exposición y vulnerabilidad; una misma amenaza puede producir consecuencias distintas.",
    "Dos municipios bajo la misma lluvia",
    "Un informe regional compara dos municipios que recibieron lluvias de intensidad semejante. En A, las viviendas están alejadas del cauce y el drenaje se mantiene. En B, varios barrios ocupan la ronda del río y los canales están obstruidos. Después del aguacero, B registra más viviendas inundadas y mayores pérdidas.\n\nEl informe recomienda combinar obras de drenaje, ordenamiento del suelo, sistemas de alerta y participación comunitaria. También advierte que trasladar familias sin ofrecer alternativas de vivienda puede generar nuevos problemas sociales."
  ),
  reto("pas-r-sc-inflacion", ["pas-sc-causalidad"], "sociales.sistemico", "lectura de indicadores económicos", 3,
    "¿Cuál interpretación corresponde a los datos de la tabla?",
    "El ingreso nominal aumentó 5 %, pero creció menos que los precios, por lo que perdió poder adquisitivo",
    ["El ingreso real aumentó 13 %", "El ingreso nominal cayó 3 %", "El poder adquisitivo no cambió porque ambos valores aumentaron"],
    [
      "El ingreso creció 50.000 sobre 1.000.000 (5 %), menos que los precios (8 %), por lo que compra menos.",
      "No se suman tasas de ingreso e inflación; el ingreso real no sube 13 %.",
      "El ingreso nominal pasó de 1.000.000 a 1.050.000; sí aumentó 5 %.",
      "Si los precios crecen más que el ingreso, el poder adquisitivo disminuye."
    ],
    "Compara el crecimiento del ingreso con la inflación: si el ingreso sube menos que el nivel de precios, compra menos en términos reales.",
    "El salario y el costo de la canasta",
    "Una familia de la aldea recibía $1.000.000 al mes. Al año siguiente su ingreso nominal llegó a $1.050.000. En ese mismo periodo, el índice de precios de la canasta que consume aumentó 8 %.\n\nLa oficina estadística aclara que el ingreso nominal se mide en pesos corrientes; el poder adquisitivo depende de cuántos bienes y servicios puede comprar ese ingreso. Por eso conviene comparar la variación del ingreso con la variación de los precios."
  ),
  reto("pas-r-sc-presupuesto", ["pas-sc-perspectivas", "pas-sc-causalidad"], "sociales.sistemico", "análisis de política pública", 3,
    "¿Qué propuesta considera mejor las consecuencias sociales, económicas y ambientales del proyecto?",
    "Una intervención por etapas que compare costos, impacto sobre el río y efectos sobre las familias, con participación de la comunidad",
    ["Construir la obra más grande sin consultar a los habitantes", "Cancelar todo proyecto ambiental porque tiene un costo", "Medir el éxito solo por el dinero gastado"],
    [
      "Evalúa varias dimensiones y plantea participación y seguimiento, en lugar de asumir que una sola variable define el resultado.",
      "Ignora posibles impactos y las perspectivas de quienes viven allí.",
      "El costo importa, pero no es la única dimensión del problema.",
      "El gasto ejecutado no demuestra que se hayan logrado los objetivos."
    ],
    "El pensamiento sistémico relaciona efectos y actores. Una buena decisión compara beneficios, costos, riesgos y alternativas.",
    "La decisión sobre el río",
    "El municipio dispone de recursos para intervenir una quebrada. Un grupo de comerciantes pide ampliar el canal para evitar inundaciones. Una asociación de vecinos propone recuperar la vegetación de la ronda y mejorar el drenaje. La autoridad ambiental advierte que una obra rígida podría acelerar el agua hacia los barrios ubicados aguas abajo.\n\nLa alcaldía debe decidir cómo reducir el riesgo sin trasladar el problema a otra comunidad ni afectar innecesariamente el ecosistema."
  ),
];
