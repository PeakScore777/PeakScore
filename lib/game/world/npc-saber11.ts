// Temas Saber 11 ampliados para los NPC de El Dorado.
// El Sabio, Yuma y Cacique Guatavita se mantienen deliberadamente fuera
// de este módulo: sus textos y voces son contenido protegido del personaje.

type NpcTopic = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_TOPICS: Record<string, NpcTopic[]> = {
  rosa: [
    { id: "bio-biomoleculas", pregunta: "¿Qué diferencia a las biomoléculas?", lineas: [
      "No todas las moléculas cumplen la misma tarea. Los **carbohidratos** son una fuente importante de energía; los **lípidos** almacenan energía y forman membranas; las **proteínas** pueden ser enzimas, transportadores o estructuras; los **ácidos nucleicos** conservan y expresan información genética.",
      "En una pregunta Saber 11 no basta con memorizar el nombre: relaciona la **estructura con la función**. Si una enzima pierde su forma tridimensional, puede dejar de reconocer el sustrato aunque siga estando presente."
    ]},
    { id: "bio-membrana", pregunta: "¿Cómo decide una célula qué sustancias deja pasar?", lineas: [
      "La membrana es una bicapa de **fosfolípidos** con proteínas. Su **permeabilidad selectiva** permite difusión simple, difusión facilitada y transporte activo.",
      "La difusión ocurre a favor del gradiente sin gasto directo de ATP; el transporte activo puede mover sustancias contra el gradiente y requiere energía. La **ósmosis** describe el movimiento neto de agua a través de una membrana semipermeable."
    ]},
    { id: "cts-salud", pregunta: "¿Por qué no debemos usar antibióticos para cualquier infección?", lineas: [
      "Los antibióticos actúan contra bacterias, no contra virus. Su uso inadecuado ejerce **presión de selección**: las bacterias sensibles mueren y las resistentes pueden sobrevivir y reproducirse.",
      "Eso es un caso de **selección natural**, no una decisión consciente de la bacteria. El problema tiene consecuencias individuales y de **salud pública**."
    ]}
  ],
  chia: [
    { id: "mate-proporcionalidad", pregunta: "¿Cómo comparo dos cantidades sin dejarme engañar?", lineas: [
      "Usa una **razón** para comparar cantidades y una **proporción** cuando dos razones mantienen la misma relación. Antes de aplicar regla de tres, decide si la relación es directa o inversa.",
      "En una relación directa, al duplicar una cantidad la otra también se duplica; en una inversa, al duplicar una, la otra se reduce a la mitad, si las demás condiciones se mantienen."
    ]},
    { id: "lectura-inferencia", pregunta: "¿Cómo compruebo si una afirmación matemática se sostiene con los datos?", lineas: [
      "En los acertijos de Chía, una afirmación matemática debe respetar todas las condiciones. Si una regla dice que todas las antorchas están encendidas, basta encontrar una que no lo esté para refutarla.",
      "En Saber 11, argumentar matemáticamente significa comprobar si una conclusión se desprende de los datos. Busca contraejemplos, revisa restricciones y distingue lo que siempre ocurre de lo que solo podría ocurrir."
    ]}
  ],
  iraca: [
    { id: "bio-transporte-vegetal", pregunta: "¿Cómo llega el agua desde la raíz hasta las hojas?", lineas: [
      "El agua entra a las raíces y asciende por el **xilema**. La transpiración en las hojas ayuda a generar una tensión que mantiene la columna de agua en movimiento; la **cohesión** entre moléculas y la adhesión a las paredes del conducto contribuyen al proceso.",
      "Los **estomas** regulan el intercambio de CO₂ y vapor de agua. Cuando se cierran durante una sequía, la planta conserva agua, pero también limita el CO₂ necesario para la fotosíntesis."
    ]},
    { id: "bio-ciclos", pregunta: "¿Qué sucede si se altera un ciclo biogeoquímico?", lineas: [
      "La materia circula entre seres vivos y reservorios físicos. En el ciclo del carbono intervienen fotosíntesis, respiración y combustión; en el del nitrógeno aparecen fijación, nitrificación, asimilación y desnitrificación.",
      "Un exceso de nitratos y fosfatos puede causar **eutrofización**: crecen muchas algas y, cuando su biomasa se descompone, los microorganismos consumen oxígeno y pueden provocar hipoxia en el agua."
    ]}
  ],
  tomas: [
    { id: "ciencias-indagacion", pregunta: "¿Cómo se demuestra una hipótesis en ciencias?", lineas: [
      "Una **hipótesis** es una explicación provisional que puede ponerse a prueba. Debes identificar la **variable independiente** que manipulas, la **dependiente** que mides y las variables de control que mantienes constantes.",
      "Un buen diseño incluye comparación, mediciones repetibles y evidencia suficiente. Una conclusión debe responder a los datos, no afirmar más de lo que el experimento permite."
    ]},
    { id: "lectura-datos", pregunta: "¿Qué reviso antes de interpretar una gráfica?", lineas: [
      "Primero identifica título, variables, unidades, escala, origen de los ejes y fuente. En una gráfica velocidad-tiempo, la pendiente representa aceleración y el área bajo la curva representa desplazamiento.",
      "Ojo con los **ejes truncados**: pueden exagerar visualmente diferencias pequeñas. Y una correlación entre dos variables no prueba por sí sola una relación causal."
    ]}
  ],
  efrain: [
    { id: "bio-mendel", pregunta: "¿Qué significan genotipo, fenotipo y alelo?", lineas: [
      "El **genotipo** es la combinación de alelos de un individuo; el **fenotipo** son características observables que resultan de la interacción entre genotipo y ambiente. Un **alelo** es una variante de un gen.",
      "En un cruce Aa×Aa con dominancia completa, la proporción genotípica esperada es 1:2:1 y la fenotípica 3:1. Son probabilidades para descendencias grandes, no una garantía exacta en cuatro hijos."
    ]},
    { id: "bio-meiosis", pregunta: "¿Por qué la meiosis genera diversidad?", lineas: [
      "La **meiosis** reduce a la mitad el número de cromosomas para formar gametos. Durante la profase I ocurre **entrecruzamiento** entre cromosomas homólogos; además, los pares se distribuyen de forma independiente.",
      "Ambos procesos generan nuevas combinaciones de alelos. La fecundación añade otra combinación al unir gametos de dos progenitores."
    ]}
  ],
  guardiana: [
    { id: "bio-evolucion", pregunta: "¿Cómo funciona realmente la selección natural?", lineas: [
      "En una población hay **variación heredable**. Si ciertos rasgos aumentan la supervivencia o el éxito reproductivo en un ambiente, quienes los poseen pueden dejar más descendientes.",
      "No es que el individuo cambie porque lo necesite: cambia la frecuencia de rasgos en la **población** a través de generaciones. La ventaja depende del ambiente y puede dejar de serlo cuando este cambia."
    ]},
    { id: "bio-invasoras", pregunta: "¿Por qué una especie invasora puede alterar la selva?", lineas: [
      "Una especie introducida se vuelve **invasora** cuando logra expandirse y produce impactos. Puede competir por recursos, depredar especies nativas, alterar hábitats o transportar patógenos.",
      "Analiza las relaciones ecológicas y la red trófica: retirar o introducir una especie puede generar efectos en cascada, pero la magnitud debe demostrarse con datos del ecosistema."
    ]}
  ],
  luz: [
    { id: "fis-optica", pregunta: "¿Por qué cambia de dirección la luz al entrar al agua?", lineas: [
      "La **refracción** ocurre cuando una onda pasa de un medio a otro y cambia su rapidez. El índice de refracción es n=c/v: cuanto mayor es n, menor es la rapidez de la luz en ese medio.",
      "La frecuencia se conserva al cruzar la frontera; cambian la rapidez y la longitud de onda. Al entrar del aire al agua o al vidrio, el rayo suele desviarse hacia la normal."
    ]},
    { id: "fis-ondas", pregunta: "¿Cómo se relacionan frecuencia, periodo y longitud de onda?", lineas: [
      "La **frecuencia** f indica oscilaciones por segundo y se mide en hertz. El **periodo** es T=1/f. Para una onda que se propaga a rapidez v, se cumple v=λf.",
      "No confundas amplitud con frecuencia: la amplitud se relaciona con la intensidad de la perturbación; la frecuencia determina cuántas oscilaciones ocurren por segundo."
    ]}
  ],
  bruja: [
    { id: "en-notices", pregunta: "How do I understand public signs?", lineas: [
      "Busca el **propósito comunicativo** y el público al que va dirigido el aviso. Palabras como MUST, MUSTN'T, KEEP OUT, DUE TO y UNTIL indican obligaciones, prohibiciones, causas y límites de tiempo.",
      "No traduzcas una palabra de forma aislada. Lee el aviso completo y determina qué acción se espera que realice el lector."
    ]},
    { id: "en-grammar", pregunta: "How can I recognise the correct verb structure?", lineas: [
      "Revisa la **concordancia entre sujeto y verbo**, la referencia temporal y la estructura que exige el verbo. Un sujeto singular normalmente requiere un verbo en singular; después de un modal como can, must o should, usa el verbo en su forma base.",
      "La voz pasiva se construye con **be + past participle**. Ejemplo: 'The samples are tested every morning.' El tiempo verbal se reconoce por la forma de 'be'."
    ]},
    { id: "en-reading", pregunta: "How do I answer an inference question?", lineas: [
      "Una **inferencia** debe estar respaldada por detalles del texto. Los conectores de contraste, como HOWEVER, ALTHOUGH y WHEREAS, introducen una limitación o una perspectiva diferente.",
      "Descarta una opción atractiva si añade una causa, intención o consecuencia que el texto nunca menciona. El propósito y la actitud del autor importan tanto como el vocabulario de cada palabra."
    ]},
    { id: "en-cloze", pregunta: "What should I check in a text-completion task?", lineas: [
      "Combina gramática y significado: los artículos, las preposiciones, los conectores, las formas verbales, las colocaciones y las referencias pronominales deben encajar tanto en la oración como en el párrafo completo.",
      "Por ejemplo, 'conduct research', 'make a decision' y 'raise awareness' son **colocaciones** frecuentes. Una palabra puede ser gramaticalmente posible, pero sonar poco natural en ese contexto."
    ]}
  ],
  ramiro: [
    { id: "fis-presion", pregunta: "¿Por qué aumenta la presión cuando se estrecha una tubería?", lineas: [
      "En un fluido ideal e incompresible, el caudal se conserva: A₁v₁=A₂v₂. Si el área disminuye, la rapidez aumenta.",
      "En un tramo horizontal, Bernoulli relaciona presión y energía cinética: donde la rapidez aumenta, la presión estática tiende a disminuir. Es un modelo ideal; las pérdidas reales por viscosidad también importan."
    ]},
    { id: "fis-arquimedes", pregunta: "¿De qué depende el empuje sobre un objeto sumergido?", lineas: [
      "El principio de **Arquímedes** establece que el empuje equivale al peso del fluido desplazado: E=ρ·g·V desplazado.",
      "Un objeto flota cuando puede equilibrar su peso con el empuje. Por eso importa la densidad promedio del objeto y el volumen de fluido que desplaza, no solo el material del que está hecho."
    ]}
  ],
  posadera: [
    { id: "mate-estadistica", pregunta: "¿Cuándo conviene usar media, mediana o moda?", lineas: [
      "La **media** usa todos los valores y es sensible a extremos; la **mediana** es el valor central ordenado y resiste mejor valores atípicos; la **moda** identifica el valor más frecuente.",
      "Si unos pocos huéspedes pagan tarifas extraordinariamente altas, la mediana puede describir mejor la tarifa típica que la media. Escoge la medida según la distribución y la pregunta."
    ]},
    { id: "mate-interes", pregunta: "¿Qué diferencia hay entre interés simple y compuesto?", lineas: [
      "En interés simple, los intereses se calculan siempre sobre el capital inicial. En el compuesto, cada periodo se calcula sobre el saldo acumulado: C_f=C_0(1+i)^n.",
      "En un crédito amortizado, la cuota se reparte entre intereses y abono a capital. Para analizarlo, mira la tasa por periodo, el saldo pendiente, el plazo y el sistema de cuotas."
    ]}
  ],
  tadeo: [
    { id: "mate-muestra", pregunta: "¿Una encuesta con miles de respuestas siempre es representativa?", lineas: [
      "No. Una muestra grande puede estar sesgada si solo responde un grupo con características particulares. Hay que revisar el **marco de selección**, la cobertura y la no respuesta.",
      "La inferencia estadística depende del diseño muestral y de la incertidumbre. El tamaño ayuda a reducir error aleatorio, pero no corrige por sí mismo el sesgo sistemático."
    ]},
    { id: "mate-correlacion", pregunta: "¿Una correlación demuestra que una variable causa la otra?", lineas: [
      "No necesariamente. Puede existir una tercera variable que influya sobre ambas, causalidad inversa o una coincidencia. Una asociación estadística no basta para demostrar causa.",
      "Para sostener causalidad, se requiere un diseño que controle explicaciones alternativas, una secuencia temporal coherente y evidencia del mecanismo."
    ]}
  ],
  kale: [
    { id: "geo-erosion", pregunta: "¿Cómo transforman el paisaje el agua y el viento?", lineas: [
      "La **meteorización** descompone o altera rocas; la **erosión** desprende y transporta materiales; la sedimentación los deposita. Agua, viento, gravedad y cambios de temperatura participan en estos procesos.",
      "Al interpretar un paisaje, relaciona clima, relieve, tipo de roca, cobertura vegetal y tiempo geológico. Una cárcava no aparece por un único factor aislado."
    ]},
    { id: "cts-clima", pregunta: "¿Qué diferencia el efecto invernadero del calentamiento global?", lineas: [
      "El **efecto invernadero** es un proceso natural: ciertos gases absorben y reemiten radiación infrarroja. El aumento de gases por actividades humanas intensifica ese efecto y contribuye al **calentamiento global**.",
      "No confundas cambio climático con un día caluroso: se estudian tendencias de largo plazo y cambios en temperatura, precipitación, océanos y eventos extremos."
    ]}
  ],
  gaspar: [
    { id: "social-constitucion", pregunta: "¿Qué significa que Colombia sea un Estado social de derecho?", lineas: [
      "La Constitución de 1991 define a Colombia como un **Estado social de derecho**: las autoridades están sometidas a la Constitución y deben proteger derechos, dignidad y condiciones para una vida en comunidad.",
      "La separación de poderes distribuye funciones; el control judicial, político y ciudadano limita abusos. No basta con que exista una ley: también importa su aplicación y la garantía efectiva de derechos."
    ]},
    { id: "social-proteccion", pregunta: "¿Cuándo se usa tutela, acción popular o habeas corpus?", lineas: [
      "La **acción de tutela** protege derechos fundamentales ante amenaza o vulneración; la **acción popular** protege derechos e intereses colectivos; el **habeas corpus** protege la libertad personal frente a una privación ilegal.",
      "En Saber 11 debes identificar el derecho afectado y el propósito del mecanismo, no escoger por la palabra que más se parece al caso."
    ]},
    { id: "social-participacion", pregunta: "¿Todos los mecanismos de participación sirven para lo mismo?", lineas: [
      "No: el **referendo** somete una norma a decisión; el **plebiscito** consulta una decisión política del Ejecutivo; la **consulta popular** formula una pregunta de trascendencia; la **revocatoria** busca terminar el mandato de un elegido.",
      "La clave es identificar qué se somete a decisión, quién convoca y qué efecto se busca."
    ]}
  ],
  sepulturero: [
    { id: "lectura-argumento", pregunta: "¿Cómo reconozco la tesis y las evidencias de un texto?", lineas: [
      "La **tesis** es la postura central que el autor busca defender. Los argumentos son razones que la respaldan; las evidencias pueden ser datos, ejemplos, testimonios o resultados de investigación.",
      "Distingue una premisa de una conclusión. Una conclusión no queda demostrada solo porque suene convincente: revisa la pertinencia y suficiencia de las evidencias."
    ]},
    { id: "lectura-falacias", pregunta: "¿Qué es una falacia y cómo la detecto?", lineas: [
      "Una **falacia** es un razonamiento defectuoso que puede parecer persuasivo. El **ad hominem** ataca a la persona en vez de responder a su argumento; la falsa causa atribuye causalidad sin evidencia suficiente.",
      "También hay generalización apresurada cuando se concluye sobre toda una población a partir de pocos casos. Pregunta siempre: ¿la evidencia realmente respalda la conclusión?"
    ]}
  ],
  sargento: [
    { id: "fis-newton", pregunta: "¿Cómo se analiza un cuerpo sometido a varias fuerzas?", lineas: [
      "Dibuja un **diagrama de cuerpo libre** y representa peso, normal, tensión, fricción y fuerzas aplicadas. Luego suma componentes vectoriales: la fuerza neta determina la aceleración mediante ΣF=m·a.",
      "Si la aceleración es cero, el cuerpo está en equilibrio traslacional; eso no significa que no actúen fuerzas, sino que su resultante es nula."
    ]},
    { id: "fis-cantidad-movimiento", pregunta: "¿Por qué importa el tiempo durante un choque?", lineas: [
      "El **impulso** es el cambio de cantidad de movimiento: J=Δp=F_prom·Δt. Para el mismo cambio de momento, aumentar el tiempo de interacción reduce la fuerza promedio.",
      "En un sistema aislado, la cantidad de movimiento total se conserva. La energía cinética puede transformarse en deformación, sonido o energía interna durante un choque inelástico."
    ]}
  ],
  nayra: [
    { id: "bio-nicho", pregunta: "¿Qué diferencia hay entre hábitat y nicho ecológico?", lineas: [
      "El **hábitat** es el lugar donde vive una especie. El **nicho** comprende los recursos que utiliza, las condiciones que tolera, sus horarios, interacciones y función dentro del ecosistema.",
      "Dos especies con nichos muy similares pueden competir cuando un recurso se vuelve limitante. La competencia puede ser intraespecífica o interespecífica."
    ]},
    { id: "bio-red-trofica", pregunta: "¿Qué pasa cuando desaparece un depredador?", lineas: [
      "Una red trófica conecta productores, consumidores y descomponedores. Si desaparece un depredador, la población de sus presas puede aumentar y modificar la vegetación y otras poblaciones.",
      "Ese efecto en cascada muestra que las relaciones ecológicas son sistémicas: una alteración local puede cambiar varios niveles tróficos."
    ]}
  ],
  brakko: [
    { id: "mate-ecuaciones", pregunta: "¿Cómo se modela una situación con una ecuación?", lineas: [
      "Define una variable, traduce las relaciones del enunciado y conserva la equivalencia al operar ambos lados. Después verifica la solución en el contexto, incluyendo unidades y restricciones.",
      "Una ecuación lineal representa una relación de cambio constante; una cuadrática puede modelar áreas, trayectorias o situaciones donde aparece una variable al cuadrado."
    ]},
    { id: "mate-probabilidad", pregunta: "¿Cómo cambia la probabilidad cuando dos eventos dependen?", lineas: [
      "Para eventos independientes, P(A∩B)=P(A)P(B). Si son dependientes, usa P(A∩B)=P(A)P(B|A): la probabilidad del segundo evento cambia al conocer el primero.",
      "No confundas independencia con exclusión mutua. Dos eventos excluyentes no pueden ocurrir juntos; dos eventos independientes sí pueden ocurrir simultáneamente."
    ]}
  ],
  caronte: [
    { id: "lectura-cuantificadores", pregunta: "¿Por qué una sola palabra puede cambiar la validez de un argumento?", lineas: [
      "Cuantificadores como **todos**, **algunos**, **ninguno** y **la mayoría** delimitan el alcance de una afirmación. Un contraejemplo basta para refutar una proposición universal, pero no una afirmación existencial.",
      "Al evaluar opciones, revisa negaciones, excepciones y condiciones. Una respuesta que cambia «algunos» por «todos» puede volver falsa una afirmación."
    ]},
    { id: "lectura-fuentes", pregunta: "¿Cómo descubro si varias noticias dependen de la misma fuente?", lineas: [
      "Rastrea quién produjo el dato original, cuándo y con qué método. Cinco portales que copian el mismo comunicado no equivalen a cinco fuentes independientes.",
      "La **corroboración** exige contrastar con registros, mediciones o investigaciones de origen autónomo y valorar posibles intereses del emisor."
    ]}
  ],
  mefisto: [
    { id: "mate-probabilidad-condicional", pregunta: "¿Qué es la probabilidad condicional?", lineas: [
      "La probabilidad de A dado B se escribe P(A|B)=P(A∩B)/P(B), siempre que P(B)>0. La información de que ocurrió B modifica el espacio de posibilidades.",
      "En una pregunta, identifica primero el universo que queda después de conocer la condición. No uses el total inicial si el enunciado restringe la población."
    ]},
    { id: "mate-valor-esperado", pregunta: "¿Una apuesta con premio alto siempre conviene?", lineas: [
      "El **valor esperado** combina cada resultado posible con su probabilidad: E(X)=Σx·P(x). Sirve para comparar ganancias o pérdidas promedio a largo plazo, no para predecir un único intento.",
      "Una apuesta puede ofrecer un premio grande y aun así tener valor esperado negativo si la probabilidad de ganar es suficientemente baja."
    ]}
  ],
  alma: [
    { id: "mate-independencia", pregunta: "¿Qué diferencia hay entre eventos independientes y excluyentes?", lineas: [
      "Dos eventos son **independientes** cuando conocer uno no cambia la probabilidad del otro: P(A|B)=P(A). Son **excluyentes** cuando no pueden ocurrir juntos: P(A∩B)=0.",
      "Si dos eventos tienen probabilidad positiva y son excluyentes, no son independientes. Confundir estos términos es un error frecuente al resolver problemas de azar."
    ]},
    { id: "lectura-proposito", pregunta: "¿Cómo identifico el propósito comunicativo?", lineas: [
      "Pregunta qué intenta hacer el emisor: informar, explicar, argumentar, narrar, instruir o persuadir. Examina el género, el destinatario, la selección de datos y el lenguaje empleado.",
      "Un texto puede informar y también defender una postura. Identifica la intención dominante y cómo se articulan sus partes."
    ]}
  ],
  aldric: [
    { id: "social-violencia", pregunta: "¿Cómo se analiza el periodo de La Violencia en Colombia?", lineas: [
      "No lo reduzcas a una pelea entre dos personas ni a una única causa. El periodo se relaciona con polarización partidista, disputas por poder y tierra, violencia regional y transformaciones sociales.",
      "Para evaluar una fuente histórica, identifica quién la produjo, desde qué lugar, en qué fecha y qué intereses o límites tiene. Contrasta memorias, documentos y estudios."
    ]},
    { id: "social-conflicto-paz", pregunta: "¿Cómo se estudia un conflicto armado desde varias perspectivas?", lineas: [
      "Reconoce actores, intereses, causas estructurales, decisiones, impactos territoriales y población afectada. Distingue hechos, interpretaciones y justificaciones de los actores.",
      "Los procesos de paz, la justicia transicional y la reparación buscan responder a dimensiones distintas: verdad, responsabilidad, derechos de las víctimas, garantías de no repetición y reconciliación.",
      "El **Derecho Internacional Humanitario (DIH)** regula la conducción de las hostilidades y protege a quienes no participan o dejaron de participar en ellas; limita los medios y métodos de guerra. No es lo mismo que los derechos humanos, que siguen aplicándose durante los conflictos, ni que la justicia transicional."
    ]}
  ],
  kira: [
    { id: "lectura-sesgo", pregunta: "¿Cómo identifico el sesgo de una fuente?", lineas: [
      "Observa quién habla, a quién se dirige, qué información selecciona y qué voces deja por fuera. El **sesgo** no convierte automáticamente una afirmación en falsa, pero exige revisar evidencia y propósito.",
      "Una fuente confiable explica su método, reconoce límites y permite verificar sus datos. Contrasta con fuentes independientes antes de aceptar una conclusión."
    ]},
    { id: "lectura-argumentacion", pregunta: "¿Cómo evalúo si un argumento es sólido?", lineas: [
      "Revisa si las premisas son pertinentes y suficientes, si la conclusión se sigue de ellas y si hay contraejemplos. Evita confundir popularidad con verdad o atacar a quien habla.",
      "Un argumento puede contener datos correctos y aun así llegar a una conclusión excesiva. La fuerza del razonamiento depende del vínculo lógico entre evidencia y conclusión."
    ]}
  ],
  thorgar: [
    { id: "bio-homeostasis", pregunta: "¿Cómo mantiene el cuerpo estable su medio interno?", lineas: [
      "La **homeostasis** regula variables como temperatura, glucosa, agua y pH. En la retroalimentación negativa, una respuesta contrarresta el cambio inicial: por ejemplo, la insulina favorece que la glucosa sanguínea disminuya.",
      "La retroalimentación positiva amplifica un proceso en situaciones específicas, como la coagulación. No todos los mecanismos de regulación funcionan de la misma manera."
    ]},
    { id: "fis-termodinamica", pregunta: "¿Qué diferencia hay entre calor y temperatura?", lineas: [
      "La **temperatura** se relaciona con el estado térmico de un sistema; el **calor** es energía que se transfiere por una diferencia de temperatura. No son sinónimos ni se miden con la misma unidad.",
      "En un proceso, la energía interna puede cambiar por transferencia de calor o por trabajo. En gases ideales, relaciona presión, volumen y temperatura absoluta en kelvin."
    ]}
  ],
  vulkan: [
    { id: "qui-redox", pregunta: "¿Qué ocurre en una reacción de oxidación-reducción?", lineas: [
      "En una reacción **redox** se transfieren electrones y cambian los números de oxidación. Oxidarse es perder electrones y aumentar el número de oxidación; reducirse es ganarlos y disminuirlo.",
      "El agente oxidante acepta electrones y se reduce; el agente reductor los cede y se oxida. No confundas quién se oxida con quién causa la oxidación."
    ]},
    { id: "qui-cinetica", pregunta: "¿Cómo puedo acelerar una reacción sin cambiar sus productos de equilibrio?", lineas: [
      "La temperatura, la concentración, la superficie de contacto y los catalizadores pueden modificar la **rapidez de reacción**. Un catalizador reduce la energía de activación al ofrecer una ruta alternativa.",
      "El catalizador acelera las reacciones directa e inversa; no cambia la constante de equilibrio a temperatura fija. Eso es cinética, no desplazamiento del equilibrio."
    ]}
  ],
  valkiria: [
    { id: "fis-momento-torque", pregunta: "¿Por qué una lanza larga puede facilitar un giro?", lineas: [
      "El **momento de fuerza o torque** mide la tendencia a producir rotación: τ=r·F·sen(θ). Depende de la fuerza, la distancia al eje y el ángulo de aplicación.",
      "Aumentar el brazo de palanca puede producir el mismo torque con menor fuerza. No basta con que el objeto sea largo: importa dónde y en qué dirección aplicas la fuerza."
    ]},
    { id: "fis-energia", pregunta: "¿Qué ocurre con la energía durante un choque?", lineas: [
      "La cantidad de movimiento se conserva en un sistema aislado. En un choque elástico también se conserva la energía cinética; en uno inelástico parte de ella se transforma en deformación, calor y sonido.",
      "Distingue conservación de energía total de conservación de energía cinética. No son afirmaciones equivalentes."
    ]}
  ],
};
