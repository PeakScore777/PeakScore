// Lecciones de lectura, inglés y análisis social para El Dorado.
// Basadas en la organización conceptual de los materiales de estudio del proyecto.
// Cada tema enseña con una explicación breve, un ejemplo del mundo y una clave Saber 11.

type NpcTopicLectura = { id: string; pregunta: string; lineas: string[] };

export const NPC_SABER11_LECTURA = {
  sepulturero: [
    {
      id: "s11-lectura-sepulturero-modalidades-textuales",
      pregunta: "¿Cómo sé qué clase de pergamino tengo delante?",
      lineas: [
        "La narración cuenta hechos; la descripción muestra rasgos; la exposición explica; la argumentación defiende una tesis con razones.",
        "Una crónica puede narrar y explicar; clasifica por el propósito que domina, no por una palabra aislada.",
        "Pregunta qué intenta hacer el texto y cómo organiza la información antes de elegir su modalidad.",
      ],
    },
    {
      id: "s11-lectura-sepulturero-coherencia-cohesion",
      pregunta: "¿Por qué un pergamino puede tener frases correctas y aun así no entenderse?",
      lineas: [
        "La coherencia mantiene una idea global y un orden lógico; la cohesión conecta frases con conectores y referentes.",
        "Si escribo «Mara llegó. Por eso llovía», el conector no crea una relación lógica que no existe.",
        "Revisa sentido global para coherencia y enlaces lingüísticos para cohesión; son problemas distintos.",
      ],
    },
  ],
  caronte: [
    {
      id: "s11-lectura-caronte-tesis-argumentos",
      pregunta: "¿Cómo encuentro la idea que el autor quiere que acepte?",
      lineas: [
        "La tesis es la postura defendida; los argumentos son razones que la apoyan y las evidencias las respaldan.",
        "En «la aldea debe proteger el río porque abastece a tres barrios», la propuesta es tesis y la razón es argumento.",
        "No confundas el dato más llamativo con la tesis: busca qué afirma el autor y qué intenta demostrar.",
      ],
    },
    {
      id: "s11-lectura-caronte-contraargumento-fuentes",
      pregunta: "¿Un autor pierde su postura cuando reconoce una objeción?",
      lineas: [
        "Un contraargumento presenta una objeción; la refutación responde con razones o evidencia.",
        "Una fuente revela la perspectiva de quien la produce, pero no representa automáticamente a toda la sociedad.",
        "Identifica autor, fecha, propósito, interés y evidencia; luego compara con fuentes independientes.",
      ],
    },
  ],
  kira: [
    {
      id: "s11-lectura-kira-hecho-opinion-falacias",
      pregunta: "¿Cómo desenmascaro una afirmación que parece convincente?",
      lineas: [
        "Un hecho puede contrastarse; una opinión expresa una valoración. Una falacia usa un razonamiento defectuoso para convencer.",
        "«El plan cuesta 50 monedas» puede verificarse; «es el mejor plan» necesita criterios y argumentos.",
        "Busca evidencia y revisa si la conclusión se sigue de ella; no confundas seguridad al hablar con validez.",
      ],
    },
    {
      id: "s11-lectura-kira-textos-discontinuos-caricatura",
      pregunta: "¿Cómo leo una caricatura sin quedarme solo con el dibujo?",
      lineas: [
        "Una caricatura combina imagen, símbolos, exageración e ironía para construir una crítica.",
        "Un funcionario dibujado sobre un trono de papeles puede representar burocracia, según el contexto.",
        "Relaciona símbolos, texto y situación histórica; justifica quién es criticado y qué postura se sugiere.",
      ],
    },
  ],
  bruja: [
    {
      id: "s11-lectura-bruja-english-main-idea",
      pregunta: "How do I find the main idea without translating every word?",
      lineas: [
        "Lee el título y las primeras oraciones; después pregúntate cuál es el tema principal del texto completo.",
        "Los ejemplos y los detalles repetidos respaldan la idea principal, pero no son automáticamente la idea principal.",
        "Descarta una opción que sea cierta en una sola oración, pero que no explique el texto en su conjunto.",
      ],
    },
    {
      id: "s11-lectura-bruja-english-inference-reference",
      pregunta: "How can I understand a word or pronoun from context?",
      lineas: [
        "Usa las pistas cercanas para deducir el significado de una palabra; combina la gramática y el sentido para identificar a qué se refieren it, they o this.",
        "En «The villagers repaired the bridge. They worked all morning», «They» se refiere a los habitantes del pueblo.",
        "Comprueba el número gramatical, el significado y la oración anterior; no deduzcas una referencia basándote únicamente en una traducción.",
      ],
    },
  ],
  aldric: [
    {
      id: "s11-lectura-aldric-perspectiva-fuentes-historia",
      pregunta: "¿Por qué dos crónicas cuentan distinto una misma decisión del reino?",
      lineas: [
        "Cada fuente se produce desde una época, posición e interés; por eso selecciona hechos y les da distinto sentido.",
        "Una orden oficial muestra lo que la autoridad quería lograr; un testimonio comunitario puede revelar efectos locales.",
        "Contrasta quién escribe, para quién, con qué propósito y qué evidencia aporta cada fuente.",
      ],
    },
    {
      id: "s11-lectura-aldric-constitucion-mecanismos",
      pregunta: "¿Todos los conflictos se resuelven con el mismo mecanismo constitucional?",
      lineas: [
        "La tutela protege derechos fundamentales; la acción popular protege intereses colectivos; el habeas corpus protege la libertad personal.",
        "Una amenaza a la salud individual no es igual a contaminar el río de toda la aldea ni a una detención ilegal.",
        "Identifica el derecho y la finalidad de la solicitud antes de escoger el mecanismo.",
      ],
    },
  ],
  gaspar: [
    {
      id: "s11-lectura-gaspar-pensamiento-sistemico",
      pregunta: "¿Por qué una decisión del consejo puede ayudar a unos y perjudicar a otros?",
      lineas: [
        "El pensamiento sistémico relaciona dimensiones sociales, económicas, políticas y ambientales de un problema.",
        "Un arancel puede proteger a ciertos productores, pero también elevar precios para quienes compran.",
        "Identifica actores, beneficios, costos y efectos indirectos antes de valorar una política.",
      ],
    },
    {
      id: "s11-lectura-gaspar-causalidad-social",
      pregunta: "¿Cómo sé si una medida causó un cambio o solo ocurrió antes?",
      lineas: [
        "Que dos hechos ocurran seguidos no prueba que uno cause al otro; pueden existir otros factores.",
        "Si bajan los robos después de instalar faroles, también revisa vigilancia, reportes y cambios en la población.",
        "Busca mecanismo, comparación y explicaciones alternativas; evita concluir por una sola coincidencia.",
      ],
    },
  ],
  kale: [
    {
      id: "s11-lectura-kale-territorio-riesgo",
      pregunta: "¿Por qué la misma lluvia no provoca el mismo daño en todos los pueblos?",
      lineas: [
        "El riesgo depende de amenaza, exposición y vulnerabilidad; el territorio y la infraestructura cambian el impacto.",
        "Un barrio en la ronda del río y con drenajes obstruidos queda más expuesto que otro bien planificado.",
        "Compara condiciones físicas y sociales; no expliques un desastre solo por la lluvia.",
      ],
    },
    {
      id: "s11-lectura-kale-mapas-escalas-fuentes",
      pregunta: "¿Qué debo revisar antes de sacar conclusiones de un mapa?",
      lineas: [
        "Lee título, leyenda, orientación, escala, fecha y fuente; cada símbolo representa una categoría o cantidad.",
        "Un mapa de riesgo no muestra el mismo fenómeno que uno de densidad poblacional, aunque representen el mismo lugar.",
        "Verifica qué variable representa y qué límites tiene; el mapa es un modelo, no el territorio completo.",
      ],
    },
  ],
  tadeo: [
    {
      id: "s11-lectura-tadeo-graficas-ejes",
      pregunta: "¿Cómo evito que una gráfica me engañe?",
      lineas: [
        "Lee título, unidades, intervalos y origen de los ejes antes de comparar alturas o pendientes.",
        "Un eje truncado puede exagerar visualmente una diferencia pequeña sin cambiar los datos reales.",
        "Calcula la diferencia con los valores y distingue cambio absoluto de porcentaje.",
      ],
    },
    {
      id: "s11-lectura-tadeo-muestra-sesgo",
      pregunta: "¿Una encuesta con mil respuestas siempre representa a la aldea?",
      lineas: [
        "Una muestra debe representar a la población; el sesgo aparece si el método favorece ciertos grupos.",
        "Preguntar solo a clientes de la posada excluye a quienes no viajan o usan otro alojamiento.",
        "Revisa quién pudo responder y quién quedó por fuera; el tamaño no corrige una selección sesgada.",
      ],
    },
  ],
} satisfies Record<string, NpcTopicLectura[]>;
