// Segunda capa conversacional de Saber 11 para los NPC de El Dorado.
// Cada tema desarrolla vocabulario disciplinar, relaciones causales y transferencia.
// Los contenidos de El Sabio, Yuma y Cacique Guatavita no se definen aquí.
type NpcTopicProfundo = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_PROFUNDOS: Record<string, NpcTopicProfundo[]> = {
  rosa: [
    { id: "s11-rosa-inmunidad", pregunta: "¿Cómo distingue el organismo una amenaza y responde ante ella?", lineas: [
      "El sistema inmunitario reconoce estructuras extrañas llamadas **antígenos**. La respuesta innata actúa rápidamente mediante barreras, inflamación y células fagocíticas; la adaptativa involucra linfocitos B y T y puede generar **memoria inmunológica**.",
      "Los linfocitos B pueden producir **anticuerpos** que se unen de manera específica a un antígeno. La vacunación expone al sistema a un antígeno o a sus instrucciones sin causar la enfermedad que se busca prevenir, para preparar una respuesta futura.",
      "En Saber 11, relaciona mecanismo y evidencia: una segunda exposición puede producir una respuesta más rápida por la memoria inmunológica. No confundas anticuerpos con antibióticos: los primeros son moléculas del sistema inmune; los segundos son medicamentos contra bacterias."
    ]},
    { id: "s11-rosa-digestion", pregunta: "¿Por qué la digestión es un proceso químico y mecánico?", lineas: [
      "La digestión mecánica fragmenta el alimento y aumenta su superficie de contacto. La digestión química rompe macromoléculas mediante **enzimas**: las amilasas actúan sobre almidones, las proteasas sobre proteínas y las lipasas sobre lípidos.",
      "Los nutrientes resultantes se absorben principalmente en el intestino delgado, cuyas vellosidades amplían la superficie de intercambio. La sangre distribuye muchas moléculas absorbidas; los lípidos siguen rutas de transporte particulares.",
      "Si una enzima pierde su conformación por cambios extremos de temperatura o pH, puede disminuir su actividad. Una pregunta de aplicación puede pedirte predecir qué etapa se afecta al bloquear una enzima específica."
    ]}
  ],
  chia: [
    { id: "s11-chia-proposiciones", pregunta: "¿Cómo sé si una conclusión se desprende lógicamente de dos afirmaciones?", lineas: [
      "Una **proposición** es un enunciado que puede evaluarse como verdadero o falso. En un argumento, las premisas ofrecen razones y la conclusión es la afirmación que se pretende sustentar.",
      "La forma 'si P, entonces Q; P; por tanto Q' es un razonamiento válido llamado **modus ponens**. En cambio, afirmar Q para concluir P es la falacia de afirmación del consecuente: Q podría tener otras causas.",
      "En Lectura Crítica no basta con que la conclusión parezca verdadera: revisa si se sigue de las premisas. Distingue validez lógica de verdad factual y busca contraejemplos."
    ]},
    { id: "s11-chia-porcentaje", pregunta: "¿Cómo comparo descuentos sucesivos sin sumar porcentajes?", lineas: [
      "Un cambio porcentual se aplica sobre una cantidad de referencia. Un descuento del 20 % seguido de otro del 10 % deja el precio en 0,80×0,90=0,72 del inicial: el descuento total es 28 %, no 30 %.",
      "Para aumentos sucesivos se multiplican factores: subir 15 % y luego bajar 15 % no devuelve al valor inicial, porque el segundo porcentaje se calcula sobre una base distinta.",
      "Identifica siempre el **valor inicial**, la tasa y la nueva base. En un problema contextualizado, comprueba el resultado con una cantidad sencilla antes de elegir la opción."
    ]}
  ],
  iraca: [
    { id: "s11-iraca-sucesion", pregunta: "¿Cómo se recupera un ecosistema después de una perturbación?", lineas: [
      "La **sucesión ecológica** describe cambios en la composición de una comunidad a lo largo del tiempo. Puede ser primaria cuando se establece vida sobre un sustrato sin suelo desarrollado, o secundaria cuando permanece suelo después de una perturbación.",
      "Las especies pioneras modifican las condiciones y pueden facilitar el establecimiento de otras. La sucesión no es una escalera idéntica en todos los lugares: depende del clima, el suelo, las especies disponibles y el tipo de perturbación.",
      "Para resolver preguntas, compara evidencias antes y después, identifica factores limitantes y evita asumir que toda sucesión termina en un estado fijo e invariable."
    ]},
    { id: "s11-iraca-ciclo-agua", pregunta: "¿Qué relación existe entre evapotranspiración, infiltración y escorrentía?", lineas: [
      "En el **ciclo hidrológico**, la evaporación y la transpiración devuelven agua a la atmósfera; la condensación forma nubes y la precipitación devuelve agua a la superficie. Parte se infiltra y alimenta aguas subterráneas, y otra parte circula como escorrentía.",
      "La cobertura vegetal intercepta lluvia, favorece la infiltración y reduce la velocidad de la escorrentía. La compactación del suelo y la pérdida de vegetación pueden aumentar la erosión y el riesgo de inundación.",
      "Si una gráfica compara una cuenca deforestada con otra conservada, interpreta el cambio en caudales máximos y tiempos de respuesta; no atribuyas todo el efecto a la cantidad de lluvia sin revisar las demás variables."
    ]}
  ],
  tomas: [
    { id: "s11-tomas-diseno-experimental", pregunta: "¿Qué hace que un experimento permita evaluar una hipótesis?", lineas: [
      "Primero formula una hipótesis comprobable y define variables: la **independiente** se modifica, la **dependiente** se mide y las de control se mantienen constantes. El grupo de comparación ayuda a identificar el efecto del factor estudiado.",
      "La **replicación** permite evaluar si el resultado se repite y reducir la influencia del azar. Una muestra sesgada o una variable de confusión puede producir una asociación engañosa.",
      "Una conclusión científica debe corresponder a los datos y reconocer límites. Si dos variables cambian a la vez, no puedes atribuir con seguridad el resultado a una sola sin un diseño que las separe."
    ]},
    { id: "s11-tomas-correlacion", pregunta: "¿Qué significa encontrar una correlación negativa en un conjunto de datos?", lineas: [
      "La **correlación** mide la dirección y la intensidad de una asociación entre variables. Una correlación negativa indica que, en los datos observados, valores mayores de una variable tienden a acompañarse de valores menores de la otra.",
      "La correlación no demuestra causalidad. Puede existir una tercera variable, una relación inversa o un sesgo de selección; además, un valor atípico puede alterar fuertemente el coeficiente.",
      "En una gráfica de dispersión, observa la nube completa, escala, unidades y valores extremos. No extrapoles fuera del intervalo observado sin justificar el modelo."
    ]}
  ],
  efrain: [
    { id: "s11-efrain-expresion-genica", pregunta: "¿Cómo pasa la información del ADN a una proteína?", lineas: [
      "En la **transcripción**, una región de ADN sirve como molde para sintetizar ARN. En la traducción, el ribosoma lee codones del ARN mensajero y, con ayuda del ARN de transferencia, incorpora aminoácidos a una cadena polipeptídica.",
      "La secuencia de nucleótidos influye en la secuencia de aminoácidos, pero no todo cambio de ADN altera necesariamente la proteína: una mutación puede ser silenciosa, cambiar un aminoácido o generar una señal de terminación.",
      "Para analizar una mutación, sigue la cadena causa-efecto: cambio de nucleótidos, posible cambio del codón, posible cambio de proteína y posible efecto fenotípico. No saltes directamente de mutación a enfermedad."
    ]},
    { id: "s11-efrain-cromosomas", pregunta: "¿Qué diferencia hay entre mitosis y meiosis?", lineas: [
      "La **mitosis** produce dos células hijas con la misma cantidad de cromosomas que la célula inicial y permite crecimiento y reparación. La **meiosis** incluye dos divisiones y reduce a la mitad el número cromosómico para formar células haploides.",
      "En meiosis, el apareamiento de homólogos y el **entrecruzamiento** en profase I, junto con la distribución independiente, producen variabilidad genética. La fecundación combina material genético de dos gametos.",
      "Si una especie tiene 2n=24, sus gametos normalmente tienen n=12. Distingue número de cromosomas de cantidad de ADN: se duplican en una etapa previa, pero no por eso cambia la ploidía."
    ]}
  ],
  guardiana: [
    { id: "s11-guardiana-especiacion", pregunta: "¿Cómo puede originarse una nueva especie?", lineas: [
      "La **especiación** ocurre cuando poblaciones acumulan diferencias y desarrollan aislamiento reproductivo. Barreras geográficas, conductuales, temporales o incompatibilidades biológicas pueden reducir el flujo génico.",
      "La selección natural, la deriva genética y las mutaciones participan en la evolución de las poblaciones. La deriva tiene efectos especialmente fuertes en poblaciones pequeñas y no actúa porque un organismo necesite adaptarse.",
      "Para evaluar un caso, identifica evidencia de aislamiento y cambios heredables a través de generaciones; una diferencia de color por sí sola no demuestra que existan especies distintas."
    ]},
    { id: "s11-guardiana-biodiversidad", pregunta: "¿Por qué la pérdida de una especie puede afectar a muchas otras?", lineas: [
      "La biodiversidad incluye diversidad genética, de especies y de ecosistemas. Las especies interactúan por depredación, competencia, mutualismo, parasitismo y otras relaciones que conectan la red ecológica.",
      "La pérdida de un polinizador puede reducir la reproducción de plantas; la desaparición de un depredador puede aumentar ciertas presas y generar una **cascada trófica**. El efecto depende de la estructura del ecosistema.",
      "Al valorar una estrategia de conservación, compara eficacia, costos, comunidades involucradas y posibles efectos no deseados. Proteger una sola especie no siempre conserva todas las relaciones del hábitat."
    ]}
  ],
  luz: [
    { id: "s11-luz-espectro", pregunta: "¿Por qué vemos colores diferentes si la luz es una onda electromagnética?", lineas: [
      "La luz visible es una franja del **espectro electromagnético**. Las ondas se distinguen por frecuencia y longitud de onda; en el vacío cumplen c=λf. Radio, microondas, infrarrojo, visible, ultravioleta, rayos X y gamma comparten naturaleza electromagnética.",
      "Un objeto se ve de cierto color porque refleja, transmite o emite determinadas longitudes de onda y absorbe otras. El color observado también depende de la iluminación y del sistema visual.",
      "No confundas intensidad con frecuencia: la intensidad se relaciona con la energía transportada y la amplitud; la frecuencia determina la energía de cada fotón en el modelo cuántico."
    ]},
    { id: "s11-luz-circuitos", pregunta: "¿Qué cambia entre conectar bombillos en serie y en paralelo?", lineas: [
      "En un circuito **en serie**, la corriente es la misma por todos los elementos y el voltaje se reparte. Si un componente abre el circuito, se interrumpe la corriente en toda la trayectoria.",
      "En **paralelo**, cada rama tiene el mismo voltaje de la fuente y la corriente total se distribuye entre ramas. Si una rama falla, las otras pueden seguir funcionando.",
      "Usa la ley de Ohm V=IR y conserva unidades. En un circuito resistivo, la resistencia equivalente en serie aumenta al sumar resistencias; en paralelo, disminuye respecto de cada resistencia individual."
    ]}
  ],
  bruja: [
    { id: "s11-bruja-condicional", pregunta: "How does a conditional sentence express a real consequence?", lineas: [
      "El **first conditional** describe una situación futura posible: IF + present simple, WILL + verbo en forma base. Ejemplo: 'If the river rises, the villagers will move to higher ground.' La condición es posible, no un hecho que ya haya ocurrido.",
      "El **second conditional** describe una situación hipotética, irreal o menos probable: IF + past simple, WOULD + verbo en forma base. Ejemplo: 'If I had more time, I would analyse the whole report.'",
      "En una pregunta de completar texto (*cloze*), revisa tanto la gramática como el significado. No elijas una forma verbal solo porque te resulte familiar; determina si el texto se refiere a una posibilidad real, una situación hipotética o un hecho pasado."
    ]},
    { id: "s11-bruja-tone", pregunta: "How can I identify the writer's attitude in a passage?", lineas: [
      "El **tono** del autor es la actitud que transmite mediante la selección de palabras y la estructura: puede ser crítico, cauteloso, entusiasta, irónico o neutral. Busca adjetivos valorativos, verbos modales y conectores de contraste.",
      "Una **afirmación** plantea una idea; la evidencia la respalda. Palabras como HOWEVER, THEREFORE, ALTHOUGH y DESPITE muestran cómo se relacionan las ideas, pero esa relación debe tener sentido en toda la oración.",
      "En una pregunta de inferencia, elige la opción respaldada por varias pistas. Descarta respuestas extremas como ALWAYS o NEVER, salvo que el texto las respalde claramente."
    ]}
  ],
  ramiro: [
    { id: "s11-ramiro-continuidad", pregunta: "¿Por qué el agua acelera cuando pasa por una sección más estrecha?", lineas: [
      "Para un fluido ideal e incompresible en régimen estacionario, el **caudal** se conserva: A₁v₁=A₂v₂. Si el área transversal se reduce a la mitad, la rapidez debe duplicarse para mantener el mismo caudal.",
      "La ecuación de **Bernoulli** relaciona presión, energía cinética por volumen y energía potencial gravitatoria. En un tramo horizontal ideal, una mayor rapidez suele corresponder a menor presión estática.",
      "El modelo tiene supuestos: viscosidad despreciable, flujo estacionario y condiciones apropiadas. En tuberías reales hay pérdidas por fricción; no apliques Bernoulli sin reconocer el contexto."
    ]},
    { id: "s11-ramiro-presion", pregunta: "¿Por qué un buzo siente más presión a mayor profundidad?", lineas: [
      "En un líquido en reposo, la presión hidrostática aumenta con la profundidad: P=P₀+ρgh. Depende de la densidad del fluido, la gravedad y la altura de la columna sobre el punto.",
      "A igual profundidad en el mismo líquido, la presión es igual aunque el recipiente tenga distinta forma. La fuerza sobre una superficie depende además del área: F=P·A.",
      "En un problema, separa presión absoluta de presión manométrica y utiliza unidades coherentes. No confundas presión con fuerza: una misma fuerza repartida en mayor área produce menor presión."
    ]}
  ],
  posadera: [
    { id: "s11-posadera-muestreo", pregunta: "¿Por qué una encuesta a los clientes de hoy puede no representar a todos los viajeros?", lineas: [
      "Una muestra debe representar la **población objetivo**. Encuestar solo a quienes se hospedan un martes excluye otros días y perfiles; la selección puede introducir sesgo incluso si se obtienen muchas respuestas.",
      "El muestreo aleatorio da a los elementos probabilidades conocidas de selección. También deben revisarse cobertura, no respuesta, tamaño muestral y margen de error.",
      "En una pregunta Saber 11, diferencia error aleatorio de sesgo sistemático: aumentar el tamaño puede reducir variabilidad, pero no corrige una selección que deja grupos por fuera."
    ]},
    { id: "s11-posadera-interes-real", pregunta: "¿Cómo comparo dos créditos cuando las tasas tienen periodos diferentes?", lineas: [
      "La tasa nominal debe leerse junto con su periodo de capitalización. Para convertir una tasa efectiva anual a efectiva mensual se usa i_m=(1+i_a)^(1/12)-1; dividir entre doce solo es correcto bajo condiciones específicas de una tasa nominal convertible mensualmente.",
      "El interés compuesto se calcula sobre el saldo acumulado. En un crédito, cada cuota puede cubrir intereses del periodo y amortización de capital; por ello el saldo pendiente cambia.",
      "Compara tasas efectivas del mismo horizonte, costos adicionales y plazo. Una cuota más baja no significa necesariamente que el crédito sea más barato si se extiende durante más tiempo."
    ]}
  ],
  tadeo: [
    { id: "s11-tadeo-desviacion", pregunta: "¿Qué revela la desviación estándar que no muestra el promedio?", lineas: [
      "La **media** resume el centro aritmético, mientras la desviación estándar cuantifica la dispersión de los datos alrededor de esa media. Dos cursos pueden promediar 70 puntos y presentar variabilidades muy distintas.",
      "Una desviación alta indica mayor dispersión; una baja, mayor concentración alrededor del promedio. Los valores extremos pueden afectar la media y la desviación, por lo que conviene observar también la mediana y la distribución.",
      "En una comparación, declara qué medida responde la pregunta. No digas que un grupo es mejor solo porque tiene menor dispersión: la dispersión describe variabilidad, no desempeño promedio."
    ]},
    { id: "s11-tadeo-confusion", pregunta: "¿Qué es una variable de confusión en un estudio?", lineas: [
      "Una **variable de confusión** se relaciona con la variable explicativa y con el resultado, y puede hacer parecer que existe un efecto directo cuando parte de la asociación se debe a ese tercer factor.",
      "Por ejemplo, una asociación entre consumo de helado y ahogamientos puede explicarse parcialmente por la temperatura: en días calurosos aumentan ambos fenómenos, sin que uno cause el otro.",
      "Para evaluar causalidad, analiza temporalidad, mecanismos plausibles, variables alternativas y diseño del estudio. Un gráfico de correlación por sí solo no resuelve esas preguntas."
    ]}
  ],
  kale: [
    { id: "s11-kale-suelo", pregunta: "¿Cómo se relacionan el horizonte del suelo y su fertilidad?", lineas: [
      "El suelo presenta horizontes con distinta proporción de materia orgánica, minerales, agua y organismos. El horizonte superficial suele concentrar humus y actividad biológica, aunque sus propiedades varían según clima, relieve y material parental.",
      "La erosión elimina partículas y nutrientes; la compactación reduce porosidad e infiltración. La cobertura vegetal, las terrazas y el manejo de aguas pueden disminuir la pérdida de suelo.",
      "Para analizar un caso, diferencia **meteorización** (alteración de rocas), erosión (desprendimiento y transporte) y sedimentación (depósito). Son procesos relacionados, pero no equivalentes."
    ]},
    { id: "s11-kale-huella", pregunta: "¿Cómo se evalúa si una actividad productiva es sostenible?", lineas: [
      "El desarrollo sostenible busca atender necesidades presentes sin comprometer las futuras. Una evaluación integra dimensiones ambiental, social y económica, no solo producción o rentabilidad inmediata.",
      "Indicadores como consumo de agua por unidad producida, emisiones, recuperación de cobertura vegetal, empleo digno y distribución de beneficios permiten comparar alternativas.",
      "Una solución puede reducir un impacto y trasladar otro a una comunidad distinta. Examina escala, horizonte temporal, grupos afectados y evidencia antes de afirmar que una tecnología es completamente limpia."
    ]}
  ],
  gaspar: [
    { id: "s11-gaspar-poderes", pregunta: "¿Por qué la separación de poderes limita el abuso de autoridad?", lineas: [
      "En Colombia, la estructura estatal distribuye funciones entre ramas **legislativa**, **ejecutiva** y **judicial**, junto con órganos autónomos y de control. La distribución busca evitar la concentración del poder y establecer controles recíprocos.",
      "El Congreso expide leyes y ejerce control político; el Gobierno dirige la administración y ejecuta políticas dentro de la Constitución y la ley; los jueces resuelven controversias y protegen el orden jurídico.",
      "No confundas rama judicial con órganos de control. En un caso, identifica quién tomó la decisión, qué función ejercía y qué mecanismo institucional permite revisar su legalidad."
    ]},
    { id: "s11-gaspar-derechos", pregunta: "¿Cómo se diferencian los derechos fundamentales, sociales y colectivos?", lineas: [
      "Los derechos fundamentales protegen ámbitos esenciales de dignidad y libertad; los **DESC** abarcan derechos económicos, sociales y culturales como salud y educación; los colectivos protegen bienes compartidos, como ambiente sano y espacio público.",
      "La tutela puede proteger derechos fundamentales cuando se cumplen sus requisitos. La acción popular busca proteger derechos e intereses colectivos; el cumplimiento exige hacer efectiva una norma o acto administrativo en los casos previstos.",
      "El mecanismo adecuado depende del derecho, la amenaza y el objetivo de la acción. Una pregunta basada en un caso exige identificar el bien jurídico afectado, no escoger por palabras parecidas."
    ]}
  ],
  sepulturero: [
    { id: "s11-sepulturero-falacia", pregunta: "¿Cómo detecto una generalización apresurada?", lineas: [
      "Una **generalización apresurada** extrae una conclusión amplia a partir de una muestra insuficiente, sesgada o poco diversa. Observar dos casos no permite afirmar automáticamente que toda una población se comporta igual.",
      "También distingue falso dilema —presentar solo dos opciones cuando hay más— y falso consenso —suponer que la opinión propia es compartida por todos—. Identifica la estructura del razonamiento antes de juzgarlo.",
      "Al evaluar una opción, pregunta qué tan representativa es la evidencia y si la conclusión tiene el mismo alcance que los datos. Un caso contrario puede refutar una afirmación universal."
    ]},
    { id: "s11-sepulturero-ironía", pregunta: "¿Cómo identifico ironía en un texto o una caricatura?", lineas: [
      "La **ironía** aparece cuando el sentido comunicado contrasta con el literal. Para reconocerla, relaciona texto, imagen, contexto, exageración y conocimiento compartido; no basta con detectar una palabra aislada.",
      "En una caricatura, los símbolos visuales, el tamaño de los personajes y la exageración pueden expresar una postura crítica. El blanco de la sátira y el problema social representado son claves.",
      "No atribuyas al autor una postura sin evidencia. Distingue lo que dice un personaje, lo que sugiere la imagen y la intención global de la pieza."
    ]}
  ],
  sargento: [
    { id: "s11-sargento-vectores", pregunta: "¿Por qué no se suman las fuerzas como si fueran simples números?", lineas: [
      "La fuerza es una magnitud **vectorial**: tiene módulo, dirección y sentido. Para hallar la resultante, descompón en ejes perpendiculares y suma componentes algebraicamente antes de calcular el módulo.",
      "En un plano, ΣFₓ=m·aₓ y ΣFᵧ=m·aᵧ. Si el objeto está en equilibrio traslacional, ambas sumas son cero; eso no significa que cada fuerza individual sea nula.",
      "Un diagrama de cuerpo libre incluye solo fuerzas externas que actúan sobre el objeto elegido. No dibujes como fuerzas simultáneas el par de acción y reacción si ambos cuerpos no pertenecen al mismo sistema."
    ]},
    { id: "s11-sargento-friccion", pregunta: "¿La fuerza de fricción siempre tiene el mismo valor?", lineas: [
      "La fricción estática se ajusta hasta un máximo aproximado μₛN para impedir el deslizamiento. La fricción cinética actúa cuando hay deslizamiento y se modela como fₖ=μₖN en superficies ideales.",
      "La fricción se opone al movimiento relativo o a su tendencia, no necesariamente al movimiento del objeto respecto del suelo. Una persona puede caminar hacia adelante gracias a la fricción estática del suelo.",
      "Al resolver un caso, identifica si hay deslizamiento, dirección de la tendencia de movimiento, normal y coeficiente. Distingue masa, peso y fuerza normal."
    ]}
  ],
  nayra: [
    { id: "s11-nayra-niveles", pregunta: "¿Por qué disminuye la energía disponible al subir de nivel trófico?", lineas: [
      "Los **productores** incorporan energía, los consumidores la transfieren al alimentarse y los descomponedores transforman materia orgánica. En cada transferencia una parte importante de la energía se disipa como calor por procesos metabólicos.",
      "La energía fluye en una dirección a través del ecosistema; la materia, en cambio, se recicla mediante ciclos biogeoquímicos. Por eso las pirámides de energía no se invierten como algunas pirámides de número o biomasa.",
      "El porcentaje transferido no es una constante universal: depende del ecosistema y del nivel trófico. Usa los valores de una tabla o gráfica del enunciado, en vez de imponer una regla fija."
    ]},
    { id: "s11-nayra-bioindicadores", pregunta: "¿Qué puede revelar la presencia de una especie bioindicadora?", lineas: [
      "Una especie **bioindicadora** aporta información sobre condiciones ambientales por su sensibilidad o tolerancia a determinados factores. Algunas comunidades de macroinvertebrados, por ejemplo, ayudan a evaluar calidad del agua.",
      "Un indicador no mide todo el ecosistema: se interpreta junto con otras variables, como oxígeno disuelto, temperatura, pH y nutrientes. Cambios en abundancia pueden tener varias causas.",
      "En una pregunta de indagación, identifica qué variable refleja el indicador y cuáles explicaciones alternativas habría que controlar antes de concluir que existe contaminación."
    ]}
  ],
  brakko: [
    { id: "s11-brakko-funcion-lineal", pregunta: "¿Cómo interpreto la pendiente de una función en un contexto real?", lineas: [
      "En una función lineal y=mx+b, la **pendiente** m representa la tasa de cambio constante de y respecto de x, mientras b es el valor inicial cuando x=0.",
      "Si una cisterna pierde 12 litros por minuto, la pendiente es −12 L/min. El signo negativo expresa disminución; su magnitud indica cuánto cambia por unidad de tiempo.",
      "Comprueba dominio, unidades e interpretación. Una recta puede ajustarse a un intervalo, pero no debe extrapolarse indefinidamente si el fenómeno tiene límites físicos."
    ]},
    { id: "s11-brakko-sistemas", pregunta: "¿Qué significa el punto de intersección de dos rectas en un problema?", lineas: [
      "Un sistema de dos ecuaciones lineales representa dos condiciones simultáneas. La solución es el par ordenado que satisface ambas ecuaciones; gráficamente corresponde a su intersección cuando existe una única.",
      "Rectas paralelas distintas representan un sistema sin solución; rectas coincidentes, infinitas soluciones. En un problema económico, la intersección puede representar el precio y la cantidad donde dos condiciones se cumplen a la vez.",
      "Sustituye la solución en las dos ecuaciones y revisa si las unidades y restricciones del contexto tienen sentido."
    ]}
  ],
  caronte: [
    { id: "s11-caronte-citas", pregunta: "¿Cómo se evalúa una cita como evidencia en un texto argumentativo?", lineas: [
      "Una cita aporta evidencia solo si es pertinente, verificable y representa fielmente la fuente. Debes considerar autoría, fecha, método, contexto y si el fragmento está presentado sin recortes que alteren su sentido.",
      "Un testimonio puede ser relevante para conocer una experiencia, pero no siempre permite estimar la frecuencia de un fenómeno en toda la población. El tipo de evidencia debe corresponder a la afirmación.",
      "Distingue autoridad experta de apelación a la autoridad: mencionar a una persona famosa no demuestra una afirmación si su experiencia no es pertinente o no se ofrecen razones verificables."
    ]},
    { id: "s11-caronte-cohesion", pregunta: "¿Cómo se reconstruye la relación entre párrafos de un texto?", lineas: [
      "La **cohesión** se construye con conectores, pronombres, sustituciones léxicas y referencias que enlazan ideas. La coherencia depende de que esas ideas formen una unidad con sentido global.",
      "Un conector causal presenta causa o consecuencia; uno concesivo introduce una dificultad que no invalida la idea principal; uno adversativo contrapone perspectivas. Su función depende de la relación entre enunciados.",
      "Si una oración se reubica, revisa los referentes y la progresión temática. Una frase puede ser gramaticalmente correcta y aun así romper la secuencia argumentativa."
    ]}
  ],
  mefisto: [
    { id: "s11-mefisto-conteo", pregunta: "¿Cuándo uso permutaciones y cuándo combinaciones?", lineas: [
      "En una **permutación**, el orden importa; en una combinación, solo importa qué elementos se seleccionan. Elegir presidente y secretario entre cinco personas no es lo mismo que elegir dos representantes sin cargos.",
      "Para seleccionar r elementos de n sin importar el orden se usa C(n,r)=n!/[r!(n−r)!]. Si el orden importa y no hay repetición, P(n,r)=n!/(n−r)!.",
      "Antes de calcular, define el experimento, si hay reemplazo y si cambia el resultado al intercambiar el orden. La fórmula se elige por el significado del conteo, no por el tamaño de los números."
    ]},
    { id: "s11-mefisto-bayes", pregunta: "¿Cómo cambia una probabilidad cuando aparece nueva evidencia?", lineas: [
      "La probabilidad condicional P(A|B) mide la probabilidad de A cuando se sabe que B ocurrió. El teorema de Bayes permite invertir la condición: P(A|B)=P(B|A)P(A)/P(B), si P(B)>0.",
      "Una prueba positiva no significa automáticamente que una persona tenga una condición: también importan la prevalencia y la tasa de falsos positivos. La probabilidad previa cambia cómo se interpreta el resultado.",
      "En un problema, separa sensibilidad, especificidad y prevalencia. Construir una tabla de frecuencias naturales suele evitar confundir P(prueba positiva|condición) con P(condición|prueba positiva)."
    ]}
  ],
  alma: [
    { id: "s11-alma-homeostasis", pregunta: "¿Cómo se regula la glucosa cuando aumenta después de comer?", lineas: [
      "Al elevarse la glucosa sanguínea, las células beta del páncreas secretan **insulina**, que favorece la captación y almacenamiento de glucosa. Cuando la glucosa disminuye, el glucagón favorece su liberación desde reservas hepáticas.",
      "Este circuito es un ejemplo de **retroalimentación negativa**: la respuesta reduce la desviación respecto del intervalo regulado. El sistema nervioso y el endocrino coordinan respuestas mediante señales eléctricas y químicas.",
      "En un caso experimental, relaciona concentración de glucosa, hormona medida y momento de muestreo. No concluyas que una hormona aumenta si la gráfica muestra el efecto contrario."
    ]},
    { id: "s11-alma-osmosis", pregunta: "¿Por qué una célula puede hincharse o encogerse en una solución?", lineas: [
      "La **ósmosis** es el movimiento neto de agua a través de una membrana semipermeable por diferencias en potencial hídrico. En una solución hipotónica el agua tiende a entrar; en una hipertónica tiende a salir.",
      "Las células animales pueden hincharse en un medio muy hipotónico y encogerse en uno hipertónico. Las células vegetales tienen pared celular, que limita la expansión y contribuye a la turgencia.",
      "Distingue tonicidad de concentración total de solutos: importa qué solutos atraviesan o no la membrana. Una pregunta con datos puede pedirte predecir la dirección del flujo de agua."
    ]}
  ],
  valkiria: [
    { id: "s11-valkiria-impulso", pregunta: "¿Por qué una zona acolchada reduce la fuerza promedio en una colisión?", lineas: [
      "El **impulso** es el cambio de cantidad de movimiento: J=Δp=F_prom·Δt. Si el cambio de momento es similar, aumentar el tiempo de contacto reduce la fuerza promedio.",
      "Cinturones, cascos y superficies deformables administran la transferencia de momento y energía, aunque no eliminan todas las lesiones. La conservación de la cantidad de movimiento se analiza para el sistema y durante el intervalo de interacción.",
      "No confundas impulso con fuerza ni energía cinética con momento. Sus unidades y relaciones son distintas: N·s equivale a kg·m/s."
    ]},
    { id: "s11-valkiria-potencia", pregunta: "¿Cómo puede una máquina realizar el mismo trabajo en menos tiempo?", lineas: [
      "La **potencia** es la rapidez con que se transfiere energía o se realiza trabajo: P=W/t. Dos máquinas pueden hacer el mismo trabajo, pero la que tarda menos tiempo desarrolla mayor potencia media.",
      "El trabajo de una fuerza constante es W=F·d·cos(θ). Una fuerza perpendicular al desplazamiento realiza trabajo nulo en ese modelo, aunque siga cambiando la dirección del movimiento.",
      "En un problema, identifica el ángulo entre fuerza y desplazamiento, convierte unidades y distingue potencia de eficiencia: una máquina potente no necesariamente aprovecha mejor la energía."
    ]}
  ],
  aldric: [
    { id: "s11-aldric-independencia", pregunta: "¿Por qué la independencia no produjo de inmediato un Estado nacional estable?", lineas: [
      "La independencia abrió disputas sobre soberanía, representación, organización territorial, fiscalidad y relación entre provincias. El conflicto entre **centralismo y federalismo** expresó proyectos distintos sobre dónde debía concentrarse la autoridad.",
      "La construcción del Estado fue un proceso prolongado, con guerras civiles, cambios constitucionales y tensiones regionales. No debe interpretarse como una transición lineal ni como una sociedad con intereses homogéneos.",
      "Al comparar fuentes, diferencia el proyecto político que defiende cada actor, su contexto y sus intereses. Una fecha de proclamación no explica por sí sola la consolidación institucional."
    ]},
    { id: "s11-aldric-frente-nacional", pregunta: "¿Qué efectos tuvo el Frente Nacional sobre el sistema político colombiano?", lineas: [
      "El **Frente Nacional** fue un acuerdo de alternancia presidencial y reparto paritario de cargos entre Liberal y Conservador, desarrollado entre 1958 y 1974, tras un periodo de violencia y dictadura.",
      "Contribuyó a reducir la confrontación bipartidista institucional, pero restringió la competencia de otras fuerzas políticas y no resolvió causas estructurales de violencia, desigualdad y exclusión.",
      "Una interpretación histórica rigurosa evalúa simultáneamente estabilidad institucional, exclusión política y transformaciones sociales. Evita describir el periodo como un éxito total o un fracaso absoluto."
    ]}
  ],
  kira: [
    { id: "s11-kira-fuentes-digitales", pregunta: "¿Cómo verifico una afirmación que circula en redes sociales?", lineas: [
      "Separa afirmación, evidencia y opinión. Rastrea la **fuente primaria**, fecha, autoría, lugar y método; revisa si una imagen o cifra corresponde al contexto que se le atribuye.",
      "La corroboración requiere fuentes independientes. Muchos perfiles que reproducen el mismo comunicado no constituyen verificaciones autónomas; busca documentos originales, bases de datos y explicaciones metodológicas.",
      "También evalúa intereses, omisiones y lenguaje emocional. Una fuente puede ser parcial y contener datos verdaderos, pero su afirmación necesita contraste y contexto."
    ]},
    { id: "s11-kira-causalidad", pregunta: "¿Cómo se distingue una explicación causal de una simple coincidencia?", lineas: [
      "Una explicación causal necesita temporalidad, mecanismo plausible y evidencia que descarte explicaciones alternativas. La **correlación espuria** aparece cuando dos variables se mueven juntas sin que una cause a la otra.",
      "Un estudio observacional puede identificar asociaciones valiosas, pero debe controlar variables de confusión. Un experimento aleatorizado ayuda a estimar efectos cuando es ético y viable.",
      "En Lectura Crítica, identifica si el autor presenta datos correlacionales como prueba causal. Una conclusión puede exceder la evidencia aunque las cifras citadas sean correctas."
    ]}
  ],
  thorgar: [
    { id: "s11-thorgar-endocrino", pregunta: "¿Cómo se coordinan el sistema nervioso y el endocrino?", lineas: [
      "El sistema nervioso transmite señales mediante impulsos eléctricos y neurotransmisores; el endocrino libera **hormonas** al medio interno, muchas veces a través de la sangre. Ambos coordinan respuestas y mantienen la homeostasis.",
      "Las hormonas actúan en células que poseen receptores específicos. La respuesta depende de la hormona, el receptor, el tejido y la concentración; no todas las células responden igual a una misma señal.",
      "En una situación de estrés, integra sistema nervioso, glándulas y órganos efectores. Relaciona estímulo, señal, órgano diana y respuesta, en vez de memorizar cada sistema por separado."
    ]},
    { id: "s11-thorgar-ecosistema", pregunta: "¿Qué diferencia hay entre el flujo de energía y el ciclo de la materia?", lineas: [
      "La energía entra principalmente como radiación solar, se transforma mediante fotosíntesis y pasa entre niveles tróficos; una fracción se disipa como calor. Por eso el flujo energético es unidireccional.",
      "Elementos como carbono, nitrógeno y fósforo circulan entre atmósfera, agua, suelo y organismos mediante ciclos biogeoquímicos. Los descomponedores liberan nutrientes al transformar materia orgánica.",
      "Si se altera la descomposición o se añade fertilizante en exceso, pueden cambiar disponibilidad de nutrientes, productividad y oxígeno disuelto. Usa la red de relaciones para prever efectos indirectos."
    ]}
  ],
  vulkan: [
    { id: "s11-vulkan-ph", pregunta: "¿Qué significa que una solución tenga pH 3 en comparación con otra de pH 5?", lineas: [
      "El **pH** se define como −log₁₀[H⁺] en una aproximación de soluciones diluidas. Una diferencia de una unidad representa un factor de diez en concentración de iones hidrógeno; pH 3 tiene cien veces más [H⁺] que pH 5.",
      "A 25 °C, una solución con pH menor que 7 se clasifica como ácida, pH 7 como neutra y mayor que 7 como básica, bajo las condiciones usuales. La neutralidad depende de la temperatura.",
      "No interpretes la escala como lineal. Al comparar pH, calcula potencias de diez y distingue concentración de H⁺ de concentración de OH⁻."
    ]},
    { id: "s11-vulkan-equilibrio", pregunta: "¿Qué predice el principio de Le Châtelier cuando se modifica un equilibrio?", lineas: [
      "Un sistema en **equilibrio químico** mantiene iguales las velocidades de las reacciones directa e inversa, no concentraciones necesariamente iguales. Si se cambia concentración, presión o temperatura, el sistema puede desplazarse hacia una nueva composición de equilibrio.",
      "En un equilibrio gaseoso, aumentar la presión por compresión favorece el lado con menos moles de gas, si la temperatura se mantiene. Un catalizador acelera la llegada al equilibrio, pero no modifica la constante K.",
      "La temperatura sí cambia K según el carácter endotérmico o exotérmico de la reacción. Analiza exactamente qué variable cambia antes de predecir el desplazamiento."
    ]}
  ],
};
