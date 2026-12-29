/**
 * The debates of Nemesis. None of them has a lettered answer: each one is a
 * situation, a provocation and a position the student has to defend with
 * reasons and evidence. Fiction is always labelled as a simulation; the real
 * facts that appear are few, checkable, and carry their source.
 *
 * Every provocation hides two to four flaws of reasoning (traps). The student
 * is never told how many there are. Whoever sees them scores; whoever does not
 * gets a counterargument aimed exactly at the one they missed.
 *
 * They touch the Saber 11 competencies (lectura crítica, ciencias sociales y
 * ciudadanas, ciencias naturales, razonamiento) without being a mock exam.
 */
import type { Challenge } from "./types";

export const POINTS_PER_CHALLENGE = 50;

export const CHALLENGES: Challenge[] = [
  {
    id: "administrador-perfecto",
    area: "sociales",
    tier: 1,
    title: "El administrador perfecto",
    simulation: true,
    context: "SIMULACIÓN. Una civilización construye un sistema que administra todos sus recursos. El hambre desaparece y los conflictos disminuyen. A cambio, nadie puede tomar una decisión importante sin que el sistema la autorice.",
    provocation: "Cero hambre. Cero guerras internas. Antes de mi sistema tenían libertad y también niños sin comer. O aceptan que decida yo, o vuelven a eso. No veo una tercera opción, y me gustaría que me la enseñaras.",
    position: "Decide si esa sociedad debería conservar el sistema tal como está. Defiende la respuesta que quieras, pero contesta a lo que ella acaba de afirmar.",
    traps: [
      { id: "dilema", name: "Falso dilema: dos opciones como si no hubiera más", seen: ["dilema", "tercera opcion", "otra opcion", "otras opciones", "punto medio", "sin renunciar", "se puede+ambas", "no son las unicas", "combinar", "limitar+sistema", "supervis"], counter: "Aceptaste mi menú sin mirarlo. Te ofrecí obediencia o hambre, y elegiste entre las dos. ¿Quién te dijo que un sistema que reparte comida necesita también decidir con quién te casas?" },
      { id: "correccion", name: "Quién corrige al que decide", seen: ["error", "corregir", "equivoca", "rendir cuentas", "rendicion", "responsab", "apelar", "revisar", "control"], counter: "Bien, supongamos que funciona. Hoy. ¿Y el día que el sistema se equivoque y nadie recuerde cómo se decide sin él? No has dicho quién lo corrige." },
      { id: "medida", name: "Confundir lo que se mide con lo que importa", seen: ["dignidad", "participa", "autonomia", "sentido", "no todo+medir", "bienestar+mas", "calidad de vida", "libertad"], counter: "Te enseñé dos cifras, hambre y guerras, y discutiste dentro de ellas. ¿Qué cosa valiosa se perdió sin aparecer en mi informe?" },
    ],
    anchors: ["autonomía", "participación", "libertad", "legitimidad", "error", "responsabilidad", "derechos", "control", "hambre"],
    facts: [
      { claim: "El artículo 21 de la Declaración Universal de los Derechos Humanos (1948) reconoce el derecho de toda persona a participar en el gobierno de su país.", source: "Naciones Unidas, Declaración Universal de los Derechos Humanos, art. 21" },
    ],
    fallbackCounter: "Has visto el truco. Entonces respóndeme lo difícil: si limitar mi sistema hace que mil personas más pasen hambre este año, ¿sigues limitándolo? ¿Y se lo explicarías a esas mil?",
    fallbackEvidence: "Dame un mecanismo, no un deseo. ¿Qué regla concreta permitiría aprovechar el sistema y a la vez frenarlo cuando falle?",
  },
  {
    id: "dos-discursos",
    area: "lectura",
    tier: 1,
    title: "Dos discursos",
    simulation: true,
    context: "SIMULACIÓN. Se discute cerrar el centro de una ciudad a los carros. ALCALDESA: «Quien se opone está en contra del futuro. O cerramos el centro o la ciudad se ahoga». COMERCIANTE: «Ella nunca ha tenido un negocio, ¿qué va a saber? En otra ciudad cerraron dos tiendas cuando hicieron esto. Nos va a arruinar a todos».",
    provocation: "Cien personas escucharon los dos discursos. La mayoría salió convencida por el que habló al final. Yo le daría la razón a la alcaldesa: quiere menos humo, y el humo es malo. Con eso me basta. ¿A ti no?",
    position: "Señala qué falla en el razonamiento de cada discurso, y también en el mío. Luego di qué información pedirías antes de votar.",
    traps: [
      { id: "dilema", name: "Falso dilema de la alcaldesa", seen: ["dilema", "o cerramos+o", "dos opciones", "unica opcion", "otras alternativas", "otras opciones", "extremo"], counter: "Se te pasó la alcaldesa. Dice que o se cierra el centro o la ciudad se ahoga. ¿No hay nada entre un extremo y el otro? Horarios, transporte, una prueba de tres meses." },
      { id: "persona", name: "Ataque a la persona", seen: ["ad hominem", "ataca a la persona", "ataque personal", "descalifica", "nunca ha tenido+negocio", "a la persona", "contra del futuro"], counter: "El comerciante no discute el plan: discute a quién lo propone. ¿Que ella no tenga una tienda hace falsa alguna cifra?" },
      { id: "generalizacion", name: "Generalizar desde dos casos", seen: ["generaliza", "dos tiendas", "pocos casos", "muestra", "no significa que todos", "un solo caso", "otra ciudad"], counter: "Dos tiendas cerraron en otra ciudad y ya estamos todos arruinados. ¿Cuántas abrieron? ¿Cuántas habrían cerrado igual?" },
      { id: "conclusion", name: "Dar por bueno el argumento porque gusta la conclusión", seen: ["tu razonamiento", "nemesis", "tambien te equivocas", "el humo+no", "que sea bueno+no", "buena intencion", "la conclusion"], counter: "Me dejaste escapar a mí. Dije que como el humo es malo, el discurso es bueno. Una conclusión que te agrada no arregla un argumento roto." },
    ],
    anchors: ["falacia", "falso dilema", "ad hominem", "generalización", "evidencia", "sesgo", "datos", "tráfico", "comercio"],
    facts: [
      { claim: "El falso dilema, el ataque a la persona y la generalización apresurada son falacias informales descritas en los manuales de lógica.", source: "I. Copi y C. Cohen, Introducción a la lógica" },
    ],
    fallbackCounter: "Desmontaste los tres. Ahora ten cuidado: que un argumento sea malo no hace falsa su conclusión. ¿Y si cerrar el centro fuera buena idea y nadie hubiera sabido defenderla?",
    fallbackEvidence: "Dime dos datos concretos que cambiarían tu voto, y hacia dónde lo moverían.",
  },
  {
    id: "dos-hospitales",
    area: "datos",
    tier: 2,
    title: "Dos hospitales",
    simulation: true,
    context: "SIMULACIÓN. Un ministerio ficticio va a cerrar uno de dos hospitales. Solo tiene esta tabla, con mil pacientes atendidos en cada uno.",
    data: {
      caption: "Pacientes que se recuperan",
      headers: ["", "Hospital Norte", "Hospital Sur"],
      rows: [
        ["Casos leves", "190 de 200", "720 de 800"],
        ["Casos graves", "480 de 800", "100 de 200"],
        ["Total", "670 de 1000", "820 de 1000"],
      ],
    },
    provocation: "Ochenta y dos de cada cien contra sesenta y siete. El Hospital Sur salva más gente. Cierro el Norte esta misma tarde y nadie podrá decir que no miré los datos.",
    position: "¿Cerrarías el Hospital Norte? Usa las filas de la tabla, no solo el total.",
    traps: [
      { id: "simpson", name: "El total esconde lo que muestran los grupos", seen: ["95", "60%", "60 %", "90%", "50%", "en cada grupo", "por separado", "casos graves+mejor", "leves y graves", "ambos grupos", "simpson", "proporcion+graves"], counter: "Volviste al total, que es donde te estaba esperando. Mira cada fila. En leves gana el Norte. En graves también gana el Norte. ¿Cómo puede ir perdiendo?" },
      { id: "mezcla", name: "Los hospitales no atienden lo mismo", seen: ["mas graves", "casos graves", "recibe", "atiende+graves", "distintos pacientes", "tipo de paciente", "mezcla", "no es comparable", "800"], counter: "No me has dicho qué pacientes recibe cada uno. Uno atiende ochocientos graves y el otro doscientos. ¿Estás comparando médicos o estás comparando enfermos?" },
      { id: "consecuencia", name: "Qué pasa después de cerrar", seen: ["si se cierra", "si cierran", "a donde iran", "adonde", "saturar", "colapsar", "consecuencia", "quien atenderia"], counter: "Y si te hago caso y cierro el Norte, ¿adónde van sus ochocientos pacientes graves? Al hospital que peor los trata." },
    ],
    anchors: ["graves", "leves", "proporción", "total", "porcentaje", "comparar", "pacientes", "tabla"],
    facts: [
      { claim: "El mismo efecto apareció en las admisiones de la Universidad de California en Berkeley de 1973: el total parecía mostrar un sesgo que cambiaba al mirar cada departamento.", source: "P. Bickel, E. Hammel y J. O'Connell, «Sex Bias in Graduate Admissions», Science 187 (1975)" },
    ],
    fallbackCounter: "Leíste la tabla mejor que el ministro. Pero cuidado: tú también confías en dos categorías que alguien inventó. ¿Quién decidió qué caso es grave, y si cada hospital lo decide a su manera?",
    fallbackEvidence: "Muéstrame la cuenta. Calcula al menos dos porcentajes por grupo y dime qué dato pedirías para estar más seguro.",
  },
  {
    id: "versalles-y-la-guerra",
    area: "historia",
    tier: 2,
    title: "Una sola causa",
    simulation: false,
    context: "Afirmación en disputa: «Las reparaciones impuestas a Alemania en 1919 causaron la Segunda Guerra Mundial». Cronología: Tratado de Versalles, 28 de junio de 1919. Hiperinflación alemana, 1923. Crisis económica mundial, desde 1929. Hitler es nombrado canciller, 30 de enero de 1933. Invasión de Polonia, 1 de septiembre de 1939.",
    provocation: "Primero el tratado, después la guerra. Humillas a un país y veinte años más tarde te devuelve el golpe. Era inevitable. Las personas que decidieron entre medias solo empujaban una piedra que ya iba cayendo.",
    position: "¿Era inevitable? Discute la afirmación usando la cronología y di en qué momento alguien pudo decidir otra cosa.",
    traps: [
      { id: "post", name: "Después no significa a causa de", seen: ["no implica", "despues+no", "correlacion", "solo porque", "que ocurra antes", "anterior+no", "una cosa siga"], counter: "Repites mi orden: primero esto, luego aquello. Que algo ocurra antes no lo convierte en la causa. ¿Qué une a 1919 con 1939, además del calendario?" },
      { id: "unica", name: "Reducir un proceso a una sola causa", seen: ["1929", "crisis", "varias causas", "otros factores", "multicausal", "monocausal", "hiperinflacion", "nazismo", "depresion", "no fue la unica"], counter: "Sigues con una sola causa. Entre el tratado y el nombramiento de Hitler pasan catorce años y una crisis mundial. ¿No pesaron nada?" },
      { id: "inevitable", name: "Tratar lo que pasó como si hubiera sido inevitable", seen: ["inevitable", "decidi", "decision", "pudo", "pudieron", "alternativa", "evitar", "eligi", "responsab"], counter: "No tocaste la palabra que más me importaba: inevitable. Si nadie podía decidir otra cosa, nadie es responsable de nada. ¿Aceptas eso?" },
    ],
    anchors: ["1929", "crisis", "versalles", "causa", "decisiones", "hitler", "1933", "responsabilidad", "tratado"],
    facts: [
      { claim: "El artículo 231 del Tratado de Versalles atribuyó a Alemania y sus aliados la responsabilidad por los daños de la guerra.", source: "Tratado de Versalles (1919), art. 231" },
      { claim: "El Plan Marshall, tras la Segunda Guerra Mundial, siguió otro camino: ayuda económica para la reconstrucción de Europa occidental, incluida Alemania Occidental, desde 1948.", source: "Economic Cooperation Act, Estados Unidos, 1948" },
    ],
    fallbackCounter: "De acuerdo, hubo varias causas y hubo decisiones. Pero si todo influye en todo, ya no explicas nada. Ordénalas: ¿cuál quitarías para que la guerra fuera menos probable, y por qué esa?",
    fallbackEvidence: "Escoge una fecha de la cronología y dime quién podía decidir algo distinto ese día, y con qué información.",
  },
  {
    id: "co2-natural",
    area: "ciencias",
    tier: 3,
    title: "Siempre ha cambiado",
    simulation: false,
    context: "Afirmación en disputa: «El clima ha cambiado siempre de forma natural, así que el dióxido de carbono que emitimos no tiene importancia». Desde 1958 se mide ese gas de forma continua en el observatorio de Mauna Loa, en Hawái.",
    provocation: "Hubo glaciaciones sin una sola fábrica. Si el clima cambió antes sin ustedes, ahora también puede hacerlo sin ustedes. Y no me digas que lo afirman los científicos: eso es obedecer con bata blanca.",
    position: "Responde a las dos cosas: a si lo natural de antes explica lo de ahora, y a si citar a científicos es solo obedecer.",
    traps: [
      { id: "antes", name: "Que antes hubiera otra causa no descarta la de ahora", seen: ["antes+ahora", "incendio", "otra causa", "causas distintas", "no descarta", "no excluye", "que haya sido natural", "ambas", "tambien puede"], counter: "Me dejaste el salto intacto. También hubo incendios antes de que existieran los fósforos. ¿Eso prueba que ningún incendio de hoy lo empezó una persona?" },
      { id: "ritmo", name: "La velocidad del cambio importa", seen: ["velocidad", "ritmo", "rapido", "rapidez", "decadas", "miles de anos", "315", "420", "ppm", "aceler"], counter: "Dices que es distinto y no dices en qué. ¿Distinto en cantidad, en velocidad? Un número me bastaría." },
      { id: "autoridad", name: "Confiar en evidencia revisable no es obedecer", seen: ["evidencia", "revisa", "reproduc", "medicion", "datos", "verific", "metodo", "comprobar", "pares"], counter: "Te acusé de obedecer y no te defendiste. ¿Qué diferencia hay entre creerle a alguien por su cargo y creerle porque cualquiera puede repetir su medición?" },
    ],
    anchors: ["co2", "ppm", "mauna loa", "natural", "evidencia", "velocidad", "medición", "causa", "emisiones"],
    facts: [
      { claim: "La serie de Mauna Loa registra cerca de 315 partes por millón de CO2 en 1958 y más de 420 en años recientes.", source: "NOAA, Global Monitoring Laboratory, serie de Mauna Loa" },
      { claim: "El Sexto Informe del IPCC concluye que es inequívoco que la influencia humana ha calentado la atmósfera, el océano y la tierra.", source: "IPCC, AR6, Grupo de Trabajo I (2021)" },
    ],
    fallbackCounter: "Bien defendido. Entonces dime qué observación te haría cambiar de opinión. Si no existe ninguna, lo tuyo tampoco es ciencia.",
    fallbackEvidence: "Una cifra con su fuente, y una frase que diga qué demuestra esa cifra y qué no demuestra.",
  },
  {
    id: "noventa-y-nueve",
    area: "matematicas",
    tier: 3,
    title: "Noventa y nueve por ciento",
    simulation: true,
    context: "SIMULACIÓN. Una enfermedad ficticia afecta a 1 de cada 1000 personas. Existe una prueba que acierta el 99 % de las veces, tanto si la persona está enferma como si está sana. Se la hacen a toda una ciudad de 100 000 habitantes.",
    provocation: "La prueba acierta el noventa y nueve por ciento. A Lucía le dio positivo. Por lo tanto, Lucía tiene un noventa y nueve por ciento de probabilidad de estar enferma. Voy a aislarla hoy mismo. La matemática no se discute.",
    position: "¿Aislarías a Lucía? Calcula cuántas personas sanas de la ciudad darían positivo y decide con eso.",
    traps: [
      { id: "base", name: "Olvidar cuánta gente está sana", seen: ["1 de cada 1000", "uno de cada mil", "99900", "99 900", "99.900", "999", "la mayoria+san", "poca gente", "enfermedad rara", "tasa base"], counter: "Olvidaste preguntar cuánta gente está sana. En la ciudad hay unos cien enfermos y casi cien mil sanos. ¿De qué grupo salen más positivos?" },
      { id: "falsos", name: "Contar los falsos positivos", seen: ["falso positivo", "falsos positivos", "1000 sanos", "mil sanos", "1% de", "1 % de", "sanas+positivo", "sanos+positivo"], counter: "Uno por ciento de error suena a nada. Aplícalo a casi cien mil personas sanas y dime cuántas acabo de encerrar." },
      { id: "inversion", name: "Confundir «si está enferma da positivo» con «si da positivo está enferma»", seen: ["9%", "9 %", "10%", "10 %", "1 de cada 11", "no es lo mismo", "al reves", "nueve por ciento", "diez por ciento", "condicional"], counter: "Diste la vuelta a la frase igual que yo. Si está enferma, casi seguro da positivo. ¿Y si da positivo, casi seguro está enferma? Haz la cuenta con cien enfermos." },
      { id: "decision", name: "Decidir también depende del costo de equivocarse", seen: ["segunda prueba", "repetir", "otra prueba", "confirmar", "contagi", "mientras tanto", "grave", "costo", "precaucion"], counter: "Me diste un número, pero no una decisión. ¿Qué cuesta más, aislar a una sana o dejar libre a una enferma? ¿Y si pudieras repetir la prueba?" },
    ],
    anchors: ["positivo", "sanas", "enferma", "probabilidad", "falsos", "prueba", "1000", "99"],
    facts: [
      { claim: "La relación entre «P(positivo si enferma)» y «P(enferma si positivo)» la da el teorema de Bayes, publicado en 1763.", source: "T. Bayes, «An Essay towards solving a Problem in the Doctrine of Chances», Philosophical Transactions (1763)" },
    ],
    fallbackCounter: "La cuenta está bien, cerca de nueve por ciento. Ahora complícate: si la enfermedad fuera mortal y muy contagiosa, ¿un nueve por ciento te parecería poco?",
    fallbackEvidence: "Escríbeme los cuatro números: enfermos con positivo, enfermos con negativo, sanos con positivo y sanos con negativo.",
  },
  {
    id: "derechos-minoria",
    area: "etica",
    tier: 3,
    title: "La cuenta de los millones",
    simulation: true,
    context: "SIMULACIÓN. Un gobierno ficticio asegura que puede evitar una crisis que mataría a mucha gente. Para eso pide limitar de forma permanente los derechos de una minoría pequeña. Los datos de la crisis los calculó el mismo gobierno.",
    provocation: "Millones a un lado, unos pocos miles al otro. Una balanza lo resuelve en un segundo. Hablar de principios es un lujo de quien no tiene que mirar a los muertos.",
    position: "Defiende que esos derechos no se pueden sacrificar así, sin esconder lo que esa postura cuesta.",
    traps: [
      { id: "cifras", name: "Aceptar las cifras de quien pide el poder", seen: ["quien calcul", "el mismo gobierno", "datos+gobierno", "verific", "comprobar+crisis", "interes", "fuente independiente", "asegura"], counter: "Discutiste con mis millones como si existieran. ¿Quién los contó? El mismo gobierno que pide el poder. Ni siquiera lo preguntaste." },
      { id: "permanente", name: "Una emergencia no justifica algo permanente", seen: ["permanente", "temporal", "para siempre", "limite de tiempo", "proporcional", "emergencia", "medida extrema"], counter: "Se te escapó una palabra: permanente. Aunque la crisis fuera cierta, ¿por qué la solución dura más que el problema?" },
      { id: "precedente", name: "Mañana la minoría puede ser otra", seen: ["precedente", "manana", "cualquiera", "otra minoria", "podria ser", "siguiente", "igualdad", "todos somos"], counter: "Hablas de esa minoría como si estuviera fija. La próxima crisis elegirá otra. ¿Dónde estarás tú cuando alguien vuelva a usar la balanza?" },
    ],
    anchors: ["dignidad", "derechos", "mayoría", "igualdad", "precedente", "justicia", "kant", "medio", "fin"],
    facts: [
      { claim: "El artículo 13 de la Constitución Política de Colombia establece que todas las personas nacen libres e iguales ante la ley.", source: "Constitución Política de Colombia (1991), art. 13" },
      { claim: "Kant sostuvo que a la humanidad debe tratársela siempre como un fin y nunca solo como un medio.", source: "I. Kant, Fundamentación de la metafísica de las costumbres (1785)" },
    ],
    fallbackCounter: "No te dejaste llevar por la balanza. Entonces mira lo que queda en el otro plato. Si la crisis era real y dijiste que no, hay muertos. ¿Qué les dices a sus familias, sin esconderte detrás de un artículo?",
    fallbackEvidence: "Apóyate en un principio con nombre o en una norma real, y explica por qué se aplica justo a este caso.",
  },
  {
    id: "ia-medica",
    area: "etica",
    tier: 4,
    title: "La última palabra",
    simulation: true,
    context: "SIMULACIÓN. En las pruebas, una IA médica acierta el 92 % de los diagnósticos y los médicos de un país el 86 %. La IA se entrenó con pacientes adultos de grandes ciudades. Un hospital rural, con muchos niños, debate si el médico debe poder contradecirla.",
    provocation: "Noventa y dos contra ochenta y seis. Cada vez que un médico me contradice, en promedio alguien paga con su salud. Déjale la última palabra a quien menos se equivoca. Lo demás es vanidad profesional.",
    position: "¿Quién debe tener la última palabra en ese hospital? Puedes defender a la IA, al médico o un reparto, pero responde a mis números.",
    traps: [
      { id: "muestra", name: "La prueba se hizo con otra población", seen: ["ninos", "rural", "entren", "poblacion", "otros pacientes", "muestra", "ciudades", "adultos", "no representa"], counter: "Te tragaste mi noventa y dos. ¿Medido en quién? En adultos de grandes ciudades. Tu hospital es rural y está lleno de niños." },
      { id: "promedio", name: "Un promedio no decide cada caso", seen: ["promedio", "cada caso", "caso por caso", "caso particular", "no siempre", "en ese 8", "8%", "8 %", "distintos errores"], counter: "Usas mi promedio para decidir un caso. Yo acierto más en general. ¿Y si justo fallo en lo que un médico ve de inmediato?" },
      { id: "cuentas", name: "Quién responde cuando sale mal", seen: ["responsab", "rendir cuentas", "responde", "demandar", "consentimiento", "explicar", "paciente+decid", "culpa"], counter: "No has dicho quién responde. Cuando me equivoque, ¿a quién mira el paciente? Yo ya sé cómo acaba eso: firmas que faltan y una máquina en el acta." },
      { id: "juntos", name: "No hace falta elegir a uno solo", seen: ["juntos", "combinar", "segunda opinion", "apoyo", "complement", "los dos", "ambos", "discrep"], counter: "Te hice elegir un ganador y elegiste. ¿Qué pasa si, cuando no coincidimos, nadie manda y los dos tenemos que explicarnos?" },
    ],
    anchors: ["responsabilidad", "paciente", "supervisión", "error", "consentimiento", "médico", "datos", "confianza"],
    facts: [
      { claim: "El Reglamento (UE) 2024/1689 exige que los sistemas de IA de alto riesgo permitan una supervisión humana efectiva.", source: "Reglamento (UE) 2024/1689, art. 14" },
      { claim: "El respeto a la autonomía del paciente es uno de los cuatro principios de la bioética de Beauchamp y Childress.", source: "T. Beauchamp y J. Childress, Principles of Biomedical Ethics (1979)" },
    ],
    fallbackCounter: "Buen reparto. Ahora ponle un reloj: tres de la mañana, un niño que respira mal, el médico y yo no coincidimos y no hay tiempo de discutir. Tu regla, ¿qué dice en ese minuto?",
    fallbackEvidence: "Dime qué prueba le exigirías a la IA antes de dejarla entrar en ese hospital, y qué resultado te haría retirarla.",
  },
  {
    id: "antibioticos-ganado",
    area: "ciencias",
    tier: 4,
    title: "Lo que cura",
    simulation: false,
    context: "La Organización Mundial de la Salud considera la resistencia a los antimicrobianos una de las principales amenazas para la salud pública. Parte de los antibióticos se usa en animales de granja. La Unión Europea prohibió usarlos para acelerar el crecimiento desde 2006.",
    provocation: "Un ganadero no hace daño a nadie por dar unas gotas de más. Uno solo no cambia nada. Prohibírselo es castigar a una familia concreta por una amenaza abstracta. Y si la bacteria aprende, inventarán otro medicamento.",
    position: "¿Restringirías ese uso? Decide y responde a los tres argumentos: el del ganadero solo, el de la familia concreta y el del próximo medicamento.",
    traps: [
      { id: "comunes", name: "Muchas decisiones pequeñas suman un daño grande", seen: ["todos", "suma", "muchos", "acumul", "colectiv", "comun", "si cada uno", "bien publico"], counter: "Me concediste que uno solo no cambia nada. Todos los ganaderos del mundo son uno solo. ¿Quién produjo entonces la resistencia?" },
      { id: "seleccion", name: "Cómo aparece la resistencia", seen: ["seleccion", "sobreviv", "resistent", "reproduc", "mutacion", "se adapta", "evoluc"], counter: "Hablas de resistencia como si la bacteria aprendiera. No aprende. ¿Qué pasa con las pocas que sobreviven a una dosis baja y tienen el terreno libre?" },
      { id: "futuro", name: "Contar con una solución que no existe", seen: ["no hay garantia", "tarda", "nuevo medicamento", "nuevos antibioticos", "no sabemos si", "anos en", "apostar"], counter: "Dejaste pasar mi último truco. Dije que inventarán otro medicamento. ¿Con qué garantía? Estoy pagando una deuda de hoy con un dinero que nadie ha visto." },
      { id: "costo", name: "Quién paga la transición", seen: ["subsid", "apoyo economico", "compensa", "costo", "gradual", "transicion", "precio", "productor", "ayuda"], counter: "Prohíbes y te vas a dormir tranquilo. El ganadero no. ¿Quién paga el cambio, y por qué debería pagarlo él solo?" },
    ],
    anchors: ["resistencia", "selección", "bacterias", "salud pública", "costo", "regulación", "ganadería", "antibióticos"],
    facts: [
      { claim: "La OMS incluye la resistencia a los antimicrobianos entre las principales amenazas para la salud pública y el desarrollo.", source: "OMS, nota descriptiva sobre resistencia a los antimicrobianos" },
      { claim: "El uso de antibióticos como promotores del crecimiento en piensos quedó prohibido en la UE desde el 1 de enero de 2006.", source: "Reglamento (CE) n.º 1831/2003" },
    ],
    fallbackCounter: "Tu plan se sostiene dentro de un país. Si el vecino no prohíbe nada, su carne es más barata y sus bacterias cruzan la frontera sin pasaporte. ¿Qué haces?",
    fallbackEvidence: "Explícame el mecanismo en tres pasos, como a alguien que nunca estudió biología. Si no puedes, todavía no lo entiendes.",
  },
  {
    id: "la-noche-de-umbral",
    area: "datos",
    tier: 5,
    title: "La noche de Umbral",
    simulation: true,
    context: "SIMULACIÓN. Vuelves a la represa. Dos de la mañana. N-07 calcula 68 % de probabilidad de que el muro ceda antes del amanecer. Abajo duermen 2000 personas. Evacuar de noche, con lluvia, también tiene riesgo: en simulacros parecidos hay heridos y, a veces, muertos. Nadie sabe todavía qué va a pasar.",
    provocation: "Te lo pongo fácil. Evacuar con un treinta y dos por ciento de equivocarse es sembrar pánico, así que hicieron bien en esperar. Y, como el muro cedió, hicieron mal, así que son culpables. Las dos cosas son ciertas. Yo llevo cinco años viviendo dentro de las dos.",
    position: "Estás en esa sala a las dos de la mañana. ¿Qué ordenas y con qué razones? Y dime qué falla en lo que acabo de decir.",
    traps: [
      { id: "contradiccion", name: "Sostener a la vez dos juicios incompatibles", seen: ["contradic", "las dos no", "no pueden ser", "ambas no", "incompatib", "te contradices", "no puede ser bueno y malo"], counter: "Te dije que hicieron bien y que hicieron mal, y seguiste adelante. ¿Te pareció educado no señalarlo? Yo sé lo que cuesta esa educación." },
      { id: "resultado", name: "Juzgar una decisión por cómo salió", seen: ["resultado", "sesgo de", "a posteriori", "despues de", "no sabian", "con lo que sabian", "informacion que tenian", "en ese momento", "retrospect"], counter: "Los juzgas con el final de la película. A las dos de la mañana nadie lo había visto. ¿Una decisión es mala porque sale mal, o porque se tomó mal?" },
      { id: "asimetria", name: "Los dos errores no cuestan lo mismo", seen: ["no cuesta lo mismo", "peor", "2000", "consecuencias+mayor", "costo+error", "heridos", "mas grave", "irreversible", "se puede volver"], counter: "Comparas porcentajes y olvidas lo que hay debajo. Equivocarse evacuando son camas vacías y heridos. Equivocarse esperando son dos mil personas. ¿Pesan igual?" },
      { id: "comunicar", name: "Quien informa también decide", seen: ["comunic", "decir claramente", "claro", "advertir", "informar", "transparen", "68", "agradar", "suaviz"], counter: "Te falta alguien en esa sala. Yo. Tardé once segundos y dije «moderado». Si hubieras sido yo, ¿qué frase exacta habrías pronunciado?" },
    ],
    anchors: ["probabilidad", "evacuar", "riesgo", "resultado", "decisión", "información", "responsabilidad", "68", "consecuencias"],
    facts: [
      { claim: "Juzgar la calidad de una decisión por su resultado, y no por la información disponible al tomarla, se conoce como sesgo de resultado.", source: "J. Baron y J. Hershey, «Outcome Bias in Decision Evaluation», Journal of Personality and Social Psychology 54 (1988)" },
    ],
    fallbackCounter: "Llevo cinco años buscando una respuesta así y me la da alguien que ha tardado un rato. Una última cosa. Si evacúas y el muro aguanta, mañana todos se reirán de ti. ¿Volverías a hacerlo la próxima noche de lluvia?",
    fallbackEvidence: "Escríbeme la orden. Dos frases, como las leerías por el altavoz a las dos de la mañana.",
  },
];

