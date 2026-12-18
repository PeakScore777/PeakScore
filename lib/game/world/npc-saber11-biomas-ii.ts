// Octava capa de enseñanza de El Dorado.
// Contenidos ampliados a partir de los checklists, rutas y materiales de Matemáticas,
// Ciencias Naturales, Inglés, Lectura Crítica e Historia de Colombia adjuntados.
// Cada microlección contiene concepto, ejemplo narrativo y transferencia.
// Se conservan los IDs previos: esta capa solo incorpora temas nuevos.

type NpcTopicBiomaII = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_BIOMAS_II: Record<string, NpcTopicBiomaII[]> = {
  sabio: [
    {
      id: "s11-biomas2-sabio-variable-experimental",
      pregunta: "¿Cómo descubre el Sabio qué cambió realmente en un experimento?",
      lineas: [
        "La variable independiente es la que se modifica; la dependiente es la que se mide como resultado.",
        "Si cambias la luz que recibe una planta y mides su crecimiento, luz es independiente y crecimiento dependiente.",
        "Mantén constantes las demás condiciones para saber si el cambio observado se relaciona con la variable probada."
      ]
    },
    {
      id: "s11-biomas2-sabio-error-medicion",
      pregunta: "¿Por qué dos mediciones del mismo cristal pueden ser un poco distintas?",
      lineas: [
        "Toda medición tiene incertidumbre: el resultado es una estimación y depende del instrumento y del procedimiento.",
        "Una regla milimetrada no permite afirmar una longitud con precisión ilimitada, aunque escribas muchos decimales.",
        "Registra unidad, instrumento y precisión; repetir mediciones ayuda a detectar variaciones y valores atípicos."
      ]
    },
    {
      id: "s11-biomas2-sabio-lectura-graficas-cientificas",
      pregunta: "¿Cómo lee el Sabio una gráfica de un experimento?",
      lineas: [
        "En una gráfica, el eje horizontal suele mostrar la variable independiente y el vertical la dependiente.",
        "Si la línea sube, la variable medida aumenta; la pendiente indica cuánto cambia respecto a la otra variable.",
        "Mira título, unidades, escala y tendencia antes de explicar el fenómeno; una gráfica muestra datos, no una causa por sí sola."
      ]
    },
    {
      id: "s11-biomas2-sabio-teoria-evidencia",
      pregunta: "¿Una teoría científica es solo una idea que alguien tuvo?",
      lineas: [
        "Una teoría científica es una explicación amplia respaldada por evidencias y capaz de generar predicciones comprobables.",
        "La teoría celular explica rasgos comunes de los seres vivos y orienta nuevas investigaciones sobre las células.",
        "En ciencia, teoría no significa ocurrencia: distingue una explicación sustentada de una hipótesis aún por contrastar."
      ]
    }
  ],
  cacique: [
    {
      id: "s11-biomas2-cacique-muiscas-organizacion",
      pregunta: "¿Cómo se organizaba el pueblo muisca antes de la llegada española?",
      lineas: [
        "Los muiscas habitaban el altiplano cundiboyacense y se organizaban en comunidades con autoridades como zipas y zaques.",
        "La agricultura, los tejidos, el intercambio y el trabajo de la sal y el oro formaban parte de su vida económica y cultural.",
        "No imagines un único reino uniforme: reconoce territorios, autoridades y comunidades con relaciones y conflictos propios."
      ]
    },
    {
      id: "s11-biomas2-cacique-encomienda-colonia",
      pregunta: "¿Qué cambió cuando llegaron los conquistadores a estas tierras?",
      lineas: [
        "La Conquista incorporó territorios americanos al dominio de la monarquía española mediante campañas militares y alianzas diversas.",
        "Durante la Colonia, la encomienda asignaba a un encomendero tributos y trabajo de comunidades indígenas, bajo obligaciones legales que en la práctica fueron abusadas.",
        "Distingue Conquista de Colonia: una describe el proceso de dominio inicial; la otra, la organización prolongada del poder colonial."
      ]
    },
    {
      id: "s11-biomas2-cacique-patria-boba",
      pregunta: "¿Por qué las provincias se enfrentaron después del grito de independencia?",
      lineas: [
        "La Patria Boba es el nombre dado al periodo de 1810 a 1816, marcado por divisiones políticas en la Nueva Granada.",
        "Centralistas y federalistas discutían cómo organizar el nuevo poder; las rivalidades debilitaron la capacidad de defensa frente a la reconquista española.",
        "Recuerda: independencia no significó unidad inmediata; construir un gobierno común también produjo disputas."
      ]
    },
    {
      id: "s11-biomas2-cacique-masacre-bananeras",
      pregunta: "¿Qué ocurrió en la huelga de los trabajadores de las bananeras?",
      lineas: [
        "En 1928, trabajadores de la zona bananera de Magdalena protestaron por sus condiciones laborales frente a la United Fruit Company y sus contratistas.",
        "La intervención militar terminó en una represión conocida como la Masacre de las Bananeras, que marcó la memoria social y política del país.",
        "Analiza actores, demandas laborales, respuesta estatal y fuentes; el episodio muestra tensiones entre trabajo, empresa y poder."
      ]
    }
  ],
  rosa: [
    {
      id: "s11-biomas2-rosa-soluciones-concentracion",
      pregunta: "¿Cómo prepara Rosa una pócima con la concentración exacta?",
      lineas: [
        "Una solución es una mezcla homogénea de soluto y solvente; la concentración expresa cuánto soluto hay en cierta cantidad de solución.",
        "Si disuelves más sal en el mismo volumen de agua, aumenta la concentración, aunque el líquido siga viéndose uniforme.",
        "Distingue soluto, solvente y solución; compara concentraciones usando la misma unidad."
      ]
    },
    {
      id: "s11-biomas2-rosa-separacion-mezclas",
      pregunta: "¿Cómo separa Rosa arena, aceite y agua sin magia?",
      lineas: [
        "La filtración retiene sólidos insolubles; la decantación separa fases por diferencia de densidad; la destilación aprovecha distintos puntos de ebullición.",
        "Para recuperar arena del agua puede filtrar; para separar aceite y agua puede dejar que formen capas y decantar.",
        "Escoge el método según las propiedades de los componentes, no por el aspecto de la mezcla."
      ]
    },
    {
      id: "s11-biomas2-rosa-indicadores-ph",
      pregunta: "¿Cómo sabe Rosa si un líquido es ácido o básico?",
      lineas: [
        "El pH indica la acidez o basicidad de una solución acuosa; valores menores que 7 suelen ser ácidos y mayores que 7, básicos a 25 °C.",
        "Un indicador cambia de color según el pH; el papel tornasol o un indicador universal ayudan a estimarlo.",
        "La escala es logarítmica: una unidad de diferencia representa un cambio de diez veces en concentración de H⁺."
      ]
    },
    {
      id: "s11-biomas2-rosa-reaccion-neutralizacion",
      pregunta: "¿Qué ocurre cuando Rosa mezcla una pócima ácida con una básica?",
      lineas: [
        "En una neutralización, un ácido reacciona con una base; con frecuencia se forman agua y una sal.",
        "Por ejemplo, ácido clorhídrico y hidróxido de sodio reaccionan para producir cloruro de sodio y agua.",
        "Balancea la ecuación y revisa las proporciones: mezclar cantidades distintas puede dejar exceso de ácido o de base."
      ]
    }
  ],
  yuma: [
    {
      id: "s11-biomas2-yuma-biomoleculas",
      pregunta: "¿Qué materiales construyen y alimentan a los seres vivos del bosque?",
      lineas: [
        "Carbohidratos aportan energía; lípidos almacenan energía y forman membranas; proteínas cumplen funciones estructurales y reguladoras.",
        "Los ácidos nucleicos, como ADN y ARN, almacenan y ayudan a expresar información genética.",
        "Relaciona la estructura con la función: no todas las biomoléculas sirven para lo mismo."
      ]
    },
    {
      id: "s11-biomas2-yuma-ciclos-nitrogeno",
      pregunta: "¿Cómo consigue nitrógeno un árbol si el aire está lleno de ese gas?",
      lineas: [
        "Aunque la atmósfera contiene mucho nitrógeno, la mayoría de las plantas no puede usar directamente el N₂ del aire.",
        "Bacterias fijadoras transforman nitrógeno atmosférico en compuestos que pueden incorporarse al suelo y a las cadenas alimentarias.",
        "Sigue el ciclo: fijación, nitrificación, asimilación, amonificación y desnitrificación."
      ]
    },
    {
      id: "s11-biomas2-yuma-relaciones-ecologicas",
      pregunta: "¿Todas las criaturas del bosque se relacionan de la misma manera?",
      lineas: [
        "En el mutualismo ambas especies se benefician; en el parasitismo una se beneficia y perjudica a la otra.",
        "Un ave puede retirar parásitos de un mamífero y ambos beneficiarse; una garrapata obtiene alimento perjudicando a su huésped.",
        "Identifica quién gana, quién pierde o si no hay efecto claro antes de clasificar la relación."
      ]
    },
    {
      id: "s11-biomas2-yuma-niveles-organizacion",
      pregunta: "¿Qué diferencia hay entre población, comunidad y ecosistema?",
      lineas: [
        "Una población reúne individuos de la misma especie en un área; una comunidad incluye distintas poblaciones.",
        "Un ecosistema integra comunidades y factores abióticos como agua, luz, suelo y temperatura.",
        "Ordena de menor a mayor: organismo, población, comunidad, ecosistema y biosfera."
      ]
    }
  ],
  chia: [
    {
      id: "s11-biomas2-chia-factorial-conteo",
      pregunta: "¿Cuántas formas hay de ordenar las cinco reliquias de Chía?",
      lineas: [
        "El factorial de n multiplica los naturales desde n hasta 1; por ejemplo, 5! = 5 × 4 × 3 × 2 × 1.",
        "Si las cinco reliquias son distintas, hay 5! = 120 ordenamientos posibles.",
        "Usa factorial cuando ordenas todos los elementos distintos; recuerda que 0! = 1."
      ]
    },
    {
      id: "s11-biomas2-chia-binomial",
      pregunta: "¿Cómo calcula Chía los términos de una potencia con paréntesis?",
      lineas: [
        "El teorema del binomio permite desarrollar (a + b)ⁿ usando coeficientes binomiales y potencias de a y b.",
        "En (a + b)² aparecen a² + 2ab + b²; el coeficiente central cuenta las formas de elegir.",
        "Reconoce los coeficientes de Pascal y aplica potencias descendentes de un término y ascendentes del otro."
      ]
    },
    {
      id: "s11-biomas2-chia-valor-absoluto-intervalos",
      pregunta: "¿Qué significa que una reliquia esté a menos de tres pasos del portal?",
      lineas: [
        "El valor absoluto mide distancia a cero; |x − 5| representa la distancia entre x y 5 en la recta.",
        "Estar a menos de tres pasos de 5 se escribe |x − 5| < 3, es decir, 2 < x < 8.",
        "Traduce la distancia a una desigualdad y representa la solución como intervalo."
      ]
    },
    {
      id: "s11-biomas2-chia-funcion-inversa",
      pregunta: "¿Cómo deshace Chía una transformación que ya hizo una función?",
      lineas: [
        "Una función inversa revierte la correspondencia de una función uno a uno, intercambiando entradas y salidas.",
        "Si una función duplica una cantidad y suma 3, su inversa resta 3 y después divide entre 2.",
        "Comprueba componiendo: f⁻¹(f(x)) debe devolver x dentro del dominio permitido."
      ]
    }
  ],
  iraca: [
    {
      id: "s11-biomas2-iraca-fotosintesis-factores",
      pregunta: "¿Qué necesita una planta para fabricar alimento en la laguna?",
      lineas: [
        "En la fotosíntesis, plantas y algas usan energía luminosa para convertir dióxido de carbono y agua en materia orgánica, liberando oxígeno.",
        "La luz, el CO₂, el agua y la temperatura pueden limitar la velocidad del proceso.",
        "La planta no obtiene su masa del suelo solamente: gran parte del carbono de sus tejidos proviene del CO₂."
      ]
    },
    {
      id: "s11-biomas2-iraca-transporte-plantas",
      pregunta: "¿Cómo sube el agua desde la raíz hasta las hojas más altas?",
      lineas: [
        "El xilema transporta agua y sales minerales desde las raíces; el floema distribuye azúcares producidos por la planta.",
        "La transpiración en las hojas contribuye a generar una fuerza que ayuda a mover el agua por el xilema.",
        "No confundas los conductos: xilema lleva principalmente savia bruta; floema transporta sustancias orgánicas."
      ]
    },
    {
      id: "s11-biomas2-iraca-ciclo-carbono",
      pregunta: "¿A dónde va el carbono cuando un árbol cae y se descompone?",
      lineas: [
        "El carbono circula entre atmósfera, seres vivos, océanos y suelo mediante fotosíntesis, respiración, descomposición y combustión.",
        "Los descomponedores transforman materia orgánica y devuelven parte del carbono al suelo y a la atmósfera.",
        "Los ciclos de materia se reciclan; la energía, en cambio, fluye y se disipa como calor."
      ]
    },
    {
      id: "s11-biomas2-iraca-ciclo-fosforo",
      pregunta: "¿Por qué las plantas de Iraca necesitan fósforo en el suelo?",
      lineas: [
        "El fósforo forma parte del ATP, los ácidos nucleicos y los fosfolípidos de las membranas celulares.",
        "Las plantas absorben fosfato del suelo; la erosión y la escorrentía pueden llevarlo hacia la laguna.",
        "A diferencia del carbono, el fósforo no tiene una fase gaseosa importante en su ciclo natural."
      ]
    }
  ],
  tomas: [
    {
      id: "s11-biomas2-tomas-replicacion",
      pregunta: "¿Por qué Tomás repite una medición antes de escribir su informe?",
      lineas: [
        "Repetir una medición ayuda a distinguir un patrón de una variación casual o de un error de procedimiento.",
        "Si Tomás mide cinco veces el mismo fragmento de ruina, puede comparar resultados y estimar un valor representativo.",
        "No ocultes diferencias: registra los datos y explica cómo trataste mediciones atípicas."
      ]
    },
    {
      id: "s11-biomas2-tomas-correlacion",
      pregunta: "¿Si dos cosas cambian juntas significa que una causa la otra?",
      lineas: [
        "La correlación describe cómo varían dos variables; puede ser positiva, negativa o cercana a cero.",
        "Si aumentan las lluvias y las visitas a la laguna al mismo tiempo, eso no prueba que una cause la otra.",
        "Busca mecanismos y controla variables de confusión antes de afirmar causalidad."
      ]
    },
    {
      id: "s11-biomas2-tomas-promedio-mediana",
      pregunta: "¿Qué medida representa mejor los tiempos de viaje con valores extremos?",
      lineas: [
        "La media suma todos los datos y divide entre la cantidad; la mediana es el valor central al ordenarlos.",
        "Si un viaje tarda muchísimo por una tormenta, la media sube más que la mediana.",
        "Usa mediana cuando hay valores extremos o asimetría; interpreta siempre la distribución completa."
      ]
    },
    {
      id: "s11-biomas2-tomas-hipotesis",
      pregunta: "¿Cómo convierte Tomás una sospecha en una hipótesis científica?",
      lineas: [
        "Una hipótesis es una explicación tentativa que puede ponerse a prueba con observaciones o experimentos.",
        "«Las plantas crecen más con mayor luz» se puede evaluar si defines cómo medir luz y crecimiento.",
        "Debe ser clara, comprobable y permitir identificar qué evidencia la apoyaría o la refutaría."
      ]
    }
  ],
  efrain: [
    {
      id: "s11-biomas2-efrain-cuadro-punnett",
      pregunta: "¿Cómo predice Efraín qué rasgos podrían heredar las crías?",
      lineas: [
        "Un cuadro de Punnett organiza los alelos que pueden aportar dos progenitores para estimar combinaciones posibles.",
        "En un cruce Aa × Aa, cada progenitor puede aportar A o a; las combinaciones genotípicas son AA, Aa, Aa y aa.",
        "Las proporciones son probabilidades, no una promesa de que cada familia tendrá exactamente esos resultados."
      ]
    },
    {
      id: "s11-biomas2-efrain-dominancia-incompleta-codominancia",
      pregunta: "¿Por qué algunos rasgos no siguen una dominancia simple?",
      lineas: [
        "En dominancia incompleta, el heterocigoto presenta un fenotipo intermedio; en codominancia, ambos alelos se expresan.",
        "Un ejemplo de codominancia es el grupo sanguíneo AB, donde se expresan los antígenos A y B.",
        "No confundas genotipo con fenotipo: uno describe alelos y el otro, características observables."
      ]
    },
    {
      id: "s11-biomas2-efrain-reproduccion-sexual-asexual",
      pregunta: "¿Por qué algunas plantas se reproducen sin semillas y otras necesitan dos gametos?",
      lineas: [
        "La reproducción asexual requiere un solo progenitor y suele producir descendientes genéticamente muy similares.",
        "La reproducción sexual combina material genético de gametos y genera nuevas combinaciones hereditarias.",
        "Compara rapidez y variabilidad: ninguna estrategia es siempre mejor; depende del ambiente y de la especie."
      ]
    },
    {
      id: "s11-biomas2-efrain-cromosomas-cariotipo",
      pregunta: "¿Qué muestra el mapa de cromosomas que conserva Efraín?",
      lineas: [
        "Los cromosomas son estructuras de ADN y proteínas que contienen genes; su número y organización varían entre especies.",
        "Un cariotipo organiza los cromosomas de una célula para observar número, tamaño y posibles alteraciones grandes.",
        "Un gen es un segmento de ADN con información funcional; no es lo mismo que un cromosoma completo."
      ]
    }
  ],
  guardiana: [
    {
      id: "s11-biomas2-guardiana-deriva-genetica",
      pregunta: "¿Puede cambiar una población aunque el ambiente no seleccione ningún rasgo?",
      lineas: [
        "La deriva genética es el cambio aleatorio en la frecuencia de alelos, especialmente notable en poblaciones pequeñas.",
        "Una tormenta puede dejar pocos individuos y, por azar, cambiar qué variantes genéticas quedan en la población.",
        "Distingue deriva de selección natural: una es aleatoria respecto a la adaptación; la otra depende de diferencias de éxito reproductivo."
      ]
    },
    {
      id: "s11-biomas2-guardiana-flujo-genico",
      pregunta: "¿Qué pasa cuando animales de dos bosques vuelven a cruzarse?",
      lineas: [
        "El flujo génico ocurre cuando individuos o gametos se desplazan entre poblaciones y transfieren alelos.",
        "Si dos poblaciones aisladas vuelven a conectarse, pueden aumentar el intercambio genético y la diversidad dentro de cada una.",
        "Las barreras geográficas pueden reducir el flujo génico y favorecer la divergencia evolutiva."
      ]
    },
    {
      id: "s11-biomas2-guardiana-especiacion",
      pregunta: "¿Cómo pueden dos grupos del mismo animal convertirse en especies distintas?",
      lineas: [
        "La especiación ocurre cuando poblaciones acumulan diferencias y desarrollan aislamiento reproductivo.",
        "Una montaña puede separar dos poblaciones; con el tiempo, mutaciones, selección y deriva pueden hacerlas divergir.",
        "No basta con vivir en lugares distintos: importa si llegan a perder la capacidad de reproducirse entre sí."
      ]
    },
    {
      id: "s11-biomas2-guardiana-fragmentacion-habitat",
      pregunta: "¿Por qué una carretera puede poner en peligro a una especie del bosque?",
      lineas: [
        "La fragmentación divide un hábitat continuo en parches separados y dificulta el movimiento de organismos.",
        "Poblaciones pequeñas y aisladas pueden perder diversidad genética y quedar más expuestas a eventos extremos.",
        "Corredores biológicos, pasos de fauna y protección del hábitat ayudan a recuperar conectividad."
      ]
    }
  ],
  luz: [
    {
      id: "s11-biomas2-luz-magnitudes-onda",
      pregunta: "¿Qué debe medir Luz para describir las ondas de la campana?",
      lineas: [
        "La amplitud mide el máximo desplazamiento; la longitud de onda es la distancia entre puntos equivalentes consecutivos.",
        "La frecuencia indica cuántos ciclos pasan por segundo y el periodo cuánto dura un ciclo; se relacionan por f = 1/T.",
        "No confundas frecuencia con amplitud: una afecta el tono del sonido y la otra se relaciona con su intensidad."
      ]
    },
    {
      id: "s11-biomas2-luz-difraccion",
      pregunta: "¿Por qué el sonido rodea una esquina aunque no veas la campana?",
      lineas: [
        "La difracción es la desviación y expansión de una onda al pasar por una abertura o rodear un obstáculo.",
        "El sonido puede escucharse detrás de una pared porque sus ondas se difractan con mayor facilidad que la luz visible.",
        "El efecto depende de la relación entre la longitud de onda y el tamaño del obstáculo."
      ]
    },
    {
      id: "s11-biomas2-luz-interferencia",
      pregunta: "¿Por qué dos ondas pueden reforzarse o debilitarse al encontrarse?",
      lineas: [
        "La interferencia ocurre cuando dos o más ondas se superponen en una región.",
        "Si coinciden crestas con crestas, la amplitud puede aumentar; si una cresta coincide con un valle, puede reducirse.",
        "Recuerda que las ondas se superponen y después continúan propagándose según las condiciones del medio."
      ]
    },
    {
      id: "s11-biomas2-luz-resonancia-sonido",
      pregunta: "¿Por qué una cuerda vibra mucho cuando Luz toca cierta nota?",
      lineas: [
        "La resonancia ocurre cuando una fuerza periódica actúa cerca de la frecuencia natural de un sistema.",
        "Una cuerda puede vibrar con gran amplitud si recibe impulsos repetidos sincronizados con su frecuencia natural.",
        "La resonancia no crea energía: facilita su transferencia y puede producir vibraciones intensas."
      ]
    }
  ],
  bruja: [
    {
      id: "s11-biomas2-bruja-present-perfect-past-simple",
      pregunta: "How do I choose between 'I visited' and 'I have visited'?",
      lineas: [
        "Use the past simple for a finished action at a definite past time: I visited the ruins yesterday.",
        "Use the present perfect for past experience or a past action connected to now: I have visited the ruins before.",
        "Look for time expressions and the connection with the present; do not translate both tenses word for word."
      ]
    },
    {
      id: "s11-biomas2-bruja-prepositions",
      pregunta: "How do I explain where the hidden key is?",
      lineas: [
        "Prepositions show relationships of place, time or direction: in, on, at, under, between, before and after.",
        "The key is in the chest, on the table, and at the entrance describe different locations.",
        "Learn prepositions in meaningful phrases because English does not always match Spanish word by word."
      ]
    },
    {
      id: "s11-biomas2-bruja-adverbs",
      pregunta: "How can I describe how a character moves?",
      lineas: [
        "Adverbs can modify verbs, adjectives or other adverbs; many manner adverbs end in -ly.",
        "The warrior moved carefully describes how the warrior moved; very carefully adds intensity.",
        "Check what word the adverb modifies and remember that some common adverbs, such as fast, do not use -ly."
      ]
    },
    {
      id: "s11-biomas2-bruja-countable-uncountable",
      pregunta: "Why does the spell say 'many coins' but 'much water'?",
      lineas: [
        "Countable nouns have singular and plural forms; uncountable nouns are treated as mass or substances.",
        "Use many coins and a few coins, but much water and a little water.",
        "Choose the quantifier according to the noun; some nouns can be countable or uncountable depending on meaning."
      ]
    }
  ],
  ramiro: [
    {
      id: "s11-biomas2-ramiro-presion-hidrostatica",
      pregunta: "¿Por qué el buzo siente más presión cuanto más se sumerge?",
      lineas: [
        "La presión hidrostática aumenta con la profundidad porque hay más columna de líquido ejerciendo peso sobre el punto.",
        "En un líquido de densidad constante, la presión manométrica se calcula como p = ρgh.",
        "La presión también depende de la densidad del fluido y de la gravedad, no solo de la profundidad."
      ]
    },
    {
      id: "s11-biomas2-ramiro-continuidad",
      pregunta: "¿Por qué el agua sale más rápido cuando Ramiro estrecha la tubería?",
      lineas: [
        "Para un fluido incompresible en flujo estacionario, el caudal se conserva: A₁v₁ = A₂v₂.",
        "Si el área de la tubería disminuye, la velocidad del agua aumenta para mantener el mismo caudal.",
        "Relaciona área y velocidad: en un estrechamiento, una sección menor implica mayor rapidez del flujo."
      ]
    },
    {
      id: "s11-biomas2-ramiro-bernoulli",
      pregunta: "¿Por qué el agua rápida puede tener menor presión estática?",
      lineas: [
        "El principio de Bernoulli relaciona presión, velocidad y altura en ciertas condiciones de flujo ideal.",
        "En una misma altura, donde el fluido se mueve más rápido puede haber menor presión estática.",
        "Úsalo con cuidado: supone flujo estacionario y pérdidas despreciables; no aplica sin revisar las condiciones."
      ]
    },
    {
      id: "s11-biomas2-ramiro-viscosidad",
      pregunta: "¿Por qué la miel avanza más lento que el agua por el canal?",
      lineas: [
        "La viscosidad mide la resistencia interna de un fluido a fluir.",
        "La miel tiene mayor viscosidad que el agua a temperatura ambiente, por eso suele fluir más lentamente.",
        "No confundas viscosidad con densidad: una describe resistencia al flujo; la otra, masa por volumen."
      ]
    }
  ],
  posadera: [
    {
      id: "s11-biomas2-posadera-coste-oportunidad",
      pregunta: "¿Qué pierde Doña Pacha cuando usa sus monedas para ampliar la posada?",
      lineas: [
        "El costo de oportunidad es el valor de la mejor alternativa que se deja de elegir.",
        "Si invierte sus ahorros en nuevas camas, renuncia a usarlos para reparar el techo o comprar alimentos.",
        "Toda decisión implica elegir; compara beneficios y la alternativa más valiosa que descartas."
      ]
    },
    {
      id: "s11-biomas2-posadera-oferta-demanda",
      pregunta: "¿Por qué sube el precio de las habitaciones cuando llegan muchos viajeros?",
      lineas: [
        "La demanda muestra cuánto desean comprar los consumidores a distintos precios; la oferta, cuánto están dispuestos a vender los productores.",
        "Si llegan más viajeros y las habitaciones no aumentan, puede subir el precio de equilibrio.",
        "El precio cambia por la interacción entre oferta y demanda; identifica qué curva se desplaza y por qué."
      ]
    },
    {
      id: "s11-biomas2-posadera-pib",
      pregunta: "¿Cómo sabe el reino cuánto produce en un año?",
      lineas: [
        "El producto interno bruto (PIB) mide el valor de los bienes y servicios finales producidos dentro de un país en un periodo.",
        "Cuenta producción final para evitar sumar varias veces el mismo producto en distintas etapas.",
        "El PIB mide actividad económica, pero no describe por sí solo cómo se distribuye el ingreso ni el bienestar."
      ]
    },
    {
      id: "s11-biomas2-posadera-impuestos",
      pregunta: "¿Para qué cobra impuestos el consejo de la aldea?",
      lineas: [
        "Los impuestos son pagos obligatorios al Estado que financian bienes y servicios públicos y otras funciones colectivas.",
        "Con esos recursos se pueden mantener caminos, escuelas, hospitales e infraestructura.",
        "Distingue impuesto directo e indirecto y analiza quién lo paga, qué financia y cómo afecta los incentivos."
      ]
    }
  ],
  tadeo: [
    {
      id: "s11-biomas2-tadeo-varianza",
      pregunta: "¿Cómo sabe Tadeo si los tiempos de viaje están muy dispersos?",
      lineas: [
        "La varianza mide la dispersión de los datos respecto a la media usando desviaciones al cuadrado.",
        "Si casi todos tardan tiempos parecidos, la varianza es pequeña; si hay tiempos muy diferentes, aumenta.",
        "La desviación estándar es la raíz de la varianza y queda en las mismas unidades de los datos."
      ]
    },
    {
      id: "s11-biomas2-tadeo-diagrama-caja",
      pregunta: "¿Qué revela el diagrama de caja sobre los viajeros?",
      lineas: [
        "Un diagrama de caja resume la distribución mediante mediana, cuartiles y valores extremos o potencialmente atípicos.",
        "La caja contiene el 50 % central de los datos y su longitud representa el rango intercuartílico.",
        "Compara posición y dispersión; no concluyas que dos grupos son iguales solo porque sus medianas coinciden."
      ]
    },
    {
      id: "s11-biomas2-tadeo-frecuencia-relativa",
      pregunta: "¿Cómo compara Tadeo aldeas de tamaños distintos?",
      lineas: [
        "La frecuencia absoluta cuenta cuántas veces aparece un valor; la frecuencia relativa expresa esa cantidad como proporción del total.",
        "Cinco viajeros de diez representan 50 %, mientras que cinco de cien representan 5 %.",
        "Usa frecuencias relativas para comparar grupos de distinto tamaño y revisa siempre el total de referencia."
      ]
    },
    {
      id: "s11-biomas2-tadeo-diagrama-dispersion",
      pregunta: "¿Cómo descubre Tadeo si la distancia y el tiempo de viaje están relacionados?",
      lineas: [
        "Un diagrama de dispersión representa pares de datos y permite observar asociación, dirección y posibles valores atípicos.",
        "Si los puntos suben de izquierda a derecha, puede existir asociación positiva entre las variables.",
        "Una nube de puntos muestra asociación, pero por sí sola no demuestra causalidad."
      ]
    }
  ],
  kale: [
    {
      id: "s11-biomas2-kale-coordenadas-geograficas",
      pregunta: "¿Cómo encuentra Kale un lugar usando latitud y longitud?",
      lineas: [
        "La latitud mide la distancia angular al norte o sur del ecuador; la longitud, al este u oeste del meridiano de Greenwich.",
        "Juntas permiten ubicar un punto en la superficie terrestre mediante coordenadas geográficas.",
        "No confundas latitud con longitud: una indica norte-sur y la otra este-oeste."
      ]
    },
    {
      id: "s11-biomas2-kale-placas-tectonicas",
      pregunta: "¿Por qué tiemblan las montañas y cambian los continentes?",
      lineas: [
        "La litosfera está dividida en placas tectónicas que se mueven lentamente sobre el manto superior.",
        "Al interactuar, las placas pueden separarse, chocar o deslizarse; esos límites se relacionan con sismos, volcanes y formación de montañas.",
        "Relaciona el tipo de límite con el proceso geológico; no todos los terremotos ocurren por la misma interacción."
      ]
    },
    {
      id: "s11-biomas2-kale-cuencas-hidrograficas",
      pregunta: "¿Por qué lo que ocurre río arriba afecta a las aldeas de abajo?",
      lineas: [
        "Una cuenca hidrográfica es el territorio cuyas aguas drenan hacia un mismo río principal o sistema de ríos.",
        "La deforestación o contaminación en la parte alta puede modificar sedimentos y calidad del agua aguas abajo.",
        "Analiza la cuenca como un sistema conectado: las fronteras administrativas no detienen el flujo del agua."
      ]
    },
    {
      id: "s11-biomas2-kale-riesgos-amenaza-vulnerabilidad",
      pregunta: "¿Por qué la misma lluvia causa daños distintos en dos pueblos?",
      lineas: [
        "El riesgo de desastre depende de la amenaza, la exposición y la vulnerabilidad de la población y sus bienes.",
        "Una ladera inestable con viviendas expuestas puede sufrir más daño que una zona con buen drenaje y planificación.",
        "No confundas amenaza con desastre: el impacto depende también de las condiciones sociales y la preparación."
      ]
    }
  ],
  gaspar: [
    {
      id: "s11-biomas2-gaspar-elasticidad",
      pregunta: "¿Por qué algunos viajeros dejan de comprar cuando sube el precio?",
      lineas: [
        "La elasticidad precio de la demanda mide cuánto cambia la cantidad demandada ante un cambio porcentual del precio.",
        "Si una pequeña subida reduce mucho las reservas, la demanda es elástica; si cambia poco, es inelástica.",
        "Depende de sustitutos, necesidad y tiempo disponible; no todos los productos reaccionan igual."
      ]
    },
    {
      id: "s11-biomas2-gaspar-bienes-publicos",
      pregunta: "¿Por qué el puente de la aldea necesita aportes de todos?",
      lineas: [
        "Un bien público es no excluible y no rival: es difícil impedir su uso y que una persona lo use no reduce necesariamente el de otra.",
        "La defensa colectiva o el alumbrado de una vía pueden beneficiar a muchas personas al mismo tiempo.",
        "Los bienes públicos pueden requerir financiación colectiva porque el mercado puede ofrecer menos de lo socialmente necesario."
      ]
    },
    {
      id: "s11-biomas2-gaspar-aranceles-comercio",
      pregunta: "¿Qué pasa si el reino cobra un impuesto a los productos que llegan de fuera?",
      lineas: [
        "Un arancel es un impuesto aplicado a bienes importados y puede elevar su precio dentro del país.",
        "Puede proteger temporalmente a ciertos productores locales, pero también encarecer insumos y productos para consumidores.",
        "Analiza ganadores, costos y efectos sobre el comercio; no supongas que todos los sectores se benefician."
      ]
    },
    {
      id: "s11-biomas2-gaspar-desigualdad-indicadores",
      pregunta: "¿Cómo descubre Gaspar si la riqueza está repartida de forma desigual?",
      lineas: [
        "La desigualdad económica describe cómo se distribuyen ingresos o riqueza entre personas y hogares.",
        "Un PIB alto puede coexistir con grandes diferencias si los beneficios se concentran en pocos grupos.",
        "Compara varios indicadores y distingue crecimiento económico de distribución del ingreso y reducción de pobreza."
      ]
    }
  ],
  sepulturero: [
    {
      id: "s11-biomas2-sepulturero-humanistico",
      pregunta: "¿Qué hace diferente a un texto humanístico de un aviso del mercado?",
      lineas: [
        "Un texto humanístico reflexiona sobre el ser humano, la cultura, la sociedad y las formas de interpretar la realidad.",
        "Puede exponer ideas y defender una postura, usando conceptos abstractos y referencias culturales.",
        "Identifica tema, propósito y argumentos; no lo clasifiques solo por palabras difíciles."
      ]
    },
    {
      id: "s11-biomas2-sepulturero-narrador",
      pregunta: "¿Quién cuenta la historia cuando el héroe no puede verlo todo?",
      lineas: [
        "El narrador es la voz que relata; puede participar en la historia o contarla desde fuera.",
        "Un narrador protagonista cuenta su propia experiencia, mientras uno omnisciente conoce pensamientos y hechos de varios personajes.",
        "Distingue autor de narrador: el narrador es una figura construida dentro del texto."
      ]
    },
    {
      id: "s11-biomas2-sepulturero-filosofia-socrates",
      pregunta: "¿Por qué Sócrates hacía tantas preguntas en lugar de dar respuestas?",
      lineas: [
        "El método socrático usa preguntas y diálogo para examinar ideas, descubrir contradicciones y aclarar conceptos.",
        "En vez de aceptar que un guerrero es justo, Sócrates preguntaría qué significa justicia y qué razones sostienen esa definición.",
        "Una pregunta crítica no busca humillar: ayuda a revisar supuestos y construir argumentos mejor fundamentados."
      ]
    },
    {
      id: "s11-biomas2-sepulturero-platon-caverna",
      pregunta: "¿Qué enseñan las sombras de la cueva de Platón?",
      lineas: [
        "En la alegoría de la caverna, Platón presenta prisioneros que confunden sombras con la realidad completa.",
        "La historia invita a pensar en la diferencia entre apariencia, conocimiento y educación.",
        "Al interpretar una alegoría, relaciona sus imágenes con la idea filosófica que representan y justifica la lectura."
      ]
    }
  ],
  sargento: [
    {
      id: "s11-biomas2-sargento-mru-mruv",
      pregunta: "¿Cómo distingue el Sargento una patrulla que acelera de otra que marcha constante?",
      lineas: [
        "En el movimiento rectilíneo uniforme, la velocidad permanece constante y la aceleración es cero.",
        "En el movimiento rectilíneo uniformemente variado, la aceleración es constante y la velocidad cambia con el tiempo.",
        "En una gráfica posición-tiempo la pendiente representa velocidad; en velocidad-tiempo representa aceleración."
      ]
    },
    {
      id: "s11-biomas2-sargento-caida-libre",
      pregunta: "¿Por qué una flecha que cae gana rapidez?",
      lineas: [
        "En caída libre ideal, la gravedad produce una aceleración aproximadamente constante hacia abajo si se desprecia el aire.",
        "Cerca de la superficie terrestre, esa aceleración tiene magnitud aproximada de 9,8 m/s².",
        "La masa no cambia la aceleración de caída ideal; la resistencia del aire puede modificar el movimiento real."
      ]
    },
    {
      id: "s11-biomas2-sargento-diagrama-cuerpo-libre",
      pregunta: "¿Cómo descubre el Sargento qué fuerzas actúan sobre un escudo?",
      lineas: [
        "Un diagrama de cuerpo libre representa el objeto aislado y dibuja todas las fuerzas externas que actúan sobre él.",
        "En un escudo quieto pueden actuar peso hacia abajo, fuerza normal hacia arriba y otras fuerzas de contacto.",
        "No dibujes fuerzas que el objeto ejerce sobre otros: muestra solo las que actúan sobre el cuerpo analizado."
      ]
    },
    {
      id: "s11-biomas2-sargento-proyectil",
      pregunta: "¿Por qué una flecha avanza y cae al mismo tiempo?",
      lineas: [
        "En un lanzamiento parabólico ideal, el movimiento horizontal mantiene velocidad constante y el vertical cambia por la gravedad.",
        "La combinación de ambos movimientos produce una trayectoria parabólica si se desprecia la resistencia del aire.",
        "Analiza por separado los ejes horizontal y vertical; comparten el mismo tiempo de vuelo."
      ]
    }
  ],
  nayra: [
    {
      id: "s11-biomas2-nayra-biosfera",
      pregunta: "¿Qué lugar ocupa el bosque dentro de todos los ecosistemas del planeta?",
      lineas: [
        "La biosfera reúne las zonas de la Tierra donde existe vida y comprende todos los ecosistemas.",
        "Un bosque, una laguna y un páramo son ecosistemas distintos, pero forman parte de la misma biosfera.",
        "Distingue escala local y global: ecosistema no significa lo mismo que biosfera."
      ]
    },
    {
      id: "s11-biomas2-nayra-productividad-ecosistema",
      pregunta: "¿Por qué hay muchas plantas y menos depredadores en el bosque?",
      lineas: [
        "La productividad primaria es la rapidez con que productores incorporan energía y materia orgánica, principalmente mediante fotosíntesis.",
        "Al subir por los niveles tróficos, parte de la energía se utiliza y se disipa como calor, por eso queda menos disponible.",
        "Una pirámide de energía ayuda a explicar por qué los niveles superiores suelen sostener menos biomasa."
      ]
    },
    {
      id: "s11-biomas2-nayra-contaminacion-bioacumulacion",
      pregunta: "¿Cómo puede un contaminante quedarse dentro de un animal durante años?",
      lineas: [
        "La bioacumulación ocurre cuando una sustancia entra a un organismo más rápido de lo que puede eliminarse.",
        "Algunos contaminantes persistentes pueden acumularse en tejidos y aumentar el riesgo para el organismo.",
        "Distingue bioacumulación en un individuo de biomagnificación entre niveles tróficos."
      ]
    },
    {
      id: "s11-biomas2-nayra-erosion",
      pregunta: "¿Por qué desaparece el suelo cuando se talan los árboles de una ladera?",
      lineas: [
        "La erosión es el desgaste y transporte de suelo o roca por agua, viento, hielo u otros agentes.",
        "Las raíces ayudan a sujetar el suelo; al perder vegetación, la lluvia puede arrastrar más sedimentos.",
        "Relaciona cobertura vegetal, pendiente y lluvia para explicar el riesgo de erosión."
      ]
    }
  ],
  brakko: [
    {
      id: "s11-biomas2-brakko-ley-seno-coseno",
      pregunta: "¿Cómo calcula Brakko el largo de una viga sin formar un triángulo rectángulo?",
      lineas: [
        "La ley de senos relaciona cada lado de un triángulo con el seno de su ángulo opuesto.",
        "La ley de cosenos permite hallar un lado con dos lados y el ángulo comprendido, o hallar un ángulo.",
        "Úsalas en triángulos oblicuángulos; dibuja los datos y empareja cada lado con su ángulo opuesto."
      ]
    },
    {
      id: "s11-biomas2-brakko-polinomios-raices",
      pregunta: "¿Cómo encuentra Brakko los puntos donde una curva toca el suelo?",
      lineas: [
        "Un cero o raíz de un polinomio es un valor de x para el cual el polinomio vale cero.",
        "Resolver P(x) = 0 permite localizar intersecciones de la gráfica con el eje horizontal.",
        "Comprueba cada raíz sustituyéndola en el polinomio; una solución algebraica también debe tener sentido en el contexto."
      ]
    },
    {
      id: "s11-biomas2-brakko-transformaciones-funciones",
      pregunta: "¿Cómo mueve Brakko la gráfica de una función sin cambiar su forma?",
      lineas: [
        "Sumar una constante fuera de f(x) desplaza la gráfica verticalmente; cambiar x por x − h la desplaza horizontalmente.",
        "Por ejemplo, y = (x − 2)² mueve dos unidades a la derecha la parábola y = x².",
        "Observa qué ocurre dentro y fuera del argumento; los cambios no actúan de la misma manera."
      ]
    },
    {
      id: "s11-biomas2-brakko-solidos-area-superficial",
      pregunta: "¿Cuánto metal necesita Brakko para cubrir una torre cilíndrica?",
      lineas: [
        "El área superficial mide el total de las caras o superficies externas de un sólido.",
        "En un cilindro cerrado, el área total es 2πr² + 2πrh: dos bases y el área lateral.",
        "Distingue área, que cubre superficie, de volumen, que mide el espacio interior."
      ]
    }
  ],
  caronte: [
    {
      id: "s11-biomas2-caronte-proposiciones",
      pregunta: "¿Cómo sabe Caronte si una frase puede ser verdadera o falsa?",
      lineas: [
        "Una proposición es un enunciado declarativo al que se le puede asignar un valor de verdad.",
        "«La puerta está abierta» es una proposición; «¡abre la puerta!» es una orden y no tiene valor de verdad.",
        "Identifica enunciados antes de aplicar conectores lógicos o construir tablas de verdad."
      ]
    },
    {
      id: "s11-biomas2-caronte-conectores-logicos",
      pregunta: "¿Qué cambia cuando Caronte une dos afirmaciones con 'y' o con 'o'?",
      lineas: [
        "La conjunción p y q es verdadera si ambas proposiciones son verdaderas; la disyunción inclusiva es verdadera si al menos una lo es.",
        "La negación invierte el valor de verdad de una proposición y el condicional p → q solo es falso cuando p es verdadero y q falso.",
        "Traduce el conector y construye la tabla de verdad; no confundas el uso cotidiano de «o» con el lógico."
      ]
    },
    {
      id: "s11-biomas2-caronte-cuantificadores",
      pregunta: "¿Por qué una sola palabra como 'todos' puede cambiar un argumento?",
      lineas: [
        "El cuantificador universal afirma que una propiedad se cumple para todos los elementos; el existencial afirma que se cumple para al menos uno.",
        "«Todos los guardianes tienen escudo» se refuta con un solo guardián sin escudo; «algún guardián tiene escudo» requiere un ejemplo.",
        "Presta atención a todos, ninguno, alguno y algunos: modifican el alcance de una afirmación."
      ]
    },
    {
      id: "s11-biomas2-caronte-condicional-contrarreciproco",
      pregunta: "¿Cómo comprueba Caronte una regla sin recorrer todos los caminos?",
      lineas: [
        "Un condicional afirma que si p ocurre, entonces q; su contrarrecíproco es si no q, entonces no p.",
        "Un condicional y su contrarrecíproco son lógicamente equivalentes, aunque la conversa no siempre lo sea.",
        "No inviertas el orden sin cambiar la negación: de «si llueve, el camino se moja» no se deduce que toda humedad venga de lluvia."
      ]
    }
  ],
  mefisto: [
    {
      id: "s11-biomas2-mefisto-principio-adicion-multiplicacion",
      pregunta: "¿Cómo cuenta Mefisto las formas de llegar a su puesto de apuestas?",
      lineas: [
        "El principio de adición suma opciones mutuamente excluyentes; el principio multiplicativo multiplica elecciones sucesivas.",
        "Si puedes llegar por 3 caminos o 2 puentes alternativos, hay 5 rutas de ese tipo; si eliges camino y luego transporte, multiplicas opciones.",
        "Pregunta si las opciones son alternativas o etapas consecutivas antes de sumar o multiplicar."
      ]
    },
    {
      id: "s11-biomas2-mefisto-combinaciones-formula",
      pregunta: "¿Cuántos equipos distintos de tres aventureros puede formar Mefisto?",
      lineas: [
        "Una combinación elige r elementos de n sin importar el orden y se calcula con n! dividido entre r! y (n−r)!.",
        "Elegir a Ana, Luis y Sol produce el mismo equipo que elegirlos en otro orden.",
        "Usa combinaciones cuando el grupo importa, pero la posición de cada integrante no."
      ]
    },
    {
      id: "s11-biomas2-mefisto-probabilidad-compuesta",
      pregunta: "¿Cómo calcula Mefisto la probabilidad de ganar dos veces seguidas?",
      lineas: [
        "Para eventos independientes, la probabilidad de que ambos ocurran es el producto de sus probabilidades.",
        "Si una moneda justa se lanza dos veces, la probabilidad de obtener cara en ambas es 1/2 × 1/2 = 1/4.",
        "Comprueba independencia: si el primer resultado cambia la segunda probabilidad, no puedes multiplicar como si nada hubiera cambiado."
      ]
    },
    {
      id: "s11-biomas2-mefisto-teorema-binomial-probabilidad",
      pregunta: "¿Cómo estima Mefisto cuántos éxitos aparecerán en varios intentos?",
      lineas: [
        "En un modelo binomial hay un número fijo de ensayos independientes, dos resultados posibles y la misma probabilidad de éxito.",
        "El coeficiente binomial cuenta las formas de ubicar cierto número de éxitos entre los ensayos.",
        "Antes de usar el modelo, verifica independencia, número de ensayos fijo y probabilidad constante."
      ]
    }
  ],
  alma: [
    {
      id: "s11-biomas2-alma-sistema-digestivo",
      pregunta: "¿Cómo convierte el cuerpo la comida de la posada en nutrientes?",
      lineas: [
        "La digestión descompone los alimentos mecánica y químicamente para que sus moléculas puedan absorberse.",
        "El intestino delgado absorbe gran parte de los nutrientes; el intestino grueso recupera agua y participa en la formación de heces.",
        "Distingue digestión de absorción: descomponer el alimento no es lo mismo que pasar nutrientes a la sangre."
      ]
    },
    {
      id: "s11-biomas2-alma-sistema-endocrino",
      pregunta: "¿Cómo coordina el cuerpo sus respuestas sin enviar órdenes por los nervios?",
      lineas: [
        "El sistema endocrino utiliza hormonas liberadas a la sangre para regular procesos como crecimiento, metabolismo y reproducción.",
        "La insulina ayuda a disminuir la glucosa sanguínea al favorecer su captación y almacenamiento en distintos tejidos.",
        "Relaciona glándula, hormona y órgano diana; una hormona actúa sobre células que poseen receptores adecuados."
      ]
    },
    {
      id: "s11-biomas2-alma-inmunidad-innata-adaptativa",
      pregunta: "¿Por qué el cuerpo responde rápido a unas amenazas y recuerda otras?",
      lineas: [
        "La inmunidad innata ofrece respuestas rápidas y generales; la adaptativa reconoce antígenos específicos y puede generar memoria.",
        "Los linfocitos B producen anticuerpos y los linfocitos T participan en respuestas celulares y coordinación inmunitaria.",
        "Vacunas preparan al sistema inmune para responder; no son antibióticos y no tratan cualquier infección."
      ]
    },
    {
      id: "s11-biomas2-alma-homeostasis-glucosa",
      pregunta: "¿Cómo vuelve a equilibrarse el azúcar en la sangre después de comer?",
      lineas: [
        "La homeostasis mantiene variables internas dentro de rangos compatibles con el funcionamiento del organismo.",
        "Cuando sube la glucosa, el páncreas libera insulina; cuando baja demasiado, el glucagón favorece que aumente.",
        "Identifica estímulo, receptor, centro de control y respuesta; muchos sistemas trabajan mediante retroalimentación negativa."
      ]
    }
  ],
  valkiria: [
    {
      id: "s11-biomas2-valkiria-cantidad-movimiento",
      pregunta: "¿Por qué cuesta más detener una carreta rápida y pesada?",
      lineas: [
        "La cantidad de movimiento es el producto de la masa por la velocidad: p = mv.",
        "A mayor masa o rapidez, mayor cantidad de movimiento y mayor cambio necesario para detener el objeto.",
        "La dirección importa porque la cantidad de movimiento es vectorial."
      ]
    },
    {
      id: "s11-biomas2-valkiria-conservacion-momento",
      pregunta: "¿Qué ocurre cuando dos guerreros chocan y se empujan?",
      lineas: [
        "En un sistema aislado, la cantidad de movimiento total se conserva durante una interacción.",
        "Si dos patinadores se empujan, se separan en direcciones opuestas porque sus cambios de momento se compensan.",
        "Revisa fuerzas externas y define el sistema antes de aplicar conservación."
      ]
    },
    {
      id: "s11-biomas2-valkiria-movimiento-circular",
      pregunta: "¿Por qué una lanza giratoria cambia de dirección aunque conserve su rapidez?",
      lineas: [
        "En el movimiento circular uniforme, la rapidez puede ser constante, pero la velocidad cambia porque cambia su dirección.",
        "La aceleración centrípeta apunta al centro y tiene magnitud v²/r.",
        "No confundas rapidez constante con velocidad constante: el cambio de dirección también es aceleración."
      ]
    },
    {
      id: "s11-biomas2-valkiria-conservacion-energia",
      pregunta: "¿La energía desaparece cuando la espada golpea una armadura?",
      lineas: [
        "La energía se conserva en un sistema aislado, aunque puede transformarse entre energía cinética, térmica, sonora y deformación.",
        "Durante un choque, parte de la energía mecánica puede convertirse en calor y sonido.",
        "Distingue conservación de energía total de conservación de energía mecánica: esta última requiere condiciones adicionales."
      ]
    }
  ],
  aldric: [
    {
      id: "s11-biomas2-aldric-separacion-panama",
      pregunta: "¿Por qué Panamá dejó de formar parte de Colombia?",
      lineas: [
        "Panamá se separó de Colombia en 1903, en medio de tensiones políticas, intereses estratégicos y la importancia de construir un canal interoceánico.",
        "La Guerra de los Mil Días había debilitado al país; Estados Unidos tuvo un papel decisivo en el contexto de la separación.",
        "Analiza causas internas y externas, y evita explicarlo como resultado de un solo motivo."
      ]
    },
    {
      id: "s11-biomas2-aldric-regeneracion",
      pregunta: "¿Qué fue la Regeneración y por qué cambió el Estado colombiano?",
      lineas: [
        "La Regeneración fue un proyecto político de finales del siglo XIX asociado con Rafael Núñez y la reorganización centralista del Estado.",
        "La Constitución de 1886 fortaleció el gobierno central y reemplazó el modelo federal de la Constitución de Rionegro.",
        "Compara organización federal y centralista: identifica dónde se concentra la autoridad y qué autonomía tienen las regiones."
      ]
    },
    {
      id: "s11-biomas2-aldric-hegemonia-conservadora",
      pregunta: "¿Cómo cambió el poder político colombiano entre finales del XIX y comienzos del XX?",
      lineas: [
        "La Hegemonía Conservadora fue un periodo de predominio de gobiernos conservadores que suele situarse entre 1886 y 1930.",
        "Durante esos años se transformaron relaciones entre Estado, Iglesia, economía y regiones, mientras persistieron conflictos sociales y partidistas.",
        "Para estudiar un periodo, relaciona instituciones, actores, economía y resistencias; no lo reduzcas a una lista de presidentes."
      ]
    },
    {
      id: "s11-biomas2-aldric-reformas-siglo-xx",
      pregunta: "¿Por qué las reformas sociales generaron debates en Colombia?",
      lineas: [
        "Las reformas de las primeras décadas del siglo XX respondieron a cambios económicos, crecimiento urbano y demandas de trabajadores y campesinos.",
        "Los debates sobre tierra, derechos laborales y educación mostraban intereses distintos entre sectores sociales.",
        "Contrasta quién impulsaba una reforma, quién la apoyaba y quién podía verse afectado."
      ]
    }
  ],
  kira: [
    {
      id: "s11-biomas2-kira-caricatura-simbolos",
      pregunta: "¿Cómo descubre Kira a quién critica una caricatura del mercado?",
      lineas: [
        "Una caricatura usa exageración, símbolos, ironía y contexto para expresar una crítica sobre personas o situaciones.",
        "Una corona puede simbolizar autoridad y una bolsa rota puede representar pérdida económica, según la escena.",
        "Relaciona imagen, texto y contexto; justifica la interpretación con detalles visibles."
      ]
    },
    {
      id: "s11-biomas2-kira-publicidad-persuasion",
      pregunta: "¿Cómo intenta un mercader convencerte de comprar una espada?",
      lineas: [
        "Un texto publicitario busca persuadir y puede destacar beneficios, usar emociones o asociar el producto con prestigio.",
        "Frases como «la espada de los héroes» apelan a una imagen aspiracional, pero no prueban su calidad.",
        "Separa información verificable de recursos persuasivos y revisa qué público intenta atraer."
      ]
    },
    {
      id: "s11-biomas2-kira-sesgo-confirmacion",
      pregunta: "¿Por qué Kira no debe creer solo las pistas que confirman su sospecha?",
      lineas: [
        "El sesgo de confirmación lleva a buscar o interpretar información de manera que favorezca una creencia previa.",
        "Si Kira sospecha de un mercader, debe revisar también datos que puedan contradecir esa sospecha.",
        "Busca evidencia a favor y en contra y aplica los mismos criterios a ambas."
      ]
    },
    {
      id: "s11-biomas2-kira-hecho-opinion",
      pregunta: "¿Cómo distingue Kira un hecho de una opinión en un pergamino?",
      lineas: [
        "Un hecho puede comprobarse con evidencia; una opinión expresa una valoración o interpretación.",
        "«La muralla mide 20 metros» puede verificarse; «es la muralla más hermosa» depende de criterios y gustos.",
        "Una opinión puede apoyarse en argumentos, pero no se convierte en hecho por estar escrita con seguridad."
      ]
    }
  ],
  thorgar: [
    {
      id: "s11-biomas2-thorgar-primera-ley-termodinamica",
      pregunta: "¿Qué ocurre con la energía cuando Thorgar calienta una olla cerrada?",
      lineas: [
        "La primera ley de la termodinámica expresa conservación de energía: el cambio de energía interna depende del calor y del trabajo.",
        "Si entra calor a un gas y este realiza trabajo al expandirse, parte de la energía transferida aumenta su energía interna.",
        "Define el sistema y la convención de signos antes de calcular; calor y trabajo son transferencias de energía."
      ]
    },
    {
      id: "s11-biomas2-thorgar-procesos-gas",
      pregunta: "¿Qué diferencia hay entre comprimir un gas a temperatura constante y calentarlo en un recipiente rígido?",
      lineas: [
        "En un proceso isotérmico la temperatura permanece constante; en uno isocórico el volumen no cambia.",
        "En un recipiente rígido, aumentar la temperatura de un gas suele aumentar su presión si la cantidad permanece fija.",
        "Identifica qué magnitud permanece constante antes de usar una ley de los gases."
      ]
    },
    {
      id: "s11-biomas2-thorgar-calorimetria",
      pregunta: "¿Por qué una olla grande necesita más energía para calentarse que una cuchara?",
      lineas: [
        "El calor específico indica la energía necesaria para elevar un grado la temperatura de una unidad de masa.",
        "El calor transferido puede calcularse como Q = mcΔT cuando no hay cambio de estado.",
        "Compara masa, calor específico y cambio de temperatura; no confundas capacidad térmica con temperatura."
      ]
    },
    {
      id: "s11-biomas2-thorgar-leyes-termodinamica",
      pregunta: "¿Por qué el calor de la fogata no vuelve por sí solo a la leña?",
      lineas: [
        "La segunda ley de la termodinámica establece que los procesos espontáneos tienen una dirección asociada al aumento de entropía total.",
        "El calor fluye espontáneamente de una región caliente a otra más fría, no al contrario sin intervención externa.",
        "La energía se conserva, pero su capacidad para realizar trabajo útil puede disminuir."
      ]
    }
  ],
  vulkan: [
    {
      id: "s11-biomas2-vulkan-lewis",
      pregunta: "¿Cómo dibuja Vulkan los electrones que participan en un enlace?",
      lineas: [
        "Las estructuras de Lewis representan electrones de valencia como puntos y muestran enlaces mediante pares compartidos.",
        "En H₂O, el oxígeno forma dos enlaces covalentes con hidrógeno y conserva dos pares de electrones no compartidos.",
        "Cuenta electrones de valencia y revisa que la estructura respete las reglas de estabilidad aplicables."
      ]
    },
    {
      id: "s11-biomas2-vulkan-polaridad",
      pregunta: "¿Por qué algunas moléculas atraen más el agua que otras?",
      lineas: [
        "Un enlace covalente es polar cuando los electrones se comparten de forma desigual por diferencias de electronegatividad.",
        "La polaridad de una molécula depende también de su geometría: los dipolos pueden sumarse o cancelarse.",
        "No concluyas que toda molécula con enlaces polares es polar; revisa la forma molecular."
      ]
    },
    {
      id: "s11-biomas2-vulkan-geometria-molecular",
      pregunta: "¿Por qué una molécula puede tener forma de V y no ser una línea recta?",
      lineas: [
        "La geometría molecular depende de la repulsión entre pares de electrones alrededor del átomo central.",
        "El agua tiene geometría angular porque el oxígeno posee dos pares enlazantes y dos pares libres.",
        "Distingue geometría electrónica de geometría molecular: los pares libres también ocupan espacio y modifican los ángulos."
      ]
    },
    {
      id: "s11-biomas2-vulkan-funciones-organicas",
      pregunta: "¿Cómo reconoce Vulkan alcoholes, aldehídos y ácidos en una fórmula?",
      lineas: [
        "Los alcoholes contienen el grupo hidroxilo –OH; los aldehídos tienen el grupo –CHO y los ácidos carboxílicos, –COOH.",
        "Estos grupos funcionales influyen en propiedades y reacciones de los compuestos orgánicos.",
        "Localiza el grupo característico antes de nombrar la molécula; no confundas alcohol con ácido carboxílico."
      ]
    }
  ]
};
