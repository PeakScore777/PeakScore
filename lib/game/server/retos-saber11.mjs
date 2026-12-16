// @ts-check
/**
 * Retos de aplicación de Saber 11: situaciones nuevas donde hay que usar lo
 * aprendido, relacionar conceptos o encontrar el error en un razonamiento.
 * Son preguntas originales con el formato del Icfes (contexto + cuatro
 * opciones), no copias de cuadernillos.
 *
 * Cada reto trae:
 * - `modo`: aplicar (situación nueva), relacionar (conectar conceptos) o error
 *   (encontrar la falla en un razonamiento ajeno).
 * - `competencia`: la competencia oficial que evidencia.
 * - `porque`: para cada distractor, el error conceptual que representa. Se le
 *   muestra al estudiante cuando elige esa opción.
 * - `revision`: estado de revisión del contenido.
 *
 * Archivo aparte del banco de conceptos para que el contenido crezca por
 * pruebas sin volverse un archivo gigante.
 */

/** @typedef {{ id: string, conceptos: string[], modo: "aplicar" | "relacionar" | "error", competencia: string, contexto: string, dificultad: 1 | 2 | 3, pregunta: string, correcta: string, distractores: string[], porque: string[], explicacion: string, revision: "borrador" | "revisado" }} Reto */

