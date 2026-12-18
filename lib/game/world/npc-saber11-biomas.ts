// Séptima capa de enseñanza de El Dorado: microlecciones breves para TODOS los NPC.
// Cada conversación une el oficio del personaje con un concepto curricular y una transferencia.
// Tres líneas por tema: idea central, ejemplo situado y clave para recordar.
// Se mantienen los IDs de las capas anteriores; esta capa solo agrega IDs nuevos.

type NpcTopicBioma = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_BIOMAS: Record<string, NpcTopicBioma[]> = {
  sabio: [
    {
      id: "s11-biomas-sabio-modelos-cientificos",
      pregunta: "¿Cómo decide el archivo si una explicación científica sirve?",
      lineas: [
        "Un modelo científico representa una parte de la realidad para explicar o predecir; no es una copia perfecta del mundo.",
        "Para anticipar una inundación, relaciona lluvia, pendiente del terreno y capacidad del suelo para absorber agua.",
        "Un modelo se contrasta con datos y se ajusta cuando las observaciones no coinciden con sus predicciones."
      ]
    },
    {
      id: "s11-biomas-sabio-unidades-medicion",
      pregunta: "¿Por qué dos escribas pueden medir lo mismo y escribir números distintos?",
      lineas: [
        "Toda medición necesita una unidad: 2 kilómetros y 2 metros son números iguales, pero distancias muy distintas.",
        "Antes de comparar registros, convierte las cantidades a la misma unidad y revisa la escala del instrumento.",
        "Recuerda: magnitud, número y unidad forman la medida; nunca compares solo el número."
      ]
    },
    {
      id: "s11-biomas-sabio-ciencia-evidencia",
      pregunta: "¿Cómo separo una pista verdadera de un rumor de la niebla?",
      lineas: [
        "Una afirmación científica necesita evidencia verificable; que muchas personas la repitan no la vuelve verdadera.",
        "Compara observaciones, método, fecha y fuente, y busca si otra investigación independiente obtiene resultados parecidos.",
        "Distingue dato, interpretación e hipótesis: describir lo observado no es todavía explicar por qué ocurrió."
      ]
    }
  ],
  cacique: [
    {
      id: "s11-biomas-cacique-bogotazo",
      pregunta: "¿Qué fue el Bogotazo y por qué todavía se recuerda?",
      lineas: [
        "En la historia real de Colombia, el 9 de abril de 1948 asesinaron en Bogotá al líder liberal Jorge Eliécer Gaitán; la noticia desató disturbios conocidos como el Bogotazo.",
        "Imagina que la muerte de un líder muy popular sacude Guatavita y la indignación se extiende por otras aldeas. Es una comparación del juego: el Bogotazo ocurrió en Colombia, no en nuestro reino.",
        "Quédate con la secuencia: asesinato de Gaitán, estallido social y una crisis política que se conectó con una violencia que ya venía creciendo. No fue el único origen de toda La Violencia."
      ]
    },
    {
      id: "s11-biomas-cacique-guerra-mil-dias",
      pregunta: "¿Por qué una disputa entre partidos puede terminar debilitando todo un reino?",
      lineas: [
        "La Guerra de los Mil Días fue una guerra civil colombiana entre 1899 y 1902, relacionada con tensiones entre liberales y conservadores.",
        "Como en una disputa por el gobierno de Guatavita, la confrontación afectó la vida cotidiana, la economía y la estabilidad del Estado.",
        "Para analizarla, identifica actores, causas políticas y económicas, consecuencias y quién cuenta cada versión."
      ]
    },
    {
      id: "s11-biomas-cacique-constitucion-1991",
      pregunta: "¿Qué cambió cuando Colombia escribió una nueva Constitución?",
      lineas: [
        "La Constitución de 1991 definió a Colombia como Estado social de derecho y reconoció su diversidad étnica y cultural.",
        "En Guatavita, sería como acordar que ninguna comunidad pierda su voz y que el poder tenga límites y responsabilidades.",
        "Recuerda: una Constitución organiza el Estado, reconoce derechos y establece mecanismos para protegerlos; no es simplemente una lista de castigos."
      ]
    }
  ],
  rosa: [
    {
      id: "s11-biomas-rosa-titulacion",
      pregunta: "¿Cómo descubre una curandera cuánto ácido hay en una pócima?",
      lineas: [
        "Una titulación permite estimar la concentración de una sustancia haciendo reaccionar un volumen conocido con otra solución de concentración conocida.",
        "La curandera añade el reactivo poco a poco hasta alcanzar el punto de equivalencia, que puede señalarse con un indicador.",
        "No confundas concentración con cantidad total: registra volumen, concentración y proporción de reacción."
      ]
    },
    {
      id: "s11-biomas-rosa-grupos-funcionales",
      pregunta: "¿Por qué dos aromas de plantas pueden tener propiedades químicas distintas?",
      lineas: [
        "En química orgánica, los grupos funcionales son conjuntos de átomos que dan propiedades características a una molécula.",
        "Alcoholes, aldehídos, cetonas y ácidos carboxílicos se distinguen por su grupo funcional, aunque todos contengan carbono.",
        "Para clasificar una molécula, busca el grupo característico; no te guíes solo por su olor o nombre común."
      ]
    },
    {
      id: "s11-biomas-rosa-enzimas",
      pregunta: "¿Por qué una pócima natural puede dejar de actuar si se calienta demasiado?",
      lineas: [
        "Las enzimas son proteínas que aceleran reacciones específicas sin consumirse en ellas.",
        "Una temperatura o un pH extremos pueden alterar su forma y dificultar que se una al sustrato.",
        "Recuerda: la enzima facilita la reacción, pero no cambia qué productos permite la reacción ni se gasta como ingrediente."
      ]
    }
  ],
  yuma: [
    {
      id: "s11-biomas-yuma-capacidad-carga",
      pregunta: "¿Puede el bosque alimentar una manada que crece sin límite?",
      lineas: [
        "La capacidad de carga es el tamaño de población que un ambiente puede sostener con sus recursos durante cierto tiempo.",
        "Si aumentan demasiado los venados, puede faltar alimento y crecer la competencia por agua y refugio.",
        "Una población no crece para siempre: alimento, espacio, enfermedades y depredadores limitan su tamaño."
      ]
    },
    {
      id: "s11-biomas-yuma-corredores-biologicos",
      pregunta: "¿Por qué no conviene cerrar todos los caminos entre dos bosques?",
      lineas: [
        "Un corredor biológico conecta hábitats separados y facilita el movimiento de organismos y el intercambio genético.",
        "Si una carretera aísla dos grupos de felinos, puede reducir sus encuentros y aumentar el riesgo de endogamia.",
        "Conservar no es proteger solo un punto del mapa: también importa mantener conectados los ecosistemas."
      ]
    },
    {
      id: "s11-biomas-yuma-bioindicadores",
      pregunta: "¿Cómo sabe una cazadora si el agua está enfermando al bosque?",
      lineas: [
        "Un bioindicador es un organismo cuya presencia, ausencia o estado aporta pistas sobre las condiciones ambientales.",
        "La disminución de ciertas especies sensibles en una quebrada puede alertar sobre contaminación o cambios del hábitat.",
        "Un indicador no cuenta toda la historia: compara varias especies y mediciones antes de concluir."
      ]
    }
  ],
  chia: [
    {
      id: "s11-biomas-chia-factorizacion",
      pregunta: "¿Cómo encuentra Chía dos piezas que forman una expresión algebraica?",
      lineas: [
        "Factorizar es reescribir una expresión como producto de factores; es el proceso inverso de desarrollar paréntesis.",
        "Por ejemplo, x² + 5x + 6 se convierte en (x + 2)(x + 3), porque al multiplicar recuperas la expresión inicial.",
        "Comprueba siempre expandiendo el resultado: si no obtienes la expresión original, hay un error."
      ]
    },
    {
      id: "s11-biomas-chia-funcion-cuadratica",
      pregunta: "¿Por qué la trayectoria de una piedra puede dibujar una parábola?",
      lineas: [
        "Una función cuadrática tiene la forma y = ax² + bx + c y su gráfica es una parábola.",
        "En un lanzamiento ideal, la altura cambia con el tiempo de forma cuadrática porque la gravedad produce aceleración constante.",
        "Identifica vértice, raíces y concavidad para interpretar el punto más alto y cuándo el objeto vuelve al suelo."
      ]
    },
    {
      id: "s11-biomas-chia-trigonometria",
      pregunta: "¿Cómo calcula Chía la altura del campanario sin subirlo?",
      lineas: [
        "En un triángulo rectángulo, seno, coseno y tangente relacionan un ángulo con las longitudes de sus lados.",
        "La tangente del ángulo de elevación es altura dividida por distancia horizontal, si el terreno está al mismo nivel.",
        "Dibuja el triángulo, identifica el ángulo y el lado que conoces antes de escoger la razón trigonométrica."
      ]
    }
  ],
  iraca: [
    {
      id: "s11-biomas-iraca-ciclo-hidrologico",
      pregunta: "¿A dónde viaja el agua que desaparece de la laguna?",
      lineas: [
        "En el ciclo del agua, la evaporación y la transpiración llevan agua a la atmósfera; luego puede condensarse y precipitar.",
        "Parte de la lluvia se infiltra y alimenta aguas subterráneas; otra parte escurre hacia quebradas y ríos.",
        "El agua no desaparece: cambia de lugar y estado. Sigue la ruta entre atmósfera, superficie y subsuelo."
      ]
    },
    {
      id: "s11-biomas-iraca-eutrofizacion",
      pregunta: "¿Por qué una laguna llena de nutrientes puede terminar con menos peces?",
      lineas: [
        "La eutrofización ocurre cuando entran demasiados nutrientes, especialmente nitrógeno y fósforo, y proliferan algas.",
        "Al morir las algas, los descomponedores consumen oxígeno durante su descomposición; los peces pueden quedarse sin suficiente oxígeno disuelto.",
        "Más nutrientes no siempre significan más vida: observa oxígeno, algas y origen de los vertimientos."
      ]
    },
    {
      id: "s11-biomas-iraca-tratamiento-agua",
      pregunta: "¿Cómo limpia Iraca el agua antes de devolverla al río?",
      lineas: [
        "La sedimentación deja que partículas suspendidas se depositen; la filtración retiene partículas al pasar el agua por un material poroso.",
        "La desinfección reduce microorganismos que pueden causar enfermedades; cada etapa cumple una función distinta.",
        "Agua transparente no significa agua potable: también deben controlarse microorganismos y sustancias disueltas."
      ]
    }
  ],
  tomas: [
    {
      id: "s11-biomas-tomas-sesgo-investigacion",
      pregunta: "¿Cómo evita Tomás que su investigación favorezca a sus amigos?",
      lineas: [
        "Un sesgo de selección aparece cuando la forma de escoger participantes favorece ciertos resultados o deja grupos por fuera.",
        "Si Tomás encuesta solo a exploradores expertos, no puede afirmar que todos los aldeanos conocen las ruinas igual.",
        "Define primero la población y usa una selección que la represente; muchas respuestas no corrigen una muestra sesgada."
      ]
    },
    {
      id: "s11-biomas-tomas-control-experimental",
      pregunta: "¿Para qué sirve un grupo de comparación en un experimento?",
      lineas: [
        "Un grupo de control permite comparar qué ocurre sin aplicar el tratamiento que se quiere evaluar.",
        "Para probar un fertilizante, Tomás compara plantas similares con y sin fertilizante, manteniendo iguales las demás condiciones.",
        "Cambia una variable independiente, mide la dependiente y controla factores que podrían explicar el resultado."
      ]
    },
    {
      id: "s11-biomas-tomas-fosiles-tiempo",
      pregunta: "¿Cómo sabe Tomás qué ruina o fósil es más antiguo?",
      lineas: [
        "La estratigrafía estudia las capas de roca; en secuencias no alteradas, las capas inferiores suelen ser más antiguas que las superiores.",
        "Un fósil dentro de una capa ayuda a relacionar organismos y periodos geológicos, pero hay que revisar si hubo pliegues o fallas.",
        "La posición de una capa aporta evidencia relativa; no equivale por sí sola a una fecha exacta."
      ]
    }
  ],
  efrain: [
    {
      id: "s11-biomas-efrain-replicacion-adn",
      pregunta: "¿Cómo copia Efraín las instrucciones antes de que nazca una nueva célula?",
      lineas: [
        "Antes de dividirse, una célula replica su ADN para que las células hijas reciban la información genética.",
        "Cada molécula nueva conserva una hebra original y forma otra complementaria: por eso la replicación es semiconservativa.",
        "Recuerda que replicar ADN no es lo mismo que transcribirlo a ARN ni traducir ARN a proteína."
      ]
    },
    {
      id: "s11-biomas-efrain-mutaciones",
      pregunta: "¿Toda letra cambiada en el pergamino del ADN causa una enfermedad?",
      lineas: [
        "Una mutación es un cambio en la secuencia del ADN; puede no tener efecto, ser perjudicial o aportar una variante útil.",
        "Su consecuencia depende del lugar, del tipo de cambio y de cómo afecte la función de un gen o su regulación.",
        "No toda mutación se hereda: para transmitirse a la descendencia debe estar en células que originan gametos."
      ]
    },
    {
      id: "s11-biomas-efrain-biotecnologia",
      pregunta: "¿Cómo puede una planta recibir una característica de otro organismo?",
      lineas: [
        "La ingeniería genética modifica el material genético para introducir, eliminar o cambiar características de un organismo.",
        "Un cultivo transgénico puede recibir un gen que le otorgue una característica concreta, como resistencia a ciertos insectos.",
        "Evalúa beneficios, riesgos y evidencia ambiental y social; la tecnología no es buena o mala por su nombre."
      ]
    }
  ],
  guardiana: [
    {
      id: "s11-biomas-guardiana-restauracion",
      pregunta: "¿Cómo se recupera un bosque después de que la niebla lo arrasa?",
      lineas: [
        "La restauración ecológica busca recuperar funciones, estructura y biodiversidad de un ecosistema degradado.",
        "Puede requerir proteger el suelo, controlar especies invasoras y permitir que regresen plantas nativas y animales dispersores.",
        "Plantar árboles no basta: revisa supervivencia, diversidad, agua y recuperación de las relaciones ecológicas."
      ]
    },
    {
      id: "s11-biomas-guardiana-carbono",
      pregunta: "¿Qué tiene que ver talar árboles con el clima de todo el reino?",
      lineas: [
        "Los árboles capturan dióxido de carbono mediante fotosíntesis y almacenan parte del carbono en madera y suelo.",
        "La deforestación libera carbono almacenado y reduce la capacidad futura del ecosistema para retirarlo de la atmósfera.",
        "Relaciona fuente, sumidero y balance de carbono: el clima depende del intercambio entre atmósfera, seres vivos y territorio."
      ]
    },
    {
      id: "s11-biomas-guardiana-conservacion",
      pregunta: "¿Por qué proteger una sola especie no siempre salva el bosque?",
      lineas: [
        "La conservación de la biodiversidad protege especies, diversidad genética y ecosistemas, además de las relaciones que los sostienen.",
        "Si desaparecen polinizadores, dispersores o descomponedores, otras especies pueden perder alimento o formas de reproducirse.",
        "Piensa en redes: proteger el hábitat y sus procesos suele ser tan importante como proteger una especie emblemática."
      ]
    }
  ],
  luz: [
    {
      id: "s11-biomas-luz-espejos",
      pregunta: "¿Por qué el espejo de la torre devuelve una imagen?",
      lineas: [
        "La reflexión ocurre cuando la luz rebota en una superficie; en una superficie lisa, el ángulo de incidencia iguala al de reflexión.",
        "Un espejo plano forma una imagen virtual, derecha y del mismo tamaño, aparentemente detrás del espejo.",
        "Dibuja la normal a la superficie y mide los ángulos desde ella, no desde el espejo."
      ]
    },
    {
      id: "s11-biomas-luz-lentes",
      pregunta: "¿Cómo logra una lente acercar las letras de un pergamino?",
      lineas: [
        "La refracción cambia la dirección de la luz al pasar entre medios con distinto índice de refracción.",
        "Una lente convergente puede formar imágenes aumentadas si el objeto está entre la lente y su foco.",
        "La imagen depende de la distancia del objeto y de la distancia focal; no todas las lentes agrandan."
      ]
    },
    {
      id: "s11-biomas-luz-efecto-doppler",
      pregunta: "¿Por qué el sonido de una campana cambia cuando se acerca un jinete?",
      lineas: [
        "El efecto Doppler es el cambio de frecuencia observada cuando hay movimiento relativo entre la fuente y quien recibe la onda.",
        "Si una campana se acerca, sus frentes de onda llegan más juntos y se oye una frecuencia mayor; al alejarse, menor.",
        "Distingue la frecuencia emitida de la percibida: la fuente no tiene que cambiar su sonido."
      ]
    }
  ],
  bruja: [
    {
      id: "s11-biomas-bruja-modal-verbs",
      pregunta: "How can I give advice without sounding like a royal command?",
      lineas: [
        "Modal verbs express ability, advice, obligation or possibility: can, should, must and might have different meanings.",
        "You should check the map means it is good advice; you must check the map expresses a stronger obligation.",
        "Choose the modal according to the speaker's intention, not because two words look similar in Spanish."
      ]
    },
    {
      id: "s11-biomas-bruja-passive-voice",
      pregunta: "How do I describe a spell when the person who cast it is unknown?",
      lineas: [
        "The passive voice focuses on the action or receiver: be + past participle, as in The gate was opened.",
        "Use it when the actor is unknown, unimportant or less relevant than what happened to the object.",
        "Keep the tense in the verb be: is guarded, was guarded, will be guarded."
      ]
    },
    {
      id: "s11-biomas-bruja-everyday-vocabulary",
      pregunta: "How can I understand a traveller's message about the village?",
      lineas: [
        "Use context to connect everyday vocabulary with a situation: directions, transport, weather, food and daily routines.",
        "Turn left at the bridge gives a direction; It is cloudy describes the weather; I take the bus describes transport.",
        "Read the whole message before choosing a meaning; nearby words often reveal the correct option."
      ]
    }
  ],
  ramiro: [
    {
      id: "s11-biomas-ramiro-pascal",
      pregunta: "¿Cómo levanta una prensa hidráulica una carreta con un empujón pequeño?",
      lineas: [
        "El principio de Pascal indica que un cambio de presión aplicado a un fluido encerrado se transmite en todas direcciones.",
        "En una prensa, una fuerza pequeña sobre un pistón de área pequeña puede producir una fuerza mayor en un pistón de área grande.",
        "La fuerza aumenta con el área, pero el pistón grande se desplaza menos: no se crea energía gratis."
      ]
    },
    {
      id: "s11-biomas-ramiro-densidad-flotacion",
      pregunta: "¿Por qué una barca cargada flota, pero una piedra pequeña puede hundirse?",
      lineas: [
        "La densidad es masa dividida entre volumen; un objeto flota si puede desplazar suficiente fluido para equilibrar su peso.",
        "La forma hueca de la barca aumenta el volumen total y reduce su densidad promedio, aunque esté hecha de madera y metal.",
        "No basta con mirar el material: importa la densidad promedio del objeto y el empuje del líquido."
      ]
    },
    {
      id: "s11-biomas-ramiro-conversion-velocidad",
      pregunta: "¿Cómo calcula Ramiro cuánto tardará la barca en llegar al puerto?",
      lineas: [
        "La rapidez media es distancia recorrida dividida entre tiempo empleado; la velocidad también incluye dirección.",
        "Si la barca recorre 12 kilómetros en 2 horas, su rapidez media es 6 kilómetros por hora.",
        "Usa unidades compatibles y recuerda que una rapidez media no significa que el movimiento haya sido constante."
      ]
    }
  ],
  posadera: [
    {
      id: "s11-biomas-posadera-desempleo",
      pregunta: "¿Por qué no toda persona que no trabaja aparece como desempleada?",
      lineas: [
        "Para clasificarse como desempleada, una persona suele estar sin empleo, disponible y buscando trabajo activamente.",
        "Quien estudia y no busca empleo puede estar fuera de la fuerza laboral, aunque tampoco tenga trabajo remunerado.",
        "Al leer una tasa, identifica población de referencia, periodo y definición; no confundas desempleo con inactividad."
      ]
    },
    {
      id: "s11-biomas-posadera-presupuesto",
      pregunta: "¿Cómo evita Doña Pacha quedarse sin monedas antes del invierno?",
      lineas: [
        "Un presupuesto organiza ingresos y gastos durante un periodo para anticipar si alcanza el dinero disponible.",
        "Si la posada recibe 100 monedas y gasta 80, el saldo es 20; un gasto inesperado puede reducirlo.",
        "Separa gastos fijos y variables, calcula el saldo y guarda un margen para imprevistos."
      ]
    },
    {
      id: "s11-biomas-posadera-puntos-porcentuales",
      pregunta: "¿Subir cinco puntos es lo mismo que subir cinco por ciento?",
      lineas: [
        "Un cambio de 20 % a 25 % equivale a 5 puntos porcentuales, pero el aumento relativo es 25 %.",
        "Los puntos porcentuales restan tasas; el cambio porcentual compara el aumento con el valor inicial.",
        "Antes de calcular, pregunta si comparas dos tasas o el crecimiento de una cantidad."
      ]
    }
  ],
  tadeo: [
    {
      id: "s11-biomas-tadeo-cuartiles",
      pregunta: "¿Cómo divide Tadeo a los viajeros según cuánto caminaron?",
      lineas: [
        "Los cuartiles dividen datos ordenados en cuatro partes; Q1, Q2 y Q3 marcan posiciones de la distribución.",
        "Q2 es la mediana: deja aproximadamente la mitad de los datos por debajo y la otra mitad por encima.",
        "Ordena los datos antes de calcular; los cuartiles describen posiciones, no valores igualmente espaciados."
      ]
    },
    {
      id: "s11-biomas-tadeo-series-tiempo",
      pregunta: "¿Cómo sabe Tadeo si las visitas al templo aumentan con las estaciones?",
      lineas: [
        "Una serie de tiempo registra una variable en distintos momentos para observar tendencia, ciclos o cambios.",
        "Compara las visitas por mes durante varios años; un solo mes no basta para afirmar que existe una tendencia.",
        "Revisa escala, periodo y posibles eventos externos antes de atribuir la variación a una causa."
      ]
    },
    {
      id: "s11-biomas-tadeo-normal-distribution",
      pregunta: "¿Por qué muchas medidas de los viajeros se agrupan cerca de un promedio?",
      lineas: [
        "Una distribución normal tiene forma de campana, es simétrica y concentra más observaciones cerca de la media.",
        "En una distribución normal ideal, aproximadamente 68 % de los valores queda a una desviación estándar de la media.",
        "No supongas que todos los datos son normales: revisa primero la forma de la distribución."
      ]
    }
  ],
  kale: [
    {
      id: "s11-biomas-kale-climas-colombia",
      pregunta: "¿Por qué cambia el clima cuando subimos desde el desierto hasta el páramo?",
      lineas: [
        "La altitud influye en la temperatura: en general, al subir en la montaña el aire se enfría.",
        "Por eso Colombia presenta pisos térmicos y ecosistemas distintos a diferentes alturas, incluso cerca del ecuador.",
        "Distingue clima de tiempo atmosférico: el tiempo cambia día a día; el clima resume patrones de largo plazo."
      ]
    },
    {
      id: "s11-biomas-kale-escala-mapa",
      pregunta: "¿Cómo calcula Kale la distancia real usando un mapa pequeño?",
      lineas: [
        "La escala relaciona una distancia dibujada con la distancia real; puede expresarse como razón o barra gráfica.",
        "Si 1 centímetro representa 5 kilómetros, 3 centímetros en el mapa representan 15 kilómetros en el territorio.",
        "Mantén las unidades consistentes y revisa si la escala cambia antes de medir."
      ]
    },
    {
      id: "s11-biomas-kale-urbanizacion",
      pregunta: "¿Qué ocurre cuando muchas familias se mudan del campo a la ciudad?",
      lineas: [
        "La urbanización es el crecimiento de la población que vive en zonas urbanas y la expansión de esas áreas.",
        "Puede aumentar el acceso a servicios y empleo, pero también presionar vivienda, transporte, agua y suelo.",
        "Analiza causas y consecuencias para distintos grupos; el mismo cambio territorial no afecta a todos igual."
      ]
    }
  ],
  gaspar: [
    {
      id: "s11-biomas-gaspar-externalidades",
      pregunta: "¿Quién paga el humo que deja una fábrica junto al mercado?",
      lineas: [
        "Una externalidad ocurre cuando una actividad afecta a terceros y ese efecto no queda reflejado completamente en su precio.",
        "Si una fábrica contamina el río, la comunidad asume costos de salud y limpieza aunque no compre sus productos.",
        "Identifica quién obtiene el beneficio, quién soporta el costo y qué medidas podrían corregir el daño."
      ]
    },
    {
      id: "s11-biomas-gaspar-inflacion",
      pregunta: "¿Por qué las mismas monedas compran menos pan en el mercado?",
      lineas: [
        "La inflación es el aumento sostenido del nivel general de precios; reduce el poder adquisitivo si los ingresos no crecen igual.",
        "Si muchos productos suben de precio, una bolsa de monedas compra menos bienes que antes.",
        "No confundas inflación con el aumento aislado de un solo producto: observa el conjunto de precios durante un periodo."
      ]
    },
    {
      id: "s11-biomas-gaspar-movimientos-sociales",
      pregunta: "¿Cómo logra una comunidad que el consejo escuche una petición?",
      lineas: [
        "Los movimientos sociales reúnen personas que buscan cambios o defienden intereses mediante acciones colectivas.",
        "Una comunidad puede organizar reuniones, marchas, campañas o peticiones para visibilizar un problema.",
        "Analiza sus demandas, actores, formas de participación y respuestas institucionales sin asumir que todos sus integrantes piensan igual."
      ]
    }
  ],
  sepulturero: [
    {
      id: "s11-biomas-sepulturero-figuras-literarias",
      pregunta: "¿Por qué un poeta dice que la niebla tiene dientes?",
      lineas: [
        "Una metáfora traslada el significado de una palabra a otra por semejanza; no afirma que la niebla tenga dientes reales.",
        "La imagen puede sugerir que la niebla amenaza o devora el paisaje y crea un tono de peligro.",
        "Interpreta las figuras según el contexto y explica qué efecto producen, no solo cómo se llaman."
      ]
    },
    {
      id: "s11-biomas-sepulturero-generos-literarios",
      pregunta: "¿Cómo distingue Don Ezequiel una crónica de un poema?",
      lineas: [
        "La narrativa relata acontecimientos; la poesía trabaja ritmo, imágenes y lenguaje expresivo; el teatro presenta acciones mediante diálogos.",
        "Una crónica organiza hechos y puede incluir la mirada de quien narra; un poema puede sugerir emociones con metáforas.",
        "Identifica propósito, estructura y recursos del texto antes de clasificarlo por su apariencia."
      ]
    },
    {
      id: "s11-biomas-sepulturero-puntuacion",
      pregunta: "¿Por qué una pausa puede cambiar el sentido de un pergamino?",
      lineas: [
        "La puntuación organiza las ideas y marca relaciones entre oraciones; no es solo una señal para respirar.",
        "Una coma puede separar un llamado, una explicación o elementos de una lista; cambiarla puede cambiar la interpretación.",
        "Lee la oración completa y revisa qué función cumple cada signo antes de decidir dónde va."
      ]
    }
  ],
  sargento: [
    {
      id: "s11-biomas-sargento-movimiento-circular",
      pregunta: "¿Qué mantiene a un caballo girando en una curva sin seguir recto?",
      lineas: [
        "En el movimiento circular, la velocidad cambia de dirección; por eso existe aceleración centrípeta hacia el centro.",
        "La aceleración centrípeta vale v²/r: aumenta con la rapidez y disminuye si el radio de giro es mayor.",
        "La fuerza centrípeta no es una fuerza nueva: es el nombre de la fuerza neta dirigida al centro."
      ]
    },
    {
      id: "s11-biomas-sargento-vectores",
      pregunta: "¿Por qué dos patrullas que caminan en direcciones distintas no suman sus pasos como números?",
      lineas: [
        "Un vector tiene magnitud, dirección y sentido; desplazamiento, velocidad y fuerza son ejemplos de magnitudes vectoriales.",
        "Dos fuerzas perpendiculares de 3 y 4 unidades producen una resultante de 5 unidades, no de 7.",
        "Dibuja flechas y suma componentes por ejes; la dirección importa tanto como el tamaño."
      ]
    },
    {
      id: "s11-biomas-sargento-trabajo-potencia",
      pregunta: "¿Quién realiza más trabajo al mover una roca hasta la muralla?",
      lineas: [
        "El trabajo mecánico ocurre cuando una fuerza produce desplazamiento; si la fuerza es paralela al movimiento, W = F·d.",
        "La potencia mide qué tan rápido se realiza el trabajo: P = W/t.",
        "Mover la misma roca a la misma altura puede requerir un trabajo similar, pero hacerlo en menos tiempo exige más potencia."
      ]
    }
  ],
  nayra: [
    {
      id: "s11-biomas-nayra-biomagnificacion",
      pregunta: "¿Por qué una sustancia tóxica puede concentrarse más en el depredador del bosque?",
      lineas: [
        "La biomagnificación ocurre cuando ciertos contaminantes persistentes aumentan su concentración al pasar por niveles tróficos.",
        "Un depredador que consume muchas presas contaminadas puede acumular más sustancia que cada presa individual.",
        "Distingue bioacumulación dentro de un organismo de biomagnificación entre niveles de una cadena alimentaria."
      ]
    },
    {
      id: "s11-biomas-nayra-sucesion",
      pregunta: "¿Qué especies llegan primero cuando aparece suelo nuevo junto a la montaña?",
      lineas: [
        "La sucesión ecológica es el cambio gradual de las comunidades de un ecosistema a lo largo del tiempo.",
        "En una superficie sin suelo pueden llegar primero organismos pioneros; después, si se forma suelo, pueden establecerse otras plantas.",
        "La comunidad cambia según clima, suelo, perturbaciones y especies que logran colonizar el lugar."
      ]
    },
    {
      id: "s11-biomas-nayra-servicios-ecosistemicos",
      pregunta: "¿Qué obtiene la aldea de un bosque además de madera y frutos?",
      lineas: [
        "Los servicios ecosistémicos son beneficios que las personas reciben de la naturaleza, como agua limpia, polinización y regulación del clima.",
        "Un bosque puede reducir la erosión, almacenar carbono y ayudar a regular el caudal de una quebrada.",
        "Al evaluar un territorio, considera beneficios ecológicos, sociales y económicos, no solo lo que se puede vender."
      ]
    }
  ],
  brakko: [
    {
      id: "s11-biomas-brakko-sistemas-ecuaciones",
      pregunta: "¿Cómo descubre Brakko cuántas vigas y cuerdas necesita para el puente?",
      lineas: [
        "Un sistema de ecuaciones representa condiciones simultáneas; su solución satisface todas las ecuaciones a la vez.",
        "Si dos tipos de materiales cuestan distinto, una ecuación puede representar el costo y otra la cantidad total.",
        "Resuelve el sistema y comprueba la pareja en ambas ecuaciones; una respuesta que cumple solo una no sirve."
      ]
    },
    {
      id: "s11-biomas-brakko-inecuaciones",
      pregunta: "¿Cómo calcula Brakko qué peso puede soportar una pasarela?",
      lineas: [
        "Una inecuación compara cantidades mediante signos como menor que, mayor que o igual.",
        "Si la pasarela soporta como máximo 400 kilogramos, el peso total debe cumplir peso ≤ 400.",
        "Interpreta el signo dentro del contexto y recuerda que puede haber muchas soluciones válidas, no una sola."
      ]
    },
    {
      id: "s11-biomas-brakko-funciones-exponenciales",
      pregunta: "¿Por qué la niebla puede duplicarse cada noche y crecer tan rápido?",
      lineas: [
        "En un crecimiento exponencial, la cantidad se multiplica por un mismo factor en intervalos iguales.",
        "Si una colonia se duplica cada día, pasa de 10 a 20, luego a 40 y después a 80.",
        "Distingue crecimiento aditivo de multiplicativo: sumar siempre lo mismo es lineal; multiplicar por el mismo factor es exponencial."
      ]
    }
  ],
  caronte: [
    {
      id: "s11-biomas-caronte-deduccion-induccion",
      pregunta: "¿Cómo sabe Caronte si una conclusión está demostrada o solo parece probable?",
      lineas: [
        "En una deducción, si las premisas son verdaderas y el razonamiento es válido, la conclusión se sigue necesariamente.",
        "En una inducción, varias observaciones apoyan una generalización, pero no la garantizan para todos los casos.",
        "Pregunta si la conclusión es necesaria o probable; no confundas muchos ejemplos con una prueba absoluta."
      ]
    },
    {
      id: "s11-biomas-caronte-premisas",
      pregunta: "¿Qué ocurre si un argumento parte de una premisa falsa?",
      lineas: [
        "Las premisas son afirmaciones de partida y la conclusión es lo que el argumento intenta establecer.",
        "Si digo que todos los viajeros tienen mapa y concluyo que un aldeano lo tiene, la lógica depende de que la premisa sea cierta.",
        "Evalúa por separado la validez de la estructura y la verdad de las premisas."
      ]
    },
    {
      id: "s11-biomas-caronte-contradiccion",
      pregunta: "¿Cómo descubre Caronte dos afirmaciones que no pueden ser ciertas al mismo tiempo?",
      lineas: [
        "Una contradicción aparece cuando una afirmación y su negación se sostienen sobre el mismo aspecto y condiciones.",
        "Decir que la puerta está abierta y que la misma puerta no está abierta al mismo tiempo genera contradicción.",
        "Revisa sujeto, tiempo y condiciones: dos frases distintas no se contradicen si hablan de momentos diferentes."
      ]
    }
  ],
  mefisto: [
    {
      id: "s11-biomas-mefisto-permutaciones",
      pregunta: "¿Cuántas formas hay de ordenar las reliquias en una vitrina?",
      lineas: [
        "Una permutación cuenta ordenamientos en los que cambiar la posición produce un resultado distinto.",
        "Con tres reliquias distintas hay 3 × 2 × 1 = 6 órdenes posibles.",
        "Usa permutaciones cuando el orden importe; si solo eliges un grupo, normalmente necesitas combinaciones."
      ]
    },
    {
      id: "s11-biomas-mefisto-combinaciones",
      pregunta: "¿Es distinto elegir tres guardianes que decidir en qué orden entran?",
      lineas: [
        "Una combinación cuenta selecciones en las que el orden no importa.",
        "Elegir a Ana, Luis y Sol forma el mismo equipo que elegir a Sol, Ana y Luis.",
        "Antes de contar, pregunta si intercambiar posiciones crea un resultado nuevo; esa decisión determina la fórmula."
      ]
    },
    {
      id: "s11-biomas-mefisto-interes-compuesto",
      pregunta: "¿Por qué una deuda puede crecer aunque cada mes aumente solo un poco?",
      lineas: [
        "El interés compuesto se calcula sobre el capital inicial y también sobre los intereses acumulados.",
        "Si una deuda aumenta 10 % por periodo, el siguiente porcentaje se aplica al nuevo saldo, no siempre al inicial.",
        "Identifica capital, tasa y número de periodos; convierte la tasa al mismo periodo de tiempo."
      ]
    }
  ],
  alma: [
    {
      id: "s11-biomas-alma-respiracion-celular",
      pregunta: "¿Cómo obtiene energía un árbol si no puede ir a comprar comida?",
      lineas: [
        "En la respiración celular, las células degradan moléculas como la glucosa y transfieren parte de su energía al ATP.",
        "Las plantas también respiran de día y de noche; la fotosíntesis captura energía luminosa y fabrica moléculas orgánicas.",
        "Fotosíntesis y respiración no son el mismo proceso: uno almacena energía química y el otro la libera para la célula."
      ]
    },
    {
      id: "s11-biomas-alma-sistema-circulatorio",
      pregunta: "¿Cómo llega el oxígeno de la montaña hasta los músculos?",
      lineas: [
        "El sistema respiratorio incorpora oxígeno a la sangre y elimina dióxido de carbono mediante el intercambio gaseoso.",
        "El sistema circulatorio transporta oxígeno desde los pulmones hasta los tejidos y devuelve parte del dióxido de carbono.",
        "Relaciona órganos y funciones: respirar incorpora gases; la sangre los distribuye por el cuerpo."
      ]
    },
    {
      id: "s11-biomas-alma-reflejo-nervioso",
      pregunta: "¿Por qué retiras la mano del fuego antes de pensarlo?",
      lineas: [
        "Un arco reflejo produce una respuesta rápida ante un estímulo; puede coordinarse en la médula espinal antes de la percepción consciente.",
        "Un receptor detecta calor o dolor, una neurona sensitiva lleva la señal y una motora activa el músculo.",
        "Distingue respuesta refleja de decisión voluntaria: ambas usan el sistema nervioso, pero no siguen exactamente la misma ruta."
      ]
    }
  ],
  valkiria: [
    {
      id: "s11-biomas-valkiria-energia-potencial",
      pregunta: "¿Qué ocurre con la energía de una roca cuando cae desde la muralla?",
      lineas: [
        "La energía potencial gravitatoria depende de la masa, la gravedad y la altura respecto a una referencia.",
        "Al caer, parte de esa energía se transforma en energía cinética; si se desprecia el rozamiento, la energía mecánica se conserva.",
        "No desaparece la energía: cambia de forma. Con rozamiento, parte se transforma en energía térmica y sonido."
      ]
    },
    {
      id: "s11-biomas-valkiria-impulso",
      pregunta: "¿Por qué flexiono las rodillas al aterrizar de un salto?",
      lineas: [
        "El impulso es fuerza neta multiplicada por el tiempo de interacción y equivale al cambio de cantidad de movimiento.",
        "Al flexionar las rodillas, aumenta el tiempo de frenado y puede disminuir la fuerza promedio para un cambio de movimiento similar.",
        "En choques, compara cambio de momento y duración del impacto; no mires solo la fuerza máxima."
      ]
    },
    {
      id: "s11-biomas-valkiria-equilibrio-torque",
      pregunta: "¿Por qué una lanza larga ayuda a mover una puerta pesada?",
      lineas: [
        "El torque o momento de fuerza mide la capacidad de una fuerza para producir giro y depende de la fuerza y su brazo perpendicular.",
        "Aplicar la misma fuerza más lejos del eje de giro produce mayor torque.",
        "Para comparar palancas, identifica el punto de apoyo, la fuerza aplicada y la distancia perpendicular al eje."
      ]
    }
  ],
  aldric: [
    {
      id: "s11-biomas-aldric-colonia-tierras",
      pregunta: "¿Por qué las tierras se volvieron motivo de disputa durante la Colonia?",
      lineas: [
        "Durante la Colonia, la tierra y el trabajo fueron recursos centrales del poder económico y de la organización social.",
        "La concentración de tierras y distintas formas de explotación afectaron a comunidades indígenas, población esclavizada y campesinos.",
        "Analiza quién controlaba la tierra, quién trabajaba y quién recibía los beneficios; evita tratar a todos los grupos como iguales."
      ]
    },
    {
      id: "s11-biomas-aldric-independencia",
      pregunta: "¿Por qué lograr la independencia no resolvió de inmediato los problemas del nuevo país?",
      lineas: [
        "La independencia rompió el vínculo político con España, pero dejó debates sobre cómo organizar el territorio y repartir el poder.",
        "Centralistas y federalistas defendían formas distintas de gobierno; esas tensiones contribuyeron a la inestabilidad del siglo XIX.",
        "Distingue independencia de construcción del Estado: son procesos conectados, pero no significan lo mismo."
      ]
    },
    {
      id: "s11-biomas-aldric-frente-nacional",
      pregunta: "¿Por qué dos partidos acordaron turnarse el gobierno?",
      lineas: [
        "El Frente Nacional fue un acuerdo entre liberales y conservadores para alternarse la Presidencia y compartir cargos durante un periodo iniciado en 1958.",
        "Buscaba reducir la confrontación bipartidista, pero restringió la competencia de otras fuerzas políticas.",
        "Analiza al mismo tiempo el objetivo del pacto, sus resultados y los sectores que quedaron por fuera."
      ]
    }
  ],
  kira: [
    {
      id: "s11-biomas-kira-desinformacion",
      pregunta: "¿Cómo descubre Kira si un mensaje es una trampa de la niebla?",
      lineas: [
        "La desinformación difunde contenido falso o engañoso; una publicación viral no demuestra que su contenido sea cierto.",
        "Comprueba autoría, fecha, fuente original, evidencia y si otros medios independientes confirman el dato.",
        "No compartas primero y verifiques después: separa lo que afirma la publicación de lo que realmente prueba."
      ]
    },
    {
      id: "s11-biomas-kira-falacia-ad-hominem",
      pregunta: "¿Por qué insultar al mensajero no demuestra que su mensaje sea falso?",
      lineas: [
        "La falacia ad hominem ataca a la persona en vez de responder a la evidencia o al razonamiento que presenta.",
        "Decir que un explorador miente porque es antipático no refuta sus mediciones del río.",
        "Evalúa la afirmación y sus pruebas; la identidad del autor puede importar para valorar la fuente, pero no sustituye el análisis."
      ]
    },
    {
      id: "s11-biomas-kira-evidencia-argumento",
      pregunta: "¿Qué hace fuerte una acusación contra un hechicero?",
      lineas: [
        "Un argumento sólido conecta una afirmación con razones relevantes y evidencia suficiente.",
        "Una huella aislada puede ser una pista, pero comparar registros, testimonios y circunstancias permite evaluar explicaciones alternativas.",
        "No confundas una coincidencia con una prueba concluyente: pregunta qué otras causas podrían producir la misma evidencia."
      ]
    }
  ],
  thorgar: [
    {
      id: "s11-biomas-thorgar-leyes-gases",
      pregunta: "¿Qué pasa con el aire dentro de una bolsa si Thorgar lo calienta?",
      lineas: [
        "Las leyes de los gases relacionan presión, volumen y temperatura; en un gas ideal, aumentar la temperatura puede elevar la presión si el volumen no cambia.",
        "En una bolsa flexible, el volumen también puede aumentar, por eso importa qué variable se mantiene constante.",
        "Usa temperatura absoluta en kelvin y define primero si el proceso es isobárico, isocórico o isotérmico."
      ]
    },
    {
      id: "s11-biomas-thorgar-transferencia-calor",
      pregunta: "¿Cómo llega el calor de la fogata hasta las manos de Thorgar?",
      lineas: [
        "La conducción transfiere energía por contacto; la convección la transporta mediante el movimiento de un fluido; la radiación no necesita contacto.",
        "La piedra junto al fuego se calienta por conducción, el aire caliente asciende por convección y la llama emite radiación.",
        "Identifica el mecanismo dominante en cada situación; pueden actuar varios al mismo tiempo."
      ]
    },
    {
      id: "s11-biomas-thorgar-cambios-estado",
      pregunta: "¿Por qué el hielo se derrite sin que su temperatura suba durante un rato?",
      lineas: [
        "Durante un cambio de estado, una sustancia puede absorber o liberar calor latente sin variar su temperatura mientras ocurre el cambio.",
        "El hielo usa energía para pasar de sólido a líquido; esa energía cambia la organización de las partículas.",
        "Distingue calor transferido de temperatura: agregar calor no siempre significa que la temperatura aumente."
      ]
    }
  ],
  vulkan: [
    {
      id: "s11-biomas-vulkan-organica-hidrocarburos",
      pregunta: "¿Qué tienen en común el carbón de la forja y algunos combustibles?",
      lineas: [
        "Los hidrocarburos son compuestos formados por carbono e hidrógeno; pueden ser alcanos, alquenos o alquinos según sus enlaces.",
        "Los alcanos tienen enlaces simples, los alquenos al menos un doble enlace y los alquinos al menos un triple enlace.",
        "Para nombrarlos, identifica la cadena principal, el número de carbonos y el tipo y posición de los enlaces."
      ]
    },
    {
      id: "s11-biomas-vulkan-gas-ideal",
      pregunta: "¿Por qué el vapor ocupa más espacio cuando se calienta?",
      lineas: [
        "La ecuación del gas ideal es PV = nRT y relaciona presión, volumen, cantidad de gas y temperatura absoluta.",
        "Si la cantidad de gas y la presión se mantienen, al subir la temperatura en kelvin aumenta el volumen.",
        "Antes de sustituir valores, identifica las variables constantes y convierte la temperatura a kelvin."
      ]
    },
    {
      id: "s11-biomas-vulkan-rendimiento-reaccion",
      pregunta: "¿Por qué el herrero obtiene menos metal del esperado en una reacción?",
      lineas: [
        "El rendimiento porcentual compara la cantidad real de producto con la cantidad teórica que predice la estequiometría.",
        "Si el cálculo predice 100 gramos y se obtienen 80, el rendimiento es 80 %.",
        "El reactivo limitante determina el máximo teórico; pérdidas, reacciones secundarias o separación incompleta pueden reducir el rendimiento real."
      ]
    }
  ]
};
