// Cuarta capa de enseñanza Saber 11 para El Dorado.
// Añade contenidos nuevos por oficio y situación del mundo, con concepto, ejemplo y estrategia de razonamiento.
// Se conserva fuera de esta capa al Sabio, Yuma y Cacique Guatavita.

type NpcTopicExpedicion = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_EXPEDICION: Record<string, NpcTopicExpedicion[]> = {
  rosa: [
    {
      id: "s11-expedicion-rosa-separacion-mezclas",
      pregunta: "¿Cómo separo los ingredientes de una mezcla?",
      lineas: [
        "¡En mi botica, primero observo! Filtrar separa sólidos; decantar separa líquidos o sólidos por densidad.",
        "La destilación aprovecha distintos puntos de ebullición; la cromatografía, distinta afinidad entre materiales.",
        "Para elegir, mira qué propiedad cambia: tamaño, densidad, solubilidad o temperatura de ebullición.",
      ],
    },
    {
      id: "s11-expedicion-rosa-concentracion-soluciones",
      pregunta: "¿Cómo sé qué tan concentrada está una pócima?",
      lineas: [
        "La concentración indica cuánto soluto hay en cierta cantidad de solución; no es lo mismo que solubilidad.",
        "Si disuelvo 5 g de sal hasta completar 100 mL, tengo 5 % masa/volumen.",
        "Al diluir agrego solvente: el soluto no cambia. Usa C₁V₁ = C₂V₂ si las unidades son compatibles.",
      ],
    },
  ],
  chia: [
    {
      id: "s11-expedicion-chia-notacion-cientifica",
      pregunta: "¿Cómo escribo cantidades diminutas o gigantes?",
      lineas: [
        "¡Mi lupa no alcanza! La notación científica escribe un número como a × 10ⁿ, con 1 ≤ |a| < 10.",
        "3,2 × 10⁵ es 320 000; 4,6 × 10⁻⁶ es 0,0000046. El exponente mueve la coma.",
        "En el examen estima el orden de magnitud y revisa unidades; un exponente errado cambia todo.",
      ],
    },
    {
      id: "s11-expedicion-chia-valor-absoluto-intervalos",
      pregunta: "¿Qué significa estar a menos de tres pasos del punto?",
      lineas: [
        "El valor absoluto mide distancia al cero: |−4| = |4| = 4. Nunca representa una cantidad negativa.",
        "Estar a menos de 3 unidades de la torre significa −3 < x < 3: dos límites abiertos.",
        "Dibuja la recta y revisa si los extremos se incluyen. 'Como mínimo' y 'menos que' no significan igual.",
      ],
    },
  ],
  iraca: [
    {
      id: "s11-expedicion-iraca-ciclo-fosforo",
      pregunta: "¿Por qué la tierra necesita fósforo?",
      lineas: [
        "El fósforo integra ADN, ATP y membranas. Su ciclo ocurre sobre todo entre rocas, suelo, agua y seres vivos.",
        "La lluvia libera fosfatos de las rocas; las plantas los absorben y la descomposición los devuelve al suelo.",
        "Mucho fertilizante puede enriquecer lagos y alterar el ecosistema. Sigue el recorrido del nutriente en el esquema.",
      ],
    },
    {
      id: "s11-expedicion-iraca-eutrofizacion",
      pregunta: "¿Por qué una laguna con demasiados nutrientes puede perder sus peces?",
      lineas: [
        "¡La laguna está enferma! El exceso de nitrógeno y fósforo puede provocar una proliferación de algas.",
        "Al morir las algas, los descomponedores consumen oxígeno; si baja demasiado, los peces sufren hipoxia.",
        "En una gráfica relaciona nutrientes, algas y oxígeno. No digas que el nutriente mata directamente a los peces.",
      ],
    },
  ],
  tomas: [
    {
      id: "s11-expedicion-tomas-variables-operacionales",
      pregunta: "¿Cómo convierto una pregunta científica en algo medible?",
      lineas: [
        "Una variable operacional dice exactamente cómo medirás una idea: instrumento, unidad y procedimiento.",
        "Si estudio la luz, registro horas de iluminación y mido el crecimiento de la planta en centímetros.",
        "Identifica qué se manipula, qué se mide y qué se mantiene constante. Una hipótesis debe poder comprobarse.",
      ],
    },
    {
      id: "s11-expedicion-tomas-replicas-reproducibilidad",
      pregunta: "¿Por qué repetir una prueba si ya obtuve un resultado?",
      lineas: [
        "Una sola medición puede ser casualidad. Las réplicas muestran cuánto varían los resultados.",
        "Repetir la lectura del mismo objeto no equivale a estudiar varias muestras independientes.",
        "Compara promedios y dispersión; no declares un efecto real solo porque dos cifras sean distintas.",
      ],
    },
  ],
  efrain: [
    {
      id: "s11-expedicion-efrain-reproduccion-sexual-asexual",
      pregunta: "¿Por qué algunas criaturas tienen crías casi iguales?",
      lineas: [
        "La reproducción asexual usa un solo progenitor y no fusiona gametos; suele producir descendientes muy parecidos.",
        "La sexual une gametos; la meiosis y la fecundación crean nuevas combinaciones genéticas.",
        "Busca si hay gametos y fecundación. La variabilidad puede ayudar a una población ante cambios del ambiente.",
      ],
    },
    {
      id: "s11-expedicion-efrain-herencia-codominancia",
      pregunta: "¿Pueden expresarse dos alelos al mismo tiempo?",
      lineas: [
        "En codominancia se expresan ambos alelos; en dominancia incompleta aparece un fenotipo intermedio.",
        "En sangre AB se expresan A y B; en ciertos cruces florales, rojo y blanco producen rosado.",
        "No uses siempre la proporción 3:1. Primero identifica genotipos y tipo de dominancia.",
      ],
    },
  ],
  guardiana: [
    {
      id: "s11-expedicion-guardiana-fragmentacion-habitat",
      pregunta: "¿Por qué un camino puede aislar a los animales?",
      lineas: [
        "La fragmentación divide un hábitat en parches y dificulta que los organismos se desplacen entre ellos.",
        "El aislamiento reduce encuentros y flujo génico; poblaciones pequeñas pueden perder diversidad genética.",
        "Los corredores conectan hábitats. Evalúa continuidad y movimiento real, no solo cuántos árboles hay.",
      ],
    },
    {
      id: "s11-expedicion-guardiana-conservacion-biodiversidad",
      pregunta: "¿Basta con proteger al animal más famoso del bosque?",
      lineas: [
        "La biodiversidad incluye genes, especies y ecosistemas. Cada nivel aporta una parte distinta de la riqueza natural.",
        "Salvar al jaguar exige cuidar presas, agua, refugio y conexiones del bosque; no basta con vigilarlo.",
        "Identifica la amenaza y su escala. La medida eficaz debe proteger las relaciones ecológicas afectadas.",
      ],
    },
  ],
  luz: [
    {
      id: "s11-expedicion-luz-difraccion-interferencia",
      pregunta: "¿Por qué una onda rodea una roca o se combina con otra?",
      lineas: [
        "La difracción permite que una onda se extienda al pasar por una abertura o rodear un obstáculo.",
        "Al superponerse, dos ondas pueden reforzarse (constructiva) o reducirse (destructiva).",
        "El efecto depende de longitud de onda y separación. No confundas amplitud con frecuencia.",
      ],
    },
    {
      id: "s11-expedicion-luz-ohm-circuitos",
      pregunta: "¿Por qué cambia el brillo de las lámparas al conectar más?",
      lineas: [
        "La ley de Ohm relaciona voltaje, corriente y resistencia: V = I·R, para un resistor óhmico.",
        "En serie circula la misma corriente; en paralelo cada rama tiene el mismo voltaje.",
        "Dibuja nodos y ramas antes de sumar resistencias. No todos los elementos están en serie.",
      ],
    },
  ],
  bruja: [
    {
      id: "s11-expedicion-bruja-future-will-going-to",
      pregunta: "When should I use 'will' or 'going to'?",
      lineas: [
        "Usa **will** para una decisión tomada en el momento, una promesa o una predicción basada en una opinión.",
        "Usa **going to** para un plan decidido previamente o una predicción respaldada por evidencia presente.",
        "Pregúntate qué sabe y qué intención tiene quien habla. La palabra 'tomorrow' por sí sola no determina el tiempo verbal.",
      ],
    },
    {
      id: "s11-expedicion-bruja-past-continuous-sequence",
      pregunta: "How do I describe an action interrupted in the past?",
      lineas: [
        "Usa **Past Continuous** para una acción que estaba en desarrollo: 'The guard was sleeping…'",
        "Usa **Past Simple** para el hecho que interrumpe esa acción: '…when the bell rang.'",
        "Sigue la línea de tiempo: distingue la acción que estaba ocurriendo del evento que la interrumpió. No elijas la respuesta por una sola palabra clave.",
      ],
    },
  ],
  ramiro: [
    {
      id: "s11-expedicion-ramiro-bernoulli",
      pregunta: "¿Por qué el agua rápida puede ejercer menos presión estática?",
      lineas: [
        "¡Mira el estrecho del río! Bernoulli relaciona presión, rapidez y altura en un flujo ideal.",
        "Si la altura no cambia, mayor rapidez implica menor presión estática en ese modelo.",
        "Aplica el principio solo si comparas puntos del mismo flujo y consideras sus supuestos.",
      ],
    },
    {
      id: "s11-expedicion-ramiro-viscosidad-flujo",
      pregunta: "¿Por qué la miel baja más lento que el agua?",
      lineas: [
        "La viscosidad mide la resistencia interna de un fluido a fluir; no es lo mismo que densidad.",
        "La miel suele ser más viscosa que el agua; al calentarla, normalmente fluye con mayor facilidad.",
        "Distingue masa por volumen (densidad) de resistencia al flujo (viscosidad).",
      ],
    },
  ],
  posadera: [
    {
      id: "s11-expedicion-posadera-puntos-porcentuales",
      pregunta: "¿Es igual subir 5 % que subir cinco puntos porcentuales?",
      lineas: [
        "Un porcentaje compara con una base; un punto porcentual resta dos porcentajes directamente.",
        "Pasar de 10 % a 15 % son 5 puntos, pero un aumento relativo del 50 %.",
        "Identifica la base antes de calcular. No mezcles variación porcentual con diferencia en puntos.",
      ],
    },
    {
      id: "s11-expedicion-posadera-presupuesto-costo-oportunidad",
      pregunta: "¿Qué sacrifico al gastar mis monedas?",
      lineas: [
        "El costo de oportunidad es el valor de la mejor alternativa que abandonas al elegir.",
        "Si reparo el techo, quizá posponga comprar comida: esa opción perdida también cuenta.",
        "Compara beneficios, costos y riesgos. Lo más barato no siempre es la mejor decisión.",
      ],
    },
  ],
  tadeo: [
    {
      id: "s11-expedicion-tadeo-frecuencia-acumulada",
      pregunta: "¿Cuántos viajeros caminaron como máximo cuatro kilómetros?",
      lineas: [
        "La frecuencia absoluta cuenta casos; la relativa divide esos casos por el total de la muestra.",
        "La frecuencia acumulada suma categorías hasta el límite indicado; la relativa acumulada da una proporción.",
        "Interpreta 'a lo sumo', 'más de' y 'por lo menos' antes de sumar intervalos.",
      ],
    },
    {
      id: "s11-expedicion-tadeo-graficos-escala",
      pregunta: "¿Puede una gráfica exagerar una diferencia pequeña?",
      lineas: [
        "¡Ojo con el eje! Si no empieza en cero, una barra puede parecer mucho más grande.",
        "Revisa escala, unidades, intervalos y periodo; una escala logarítmica no es lineal.",
        "Compara cifras, no solo alturas visuales. La gráfica es una representación, no el dato mismo.",
      ],
    },
  ],
  kale: [
    {
      id: "s11-expedicion-kale-densidad-demografica",
      pregunta: "¿Qué región tiene más habitantes por kilómetro cuadrado?",
      lineas: [
        "La densidad poblacional es habitantes divididos por área; mide concentración, no población total.",
        "Una ciudad pequeña puede ser densa; una región extensa puede tener pocos habitantes por km².",
        "Compara mismo año y unidad. Densidad no es lo mismo que crecimiento poblacional.",
      ],
    },
    {
      id: "s11-expedicion-kale-proyecciones-cartograficas",
      pregunta: "¿Por qué un mapa plano deforma la Tierra?",
      lineas: [
        "Al pasar una esfera a un plano siempre se deforman áreas, formas, distancias o direcciones.",
        "Una proyección puede conservar ángulos o áreas, pero no todo al mismo tiempo.",
        "Antes de comparar tamaños en un mapa, revisa la proyección y la escala.",
      ],
    },
  ],
  gaspar: [
    {
      id: "s11-expedicion-gaspar-externalidades-bienes-publicos",
      pregunta: "¿Quién paga el costo del humo que deja una fábrica?",
      lineas: [
        "Una externalidad afecta a terceros sin reflejarse por completo en el precio; el humo es un costo externo.",
        "Un bien público es difícil de excluir y su uso no reduce necesariamente el de otros: como el alumbrado.",
        "Identifica quién recibe beneficios y quién asume costos. Público no significa simplemente estatal.",
      ],
    },
    {
      id: "s11-expedicion-gaspar-tributos-progresividad",
      pregunta: "¿Por qué unos mercaderes pagan una proporción mayor?",
      lineas: [
        "Un impuesto progresivo aumenta su tasa efectiva cuando crece la base gravable.",
        "Uno proporcional mantiene la tasa; uno regresivo pesa más sobre ingresos bajos en proporción.",
        "Distingue tasa, proporción y monto pagado. Pagar más monedas no prueba progresividad.",
      ],
    },
  ],
  sepulturero: [
    {
      id: "s11-expedicion-sepulturero-sintaxis-oracion",
      pregunta: "¿Cómo encuentro al sujeto de una oración?",
      lineas: [
        "La sintaxis estudia cómo se organizan las palabras; el predicado dice algo del sujeto.",
        "En 'La guardiana cerró la puerta', ella es sujeto; en 'Cerramos', el sujeto está implícito.",
        "Busca el verbo y revisa concordancia. El sujeto no siempre aparece al comienzo.",
      ],
    },
    {
      id: "s11-expedicion-sepulturero-generos-figuras-literarias",
      pregunta: "¿Cómo distingo un relato, un poema y una obra teatral?",
      lineas: [
        "El narrativo cuenta hechos; el lírico expresa una voz; el dramático presenta acciones y diálogos.",
        "Metáfora identifica, símil compara, hipérbole exagera y personificación da rasgos humanos.",
        "Relaciona el recurso con su efecto. El contexto decide el sentido de una figura.",
      ],
    },
  ],
  sargento: [
    {
      id: "s11-expedicion-sargento-caida-libre-vertical",
      pregunta: "¿Qué pasa con una flecha cuando deja de subir?",
      lineas: [
        "Sin resistencia del aire, la gravedad acelera la flecha hacia abajo a unos 9,8 m/s².",
        "En la altura máxima su velocidad es cero por un instante, pero la gravedad sigue actuando.",
        "No confundas velocidad cero con fuerza neta cero. Mantén el mismo eje y sus signos.",
      ],
    },
    {
      id: "s11-expedicion-sargento-graficas-movimiento",
      pregunta: "¿Qué me cuenta una gráfica de posición y tiempo?",
      lineas: [
        "En posición-tiempo, la pendiente es velocidad; una línea horizontal indica reposo.",
        "En velocidad-tiempo, la pendiente es aceleración y el área es desplazamiento.",
        "Lee ejes y unidades. Una línea que sube no siempre significa que el objeto acelera.",
      ],
    },
  ],
  nayra: [
    {
      id: "s11-expedicion-nayra-bioacumulacion-biomagnificacion",
      pregunta: "¿Por qué un contaminante puede concentrarse en el depredador?",
      lineas: [
        "Bioacumulación: una sustancia se almacena en un organismo más rápido de lo que se elimina.",
        "Biomagnificación: la concentración aumenta entre niveles tróficos en ciertos contaminantes persistentes.",
        "No ocurre con toda sustancia. Sigue las concentraciones de cada nivel y compara unidades.",
      ],
    },
    {
      id: "s11-expedicion-nayra-corredores-biologicos",
      pregunta: "¿Cómo ayuda un corredor a una especie aislada?",
      lineas: [
        "Un corredor conecta parches de hábitat y facilita movimiento, reproducción y flujo génico.",
        "También puede propagar enfermedades o invasoras; su diseño debe considerar a cada especie.",
        "Mide conectividad real y desplazamientos, no solo la cantidad de árboles sembrados.",
      ],
    },
  ],
  brakko: [
    {
      id: "s11-expedicion-brakko-funcion-exponencial",
      pregunta: "¿Por qué una recompensa crece cada vez más rápido?",
      lineas: [
        "En una función exponencial la variable está en el exponente: f(x)=a·bˣ.",
        "Si cada ronda aumenta 10 %, multiplica por 1,10 cada vez; no sumes siempre diez monedas.",
        "Diferencias constantes sugieren modelo lineal; razones constantes, uno exponencial.",
      ],
    },
    {
      id: "s11-expedicion-brakko-logaritmos-propiedades",
      pregunta: "¿Cómo averiguo cuántas veces debo duplicar una cantidad?",
      lineas: [
        "El logaritmo pregunta qué exponente produce un número: log₂(8)=3 porque 2³=8.",
        "Producto se vuelve suma; cociente, resta; potencia, multiplicación del exponente.",
        "El argumento debe ser positivo y la base positiva distinta de 1. Comprueba el resultado.",
      ],
    },
  ],
  caronte: [
    {
      id: "s11-expedicion-caronte-textos-discontinuos",
      pregunta: "¿Cómo leo información repartida entre mapa, tabla e imagen?",
      lineas: [
        "Un texto discontinuo organiza datos en tablas, mapas, diagramas, gráficas o infografías.",
        "Revisa título, leyenda, fuente, ejes y unidades; cada símbolo tiene un significado contextual.",
        "Cruza solo datos comparables y distingue lo que el recurso muestra de lo que infieres.",
      ],
    },
    {
      id: "s11-expedicion-caronte-evidencia-opinion",
      pregunta: "¿Cómo separo una prueba de una opinión?",
      lineas: [
        "Una afirmación sostiene algo; la evidencia la respalda con datos, fuentes o testimonios.",
        "Una cifra sin método ni origen no basta. Dos cronistas pueden interpretar el mismo hecho distinto.",
        "Pregunta qué afirma el autor, qué prueba ofrece y si la conclusión va más allá de esos datos.",
      ],
    },
  ],
  mefisto: [
    {
      id: "s11-expedicion-mefisto-probabilidad-frecuencia-relativa",
      pregunta: "¿Por qué pueden salir cuatro caras seguidas?",
      lineas: [
        "En una moneda equilibrada, P(cara)=1/2; eso no obliga a obtener mitad y mitad en pocos lanzamientos.",
        "La frecuencia relativa es éxitos divididos por ensayos y suele acercarse al modelo al repetirlo.",
        "Distingue probabilidad teórica de resultado observado. Más ensayos reducen, no borran, la variación.",
      ],
    },
    {
      id: "s11-expedicion-mefisto-evento-complementario",
      pregunta: "¿Cómo calculo que ocurra al menos una victoria?",
      lineas: [
        "A veces es fácil calcular lo contrario: P(A)=1−P(no A).",
        "Si los intentos son independientes, P(al menos un éxito)=1−(1−p)ⁿ.",
        "Multiplicar fallos exige independencia. Sin reemplazo o con dependencia, actualiza el cálculo.",
      ],
    },
  ],
  alma: [
    {
      id: "s11-expedicion-alma-circulatorio-respiratorio",
      pregunta: "¿Cómo llega el oxígeno del aire a mis músculos?",
      lineas: [
        "En los alvéolos, el oxígeno pasa a la sangre y el dióxido de carbono sale por difusión.",
        "La hemoglobina transporta gran parte del oxígeno; el corazón distribuye la sangre a los tejidos.",
        "Respiración pulmonar intercambia gases; respiración celular usa oxígeno para producir ATP.",
      ],
    },
    {
      id: "s11-expedicion-alma-arco-reflejo-neuronas",
      pregunta: "¿Cómo retiro la mano antes de pensar en el dolor?",
      lineas: [
        "Un receptor detecta el calor; una neurona aferente lleva la señal al sistema nervioso central.",
        "La médula puede activar una neurona eferente y retirar la mano antes de la percepción consciente.",
        "Sigue el arco: receptor → vía sensorial → centro integrador → vía motora → músculo.",
      ],
    },
  ],
  valkiria: [
    {
      id: "s11-expedicion-valkiria-conservacion-energia-mecanica",
      pregunta: "¿Por qué una piedra cae y gana rapidez?",
      lineas: [
        "La energía mecánica suma cinética (movimiento) y potencial gravitatoria (altura).",
        "Sin rozamiento, al bajar disminuye la potencial y aumenta la cinética: la suma se conserva.",
        "Con fricción parte pasa a energía interna. La energía no desaparece: cambia de forma.",
      ],
    },
    {
      id: "s11-expedicion-valkiria-movimiento-armonico-simple",
      pregunta: "¿Por qué un péndulo vuelve hacia el equilibrio?",
      lineas: [
        "En movimiento armónico simple, una fuerza restauradora apunta al equilibrio y crece con el desplazamiento.",
        "Periodo es tiempo por ciclo; frecuencia son ciclos por segundo: f=1/T.",
        "En un péndulo pequeño, el periodo depende de longitud y gravedad, no de la masa.",
      ],
    },
  ],
  aldric: [
    {
      id: "s11-expedicion-aldric-derecho-internacional-humanitario",
      pregunta: "¿Qué reglas protegen a quienes no combaten?",
      lineas: [
        "El DIH protege civiles y personas fuera de combate, y limita cómo se conducen las hostilidades.",
        "Distinción, proporcionalidad y precaución obligan a valorar objetivos y daños previsibles.",
        "El DIH regula la conducta durante el conflicto; no decide por sí solo si iniciar una guerra es legal.",
      ],
    },
    {
      id: "s11-expedicion-aldric-constitucion-1991-democracia",
      pregunta: "¿Qué cambió con la Constitución de 1991?",
      lineas: [
        "La Constitución de 1991 definió a Colombia como Estado social de derecho y amplió la participación.",
        "Fortaleció derechos, reconocimiento de diversidad y mecanismos para proteger a la ciudadanía.",
        "Distingue el cambio institucional de su cumplimiento: una norma no elimina automáticamente los problemas.",
      ],
    },
  ],
  kira: [
    {
      id: "s11-expedicion-kira-elementos-comunicacion",
      pregunta: "¿Quién habla, a quién y con qué intención?",
      lineas: [
        "El modelo básico incluye emisor, receptor, mensaje, código, canal y contexto.",
        "El canal es el medio; el código son signos compartidos, como palabras, gestos o símbolos.",
        "Identifica intención y destinatario. No confundas el medio con el sistema de signos.",
      ],
    },
    {
      id: "s11-expedicion-kira-signos-simbolos-medios",
      pregunta: "¿Por qué una corona puede significar poder?",
      lineas: [
        "Un signo une una forma perceptible con un significado; el símbolo depende de acuerdos culturales.",
        "Una corona puede representar autoridad o burla según el contexto y los elementos que la rodean.",
        "Justifica la interpretación con detalles del texto o imagen; un símbolo no significa siempre lo mismo.",
      ],
    },
  ],
  thorgar: [
    {
      id: "s11-expedicion-thorgar-primera-ley-termodinamica",
      pregunta: "¿Qué pasa si caliento un gas y además lo comprimo?",
      lineas: [
        "La primera ley conserva energía: con ΔU=Q−W, cambia la energía interna según calor y trabajo.",
        "Al comprimir, el entorno realiza trabajo sobre el gas; al calentarlo, el gas recibe energía.",
        "Revisa la convención de signos y el proceso. Calor, temperatura y energía interna son conceptos distintos.",
      ],
    },
    {
      id: "s11-expedicion-thorgar-segunda-ley-entropia",
      pregunta: "¿Por qué el calor de la fogata no vuelve solo a la leña?",
      lineas: [
        "El calor fluye espontáneamente de mayor a menor temperatura; no al revés sin aporte externo.",
        "En un sistema aislado, la entropía no disminuye en procesos espontáneos: la energía se dispersa.",
        "Una máquina térmica no convierte todo el calor en trabajo. Distingue eficiencia de potencia.",
      ],
    },
  ],
  vulkan: [
    {
      id: "s11-expedicion-vulkan-tipos-reacciones-conservacion",
      pregunta: "¿Cómo reconozco una reacción química?",
      lineas: [
        "Síntesis une sustancias; descomposición separa un compuesto; desplazamiento reemplaza elementos o iones.",
        "La masa se conserva en un sistema cerrado: debe haber igual número de átomos a ambos lados.",
        "Balancea con coeficientes, nunca cambies subíndices. No toda mezcla produce una reacción.",
      ],
    },
    {
      id: "s11-expedicion-vulkan-nomenclatura-inorganica",
      pregunta: "¿Cómo identifico óxidos, ácidos, bases y sales?",
      lineas: [
        "Los óxidos combinan oxígeno con otro elemento; los hidróxidos contienen el ion OH⁻.",
        "Ácidos liberan H⁺ en agua; sales contienen cationes y aniones, por ejemplo NaCl.",
        "Revisa composición, cargas y estado de oxidación. El nombre cotidiano no basta para clasificar.",
      ],
    },
  ],
};
