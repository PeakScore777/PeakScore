// Quinta capa de enseñanza Saber 11 para El Dorado.
// Microlecciones nuevas: teoría esencial, ejemplo del mundo y clave de razonamiento.
// No altera los diálogos del Sabio, Yuma ni Cacique Guatavita.

type NpcTopicMaestria = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_MAESTRIA: Record<string, NpcTopicMaestria[]> = {
  rosa: [
    {
      id: "s11-maestria-rosa-corrosion-redox",
      pregunta: "¿Por qué la espada se cubre de óxido aunque nadie la toque?",
      lineas: [
        "La oxidación ocurre cuando una sustancia pierde electrones; la reducción ocurre cuando otra los gana.",
        "En el óxido, el hierro reacciona con oxígeno y humedad. El agua salada suele acelerar la corrosión.",
        "Busca transferencia de electrones y cambios de número de oxidación; no confundas oxidación solo con oxígeno.",
      ],
    },
  ],
  chia: [
    {
      id: "s11-maestria-chia-proporcionalidad-inversa",
      pregunta: "¿Por qué más ayudantes pueden significar menos tiempo de trabajo?",
      lineas: [
        "En una proporción inversa, al aumentar una cantidad, la otra disminuye en la misma relación.",
        "Si 4 aldeanos tardan 6 días, 8 tardarían 3, si trabajan al mismo ritmo y sin estorbarse.",
        "Comprueba si el producto se mantiene constante. No uses regla de tres directa por costumbre.",
      ],
    },
  ],
  iraca: [
    {
      id: "s11-maestria-iraca-cuenca-hidrografica",
      pregunta: "¿Por qué lo que arrojan río arriba termina afectando la laguna?",
      lineas: [
        "Una cuenca hidrográfica reúne el agua que fluye hacia un mismo río, lago o salida.",
        "La lluvia arrastra sedimentos y contaminantes desde zonas altas hasta cuerpos de agua conectados.",
        "En un mapa sigue pendientes, afluentes y divisorias; el agua no respeta los límites políticos.",
      ],
    },
  ],
  tomas: [
    {
      id: "s11-maestria-tomas-muestreo-sesgo",
      pregunta: "¿Cómo elijo viajeros sin favorecer siempre a los mismos?",
      lineas: [
        "Una muestra debe representar a la población; el sesgo aparece cuando el método favorece ciertos casos.",
        "Encuestar solo a quienes llegan temprano deja por fuera a quienes viajan de noche.",
        "Revisa selección, tamaño y cobertura de la muestra. Muchas respuestas no corrigen un método sesgado.",
      ],
    },
  ],
  efrain: [
    {
      id: "s11-maestria-efrain-ciclo-celular-mitosis",
      pregunta: "¿Cómo crece una criatura sin perder la información de sus células?",
      lineas: [
        "En el ciclo celular, la célula crece, duplica su ADN y luego se divide mediante mitosis y citocinesis.",
        "La mitosis reparte cromosomas duplicados para formar dos células hijas con la misma información genética.",
        "Interfase no es reposo: allí crece y duplica ADN. Distingue mitosis de meiosis, que forma gametos.",
      ],
    },
  ],
  guardiana: [
    {
      id: "s11-maestria-guardiana-sucesion-ecologica",
      pregunta: "¿Cómo vuelve el bosque después de un incendio?",
      lineas: [
        "La sucesión ecológica es el cambio gradual de comunidades en un lugar a través del tiempo.",
        "Tras un incendio con suelo conservado suele ocurrir sucesión secundaria; sobre roca nueva puede ser primaria.",
        "Identifica si queda suelo, semillas y organismos. La recuperación no siempre vuelve al estado original.",
      ],
    },
  ],
  luz: [
    {
      id: "s11-maestria-luz-espectro-electromagnetico",
      pregunta: "¿Qué tienen en común la luz visible, las ondas de radio y los rayos X?",
      lineas: [
        "Todas son ondas electromagnéticas: transportan energía y pueden propagarse en el vacío.",
        "Se diferencian por frecuencia y longitud de onda; los rayos X tienen más frecuencia que la luz visible.",
        "Mayor frecuencia implica mayor energía por fotón. No confundas radiación ionizante con toda la radiación.",
      ],
    },
  ],
  bruja: [
    {
      id: "s11-maestria-bruja-reported-speech",
      pregunta: "How do I report what another character said?",
      lineas: [
        "Usa el **reported speech** (estilo indirecto) para comunicar lo que otra persona dijo sin citar sus palabras exactamente.",
        "'I am tired' puede transformarse en 'She said that she was tired'; los pronombres y el tiempo verbal pueden cambiar.",
        "Revisa quién habla, cuándo ocurre y qué verbo de reporte se utiliza. También pueden cambiar las expresiones de tiempo y lugar.",
      ],
    },
  ],
  ramiro: [
    {
      id: "s11-maestria-ramiro-capilaridad-tension-superficial",
      pregunta: "¿Cómo sube el agua por una raíz sin que nadie la empuje?",
      lineas: [
        "La capilaridad permite que un líquido avance por tubos estrechos debido a adhesión y cohesión.",
        "El agua se adhiere a paredes vegetales y sus moléculas se atraen; eso ayuda a su ascenso por vasos finos.",
        "Distingue adhesión (líquido-pared) de cohesión (líquido-líquido) y relaciónalas con el fenómeno.",
      ],
    },
  ],
  posadera: [
    {
      id: "s11-maestria-posadera-empleo-desempleo",
      pregunta: "¿Por qué no toda persona sin trabajo cuenta como desempleada?",
      lineas: [
        "La población económicamente activa reúne ocupados y personas sin empleo que buscan y están disponibles.",
        "Quien no trabaja ni busca empleo suele clasificarse fuera de la fuerza laboral, según la definición estadística.",
        "Lee la definición usada y el periodo de referencia. No confundas desempleo con inactividad laboral.",
      ],
    },
  ],
  tadeo: [
    {
      id: "s11-maestria-tadeo-diagrama-dispersion",
      pregunta: "¿Cómo descubro si dos medidas cambian juntas?",
      lineas: [
        "Un diagrama de dispersión representa pares de datos; cada punto corresponde a dos variables observadas.",
        "Una tendencia ascendente indica asociación positiva; una descendente, asociación negativa.",
        "La asociación no prueba causalidad. Busca valores atípicos y variables que puedan explicar ambas medidas.",
      ],
    },
  ],
  kale: [
    {
      id: "s11-maestria-kale-riesgo-desastre-vulnerabilidad",
      pregunta: "¿Por qué la misma inundación afecta más a unos barrios que a otros?",
      lineas: [
        "El riesgo combina amenaza, exposición y vulnerabilidad; no depende solo del fenómeno natural.",
        "Una inundación puede causar más daño donde hay viviendas frágiles, alta exposición y poca prevención.",
        "Distingue amenaza (evento posible) de desastre (daño social). Evalúa condiciones humanas y territoriales.",
      ],
    },
  ],
  gaspar: [
    {
      id: "s11-maestria-gaspar-pib-indicadores-economia",
      pregunta: "¿Cómo sabe el reino si su economía produce más que antes?",
      lineas: [
        "El PIB mide el valor de bienes y servicios finales producidos dentro de un país en un periodo.",
        "El PIB nominal usa precios actuales; el real ajusta cambios de precios para comparar producción.",
        "Más PIB no significa que todos vivan mejor: revisa población, distribución, ambiente y calidad de vida.",
      ],
    },
  ],
  sepulturero: [
    {
      id: "s11-maestria-sepulturero-narrador-focalizacion",
      pregunta: "¿Quién cuenta la historia y desde qué ojos la vemos?",
      lineas: [
        "El narrador es la voz que cuenta; no debe confundirse automáticamente con el autor real.",
        "La focalización limita la información: un personaje sabe lo que vive, mientras un narrador omnisciente puede saber más.",
        "Pregunta quién habla, qué conoce y qué oculta. Eso cambia cómo interpretas los hechos.",
      ],
    },
  ],
  sargento: [
    {
      id: "s11-maestria-sargento-leyes-newton-diagrama-fuerzas",
      pregunta: "¿Cómo descubro qué fuerzas actúan sobre un guardia?",
      lineas: [
        "La primera ley de Newton describe la inercia: si la fuerza neta es cero, no cambia la velocidad.",
        "La segunda relaciona fuerza neta y aceleración: ΣF = m·a; la tercera describe pares de acción y reacción.",
        "Dibuja cada fuerza sobre el mismo cuerpo y suma vectores. Acción y reacción actúan en cuerpos distintos.",
      ],
    },
  ],
  nayra: [
    {
      id: "s11-maestria-nayra-cascada-trofica",
      pregunta: "¿Por qué quitar un depredador puede cambiar todo el bosque?",
      lineas: [
        "Una cascada trófica ocurre cuando un cambio en un nivel alimentario afecta a otros niveles.",
        "Si desaparecen lobos, algunos herbívoros pueden aumentar y consumir más plantas, alterando el hábitat.",
        "Sigue efectos directos e indirectos en la red; no supongas que cada especie afecta solo a su presa.",
      ],
    },
  ],
  brakko: [
    {
      id: "s11-maestria-brakko-area-volumen-solidos",
      pregunta: "¿Cuánto material necesito para construir una torre y cuánto espacio ocupará?",
      lineas: [
        "El área mide superficie; el volumen mide espacio tridimensional. Sus unidades son distintas.",
        "Un prisma tiene volumen área de base por altura; un cilindro, πr²h.",
        "Dibuja la forma y convierte unidades antes de operar. No uses cm² para expresar volumen.",
      ],
    },
  ],
  caronte: [
    {
      id: "s11-maestria-caronte-proposito-argumentativo-audiencia",
      pregunta: "¿Cómo descubro a quién intenta convencer un pergamino?",
      lineas: [
        "El propósito comunicativo es la intención del texto: informar, explicar, narrar, criticar o persuadir.",
        "La audiencia prevista influye en vocabulario, ejemplos y tono; un aviso para viajeros no habla igual que una crónica.",
        "Relaciona propósito, destinatario y recursos. No confundas el tema del texto con lo que busca lograr.",
      ],
    },
  ],
  mefisto: [
    {
      id: "s11-maestria-mefisto-valor-esperado",
      pregunta: "¿Una apuesta con premio grande siempre conviene?",
      lineas: [
        "El valor esperado es el promedio teórico a largo plazo: suma cada resultado multiplicado por su probabilidad.",
        "Si ganas 10 monedas con probabilidad 1/2 y pierdes 6 con probabilidad 1/2, el valor esperado es 2.",
        "Incluye ganancias y pérdidas. Un valor esperado positivo no garantiza ganar en una ronda.",
      ],
    },
  ],
  alma: [
    {
      id: "s11-maestria-alma-inmunidad-vacunas",
      pregunta: "¿Cómo aprende el cuerpo a reconocer una criatura peligrosa?",
      lineas: [
        "El sistema inmune reconoce agentes extraños; ciertas células producen anticuerpos específicos.",
        "Las vacunas entrenan la memoria inmunológica sin requerir sufrir la enfermedad de la misma manera.",
        "Distingue respuesta innata, rápida y general, de respuesta adaptativa, específica y con memoria.",
      ],
    },
  ],
  valkiria: [
    {
      id: "s11-maestria-valkiria-maquinas-simples-palancas",
      pregunta: "¿Cómo levanto una roca pesada con una barra y menos fuerza?",
      lineas: [
        "Una palanca gira alrededor de un punto de apoyo; el torque depende de fuerza y brazo perpendicular.",
        "Alejar la fuerza del apoyo aumenta el torque. Así puedes equilibrar una carga mayor con menor fuerza.",
        "Compara brazos de palanca y equilibrio de torques; no confundas fuerza con trabajo total.",
      ],
    },
  ],
  aldric: [
    {
      id: "s11-maestria-aldric-descentralizacion-territorial",
      pregunta: "¿Por qué un municipio puede decidir asuntos sin esperar al rey?",
      lineas: [
        "La descentralización distribuye competencias y recursos a entidades territoriales con autonomía definida por la ley.",
        "En Colombia, departamentos, distritos y municipios cumplen funciones propias dentro del orden constitucional.",
        "Distingue descentralización de desconcentración: transferir competencias no es solo mover oficinas.",
      ],
    },
  ],
  kira: [
    {
      id: "s11-maestria-kira-ethos-pathos-logos",
      pregunta: "¿Cómo intenta convencer un mercader: con autoridad, emoción o razones?",
      lineas: [
        "**Ethos** apela a credibilidad; **pathos**, a emociones; **logos**, a razones y evidencias.",
        "Un vendedor puede citar su experiencia, despertar miedo o comparar precios para persuadir.",
        "Identifica el recurso dominante y evalúa si la evidencia sostiene la conclusión.",
      ],
    },
  ],
  thorgar: [
    {
      id: "s11-maestria-thorgar-calor-especifico-calorimetria",
      pregunta: "¿Por qué una olla tarda más en calentarse que una cuchara?",
      lineas: [
        "El calor específico indica cuánta energía necesita una unidad de masa para subir un grado.",
        "Q = m·c·ΔT: más masa o mayor calor específico exige más energía para el mismo cambio térmico.",
        "Distingue calor transferido de temperatura. Comprueba unidades de masa, calor específico y ΔT.",
      ],
    },
  ],
  vulkan: [
    {
      id: "s11-maestria-vulkan-solubilidad-precipitacion",
      pregunta: "¿Por qué aparece un sólido al mezclar dos líquidos transparentes?",
      lineas: [
        "La solubilidad es la cantidad máxima de soluto que puede disolverse en ciertas condiciones.",
        "Si al mezclar soluciones se supera esa capacidad o se forma un compuesto poco soluble, aparece un precipitado.",
        "Identifica iones y condiciones; no todo sólido nuevo es un gas ni toda mezcla produce precipitación.",
      ],
    },
  ],
};
