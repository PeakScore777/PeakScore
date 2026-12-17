// Capa de dominio alto para los combates de El Dorado.
// Construida a partir de temarios, teoría y checklists entregados por el usuario.
// Reactivos originales: contexto, interpretación, transferencia y explicación de distractores.
const tarjeta = (id, tema, frente, reverso, pregunta, correcta, distractores, explicacion) => ({
  id, tema, frente, reverso, pregunta, correcta, distractores, explicacion, prioridad: 4,
});
const reto = (id, conceptos, modo, competencia, contexto, dificultad, pregunta, correcta, distractores, porque, explicacion) => ({
  id, conceptos, modo, competencia, contexto, dificultad, pregunta, correcta,
  distractores, porque, explicacion, revision: "revisado", prioridad: 4,
});

export const SABER11_EXTREMO_TEMAS = {
  "s11-matematicas": "Matemáticas · razonamiento, modelación y datos",
  "s11-fisica": "Ciencias Naturales · Física y sistemas",
  "s11-quimica": "Ciencias Naturales · Química y transformaciones",
  "s11-biologia": "Ciencias Naturales · Biología y ambiente",
  "s11-sociales": "Sociales y Ciudadanas · historia, territorio y ciudadanía",
  "s11-lectura": "Lectura Crítica · interpretación, estructura y evaluación",
  "s11-ingles": "Inglés · comprensión y uso contextual",
};

