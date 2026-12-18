// Cuarta capa de enseñanza Saber 11 para El Dorado.
// Añade contenidos nuevos por oficio y situación del mundo, con concepto, ejemplo y estrategia de razonamiento.
// Se conserva fuera de esta capa al Sabio, Yuma y Cacique Guatavita.

type NpcTopicExpedicion = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_EXPEDICION: Record<string, NpcTopicExpedicion[]> = {
  rosa: [
    {
      id: "s11-expedicion-rosa-separacion-mezclas",
      pregunta: "¿Cómo separo una mezcla sin convertir todos sus ingredientes en una sola pócima?",
      lineas: [
        "¡No revuelvas todo, aprendiz! Primero averigua si tienes una mezcla homogénea o heterogénea. En una mezcla heterogénea puedes distinguir fases; en una homogénea, los componentes están distribuidos uniformemente.",
        "La **filtración** retiene un sólido insoluble, como arena en agua; la **decantación** separa fases por diferencia de densidad; la **destilación** aprovecha distintos puntos de ebullición, y la **cromatografía** separa sustancias por su distinta afinidad con una fase móvil y otra estacionaria.",
        "Imagina que mi aprendiz mezcla agua, arena, aceite y alcohol. Primero puede filtrar la arena; luego separar aceite y fase acuosa por decantación. Para separar líquidos miscibles necesitaría considerar sus puntos de ebullición y usar destilación.",
        "En Saber 11 no elijas el método por el nombre del material: identifica el estado de los componentes, su solubilidad, densidad, tamaño de partícula o punto de ebullición. El método correcto depende de la propiedad física que realmente cambia.",
      ],
    },
    {
      id: "s11-expedicion-rosa-concentracion-soluciones",
      pregunta: "¿Cómo preparo una pócima más concentrada sin añadir más ingrediente del necesario?",
      lineas: [
        "Una **solución** tiene un soluto distribuido en un solvente. La concentración expresa cuánto soluto hay respecto de una cantidad definida de solución o solvente; no basta decir que una pócima se ve más oscura.",
        "Puedes expresar concentración como porcentaje masa/masa, masa/volumen o volumen/volumen, según los datos. En una solución de 5 g de sal por cada 100 mL de solución, la concentración masa/volumen es 5 % m/v.",
        "Al diluir, agregas solvente y la cantidad de soluto permanece constante. Por eso, cuando las unidades y condiciones son compatibles, puedes usar C₁V₁ = C₂V₂ para calcular qué volumen de una solución inicial necesitas.",
        "Si el enunciado cambia el volumen final, revisa qué magnitud permanece constante y convierte unidades antes de operar. No confundas solubilidad, que es cuánto puede disolverse, con concentración, que es cuánto hay realmente.",
      ],
    },
  ],
  chia: [
    {
      id: "s11-expedicion-chia-notacion-cientifica",
      pregunta: "¿Cómo escribo la cantidad de polvo mágico cuando es demasiado pequeña para contarla a simple vista?",
      lineas: [
        "¡Tengo una balanza diminuta! Para números enormes o muy pequeños uso **notación científica**: escribo un número como a × 10ⁿ, donde a tiene valor absoluto desde 1 hasta menos de 10 y n es un entero.",
        "La distancia de una aldea a otra puede expresarse como 3,2 × 10⁵ metros; una masa microscópica podría escribirse como 4,6 × 10⁻⁶ gramos. El exponente indica cuántos lugares cambia la coma decimal.",
        "Al multiplicar potencias de igual base se suman exponentes; al dividirlas se restan. Una potencia elevada a otra potencia multiplica exponentes. Con raíces y exponentes negativos, primero identifica la base y las reglas aplicables.",
        "En un problema de Saber 11, comprueba el orden de magnitud y las unidades. Un resultado con muchos decimales puede estar mal si el exponente es incorrecto; estima si la cantidad final tiene sentido físico.",
      ],
    },
    {
      id: "s11-expedicion-chia-valor-absoluto-intervalos",
      pregunta: "¿Qué significa que una distancia sea menor que cierta cantidad aunque no sepamos hacia qué lado está?",
      lineas: [
        "El **valor absoluto** de un número representa su distancia al cero en la recta numérica, por eso nunca es negativo. Así, |−4| y |4| valen 4, aunque estén en lados opuestos del origen.",
        "Si una señal está a menos de 3 unidades del punto de vigilancia, la condición se expresa como |x| menor que 3 y equivale al intervalo abierto entre −3 y 3. Los extremos no se incluyen porque la distancia debe ser menor.",
        "En cambio, si la señal está al menos a 3 unidades, escribimos |x| mayor o igual que 3: aparecen dos intervalos, uno a la izquierda y otro a la derecha. El valor absoluto puede producir dos regiones de solución.",
        "Dibuja la recta, marca los extremos y decide si son abiertos o cerrados según los signos. No resuelvas una desigualdad con valor absoluto como si fuera una ecuación lineal sin separar los casos.",
      ],
    },
  ],
  iraca: [
    {
      id: "s11-expedicion-iraca-ciclo-fosforo",
      pregunta: "¿Por qué la tierra necesita fósforo si no podemos verlo en el aire?",
      lineas: [
        "El **fósforo** forma parte del ADN, del ATP y de los fosfolípidos de las membranas. A diferencia del carbono o del nitrógeno, su ciclo no tiene una fase gaseosa atmosférica importante en las condiciones habituales.",
        "La meteorización de rocas libera fosfatos al suelo y al agua; las plantas los absorben, los animales los incorporan al alimentarse y la descomposición devuelve parte del fósforo al ambiente.",
        "Cuando hay erosión o exceso de fertilizantes, el fósforo puede llegar a lagos y embalses. Un nutriente necesario para la vida puede convertirse en contaminante cuando su concentración altera el equilibrio del ecosistema.",
        "Si comparas dos cuencas, identifica de dónde proviene el fósforo, cómo se transporta y qué organismos lo incorporan. En una pregunta con datos, sigue el recorrido de la materia en vez de imaginar que desaparece.",
      ],
    },
    {
      id: "s11-expedicion-iraca-eutrofizacion",
      pregunta: "¿Por qué una laguna llena de nutrientes puede terminar con peces muertos?",
      lineas: [
        "La **eutrofización** ocurre cuando un cuerpo de agua recibe demasiados nutrientes, especialmente nitrógeno y fósforo. Ese enriquecimiento puede disparar el crecimiento de algas y cianobacterias, fenómeno conocido como proliferación algal.",
        "Cuando grandes cantidades de algas mueren, los descomponedores consumen oxígeno disuelto al degradarlas. Si el oxígeno cae demasiado, peces e invertebrados pueden sufrir hipoxia o morir, aunque el agua parezca fértil.",
        "La luz también puede disminuir bajo una proliferación densa, afectando plantas sumergidas. No es correcto decir que el nutriente mata directamente a todos los peces: suelen intervenir cambios en oxígeno, luz y calidad del agua.",
        "Para analizar una gráfica, relaciona concentración de nutrientes, biomasa algal y oxígeno disuelto a lo largo del tiempo. Distingue correlación de mecanismo causal y considera temperatura, corriente y descargas contaminantes.",
      ],
    },
  ],
  tomas: [
    {
      id: "s11-expedicion-tomas-variables-operacionales",
      pregunta: "¿Cómo convierto una pregunta de investigación en algo que sí pueda medir?",
      lineas: [
        "En mis expediciones no basta preguntar si una planta crece mejor: debo definir exactamente qué significa crecer. Una **variable operacional** establece cómo se medirá un concepto, con qué instrumento, unidad y procedimiento.",
        "Si estudio el efecto de la luz, puedo definir la variable independiente como horas de iluminación diaria y la dependiente como centímetros de crecimiento en dos semanas. Las demás condiciones relevantes deben mantenerse constantes.",
        "Una hipótesis plantea una relación comprobable entre variables, no una opinión. Por ejemplo: si aumenta el tiempo de iluminación dentro de cierto intervalo, entonces cambiará la tasa de crecimiento, siempre que agua, nutrientes y temperatura estén controlados.",
        "En Saber 11 identifica qué variable manipula el investigador, cuál registra como resultado y qué factores podrían confundir la conclusión. Una definición medible permite comparar resultados y repetir el experimento.",
      ],
    },
    {
      id: "s11-expedicion-tomas-replicas-reproducibilidad",
      pregunta: "¿Por qué repito una medición si el primer resultado parece correcto?",
      lineas: [
        "Una sola observación puede deberse al azar, a una condición excepcional o a un error de lectura. Las **réplicas** permiten estimar la variabilidad y comprobar si el patrón se mantiene en más de una unidad experimental.",
        "Repetir muchas veces la misma lectura de un único objeto no equivale a tener muchas muestras independientes. Debes distinguir réplicas técnicas, que revisan el procedimiento de medición, de réplicas biológicas o experimentales.",
        "Si varios grupos aplican el mismo protocolo y obtienen resultados compatibles, aumenta la **reproducibilidad** del hallazgo. Si sus resultados difieren, revisan instrumentos, condiciones, selección de muestras y posibles sesgos.",
        "Una conclusión sólida considera el tamaño de muestra, la dispersión y las limitaciones del método. No afirmes que una diferencia es real solo porque dos promedios sean distintos; pregunta si la variación podría explicarla.",
      ],
    },
  ],
  efrain: [
    {
      id: "s11-expedicion-efrain-reproduccion-sexual-asexual",
      pregunta: "¿Por qué unas criaturas tienen descendientes casi idénticos y otras no?",
      lineas: [
        "La **reproducción asexual** ocurre a partir de un solo progenitor y no requiere fusión de gametos; suele producir descendientes genéticamente muy parecidos, salvo mutaciones. La bipartición bacteriana es un ejemplo.",
        "En la reproducción sexual se forman gametos y ocurre fecundación, combinando material genético de dos gametos. La meiosis reduce a la mitad el número de cromosomas y contribuye a la variabilidad heredable.",
        "La reproducción asexual puede permitir un aumento rápido de individuos en condiciones estables; la sexual genera combinaciones nuevas que pueden favorecer la adaptación ante ambientes cambiantes, aunque requiere más etapas.",
        "No confundas reproducción sexual con cuidado parental ni asexual con ausencia total de variación. En un caso biológico, identifica si intervienen gametos, fecundación y meiosis, y qué consecuencia tiene para la diversidad.",
      ],
    },
    {
      id: "s11-expedicion-efrain-herencia-codominancia",
      pregunta: "¿Cómo pueden expresarse dos versiones de un gen sin que una esconda a la otra?",
      lineas: [
        "No todos los rasgos siguen un patrón dominante-recesivo simple. En la **codominancia**, ambos alelos se expresan en el heterocigoto; el sistema sanguíneo AB es un ejemplo clásico de expresión conjunta de antígenos A y B.",
        "En la **dominancia incompleta**, el heterocigoto presenta un fenotipo intermedio entre los dos homocigotos, como puede ocurrir con flores rojas y blancas que producen flores rosadas en ciertos cruces.",
        "Estas relaciones cambian la proporción de fenotipos esperada, pero las probabilidades genotípicas siguen dependiendo de los alelos transmitidos por cada progenitor. El cuadro de Punnett organiza combinaciones posibles, no garantiza el resultado de cada nacimiento.",
        "Lee con atención qué patrón describe el enunciado antes de elegir una proporción. No apliques automáticamente 3:1: primero define los genotipos parentales y la relación de dominancia entre sus alelos.",
      ],
    },
  ],
  guardiana: [
    {
      id: "s11-expedicion-guardiana-fragmentacion-habitat",
      pregunta: "¿Por qué un camino nuevo puede poner en peligro a una especie aunque todavía quede bosque?",
      lineas: [
        "Un hábitat no se conserva solo por la cantidad total de árboles. La **fragmentación** divide un ambiente continuo en parches aislados, aumenta los bordes y puede impedir que los organismos se desplacen entre zonas de alimentación y reproducción.",
        "Las poblaciones pequeñas y aisladas pueden perder variabilidad genética, sufrir endogamia y quedar más expuestas a cambios bruscos. Una carretera también puede aumentar atropellamientos, ruido, incendios y entrada de especies invasoras.",
        "Los **corredores biológicos** conectan parches y facilitan dispersión y flujo génico. Su eficacia depende de las especies, el ancho, la vegetación, las barreras y el uso humano del territorio.",
        "Al evaluar una propuesta, compara área de hábitat, conectividad y tamaño de población. No concluyas que dos reservas son equivalentes solo porque sumen la misma superficie: su forma y aislamiento también importan.",
      ],
    },
    {
      id: "s11-expedicion-guardiana-conservacion-biodiversidad",
      pregunta: "¿Por qué proteger una sola especie no siempre basta para salvar el bosque?",
      lineas: [
        "La **biodiversidad** incluye diversidad genética, de especies y de ecosistemas. Proteger un organismo emblemático sin conservar sus interacciones, hábitat, alimento y sitios de reproducción puede dejar intacta la causa de su declive.",
        "Los ecosistemas prestan servicios como polinización, regulación hídrica, formación de suelos, captura de carbono y control biológico. Esos procesos dependen de redes de organismos y de condiciones físicas que se mantienen conectadas.",
        "Una estrategia puede combinar áreas protegidas, restauración, uso sostenible y participación de comunidades locales. La conservación no significa necesariamente excluir a todas las personas, sino acordar prácticas que mantengan procesos ecológicos.",
        "En una pregunta de análisis, identifica la escala del problema: gen, población, especie o ecosistema. Escoge la intervención que actúe sobre la amenaza demostrada y evita prometer que una sola medida resolverá todos los factores.",
      ],
    },
  ],
  luz: [
    {
      id: "s11-expedicion-luz-difraccion-interferencia",
      pregunta: "¿Por qué el sonido rodea una roca y dos ondas pueden reforzarse o apagarse?",
      lineas: [
        "La **difracción** es la capacidad de una onda para extenderse al pasar por una abertura o rodear un obstáculo. Se nota más cuando el tamaño de la abertura u obstáculo es comparable con la longitud de onda.",
        "La **interferencia** ocurre cuando dos ondas se superponen. Si sus crestas y valles coinciden, la interferencia puede ser constructiva; si una cresta coincide con un valle de amplitud similar, puede ser destructiva.",
        "La resonancia aparece cuando un sistema recibe excitaciones cercanas a una de sus frecuencias naturales y aumenta notablemente la amplitud. No significa que toda vibración se vuelva infinita: el rozamiento y otros mecanismos limitan la energía.",
        "En un experimento, compara longitud de onda, separación de fuentes y posición de máximos o mínimos. No confundas amplitud con frecuencia: una onda más intensa no necesariamente oscila más veces por segundo.",
      ],
    },
    {
      id: "s11-expedicion-luz-ohm-circuitos",
      pregunta: "¿Por qué algunas lámparas brillan menos cuando conecto más elementos al circuito?",
      lineas: [
        "La **corriente eléctrica** es el flujo de carga y se mide en amperios; la diferencia de potencial se mide en voltios y la resistencia en ohmios. Para un resistor óhmico a temperatura aproximadamente constante, V = I·R.",
        "En un circuito en **serie** circula la misma corriente por todos los elementos y las resistencias se suman. En paralelo, cada rama tiene el mismo voltaje y la corriente total se reparte entre los caminos disponibles.",
        "Si conectas resistencias iguales en serie, la resistencia equivalente aumenta; en paralelo disminuye. Por eso una fuente ideal de voltaje puede entregar más corriente cuando agregas ramas paralelas, aunque una batería real tiene límites.",
        "Dibuja primero el circuito y señala nodos, ramas y fuente. En Saber 11 no sumes resistencias como si todos los componentes estuvieran siempre en serie: determina la conexión y luego aplica conservación de carga y energía.",
      ],
    },
  ],
  bruja: [
    {
      id: "s11-expedicion-bruja-future-will-going-to",
      pregunta: "When should I use 'will' and when should I use 'going to'?",
      lineas: [
        "Listen closely, apprentice: we often use **will** for a decision made at the moment of speaking, a promise, an offer or a prediction based on an opinion. The context reveals the speaker's intention.",
        "We often use **be going to** for a plan already formed or a prediction supported by present evidence. 'Look at those dark clouds; it is going to rain' points to evidence we can see now.",
        "The present continuous can also describe a fixed arrangement: 'I am meeting the captain tomorrow.' It usually suggests that the plan has been organised, perhaps with a time or another person.",
        "In the exam, underline time expressions and clues about intention. Do not choose a future form only because the sentence contains 'tomorrow'; decide whether it is a spontaneous choice, a prior plan or an arrangement.",
      ],
    },
    {
      id: "s11-expedicion-bruja-past-continuous-sequence",
      pregunta: "How do I describe an action that was happening when another event interrupted it?",
      lineas: [
        "Use the **Past Continuous** for an action in progress at a specific moment in the past: 'The guards were sleeping when the alarm rang.' The longer action forms the background.",
        "Use the **Past Simple** for a completed event that happened during that background: 'The alarm rang.' In many narratives, 'when' introduces the shorter event and 'while' introduces the ongoing action.",
        "Two past continuous actions can describe simultaneous activities: 'While I was reading the map, the guide was preparing the horses.' The context determines whether the actions overlap.",
        "Check the timeline rather than memorising a single keyword. A sentence can contain 'while' and still need another tense depending on meaning; match the verb form to whether the action was ongoing or completed.",
      ],
    },
  ],
  ramiro: [
    {
      id: "s11-expedicion-ramiro-bernoulli",
      pregunta: "¿Por qué el agua puede ejercer menos presión estática donde fluye más rápido?",
      lineas: [
        "¡Mira la corriente junto a la barca! Para un fluido ideal, incompresible y en flujo estacionario, la ecuación de **Bernoulli** relaciona presión, rapidez y altura a lo largo de una línea de corriente.",
        "En forma simplificada, P + ½ρv² + ρgh permanece constante en esas condiciones. Si la altura casi no cambia, un aumento de rapidez se acompaña de una disminución de presión estática en el modelo.",
        "El principio ayuda a explicar algunos efectos en estrechamientos y dispositivos como el tubo de Venturi. No significa que cualquier corriente rápida tenga siempre menor presión en todas partes: importa comparar puntos del mismo flujo y considerar pérdidas.",
        "Cuando el problema incluya altura, densidad o velocidad, conserva unidades y verifica los supuestos. Si el fluido es viscoso o hay turbulencia y pérdidas importantes, la forma ideal necesita correcciones.",
      ],
    },
    {
      id: "s11-expedicion-ramiro-viscosidad-flujo",
      pregunta: "¿Por qué la miel tarda más en correr que el agua aunque ambas estén inclinadas?",
      lineas: [
        "La **viscosidad** mide la resistencia interna de un fluido a deformarse y fluir. La miel suele tener mayor viscosidad que el agua a temperatura ambiente, por eso se mueve más lentamente bajo condiciones comparables.",
        "La viscosidad depende de la sustancia y de la temperatura; en muchos líquidos disminuye cuando aumenta la temperatura. Por eso la miel caliente fluye más fácilmente que la fría, sin que cambie su identidad química.",
        "En un flujo laminar, las capas se desplazan de forma ordenada; en uno turbulento aparecen fluctuaciones y mezcla intensa. La velocidad, la geometría del conducto y las propiedades del fluido influyen en el régimen.",
        "No confundas viscosidad con densidad: una describe resistencia al flujo y la otra masa por volumen. En el enunciado identifica si se comparan sustancias, temperaturas, presiones o velocidades antes de explicar el comportamiento.",
      ],
    },
  ],
  posadera: [
    {
      id: "s11-expedicion-posadera-puntos-porcentuales",
      pregunta: "¿Es lo mismo que suba un precio un 5 % y que suba cinco puntos porcentuales?",
      lineas: [
        "¡Cuidado con las cuentas del hospedaje! Un porcentaje expresa una proporción respecto de una base; un **punto porcentual** mide la diferencia directa entre dos porcentajes. No son unidades intercambiables.",
        "Si una tasa pasa de 10 % a 15 %, aumenta 5 puntos porcentuales, pero el aumento relativo de la tasa es del 50 %, porque la diferencia de 5 se compara con el valor inicial de 10.",
        "Si el precio de una habitación sube 5 %, debes multiplicar el precio inicial por 1,05. Si luego vuelve a subir 5 %, multiplicas otra vez por 1,05; los aumentos sucesivos no se suman como si compartieran la misma base.",
        "En una tabla o noticia, revisa siempre cuál es la base de comparación. Una variación porcentual, una diferencia en puntos porcentuales y un porcentaje del total responden preguntas distintas.",
      ],
    },
    {
      id: "s11-expedicion-posadera-presupuesto-costo-oportunidad",
      pregunta: "¿Cómo decido si gasto mis monedas en reparar la posada o comprar más provisiones?",
      lineas: [
        "Un presupuesto registra ingresos y gastos durante un periodo. Si los recursos son limitados, elegir una opción obliga a renunciar a otra: ese valor de la mejor alternativa descartada se llama **costo de oportunidad**.",
        "Supón que tengo 100 monedas y puedo reparar el techo por 60 o comprar provisiones por 40. Gastar en una opción reduce lo disponible para la otra; debo considerar urgencia, beneficio esperado y consecuencias de aplazar cada gasto.",
        "Una decisión racional no consiste solo en escoger lo más barato. Compara costos totales, beneficios, riesgos y horizonte temporal; una reparación puede evitar daños mayores aunque no produzca ingresos inmediatos.",
        "En una pregunta de economía, distingue costo monetario de costo de oportunidad y reconoce que las preferencias y restricciones importan. La respuesta correcta explica qué alternativa se sacrifica al tomar la decisión.",
      ],
    },
  ],
  tadeo: [
    {
      id: "s11-expedicion-tadeo-frecuencia-acumulada",
      pregunta: "¿Cómo descubro cuántos viajeros han caminado como máximo cierta distancia?",
      lineas: [
        "Una **tabla de frecuencias** organiza datos y cuenta cuántas veces aparece cada valor o intervalo. La frecuencia absoluta indica el número de observaciones; la relativa expresa esa cantidad como proporción del total.",
        "La frecuencia acumulada suma las frecuencias hasta una categoría determinada. Si 7 viajeros recorrieron hasta 2 km y 5 recorrieron entre más de 2 y 4 km, la acumulada hasta 4 km es 12 viajeros.",
        "La frecuencia relativa acumulada permite responder qué proporción de la muestra está por debajo de un límite. Al completar todas las categorías, la frecuencia acumulada llega al total y la relativa acumulada llega a 1 o 100 %.",
        "Revisa si los intervalos incluyen el extremo izquierdo o derecho para evitar contar dos veces un dato fronterizo. En problemas de Saber 11, traduce con cuidado expresiones como 'a lo sumo', 'más de' y 'por lo menos'.",
      ],
    },
    {
      id: "s11-expedicion-tadeo-graficos-escala",
      pregunta: "¿Cómo puede un gráfico hacer que un cambio pequeño parezca enorme?",
      lineas: [
        "Un gráfico puede comunicar datos correctamente o exagerar su efecto. Si el eje vertical no comienza en cero, una diferencia pequeña puede ocupar casi toda la altura y parecer mucho mayor de lo que representa.",
        "También debes revisar intervalos desiguales, escalas logarítmicas, unidades y periodos seleccionados. Una escala logarítmica puede ser apropiada para comparar órdenes de magnitud, pero no debe interpretarse como una escala lineal.",
        "Compara siempre valores numéricos y no solo el tamaño visual de las barras. En un gráfico de líneas, observa si el intervalo temporal es uniforme y si faltan datos; en un pictograma, comprueba cuánto representa cada símbolo.",
        "Cuando dos gráficos cuentan la misma historia de forma distinta, identifica el eje, la escala y el denominador. La interpretación más sólida es la que coincide con los datos, no la que produce la imagen más dramática.",
      ],
    },
  ],
  kale: [
    {
      id: "s11-expedicion-kale-densidad-demografica",
      pregunta: "¿Por qué un territorio pequeño puede tener más habitantes por kilómetro cuadrado que una región enorme?",
      lineas: [
        "La **densidad de población** relaciona el número de habitantes con la superficie del territorio: densidad = población / área. No indica por sí sola cuántas personas viven en total ni cómo están distribuidas dentro de la región.",
        "Una ciudad puede tener una densidad alta porque concentra viviendas, servicios y empleos en poco espacio; una región extensa de selva puede tener una densidad baja sin estar vacía ni carecer de importancia ecológica o cultural.",
        "La migración cambia la distribución de la población por factores económicos, familiares, ambientales y políticos. Distingue migración interna, que ocurre dentro del país, e internacional, que cruza fronteras.",
        "En una comparación, verifica que las cifras correspondan al mismo año y que la unidad sea habitantes por kilómetro cuadrado. No confundas densidad con crecimiento poblacional: una mide concentración y la otra cambio en el tiempo.",
      ],
    },
    {
      id: "s11-expedicion-kale-proyecciones-cartograficas",
      pregunta: "¿Por qué un mapa plano no puede conservar perfectamente todas las formas y distancias de la Tierra?",
      lineas: [
        "La Tierra tiene una superficie curva y un mapa es plano; al proyectarla siempre aparece alguna **distorsión**. Según la proyección, pueden alterarse áreas, ángulos, distancias o direcciones, por lo que no existe un mapa plano que preserve todo a la vez.",
        "Una proyección conforme conserva ángulos localmente, pero puede deformar áreas; una equivalente mantiene proporciones de superficie, aunque cambie formas. La elección depende de la pregunta geográfica y de la región representada.",
        "La escala indica la relación entre distancia en el mapa y distancia real, pero la escala puede variar según la proyección y la zona. La orientación y la leyenda completan la información necesaria para interpretar símbolos y rutas.",
        "Si comparas tamaños de países en un mapa mundial, pregunta qué proyección se usó antes de concluir cuál ocupa más territorio. La representación no es el territorio: es un modelo con decisiones y límites.",
      ],
    },
  ],
  gaspar: [
    {
      id: "s11-expedicion-gaspar-externalidades-bienes-publicos",
      pregunta: "¿Qué ocurre cuando una fábrica gana monedas pero deja humo sobre las casas?",
      lineas: [
        "Una **externalidad** aparece cuando una actividad afecta a terceros y ese efecto no queda plenamente reflejado en el precio de mercado. La contaminación es una externalidad negativa; la vacunación puede generar una positiva al reducir contagios.",
        "Los bienes públicos se caracterizan, en el modelo económico, por ser no excluibles y no rivales: es difícil impedir su uso y el consumo de una persona no reduce necesariamente el de otra. El alumbrado público es un ejemplo aproximado.",
        "Cuando existen externalidades, el precio privado puede no reflejar el costo social total. Impuestos correctivos, regulación, acuerdos o incentivos pueden modificar decisiones, aunque cada instrumento tiene costos y límites.",
        "Para analizar un caso, identifica quién recibe el beneficio, quién soporta el costo y si existe rivalidad o exclusión. No confundas un bien público con un servicio simplemente prestado por el Estado.",
      ],
    },
    {
      id: "s11-expedicion-gaspar-tributos-progresividad",
      pregunta: "¿Por qué algunos mercaderes pagan una proporción distinta de sus ganancias al reino?",
      lineas: [
        "Los **impuestos** financian bienes y servicios colectivos, pero su diseño distribuye cargas de distintas maneras. Un impuesto proporcional mantiene una tasa constante; uno progresivo aumenta la tasa efectiva a medida que crece la base gravable.",
        "Un impuesto regresivo representa una carga proporcional mayor para quienes tienen menores ingresos, aunque su tasa nominal sea igual para todos. Por eso importa evaluar quién termina soportando realmente el tributo.",
        "La política fiscal combina ingresos públicos y gasto: puede financiar educación, salud, infraestructura y protección social. También puede influir en consumo e inversión, pero sus efectos dependen de la coyuntura y del diseño.",
        "En una pregunta de análisis, distingue tasa marginal, tasa efectiva y monto pagado. No concluyas que un tributo es progresivo solo porque las personas con más ingresos pagan más dinero en términos absolutos.",
      ],
    },
  ],
  sepulturero: [
    {
      id: "s11-expedicion-sepulturero-sintaxis-oracion",
      pregunta: "¿Cómo sé quién realiza la acción y qué se dice de esa persona en una oración?",
      lineas: [
        "La **sintaxis** estudia cómo se organizan las palabras y los grupos dentro de una oración. En una oración bimembre, el sujeto es aquello de lo que se habla y el predicado expresa lo que se afirma sobre ese sujeto.",
        "El sujeto puede estar explícito, como en 'La guardiana cerró la puerta', o tácito, como en 'Cerramos la puerta', donde la terminación verbal permite recuperar quién realiza la acción.",
        "El predicado verbal tiene como núcleo un verbo; sus complementos aportan información sobre objeto, destinatario, lugar, tiempo o modo. Cambiar el orden puede modificar el énfasis sin cambiar necesariamente la estructura básica.",
        "Para responder una pregunta, localiza primero el verbo conjugado y comprueba la concordancia de persona y número. No confundas el sujeto con la primera palabra del enunciado: puede aparecer después del verbo.",
      ],
    },
    {
      id: "s11-expedicion-sepulturero-generos-figuras-literarias",
      pregunta: "¿Cómo distingo un poema, una escena teatral y un relato, si todos cuentan algo?",
      lineas: [
        "El género **narrativo** organiza acontecimientos mediante un narrador, personajes, tiempo y espacio; el **lírico** expresa una voz y una experiencia subjetiva, a menudo mediante ritmo e imágenes; el **dramático** presenta acciones y diálogos destinados a la representación.",
        "Las figuras literarias modifican el uso ordinario del lenguaje. La metáfora identifica un elemento con otro por semejanza; el símil compara explícitamente; la hipérbole exagera y la personificación atribuye rasgos humanos a algo no humano.",
        "Una imagen como 'la noche era un manto' puede funcionar como metáfora, mientras 'brillaba como una estrella' construye un símil. El contexto determina el sentido: no basta buscar una palabra aislada.",
        "En Saber 11 relaciona los recursos con su efecto y el propósito del texto. No supongas que todo lenguaje figurado es poesía ni que un diálogo convierte automáticamente un fragmento en obra dramática.",
      ],
    },
  ],
  sargento: [
    {
      id: "s11-expedicion-sargento-caida-libre-vertical",
      pregunta: "¿Qué le ocurre a una flecha cuando la lanzo hacia arriba y dejo de empujarla?",
      lineas: [
        "Después de abandonar el arco, y si despreciamos la resistencia del aire, la flecha queda sometida principalmente a la gravedad. Su aceleración apunta hacia abajo y tiene magnitud aproximada de 9,8 m/s² cerca de la superficie terrestre.",
        "Al lanzarla hacia arriba, su velocidad disminuye hasta hacerse cero en el punto más alto, pero la aceleración gravitatoria no se anula. Después comienza a bajar y su rapidez aumenta mientras cae.",
        "En el movimiento vertical, el signo de velocidad depende del eje elegido. Si tomas hacia arriba como positivo, la aceleración es negativa; las ecuaciones deben mantener esa convención durante todo el cálculo.",
        "No confundas velocidad cero en la altura máxima con fuerza neta cero: la gravedad sigue actuando. En el enunciado identifica posición inicial, velocidad inicial, tiempo y sentido positivo antes de sustituir valores.",
      ],
    },
    {
      id: "s11-expedicion-sargento-graficas-movimiento",
      pregunta: "¿Cómo leo la historia de una patrulla en una gráfica de posición y tiempo?",
      lineas: [
        "En una gráfica de **posición contra tiempo**, la pendiente representa la velocidad. Una recta con pendiente constante describe movimiento con velocidad constante; una línea horizontal indica que la posición no cambia durante ese intervalo.",
        "En una gráfica de **velocidad contra tiempo**, la pendiente representa la aceleración y el área con signo bajo la curva representa el desplazamiento. Un tramo horizontal indica velocidad constante, no necesariamente reposo.",
        "En una gráfica de **aceleración contra tiempo**, el área bajo la curva representa el cambio de velocidad. Estas relaciones permiten reconstruir el movimiento sin conocer cada instante por separado.",
        "Lee títulos, unidades, escala y signos antes de interpretar. Una curva que sube en posición-tiempo no significa automáticamente que el objeto acelere: puede estar avanzando a velocidad constante si la pendiente no cambia.",
      ],
    },
  ],
  nayra: [
    {
      id: "s11-expedicion-nayra-bioacumulacion-biomagnificacion",
      pregunta: "¿Por qué un veneno puede ser más peligroso para el jaguar que para los insectos del río?",
      lineas: [
        "La **bioacumulación** ocurre cuando una sustancia se incorpora a un organismo más rápido de lo que puede eliminarla. Puede suceder cuando ciertos contaminantes persistentes se almacenan en tejidos a lo largo del tiempo.",
        "La **biomagnificación** describe el aumento de concentración de un contaminante a medida que se asciende por ciertos niveles tróficos. Un depredador que consume muchas presas contaminadas puede alcanzar concentraciones mayores.",
        "No todos los contaminantes se biomagnifican: la persistencia, solubilidad, metabolismo y afinidad por tejidos influyen. Tampoco basta con que una sustancia sea tóxica; hay que seguir su concentración y transferencia en la red alimentaria.",
        "Si una tabla compara agua, peces pequeños y depredadores, revisa las unidades y la concentración medida en cada nivel. Explica el patrón con la cadena trófica y no confundas biomagnificación con acumulación dentro de un solo individuo.",
      ],
    },
    {
      id: "s11-expedicion-nayra-corredores-biologicos",
      pregunta: "¿Cómo puede una franja de árboles ayudar a que una población no quede aislada?",
      lineas: [
        "Un **corredor biológico** conecta hábitats separados y facilita el desplazamiento de organismos entre parches. Puede permitir búsqueda de alimento, dispersión de juveniles y encuentro de parejas, aunque su eficacia depende de la especie.",
        "La conexión favorece el flujo génico entre poblaciones y puede reducir algunos efectos del aislamiento. Sin embargo, un corredor mal diseñado también puede facilitar la propagación de enfermedades, incendios o especies invasoras.",
        "Para evaluar su utilidad se estudian anchura, cobertura vegetal, continuidad, barreras, mortalidad durante el desplazamiento y necesidades de las especies objetivo. Una línea verde en el mapa no garantiza conexión ecológica real.",
        "Compara el antes y el después con indicadores de movimiento, reproducción y diversidad genética. En una pregunta de evaluación, selecciona la evidencia que mida conectividad, no solo el número de árboles sembrados.",
      ],
    },
  ],
  brakko: [
    {
      id: "s11-expedicion-brakko-funcion-exponencial",
      pregunta: "¿Por qué las monedas de una recompensa pueden crecer cada vez más rápido si se multiplican?",
      lineas: [
        "Una **función exponencial** tiene la variable en el exponente, por ejemplo f(x)=a·bˣ, con b positivo y distinto de 1. Si b es mayor que 1, la función crece; si está entre 0 y 1, decrece.",
        "En un crecimiento porcentual constante, el cambio de cada periodo se calcula sobre el valor ya alcanzado. Si una recompensa aumenta 10 % cada ronda, se multiplica por 1,10 en cada paso; no se añaden siempre las mismas diez monedas.",
        "La gráfica exponencial no es una recta: el cambio absoluto por periodo puede aumentar aunque la tasa porcentual sea constante. En un modelo de decrecimiento, la cantidad se acerca a cero sin necesariamente alcanzarlo.",
        "Antes de elegir una función, compara diferencias y razones entre valores consecutivos. Si las diferencias son constantes, puede ser lineal; si las razones son constantes, puede ser exponencial dentro del intervalo modelado.",
      ],
    },
    {
      id: "s11-expedicion-brakko-logaritmos-propiedades",
      pregunta: "¿Cómo averiguo cuántas veces debo duplicar una fuerza para alcanzar cierto valor?",
      lineas: [
        "El **logaritmo** responde a la pregunta: ¿a qué exponente debo elevar una base para obtener un número? Si 2³ = 8, entonces log₂(8) = 3. Es la operación inversa de la potenciación.",
        "En una misma base, el logaritmo de un producto es la suma de los logaritmos; el de un cociente es la diferencia; y el logaritmo de una potencia permite multiplicar el exponente por el logaritmo.",
        "El dominio importa: en los números reales, el argumento de un logaritmo debe ser positivo y la base debe ser positiva y diferente de 1. Por eso no puedes calcular logaritmos reales de cero o de números negativos.",
        "Si el problema pregunta cuántos periodos se requieren para alcanzar una meta exponencial, despeja usando logaritmos y comprueba el resultado en el modelo original. Interpreta si el tiempo debe ser entero o puede ser continuo.",
      ],
    },
  ],
  caronte: [
    {
      id: "s11-expedicion-caronte-textos-discontinuos",
      pregunta: "¿Cómo encuentro la respuesta cuando el mensaje está repartido entre una tabla, un mapa y una imagen?",
      lineas: [
        "Los **textos discontinuos** organizan información en elementos que no siguen una lectura lineal de párrafos: tablas, mapas, diagramas, infografías, caricaturas y formularios son ejemplos frecuentes.",
        "Primero identifica título, leyenda, fuente, unidades y organización visual. Después determina qué representa cada eje, símbolo, color o categoría; una misma cifra puede significar algo distinto según el denominador y el periodo.",
        "Una pregunta puede exigir cruzar dos elementos: por ejemplo, localizar una región en el mapa y luego comparar su dato en la tabla. La respuesta no está necesariamente escrita en una sola parte del material.",
        "No respondas por la imagen más llamativa. Relaciona los datos pertinentes, verifica que compartan unidad y contexto, y distingue lo que el recurso muestra de lo que el lector infiere.",
      ],
    },
    {
      id: "s11-expedicion-caronte-evidencia-opinion",
      pregunta: "¿Cómo separo una prueba de una opinión cuando dos cronistas discuten sobre la misma batalla?",
      lineas: [
        "Una **afirmación** presenta algo como verdadero; una evidencia aporta razones, datos, testimonios o documentos para respaldarla. Una opinión expresa una valoración o interpretación que puede necesitar justificación.",
        "Una cifra sin fuente no se vuelve evidencia sólida por parecer precisa. Revisa quién la produjo, cómo se obtuvo, qué población o periodo cubre y si el dato realmente responde a la afirmación que se quiere defender.",
        "También diferencia hecho verificable e interpretación histórica. Dos cronistas pueden coincidir en un acontecimiento y discrepar sobre sus causas o consecuencias, porque seleccionan fuentes y adoptan perspectivas distintas.",
        "En Lectura Crítica pregunta qué sostiene el autor, con qué lo respalda y qué queda sin demostrar. Una opción puede repetir palabras del texto y aun así exagerar el alcance de la evidencia.",
      ],
    },
  ],
  mefisto: [
    {
      id: "s11-expedicion-mefisto-probabilidad-frecuencia-relativa",
      pregunta: "¿Por qué una moneda puede salir cara cuatro veces seguidas aunque tenga dos caras?",
      lineas: [
        "La **probabilidad teórica** de cara en una moneda equilibrada es 1/2, pero eso no obliga a que cada grupo pequeño de lanzamientos tenga exactamente la mitad de caras. El azar permite rachas y variaciones.",
        "La **frecuencia relativa** se obtiene dividiendo el número de veces que ocurre un evento entre el total de ensayos. Al repetir muchas veces un experimento bajo condiciones estables, suele acercarse a la probabilidad teórica.",
        "Si una moneda da cuatro caras en cuatro lanzamientos, la frecuencia relativa observada es 1, pero eso no demuestra que la moneda sea perfecta ni que la probabilidad real de cara sea 1.",
        "Distingue resultado observado, frecuencia relativa y probabilidad del modelo. En una pregunta experimental, considera el número de ensayos, el procedimiento de aleatorización y si todos los resultados tenían la misma posibilidad.",
      ],
    },
    {
      id: "s11-expedicion-mefisto-evento-complementario",
      pregunta: "¿Cómo calculo la posibilidad de que ocurra al menos una victoria sin contar cada combinación por separado?",
      lineas: [
        "A veces es más sencillo calcular el evento contrario. El **complemento** de A contiene todos los resultados en los que A no ocurre, y sus probabilidades suman 1: P(A) = 1 − P(no A).",
        "Si cada intento independiente tiene probabilidad p de éxito, la probabilidad de fallar un intento es 1−p. La probabilidad de fallar todos los n intentos es (1−p)ⁿ, y por tanto la de lograr al menos un éxito es 1−(1−p)ⁿ.",
        "Por ejemplo, con probabilidad de éxito 1/4 en cada uno de dos intentos independientes, la probabilidad de al menos un éxito es 1−(3/4)² = 7/16.",
        "La independencia es una condición esencial para multiplicar esas probabilidades. Si los intentos dependen de resultados anteriores o se extrae sin reemplazo, debes actualizar el espacio muestral antes de calcular.",
      ],
    },
  ],
  alma: [
    {
      id: "s11-expedicion-alma-circulatorio-respiratorio",
      pregunta: "¿Cómo llega el oxígeno del aire hasta los músculos que me permiten correr?",
      lineas: [
        "El sistema **respiratorio** permite el intercambio de gases. En los alvéolos pulmonares, el oxígeno difunde hacia la sangre y el dióxido de carbono pasa desde la sangre al aire alveolar siguiendo gradientes de presión parcial.",
        "El sistema **circulatorio** transporta oxígeno principalmente unido a la hemoglobina de los glóbulos rojos. El corazón impulsa la sangre por circuitos que conectan pulmones y tejidos del cuerpo.",
        "En los músculos, el oxígeno se utiliza en procesos de respiración celular para obtener ATP; el dióxido de carbono producido viaja de regreso a los pulmones. Respiración pulmonar y celular son procesos relacionados, pero no son lo mismo.",
        "En un caso de ejercicio, integra frecuencia respiratoria, circulación y demanda energética. No afirmes que el oxígeno se convierte directamente en energía: participa en rutas metabólicas que permiten producir ATP.",
      ],
    },
    {
      id: "s11-expedicion-alma-arco-reflejo-neuronas",
      pregunta: "¿Cómo retiro la mano de una brasa antes de pensar conscientemente en el dolor?",
      lineas: [
        "Una **neurona** recibe y transmite señales. En una vía sensorial, un receptor detecta el estímulo y una neurona aferente conduce información hacia el sistema nervioso central; una neurona eferente lleva órdenes hacia un efector.",
        "En un **arco reflejo** simple, la integración puede ocurrir en la médula espinal y activar músculos antes de que la percepción consciente del dolor sea elaborada por el cerebro. Esto ayuda a producir respuestas rápidas de protección.",
        "Las neuronas se comunican en sinapsis mediante señales eléctricas y químicas. Los neurotransmisores liberados en la terminal presináptica se unen a receptores de otra célula y pueden excitar o inhibir su actividad.",
        "Al leer un esquema, sigue la dirección receptor → vía aferente → centro integrador → vía eferente → efector. No confundas una respuesta refleja con una acción voluntaria ni supongas que todos los reflejos usan exactamente el mismo circuito.",
      ],
    },
  ],
  valkiria: [
    {
      id: "s11-expedicion-valkiria-conservacion-energia-mecanica",
      pregunta: "¿Por qué una piedra en lo alto puede acelerar sin que alguien la siga empujando?",
      lineas: [
        "La **energía mecánica** es la suma de energía cinética y potencial. Cerca de la superficie terrestre, la energía potencial gravitatoria puede expresarse como U = mgh respecto de un nivel de referencia y la cinética como K = ½mv².",
        "Si solo actúan fuerzas conservativas, como la gravedad ideal, la energía mecánica total permanece constante: una disminución de energía potencial corresponde a un aumento de energía cinética.",
        "Con rozamiento, parte de la energía mecánica se transforma en energía interna y se dispersa como calor; la energía total se conserva, aunque la energía mecánica del objeto o sistema disminuya.",
        "En una trayectoria, compara altura y rapidez en puntos distintos y declara el nivel de referencia. No digas que la energía se destruye: identifica qué forma de energía aumenta y qué fuerzas realizan trabajo no conservativo.",
      ],
    },
    {
      id: "s11-expedicion-valkiria-movimiento-armonico-simple",
      pregunta: "¿Por qué un péndulo vuelve una y otra vez hacia su posición de equilibrio?",
      lineas: [
        "El **movimiento armónico simple** es una oscilación en la que la fuerza restauradora es proporcional al desplazamiento y apunta hacia el equilibrio. En un resorte ideal se expresa como F = −kx, de acuerdo con la ley de Hooke.",
        "El periodo T es el tiempo de una oscilación completa y la frecuencia f es el número de oscilaciones por segundo; se relacionan mediante f = 1/T. La amplitud mide el máximo desplazamiento respecto del equilibrio.",
        "Para un péndulo simple de pequeña amplitud, el periodo depende aproximadamente de la longitud y de la gravedad, no de la masa de la esfera. Si la amplitud es grande, la aproximación deja de ser tan precisa.",
        "Distingue periodo, frecuencia y amplitud al leer una gráfica. Una oscilación más rápida tiene menor periodo y mayor frecuencia, pero no necesariamente mayor amplitud ni mayor energía si no se conocen otros datos.",
      ],
    },
  ],
  aldric: [
    {
      id: "s11-expedicion-aldric-derecho-internacional-humanitario",
      pregunta: "¿Qué reglas protegen a quienes no participan en una batalla?",
      lineas: [
        "El **Derecho Internacional Humanitario (DIH)** establece límites a la conducción de hostilidades en conflictos armados y protege a quienes no participan o han dejado de participar directamente, como población civil, personal sanitario y personas detenidas.",
        "Entre sus principios están distinción, proporcionalidad y precaución. Las partes deben diferenciar objetivos militares de civiles y bienes civiles, y no lanzar ataques cuando el daño civil incidental previsto sea excesivo frente a la ventaja militar concreta y directa esperada.",
        "El DIH no decide por sí solo si una guerra está justificada ni reemplaza los derechos humanos. Regula conductas durante el conflicto; la legalidad del recurso a la fuerza pertenece a otro marco jurídico.",
        "En una situación, identifica quién es civil o combatiente, qué objeto puede ser objetivo militar y qué daño se prevé. No confundas protección humanitaria con apoyo a una de las partes.",
      ],
    },
    {
      id: "s11-expedicion-aldric-constitucion-1991-democracia",
      pregunta: "¿Qué cambió cuando las comunidades participaron en la creación de una nueva Constitución?",
      lineas: [
        "La **Constitución de 1991** surgió de un proceso político y social que incluyó la movilización ciudadana de la Séptima Papeleta y la convocatoria de una Asamblea Nacional Constituyente. El texto fue promulgado el 4 de julio de 1991.",
        "La nueva Carta definió a Colombia como Estado social de derecho y fortaleció mecanismos de participación, reconocimiento de diversidad étnica y cultural, y herramientas para proteger derechos. También reorganizó instituciones y controles del poder público.",
        "Una democracia participativa no se limita a elegir gobernantes: incluye mecanismos y espacios para intervenir en decisiones colectivas. Sin embargo, su existencia formal no garantiza por sí sola que todas las personas participen en igualdad de condiciones.",
        "Al comparar constituciones o periodos, identifica el contexto, los actores y los cambios institucionales. No atribuyas cada transformación a una sola causa ni confundas la fecha de promulgación con la solución inmediata de los problemas sociales.",
      ],
    },
  ],
  kira: [
    {
      id: "s11-expedicion-kira-elementos-comunicacion",
      pregunta: "¿Qué debo observar para descubrir quién intenta comunicarme algo y con qué intención?",
      lineas: [
        "En el modelo de comunicación suelen distinguirse **emisor**, receptor, mensaje, código, canal y contexto. El emisor elabora el mensaje; el receptor lo interpreta usando un código compartido y dentro de una situación determinada.",
        "El canal es el medio por el que circula el mensaje, como voz, papel o señal digital. El código puede ser lingüístico o no lingüístico; gestos, colores, sonidos y símbolos también comunican si una comunidad les atribuye significado.",
        "Las funciones del lenguaje dependen de la intención predominante: informar, expresar emociones, influir en el receptor, mantener el contacto, explicar el código o llamar la atención sobre la forma del mensaje.",
        "En una pregunta, no confundas canal con código ni emisor con destinatario. Analiza quién habla, a quién, mediante qué recurso y para lograr qué efecto; el mismo mensaje puede cumplir más de una función.",
      ],
    },
    {
      id: "s11-expedicion-kira-signos-simbolos-medios",
      pregunta: "¿Por qué una corona dibujada puede representar poder aunque no sea una corona real?",
      lineas: [
        "Un **signo** relaciona una forma perceptible con un significado. En el signo lingüístico, la relación entre significante y significado es convencional; otras señales pueden apoyarse en semejanza, huella o acuerdos culturales.",
        "Un símbolo no tiene un significado universal e invariable: una corona puede representar autoridad en un contexto, pero ironía, disfraz o crítica en otro. Para interpretarla debes considerar época, audiencia y elementos que la acompañan.",
        "Los medios de comunicación seleccionan encuadres, palabras e imágenes. Esa selección puede dar visibilidad a ciertos asuntos y dejar otros fuera, por lo que conviene analizar quién produce el mensaje, a qué público se dirige y qué perspectiva adopta.",
        "En una caricatura o imagen publicitaria, conecta símbolos, texto y contexto. No interpretes un objeto aislado como si tuviera siempre el mismo sentido; justifica tu lectura con detalles observables del recurso.",
      ],
    },
  ],
  thorgar: [
    {
      id: "s11-expedicion-thorgar-primera-ley-termodinamica",
      pregunta: "¿Qué ocurre con la energía de un gas cuando lo caliento y además comprimo el recipiente?",
      lineas: [
        "La **primera ley de la termodinámica** expresa conservación de energía para un sistema. Con la convención ΔU = Q − W, el cambio de energía interna es el calor recibido por el sistema menos el trabajo que el sistema realiza sobre el entorno.",
        "Si calientas un gas y lo comprimes, el gas recibe calor y el entorno realiza trabajo sobre él. Ambos aportes pueden aumentar su energía interna, aunque el resultado depende de las magnitudes y del proceso.",
        "En un proceso isocórico el volumen permanece constante y, en el modelo simple, el trabajo de frontera es cero; en uno isobárico la presión es constante; en uno isotérmico la temperatura permanece constante.",
        "Lee siempre la convención de signos y las condiciones del proceso. En un diagrama presión-volumen, el área bajo la curva representa el trabajo realizado por el gas; no intercambies calor, temperatura y energía interna.",
      ],
    },
    {
      id: "s11-expedicion-thorgar-segunda-ley-entropia",
      pregunta: "¿Por qué una fogata calienta mis manos, pero el calor no vuelve solo a la madera?",
      lineas: [
        "La **segunda ley de la termodinámica** establece una dirección natural para los procesos: el calor fluye espontáneamente de un cuerpo de mayor temperatura a uno de menor temperatura, no al revés sin intervención externa.",
        "La **entropía** de un sistema aislado no disminuye en un proceso espontáneo; suele aumentar cuando la energía se dispersa y queda menos disponible para realizar trabajo útil. No significa simplemente desorden visual.",
        "Una máquina térmica recibe energía de una fuente caliente, transforma una parte en trabajo y expulsa otra parte a una fuente fría. Ninguna máquina térmica real convierte todo el calor recibido en trabajo.",
        "Al comparar máquinas, distingue eficiencia de potencia: la eficiencia relaciona trabajo útil con energía suministrada, mientras la potencia mide rapidez de transferencia. La segunda ley impone límites incluso con diseños ideales.",
      ],
    },
  ],
  vulkan: [
    {
      id: "s11-expedicion-vulkan-tipos-reacciones-conservacion",
      pregunta: "¿Cómo reconozco si en la forja ocurrió una síntesis, una descomposición o un desplazamiento?",
      lineas: [
        "En una reacción de **síntesis**, varias sustancias se combinan para formar un producto; en una descomposición, un compuesto se separa en sustancias más simples. Los patrones generales ayudan a clasificar, pero el comportamiento depende de los reactivos reales.",
        "En un desplazamiento simple, un elemento reemplaza a otro en un compuesto si la reacción es favorable; en doble desplazamiento, dos compuestos intercambian iones y pueden formar un precipitado, gas o sustancia poco ionizada.",
        "La ley de conservación de la masa indica que, en un sistema cerrado, la masa total de reactivos es igual a la masa total de productos. Por eso una ecuación se balancea ajustando coeficientes, no cambiando las fórmulas.",
        "En el examen identifica reactivos y productos y busca el patrón, pero comprueba que la ecuación conserve cada tipo de átomo. No todas las mezclas producen una reacción química ni todos los intercambios ocurren espontáneamente.",
      ],
    },
    {
      id: "s11-expedicion-vulkan-nomenclatura-inorganica",
      pregunta: "¿Cómo descubro si un compuesto de la forja es un óxido, un ácido, una base o una sal?",
      lineas: [
        "La **nomenclatura inorgánica** permite nombrar compuestos según su composición y estado de oxidación. Un óxido contiene oxígeno combinado con otro elemento; los óxidos metálicos suelen formar bases al reaccionar con agua, aunque hay excepciones.",
        "Los hidróxidos contienen el grupo OH⁻ y suelen comportarse como bases en agua. Los ácidos pueden liberar H⁺ en solución acuosa; las sales suelen formarse en reacciones ácido-base y contienen cationes y aniones.",
        "El sistema Stock indica el estado de oxidación con números romanos cuando un elemento presenta varios estados posibles. Por ejemplo, hierro(II) y hierro(III) distinguen compuestos diferentes, no cantidades diferentes de hierro.",
        "Para nombrar, primero identifica los elementos o iones y sus cargas; luego verifica neutralidad eléctrica y reglas de nomenclatura. No clasifiques una sustancia solo por su nombre cotidiano o por una única palabra del enunciado.",
      ],
    },
  ],
};
