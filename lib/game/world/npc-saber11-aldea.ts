// Tercera capa de enseñanza Saber 11 para El Dorado.
// Cada tema se presenta como una conversación situada en el mundo: oficio del NPC,
// problema de la aldea, explicación disciplinar, ejemplo razonado y transferencia.
// Los IDs se conservan para respetar el progreso ya registrado de cada aprendiz.
// El Sabio, Yuma y Cacique Guatavita están deliberadamente fuera de esta capa.

type NpcTopicAldea = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_ALDEA: Record<string, NpcTopicAldea[]> = {
  rosa: [
    {
      id: "s11-aldea-rosa-neutralizacion",
      pregunta: "¿Cómo sé si una pócima es ácida o básica sin probarla?",
      lineas: [
        "Una neutralización ocurre cuando un ácido reacciona con una base; suelen formarse sal y agua.",
        "Si mezclo cantidades adecuadas de vinagre y una base, el pH se acerca al punto de neutralización.",
        "pH menor que 7 indica acidez y mayor que 7 basicidad, en condiciones usuales; la escala es logarítmica.",
      ]
    },
    {
      id: "s11-aldea-rosa-organica",
      pregunta: "¿Qué tienen en común el aceite, el alcohol de una tintura y el aroma de una fruta?",
      lineas: [
        "Los compuestos orgánicos suelen tener esqueletos de carbono; sus grupos funcionales determinan propiedades.",
        "Alcoholes tienen grupo –OH; ácidos carboxílicos, –COOH; hidrocarburos contienen carbono e hidrógeno.",
        "En una fórmula identifica el grupo funcional antes de predecir solubilidad, acidez o reactividad.",
      ]
    }
  ],
  chia: [
    {
      id: "s11-aldea-chia-conjuntos",
      pregunta: "¿Cómo cuento a los aldeanos que saben curar hierbas y también leer mapas?",
      lineas: [
        "Un conjunto agrupa elementos; la unión reúne los que están en A o B, y la intersección los comunes.",
        "Si 8 aldeanos curan, 5 leen mapas y 2 hacen ambas cosas, no cuentes esos 2 dos veces.",
        "En diagramas de Venn empieza por la intersección y luego completa las regiones exclusivas.",
      ]
    },
    {
      id: "s11-aldea-chia-logica",
      pregunta: "¿Cómo descubro si una pista del acertijo puede ser verdadera?",
      lineas: [
        "Una proposición es un enunciado que puede ser verdadero o falso; una pregunta no es proposición.",
        "En 'A y B' ambas deben ser verdaderas; en 'A o B' basta al menos una, según la lógica inclusiva.",
        "Separa premisas y conclusión. Que una frase suene convincente no demuestra que se deduzca de las premisas.",
      ]
    }
  ],
  iraca: [
    {
      id: "s11-aldea-iraca-carbono",
      pregunta: "¿Adónde va el carbono de los árboles cuando cae la noche?",
      lineas: [
        "El carbono circula entre atmósfera, seres vivos, océanos y suelo; no desaparece cuando cae una hoja.",
        "La fotosíntesis captura CO₂; respiración, descomposición y combustión lo devuelven al ambiente.",
        "En un ciclo, sigue entradas y salidas de carbono y observa qué proceso aumenta o reduce cada reserva.",
      ]
    },
    {
      id: "s11-aldea-iraca-nitrogeno",
      pregunta: "¿Por qué las plantas no pueden alimentarse directamente del nitrógeno del aire?",
      lineas: [
        "La mayoría de plantas no usa directamente el N₂ del aire; necesita compuestos como nitratos o amonio.",
        "Bacterias fijadoras convierten N₂ en formas aprovechables; otras bacterias transforman y reciclan nitrógeno.",
        "Distingue fijación, nitrificación, asimilación y desnitrificación al leer un esquema del ciclo.",
      ]
    }
  ],
  tomas: [
    {
      id: "s11-aldea-tomas-controles",
      pregunta: "¿Cómo compruebo que una medicina funciona y no fue pura casualidad?",
      lineas: [
        "Un control permite comparar el tratamiento con una condición de referencia y detectar si el efecto es real.",
        "El control negativo no recibe el factor; el control positivo debe producir una respuesta conocida.",
        "Identifica qué cambia entre grupos. Sin comparación adecuada, no atribuyas el resultado al tratamiento.",
      ]
    },
    {
      id: "s11-aldea-tomas-medicion",
      pregunta: "¿Por qué dos escribanos pueden medir el mismo saco y obtener cifras distintas?",
      lineas: [
        "La precisión describe qué tan agrupadas están las mediciones; la exactitud, qué tan cerca del valor real.",
        "Una balanza que siempre marca 2 g de más es precisa, pero tiene un error sistemático y poca exactitud.",
        "Revisa unidades, calibración y dispersión; más decimales no garantizan una medición mejor.",
      ]
    }
  ],
  efrain: [
    {
      id: "s11-aldea-efrain-herencia",
      pregunta: "¿Por qué dos hermanos pueden heredar rasgos distintos de sus padres?",
      lineas: [
        "El genotipo es la combinación de alelos; el fenotipo es el rasgo observable, influido por genes y ambiente.",
        "El cuadro de Punnett cruza gametos: en Aa × Aa cada progenitor aporta A o a y aparecen distintas combinaciones.",
        "Distingue proporción genotípica de fenotípica; una probabilidad describe el conjunto, no predice cada nacimiento.",
      ]
    },
    {
      id: "s11-aldea-efrain-mutaciones",
      pregunta: "¿Todo cambio en el pergamino del ADN enferma a quien lo hereda?",
      lineas: [
        "Una mutación es un cambio en el ADN; su efecto puede ser neutro, perjudicial o, a veces, beneficioso.",
        "Si ocurre en una célula reproductora puede heredarse; si ocurre en una célula del cuerpo, normalmente no.",
        "No toda mutación causa enfermedad: importa dónde ocurre, qué cambia y cómo afecta la proteína o regulación.",
      ]
    }
  ],
  guardiana: [
    {
      id: "s11-aldea-guardiana-poblaciones",
      pregunta: "¿Puede crecer una manada para siempre aunque el bosque tenga comida limitada?",
      lineas: [
        "Una población crece si nacen o llegan más individuos de los que mueren o se van.",
        "Alimento y espacio limitan el crecimiento; la capacidad de carga es el máximo sostenible.",
        "Al acercarse a ese límite, un recurso puede ser el cuello de botella que frena a la población.",
      ]
    },
    {
      id: "s11-aldea-guardiana-deriva",
      pregunta: "¿Por qué una población pequeña puede cambiar aunque nadie esté intentando adaptarse?",
      lineas: [
        "La deriva genética cambia al azar la frecuencia de alelos, sobre todo en poblaciones pequeñas.",
        "Tras una tormenta pueden quedar pocos individuos; sus genes no representan necesariamente a toda la población inicial.",
        "La selección depende de ventajas heredables; la deriva ocurre por azar. No confundas sus mecanismos.",
      ]
    }
  ],
  luz: [
    {
      id: "s11-aldea-luz-lentes",
      pregunta: "¿Cómo logra el curandero hacer que una lente agrande las letras del libro?",
      lineas: [
        "Una lente refracta la luz; una convergente puede reunir rayos y una divergente los separa.",
        "Una lupa forma una imagen virtual, derecha y aumentada si el objeto está dentro de su distancia focal.",
        "Relaciona forma de lente, posición del objeto y tipo de imagen; no todas las lentes aumentan.",
      ]
    },
    {
      id: "s11-aldea-luz-sonido",
      pregunta: "¿Por qué mi voz retumba en el templo y parece cambiar cuando se acerca un jinete?",
      lineas: [
        "El sonido es una onda mecánica: necesita un medio y su rapidez depende de sus propiedades.",
        "El eco aparece cuando el sonido se refleja; el efecto Doppler cambia la frecuencia percibida si fuente y oyente se mueven.",
        "Distingue frecuencia (tono), amplitud (intensidad relacionada) y rapidez de propagación.",
      ]
    }
  ],
  bruja: [
    {
      id: "s11-aldea-bruja-past-present-perfect",
      pregunta: "How do I tell whether a spell happened in the past or still matters now?",
      lineas: [
        "Usa **Past Simple** para un hecho terminado en un momento pasado que también ya terminó: 'I visited the ruins yesterday.'",
        "Usa **Present Perfect** para hablar de experiencias o acciones pasadas que tienen relación con el presente: 'I have visited the ruins.'",
        "Comprueba si el momento ya terminó o sigue conectado con el presente; 'yesterday' normalmente exige Past Simple.",
      ]
    },
    {
      id: "s11-aldea-bruja-modals-passive",
      pregunta: "How can I give orders, advice and warnings in the village rules?",
      lineas: [
        "Los verbos modales expresan posibilidad, consejo u obligación: **might** (posibilidad), **should** (consejo), **must** (obligación fuerte).",
        "La voz pasiva pone el énfasis en la acción: 'The gate was locked', sin mencionar quién la cerró.",
        "Después de un modal se usa el verbo en forma base; en la voz pasiva se utiliza **be + past participle**.",
      ]
    }
  ],
  ramiro: [
    {
      id: "s11-aldea-ramiro-arquimedes",
      pregunta: "¿Por qué una barca de madera flota y una piedra se hunde?",
      lineas: [
        "El principio de Arquímedes dice que el empuje equivale al peso del fluido desplazado.",
        "Una barca flota cuando el empuje equilibra su peso; su forma le permite desplazar suficiente agua.",
        "Compara densidad promedio, volumen sumergido y peso; no basta decir que la madera siempre flota.",
      ]
    },
    {
      id: "s11-aldea-ramiro-pascal",
      pregunta: "¿Cómo levanta una prensa hidráulica una carreta con un empujón pequeño?",
      lineas: [
        "El principio de Pascal: un cambio de presión aplicado a un fluido confinado se transmite en todas direcciones.",
        "En una prensa, una fuerza pequeña sobre un pistón pequeño puede equilibrar una fuerza mayor en uno grande.",
        "La presión es fuerza/área. La fuerza aumenta, pero el pistón grande recorre menos distancia.",
      ]
    }
  ],
  posadera: [
    {
      id: "s11-aldea-posadera-inflacion",
      pregunta: "¿Por qué las mismas monedas compran menos pan al final del invierno?",
      lineas: [
        "La inflación es el aumento general y sostenido de precios; reduce cuánto puedes comprar con las mismas monedas.",
        "Si el pan sube de 2 a 2,20 monedas, aumentó 10 %; no significa que todos los precios suban igual.",
        "Distingue inflación de un alza aislada y compara siempre el mismo periodo y la misma canasta.",
      ]
    },
    {
      id: "s11-aldea-posadera-amortizacion",
      pregunta: "¿Por qué una deuda no baja tanto como esperaba después de pagar una cuota?",
      lineas: [
        "Una cuota de crédito suele cubrir intereses del periodo y una parte del capital adeudado.",
        "Al inicio, los intereses pueden ser altos porque se calculan sobre un saldo mayor; luego el saldo disminuye.",
        "Separa tasa, plazo, cuota e intereses totales. Una cuota menor puede costar más si alarga la deuda.",
      ]
    }
  ],
  tadeo: [
    {
      id: "s11-aldea-tadeo-cuartiles",
      pregunta: "¿Cómo descubro si la mitad de mis viajeros camina mucho más que la otra mitad?",
      lineas: [
        "Los cuartiles dividen los datos ordenados en cuatro partes; Q2 es la mediana.",
        "El rango intercuartílico es Q3−Q1 y muestra la dispersión del 50 % central de los datos.",
        "Compara mediana y rango intercuartílico para describir centro y dispersión sin dejarte dominar por extremos.",
      ]
    },
    {
      id: "s11-aldea-tadeo-histogramas",
      pregunta: "¿Qué me cuenta un histograma sobre las cosechas de la aldea?",
      lineas: [
        "Un histograma agrupa datos numéricos en intervalos y muestra cuántos caen en cada uno.",
        "Barras contiguas representan intervalos; su forma revela concentración, simetría y posibles valores extremos.",
        "Revisa ancho de intervalos y escala. No confundas histograma con gráfico de barras de categorías.",
      ]
    }
  ],
  kale: [
    {
      id: "s11-aldea-kale-escala",
      pregunta: "¿Cómo calculo cuánto debo caminar según el mapa del territorio?",
      lineas: [
        "La escala relaciona distancia del mapa con distancia real: 1:10 000 significa 1 unidad frente a 10 000.",
        "Si 1 cm representa 2 km, una ruta de 4,5 cm equivale a 9 km en el terreno.",
        "Convierte unidades antes de calcular y mide sobre la escala correcta del mapa.",
      ]
    },
    {
      id: "s11-aldea-kale-regiones",
      pregunta: "¿Por qué no se cultiva lo mismo en todas las tierras de Colombia?",
      lineas: [
        "El clima y el relieve influyen en cultivos, vegetación, asentamientos y actividades económicas de cada región.",
        "La altitud cambia temperatura y humedad; por eso los pisos térmicos permiten distintos cultivos en las montañas.",
        "Relaciona condiciones físicas con actividades humanas, pero evita generalizar: cada región contiene diversidad local.",
      ]
    }
  ],
  gaspar: [
    {
      id: "s11-aldea-gaspar-oferta-demanda",
      pregunta: "¿Quién decide el precio del trigo en el mercado de la aldea?",
      lineas: [
        "La demanda muestra cuánto desean comprar los consumidores a distintos precios; la oferta, cuánto venden productores.",
        "Si aumenta la demanda y la oferta no cambia, suele subir el precio de equilibrio y también la cantidad.",
        "En el gráfico, ubica el cruce de oferta y demanda; luego identifica qué curva se desplazó y por qué.",
      ]
    },
    {
      id: "s11-aldea-gaspar-comercio",
      pregunta: "¿Conviene cerrar las puertas de la aldea a los productos de otros reinos?",
      lineas: [
        "El comercio permite intercambiar bienes; cada región puede especializarse en lo que produce relativamente mejor.",
        "Un arancel encarece importaciones; puede proteger productores locales, pero también subir precios para compradores.",
        "Evalúa quién gana y quién pierde: consumidores, productores y Estado. No hay una medida sin costos.",
      ]
    }
  ],
  sepulturero: [
    {
      id: "s11-aldea-sepulturero-tipos-texto",
      pregunta: "¿Cómo sé si el pergamino quiere contar, explicar o convencer?",
      lineas: [
        "Un texto narrativo cuenta hechos; uno expositivo explica; uno argumentativo defiende una tesis.",
        "Una crónica puede narrar y también interpretar; clasifica por el propósito dominante, no por una sola frase.",
        "Busca tesis, secuencia y evidencias para reconocer qué intenta hacer el autor.",
      ]
    },
    {
      id: "s11-aldea-sepulturero-conectores",
      pregunta: "¿Qué pistas dejan los conectores para unir los párrafos de una crónica?",
      lineas: [
        "Los conectores muestran relaciones: causa, consecuencia, contraste, condición o adición.",
        "'Por tanto' introduce consecuencia; 'sin embargo' contrasta; 'porque' presenta una causa.",
        "Sustituye el conector por su función y comprueba si la relación entre ideas sigue teniendo sentido.",
      ]
    }
  ],
  sargento: [
    {
      id: "s11-aldea-sargento-mru-mruv",
      pregunta: "¿Cómo calculo la marcha de una patrulla sin confundir rapidez y aceleración?",
      lineas: [
        "En MRU la velocidad es constante y la aceleración es cero; en MRUV la aceleración es constante.",
        "Si una patrulla aumenta su velocidad 2 m/s cada segundo, su aceleración es 2 m/s².",
        "Usa la gráfica: pendiente posición-tiempo es velocidad; pendiente velocidad-tiempo es aceleración.",
      ]
    },
    {
      id: "s11-aldea-sargento-proyectiles",
      pregunta: "¿Por qué una flecha puede avanzar y caer al mismo tiempo?",
      lineas: [
        "Un proyectil combina movimiento horizontal uniforme y movimiento vertical acelerado por gravedad.",
        "Sin aire, la velocidad horizontal permanece constante mientras la vertical cambia por la gravedad.",
        "Analiza cada eje por separado; la trayectoria resulta parabólica si la gravedad es constante.",
      ]
    }
  ],
  nayra: [
    {
      id: "s11-aldea-nayra-interacciones",
      pregunta: "¿Todas las criaturas del bosque se ayudan o se perjudican entre sí?",
      lineas: [
        "En mutualismo ambas especies se benefician; en competencia ambas disputan un recurso limitado.",
        "Depredación beneficia al depredador y perjudica a la presa; parasitismo beneficia al parásito.",
        "Identifica el efecto sobre cada especie antes de nombrar la interacción.",
      ]
    },
    {
      id: "s11-aldea-nayra-invasoras",
      pregunta: "¿Qué ocurre si una criatura traída de otro reino se reproduce sin control?",
      lineas: [
        "Una especie invasora llega fuera de su área natural y logra establecerse y expandirse, causando impactos.",
        "Puede competir por alimento, depredar especies nativas o introducir enfermedades en el ecosistema.",
        "No toda especie introducida se vuelve invasora: busca evidencia de expansión e impacto ecológico.",
      ]
    }
  ],
  brakko: [
    {
      id: "s11-aldea-brakko-cuadraticas",
      pregunta: "¿Cómo diseño un arco de puente que suba y luego baje sin derrumbarse?",
      lineas: [
        "Una función cuadrática tiene forma ax²+bx+c y su gráfica es una parábola.",
        "El vértice marca máximo o mínimo; las raíces son los puntos donde la parábola cruza el eje x.",
        "Relaciona coeficientes, vértice y raíces con el contexto: altura, área o trayectoria.",
      ]
    },
    {
      id: "s11-aldea-brakko-trigonometria",
      pregunta: "¿Cómo calculo la altura de una torre sin trepar hasta la campana?",
      lineas: [
        "En un triángulo rectángulo, seno = opuesto/hipotenusa y coseno = adyacente/hipotenusa.",
        "Si conoces un ángulo y una distancia, puedes calcular la altura de una torre sin subirla.",
        "Para triángulos oblicuos usa ley de senos o cosenos; dibuja y etiqueta antes de calcular.",
      ]
    }
  ],
  caronte: [
    {
      id: "s11-aldea-caronte-inferencia",
      pregunta: "¿Cómo descubro lo que un viajero quiso decir sin que lo escribiera literalmente?",
      lineas: [
        "Inferir es deducir información que no está escrita literalmente usando pistas del texto.",
        "Si un viajero llega empapado y deja un paraguas abierto, puedes inferir que llovía.",
        "La inferencia debe apoyarse en pistas; no agregues datos que el texto no permite concluir.",
      ]
    },
    {
      id: "s11-aldea-caronte-fuentes",
      pregunta: "¿Cómo comparo dos crónicas que cuentan de manera distinta la misma batalla?",
      lineas: [
        "Una fuente primaria proviene del periodo o hecho estudiado; una secundaria lo analiza después.",
        "Una carta puede mostrar la mirada de su autor, mientras un estudio compara muchas cartas y archivos.",
        "Contrasta autor, fecha, propósito y perspectiva. Una fuente primaria tampoco es automáticamente neutral.",
      ]
    }
  ],
  mefisto: [
    {
      id: "s11-aldea-mefisto-regla-suma",
      pregunta: "¿Cómo calculo la posibilidad de ganar con una carta roja o una carta de rey?",
      lineas: [
        "La regla de suma calcula A o B: suma probabilidades y resta la intersección si pueden ocurrir juntas.",
        "Si hay cartas rojas y reyes, los reyes rojos se cuentan en ambos grupos; réstalos una vez.",
        "Verifica si los eventos son excluyentes. Si no lo son, no sumes sin restar la parte compartida.",
      ]
    },
    {
      id: "s11-aldea-mefisto-arbol",
      pregunta: "¿Cómo calculo las rutas posibles cuando una apuesta tiene varias rondas?",
      lineas: [
        "Un diagrama de árbol representa etapas y resultados posibles de un experimento.",
        "Multiplica probabilidades a lo largo de una ruta y suma las rutas que cumplen la condición.",
        "Actualiza la probabilidad si no hay reemplazo; cada extracción puede cambiar la siguiente.",
      ]
    }
  ],
  alma: [
    {
      id: "s11-aldea-alma-fotosintesis",
      pregunta: "¿Cómo consigue energía un árbol si no puede ir a comprar comida a la posada?",
      lineas: [
        "En la fotosíntesis, la energía luminosa permite transformar agua y CO₂ en azúcares y liberar oxígeno.",
        "La fase luminosa capta energía; el ciclo de Calvin usa esa energía para fijar carbono.",
        "Las plantas fabrican materia orgánica, pero necesitan luz y también realizan respiración celular.",
      ]
    },
    {
      id: "s11-aldea-alma-respiracion",
      pregunta: "¿Las plantas respiran solo cuando no hay sol?",
      lineas: [
        "La respiración celular obtiene ATP al degradar moléculas como glucosa; no ocurre solo de noche.",
        "Con oxígeno, la respiración aeróbica produce mucho ATP; la fermentación permite obtener menos sin oxígeno.",
        "Distingue fotosíntesis (almacena energía en moléculas) de respiración (libera energía utilizable).",
      ]
    }
  ],
  valkiria: [
    {
      id: "s11-aldea-valkiria-circular",
      pregunta: "¿Por qué mi lanza cambia de dirección aunque yo mantenga la misma rapidez al girar?",
      lineas: [
        "En movimiento circular, aunque la rapidez sea constante, la velocidad cambia porque cambia su dirección.",
        "La aceleración centrípeta apunta al centro: aᶜ = v²/r; la fuerza neta también debe apuntar allí.",
        "No confundas rapidez constante con aceleración cero. La dirección también forma parte de la velocidad.",
      ]
    },
    {
      id: "s11-aldea-valkiria-eficiencia",
      pregunta: "¿Por qué una máquina pierde parte de la energía útil aunque no destruya la energía?",
      lineas: [
        "La eficiencia compara energía útil obtenida con energía suministrada: η = útil/entrada × 100 %.",
        "Una máquina pierde energía útil por fricción, sonido o calentamiento, aunque la energía total se conserve.",
        "Compara la misma unidad de energía y no confundas eficiencia con potencia o rapidez de trabajo.",
      ]
    }
  ],
  aldric: [
    {
      id: "s11-aldea-aldric-centralismo",
      pregunta: "¿Por qué las provincias de la Nueva Granada discutían quién debía gobernarlas?",
      lineas: [
        "El centralismo concentra decisiones en el gobierno nacional; el federalismo distribuye soberanía entre estados.",
        "En la Nueva Granada, las provincias debatían cuánta autonomía debían conservar frente al poder central.",
        "Explica cada proyecto según actores e intereses; no reduzcas el conflicto a buenos contra malos.",
      ]
    },
    {
      id: "s11-aldea-aldric-colonia",
      pregunta: "¿Cómo cambió la vida de las comunidades durante la Colonia?",
      lineas: [
        "Durante la Colonia, la Corona organizó territorios y trabajo mediante instituciones como encomienda y tributos.",
        "Las comunidades indígenas, africanas y mestizas vivieron experiencias distintas de dominación, resistencia y adaptación.",
        "Usa fuentes y perspectivas diversas; evita presentar a toda la población como si tuviera una sola experiencia.",
      ]
    }
  ],
  kira: [
    {
      id: "s11-aldea-kira-caricatura",
      pregunta: "¿Cómo descubro a quién critica un dibujante en una caricatura?",
      lineas: [
        "Una caricatura usa exageración, símbolos e ironía para criticar personas, instituciones o situaciones.",
        "Un gobernante dibujado como gigante puede representar abuso de poder, no su tamaño real.",
        "Relaciona imagen, texto y contexto histórico; identifica a quién critica y con qué intención.",
      ]
    },
    {
      id: "s11-aldea-kira-publicidad",
      pregunta: "¿Cómo sé si un mercader me informa o solo quiere venderme su espada?",
      lineas: [
        "La publicidad busca influir en decisiones; puede usar emociones, autoridad, repetición y promesas.",
        "Un mercader puede mostrar solo beneficios y ocultar condiciones, riesgos o costos adicionales.",
        "Distingue información verificable de persuasión. Pregunta qué evidencia respalda la promesa.",
      ]
    }
  ],
  thorgar: [
    {
      id: "s11-aldea-thorgar-transferencia-calor",
      pregunta: "¿Cómo llega el calor de mi fogata hasta las manos del bárbaro?",
      lineas: [
        "Conducción transfiere calor por contacto; convección, por movimiento de fluidos; radiación, por ondas.",
        "La fogata calienta por radiación; el metal transmite energía por conducción; el aire caliente asciende.",
        "Identifica si hay contacto, movimiento de fluido o radiación. Pueden actuar varios mecanismos a la vez.",
      ]
    },
    {
      id: "s11-aldea-thorgar-cambios-estado",
      pregunta: "¿Por qué el hielo de mi jarra se derrite sin calentarse cada vez más?",
      lineas: [
        "Durante un cambio de estado, una sustancia absorbe o libera calor latente sin cambiar de temperatura.",
        "El hielo se derrite mientras recibe energía para cambiar de sólido a líquido, no para subir su temperatura.",
        "Distingue calor latente de calor específico: uno cambia fase, el otro cambia temperatura.",
      ]
    }
  ],
  vulkan: [
    {
      id: "s11-aldea-vulkan-periodica",
      pregunta: "¿Cómo sabe un herrero cuántos electrones puede compartir o entregar un átomo?",
      lineas: [
        "La tabla periódica ordena elementos por número atómico; los grupos reúnen elementos con propiedades relacionadas.",
        "La configuración electrónica muestra cómo se distribuyen electrones; los de valencia participan en enlaces.",
        "Relaciona posición, electrones de valencia y tipo de enlace; protones, no masa, definen el número atómico.",
      ]
    },
    {
      id: "s11-aldea-vulkan-estequiometria",
      pregunta: "¿Cómo sé cuál ingrediente se acaba primero al fabricar cien puntas de flecha?",
      lineas: [
        "La ecuación balanceada fija proporciones molares entre reactivos y productos.",
        "El reactivo limitante se consume primero y determina cuánto producto puede formarse.",
        "Convierte a moles y compara coeficientes; no elijas el limitante por tener menor masa.",
      ]
    }
  ]
};