export const SABER11_EXTREMO_CONCEPTOS = [
  // MATEMÁTICAS
  tarjeta("ext-mate-dispersion", "s11-matematicas", "Dispersión y desviación estándar",
    "El rango resta el menor dato al mayor; la varianza y la desviación estándar resumen la dispersión respecto de la media. Dos grupos con igual promedio pueden tener variabilidad distinta. La desviación estándar se expresa en las mismas unidades de los datos y es sensible a valores extremos.",
    "Dos colegios obtienen el mismo promedio en una prueba, pero uno presenta una desviación estándar mucho mayor. ¿Qué interpretación estadística está justificada?",
    "Los resultados del colegio con mayor desviación están más dispersos alrededor de su promedio",
    ["Ese colegio tiene necesariamente un promedio real más alto", "La desviación estándar demuestra que su muestra está sesgada", "Los dos colegios tienen distribuciones idénticas porque comparten promedio"],
    "La desviación estándar describe dispersión, no el nivel del promedio ni el sesgo del muestreo. Promedios iguales no implican distribuciones iguales."
  ),
  tarjeta("ext-mate-conteo", "s11-matematicas", "Principios de conteo: permutaciones y combinaciones",
    "El principio multiplicativo cuenta procesos por etapas. Una permutación considera el orden; una combinación cuenta selecciones en las que el orden no cambia el resultado. Sin repetición, P(n,r)=n!/(n−r)! y C(n,r)=n!/[r!(n−r)!].",
    "Un comité elige tres representantes entre ocho estudiantes y todos tendrán el mismo papel. ¿Qué tipo de conteo permite calcular las selecciones posibles?",
    "Combinaciones, porque intercambiar el orden no produce un comité distinto",
    ["Permutaciones, porque cada selección exige ordenar a los ocho estudiantes", "Variaciones con repetición, porque cada estudiante puede ocupar varios cupos", "Probabilidad condicional, porque se conoce el resultado de una selección anterior"],
    "Como los tres puestos son equivalentes, solo importa quiénes integran el comité. Si hubiera cargos diferentes, la asignación sí importaría."
  ),
  tarjeta("ext-mate-semejanza", "s11-matematicas", "Semejanza, escala y proporcionalidad geométrica",
    "Dos figuras son semejantes cuando sus ángulos correspondientes son iguales y sus lados correspondientes guardan una razón constante. Las longitudes cambian con el factor k, las áreas con k² y los volúmenes con k³. La escala debe interpretarse en la dimensión que se pregunta.",
    "Un modelo a escala lineal 1:5 representa un depósito tridimensional. ¿Qué fracción del volumen real ocupa el modelo?",
    "1/125 del volumen real",
    ["1/5 del volumen real", "1/25 del volumen real", "1/10 del volumen real"],
    "El volumen depende de tres dimensiones: (1/5)³=1/125. Dividir entre cinco correspondería a una longitud y entre veinticinco a un área."
  ),
  tarjeta("ext-mate-funciones", "s11-matematicas", "Dominio, rango y tasa de cambio de una función",
    "Una función asigna a cada entrada permitida exactamente una salida. El dominio recoge las entradas y el rango las salidas obtenidas. En y=mx+b, m es la tasa de cambio constante; en una cuadrática, el vértice permite identificar un máximo o mínimo.",
    "Una función modela la altura de agua de un tanque durante el vaciado. ¿Qué debe revisarse antes de predecir la altura después de varias horas?",
    "Que el tiempo pertenezca al dominio físico del modelo y que la predicción respete límites como la altura mínima",
    ["Que la gráfica sea siempre una recta, sin importar el proceso", "Que el rango incluya alturas negativas para que el modelo sea completo", "Que la pendiente se interprete como una altura y no como una tasa"],
    "Un modelo solo es válido dentro de sus supuestos y dominio. Una extrapolación puede ser algebraicamente posible y físicamente absurda."
  ),
  tarjeta("ext-mate-trig", "s11-matematicas", "Razones trigonométricas en triángulos rectángulos",
    "En un triángulo rectángulo, seno=cateto opuesto/hipotenusa, coseno=cateto adyacente/hipotenusa y tangente=cateto opuesto/cateto adyacente. Estas razones conectan ángulos y longitudes y permiten estimar alturas o distancias indirectas.",
    "Desde un punto del suelo se observa la cima de una torre con ángulo de elevación θ. Si se conoce la distancia horizontal al pie, ¿qué razón relaciona altura y distancia?",
    "La tangente de θ",
    ["El seno de θ, porque relaciona altura con hipotenusa desconocida", "El coseno de θ, porque relaciona dos catetos", "La cotangente de θ, porque relaciona hipotenusa con altura"],
    "La tangente relaciona el cateto opuesto (altura) con el adyacente (distancia horizontal)."
  ),

  // FÍSICA
  tarjeta("ext-fis-mruv", "s11-fisica", "Movimiento uniformemente acelerado y gráficas",
    "En el movimiento rectilíneo uniformemente variado la aceleración es constante. En una gráfica velocidad-tiempo, la pendiente representa aceleración y el área con signo bajo la curva representa desplazamiento. En posición-tiempo, la pendiente representa velocidad.",
    "Una gráfica velocidad-tiempo muestra una recta ascendente que no pasa por el origen. ¿Qué información representa su pendiente?",
    "La aceleración constante del móvil",
    ["La posición inicial del móvil", "La distancia total recorrida en todo el intervalo", "La masa del objeto que se mueve"],
    "En v frente a t, la pendiente es Δv/Δt, es decir, aceleración. El área representa desplazamiento y la masa no se obtiene de esa gráfica."
  ),
  tarjeta("ext-fis-newton", "s11-fisica", "Leyes de Newton y fuerza neta",
    "La primera ley relaciona equilibrio e inercia; la segunda establece ΣF=m·a; la tercera describe fuerzas de interacción iguales en magnitud y opuestas en dirección que actúan sobre cuerpos diferentes. El diagrama de cuerpo libre organiza las fuerzas externas sobre el cuerpo elegido.",
    "Un bloque se desplaza en línea recta con velocidad constante sobre una superficie horizontal. ¿Qué se puede afirmar sobre la fuerza neta horizontal?",
    "Es cero, aunque puedan actuar fuerzas que se equilibran",
    ["Debe ser igual al peso del bloque", "Apunta en la dirección del movimiento porque el bloque sigue avanzando", "Es mayor que la fuerza de fricción para conservar la velocidad"],
    "Velocidad constante implica aceleración nula y, por la segunda ley, fuerza neta nula. No significa ausencia de fuerzas individuales."
  ),
  tarjeta("ext-fis-fluidos", "s11-fisica", "Presión hidrostática y principio de Arquímedes",
    "La presión hidrostática aumenta con profundidad: P=P₀+ρgh. El empuje sobre un cuerpo sumergido equivale al peso del fluido desplazado: E=ρgV_desplazado. Flotación y hundimiento dependen de la relación entre peso y empuje.",
    "Dos recipientes de formas diferentes contienen el mismo líquido hasta la misma altura. ¿Cómo se compara la presión en puntos a igual profundidad?",
    "Es igual, si el líquido tiene la misma densidad y la profundidad es la misma",
    ["Es mayor en el recipiente de mayor volumen", "Depende de la forma de las paredes y no de la profundidad", "Es menor en el recipiente más ancho porque el líquido se distribuye"],
    "La presión hidrostática depende de densidad, gravedad y profundidad, no de la forma del recipiente."
  ),
  tarjeta("ext-fis-ondas", "s11-fisica", "Ondas: frecuencia, periodo, amplitud y longitud",
    "La frecuencia f es el número de ciclos por segundo y se mide en hertz; el periodo T=1/f. La rapidez de propagación cumple v=λf. La amplitud mide el máximo desplazamiento respecto del equilibrio y no debe confundirse con frecuencia.",
    "En el mismo medio, una onda duplica su frecuencia mientras la rapidez permanece constante. ¿Qué ocurre con su longitud de onda?",
    "Se reduce a la mitad",
    ["Se duplica", "Permanece constante porque la rapidez no cambia", "Se cuadruplica"],
    "Como v=λf y v es constante, al duplicar f la longitud de onda λ se divide entre dos."
  ),
  tarjeta("ext-fis-ohm", "s11-fisica", "Ley de Ohm y circuitos eléctricos",
    "Para un elemento óhmico a temperatura constante, V=IR. En serie circula la misma corriente y las resistencias se suman; en paralelo cada rama comparte el mismo voltaje y la corriente total se reparte. La potencia eléctrica puede expresarse como P=VI.",
    "Se conectan dos resistencias idénticas en paralelo a una batería ideal. ¿Qué ocurre con la resistencia equivalente respecto de una sola resistencia?",
    "Se reduce a la mitad",
    ["Se duplica", "Permanece igual", "Se hace cuatro veces mayor"],
    "Para dos resistencias iguales R en paralelo, 1/R_eq=1/R+1/R, por lo que R_eq=R/2."
  ),

  // QUÍMICA
  tarjeta("ext-qui-mol", "s11-quimica", "Mol, masa molar y número de Avogadro",
    "El mol es la unidad de cantidad de sustancia y contiene aproximadamente 6,022×10²³ entidades. La masa molar relaciona masa y cantidad de sustancia: n=m/M. La ecuación química balanceada expresa proporciones molares entre reactivos y productos.",
    "Una muestra contiene 0,5 mol de moléculas de agua. ¿Qué cantidad de moléculas contiene aproximadamente?",
    "3,011×10²³ moléculas",
    ["6,022×10²³ moléculas", "1,2044×10²⁴ moléculas", "3,011×10²² moléculas"],
    "Se multiplica la cantidad de moles por el número de Avogadro: 0,5×6,022×10²³."
  ),
  tarjeta("ext-qui-periodicidad", "s11-quimica", "Periodicidad: radio atómico y electronegatividad",
    "En general, el radio atómico disminuye de izquierda a derecha en un periodo por el aumento de la carga nuclear efectiva; aumenta al descender un grupo por la incorporación de niveles electrónicos. La electronegatividad suele aumentar hacia la esquina superior derecha, con excepciones.",
    "Al comparar elementos del mismo periodo, ¿qué tendencia suele observarse al avanzar hacia la derecha?",
    "Disminuye el radio atómico y aumenta la electronegatividad",
    ["Aumenta el radio atómico y disminuye la electronegatividad", "Ambas propiedades disminuyen necesariamente", "El número atómico permanece constante"],
    "La carga nuclear efectiva aumenta a lo largo de un periodo, atrae con mayor intensidad los electrones y reduce el radio."
  ),
  tarjeta("ext-qui-enlace", "s11-quimica", "Enlaces iónicos, covalentes y polaridad",
    "El enlace iónico se asocia con transferencia de electrones y atracción entre iones; el covalente implica compartir pares de electrones. La diferencia de electronegatividad y la geometría molecular influyen en la polaridad total.",
    "Una molécula tiene enlaces polares, pero su geometría es simétrica y los dipolos se cancelan. ¿Qué se puede concluir sobre su polaridad molecular?",
    "Puede ser apolar aunque sus enlaces individuales sean polares",
    ["Debe ser polar porque basta con que exista un enlace polar", "Es iónica porque los dipolos se cancelan", "No tiene electrones compartidos"],
    "La polaridad molecular es una suma vectorial de dipolos. Una geometría simétrica puede cancelarlos."
  ),
  tarjeta("ext-qui-ph", "s11-quimica", "Ácidos, bases, pH y neutralización",
    "En soluciones acuosas diluidas, pH≈−log[H⁺]. La escala es logarítmica: una unidad de diferencia implica un factor de diez en concentración de H⁺. En una neutralización, ácido y base reaccionan; los productos dependen de las especies y proporciones.",
    "Una solución tiene pH 2 y otra pH 4, ambas a la misma temperatura. ¿Cómo se comparan sus concentraciones de iones hidrógeno?",
    "La solución de pH 2 tiene cien veces más concentración de H⁺",
    ["Tiene dos veces más concentración de H⁺", "Tiene cien veces menos concentración de H⁺", "Tienen la misma concentración porque ambas son ácidas"],
    "Dos unidades de pH representan dos potencias de diez: 10²=100. La escala no es lineal."
  ),
  tarjeta("ext-qui-soluciones", "s11-quimica", "Molaridad, dilución y concentración",
    "La molaridad expresa moles de soluto por litro de solución. En una dilución se conserva la cantidad de soluto: M₁V₁=M₂V₂. La concentración puede expresarse también en g/L, porcentaje o partes por millón, según el contexto.",
    "Se agrega solvente a una solución sin perder soluto. ¿Qué ocurre con la cantidad de moles y con la molaridad?",
    "Los moles de soluto permanecen constantes y la molaridad disminuye",
    ["Aumentan los moles y aumenta la molaridad", "Disminuyen los moles porque el solvente los destruye", "Los moles permanecen constantes y la molaridad también"],
    "La dilución añade solvente: cambia el volumen total, no los moles de soluto. Por eso baja la concentración."
  ),

  // BIOLOGÍA
  tarjeta("ext-bio-osmosis", "s11-biologia", "Ósmosis, tonicidad y equilibrio celular",
    "La ósmosis es el movimiento neto de agua a través de una membrana selectivamente permeable. En un medio hipotónico el agua tiende a entrar a la célula; en uno hipertónico tiende a salir. La tonicidad depende de solutos que no atraviesan libremente la membrana.",
    "Un eritrocito se coloca en una solución hipotónica respecto de su citoplasma. ¿Qué cambio se espera si la membrana permite el paso de agua?",
    "Entra agua, la célula se hincha y puede ocurrir hemólisis",
    ["Sale agua y la célula se encoge", "No hay movimiento neto de agua por ser una célula animal", "La célula aumenta su concentración de solutos al expulsar agua"],
    "El medio hipotónico tiene menor concentración efectiva de solutos no permeables, por lo que el agua entra por ósmosis."
  ),
  tarjeta("ext-bio-expresion", "s11-biologia", "Expresión genética: transcripción y traducción",
    "La transcripción utiliza una hebra de ADN como molde para producir ARN. En la traducción, el ribosoma interpreta codones del ARN mensajero y ensambla aminoácidos. El código genético es degenerado: diferentes codones pueden codificar el mismo aminoácido.",
    "Una mutación cambia un codón por otro que codifica el mismo aminoácido. ¿Qué tipo de efecto puede tener sobre la secuencia primaria de la proteína?",
    "Puede ser una mutación silenciosa y no cambiar ese aminoácido",
    ["Siempre introduce un aminoácido distinto", "Elimina obligatoriamente el gen completo", "Convierte directamente el ARN en ADN"],
    "Por la redundancia del código genético, algunos cambios de codón no modifican el aminoácido incorporado."
  ),
  tarjeta("ext-bio-meiosis", "s11-biologia", "Meiosis, recombinación y variabilidad genética",
    "La meiosis produce células haploides mediante dos divisiones. Durante la profase I los cromosomas homólogos pueden intercambiar segmentos mediante entrecruzamiento; la distribución independiente también genera combinaciones diversas.",
    "¿En qué etapa de la meiosis ocurre el entrecruzamiento entre cromosomas homólogos?",
    "En la profase I",
    ["En la anafase II", "Durante la citocinesis de la mitosis", "En la traducción del ARN mensajero"],
    "El entrecruzamiento sucede cuando los homólogos están apareados en profase I y contribuye a la recombinación genética."
  ),
  tarjeta("ext-bio-endocrino", "s11-biologia", "Sistema endocrino y retroalimentación negativa",
    "El sistema endocrino coordina funciones mediante hormonas que se unen a receptores en células diana. La retroalimentación negativa reduce la desviación de una variable regulada; insulina y glucagón participan en el control de glucosa sanguínea.",
    "Después de una comida rica en carbohidratos aumenta la glucosa en sangre. ¿Qué respuesta contribuye a devolverla hacia su intervalo regulado?",
    "Aumenta la secreción de insulina y se favorece la captación y almacenamiento de glucosa",
    ["Aumenta glucagón para elevar aún más la glucosa", "Se detiene toda actividad de las células del páncreas", "La insulina descompone directamente el almidón dentro del estómago"],
    "La insulina favorece el ingreso y almacenamiento de glucosa. El glucagón suele aumentar cuando la glucosa disminuye."
  ),
  tarjeta("ext-bio-inmunidad", "s11-biologia", "Respuesta inmune, vacunación y resistencia bacteriana",
    "La inmunidad innata actúa con rapidez y reconoce patrones generales; la adaptativa emplea linfocitos específicos y puede generar memoria. Los antibióticos actúan contra bacterias; su uso inadecuado selecciona variantes resistentes que ya estaban presentes o surgieron por mutación.",
    "En una población bacteriana, unas pocas bacterias son resistentes antes de aplicar un antibiótico. ¿Qué explica que luego aumente su proporción?",
    "La selección favorece la supervivencia y reproducción de las resistentes",
    ["Cada bacteria aprende a resistir porque necesita sobrevivir", "El antibiótico transforma de manera dirigida todas las bacterias en resistentes", "La resistencia aparece porque los virus producen anticuerpos bacterianos"],
    "La resistencia no surge por intención. El antibiótico elimina preferentemente las sensibles y cambia la frecuencia relativa de variantes resistentes."
  ),

  // SOCIALES Y CIUDADANAS
  tarjeta("ext-soc-muisca", "s11-sociales", "Sociedades muiscas: territorio, autoridad e intercambio",
    "Los muiscas habitaron el altiplano cundiboyacense y desarrollaron redes de intercambio, agricultura, producción orfebre y formas de organización política con autoridades locales y confederaciones. Su organización no debe reducirse a un único reino centralizado ni confundirse con todos los pueblos indígenas.",
    "Una fuente colonial describe mercados periódicos y circulación de sal, mantas y productos agrícolas entre comunidades del altiplano. ¿Qué inferencia está mejor sustentada?",
    "Existían redes regionales de intercambio y especialización productiva",
    ["Todas las comunidades tenían una economía industrial mecanizada", "La circulación de bienes demuestra que no existían diferencias políticas", "El comercio eliminó la agricultura como actividad económica"],
    "El intercambio permite inferir conexiones económicas regionales, pero no homogeneidad política ni industrialización."
  ),
  tarjeta("ext-soc-independencia", "s11-sociales", "Independencia, soberanía y construcción republicana",
    "La independencia hispanoamericana estuvo influida por la crisis de la monarquía, ideas ilustradas, disputas de representación y procesos locales. Tras la ruptura colonial surgieron conflictos por soberanía, organización territorial, ciudadanía y distribución del poder.",
    "Un documento de 1811 defiende que las provincias conserven amplia autonomía, mientras otro propone un gobierno central fuerte. ¿Qué tensión política expresan?",
    "Federalismo frente a centralismo",
    ["Monarquía absoluta frente a democracia industrial", "Capitalismo frente a socialismo del siglo XX", "Separación entre Iglesia y Estado como única disputa posible"],
    "La autonomía provincial y la autoridad concentrada expresan dos modelos de organización estatal: federal y central."
  ),
  tarjeta("ext-soc-frente", "s11-sociales", "Frente Nacional: pacto bipartidista y representación",
    "El Frente Nacional (1958–1974) estableció alternancia presidencial y reparto paritario del poder entre Liberal y Conservador. Contribuyó a tramitar la disputa bipartidista institucional, pero restringió la competencia de otras fuerzas y no eliminó conflictos sociales y territoriales.",
    "¿Qué interpretación permite evaluar de manera equilibrada el Frente Nacional?",
    "Redujo la confrontación entre los partidos pactantes, pero limitó la inclusión de otras opciones políticas",
    ["Garantizó competencia electoral plenamente abierta a todos los movimientos", "Eliminó por completo las causas económicas y territoriales del conflicto", "Fue una reforma que abolió el sistema de partidos"],
    "El pacto estabilizó la competencia entre liberales y conservadores, a la vez que restringió la participación de otras fuerzas."
  ),
  tarjeta("ext-soc-derechos", "s11-sociales", "Estado social de derecho y mecanismos de protección",
    "El Estado social de derecho somete las autoridades a la Constitución y exige proteger dignidad y derechos. La tutela protege derechos fundamentales ante amenaza o vulneración; la acción popular protege intereses colectivos; el habeas corpus protege la libertad personal ante privación ilegal.",
    "Una comunidad busca detener una obra que amenaza el ambiente sano y el espacio público. ¿Qué mecanismo está orientado a proteger esos intereses colectivos?",
    "La acción popular",
    ["El habeas corpus", "La acción de tutela para revisar cualquier contrato privado", "El derecho de petición como sentencia judicial definitiva"],
    "La acción popular protege derechos e intereses colectivos. El habeas corpus se refiere a la libertad personal y la tutela a derechos fundamentales."
  ),
  tarjeta("ext-soc-economia", "s11-sociales", "Inflación, poder adquisitivo y política económica",
    "La inflación es el aumento sostenido del nivel general de precios. Reduce el poder adquisitivo si los ingresos no crecen al mismo ritmo. Sus causas pueden involucrar demanda, costos, expectativas y factores externos; un índice resume variaciones de una canasta.",
    "Los salarios nominales aumentan 5 % en un año, mientras el índice de precios aumenta 8 %. ¿Qué ocurre con el poder adquisitivo aproximado del salario?",
    "Disminuye, porque el salario crece menos que el nivel de precios",
    ["Aumenta 13 %, porque deben sumarse las tasas", "Permanece igual, porque ambos valores aumentan", "Aumenta 3 %, porque se resta el salario al índice de precios"],
    "El ingreso nominal crece menos que los precios, así que permite comprar menos bienes y servicios que antes."
  ),

  // LECTURA CRÍTICA
  tarjeta("ext-lc-inferencia", "s11-lectura", "Inferencia, presuposición e información implícita",
    "Una inferencia es una conclusión construida a partir de pistas explícitas y relaciones del texto. Una presuposición es información que el enunciado da por sentada. La interpretación válida debe estar respaldada por el texto y no añadir datos externos no autorizados.",
    "Un artículo afirma: 'La segunda medición mostró una reducción del ruido después de instalar barreras vegetales'. ¿Qué puede inferirse sin exceder la evidencia?",
    "La medición posterior registró menos ruido que la medición anterior",
    ["Las barreras vegetales son la única causa posible de la reducción", "El ruido desapareció por completo en toda la ciudad", "La población dejó de producir ruido después de la instalación"],
    "El enunciado respalda una comparación entre mediciones, pero no prueba por sí solo causalidad exclusiva ni desaparición total."
  ),
  tarjeta("ext-lc-argumentacion", "s11-lectura", "Tesis, premisas, evidencia y contraargumento",
    "La tesis expresa la postura central; las premisas ofrecen razones y la evidencia respalda esas razones. Un contraargumento considera una objeción relevante y puede responderla. La solidez depende de pertinencia, suficiencia y relación lógica.",
    "Un autor afirma que una política funciona en todo el país porque fue exitosa en un solo municipio. ¿Cuál es la debilidad principal del argumento?",
    "Generaliza a una población amplia desde un caso cuya representatividad no está demostrada",
    ["Presenta demasiadas fuentes independientes", "Usa una comparación estadística de muestras aleatorias", "Refuta de manera suficiente todas las explicaciones alternativas"],
    "Un caso local puede ser evidencia inicial, pero no basta para afirmar que el resultado se repetirá en contextos distintos."
  ),
  tarjeta("ext-lc-conectores", "s11-lectura", "Conectores lógicos y relaciones entre enunciados",
    "Los conectores explicitan relaciones semánticas: causa, consecuencia, contraste, concesión, condición, adición o ejemplificación. La cohesión enlaza las partes del texto; la coherencia organiza las ideas para construir un sentido global.",
    "Completa la relación: 'La muestra fue pequeña; ________, los resultados deben interpretarse con cautela'. ¿Qué conector expresa consecuencia?",
    "Por tanto",
    ["Sin embargo", "Aunque", "Por ejemplo"],
    "La segunda proposición se deriva de la primera como conclusión. 'Sin embargo' marca contraste, 'aunque' concesión y 'por ejemplo' ejemplificación."
  ),
  tarjeta("ext-lc-literatura", "s11-lectura", "Narrador, focalización y recursos literarios",
    "El narrador es la voz que cuenta; no debe confundirse con el autor empírico. La focalización regula qué información conoce o percibe esa voz. Metáfora, símil, hipérbole, ironía y símbolos producen sentidos que dependen del contexto y del género.",
    "En un relato, el narrador solo comunica pensamientos y percepciones de una protagonista, aunque otros personajes estén presentes. ¿Qué efecto produce esa focalización?",
    "Limita la información al campo de percepción de la protagonista",
    ["Garantiza que el narrador conoce todos los hechos futuros", "Demuestra que la protagonista escribió el texto", "Elimina la perspectiva subjetiva del relato"],
    "La focalización interna restringe la información a la experiencia del personaje y puede generar incertidumbre sobre lo que otros piensan."
  ),
  tarjeta("ext-lc-discontinuos", "s11-lectura", "Textos discontinuos: tablas, gráficas e infografías",
    "Los textos discontinuos distribuyen información mediante ejes, tablas, imágenes, leyendas, símbolos y bloques. Su lectura exige relacionar título, variables, unidades, escala, fuente y notas; ningún dato aislado debe interpretarse fuera de su representación.",
    "Una gráfica de barras inicia el eje vertical en 90 y muestra valores entre 92 y 96. ¿Qué precaución debe tener el lector?",
    "La escala truncada puede exagerar visualmente diferencias pequeñas",
    ["Los datos dejan de ser cuantitativos por comenzar en 90", "El eje truncado invalida automáticamente todos los datos", "La gráfica demuestra causalidad entre las categorías"],
    "Al no comenzar en cero, la diferencia visual puede parecer mayor que la diferencia numérica. Debe revisarse la escala."
  ),

  // INGLÉS
  tarjeta("ext-en-passive", "s11-ingles", "Passive voice: form and communicative purpose",
    "The passive voice uses a form of BE plus a past participle. It foregrounds the action or the affected object when the agent is unknown, unimportant or understood. The tense is carried by BE: is recorded, was recorded, will be recorded.",
    "Choose the sentence that correctly reports a completed action when the researcher is not important: 'The samples ___ yesterday'.",
    "were analysed",
    ["are analyse", "was analysing", "have analyse"],
    "Samples is plural and yesterday sets a past time reference. The passive past form is were + past participle."
  ),
  tarjeta("ext-en-conditionals", "s11-ingles", "Conditionals: real possibilities and hypothetical situations",
    "The first conditional commonly uses IF + present simple and WILL + base verb for a possible future result. The second conditional uses IF + past simple and WOULD + base verb for an unreal or less likely situation. Meaning and time reference guide the choice.",
    "Complete the sentence: 'If the weather improves tomorrow, the expedition ___ the northern path'.",
    "will take",
    ["would took", "takes yesterday", "will taking"],
    "First conditional: present simple after if and will plus the base verb in the result."
  ),
  tarjeta("ext-en-tenses", "s11-ingles", "Present perfect and past simple in context",
    "The past simple describes completed events at a finished time, often with yesterday, last year or in 2024. The present perfect links a past event to the present or an unfinished time period: have/has + past participle, often with already, yet, ever or since.",
    "A student says: 'I ___ the museum twice this year', and the year is not over. Which form best expresses experience within an unfinished period?",
    "have visited",
    ["visited yesterday", "am visit", "has visiting"],
    "This year is unfinished and the subject I takes have + past participle to express experience up to now."
  ),
  tarjeta("ext-en-collocations", "s11-ingles", "Collocations and meaning in context",
    "A collocation is a conventional combination of words, such as MAKE a decision, DO research, TAKE a risk or RAISE awareness. Word choice depends on grammatical pattern, register and context, not only on translating each word separately.",
    "Choose the natural collocation to complete: 'The students carried out an experiment to ___ evidence'.",
    "collect",
    ["do", "make", "take"],
    "Collect evidence is the natural collocation in this scientific context. The other verbs do not fit the conventional phrase here."
  ),
  tarjeta("ext-en-inference", "s11-ingles", "Inference, reference and writer's purpose",
    "Reading comprehension includes locating explicit details, identifying references, inferring unstated information and recognising purpose or attitude. Contrast markers such as HOWEVER and ALTHOUGH signal a shift; pronouns must be linked to their antecedents.",
    "A passage says: 'Although the new route is shorter, residents have asked for better lighting before using it at night.' Which inference is supported?",
    "Residents still have safety concerns despite the shorter route",
    ["Residents refuse to use the route under every circumstance", "The route is longer than the previous one", "The lighting has already been improved"],
    "Although introduces a contrast: the shorter route still raises a safety concern. The request indicates that better lighting has not yet been provided."
  ),
  tarjeta("ext-en-notices", "s11-ingles", "Public notices, instructions and modal verbs",
    "Public notices use concise language to state rules, warnings, obligations and restrictions. MUST expresses strong obligation; MUSTN'T prohibition; SHOULD advice; MAY permission or possibility. Identify audience, purpose, condition and required action.",
    "A notice reads: 'Visitors must leave all bags at reception before entering the laboratory'. What are visitors required to do?",
    "Leave their bags at reception before entering",
    ["Take their bags into the laboratory", "Collect a bag after the experiment only if it is damaged", "Visit the laboratory without checking the notice"],
    "Must indicates an obligation, and before entering establishes when the bags must be left at reception."
  ),
];