/** @type {Reto[]} */
export const RETOS = [
  // ------------------------------------------------------------ Lectura crítica
  {
    id: "rt-lc-conector", conceptos: ["conector"], modo: "aplicar", competencia: "lectura.global", contexto: "texto informativo", dificultad: 1,
    pregunta: "«El río se secó durante el verano. ___, los pescadores tuvieron que buscar otro trabajo.» ¿Qué conector mantiene el sentido?",
    correcta: "Por eso", distractores: ["Sin embargo", "Por ejemplo", "Aunque"],
    porque: ["«Sin embargo» anuncia algo contrario; aquí la segunda idea es consecuencia de la primera.", "«Por ejemplo» introduce un caso de lo anterior, no una consecuencia.", "«Aunque» introduce una concesión y deja la oración incompleta."],
    explicacion: "La sequía causa que los pescadores busquen trabajo: es una relación causa-consecuencia, y «por eso» la marca.", revision: "revisado",
  },
  {
    id: "rt-lc-idea", conceptos: ["idea-principal"], modo: "aplicar", competencia: "lectura.global", contexto: "texto divulgativo", dificultad: 2,
    pregunta: "Un texto dice: «Las abejas polinizan un tercio de los cultivos que comemos. Sin ellas, el café, el aguacate y la mora serían escasos. Los pesticidas y la pérdida de bosques están reduciendo sus colonias.» ¿Cuál es la idea principal?",
    correcta: "La disminución de las abejas amenaza parte de nuestra alimentación", distractores: ["El café necesita abejas para crecer", "Los pesticidas son peligrosos para la salud humana", "Las abejas viven en los bosques"],
    porque: ["Es un ejemplo dentro del texto, no la idea que lo organiza todo.", "El texto habla de pesticidas como causa de la pérdida de abejas, no de la salud humana: es información que no está.", "Es un dato secundario e incompleto; el texto no trata sobre dónde viven."],
    explicacion: "La idea principal reúne todo el párrafo: las abejas son clave para los cultivos y están disminuyendo. Los cultivos y los pesticidas son detalles que la sostienen.", revision: "revisado",
  },
  {
    id: "rt-lc-tesis-argumento", conceptos: ["tesis", "argumento"], modo: "relacionar", competencia: "lectura.global", contexto: "columna de opinión", dificultad: 2,
    pregunta: "Columna: «La jornada escolar debería empezar más tarde. Los adolescentes duermen naturalmente más tarde y un estudio en colegios de Estados Unidos encontró mejores notas al retrasar la entrada una hora.» ¿Qué papel cumple el estudio?",
    correcta: "Es un argumento que apoya la tesis", distractores: ["Es la tesis del autor", "Es una opinión sin fundamento", "Es un contraargumento a la tesis"],
    porque: ["La tesis es la postura (empezar más tarde); el estudio es la razón que la respalda.", "Un estudio con resultados es evidencia, no una opinión suelta.", "Un contraargumento iría en contra de la postura; este la refuerza."],
    explicacion: "En un texto argumentativo, la tesis es lo que se defiende y los argumentos son las razones o evidencias. El estudio es evidencia a favor.", revision: "revisado",
  },
  {
    id: "rt-lc-grafica", conceptos: ["inferencia"], modo: "aplicar", competencia: "lectura.local", contexto: "texto discontinuo (tabla)", dificultad: 2,
    pregunta: "Tabla de un aviso: «Lunes a viernes: 7:00–19:00 · Sábados: 8:00–13:00 · Domingos y festivos: cerrado». Ana sale de clase a las 13:30 un sábado. ¿Puede ir?",
    correcta: "No, porque el sábado cierran a las 13:00", distractores: ["Sí, porque abren hasta las 19:00", "Sí, porque el sábado es día hábil", "No, porque los sábados no abren"],
    porque: ["Ese horario es de lunes a viernes, no del sábado.", "La tabla no habla de días hábiles; da un horario concreto para el sábado.", "Sí abren los sábados, pero solo hasta la 1 de la tarde."],
    explicacion: "Leer bien un texto discontinuo es ubicar la fila correcta: sábado, 8:00 a 13:00. A las 13:30 ya cerraron.", revision: "revisado",
  },
  {
    id: "rt-lc-falacia", conceptos: ["argumento"], modo: "error", competencia: "lectura.critica", contexto: "debate", dificultad: 2,
    pregunta: "En un debate, Pablo responde a una propuesta de reciclaje: «No hay que hacerle caso a Laura: ni siquiera sabe cocinar». ¿Cuál es el problema del argumento de Pablo?",
    correcta: "Ataca a la persona en vez de discutir su propuesta", distractores: ["Usa un dato estadístico falso", "Generaliza a partir de un solo caso", "Confunde causa con consecuencia"],
    porque: ["Pablo no da ningún dato, ni verdadero ni falso.", "No saca una regla general de un caso; desacredita a Laura.", "No plantea ninguna relación de causa y efecto."],
    explicacion: "Es una falacia ad hominem: lo que Laura sepa de cocina no dice nada sobre si su propuesta de reciclaje es buena.", revision: "revisado",
  },
  {
    id: "rt-lc-fuente", conceptos: ["hecho-opinion"], modo: "aplicar", competencia: "lectura.critica", contexto: "evaluación de fuentes", dificultad: 3,
    pregunta: "Quieres saber si una bebida energética es segura. ¿Qué fuente es más confiable?",
    correcta: "Un estudio de una universidad publicado en una revista revisada por expertos", distractores: ["La página de la marca que vende la bebida", "Un video de un influenciador con millones de seguidores", "Los comentarios de usuarios en una tienda en línea"],
    porque: ["La marca tiene interés en vender: su información puede estar sesgada.", "La popularidad no prueba que algo sea cierto.", "Las experiencias sueltas no son evidencia controlada."],
    explicacion: "Para evaluar una fuente pregunta quién habla, qué interés tiene y cómo obtuvo la información. La revisión por expertos y la ausencia de interés comercial la hacen más confiable.", revision: "revisado",
  },
  // ------------------------------------------------------------ Matemáticas
  {
    id: "rt-mt-descuento", conceptos: ["porcentaje"], modo: "aplicar", competencia: "matematicas.formulacion", contexto: "económico personal", dificultad: 2,
    pregunta: "Unos tenis cuestan $200.000. Tienen 20 % de descuento y luego te cobran 10 % de comisión sobre el precio con descuento. ¿Cuánto pagas?",
    correcta: "$176.000", distractores: ["$180.000", "$220.000", "$160.000"],
    porque: ["Restaste 20 % y sumaste 10 % del precio original como si fueran un solo 10 % de descuento; la comisión se calcula sobre $160.000.", "Sumaste los porcentajes al revés.", "Olvidaste la comisión."],
    explicacion: "200.000 × 0,8 = 160.000; luego 160.000 × 1,1 = 176.000. Los porcentajes sucesivos se aplican sobre el valor que va quedando.", revision: "revisado",
  },
  {
    id: "rt-mt-error-promedio", conceptos: ["promedio"], modo: "error", competencia: "matematicas.argumentacion", contexto: "escolar", dificultad: 2,
    pregunta: "Camila tiene notas 2,0 y 4,0 en un curso donde el primer examen vale 25 % y el segundo 75 %. Ella dice: «Mi promedio es 3,0». ¿Qué error comete?",
    correcta: "Promedia como si los dos exámenes valieran lo mismo; su nota real es 3,5", distractores: ["Ninguno: el promedio de 2 y 4 siempre es 3", "Debía sumar las notas: su nota es 6,0", "Debía usar la mediana: su nota es 4,0"],
    porque: ["Eso solo vale si los pesos son iguales; aquí no lo son.", "Sumar notas no da una nota en la misma escala.", "La mediana no tiene en cuenta los pesos del curso."],
    explicacion: "Promedio ponderado: 2,0 × 0,25 + 4,0 × 0,75 = 0,5 + 3,0 = 3,5.", revision: "revisado",
  },
  {
    id: "rt-mt-grafica-barras", conceptos: ["grafica"], modo: "aplicar", competencia: "matematicas.interpretacion", contexto: "comunitario", dificultad: 1,
    pregunta: "En una gráfica de barras, la junta de acción comunal reporta asistentes por mes: enero 40, febrero 20, marzo 60. Un vecino dice que en marzo fue «el triple que en febrero». ¿Es cierto?",
    correcta: "Sí, porque 60 es tres veces 20", distractores: ["No, fue el doble porque 60 − 20 = 40", "No, porque enero tuvo 40", "Sí, porque marzo es el tercer mes"],
    porque: ["Confundes diferencia con razón: la resta dice cuántos más, no cuántas veces.", "Enero no entra en la comparación entre febrero y marzo.", "El número del mes no tiene que ver con la cantidad."],
    explicacion: "«El triple» es una razón: 60 ÷ 20 = 3.", revision: "revisado",
  },
  {
    id: "rt-mt-funcion-lineal", conceptos: ["pendiente", "ecuacion"], modo: "relacionar", competencia: "matematicas.interpretacion", contexto: "laboral", dificultad: 2,
    pregunta: "Un plomero cobra $30.000 por visita más $20.000 por hora. ¿Cuál expresión da el costo C de h horas, y qué significa el 20.000?",
    correcta: "C = 30.000 + 20.000h; 20.000 es lo que sube el costo por cada hora", distractores: ["C = 20.000 + 30.000h; 20.000 es el costo fijo", "C = 50.000h; 20.000 es la mitad del costo", "C = 30.000h + 20.000; 20.000 es lo que cobra por hora"],
    porque: ["Intercambiaste el cargo fijo con el cargo por hora.", "Sumar los dos valores y multiplicar por h cobra la visita cada hora.", "Pusiste el 20.000 como término fijo pero dices que es por hora: la expresión y la interpretación no coinciden."],
    explicacion: "En una función lineal C = b + m·h, b es el valor fijo (la visita) y m es la razón de cambio (lo que suma cada hora).", revision: "revisado",
  },
  {
    id: "rt-mt-probabilidad-error", conceptos: ["probabilidad"], modo: "error", competencia: "matematicas.argumentacion", contexto: "juego", dificultad: 2,
    pregunta: "Luis lanza dos dados y dice: «Sacar suma 7 o suma 12 es igual de probable, porque cada una es un solo número». ¿Por qué se equivoca?",
    correcta: "Hay 6 maneras de sumar 7 y solo 1 de sumar 12", distractores: ["Porque el 12 es más grande y sale más", "Porque los dados nunca suman 12", "No se equivoca: cada suma tiene probabilidad 1/11"],
    porque: ["El tamaño del número no cambia su probabilidad.", "6 + 6 = 12 sí es posible.", "Las 11 sumas posibles no son igual de probables: no todas tienen las mismas combinaciones."],
    explicacion: "De 36 resultados posibles, 6 suman 7 (1+6, 2+5, …) y 1 suma 12 (6+6): P(7) = 6/36 y P(12) = 1/36.", revision: "revisado",
  },
  {
    id: "rt-mt-pitagoras", conceptos: ["area"], modo: "aplicar", competencia: "matematicas.formulacion", contexto: "comunitario", dificultad: 2,
    pregunta: "Una escalera de 5 m se apoya en una pared con el pie a 3 m de la base. ¿A qué altura toca la pared?",
    correcta: "4 m", distractores: ["2 m", "8 m", "5,8 m"],
    porque: ["Restaste 5 − 3: las longitudes de un triángulo rectángulo no se restan así.", "Sumaste 5 + 3.", "Calculaste √(5² + 3²): la escalera es la hipotenusa, así que se resta."],
    explicacion: "Teorema de Pitágoras: 5² = 3² + h², 25 = 9 + h², h² = 16, h = 4 m.", revision: "revisado",
  },
  // ------------------------------------------------------------ Sociales
  {
    id: "rt-sc-tutela", conceptos: ["tutela"], modo: "aplicar", competencia: "sociales.pensamiento", contexto: "ciudadano", dificultad: 1,
    pregunta: "Una EPS niega a un niño un tratamiento urgente que su médico ordenó. ¿Qué mecanismo es el adecuado?",
    correcta: "Acción de tutela, porque protege rápidamente derechos fundamentales como la salud y la vida", distractores: ["Referendo, porque decide el pueblo", "Revocatoria del mandato contra el gerente de la EPS", "Acción popular, porque protege a toda la comunidad"],
    porque: ["El referendo aprueba o rechaza normas; no resuelve casos particulares.", "La revocatoria aplica a alcaldes y gobernadores elegidos, no a gerentes.", "La acción popular protege derechos colectivos (como el ambiente); aquí es el derecho de una persona."],
    explicacion: "La tutela (art. 86 de la Constitución) protege derechos fundamentales de una persona y debe resolverse en pocos días.", revision: "revisado",
  },
  {
    id: "rt-sc-actores", conceptos: ["democracia"], modo: "relacionar", competencia: "sociales.perspectivas", contexto: "conflicto local", dificultad: 2,
    pregunta: "Un municipio quiere construir una represa. Los agricultores río abajo temen quedarse sin agua; la alcaldía promete energía barata; un grupo indígena dice que inundará un sitio sagrado. ¿Qué afirmación analiza mejor la situación?",
    correcta: "Cada actor defiende un interés distinto y una solución justa debe considerarlos todos", distractores: ["Tiene razón la alcaldía porque representa a todos", "Tienen razón los indígenas porque llegaron primero", "Es un problema técnico que deben decidir solo los ingenieros"],
    porque: ["Representar al municipio no hace que su postura sea la única válida.", "Elegir un ganador no es analizar: ignora los demás intereses.", "Ignora las dimensiones sociales, culturales y económicas del problema."],
    explicacion: "La competencia de perspectivas pide reconocer los intereses de cada actor sin tomar partido de antemano. Una buena respuesta busca soluciones que los tengan en cuenta.", revision: "revisado",
  },
  {
    id: "rt-sc-sistemico", conceptos: ["contaminacion"], modo: "relacionar", competencia: "sociales.sistemico", contexto: "ambiental y económico", dificultad: 3,
    pregunta: "Se prohíbe de un día para otro la minería ilegal en un río. ¿Qué consecuencia es más probable si no hay otras medidas?",
    correcta: "Mejora el río, pero las familias que vivían de la minería pierden su ingreso", distractores: ["Solo hay consecuencias ambientales positivas", "La economía de la región mejora de inmediato", "No pasa nada, porque la minería era ilegal"],
    porque: ["Olvidas la dimensión económica: hay personas que dependen de esa actividad.", "Al contrario, se pierde una fuente de ingresos en el corto plazo.", "Que sea ilegal no significa que no tenga efectos económicos reales."],
    explicacion: "El pensamiento sistémico mira varias dimensiones a la vez: una decisión ambiental tiene efectos económicos y sociales. Por eso suelen acompañarse con alternativas de trabajo.", revision: "revisado",
  },
  {
    id: "rt-sc-fuente-historica", conceptos: ["independencia"], modo: "aplicar", competencia: "sociales.perspectivas", contexto: "fuente histórica", dificultad: 3,
    pregunta: "Un periódico español de 1819 describe la batalla de Boyacá como «una escaramuza sin importancia». ¿Cómo debe leerse esta fuente?",
    correcta: "Con cuidado, porque el autor tenía interés en restarle importancia a la derrota española", distractores: ["Como prueba de que la batalla no fue importante", "Como falsa, porque toda fuente española miente", "Como la fuente más confiable porque es de la época"],
    porque: ["Una sola fuente interesada no basta para concluir eso.", "Descartarla por su origen es otro prejuicio: hay que contrastarla.", "Ser de la época no la hace imparcial."],
    explicacion: "Las fuentes históricas tienen autor e intereses. Se analizan preguntando quién escribe y para qué, y se contrastan con otras.", revision: "revisado",
  },
  // ------------------------------------------------------------ Ciencias
  {
    id: "rt-cn-variables", conceptos: ["fotosintesis"], modo: "aplicar", competencia: "ciencias.indagacion", contexto: "experimento", dificultad: 2,
    pregunta: "Un estudiante quiere saber si la luz afecta el crecimiento de un frijol. Pone una planta al sol con agua y otra en un armario sin agua. ¿Qué problema tiene su experimento?",
    correcta: "Cambió dos variables a la vez (luz y agua), así que no sabrá cuál causó el resultado", distractores: ["Necesitaba más de dos plantas, pero el diseño está bien", "Debía usar plantas distintas", "No tiene ningún problema"],
    porque: ["Más plantas ayudan, pero el error principal es que cambió dos cosas a la vez.", "Usar especies distintas agrega otra variable: empeora el diseño.", "Sí lo tiene: no puede separar el efecto de la luz del del agua."],
    explicacion: "En un experimento se cambia solo la variable independiente (luz). Todo lo demás, como el agua, debe quedar igual en los dos grupos.", revision: "revisado",
  },
  {
    id: "rt-cn-control", conceptos: ["vacuna"], modo: "aplicar", competencia: "ciencias.indagacion", contexto: "salud pública", dificultad: 2,
    pregunta: "Para probar una vacuna, a 500 personas se les aplica la vacuna y a otras 500 una inyección de agua con sal. ¿Para qué sirve el segundo grupo?",
    correcta: "Es el grupo control: permite comparar y saber si el efecto se debe a la vacuna", distractores: ["Para ahorrar vacunas", "Para que el experimento dure menos", "Para vacunar a las personas más débiles"],
    porque: ["No es un tema de costos: sin comparación no hay conclusión.", "El grupo control no cambia la duración.", "Las personas del grupo control no reciben la vacuna."],
    explicacion: "El grupo control recibe todo igual excepto la variable que se prueba. Si los vacunados se enferman menos que el control, el efecto se atribuye a la vacuna.", revision: "revisado",
  },
  {
    id: "rt-cn-relacion-energia", conceptos: ["fotosintesis", "respiracion-celular", "cadena"], modo: "relacionar", competencia: "ciencias.explicacion", contexto: "ecosistema", dificultad: 3,
    pregunta: "¿Qué relación hay entre la fotosíntesis de un pasto y la energía que usa un venado para correr?",
    correcta: "El pasto guarda energía del sol en glucosa; el venado se come el pasto y libera esa energía en su respiración celular", distractores: ["El venado hace fotosíntesis cuando come pasto", "La energía viene del agua que toma el venado", "No hay relación: cada ser produce su propia energía"],
    porque: ["Los animales no hacen fotosíntesis: no tienen cloroplastos.", "El agua no aporta energía química aprovechable.", "Los heterótrofos dependen de la energía que fijaron los productores."],
    explicacion: "La energía fluye: sol → glucosa (fotosíntesis en el productor) → alimento del consumidor → ATP (respiración celular).", revision: "revisado",
  },
  {
    id: "rt-cn-error-masa", conceptos: ["conservacion-masa"], modo: "error", competencia: "ciencias.explicacion", contexto: "laboratorio", dificultad: 2,
    pregunta: "Un estudiante quema un trozo de lana de acero en una balanza abierta y ve que pesa más al final. Concluye: «La reacción creó materia». ¿Cuál es su error?",
    correcta: "El hierro se combinó con oxígeno del aire; esa masa ya existía", distractores: ["La balanza estaba dañada", "El fuego tiene masa", "Ninguno: algunas reacciones crean materia"],
    porque: ["No hace falta suponer una falla: hay una explicación química.", "La llama no se queda en la lana.", "Las reacciones no crean ni destruyen materia: la masa total se conserva."],
    explicacion: "Ley de conservación de la masa: el óxido de hierro pesa más porque incorpora oxígeno del aire. En un sistema cerrado, la masa total no cambia.", revision: "revisado",
  },
  {
    id: "rt-cn-fisica-aplicar", conceptos: ["inercia", "fuerza"], modo: "aplicar", competencia: "ciencias.explicacion", contexto: "vida cotidiana", dificultad: 2,
    pregunta: "¿Por qué es más difícil frenar un camión cargado que uno vacío si los dos van a la misma velocidad?",
    correcta: "Tiene más masa, y se necesita más fuerza para cambiar su movimiento", distractores: ["Porque va más rápido", "Porque la carga empuja hacia adelante con su propio motor", "Porque los frenos funcionan peor con peso"],
    porque: ["El enunciado dice que van a la misma velocidad.", "La carga no tiene motor: lo que tiene es inercia.", "Los frenos funcionan igual; lo que cambia es la masa que deben detener."],
    explicacion: "F = m·a: para lograr la misma desaceleración con más masa hace falta más fuerza. Eso es la inercia.", revision: "revisado",
  },
  {
    id: "rt-cn-cts-clima", conceptos: ["ciclo-carbono"], modo: "relacionar", competencia: "ciencias.indagacion", contexto: "datos ambientales", dificultad: 3,
    pregunta: "Una gráfica muestra que el CO₂ del aire y la temperatura media subieron juntos desde 1960. ¿Qué conclusión está mejor justificada?",
    correcta: "Los datos son coherentes con que el CO₂ calienta el planeta, y el mecanismo del efecto invernadero lo explica", distractores: ["La gráfica sola demuestra que el CO₂ es la única causa", "El calor del planeta produce el CO₂", "No se puede concluir nada de una gráfica"],
    porque: ["Una correlación por sí sola no prueba que sea la única causa.", "Es posible en parte, pero ignora que la quema de combustibles fósiles es la fuente del aumento.", "Sí se pueden sacar conclusiones si se combinan los datos con un mecanismo conocido."],
    explicacion: "Una buena conclusión científica une evidencia (la correlación) y un modelo que explica el mecanismo (el CO₂ retiene calor).", revision: "revisado",
  },
  // ------------------------------------------------------------ Inglés
  {
    id: "rt-en-aviso", conceptos: ["vocab-sign"], modo: "aplicar", competencia: "ingles.parte2", contexto: "aviso", dificultad: 1,
    pregunta: "Sign: «PLEASE DO NOT FEED THE ANIMALS». Where can you see it?",
    correcta: "At the zoo", distractores: ["At a restaurant", "At a bank", "At a library"],
    porque: ["In a restaurant people eat, but the sign is about animals.", "There are no animals at a bank.", "Libraries ask for silence, not about animals."],
    explicacion: "«Feed the animals» = darles comida a los animales. Es un aviso típico de un zoológico.", revision: "revisado",
  },
  {
    id: "rt-en-conversacion", conceptos: ["can"], modo: "aplicar", competencia: "ingles.parte3", contexto: "conversación", dificultad: 1,
    pregunta: "A: «Can you help me with my homework?» B: «___»",
    correcta: "Sure, what do you need?", distractores: ["Yes, I am.", "No, it isn't.", "I'm fine, thanks."],
    porque: ["«Can you…?» se responde con can, no con am.", "«It isn't» no responde a una petición.", "Es respuesta a «How are you?»."],
    explicacion: "Una petición con «Can you…?» se acepta con «Sure» o «Of course» y se sigue la conversación.", revision: "revisado",
  },
  {
    id: "rt-en-texto-basico", conceptos: ["simple-present"], modo: "aplicar", competencia: "ingles.parte5", contexto: "texto básico", dificultad: 2,
    pregunta: "«Marta lives in Cali. She works in a hospital at night, so she sleeps in the morning. On Sundays she plays football with her brother.» What does Marta do in the morning?",
    correcta: "She sleeps.", distractores: ["She works in a hospital.", "She plays football.", "She visits her brother."],
    porque: ["Trabaja de noche («at night»), no en la mañana.", "Juega fútbol los domingos, no todas las mañanas.", "El texto no dice que visite a su hermano."],
    explicacion: "«She sleeps in the morning» aparece literal en el texto: duerme en la mañana porque trabaja de noche.", revision: "revisado",
  },
  {
    id: "rt-en-texto-complejo", conceptos: ["should"], modo: "aplicar", competencia: "ingles.parte6", contexto: "texto de opinión", dificultad: 3,
    pregunta: "«Many people think homework is a waste of time. However, the writer believes that short daily tasks help students remember what they learn, although long assignments can be stressful.» What is the writer's opinion?",
    correcta: "Short homework is useful, but long homework can be a problem", distractores: ["Homework is a waste of time", "Students should have long assignments every day", "Homework is always stressful"],
    porque: ["Esa es la opinión de «many people», no la del autor («however» marca el contraste).", "Dice lo contrario: las tareas largas pueden estresar.", "Solo las tareas largas pueden estresar, no todas."],
    explicacion: "«However» separa lo que piensan otros de lo que cree el autor; «although» agrega una condición. Leer los conectores revela la postura.", revision: "revisado",
  },
  {
    id: "rt-en-completar", conceptos: ["past-simple"], modo: "aplicar", competencia: "ingles.parte7", contexto: "texto narrativo", dificultad: 2,
    pregunta: "«Last summer my family ___ to Cartagena. We ___ in a small hotel near the beach.»",
    correcta: "went / stayed", distractores: ["go / stay", "goes / stays", "going / staying"],
    porque: ["«Last summer» exige pasado, no presente.", "Presente con -s para he/she; además el tiempo es pasado.", "El gerundio solo no forma un verbo conjugado."],
    explicacion: "«Last summer» marca pasado simple: go → went (irregular), stay → stayed (regular).", revision: "revisado",
  },
];
