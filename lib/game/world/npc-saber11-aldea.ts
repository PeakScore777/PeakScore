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
        "¡Quieto ahí, mijo! En mi botica nadie prueba una pócima desconocida. Primero identificamos sus propiedades con un **indicador ácido-base**: es una sustancia que cambia de color según el pH. El papel tornasol, por ejemplo, ofrece una pista, pero para medir mejor usamos una escala.",
        "El **pH** se relaciona con la concentración de iones hidrógeno: en el modelo escolar, pH menor que 7 indica acidez, pH 7 neutralidad y pH mayor que 7 basicidad a 25 °C. La escala es logarítmica: bajar una unidad de pH representa multiplicar por diez la concentración de H⁺.",
        "Cuando un ácido reacciona con una base ocurre una **neutralización**. En el caso típico de un ácido y un hidróxido, los productos son agua y una sal: HCl + NaOH → NaCl + H₂O. En una titulación añades una disolución de concentración conocida hasta llegar al punto de equivalencia.",
        "Ejemplo de la aldea: si una muestra tiene pH 3 y otra pH 5, la primera tiene cien veces más concentración de H⁺ en el modelo ideal. No digas que es solo «dos veces más ácida». En Saber 11, revisa temperatura, concentración y sustancias antes de concluir qué ocurre."
      ]
    },
    {
      id: "s11-aldea-rosa-organica",
      pregunta: "¿Qué tienen en común el aceite, el alcohol de una tintura y el aroma de una fruta?",
      lineas: [
        "¡Acércate al estante de esencias! Muchos de esos preparados contienen **compuestos orgánicos**, sustancias cuyo esqueleto está basado en carbono. El carbono puede formar cadenas y anillos, y unirse a otros elementos; por eso existe una enorme variedad de moléculas con propiedades distintas.",
        "Los **hidrocarburos** contienen carbono e hidrógeno. Los alcanos tienen enlaces sencillos entre carbonos; los alquenos poseen al menos un doble enlace y los alquinos al menos un triple enlace. La presencia de enlaces múltiples modifica la estructura y la reactividad.",
        "El **grupo funcional** ayuda a clasificar una molécula: los alcoholes contienen –OH; los ácidos carboxílicos, –COOH; los aldehídos, –CHO; las cetonas tienen un grupo carbonilo dentro de la cadena; y muchos ésteres presentan –COO– y aromas característicos. No confundas el grupo funcional con toda la molécula.",
        "Cuando compares dos fórmulas, busca primero la cadena de carbonos y luego el grupo funcional. En una pregunta Saber 11, la estructura permite inferir propiedades y posibles reacciones; el olor o el nombre comercial no bastan para identificar una sustancia."
      ]
    }
  ],
  chia: [
    {
      id: "s11-aldea-chia-conjuntos",
      pregunta: "¿Cómo cuento a los aldeanos que saben curar hierbas y también leer mapas?",
      lineas: [
        "¡Tengo una misión para ti! En el registro de la aldea, A será el conjunto de quienes conocen hierbas y B el de quienes leen mapas. El **conjunto universo** contiene a todas las personas que estamos estudiando; sin definirlo, no sabríamos qué significa estar fuera de A o de B.",
        "La **unión** A ∪ B reúne a quienes pertenecen a A, a B o a ambos. La **intersección** A ∩ B recoge a quienes cumplen las dos condiciones. La diferencia A − B conserva a quienes están en A pero no en B; el complemento reúne a quienes quedan fuera del conjunto dentro del universo.",
        "Supón que 18 aldeanos conocen hierbas, 14 leen mapas y 6 hacen ambas cosas. Entonces n(A ∪ B) = 18 + 14 − 6 = 26. Restamos la intersección porque esas seis personas ya fueron contadas en los dos grupos.",
        "Dibuja un diagrama de Venn y coloca primero el dato de la intersección; después completa las regiones exclusivas. En Saber 11, cuidado con expresiones como «solo A», «al menos uno» y «ninguno»: cada una describe una región diferente del diagrama."
      ]
    },
    {
      id: "s11-aldea-chia-logica",
      pregunta: "¿Cómo descubro si una pista del acertijo puede ser verdadera?",
      lineas: [
        "¡El guardia dejó tres pistas en la puerta! Para analizarlas usamos **proposiciones**: enunciados que pueden ser verdaderos o falsos. Una pregunta o una orden no es una proposición porque no afirma algo que podamos evaluar como verdadero o falso.",
        "La negación NO P invierte el valor de verdad; la conjunción P Y Q solo es verdadera si ambas lo son; la disyunción P O Q es verdadera si al menos una lo es. La condicional «si P, entonces Q» solo resulta falsa cuando P es verdadera y Q es falsa.",
        "Ejemplo: «Si la campana suena, el puente se abre». Que la campana haya sonado y el puente se haya abierto confirma el caso, pero ver el puente abierto no demuestra por sí solo que sonó la campana: pudo abrirse por otra causa. Eso evita la falacia de afirmar el consecuente.",
        "También vigila los **cuantificadores**: «todos» se refuta con un contraejemplo; «algunos» solo exige un caso; «ninguno» afirma ausencia total. Cuando una opción cambia «algunos» por «todos», ha cambiado el alcance lógico, aunque use casi las mismas palabras."
      ]
    }
  ],
  iraca: [
    {
      id: "s11-aldea-iraca-carbono",
      pregunta: "¿Adónde va el carbono de los árboles cuando cae la noche?",
      lineas: [
        "Siéntate junto a la laguna y mira el bosque. El **carbono** no desaparece cuando cae una hoja: circula entre atmósfera, agua, suelo y seres vivos. Esos lugares donde se acumula se llaman reservorios; los procesos que lo mueven entre ellos son flujos.",
        "Durante la **fotosíntesis**, las plantas incorporan dióxido de carbono y forman moléculas orgánicas usando energía luminosa. En la respiración celular, plantas, animales y microorganismos degradan moléculas orgánicas y liberan CO₂. La combustión también devuelve carbono a la atmósfera.",
        "Cuando una hoja cae, los descomponedores transforman su materia. Parte del carbono pasa al suelo y otra parte vuelve al aire como CO₂; en ambientes acuáticos también puede disolverse. La fotosíntesis retira carbono de la atmósfera, pero la respiración y la descomposición continúan día y noche.",
        "Si la aldea tala y quema el bosque, aumenta la liberación rápida de carbono y reduce la biomasa que podría almacenarlo. En una gráfica, distingue **reservorio** de **flujo** y compara escalas de tiempo: no es lo mismo liberar carbono en días que almacenarlo durante siglos."
      ]
    },
    {
      id: "s11-aldea-iraca-nitrogeno",
      pregunta: "¿Por qué las plantas no pueden alimentarse directamente del nitrógeno del aire?",
      lineas: [
        "El aire contiene mucho nitrógeno molecular (N₂), pero sus dos átomos están unidos por un enlace muy estable. La mayoría de las plantas no puede aprovechar directamente ese gas; necesita que ciertos microorganismos lo transformen en compuestos utilizables.",
        "En la **fijación**, bacterias convierten N₂ en amoníaco o compuestos relacionados. La **nitrificación** transforma amonio en nitritos y luego nitratos; las plantas asimilan nitrógeno, y al descomponerse los organismos ocurre la amonificación. La **desnitrificación** devuelve nitrógeno gaseoso a la atmósfera.",
        "Ejemplo: si el suelo pierde microorganismos fijadores, puede disminuir el nitrógeno disponible y limitar el crecimiento de los cultivos. Pero añadir fertilizante sin control tampoco resuelve todo: el exceso de nitratos puede llegar al río y alimentar proliferaciones de algas.",
        "Ese enriquecimiento excesivo de nutrientes puede causar **eutrofización**: crecen algas, su descomposición consume oxígeno y pueden morir organismos acuáticos. En Saber 11, relaciona causa, proceso y evidencia; no confundas nitrificación con fijación ni supongas que todo fertilizante queda en el suelo."
      ]
    }
  ],
  tomas: [
    {
      id: "s11-aldea-tomas-controles",
      pregunta: "¿Cómo compruebo que una medicina funciona y no fue pura casualidad?",
      lineas: [
        "Déjame abrir mi cuaderno de campo. Una investigación comienza con una pregunta y una **hipótesis comprobable**. Luego se define qué factor cambia, qué resultado se mide y cuáles condiciones deben mantenerse para que la comparación tenga sentido.",
        "La **variable independiente** es el factor que el investigador modifica; la **dependiente** es la respuesta que mide. Las variables de control se mantienen constantes. Un grupo de comparación ayuda a estimar qué habría ocurrido sin el tratamiento.",
        "Imagina que probamos una nueva crema para una picadura. Si el grupo tratado también recibe más agua, descansa más y evita el sol, no sabremos qué produjo la mejoría. La aleatorización puede repartir factores entre grupos; un control positivo verifica que el procedimiento pueda detectar un efecto conocido y uno negativo ayuda a identificar resultados que aparecen sin el tratamiento.",
        "La **replicación** permite saber si el patrón se repite y reduce el peso de resultados accidentales. En Saber 11, identifica qué cambió, qué se midió, qué se comparó y qué factores podrían confundir la conclusión. Una hipótesis apoyada por datos no se convierte automáticamente en una verdad universal."
      ]
    },
    {
      id: "s11-aldea-tomas-medicion",
      pregunta: "¿Por qué dos escribanos pueden medir el mismo saco y obtener cifras distintas?",
      lineas: [
        "Porque medir no es leer una verdad perfecta en una balanza. Toda medición tiene **incertidumbre**, relacionada con la resolución del instrumento, el procedimiento y las variaciones del objeto o del observador. Por eso una cifra medida debe acompañarse de unidades y una precisión razonable.",
        "El **error aleatorio** hace que las mediciones varíen unas respecto de otras; el **error sistemático** desplaza los resultados en una dirección, por ejemplo cuando la balanza está mal calibrada. Repetir ayuda a estimar la variabilidad, pero no corrige por sí solo un instrumento defectuoso.",
        "La **precisión** se refiere a qué tan agrupadas quedan varias mediciones; la **exactitud**, a qué tan cerca está el resultado del valor de referencia. Un arquero puede disparar siempre al mismo lugar y aun así fallar el blanco: sería preciso, pero no exacto.",
        "Antes de comparar resultados, revisa unidades, escala, calibración, número de repeticiones y valores atípicos. Si una gráfica no comienza en cero, el efecto visual puede exagerarse. En Saber 11, describe lo que muestran los datos sin afirmar más de lo que la medición permite."
      ]
    }
  ],
  efrain: [
    {
      id: "s11-aldea-efrain-herencia",
      pregunta: "¿Por qué dos hermanos pueden heredar rasgos distintos de sus padres?",
      lineas: [
        "En la mina encontramos vetas parecidas, pero no idénticas. Algo semejante ocurre con los genes: un **gen** es una región de ADN relacionada con un producto funcional, y sus distintas versiones se llaman **alelos**. Cada persona suele recibir una copia de cada gen autosómico de cada progenitor.",
        "El **genotipo** describe la combinación de alelos; el **fenotipo** es el conjunto de características observables, resultado de la interacción entre genes y ambiente. Para un gen con dos alelos, AA y aa son homocigotos; Aa es heterocigoto.",
        "En el cruce Aa × Aa, cada progenitor puede aportar A o a. El cuadro de Punnett produce probabilidades genotípicas de 1 AA : 2 Aa : 1 aa. Si A muestra dominancia completa, la proporción fenotípica esperada es 3:1; eso es una expectativa estadística, no una promesa para cada familia.",
        "¡Ojo, aprendiz! Dominante no significa más común, más fuerte ni mejor. Además, no todos los rasgos siguen dominancia completa: existen codominancia, dominancia incompleta y herencia poligénica. En el examen, identifica primero el modelo de herencia que describe el enunciado."
      ]
    },
    {
      id: "s11-aldea-efrain-mutaciones",
      pregunta: "¿Todo cambio en el pergamino del ADN enferma a quien lo hereda?",
      lineas: [
        "No todo cambio en el ADN es una maldición. Una **mutación** es una alteración de la secuencia de nucleótidos: puede sustituir una base, insertar otras o eliminar algunas. Su efecto depende de dónde ocurre y de cómo afecta la información genética.",
        "En la **transcripción**, una región de ADN sirve de molde para sintetizar ARN. Después, durante la **traducción**, el ribosoma lee codones del ARN mensajero; cada codón especifica un aminoácido o una señal de terminación, mientras el ARN de transferencia lleva los aminoácidos.",
        "Una sustitución puede ser silenciosa si el nuevo codón especifica el mismo aminoácido, puede cambiar un aminoácido o producir una señal de parada. Una inserción o eliminación que no sea múltiplo de tres en una región codificante puede desplazar el marco de lectura y alterar muchos codones posteriores.",
        "Para resolver un caso sigue la cadena: ADN → ARN → secuencia de aminoácidos → proteína → posible efecto en el fenotipo. No saltes de «hubo mutación» a «habrá enfermedad»: algunas no cambian la proteína, otras afectan su función y otras pueden ser neutras o incluso beneficiosas según el contexto."
      ]
    }
  ],
  guardiana: [
    {
      id: "s11-aldea-guardiana-poblaciones",
      pregunta: "¿Puede crecer una manada para siempre aunque el bosque tenga comida limitada?",
      lineas: [
        "He vigilado este bosque durante años: cuando hay alimento y espacio, una población puede aumentar; cuando los recursos escasean, aparecen competencia, enfermedad, migración y otros límites. El **crecimiento exponencial** describe un aumento proporcional al tamaño poblacional bajo condiciones ideales.",
        "La **capacidad de carga** es el tamaño poblacional que un ambiente puede sostener durante cierto tiempo. El modelo logístico representa un crecimiento que se desacelera al acercarse a esa capacidad, pero la naturaleza real no mantiene un número fijo e inmóvil.",
        "Si una manada crece más rápido que la recuperación de sus presas, al principio puede parecer poderosa; después puede reducir su alimento y caer. Una sequía, un incendio o la llegada de una especie nueva también puede cambiar la capacidad de carga.",
        "En una gráfica, busca si la curva crece sin límite, se estabiliza o sobrepasa temporalmente los recursos. No confundas capacidad de carga con un máximo eterno: es una estimación que depende del ambiente y de la escala temporal del estudio."
      ]
    },
    {
      id: "s11-aldea-guardiana-deriva",
      pregunta: "¿Por qué una población pequeña puede cambiar aunque nadie esté intentando adaptarse?",
      lineas: [
        "La evolución no tiene un plan ni aparece porque una criatura «necesite» cambiar. La **deriva genética** modifica por azar las frecuencias de los alelos entre generaciones; sus efectos suelen ser más intensos en poblaciones pequeñas.",
        "La **selección natural** ocurre cuando las variantes heredables se asocian con diferencias en supervivencia o reproducción dentro de un ambiente. El **flujo génico** mueve alelos entre poblaciones mediante individuos o gametos que migran y se reproducen; las mutaciones originan nuevas variantes.",
        "Imagina que una tormenta deja vivos, por casualidad, pocos individuos de una manada. Los alelos de esos sobrevivientes pueden quedar sobrerrepresentados en la siguiente generación: es un **cuello de botella**. Si unos pocos fundan una población nueva, puede aparecer un efecto fundador.",
        "Compara los mecanismos: selección no es lo mismo que azar, y migración no es lo mismo que mutación. Para explicar un caso evolutivo, busca cambios heredables a través de generaciones y no atribuyas a un individuo una adaptación que ocurre en poblaciones."
      ]
    }
  ],
  luz: [
    {
      id: "s11-aldea-luz-lentes",
      pregunta: "¿Cómo logra el curandero hacer que una lente agrande las letras del libro?",
      lineas: [
        "Trae el manuscrito, pero no acerques la vela al pergamino. Una lente cambia la dirección de los rayos por **refracción**, que ocurre cuando la luz pasa de un medio a otro con distinto índice de refracción. La relación entre ángulo y medio se describe mediante la ley de Snell.",
        "Una lente **convergente** puede reunir rayos paralelos en un foco real; una **divergente** los separa como si procedieran de un foco virtual. La distancia focal depende de la forma de la lente y de los materiales que la componen.",
        "Con una lupa convergente, si el objeto está entre la lente y su foco, se forma una imagen virtual, derecha y aumentada. Si el objeto está más allá de la distancia focal, puede formarse una imagen real e invertida. Por eso una lente no «agranda siempre».",
        "En Saber 11, dibuja los rayos principales y localiza el objeto respecto del foco antes de escoger la respuesta. Distingue **reflexión** —la luz rebota en una superficie— de **refracción** —cambia de dirección al pasar entre medios—."
      ]
    },
    {
      id: "s11-aldea-luz-sonido",
      pregunta: "¿Por qué mi voz retumba en el templo y parece cambiar cuando se acerca un jinete?",
      lineas: [
        "En el templo de piedra tu voz rebota en las paredes: eso es **reflexión del sonido**. El sonido es una onda mecánica, necesita un medio material y, en el aire, se propaga principalmente como una onda longitudinal mediante compresiones y rarefacciones.",
        "La **frecuencia** mide cuántas oscilaciones ocurren por segundo y se relaciona con el tono; la **amplitud** se relaciona con la intensidad. La rapidez, longitud de onda y frecuencia cumplen v = λf en un medio determinado.",
        "Si el jinete se acerca mientras hace sonar una campana, puedes percibir una frecuencia mayor; cuando se aleja, una menor. Ese cambio aparente por movimiento relativo se llama **efecto Doppler**. No significa que la campana haya cambiado su frecuencia propia.",
        "Un eco se distingue cuando la reflexión llega con suficiente retraso; la reverberación mezcla muchas reflexiones cercanas. En una pregunta, separa tono de volumen y revisa si cambia la fuente, el observador o el medio de propagación."
      ]
    }
  ],
  bruja: [
    {
      id: "s11-aldea-bruja-past-present-perfect",
      pregunta: "How do I tell whether a spell happened in the past or still matters now?",
      lineas: [
        "Come closer, apprentice. The **Past Simple** describes a finished event at a definite past time: 'The villagers found the lost key yesterday.' Watch for time markers such as YESTERDAY, LAST NIGHT, TWO DAYS AGO and IN 1819.",
        "The **Present Perfect** uses HAVE/HAS + past participle. It links a past event or experience with the present: 'The villagers have found the key, so the gate is open.' The exact finished time is not the focus; the present result or experience is.",
        "Compare these examples: 'I visited the castle last winter' gives a finished time, so Past Simple fits. 'I have visited the castle twice' reports life experience without naming a finished time. Regular verbs often add -ed; irregular verbs need their past participle form.",
        "In a Saber 11 gap-fill task, read the whole sentence and its time expression before choosing. Do not use Present Perfect with a finished time such as YESTERDAY; also check subject agreement: SHE HAS, but THEY HAVE."
      ]
    },
    {
      id: "s11-aldea-bruja-modals-passive",
      pregunta: "How can I give orders, advice and warnings in the village rules?",
      lineas: [
        "Every guild needs clear rules. **Modal verbs** express ability, permission, advice, obligation or possibility: CAN (ability or permission), SHOULD (advice), MUST (strong obligation), HAVE TO (necessity) and MIGHT (possibility). The main verb after most modals stays in its base form.",
        "Say 'You must protect the library', not 'You must to protect'. For a prohibition, MUST NOT means something is forbidden; DON'T HAVE TO means it is not necessary. Those meanings are different, even though both may sound like a negative order.",
        "The **passive voice** focuses on the receiver of an action: BE + past participle. 'The ancient book was hidden by the guards.' If the agent is unknown or unimportant, we can omit it: 'The bridge was repaired.' The tense is carried by BE.",
        "For Saber 11, identify the subject, time and intended meaning before choosing the form. Check whether the sentence needs active or passive voice, and make sure the auxiliary agrees: 'The scroll was written', but 'The scrolls were written'."
      ]
    }
  ],
  ramiro: [
    {
      id: "s11-aldea-ramiro-arquimedes",
      pregunta: "¿Por qué una barca de madera flota y una piedra se hunde?",
      lineas: [
        "¡Sube a la barca, pero reparte el peso! El **principio de Arquímedes** establece que un cuerpo sumergido recibe un empuje hacia arriba igual al peso del fluido que desplaza: E = ρ · g · V desplazado. La densidad del fluido y el volumen sumergido determinan ese empuje.",
        "Un objeto flota en equilibrio cuando el empuje puede igualar su peso antes de quedar completamente sumergido. Por eso importa la **densidad promedio** del objeto, incluidos los espacios con aire: un barco de acero puede flotar porque su casco hueco desplaza suficiente agua.",
        "Si el peso del cuerpo supera el empuje máximo que puede recibir al estar totalmente sumergido, se hunde. Si el empuje supera su peso, asciende hasta que el volumen sumergido disminuye y las fuerzas se equilibran.",
        "En un ejercicio, identifica el fluido, la densidad, el volumen desplazado y el peso. No concluyas que todo objeto pesado se hunde: compara fuerzas. Tampoco confundas densidad con masa; dos objetos de igual masa pueden desplazar volúmenes distintos."
      ]
    },
    {
      id: "s11-aldea-ramiro-pascal",
      pregunta: "¿Cómo levanta una prensa hidráulica una carreta con un empujón pequeño?",
      lineas: [
        "¡Mira esta prensa! El **principio de Pascal** dice que un cambio de presión aplicado a un fluido confinado se transmite a todo el fluido y a las paredes del recipiente. La presión es fuerza dividida entre área: P = F/A.",
        "En una prensa ideal, la presión en ambos pistones es igual: F₁/A₁ = F₂/A₂. Si el segundo pistón tiene un área diez veces mayor, puede ejercer una fuerza diez veces mayor, siempre que las condiciones del modelo se cumplan.",
        "La ventaja de fuerza tiene un costo: el pistón pequeño debe desplazarse una distancia mayor que el grande. En el modelo ideal se conserva el trabajo; la máquina no crea energía, transforma fuerza y desplazamiento.",
        "En Saber 11, escribe primero la igualdad de presiones y despeja la incógnita con unidades coherentes. No confundas presión con fuerza: una fuerza igual aplicada sobre un área mayor produce una presión menor."
      ]
    }
  ],
  posadera: [
    {
      id: "s11-aldea-posadera-inflacion",
      pregunta: "¿Por qué las mismas monedas compran menos pan al final del invierno?",
      lineas: [
        "¡Los viajeros se quejan del precio del pan! Cuando sube de manera sostenida el **nivel general de precios**, hablamos de inflación. Que una sola mercancía aumente por una mala cosecha no basta, por sí solo, para decir que toda la economía tiene inflación.",
        "Un índice de precios sigue una canasta de bienes y servicios a lo largo del tiempo. La inflación mide el cambio porcentual de ese índice. El **ingreso nominal** es el dinero recibido; el **ingreso real** representa cuánto puede comprar después de considerar los precios.",
        "Ejemplo: si tus monedas aumentan 5 % pero la canasta que compras sube 8 %, tu poder adquisitivo disminuye aproximadamente. No basta con mirar cuánto dinero entra a la bolsa; hay que comparar la evolución de precios e ingresos.",
        "En una pregunta, diferencia el precio de un producto, el nivel general de precios, inflación y poder adquisitivo. La inflación puede tener distintas causas —demanda, costos o expectativas—, así que no atribuyas todo aumento a una sola razón sin revisar la evidencia."
      ]
    },
    {
      id: "s11-aldea-posadera-amortizacion",
      pregunta: "¿Por qué una deuda no baja tanto como esperaba después de pagar una cuota?",
      lineas: [
        "Ven, revisemos tu libro de cuentas. En un crédito, cada cuota suele cubrir **intereses** del periodo y **amortización** del capital. Los intereses se calculan sobre el saldo pendiente; la amortización reduce la deuda principal.",
        "Si debes 1 000 000 de monedas y la tasa mensual es 2 %, al comienzo los intereses del mes son 20 000. Si pagas una cuota de 80 000, bajo este modelo simple 20 000 cubren intereses y 60 000 reducen el capital, antes de considerar otros cargos.",
        "En una cuota fija, la proporción de intereses y capital cambia con el tiempo: al inicio suele pesar más el interés porque el saldo es mayor; conforme baja el saldo, aumenta la parte que amortiza capital. Por eso una cuota no equivale a una reducción igual del monto total adeudado.",
        "Compara tasas efectivas del mismo periodo, plazo, comisiones y total pagado. Una cuota pequeña puede esconder un costo mayor si el crédito dura más años. En Saber 11, identifica tasa, periodicidad, saldo y qué pregunta exactamente el enunciado."
      ]
    }
  ],
  tadeo: [
    {
      id: "s11-aldea-tadeo-cuartiles",
      pregunta: "¿Cómo descubro si la mitad de mis viajeros camina mucho más que la otra mitad?",
      lineas: [
        "Ordena primero los tiempos de viaje. La **mediana** divide los datos ordenados en dos mitades; el primer cuartil Q1 marca aproximadamente el 25 % inferior y el tercero Q3 el 75 %. El rango intercuartílico es RIC = Q3 − Q1.",
        "Un diagrama de caja resume Q1, mediana, Q3 y los extremos definidos por el método de representación. El RIC describe la dispersión de la mitad central; es menos sensible a valores extremos que el rango total.",
        "Si el RIC vale 8 minutos, la mitad central de los tiempos ocupa un intervalo de 8 minutos. Una regla exploratoria común señala posibles valores atípicos por debajo de Q1 − 1,5·RIC o por encima de Q3 + 1,5·RIC; no significa que deban borrarse automáticamente.",
        "No confundas percentil 80 con 80 % de respuestas correctas: indica una posición relativa en una distribución. En Saber 11, compara mediana y dispersión por separado; un grupo puede tener el mismo centro que otro y mucha más variabilidad."
      ]
    },
    {
      id: "s11-aldea-tadeo-histogramas",
      pregunta: "¿Qué me cuenta un histograma sobre las cosechas de la aldea?",
      lineas: [
        "Un **histograma** agrupa una variable numérica en intervalos y muestra la frecuencia de observaciones que caen en cada intervalo. Como los intervalos representan rangos continuos, las barras suelen tocarse; un gráfico de barras compara categorías separadas.",
        "La forma permite observar concentración, dispersión, asimetría y posibles grupos. Una cola hacia la derecha indica asimetría positiva; la media puede desplazarse hacia esa cola, mientras la mediana suele ser menos sensible a valores extremos.",
        "Si una clase contiene 12 cosechas entre 10 y 20 sacos, su frecuencia es 12. Cuando los intervalos tienen anchos diferentes, la altura puede representar densidad de frecuencia y no solo conteo: hay que leer el eje vertical y la escala.",
        "Antes de comparar dos histogramas, revisa si usan los mismos intervalos, amplitudes y escalas. Un eje recortado o clases muy distintas pueden cambiar la impresión visual. Describe la distribución completa, no solo la barra más alta."
      ]
    }
  ],
  kale: [
    {
      id: "s11-aldea-kale-escala",
      pregunta: "¿Cómo calculo cuánto debo caminar según el mapa del territorio?",
      lineas: [
        "¡Trae el mapa de la expedición! La **escala cartográfica** compara una distancia dibujada con la distancia real. En una escala 1:50 000, una unidad en el mapa representa 50 000 unidades iguales en el terreno.",
        "Si dos aldeas están separadas por 3 cm en ese mapa, la distancia real es 3 × 50 000 = 150 000 cm, es decir, 1 500 m o 1,5 km. La conversión de unidades es parte del cálculo; no puedes mezclar centímetros con kilómetros.",
        "La orientación, la leyenda y las coordenadas también importan: la leyenda explica caminos, ríos, fronteras y alturas; las coordenadas ubican puntos. Una distancia medida en línea recta no siempre coincide con una ruta que serpentea por montañas.",
        "En Saber 11, identifica si la escala es numérica, gráfica o verbal, convierte unidades y aclara si piden distancia directa o longitud de recorrido. Una escala 1:50 000 es una razón, no el tamaño físico del mapa."
      ]
    },
    {
      id: "s11-aldea-kale-regiones",
      pregunta: "¿Por qué no se cultiva lo mismo en todas las tierras de Colombia?",
      lineas: [
        "Colombia reúne seis grandes regiones naturales: **Andina, Caribe, Pacífica, Orinoquía, Amazonía e Insular**. No son simples nombres en un mapa: cada región combina relieve, clima, agua, ecosistemas, población e historia de ocupación de manera distinta.",
        "En la región Andina, la altitud genera pisos térmicos y cambios de temperatura; en la Pacífica, las lluvias abundantes influyen en los ecosistemas; en la Orinoquía predominan extensas llanuras; y la Amazonía contiene bosques y redes fluviales de enorme importancia ecológica.",
        "Las actividades económicas dependen también de suelos, vías, mercados, tecnologías y decisiones políticas. Un cultivo adecuado para un valle puede erosionar una ladera o alterar un humedal si se instala sin considerar las condiciones ambientales.",
        "En una pregunta geográfica, relaciona ubicación, ambiente y actividad humana. Evita explicar una región por una sola característica o asumir que el clima determina por completo cómo vive una comunidad."
      ]
    }
  ],
  gaspar: [
    {
      id: "s11-aldea-gaspar-oferta-demanda",
      pregunta: "¿Quién decide el precio del trigo en el mercado de la aldea?",
      lineas: [
        "¡El mercado no es una votación de mercaderes! La **demanda** indica cuánto desean y pueden comprar los consumidores a distintos precios; la **oferta** indica cuánto desean y pueden vender los productores. En el modelo básico, al subir el precio suele bajar la cantidad demandada y aumentar la ofrecida.",
        "El **precio de equilibrio** es aquel en que cantidad ofrecida y demandada coinciden. Por encima puede aparecer excedente; por debajo, escasez. El equilibrio cambia si varían costos, ingresos, gustos, tecnología, número de compradores u otros factores.",
        "Ojo con la diferencia: si cambia el precio del mismo bien, hay un movimiento a lo largo de la curva. Si cambia el costo de producir trigo o el ingreso de los compradores, puede desplazarse la curva completa. No es el mismo fenómeno.",
        "En Saber 11, dibuja o interpreta las curvas y pregunta qué cambió en el contexto. Luego determina quién gana, quién pierde y qué ocurre con precio y cantidad. No afirmes que cualquier aumento de precio significa que la oferta se desplazó."
      ]
    },
    {
      id: "s11-aldea-gaspar-comercio",
      pregunta: "¿Conviene cerrar las puertas de la aldea a los productos de otros reinos?",
      lineas: [
        "Los consejeros discuten entre **libre comercio** y **proteccionismo**. El libre comercio reduce barreras al intercambio; el proteccionismo utiliza medidas como aranceles, cuotas o restricciones para proteger ciertas actividades productivas nacionales.",
        "Un **arancel** es un impuesto a una importación y puede elevar su precio interno. Un **subsidio** es un apoyo público que puede reducir costos o favorecer una actividad. Ninguna medida beneficia automáticamente a todos: los efectos se distribuyen entre productores, consumidores, trabajadores y Estado.",
        "Una barrera puede proteger temporalmente a un productor local, pero también encarecer insumos y bienes para las familias. La apertura puede ampliar mercados y competencia, aunque algunos sectores y trabajadores pueden enfrentar costos de ajuste.",
        "Cuando compares políticas, identifica el objetivo, el mecanismo, el horizonte de tiempo y los grupos afectados. En Sociales, una conclusión equilibrada considera efectos deseados y no esperados; no basta con llamar «buena» o «mala» a una política."
      ]
    }
  ],
  sepulturero: [
    {
      id: "s11-aldea-sepulturero-tipos-texto",
      pregunta: "¿Cómo sé si el pergamino quiere contar, explicar o convencer?",
      lineas: [
        "He enterrado muchos pergaminos mal leídos. Un texto **narrativo** relata acontecimientos; uno **descriptivo** presenta características; uno **expositivo** explica un tema; uno **argumentativo** defiende una tesis con razones; y uno **instructivo** indica pasos o procedimientos.",
        "Un escrito puede combinar modalidades. Una crónica narra hechos y describe ambientes; un ensayo expone ideas y argumenta; una noticia informa, pero organiza la información con criterios editoriales. Por eso conviene distinguir el tipo dominante del propósito comunicativo.",
        "Para descubrir la intención, revisa quién emite el texto, a quién se dirige, qué información selecciona y cómo la organiza. La tesis aparece como postura central; las premisas o argumentos ofrecen razones; los ejemplos y datos pueden servir de evidencia.",
        "En Saber 11, no clasifiques por una palabra aislada. Pregunta qué intenta lograr el emisor y qué función cumple cada párrafo: presentar el tema, desarrollar razones, ejemplificar, contraponer o concluir."
      ]
    },
    {
      id: "s11-aldea-sepulturero-conectores",
      pregunta: "¿Qué pistas dejan los conectores para unir los párrafos de una crónica?",
      lineas: [
        "Los **conectores** orientan la relación entre ideas. «Porque» suele introducir causa; «por lo tanto», consecuencia; «sin embargo», contraste; «aunque», concesión; «además», adición; «por ejemplo», ejemplificación; y «en cambio», oposición entre elementos.",
        "La **cohesión** enlaza partes del texto mediante conectores, pronombres, sustituciones léxicas y referencias. La **coherencia** exige que esas partes construyan un sentido global y mantengan una progresión temática comprensible.",
        "También vigila los referentes: en «El capitán habló con el herrero y este entregó la llave», «este» se refiere al herrero. Si el pronombre puede apuntar a dos personas, aparece ambigüedad. Los sinónimos y las repeticiones controladas ayudan a mantener el tema sin confundir al lector.",
        "Si reordenas una oración, revisa qué información retoma y qué prepara la siguiente. En Saber 11, elige el conector por la relación lógica entre los enunciados, no solo porque suene elegante o aparezca mucho en otros textos."
      ]
    }
  ],
  sargento: [
    {
      id: "s11-aldea-sargento-mru-mruv",
      pregunta: "¿Cómo calculo la marcha de una patrulla sin confundir rapidez y aceleración?",
      lineas: [
        "¡Formación! Antes de calcular, define posición, desplazamiento, tiempo y sistema de referencia. La **rapidez** indica qué tan deprisa se mueve un cuerpo; la **velocidad** incluye dirección y sentido. La aceleración describe cómo cambia la velocidad con el tiempo.",
        "En el **movimiento rectilíneo uniforme (MRU)** la velocidad es constante y la aceleración es cero: x = x₀ + vt. En el **MRUV**, la aceleración es constante: v = v₀ + at y x = x₀ + v₀t + ½at².",
        "En una gráfica posición-tiempo, la pendiente representa velocidad; en una gráfica velocidad-tiempo, la pendiente representa aceleración y el área con signo bajo la curva representa desplazamiento. La forma del gráfico importa tanto como la ecuación.",
        "Si una patrulla parte del reposo y acelera a 2 m/s² durante 5 s, alcanza v = 10 m/s. No confundas m/s con m/s² ni distancia recorrida con desplazamiento. En el examen, lee los ejes y las unidades antes de sustituir números."
      ]
    },
    {
      id: "s11-aldea-sargento-proyectiles",
      pregunta: "¿Por qué una flecha puede avanzar y caer al mismo tiempo?",
      lineas: [
        "Una flecha lanzada al aire combina movimiento horizontal y vertical. En el modelo ideal, sin resistencia del aire, la velocidad horizontal permanece constante, mientras la aceleración vertical es la gravedad dirigida hacia abajo.",
        "La componente vertical de la velocidad cambia: al subir disminuye, en el punto más alto vale cero por un instante y al bajar aumenta en magnitud. La componente horizontal no se detiene mientras la flecha permanece en el aire.",
        "Si la flecha sale y cae a la misma altura, el tiempo de vuelo depende de la componente vertical inicial y de la gravedad; el alcance horizontal depende además de la componente horizontal. La trayectoria es parabólica porque ambos movimientos ocurren simultáneamente.",
        "No confundas el punto más alto con ausencia de gravedad: la aceleración sigue dirigida hacia abajo. En Saber 11, separa ejes, dibuja las componentes y declara cuándo se desprecia el aire; no uses una sola ecuación para todo el movimiento."
      ]
    }
  ],
  nayra: [
    {
      id: "s11-aldea-nayra-interacciones",
      pregunta: "¿Todas las criaturas del bosque se ayudan o se perjudican entre sí?",
      lineas: [
        "El bosque no es una colección de criaturas aisladas. En el **mutualismo** ambas especies se benefician; en el **comensalismo** una se beneficia y la otra no presenta un efecto importante; en el **parasitismo** una se beneficia y perjudica a su hospedador.",
        "La **competencia** ocurre cuando organismos utilizan un recurso limitado; la **depredación** implica que uno captura y consume a otro. También existen relaciones de herbivoría y cooperación que pueden modificar la supervivencia y reproducción.",
        "Marca el efecto sobre cada especie: beneficio (+), perjuicio (−) o efecto neutro (0). Por ejemplo, una abeja obtiene néctar y una flor recibe polinización: suele ser mutualismo. Una garrapata obtiene alimento y el mamífero pierde recursos: parasitismo.",
        "En una pregunta, no llames mutualismo a cualquier convivencia. Identifica qué obtiene cada organismo y usa la evidencia descrita; una interacción puede cambiar según las condiciones ambientales y no siempre produce el mismo efecto en todos los ecosistemas."
      ]
    },
    {
      id: "s11-aldea-nayra-invasoras",
      pregunta: "¿Qué ocurre si una criatura traída de otro reino se reproduce sin control?",
      lineas: [
        "Una **especie exótica** aparece fuera de su distribución natural por introducción intencional o accidental. Se considera invasora cuando consigue establecerse y expandirse y genera impactos ecológicos, económicos o sociales. No toda especie introducida llega a ser invasora.",
        "Puede competir por alimento y espacio, depredar especies nativas, transmitir organismos o alterar hábitats. Algunas se reproducen rápido o carecen de enemigos naturales en el nuevo ambiente, pero el impacto depende de la especie y del ecosistema receptor.",
        "Imagina que un pez introducido consume los huevos de una especie nativa. La disminución de esa especie puede alterar depredadores y presas, afectar la pesca y cambiar otras relaciones: es un efecto en red, no un problema limitado a dos animales.",
        "Para proponer una estrategia, revisa evidencia, vías de introducción, expansión y efectos sobre especies nativas. El control debe evaluarse: eliminar una especie sin estudiar la red ecológica también puede generar consecuencias inesperadas."
      ]
    }
  ],
  brakko: [
    {
      id: "s11-aldea-brakko-cuadraticas",
      pregunta: "¿Cómo diseño un arco de puente que suba y luego baje sin derrumbarse?",
      lineas: [
        "¡Brakko dibuja una parábola en el suelo! Una **función cuadrática** tiene la forma y = ax² + bx + c, con a distinto de cero. Su gráfica es una parábola: abre hacia arriba si a es positivo y hacia abajo si a es negativo.",
        "El **vértice** marca el máximo o mínimo; el eje de simetría pasa por él. Las **raíces** son los valores de x para los que y = 0, es decir, donde la curva corta el eje horizontal, si existen raíces reales.",
        "Para y = x² − 4x + 3, las raíces son x = 1 y x = 3 porque (x − 1)(x − 3) = 0. El vértice está a mitad de camino, en x = 2, y su altura es y = −1. La factorización ayuda a encontrar cortes y la fórmula general sirve cuando no es sencillo factorizar.",
        "En un problema, interpreta qué representan las raíces y el vértice y revisa el dominio. Si modelas la altura de un arco, valores negativos o puntos fuera del puente pueden no tener sentido físico; no extrapoles sin justificar."
      ]
    },
    {
      id: "s11-aldea-brakko-trigonometria",
      pregunta: "¿Cómo calculo la altura de una torre sin trepar hasta la campana?",
      lineas: [
        "¡Brakko no trepa torres si puede medirlas! Dibuja un triángulo rectángulo con la altura buscada, la distancia horizontal y la línea de visión. Para un ángulo θ, seno = opuesto/hipotenusa, coseno = adyacente/hipotenusa y tangente = opuesto/adyacente.",
        "Si estás a 20 m de la torre y el ángulo de elevación es 45°, tan 45° = altura/20. Como tan 45° = 1, la altura es 20 m, sin contar la altura de tus ojos si el problema la incluye.",
        "El teorema de Pitágoras, a² + b² = c², relaciona los catetos y la hipotenusa de un triángulo rectángulo. Para triángulos no rectángulos pueden usarse ley de senos o ley de cosenos según los lados y ángulos conocidos.",
        "Revisa si el ángulo está en grados o radianes y si la calculadora está en el modo correcto. En el examen, identifica primero el ángulo de referencia y el lado opuesto, adyacente o hipotenusa; no uses Pitágoras si no hay un ángulo recto."
      ]
    }
  ],
  caronte: [
    {
      id: "s11-aldea-caronte-inferencia",
      pregunta: "¿Cómo descubro lo que un viajero quiso decir sin que lo escribiera literalmente?",
      lineas: [
        "En mi barca cruzan palabras y silencios. La información **explícita** aparece directamente en el texto; la **implícita** debe inferirse a partir de pistas. Una inferencia válida combina lo que el texto sugiere con relaciones lógicas, no con deseos del lector.",
        "El significado depende del contexto: una expresión puede ser literal, figurada o irónica. Observa quién habla, a quién se dirige, qué situación describe y qué palabras la rodean. Una metáfora no se interpreta como una descripción física exacta.",
        "Ejemplo: si el cronista escribe «el capitán miró el cielo oscuro, guardó las velas y ordenó volver», podemos inferir que espera mal tiempo; no podemos asegurar que ya comenzó una tormenta si el texto no lo dice.",
        "En Lectura Crítica, respalda cada inferencia con una frase, un dato o una relación del escrito. Si necesitas inventar un hecho que el texto no sugiere, te alejaste de la evidencia. La opción más atractiva no siempre es la más sustentada."
      ]
    },
    {
      id: "s11-aldea-caronte-fuentes",
      pregunta: "¿Cómo comparo dos crónicas que cuentan de manera distinta la misma batalla?",
      lineas: [
        "No aceptes el primer relato que llegue a mi barca. Una **fuente primaria** procede del periodo o de los actores estudiados —por ejemplo, una carta o un acta—; una **fuente secundaria** analiza o interpreta hechos a partir de otras evidencias. El tipo de fuente depende de la pregunta de investigación.",
        "Examina autoría, fecha, propósito, audiencia, contexto y forma de producción. Un testimonio cercano puede aportar detalles, pero también reflejar intereses, memoria selectiva o información incompleta.",
        "Contrasta coincidencias y diferencias con documentos, registros y evidencias independientes. Dos pergaminos que copian al mismo cronista no equivalen a dos testimonios autónomos; la **corroboración** exige revisar de dónde sale cada afirmación.",
        "Una fuente puede ser muy útil para estudiar lo que una persona pensaba, aunque no baste para demostrar todo lo que ocurrió. Separa hecho documentado, interpretación del autor y aspectos que todavía no se pueden concluir."
      ]
    }
  ],
  mefisto: [
    {
      id: "s11-aldea-mefisto-regla-suma",
      pregunta: "¿Cómo calculo la posibilidad de ganar con una carta roja o una carta de rey?",
      lineas: [
        "¡No apuestes antes de contar! La **regla de la suma** calcula la probabilidad de que ocurra A o B: P(A ∪ B) = P(A) + P(B) − P(A ∩ B). Restamos la intersección para no contar dos veces los resultados que pertenecen a ambos eventos.",
        "Si los eventos son mutuamente excluyentes, no pueden ocurrir juntos y P(A ∩ B) = 0; entonces basta sumar. Pero «roja» y «rey» pueden coincidir en una baraja: los reyes rojos pertenecen a los dos eventos.",
        "Si hay 26 cartas rojas y 4 reyes entre 52 cartas, pero 2 cartas son reyes rojos, P(roja o rey) = 26/52 + 4/52 − 2/52 = 28/52. El resultado cuenta cada carta favorable una sola vez.",
        "Dibuja el espacio muestral o un diagrama de Venn antes de calcular. En Saber 11, la palabra «o» no significa automáticamente que los eventos sean excluyentes; revisa si existe intersección."
      ]
    },
    {
      id: "s11-aldea-mefisto-arbol",
      pregunta: "¿Cómo calculo las rutas posibles cuando una apuesta tiene varias rondas?",
      lineas: [
        "Para un juego por etapas uso un **diagrama de árbol**. Cada nivel representa una decisión o experimento y cada rama un resultado posible. En cada rama anota la probabilidad correspondiente al estado en que se encuentra el juego.",
        "Para obtener la probabilidad de una ruta completa, multiplicas las probabilidades sucesivas. Si el resultado puede ocurrir por varias rutas mutuamente excluyentes, sumas las probabilidades de esas rutas.",
        "Ejemplo: saco una carta roja, la devuelvo y saco otra. La probabilidad de dos rojas es 1/2 × 1/2 = 1/4 porque la primera carta vuelve a la baraja y la segunda probabilidad no cambia. Sin devolución, la segunda probabilidad sería distinta.",
        "No uses la misma probabilidad en todas las ramas cuando el experimento es sin reemplazo. Distingue independencia, dependencia y exclusión mutua; son ideas diferentes aunque aparezcan juntas en problemas de azar."
      ]
    }
  ],
  alma: [
    {
      id: "s11-aldea-alma-fotosintesis",
      pregunta: "¿Cómo consigue energía un árbol si no puede ir a comprar comida a la posada?",
      lineas: [
        "Los árboles no comen pan, pero fabrican moléculas orgánicas mediante **fotosíntesis**. En los cloroplastos, la clorofila absorbe energía luminosa; esa energía permite transformar dióxido de carbono y agua en compuestos orgánicos y liberar oxígeno.",
        "En las reacciones dependientes de la luz, que ocurren en las membranas de los tilacoides, se forman ATP y NADPH y se libera O₂ por la ruptura del agua. En el ciclo de Calvin, en el estroma, se incorpora CO₂ para construir moléculas orgánicas usando esa energía química.",
        "La tasa fotosintética depende de factores como intensidad luminosa, concentración de CO₂, disponibilidad de agua y temperatura. Si uno se vuelve limitante, aumentar otro puede no elevar la tasa: es el **factor limitante**.",
        "No confundas fotosíntesis con respiración. La primera captura energía luminosa y la almacena en moléculas orgánicas; la respiración celular permite liberar energía utilizable a partir de esas moléculas. En Saber 11, relaciona organelo, proceso, reactivos y productos."
      ]
    },
    {
      id: "s11-aldea-alma-respiracion",
      pregunta: "¿Las plantas respiran solo cuando no hay sol?",
      lineas: [
        "¡No, aprendiz! Las células de plantas y animales realizan **respiración celular** tanto de día como de noche. Este proceso transfiere energía de moléculas como la glucosa al ATP, que la célula utiliza para sus actividades.",
        "En la respiración aeróbica, la glucosa se degrada mediante etapas como glucólisis, ciclo de Krebs y cadena de transporte de electrones; el oxígeno actúa como aceptor final de electrones. En células eucariotas, varias etapas ocurren en las mitocondrias.",
        "Cuando falta oxígeno en ciertas condiciones, algunas células recurren a **fermentación**. La fermentación láctica ocurre en ciertos microorganismos y tejidos; la alcohólica produce etanol y CO₂ en levaduras. Ambas permiten regenerar NAD⁺ para que continúe la glucólisis, pero rinden menos ATP que la respiración aeróbica.",
        "Respirar no es lo mismo que ventilar o tomar aire. La respiración celular es una serie de reacciones químicas; la fotosíntesis y la respiración pueden ocurrir en el mismo organismo. En el examen, compara condiciones, organelos, sustancias iniciales y productos."
      ]
    }
  ],
  valkiria: [
    {
      id: "s11-aldea-valkiria-circular",
      pregunta: "¿Por qué mi lanza cambia de dirección aunque yo mantenga la misma rapidez al girar?",
      lineas: [
        "¡Mantén firme el escudo! En el **movimiento circular uniforme**, la rapidez puede permanecer constante mientras la dirección de la velocidad cambia. Como la velocidad es vectorial, ese cambio implica aceleración.",
        "La aceleración centrípeta apunta hacia el centro y su magnitud es a_c = v²/r. La fuerza neta hacia el centro produce esa aceleración; puede provenir de tensión, fricción, gravedad o una combinación de fuerzas.",
        "El periodo T es el tiempo que tarda una vuelta; la frecuencia f es el número de vueltas por segundo y f = 1/T. La rapidez tangencial se relaciona con el radio y el periodo: v = 2πr/T. Si aumenta la rapidez y el radio se mantiene, crece la aceleración centrípeta.",
        "No confundas aceleración centrípeta con una fuerza real que empuja hacia afuera. La llamada fuerza centrífuga aparece como fuerza ficticia al describir el movimiento desde un sistema de referencia giratorio. En Saber 11, dibuja la dirección de la aceleración y las fuerzas que realmente actúan."
      ]
    },
    {
      id: "s11-aldea-valkiria-eficiencia",
      pregunta: "¿Por qué una máquina pierde parte de la energía útil aunque no destruya la energía?",
      lineas: [
        "La energía no desaparece: se transforma o transfiere. Al caer una roca, la energía potencial gravitatoria puede convertirse en cinética; al chocar, parte se transforma en sonido, deformación y energía interna. La energía total se conserva en un sistema aislado.",
        "El **trabajo** de una fuerza constante es W = F·d·cos(θ), donde θ es el ángulo entre fuerza y desplazamiento. La **potencia** es la rapidez con que se realiza trabajo o se transfiere energía: P = W/t.",
        "La **eficiencia** compara la energía útil obtenida con la energía suministrada: η = (energía útil / energía de entrada) × 100 %. La fricción puede transformar parte de la energía mecánica en energía térmica, que suele ser menos útil para la tarea prevista.",
        "Una máquina que levanta la misma carga en menos tiempo desarrolla más potencia media, pero no necesariamente tiene mayor eficiencia. En un problema, identifica sistema, transformación, trabajo útil, pérdidas y unidades antes de comparar máquinas."
      ]
    }
  ],
  aldric: [
    {
      id: "s11-aldea-aldric-centralismo",
      pregunta: "¿Por qué las provincias de la Nueva Granada discutían quién debía gobernarlas?",
      lineas: [
        "Después de los movimientos de independencia, las provincias no estuvieron de acuerdo sobre cómo organizar el nuevo poder. El **centralismo** defendía una autoridad nacional concentrada; el **federalismo** proponía mayor autonomía política y administrativa para las provincias o estados.",
        "Entre 1810 y 1816 surgieron juntas, proyectos constitucionales y disputas entre autoridades regionales. El periodo conocido como «Patria Boba» refleja esas divisiones, pero no debe reducirse a una pelea sin causas: había diferencias sobre soberanía, representación, territorio y guerra.",
        "Imagina una provincia que quiere administrar sus impuestos y otra que teme que la autonomía impida coordinar la defensa. Ambas pueden defender proyectos distintos de Estado sin que sus intereses sean idénticos a los de toda la población.",
        "Al comparar documentos, identifica quién habla, qué autoridad propone, qué territorio busca gobernar y qué intereses expresa. En Sociales, una fecha no explica por sí sola un proceso; reconstruye causas, actores, consecuencias y perspectivas."
      ]
    },
    {
      id: "s11-aldea-aldric-colonia",
      pregunta: "¿Cómo cambió la vida de las comunidades durante la Colonia?",
      lineas: [
        "La **Conquista** fue el proceso de invasión, sometimiento y establecimiento del dominio español; la **Colonia** fue el periodo de organización política, económica y social bajo ese dominio. Son procesos relacionados, pero no son exactamente lo mismo.",
        "Instituciones como la encomienda asignaron a encomenderos derechos de tributo y trabajo indígena bajo obligaciones formales de protección y evangelización; en la práctica hubo abusos y explotación. También existieron otras formas de trabajo forzado y tributación, con diferencias por región y época.",
        "Las comunidades indígenas no fueron grupos pasivos ni idénticos: negociaron, resistieron, conservaron prácticas, se desplazaron y transformaron sus formas de vida. La colonización también reorganizó la tierra, la minería, el comercio, las jerarquías sociales y las relaciones culturales.",
        "Al analizar una fuente, pregunta desde qué posición fue escrita y qué voces quedan fuera. No atribuyas una sola experiencia a todos los pueblos ni confundas los intereses de la Corona, los colonizadores, las comunidades indígenas y otros grupos sociales."
      ]
    }
  ],
  kira: [
    {
      id: "s11-aldea-kira-caricatura",
      pregunta: "¿Cómo descubro a quién critica un dibujante en una caricatura?",
      lineas: [
        "Mira el dibujo completo, no solo la cara del personaje. Una **caricatura** utiliza exageración, símbolos, etiquetas, gestos, contrastes y texto para construir una postura sobre una persona, institución o problema social.",
        "El tamaño desproporcionado puede representar poder; una cadena puede sugerir opresión; una balanza inclinada puede simbolizar desigualdad. Pero el significado depende del contexto y de cómo se relacionan todos los elementos, no de un símbolo aislado.",
        "Primero describe lo visible sin juzgar; después identifica el tema, el blanco de la crítica y la postura sugerida. La ironía aparece cuando el sentido comunicado contrasta con el literal, y la sátira usa recursos humorísticos para señalar una conducta o estructura.",
        "En Saber 11, no atribuyas una intención solo por reconocer un dibujo. Relaciona imagen, texto, contexto y destinatario; la mejor interpretación es la que explica más elementos con menos suposiciones."
      ]
    },
    {
      id: "s11-aldea-kira-publicidad",
      pregunta: "¿Cómo sé si un mercader me informa o solo quiere venderme su espada?",
      lineas: [
        "Un anuncio tiene un **emisor**, un mensaje, un canal, un código y un destinatario. En publicidad, el propósito suele ser persuadir para promover un producto, servicio o idea; por eso selecciona imágenes y palabras que buscan influir en el público.",
        "Los recursos persuasivos pueden apelar a emociones, prestigio, urgencia, comparación o supuesta autoridad. Una frase como «la espada más segura del reino» es una afirmación promocional: necesita criterios y evidencia para sostenerse.",
        "Separa **afirmación**, **evidencia** y **omisión**. El mercader puede mostrar una prueba favorable, pero ocultar fallas, costos o condiciones. Eso no demuestra por sí solo que toda su publicidad sea falsa; indica que debes evaluar qué información falta.",
        "En Lectura Crítica, identifica propósito, destinatario, recursos persuasivos y confiabilidad. Una imagen impactante puede convencer, pero no prueba que el producto funcione. Compara lo que el anuncio afirma con la evidencia que realmente presenta."
      ]
    }
  ],
  thorgar: [
    {
      id: "s11-aldea-thorgar-transferencia-calor",
      pregunta: "¿Cómo llega el calor de mi fogata hasta las manos del bárbaro?",
      lineas: [
        "¡JA! No metas la mano en el fuego para investigar. El **calor** es energía que se transfiere por una diferencia de temperatura. Puede transmitirse por conducción, convección o radiación; los mecanismos pueden actuar al mismo tiempo.",
        "La **conducción** ocurre mediante interacciones entre partículas y es importante en sólidos: el mango metálico se calienta desde la punta. La **convección** transporta energía mediante el movimiento de un fluido, como el aire caliente que asciende.",
        "La **radiación** transfiere energía mediante ondas electromagnéticas y no necesita un medio material. Por eso sientes la fogata a distancia aunque el aire no te toque directamente; el Sol también calienta la Tierra por radiación.",
        "No digas que el calor «sube» siempre: lo que asciende en una situación típica es el fluido menos denso por convección; la radiación puede viajar en cualquier dirección. En Saber 11, identifica si hay contacto, movimiento de fluido o emisión electromagnética."
      ]
    },
    {
      id: "s11-aldea-thorgar-cambios-estado",
      pregunta: "¿Por qué el hielo de mi jarra se derrite sin calentarse cada vez más?",
      lineas: [
        "¡Porque la energía no siempre aumenta la temperatura! Cuando una sustancia cambia de estado a presión constante, puede absorber o liberar energía mientras la temperatura permanece constante durante el cambio. Esa energía se llama **calor latente**.",
        "La fusión transforma sólido en líquido y absorbe energía; la vaporización transforma líquido en gas y también absorbe energía. La solidificación y la condensación liberan energía al entorno. Son cambios físicos: la sustancia conserva su identidad química.",
        "Fuera del cambio de estado, el calor sensible puede calcularse con Q = m·c·ΔT, donde m es masa, c calor específico y ΔT cambio de temperatura. Durante un cambio de estado ideal, Q = m·L, donde L es el calor latente correspondiente.",
        "Distingue temperatura de calor: la temperatura describe el estado térmico; el calor es energía que se transfiere. En una curva de calentamiento, los tramos inclinados muestran cambio de temperatura y las mesetas suelen indicar cambio de estado."
      ]
    }
  ],
  vulkan: [
    {
      id: "s11-aldea-vulkan-periodica",
      pregunta: "¿Cómo sabe un herrero cuántos electrones puede compartir o entregar un átomo?",
      lineas: [
        "¡Mira la tabla de la fragua! La **tabla periódica** organiza los elementos por número atómico creciente, que corresponde al número de protones. En un átomo neutro, protones y electrones tienen la misma cantidad; si gana o pierde electrones se convierte en ion.",
        "La configuración electrónica describe la distribución de electrones en niveles y subniveles. Los electrones de valencia participan en los enlaces y ayudan a explicar propiedades químicas; los elementos de un mismo grupo suelen compartir patrones de valencia.",
        "En un enlace **iónico**, suele haber transferencia de electrones y atracción entre iones de carga opuesta. En uno **covalente**, los átomos comparten pares de electrones. En el enlace metálico, los electrones de valencia se encuentran deslocalizados y ayudan a explicar conductividad y maleabilidad.",
        "Los radios atómicos tienden a aumentar al bajar en un grupo; la electronegatividad suele aumentar hacia la derecha y hacia arriba, con excepciones. No confundas número atómico con número másico: Z cuenta protones y A suma protones y neutrones."
      ]
    },
    {
      id: "s11-aldea-vulkan-estequiometria",
      pregunta: "¿Cómo sé cuál ingrediente se acaba primero al fabricar cien puntas de flecha?",
      lineas: [
        "Primero escribe la **ecuación química** y balancéala para conservar el número de átomos de cada elemento. Los coeficientes cambian las proporciones entre sustancias; nunca cambies los subíndices para balancear, porque eso alteraría la identidad de los compuestos.",
        "El **mol** es una unidad para contar entidades; un mol contiene aproximadamente 6,022 × 10²³ partículas. La masa molar permite convertir gramos en moles: n = m/M. Las proporciones de la ecuación balanceada relacionan moles de reactivos y productos.",
        "El **reactivo limitante** se consume primero según esa proporción y determina la cantidad máxima de producto. El reactivo en exceso queda sobrando. Para hallarlo, convierte las cantidades a moles y compara cuánto producto podría formar cada reactivo.",
        "Ejemplo: si la ecuación requiere dos moles de A por cada mol de B, disponer de 2 moles de A y 2 de B no significa que todo reaccione: A limita y puede quedar B sobrante. En Saber 11, no escojas el limitante por tener menor masa; usa la ecuación balanceada."
      ]
    }
  ]
};