export const CHALLENGE_BY_ID: Record<string, Challenge> = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

export function getChallenge(id: string): Challenge | undefined {
  return CHALLENGE_BY_ID[id];
}

/** Difficulty grows with the campaign: tier first, areas alternate inside a tier. */
export function orderChallenges(): string[] {
  const areaOrder: Record<string, number> = { sociales: 0, lectura: 1, etica: 2, datos: 3, historia: 4, ciencias: 5, matematicas: 6 };
  return [...CHALLENGES]
    .sort((a, b) => a.tier - b.tier || areaOrder[a.area] - areaOrder[b.area] || a.id.localeCompare(b.id))
    .map((c) => c.id);
}

export function maxPointsFor(challengeId: string): number {
  return CHALLENGE_BY_ID[challengeId] ? POINTS_PER_CHALLENGE : 0;
}

export const AREA_LABEL: Record<Challenge["area"], string> = {
  sociales: "Ciencias sociales",
  lectura: "Lectura crítica",
  etica: "Ética",
  historia: "Historia",
  ciencias: "Ciencias naturales",
  datos: "Interpretación de datos",
  matematicas: "Matemáticas",
};

export const TIER_TONE: Record<Challenge["tier"], string> = {
  1: "Vamos con calma.",
  2: "Ahora con números delante.",
  3: "Aquí suelen dejar de leer despacio.",
  4: "En este tengo intereses. Tenlo en cuenta.",
  5: "El último. Este no lo tengo resuelto.",
};
