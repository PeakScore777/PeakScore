// Tercera capa de enseñanza para El Dorado: saber de aldea, con voz de mundo.
// Los temas convierten el temario aportado en conversaciones situadas en la selva,
// la laguna, la posada, la fragua y los caminos. No modifica el banco de combate.
// El Sabio, Yuma y Cacique Guatavita quedan fuera: sus diálogos se conservan intactos.

type NpcTopicAldea = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_ALDEA: Record<string, NpcTopicAldea[]> = {
  rosa: [
    {
      id: "s11-aldea-rosa-neutralizacion",
      pregunta: "¿Cómo sé si una pócima es ácida o básica sin probarla?",
      lineas: [
        "¡Ni se te ocurra beberla para averiguarlo, criatura! Usa un **indicador ácido-base**: ciertas sustancias cambian de color según el pH. En las condiciones habituales de 25 °C, pH menor que 7 indica acidez, pH 7 neutralidad y pH mayor que 7 basicidad.",
        "Cuando un ácido reacciona con una base ocurre una **neutralización**. En el caso típico de un ácido y un hidróxido, se forman agua y una sal. En una titulación añades poco a poco una disolución de concentración conocida y observas el cambio del indicador para localizar el punto final.",
        "Truco de examen: no supongas que toda sal deja la mezcla exactamente en pH 7; eso depende de la fuerza del ácido y la base y de sus concentraciones. Lee qué sustancias reaccionan antes de predecir el resultado."
      ]
    },
    {
      id: "s11-aldea-rosa-organica",
      pregunta: "¿Qué tienen en común el aceite, el alcohol de una tintura y el aroma de una fruta?",
      lineas: [
        "En mi estante hay **compuestos orgánicos**: muchos poseen esqueletos de carbono unidos a hidrógeno y pueden llevar grupos funcionales. Los hidrocarburos contienen carbono e hidrógeno; según sus enlaces se clasifican, entre otros, en alcanos, alquenos y alquinos.",
        "El grupo funcional ayuda a reconocer la familia: los **alcoholes** tienen –OH; los **ácidos carboxílicos**, –COOH; los **aldehídos** poseen –CHO; las **cetonas**, un carbonilo dentro de la cadena; y muchos **ésteres** tienen –COO– y aromas característicos.",
        "En una pregunta no te quedes con el olor ni con el nombre común. Busca el grupo funcional en la fórmula estructural: la estructura permite clasificar el compuesto y anticipar algunas de sus propiedades."
      ]
    }
  ],
  chia: [
    {
      id: "s11-aldea-chia-conjuntos",
      pregunta: "¿Cómo cuento a los aldeanos que saben curar hierbas y también leer mapas?",
      lineas: [
        "¡Con un diagrama de Venn, aprendiz! Un **conjunto** reúne elementos con una propiedad común. La unión A ∪ B incluye a quienes están en A, en B o en ambos; la intersección A ∩ B reúne solamente a quienes pertenecen a los dos.",
        "La diferencia A − B conserva los elementos de A que no están en B, y el complemento reúne los que quedan fuera de A dentro del universo elegido. Si sumas los tamaños de dos grupos que se cruzan, cuentas dos veces a quienes están en ambos.",
        "En problemas de encuestas, dibuja primero los círculos y coloca la intersección. La fórmula es n(A ∪ B) = n(A) + n(B) − n(A ∩ B): ¡así no cobras dos veces la misma moneda!"
      ]
    },
    {
      id: "s11-aldea-chia-logica",
      pregunta: "¿Cómo descubro si una pista del acertijo puede ser verdadera?",
      lineas: [
        "Una **proposición** es un enunciado al que podemos asignar verdadero o falso. La negación cambia su valor; la conjunción (Y) solo es verdadera cuando ambas proposiciones lo son; la disyunción lógica (O) es verdadera cuando al menos una lo es.",
        "La condicional «si P, entonces Q» solo es falsa cuando P ocurre y Q no. No significa que P y Q sean siempre ciertas. Una bicondicional afirma que cada una implica a la otra.",
        "Cuando una opción use «y», «o», «no» o «si… entonces», tradúcela a la relación lógica antes de responder. En lógica, la O suele ser incluyente: pueden cumplirse las dos condiciones, salvo que el enunciado diga que son excluyentes."
      ]
    }
  ],
  iraca: [
    {
      id: "s11-aldea-iraca-carbono",
      pregunta: "¿Adónde va el carbono de los árboles cuando cae la noche?",
      lineas: [
        "El **ciclo del carbono** no se detiene al anochecer. Durante la fotosíntesis, las plantas incorporan dióxido de carbono y forman moléculas orgánicas; con la respiración, los seres vivos devuelven parte de ese carbono a la atmósfera.",
        "Cuando hojas y animales se descomponen, los descomponedores transforman la materia y liberan carbono. La combustión de madera y combustibles también lo devuelve rápidamente; una parte puede almacenarse durante mucho tiempo en suelos, sedimentos y combustibles fósiles.",
        "Si la aldea tala el bosque y quema la madera, altera las reservas y los flujos del ciclo. En una gráfica, distingue el **almacenamiento** de carbono de su **transferencia**: no son la misma cosa."
      ]
    },
    {
      id: "s11-aldea-iraca-nitrogeno",
      pregunta: "¿Por qué las plantas no pueden alimentarse directamente del nitrógeno del aire?",
      lineas: [
        "El aire contiene mucho nitrógeno molecular (N₂), pero la mayoría de las plantas no puede aprovecharlo tal cual. En la **fijación del nitrógeno**, ciertos microorganismos lo transforman en compuestos que entran al ciclo y pueden ser asimilados.",
        "Después ocurren procesos como **nitrificación**, asimilación por plantas, amonificación durante la descomposición y **desnitrificación**, que devuelve nitrógeno gaseoso a la atmósfera. Cada etapa depende de organismos y condiciones ambientales.",
        "Si un cultivo recibe fertilizante en exceso, parte del nitrógeno puede llegar a los cuerpos de agua y favorecer la eutrofización. La respuesta correcta debe relacionar el proceso con la evidencia, no afirmar que todo fertilizante se queda en el suelo."
      ]
    }
  ],
  tomas: [
    {
      id: "s11-aldea-tomas-controles",
      pregunta: "¿Cómo compruebo que una medicina funciona y no fue pura casualidad?",
      lineas: [
        "Primero comparo grupos semejantes: uno recibe el tratamiento y otro sirve de **control**. Mantengo constantes las condiciones importantes y cambio solo la variable independiente; luego mido la variable dependiente con el mismo procedimiento.",
        "La **replicación** consiste en repetir las mediciones o el experimento para comprobar si el patrón vuelve a aparecer. Cuando es posible, la asignación aleatoria ayuda a repartir otros factores entre los grupos y reducir sesgos.",
        "Si el grupo tratado y el de control recibieron además dietas distintas, no sabré qué causó el resultado. En Saber 11, identifica qué se modificó, qué se midió y qué condiciones podrían confundir la conclusión."
      ]
    },
    {
      id: "s11-aldea-tomas-medicion",
      pregunta: "¿Por qué dos escribanos pueden medir el mismo saco y obtener cifras distintas?",
      lineas: [
        "Toda medición tiene **incertidumbre**. El error aleatorio produce variaciones entre mediciones; el error sistemático desplaza los resultados de manera consistente, por ejemplo por una balanza mal calibrada.",
        "La **precisión** se relaciona con qué tan agrupadas quedan las mediciones; la exactitud, con qué tan cerca está el resultado del valor verdadero o de referencia. Repetir una medición mejora la información, pero no elimina por sí solo un instrumento mal calibrado.",
        "Antes de comparar datos, revisa unidades, escala del instrumento, número de repeticiones y posibles valores atípicos. Una conclusión seria reconoce los límites de la medición en vez de fingir certeza absoluta."
      ]
    }
  ],
  efrain: [
    {
      id: "s11-aldea-efrain-herencia",
      pregunta: "¿Por qué dos hermanos pueden heredar rasgos distintos de sus padres?",
      lineas: [
        "Cada individuo recibe versiones de genes llamadas **alelos**. Un organismo es homocigoto para un gen cuando posee dos alelos iguales y heterocigoto cuando son diferentes; el **genotipo** es la combinación heredada y el fenotipo es el rasgo observable.",
        "En un cruce sencillo Aa × Aa, cada progenitor puede aportar A o a. El cuadro de Punnett permite obtener probabilidades genotípicas de 1 AA : 2 Aa : 1 aa; bajo dominancia completa, la proporción fenotípica esperada sería 3:1.",
        "¡Ojo, escudero! Dominante no significa más común, más fuerte ni mejor. El cuadro predice probabilidades para un modelo concreto; no garantiza que una familia pequeña reproduzca exactamente la proporción."
      ]
    },
    {
      id: "s11-aldea-efrain-mutaciones",
      pregunta: "¿Todo cambio en el pergamino del ADN enferma a quien lo hereda?",
      lineas: [
        "No todo cambio causa daño. Una **mutación** altera la secuencia del ADN: puede sustituir una base, insertar otras o eliminar algunas. Si una inserción o eliminación no ocurre en múltiplos de tres dentro de una región codificante, puede cambiar el marco de lectura.",
        "El ARN mensajero se lee en grupos de tres bases llamados **codones**; cada codón especifica un aminoácido o una señal de terminación. Por eso una mutación puede no cambiar la proteína, cambiar un aminoácido o alterar profundamente su longitud.",
        "Para razonar, sigue la cadena: cambio en ADN → posible cambio en codón → posible cambio en proteína → posible efecto en el organismo. No saltes directamente de «hubo mutación» a «apareció una enfermedad»."
      ]
    }
  ],
  guardiana: [
    {
      id: "s11-aldea-guardiana-poblaciones",
      pregunta: "¿Puede crecer una manada para siempre aunque el bosque tenga comida limitada?",
      lineas: [
        "Ninguna población crece sin límite en un ambiente con recursos finitos. La **capacidad de carga** es el tamaño poblacional que un ambiente puede sostener durante cierto tiempo según alimento, agua, espacio y otras condiciones.",
        "Con recursos abundantes, una población puede crecer rápidamente; al acercarse a la capacidad de carga, la competencia y otros factores suelen frenar el crecimiento. El modelo logístico representa esa tendencia, aunque los ecosistemas reales fluctúan.",
        "En una gráfica, observa si la curva se acelera, se estabiliza o cae. No confundas capacidad de carga con un número eterno: sequías, enfermedades, migración y cambios del hábitat pueden modificarla."
      ]
    },
    {
      id: "s11-aldea-guardiana-deriva",
      pregunta: "¿Por qué una población pequeña puede cambiar aunque nadie esté intentando adaptarse?",
      lineas: [
        "La **deriva genética** cambia al azar la frecuencia de los alelos, y su efecto puede ser grande en poblaciones pequeñas. No ocurre porque una especie necesite un rasgo: es un cambio estadístico entre generaciones.",
        "El **flujo génico** mueve alelos entre poblaciones cuando individuos o gametos se desplazan y se reproducen. Las mutaciones originan variantes nuevas; la selección natural favorece, en un ambiente concreto, variantes heredables asociadas con mayor éxito reproductivo.",
        "Compara los mecanismos: selección no es lo mismo que azar, y migración no es lo mismo que mutación. Para explicar un caso evolutivo, busca qué evidencia muestra cambios heredables a través de generaciones."
      ]
    }
  ],
  luz: [
    {
      id: "s11-aldea-luz-lentes",
      pregunta: "¿Cómo logra el curandero hacer que una lente agrande las letras del libro?",
      lineas: [
        "La luz cambia de dirección al pasar entre medios: es la **refracción**. Una lente convergente, más gruesa en el centro en su forma habitual, puede reunir rayos paralelos; una divergente los separa como si procedieran de un foco virtual.",
        "La imagen depende de la forma de la lente y de la distancia del objeto. Una lupa convergente puede producir una imagen virtual, derecha y aumentada cuando el objeto está dentro de su distancia focal; en otras posiciones puede formar imágenes reales e invertidas.",
        "No elijas «la lente siempre agranda» sin mirar el montaje. Identifica si es convergente o divergente y dónde está el objeto respecto al foco."
      ]
    },
    {
      id: "s11-aldea-luz-sonido",
      pregunta: "¿Por qué mi voz retumba en el templo y parece cambiar cuando se acerca un jinete?",
      lineas: [
        "El sonido es una **onda mecánica**: necesita un medio material para propagarse. En el aire suele viajar como onda longitudinal; su frecuencia se relaciona con el tono percibido y su amplitud con la intensidad sonora.",
        "El eco aparece por reflexión del sonido en una superficie. El **efecto Doppler** es el cambio de frecuencia percibida cuando hay movimiento relativo entre la fuente y quien escucha: al acercarse, el tono percibido suele aumentar; al alejarse, disminuir.",
        "No confundas frecuencia con volumen. Un sonido más agudo tiene mayor frecuencia, mientras uno más intenso transporta más energía por unidad de tiempo y área."
      ]
    }
  ],
  bruja: [
    {
      id: "s11-aldea-bruja-past-present-perfect",
      pregunta: "How do I tell whether a spell happened in the past or still matters now?",
      lineas: [
        "Use the **Past Simple** for a finished action at a specific past time: 'The villagers found the lost key yesterday.' Common clues are YESTERDAY, LAST NIGHT and IN 1819. The verb is regular with -ed or has an irregular past form.",
        "Use the **Present Perfect** (HAVE/HAS + past participle) for an experience or past action connected to the present: 'The villagers have found the key, so the gate is open.' The exact finished time is not the focus.",
        "In a gap-fill task, look for the time expression and the meaning. Do not use the Present Perfect with a finished time such as YESTERDAY; choose the tense that matches the whole sentence."
      ]
    },
    {
      id: "s11-aldea-bruja-modals-passive",
      pregunta: "How can I give orders, advice and warnings in the village rules?",
      lineas: [
        "**Modal verbs** express meanings such as ability, permission, advice, obligation or possibility: CAN (ability/permission), SHOULD (advice), MUST (strong obligation) and MIGHT (possibility). They are followed by the base form of the main verb: 'You must protect the library.'",
        "The **passive voice** puts the receiver of an action in focus: BE + past participle. 'The ancient book was hidden by the guards.' The agent can be omitted when it is unknown or unimportant: 'The bridge was repaired.'",
        "For Saber 11, check meaning, subject and verb form together. Do not write 'must to go' or 'was hide': after a modal use the base verb, and after BE in a passive construction use the past participle."
      ]
    }
  ],
  ramiro: [
    {
      id: "s11-aldea-ramiro-arquimedes",
      pregunta: "¿Por qué una barca de madera flota y una piedra se hunde?",
      lineas: [
        "¡Mira el agua, aprendiz! El **principio de Arquímedes** dice que un cuerpo sumergido recibe un empuje hacia arriba igual al peso del fluido que desplaza: E = ρ · g · V desplazado.",
        "La flotación depende de la densidad media del objeto y del fluido. Un objeto puede flotar cuando su densidad promedio es menor que la del líquido; por eso un barco hueco desplaza mucha agua aunque esté hecho de materiales más densos que ella.",
        "No digas que todo objeto pesado se hunde: importa el peso comparado con el empuje y el volumen de fluido desplazado. Usa la densidad y las condiciones del problema."
      ]
    },
    {
      id: "s11-aldea-ramiro-pascal",
      pregunta: "¿Cómo levanta una prensa hidráulica una carreta con un empujón pequeño?",
      lineas: [
        "En un fluido confinado, el **principio de Pascal** establece que un cambio de presión se transmite a todos los puntos del fluido y a las paredes del recipiente. La presión se calcula como fuerza dividida entre área: P = F/A.",
        "En una prensa ideal, la presión en los pistones se iguala: F₁/A₁ = F₂/A₂. Si el segundo pistón tiene mayor área, puede ejercer una fuerza mayor, aunque debe recorrer una distancia menor para conservar el trabajo ideal.",
        "La máquina no crea energía de la nada, muchacho. La ventaja de fuerza se paga con desplazamiento: compara áreas y fuerzas, no solo el tamaño de los pistones."
      ]
    }
  ],
  posadera: [
    {
      id: "s11-aldea-posadera-inflacion",
      pregunta: "¿Por qué las mismas monedas compran menos pan al final del invierno?",
      lineas: [
        "Eso puede ser **inflación**: un aumento sostenido del nivel general de precios, no simplemente que un producto suba una tarde. Si los precios suben y tus ingresos nominales no cambian, tu poder adquisitivo disminuye.",
        "Un índice de precios resume el cambio de una canasta de bienes y servicios. Cada familia puede sentir una inflación distinta porque no todas compran las mismas cantidades ni los mismos productos.",
        "En un problema, distingue precio de un artículo, nivel general de precios, ingreso nominal e ingreso real. Que el salario suba no garantiza que alcance para más si los precios suben todavía más."
      ]
    },
    {
      id: "s11-aldea-posadera-amortizacion",
      pregunta: "¿Por qué una deuda no baja tanto como esperaba después de pagar una cuota?",
      lineas: [
        "En un crédito, la cuota suele dividirse entre **intereses** del periodo y **amortización** del capital. Los intereses se calculan sobre el saldo pendiente; la parte que amortiza capital reduce lo que todavía debes.",
        "En un sistema de cuota fija, la proporción destinada a intereses y a capital puede cambiar con el tiempo. Al principio, cuando el saldo es mayor, los intereses suelen ocupar una parte más grande de la cuota.",
        "Compara el plazo, la tasa efectiva del mismo periodo, las comisiones y el total pagado. Una cuota pequeña puede esconder una deuda más costosa si se extiende durante muchos años."
      ]
    }
  ],
  tadeo: [
    {
      id: "s11-aldea-tadeo-cuartiles",
      pregunta: "¿Cómo descubro si la mitad de mis viajeros camina mucho más que la otra mitad?",
      lineas: [
        "Ordena los datos de menor a mayor. La **mediana** divide el conjunto en dos mitades; el primer cuartil (Q1) marca aproximadamente el 25 % inferior y el tercer cuartil (Q3), el 75 %. El rango intercuartílico es Q3 − Q1.",
        "Un diagrama de caja resume mediana, cuartiles y dispersión; puede señalar posibles valores atípicos. Un percentil indica una posición relativa: estar en el percentil 80 no significa haber respondido correctamente el 80 % de las preguntas.",
        "Antes de comparar dos grupos, revisa centro y dispersión. Dos grupos pueden tener la misma mediana y rangos muy distintos; no cuentes toda la historia con un solo número."
      ]
    },
    {
      id: "s11-aldea-tadeo-histogramas",
      pregunta: "¿Qué me cuenta un histograma sobre las cosechas de la aldea?",
      lineas: [
        "Un **histograma** agrupa una variable numérica en intervalos y muestra cuántos datos caen en cada uno. Sus barras suelen tocarse porque los intervalos representan valores continuos; un gráfico de barras compara categorías separadas.",
        "La forma de la distribución permite observar concentración, dispersión, asimetría y posibles grupos. Una cola larga hacia la derecha indica asimetría positiva; no significa que todos los datos sean grandes.",
        "Mira los intervalos y la escala antes de comparar alturas. Si cambian el ancho de las clases o el eje vertical, la impresión visual puede engañar."
      ]
    }
  ],
  kale: [
    {
      id: "s11-aldea-kale-escala",
      pregunta: "¿Cómo calculo cuánto debo caminar según el mapa del territorio?",
      lineas: [
        "La **escala cartográfica** compara una distancia dibujada con la distancia real. En una escala 1:50 000, una unidad en el mapa representa 50 000 unidades iguales en el terreno; por tanto, 1 cm representa 50 000 cm, es decir, 500 m.",
        "La orientación, la leyenda y los símbolos también importan: la leyenda explica caminos, ríos, límites y alturas; las coordenadas permiten ubicar un punto. No midas una ruta curva como si fuera una línea recta.",
        "Convierte siempre a las mismas unidades antes de calcular. Una escala numérica no significa que el mapa mida 50 000 centímetros de ancho: expresa una relación."
      ]
    },
    {
      id: "s11-aldea-kale-regiones",
      pregunta: "¿Por qué no se cultiva lo mismo en todas las tierras de Colombia?",
      lineas: [
        "El territorio colombiano reúne regiones naturales con relieves, climas, aguas y ecosistemas distintos: **Andina, Caribe, Pacífica, Orinoquía, Amazonía e Insular**. Esa diversidad influye en los asentamientos, las actividades económicas y las formas de aprovechar los recursos.",
        "La altitud modifica temperatura y condiciones de cultivo; las lluvias y los suelos también influyen. Por eso una decisión productiva adecuada para un valle puede resultar perjudicial en una ladera o en una zona inundable.",
        "En geografía, relaciona ubicación, ambiente y actividad humana. Evita explicar una región por una sola característica: contrasta relieve, clima, población, infraestructura y uso del suelo."
      ]
    }
  ],
  gaspar: [
    {
      id: "s11-aldea-gaspar-oferta-demanda",
      pregunta: "¿Quién decide el precio del trigo en el mercado de la aldea?",
      lineas: [
        "En un mercado, la **demanda** representa cuánto desean y pueden comprar los consumidores a distintos precios; la **oferta**, cuánto desean y pueden vender los productores. En el modelo básico, al subir el precio suele disminuir la cantidad demandada y aumentar la ofrecida.",
        "El **precio de equilibrio** es aquel en que cantidad ofrecida y demandada coinciden. Si el precio queda por encima puede aparecer excedente; si queda por debajo, escasez. Cambios en cosechas, ingresos o costos pueden desplazar las curvas.",
        "Distingue un movimiento sobre la curva, causado por el precio del mismo bien, de un desplazamiento de la curva, causado por otro factor. Ese detalle suele decidir la respuesta correcta."
      ]
    },
    {
      id: "s11-aldea-gaspar-comercio",
      pregunta: "¿Conviene cerrar las puertas de la aldea a los productos de otros reinos?",
      lineas: [
        "El **libre comercio** reduce barreras para intercambiar bienes; el **proteccionismo** usa medidas como aranceles o cuotas para proteger ciertas actividades nacionales. Un arancel es un impuesto a una importación y puede elevar su precio interno.",
        "Un **subsidio** es un apoyo público que puede reducir costos o favorecer una actividad. Estas medidas benefician a algunos actores, pero también pueden aumentar gastos públicos, precios o tensiones comerciales; sus efectos dependen del diseño y del contexto.",
        "En un caso, identifica quién gana y quién asume el costo: productores, consumidores, trabajadores y Estado. No declares que una política es buena para todos sin examinar sus consecuencias."
      ]
    }
  ],
  sepulturero: [
    {
      id: "s11-aldea-sepulturero-tipos-texto",
      pregunta: "¿Cómo sé si el pergamino quiere contar, explicar o convencer?",
      lineas: [
        "No todos los escritos hacen lo mismo. Un texto **narrativo** relata acontecimientos; uno **expositivo** explica un tema; uno **argumentativo** defiende una tesis con razones; uno **instructivo** indica pasos; y uno descriptivo presenta características.",
        "El género y el propósito se reconocen por la organización, el lenguaje, el destinatario y la información seleccionada. Una noticia puede informar, mientras una columna de opinión interpreta y defiende una postura.",
        "No clasifiques un texto por una palabra aislada. Pregunta qué intenta lograr el emisor y cómo organiza sus ideas para conseguirlo."
      ]
    },
    {
      id: "s11-aldea-sepulturero-conectores",
      pregunta: "¿Qué pistas dejan los conectores para unir los párrafos de una crónica?",
      lineas: [
        "Los **conectores** indican relaciones entre ideas. «Porque» suele introducir causa; «por lo tanto», consecuencia; «sin embargo», contraste; «aunque», concesión; y «además», adición.",
        "La cohesión enlaza las partes mediante conectores, pronombres, repeticiones controladas y sinónimos. La coherencia exige que las ideas formen un sentido global y avancen de manera comprensible.",
        "Si cambias un conector, puede cambiar la relación lógica entre dos afirmaciones. Lee la oración anterior y la siguiente: no elijas el conector solo porque suena elegante."
      ]
    }
  ],
  sargento: [
    {
      id: "s11-aldea-sargento-mru-mruv",
      pregunta: "¿Cómo calculo la marcha de una patrulla sin confundir rapidez y aceleración?",
      lineas: [
        "En el **movimiento rectilíneo uniforme (MRU)** la velocidad es constante y la aceleración es cero: x = x₀ + vt. En el movimiento rectilíneo uniformemente variado (MRUV), la aceleración es constante y la velocidad cambia: v = v₀ + at.",
        "En una gráfica posición-tiempo, la pendiente representa velocidad; en una gráfica velocidad-tiempo, la pendiente representa aceleración y el área bajo la curva representa desplazamiento.",
        "La rapidez indica qué tan deprisa se mueve algo; la velocidad también incluye dirección y sentido. Revisa unidades y ejes antes de interpretar una gráfica, soldado."
      ]
    },
    {
      id: "s11-aldea-sargento-proyectiles",
      pregunta: "¿Por qué una flecha puede avanzar y caer al mismo tiempo?",
      lineas: [
        "En un lanzamiento parabólico ideal, el movimiento se separa en dos componentes: horizontal y vertical. Si se desprecia la resistencia del aire, la velocidad horizontal permanece constante y la vertical cambia por la aceleración de la gravedad.",
        "La trayectoria resulta **parabólica** porque ambos movimientos ocurren simultáneamente. En un lanzamiento vertical, la gravedad reduce la rapidez al subir, la hace cero un instante en el punto más alto y luego aumenta la rapidez al caer.",
        "No confundas el punto más alto con ausencia de gravedad: la aceleración sigue dirigida hacia abajo. Usa los datos del enunciado y aclara cuándo se desprecia el aire."
      ]
    }
  ],
  nayra: [
    {
      id: "s11-aldea-nayra-interacciones",
      pregunta: "¿Todas las criaturas del bosque se ayudan o se perjudican entre sí?",
      lineas: [
        "Las especies mantienen distintas **relaciones ecológicas**. En el mutualismo ambas se benefician; en el comensalismo una obtiene beneficio y la otra no recibe un efecto importante; en el parasitismo una se beneficia y perjudica a su hospedador.",
        "La competencia ocurre cuando organismos utilizan un recurso limitado; la depredación implica que uno captura y consume a otro. Estas interacciones pueden cambiar abundancias y distribución de las poblaciones.",
        "En un caso, identifica el efecto sobre cada especie: beneficio (+), perjuicio (−) o efecto neutro (0). No llames mutualismo a cualquier convivencia entre dos organismos."
      ]
    },
    {
      id: "s11-aldea-nayra-invasoras",
      pregunta: "¿Qué ocurre si una criatura traída de otro reino se reproduce sin control?",
      lineas: [
        "Una **especie exótica** llega fuera de su distribución natural; se considera invasora cuando logra establecerse y expandirse y causa impactos ecológicos, económicos o sociales. No toda especie introducida se vuelve invasora.",
        "Puede competir por alimento y espacio, depredar especies nativas, transmitir organismos o alterar hábitats. Su efecto depende de las características de la especie y del ecosistema receptor.",
        "Para proponer una solución, revisa evidencia, vías de introducción, rapidez de expansión y efectos sobre especies nativas. Eliminar una especie sin estudiar la red ecológica también puede causar consecuencias inesperadas."
      ]
    }
  ],
  brakko: [
    {
      id: "s11-aldea-brakko-cuadraticas",
      pregunta: "¿Cómo diseño un arco de puente que suba y luego baje sin derrumbarse?",
      lineas: [
        "¡Brakko dibuja una **función cuadrática**! Tiene la forma y = ax² + bx + c y su gráfica es una parábola. Si a es positivo abre hacia arriba; si es negativo, hacia abajo.",
        "El vértice indica el máximo o mínimo de la parábola y las raíces son los valores de x donde la función corta el eje horizontal. El eje de simetría pasa por el vértice y divide la curva en dos mitades reflejadas.",
        "En una situación real, interpreta qué representan las raíces y el vértice y revisa el dominio. Una parábola puede modelar una trayectoria o un arco, pero no cualquier puente sin considerar su estructura."
      ]
    },
    {
      id: "s11-aldea-brakko-trigonometria",
      pregunta: "¿Cómo calculo la altura de una torre sin trepar hasta la campana?",
      lineas: [
        "Mide una distancia horizontal y un ángulo de elevación. En un triángulo rectángulo, **seno** = cateto opuesto/hipotenusa, **coseno** = cateto adyacente/hipotenusa y **tangente** = opuesto/adyacente.",
        "El teorema de Pitágoras relaciona los lados de un triángulo rectángulo: a² + b² = c². Para triángulos que no son rectángulos pueden utilizarse la ley de senos o la ley de cosenos, según los datos disponibles.",
        "Dibuja el triángulo y marca el ángulo antes de escoger la razón. No uses Pitágoras en un triángulo cualquiera: requiere un ángulo de 90 grados."
      ]
    }
  ],
  caronte: [
    {
      id: "s11-aldea-caronte-inferencia",
      pregunta: "¿Cómo descubro lo que un viajero quiso decir sin que lo escribiera literalmente?",
      lineas: [
        "La información **explícita** aparece directamente en el texto; la implícita debe inferirse a partir de pistas. Una inferencia válida combina datos del escrito con relaciones lógicas, no con lo que al lector le gustaría que ocurriera.",
        "El significado de una palabra depende del contexto: una misma expresión puede tener sentido literal, figurado o irónico. Observa quién habla, a quién, en qué situación y qué palabras la rodean.",
        "En Lectura Crítica, respalda cada inferencia con una frase, un dato o una relación del texto. Si necesitas inventar un hecho que el escrito no sugiere, probablemente te alejaste de la evidencia."
      ]
    },
    {
      id: "s11-aldea-caronte-fuentes",
      pregunta: "¿Cómo comparo dos crónicas que cuentan de manera distinta la misma batalla?",
      lineas: [
        "No aceptes el primer relato que llegue a mi barca. Examina quién produjo cada **fuente**, cuándo, para qué público y con qué propósito. Un testimonio cercano puede aportar detalles, pero también reflejar intereses o límites de memoria.",
        "Contrasta coincidencias y diferencias con documentos, registros y evidencias independientes. Dos pergaminos que copian al mismo cronista no equivalen a dos testimonios autónomos.",
        "Una fuente puede ser útil para estudiar lo que una persona pensaba, aunque no sea suficiente para demostrar todo lo que ocurrió. Separa el hecho documentado, la interpretación del autor y lo que todavía no se puede concluir."
      ]
    }
  ],
  mefisto: [
    {
      id: "s11-aldea-mefisto-regla-suma",
      pregunta: "¿Cómo calculo la posibilidad de ganar con una carta roja o una carta de rey?",
      lineas: [
        "¡Nada de apuestas a ciegas! Para la unión de dos eventos se usa la **regla de la suma**: P(A ∪ B) = P(A) + P(B) − P(A ∩ B). Restamos la intersección para no contar dos veces los resultados compartidos.",
        "Si A y B son mutuamente excluyentes, no pueden ocurrir juntos y P(A ∩ B) = 0; entonces basta sumar. Si pueden coincidir, debes restar la probabilidad de esa coincidencia.",
        "Dibuja el espacio muestral y marca qué resultados pertenecen a cada evento. La palabra «o» en probabilidad no significa automáticamente que los eventos sean excluyentes."
      ]
    },
    {
      id: "s11-aldea-mefisto-arbol",
      pregunta: "¿Cómo calculo las rutas posibles cuando una apuesta tiene varias rondas?",
      lineas: [
        "Un **diagrama de árbol** muestra las rutas de un experimento por etapas. Cada rama representa un resultado posible y lleva su probabilidad; al avanzar por una ruta, multiplicas las probabilidades correspondientes cuando son probabilidades condicionadas sucesivas.",
        "Para obtener la probabilidad de un resultado que puede alcanzarse por varias rutas distintas, sumas las probabilidades de esas rutas mutuamente excluyentes. Así puedes analizar extracciones, lanzamientos o decisiones en varias etapas.",
        "No uses siempre la misma probabilidad en cada rama: si se extrae una carta sin devolverla, el conjunto cambia. Distingue experimentos con reemplazo y sin reemplazo."
      ]
    }
  ],
  alma: [
    {
      id: "s11-aldea-alma-fotosintesis",
      pregunta: "¿Cómo consigue energía un árbol si no puede ir a comprar comida a la posada?",
      lineas: [
        "Las plantas fabrican moléculas orgánicas mediante **fotosíntesis**. En los cloroplastos, la energía luminosa permite transformar dióxido de carbono y agua en azúcares y liberar oxígeno; la clorofila participa en la captación de luz.",
        "La energía de la luz queda almacenada como energía química en moléculas orgánicas. La fotosíntesis depende de factores como intensidad luminosa, disponibilidad de CO₂, agua y temperatura.",
        "No confundas fotosíntesis con respiración: la primera almacena energía química en moléculas orgánicas; la segunda permite a las células obtener energía utilizable a partir de esas moléculas."
      ]
    },
    {
      id: "s11-aldea-alma-respiracion",
      pregunta: "¿Las plantas respiran solo cuando no hay sol?",
      lineas: [
        "No, aprendiz: la **respiración celular** ocurre tanto de día como de noche. En ella, las células degradan moléculas como la glucosa y transfieren energía a ATP; en la respiración aeróbica el oxígeno participa como aceptor final de electrones.",
        "Cuando no hay oxígeno disponible en ciertas condiciones, algunas células pueden obtener energía mediante **fermentación**, que permite continuar la glucólisis y regenera moléculas necesarias para ese proceso, aunque produce menos ATP que la respiración aeróbica.",
        "Respirar no es lo mismo que ventilar o tomar aire: la respiración celular es un conjunto de reacciones dentro de las células. Relaciona lugar, reactivos, productos y disponibilidad de oxígeno."
      ]
    }
  ],
  valkiria: [
    {
      id: "s11-aldea-valkiria-circular",
      pregunta: "¿Por qué mi lanza cambia de dirección aunque yo mantenga la misma rapidez al girar?",
      lineas: [
        "En el **movimiento circular uniforme**, la rapidez puede ser constante, pero la velocidad cambia porque cambia su dirección. Por eso existe una aceleración centrípeta que apunta hacia el centro: a_c = v²/r.",
        "El periodo es el tiempo de una vuelta completa y la frecuencia es el número de vueltas por unidad de tiempo; se relacionan como f = 1/T. Para un mismo radio, aumentar la rapidez exige mayor aceleración centrípeta.",
        "No confundas aceleración centrípeta con una fuerza que empuja hacia afuera. La fuerza neta hacia el centro produce el cambio de dirección del movimiento."
      ]
    },
    {
      id: "s11-aldea-valkiria-eficiencia",
      pregunta: "¿Por qué una máquina pierde parte de la energía útil aunque no destruya la energía?",
      lineas: [
        "La **conservación de la energía** dice que no se crea ni se destruye: se transforma o transfiere. Al caer una roca, por ejemplo, la energía potencial gravitatoria puede convertirse en cinética; al chocar, parte pasa a sonido, deformación y energía interna.",
        "La **eficiencia** compara la energía útil obtenida con la energía suministrada: η = (energía útil / energía de entrada) × 100 %. La fricción y otras transferencias pueden reducir la fracción aprovechable para la tarea.",
        "Una máquina no necesariamente es mejor por ejercer más fuerza: compara trabajo útil, energía de entrada y tiempo. La energía total se conserva aunque no toda quede disponible en la forma que queremos."
      ]
    }
  ],
  aldric: [
    {
      id: "s11-aldea-aldric-centralismo",
      pregunta: "¿Por qué las provincias de la Nueva Granada discutían quién debía gobernarlas?",
      lineas: [
        "Tras los movimientos de independencia, distintos sectores defendieron proyectos de organización política. El **centralismo** buscaba concentrar buena parte de la autoridad en un gobierno central; el **federalismo** proponía mayor autonomía para las provincias o estados.",
        "Entre 1810 y 1816 hubo disputas entre proyectos y autoridades regionales, además de conflictos militares y sociales. La expresión histórica «Patria Boba» se usa para ese periodo, pero no debe hacer creer que todos los actores pensaban igual ni que esa fue la única causa de la reconquista española.",
        "Al comparar documentos, identifica qué autoridad propone cada actor, qué territorio quiere gobernar y qué temores o intereses expresa. La historia se explica con procesos y perspectivas, no solo con fechas."
      ]
    },
    {
      id: "s11-aldea-aldric-colonia",
      pregunta: "¿Cómo cambió la vida de las comunidades durante la Colonia?",
      lineas: [
        "La **Colonia** reorganizó territorios, trabajo, autoridad y comercio bajo el dominio español. Instituciones como la encomienda y distintas formas de tributo y trabajo forzado afectaron a comunidades indígenas; sus experiencias variaron según región, época y relaciones de poder.",
        "Los pueblos indígenas no fueron grupos pasivos ni idénticos: conservaron prácticas, negociaron, resistieron y transformaron sus formas de vida. También cambiaron las jerarquías sociales y la propiedad y uso de la tierra.",
        "En una pregunta histórica, distingue el relato de los gobernantes, los testimonios de las comunidades y las evidencias materiales. No atribuyas a todos los pueblos una sola experiencia ni confundas conquista con el periodo colonial completo."
      ]
    }
  ],
  kira: [
    {
      id: "s11-aldea-kira-caricatura",
      pregunta: "¿Cómo descubro a quién critica un dibujante en una caricatura?",
      lineas: [
        "Una **caricatura** puede combinar exageración, símbolos, etiquetas, gestos y texto para expresar una postura. El tamaño desproporcionado de un personaje o un objeto puede representar poder, miedo, abuso o una crítica, según el contexto.",
        "Primero identifica los elementos visibles; luego relaciona símbolos y palabras con el tema social o político. La ironía aparece cuando el sentido sugerido contrasta con el literal.",
        "No atribuyas una intención solo por reconocer un dibujo. Busca pistas en todos sus elementos y pregunta qué postura se construye y contra qué situación se dirige."
      ]
    },
    {
      id: "s11-aldea-kira-publicidad",
      pregunta: "¿Cómo sé si un mercader me informa o solo quiere venderme su espada?",
      lineas: [
        "Un aviso publicitario busca influir en el público para promover una idea, producto o servicio. Puede usar promesas, imágenes atractivas, emociones, comparaciones y llamados a la acción; eso no lo convierte automáticamente en una fuente informativa imparcial.",
        "Separa **afirmación** de **evidencia**: «la espada más segura del reino» es una afirmación promocional, pero necesitaría criterios y pruebas para sostenerse. Identifica también el público al que se dirige y qué información omite.",
        "En Lectura Crítica, analiza propósito, destinatario, recursos persuasivos y confiabilidad. Una imagen impactante puede convencer, pero no demuestra por sí misma que el producto funcione."
      ]
    }
  ],
  thorgar: [
    {
      id: "s11-aldea-thorgar-transferencia-calor",
      pregunta: "¿Cómo llega el calor de mi fogata hasta las manos del bárbaro?",
      lineas: [
        "¡JA! Hay tres caminos para transferir **calor**. La conducción ocurre por contacto directo, como una olla que calienta su mango; la convección transporta energía mediante el movimiento de líquidos o gases; la radiación viaja mediante ondas electromagnéticas.",
        "La fogata puede calentar tu cara por radiación; el aire caliente asciende por convección; y el hierro del atizador transmite energía por conducción. Pueden actuar varios mecanismos al mismo tiempo.",
        "No digas que el calor «sube» siempre: la convección depende del movimiento del fluido y la radiación no necesita aire. Identifica el mecanismo que describe cada situación."
      ]
    },
    {
      id: "s11-aldea-thorgar-cambios-estado",
      pregunta: "¿Por qué el hielo de mi jarra se derrite sin calentarse cada vez más?",
      lineas: [
        "Cuando una sustancia pura cambia de estado a presión constante, durante el cambio su temperatura puede permanecer constante mientras absorbe o libera **calor latente**. La energía se emplea en modificar la organización y separación de las partículas, no en elevar su temperatura.",
        "La fusión transforma sólido en líquido y absorbe energía; la vaporización transforma líquido en gas y también absorbe energía. La condensación y la solidificación liberan energía al entorno.",
        "Distingue temperatura de calor: temperatura describe el estado térmico; calor es energía que se transfiere por una diferencia de temperatura. En una curva de calentamiento, las mesetas señalan cambios de estado."
      ]
    }
  ],
  vulkan: [
    {
      id: "s11-aldea-vulkan-periodica",
      pregunta: "¿Cómo sabe un herrero cuántos electrones puede compartir o entregar un átomo?",
      lineas: [
        "La **tabla periódica** ordena los elementos por número atómico, que corresponde al número de protones. La configuración electrónica describe cómo se distribuyen los electrones y ayuda a entender los electrones de valencia, que participan en los enlaces.",
        "En un enlace **iónico** hay transferencia de electrones y atracción entre iones de carga opuesta; en uno **covalente** los átomos comparten pares de electrones. En el enlace metálico, los electrones de valencia están deslocalizados entre muchos átomos.",
        "No confundas número atómico con número másico: el primero cuenta protones; el segundo suma protones y neutrones. Para explicar un enlace, identifica qué ocurre con los electrones, no solo qué elementos aparecen."
      ]
    },
    {
      id: "s11-aldea-vulkan-estequiometria",
      pregunta: "¿Cómo sé cuál ingrediente se acaba primero al fabricar cien puntas de flecha?",
      lineas: [
        "Primero escribe la **ecuación química** y balancéala con coeficientes para conservar el número de átomos de cada elemento. Nunca cambies los subíndices de las fórmulas para intentar balancear: eso cambiaría las sustancias.",
        "Los coeficientes indican proporciones en moles. El **reactivo limitante** es el que se consume primero según esa proporción y determina la cantidad máxima de producto; el otro puede quedar en exceso.",
        "En un ejercicio, convierte las cantidades a moles, compara con la proporción de la ecuación balanceada y recién entonces calcula el producto. No elijas el limitante solo porque su masa inicial sea menor."
      ]
    }
  ]
};