// Retos contextualizados: cada distractor incluye la idea que lo vuelve incorrecto.
export const SABER11_EXTREMO_RETOS = [
  reto("ext-r-mate-estadistica", ["ext-mate-dispersion"], "aplicar", "matematicas.argumentacion", "evaluación de resultados", 3,
    "Dos cursos obtienen media 68. Sus desviaciones estándar son 3 y 12. Un informe afirma que ambos cursos tienen resultados igual de consistentes. ¿Cuál evaluación es correcta?",
    "El segundo curso presenta mayor dispersión y menor consistencia alrededor de su media",
    ["Los cursos son igual de consistentes porque tienen la misma media", "El primer curso presenta mayor dispersión porque su desviación es menor", "La desviación estándar permite conocer cuál curso tiene más estudiantes"],
    ["La media no informa sobre dispersión; la desviación 12 indica mayor variabilidad.", "Una desviación menor representa datos más concentrados alrededor de la media.", "La desviación estándar no permite determinar el tamaño de la muestra."],
    "La media describe tendencia central y la desviación estándar describe variabilidad; no se deben intercambiar sus interpretaciones."
  ),
  reto("ext-r-mate-combinaciones", ["ext-mate-conteo"], "aplicar", "matematicas.formulacion", "organización de una comisión", 3,
    "Una institución seleccionará dos delegados entre seis estudiantes, sin cargos diferenciados. ¿Cuántas parejas distintas puede formar?",
    "15",
    ["30", "12", "36"],
    ["30 contaría dos órdenes para cada pareja; aquí intercambiar delegados no crea otra pareja.", "12 no corresponde a C(6,2).", "36 cuenta pares ordenados con repetición, no parejas sin orden."],
    "Se usa C(6,2)=6!/(2!4!)=15 porque el orden de selección no cambia la pareja."
  ),
  reto("ext-r-mate-funcion", ["ext-mate-funciones"], "aplicar", "matematicas.interpretacion", "lectura de un modelo de vaciado", 3,
    "La altura de agua de un tanque se modela por h(t)=120−4t, con h en centímetros y t en minutos. Según el modelo, ¿cuándo queda vacío el tanque?",
    "A los 30 minutos",
    ["A los 4 minutos", "A los 120 minutos", "A los 124 minutos"],
    ["4 es la tasa de disminución en cm por minuto, no el tiempo de vaciado.", "120 es la altura inicial; se divide por la pérdida de 4 cm/min.", "124 surge de sumar altura y tasa sin resolver h(t)=0."],
    "Se iguala la altura a cero: 120−4t=0, de donde t=30 minutos. El modelo solo vale mientras representa el proceso físico."
  ),
  reto("ext-r-fis-grafica", ["ext-fis-mruv"], "aplicar", "ciencias.indagacion", "análisis de movimiento", 3,
    "En una gráfica velocidad-tiempo la velocidad pasa de 4 m/s a 16 m/s durante 6 s, con aceleración constante. ¿Cuál es la aceleración?",
    "2 m/s²",
    ["12 m/s²", "2/3 m/s²", "20 m/s²"],
    ["12 m/s es el cambio de velocidad, no la aceleración; hay que dividir por el tiempo.", "2/3 corresponde a dividir incorrectamente la velocidad inicial entre el intervalo.", "20 suma velocidades sin considerar el tiempo y no tiene unidades de aceleración."],
    "a=Δv/Δt=(16−4)/6=2 m/s². La pendiente de la gráfica v-t representa aceleración."
  ),
  reto("ext-r-fis-circuito", ["ext-fis-ohm"], "aplicar", "ciencias.explicacion", "diseño de un circuito", 3,
    "Dos resistencias de 6 Ω se conectan en paralelo a una fuente ideal de 12 V. ¿Cuál es la corriente total suministrada por la fuente?",
    "4 A",
    ["2 A", "1 A", "12 A"],
    ["2 A sería la corriente de una sola rama; hay dos ramas idénticas.", "1 A no satisface V/R_eq para R_eq=3 Ω.", "12 confunde el voltaje con la corriente."],
    "La resistencia equivalente es 3 Ω; por Ohm, I_total=12/3=4 A."
  ),
  reto("ext-r-qui-dilucion", ["ext-qui-soluciones"], "aplicar", "ciencias.uso", "preparación de reactivo", 3,
    "Se toman 50 mL de una solución 2,0 M y se diluyen hasta un volumen final de 200 mL. ¿Cuál es la molaridad final?",
    "0,5 M",
    ["8,0 M", "1,0 M", "2,0 M"],
    ["8,0 M multiplica la concentración al aumentar solvente, al contrario de una dilución.", "1,0 M divide entre dos, aunque el volumen se cuadruplica.", "La concentración no permanece igual cuando aumenta el volumen y los moles se conservan."],
    "M₁V₁=M₂V₂; M₂=(2,0×50)/200=0,5 M."
  ),
  reto("ext-r-qui-limitante", ["ext-qui-mol"], "aplicar", "ciencias.explicacion", "reacción de síntesis", 3,
    "La reacción N₂+3H₂→2NH₃ consume tres moles de H₂ por cada mol de N₂. Si se mezclan 2 mol de N₂ y 3 mol de H₂, ¿cuál es el reactivo limitante?",
    "El hidrógeno",
    ["El nitrógeno", "El amoníaco", "Ninguno: los reactivos están en proporción exacta"],
    ["Dos moles de N₂ requerirían seis moles de H₂; solo hay tres, por eso limita H₂.", "El nitrógeno está en exceso respecto del hidrógeno disponible.", "El amoníaco es producto, no reactivo."],
    "La proporción disponible N₂:H₂ es 2:3, mientras la ecuación requiere 1:3. El H₂ se agota primero."
  ),
  reto("ext-r-bio-osmosis", ["ext-bio-osmosis"], "aplicar", "ciencias.explicacion", "experimento con células", 3,
    "Se colocan células vegetales en una solución hipertónica. ¿Qué cambio se espera por el movimiento neto de agua?",
    "El agua sale de las células y el protoplasto puede separarse de la pared celular",
    ["El agua entra y la célula necesariamente estalla", "No existe movimiento de agua porque la pared es impermeable", "El agua sale del medio hacia el interior por difusión de solutos"],
    ["La solución hipertónica tiene mayor concentración efectiva de solutos y el agua sale de la célula.", "La pared celular no impide la ósmosis; regula la forma y limita expansión.", "La ósmosis describe flujo neto de agua, no movimiento de solutos hacia el interior por definición."],
    "En un medio hipertónico la célula pierde agua; en plantas puede observarse plasmólisis."
  ),
  reto("ext-r-bio-resistencia", ["ext-bio-inmunidad"], "aplicar", "ciencias.explicacion", "seguimiento de una población bacteriana", 3,
    "Tras varios tratamientos con el mismo antibiótico, la proporción de bacterias resistentes aumenta. ¿Cuál explicación evolutiva es más consistente?",
    "El antibiótico ejerce presión de selección sobre variaciones heredables de la población",
    ["Las bacterias deciden producir resistencia porque conocen el medicamento", "El antibiótico crea exactamente la mutación que cada bacteria necesita", "La resistencia aparece porque los antibióticos eliminan los virus del cultivo"],
    ["La selección cambia la frecuencia de variantes que sobreviven y se reproducen diferencialmente.", "La mutación no es dirigida por necesidad; puede existir antes de la exposición.", "Un antibiótico actúa contra bacterias; la situación descrita es una población bacteriana."],
    "La resistencia se explica mediante variación heredable y selección natural, no por adaptación intencional."
  ),
  reto("ext-r-soc-frente", ["ext-soc-frente"], "aplicar", "sociales.perspectivas", "evaluación de un proceso político", 3,
    "Un historiador afirma que el Frente Nacional estabilizó la alternancia entre liberales y conservadores, pero restringió la competencia de otros movimientos. ¿Qué tipo de interpretación presenta?",
    "Una valoración que reconoce un efecto institucional y un límite de representación",
    ["Una descripción que demuestra que el conflicto social desapareció por completo", "Una afirmación de que no hubo alternancia presidencial", "Una explicación según la cual todos los movimientos participaron en igualdad de condiciones"],
    ["La afirmación identifica estabilidad entre los pactantes y exclusión de competidores.", "La alternancia fue una característica central del acuerdo.", "El pacto restringió la competencia de otras fuerzas políticas, por lo que no existió igualdad plena."],
    "El análisis histórico debe considerar efectos múltiples y no convertir un proceso complejo en una valoración absoluta."
  ),
  reto("ext-r-soc-tutela", ["ext-soc-derechos"], "aplicar", "sociales.pensamiento", "protección de un derecho", 3,
    "A una persona le niegan un tratamiento médico urgente y afirma que se amenaza su derecho fundamental a la salud. ¿Qué mecanismo puede solicitar para buscar protección inmediata si cumple los requisitos?",
    "La acción de tutela",
    ["La acción popular, porque siempre reemplaza a la tutela", "El habeas corpus, porque protege cualquier derecho social", "La revocatoria del mandato, porque permite anular decisiones médicas"],
    ["La tutela puede proteger derechos fundamentales ante amenaza o vulneración, conforme a sus requisitos.", "La acción popular está dirigida a intereses y derechos colectivos.", "El habeas corpus se dirige a proteger la libertad personal frente a privación ilegal."],
    "El mecanismo se determina por el derecho afectado y la finalidad de protección que se busca."
  ),
  reto("ext-r-soc-inflacion", ["ext-soc-economia"], "aplicar", "sociales.sistemico", "lectura de indicadores económicos", 3,
    "Un ingreso mensual sube de $1.000.000 a $1.050.000, mientras el índice de precios aumenta 8 % en el mismo periodo. ¿Qué interpretación aproximada es correcta?",
    "El ingreso nominal sube 5 %, pero pierde poder adquisitivo",
    ["El ingreso real aumenta 13 %", "El ingreso real permanece idéntico porque ambos indicadores suben", "El ingreso nominal disminuye 3 %"],
    ["Se suman porcentajes de magnitudes distintas y se interpreta mal; el ingreso creció menos que los precios.", "Si los precios crecen más que el ingreso, el poder de compra cae.", "El ingreso nominal pasó de 1.000.000 a 1.050.000: aumentó 5 %, no disminuyó."],
    "El salario nominal aumentó 5 %, por debajo de la inflación de 8 %, de modo que su poder adquisitivo se reduce."
  ),
  reto("ext-r-lc-inferencia", ["ext-lc-inferencia"], "aplicar", "lectura.global", "interpretación de una conclusión", 3,
    "Un informe indica que después de instalar árboles la temperatura promedio de una calle bajó 1 °C, pero también hubo más días nublados. ¿Qué conclusión es metodológicamente prudente?",
    "Los datos muestran una disminución posterior, pero no aíslan el efecto de los árboles frente a otras variables",
    ["Los árboles causaron por sí solos toda la disminución", "La nubosidad no puede afectar la temperatura", "El informe demuestra que la temperatura bajará 1 °C en todas las calles arboladas"],
    ["La coincidencia temporal no permite separar el efecto de árboles y nubosidad sin un diseño comparativo.", "La nubosidad modifica la radiación solar y puede afectar la temperatura.", "Un caso no permite generalizar a todas las calles y condiciones."],
    "La conclusión debe limitarse al alcance de los datos y reconocer posibles variables de confusión."
  ),
  reto("ext-r-lc-argumento", ["ext-lc-argumentacion"], "aplicar", "lectura.critica", "evaluación de una tesis", 3,
    "Una columna sostiene que la lectura digital reduce la comprensión porque entrevistó a tres estudiantes que prefieren libros impresos. ¿Qué información fortalecería más la tesis?",
    "Un estudio con muestra diversa, medidas comparables de comprensión y control de variables relevantes",
    ["Otra opinión de una persona que prefiere el papel", "Una lista de autores famosos que publicaron libros impresos", "Una encuesta abierta solo a quienes ya rechazan la lectura digital"],
    ["Un diseño con muestra adecuada y medición comparable permite evaluar mejor la relación propuesta.", "Una opinión adicional no mide comprensión ni representa una población.", "Seleccionar solo personas con una postura previa introduce sesgo de selección."],
    "La evidencia debe ser pertinente a la tesis y contar con un método que permita comparar modalidades de lectura."
  ),
  reto("ext-r-lc-grafica", ["ext-lc-discontinuos"], "aplicar", "lectura.critica", "lectura de una gráfica estadística", 3,
    "Una infografía muestra que una categoría aumenta de 96 a 98, pero el eje vertical va de 95 a 100. ¿Qué debe advertir el lector antes de valorar la magnitud?",
    "El eje truncado puede hacer que el aumento parezca visualmente más grande",
    ["La categoría aumentó necesariamente 50 %", "El eje truncado invalida automáticamente todos los datos", "La diferencia es cero porque los valores están cerca"],
    ["La escala amplifica la diferencia visual; el cambio numérico real es de dos unidades.", "El eje truncado exige cautela, pero no vuelve falsos los datos por sí mismo.", "96 y 98 son valores diferentes; su cercanía no elimina el cambio."],
    "Interpretar la escala y comparar diferencia absoluta o relativa evita exagerar la magnitud."
  ),
  reto("ext-r-en-notice", ["ext-en-notices"], "aplicar", "ingles.parte2", "public notice comprehension", 2,
    "A notice reads: 'Library users must return borrowed tablets by 5 p.m. on Friday. Late returns may lead to a temporary borrowing restriction.' What must users do?",
    "Return the tablets by 5 p.m. on Friday",
    ["Keep the tablets until the following Monday", "Pay a fee before borrowing any book", "Return every library item only when a restriction is issued"],
    ["Must states an obligation and by 5 p.m. on Friday sets the deadline.", "The notice does not extend the deadline to Monday.", "The restriction is a possible consequence of late returns, not a prior condition for borrowing books."],
    "Identify the required action, deadline and possible consequence rather than translating isolated words."
  ),
  reto("ext-r-en-conditional", ["ext-en-conditionals"], "aplicar", "ingles.parte7", "grammar in context", 2,
    "Complete the sentence: 'If the researchers collect enough data, they ___ the results in a report'.",
    "will publish",
    ["would published", "published", "are publish"],
    ["Would requires a different hypothetical structure and published is not the base form.", "Past simple does not express the expected future result of this first conditional.", "After will, use the base form of the verb."],
    "First conditional: if + present simple, will + base verb."
  ),
  reto("ext-r-en-inference", ["ext-en-inference"], "aplicar", "ingles.parte6", "reading inference", 3,
    "A passage says: 'Although the new route is shorter, residents have asked for better lighting before using it at night.' What can be inferred?",
    "Shorter travel time does not remove residents' safety concerns",
    ["Residents refuse to use the route in every situation", "The route is longer than the previous one", "The lighting has already been improved"],
    ["Although introduces a contrast: the shorter route still raises a safety concern.", "The passage explicitly says the route is shorter.", "Residents ask for better lighting, which suggests it has not yet been provided."],
    "The contrast marker and the request support an inference about remaining safety concerns, not an absolute refusal."
  ),
];
