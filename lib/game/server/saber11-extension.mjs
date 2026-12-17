// Ampliación de contenido original para El Dorado, construida a partir del
// temario ICFES y las listas de Matemáticas, Física, Química y Biología
// entregadas para esta tarea. Las preguntas son originales: no reproducen
// cuadernillos protegidos. Prioridad 2 = contenido de práctica Saber 11.
//
// Cada concepto alimenta reconocimiento, definición y flashcards. Los retos
// entrenan aplicación, interpretación de datos, indagación y argumentación.

const tarjeta = (id, tema, frente, reverso, pregunta, correcta, distractores, explicacion) => ({
  id, tema, frente, reverso, pregunta, correcta, distractores, explicacion, prioridad: 2,
});

export const SABER11_TEMAS = {
  "s11-matematicas": "Matemáticas · razonamiento cuantitativo",
  "s11-fisica": "Ciencias Naturales · Física",
  "s11-quimica": "Ciencias Naturales · Química",
  "s11-biologia": "Ciencias Naturales · Biología",
  "s11-lectura": "Lectura Crítica · análisis de textos",
  "s11-sociales": "Sociales y Ciudadanas · análisis social",
  "s11-ingles": "Inglés · comprensión y uso",
};

export const SABER11_CONCEPTOS = [
  // MATEMÁTICAS: estadística, probabilidad, funciones y geometría.
  tarjeta(
    "s11-mate-desviacion", "s11-matematicas", "Desviación estándar",
    "Mide qué tan dispersos están los datos respecto a la media. Una desviación pequeña indica datos agrupados; una grande, datos más separados. No describe por sí sola dónde está el centro.",
    "Dos cursos obtienen media 3,8. En el curso A casi todas las notas están entre 3,6 y 4,0; en B van de 1,5 a 5,0. ¿Qué medida permite comparar esa dispersión?",
    "La desviación estándar", ["La media aritmética", "La moda", "El tamaño de la muestra"],
    "La media coincide en ambos cursos, pero la separación de las notas no. La desviación estándar cuantifica esa variabilidad."
  ),
  tarjeta(
    "s11-mate-muestra", "s11-matematicas", "Muestra representativa",
    "Subconjunto de una población seleccionado con un procedimiento que evita favorecer sistemáticamente a ciertos grupos. El tamaño ayuda, pero no corrige por sí solo un sesgo de selección.",
    "Una alcaldía quiere estimar el uso de transporte público en toda la ciudad. ¿Qué selección ofrece una muestra más representativa?",
    "Elegir hogares al azar en distintos sectores y estratos", ["Encuestar solo a usuarios que esperan en una estación", "Preguntar únicamente a conductores de automóvil", "Publicar una encuesta voluntaria en la cuenta de la alcaldía"],
    "Las otras selecciones excluyen sistemáticamente sectores de la población o atraen respuestas voluntarias sesgadas."
  ),
  tarjeta(
    "s11-mate-combinaciones", "s11-matematicas", "Combinaciones",
    "Cuentan selecciones en las que el orden no importa. Para elegir r elementos de n distintos: C(n,r)=n!/[r!(n-r)!]. Se diferencia de una permutación, donde el orden sí cambia el resultado.",
    "Un comité de tres estudiantes se elige entre ocho candidatos. Cambiar el orden de los nombres no crea otro comité. ¿Qué conteo corresponde?",
    "Combinaciones: C(8,3)=56", ["Permutaciones: 8!=40.320", "Variaciones con repetición: 8³=512", "Regla de la suma: 8+3=11"],
    "Solo importa quiénes integran el comité, no los cargos ni el orden; por eso se usan combinaciones."
  ),
  tarjeta(
    "s11-mate-condicional", "s11-matematicas", "Probabilidad condicional",
    "Probabilidad de A cuando se sabe que ocurrió B: P(A|B)=P(A∩B)/P(B), siempre que P(B)>0. La información de B cambia el espacio de resultados posibles.",
    "Una urna tiene 4 fichas rojas y 3 azules. Se extrae una roja y no se devuelve. ¿Cuál es la probabilidad de que la segunda también sea roja?",
    "3/6", ["4/7", "3/7", "4/6"],
    "Después de retirar una roja quedan 3 rojas entre 6 fichas. No se conserva el denominador inicial porque no hay reemplazo."
  ),
  tarjeta(
    "s11-mate-exponencial", "s11-matematicas", "Función exponencial",
    "Modelo de cambio multiplicativo: f(t)=a·b^t. Si b>1 hay crecimiento; si 0<b<1 hay decrecimiento. La variación porcentual por intervalo es constante, no la diferencia absoluta.",
    "Una población de microorganismos se duplica cada hora. Si inicia con 500 individuos, ¿qué modelo representa su tamaño después de t horas?",
    "N(t)=500·2^t", ["N(t)=500+2t", "N(t)=500·t²", "N(t)=2·500^t"],
    "Duplicar en cada intervalo significa multiplicar por 2 repetidamente: es crecimiento exponencial."
  ),
  tarjeta(
    "s11-mate-cuadratica", "s11-matematicas", "Función cuadrática y vértice",
    "Una función ax²+bx+c tiene gráfica parabólica. Si a<0, el vértice es un máximo; si a>0, es un mínimo. La coordenada x del vértice es -b/(2a).",
    "La utilidad de una venta se modela con U(x)=-2x²+24x-10. ¿Qué cantidad x maximiza la utilidad?",
    "x=6", ["x=12", "x=24", "x=2"],
    "El vértice ocurre en x=-24/[2(-2)]=6. Como el coeficiente cuadrático es negativo, allí está el máximo."
  ),
  tarjeta(
    "s11-mate-interes-compuesto", "s11-matematicas", "Interés compuesto",
    "El capital aumenta con intereses calculados sobre el saldo acumulado: M=C(1+i)^n. La tasa i y el número de periodos n deben usar la misma unidad temporal.",
    "Se invierten $1.000.000 al 10 % efectivo anual durante dos años, sin retiros. ¿Cuál es el monto final?",
    "$1.210.000", ["$1.200.000", "$1.100.000", "$1.020.000"],
    "El segundo año genera intereses sobre $1.100.000: 1.000.000×1,1²=$1.210.000."
  ),
  tarjeta(
    "s11-mate-razon-cambio", "s11-matematicas", "Razón de cambio",
    "En una función, describe cuánto cambia la variable dependiente por cada unidad que cambia la independiente. En una recta es la pendiente Δy/Δx; en un contexto puede representar velocidad, costo por unidad o crecimiento.",
    "El costo de producción pasa de $240.000 por 30 unidades a $300.000 por 40 unidades. Si el cambio es lineal, ¿cuál es el costo adicional por unidad?",
    "$6.000 por unidad", ["$60.000 por unidad", "$7.500 por unidad", "$3.000 por unidad"],
    "La razón de cambio es (300.000-240.000)/(40-30)=6.000 pesos por unidad."
  ),
  tarjeta(
    "s11-mate-semejanza", "s11-matematicas", "Semejanza de triángulos",
    "Dos triángulos son semejantes si sus ángulos correspondientes son iguales y sus lados correspondientes guardan una misma razón. Sus perímetros escalan por k y sus áreas por k².",
    "Un triángulo tiene lados 3, 4 y 5 cm. Otro semejante tiene el lado correspondiente al de 3 cm igual a 9 cm. ¿Cuál es la longitud del lado correspondiente al de 5 cm?",
    "15 cm", ["7 cm", "12 cm", "45 cm"],
    "La razón de semejanza es 9/3=3. Todas las longitudes correspondientes se multiplican por 3."
  ),
  tarjeta(
    "s11-mate-cilindro", "s11-matematicas", "Volumen de un cilindro",
    "El volumen es el área de la base circular por la altura: V=πr²h. Si el radio se duplica y la altura permanece, el volumen se cuadruplica.",
    "Un tanque cilíndrico tiene radio interno de 2 m y altura de 5 m. ¿Qué expresión representa su capacidad geométrica?",
    "20π m³", ["10π m³", "4π m³", "40π m³"],
    "V=π(2²)(5)=20π m³. El radio debe elevarse al cuadrado antes de multiplicar por la altura."
  ),
  tarjeta(
    "s11-mate-sistemas", "s11-matematicas", "Sistema de ecuaciones lineales",
    "Dos ecuaciones lineales relacionan las mismas incógnitas. La solución es el par que satisface ambas; geométricamente, si hay una solución única, es la intersección de las rectas.",
    "Dos entradas de adulto y una infantil cuestan $50.000; una de adulto y dos infantiles cuestan $40.000. ¿Qué procedimiento permite hallar ambos precios?",
    "Resolver simultáneamente el sistema de dos ecuaciones", ["Resolver solo la primera ecuación", "Sumar todos los precios sin separar incógnitas", "Aplicar Pitágoras a los dos costos"],
    "Cada compra genera una ecuación con las mismas dos incógnitas. Se necesita una solución común a ambas."
  ),

  // FÍSICA: mecánica, fluidos, ondas y electricidad.
  tarjeta(
    "s11-fis-mruv", "s11-fisica", "Movimiento uniformemente variado",
    "En MRUV la aceleración es constante. En una gráfica velocidad-tiempo, la pendiente es la aceleración y el área con signo bajo la curva es el desplazamiento.",
    "En una gráfica v-t, la velocidad aumenta linealmente de 4 m/s a 16 m/s en 6 s. ¿Qué representa la pendiente de ese tramo?",
    "Una aceleración de 2 m/s²", ["Un desplazamiento de 2 m", "Una velocidad de 2 m/s", "Una fuerza de 2 N"],
    "La pendiente es Δv/Δt=(16-4)/6=2 m/s². El área, no la pendiente, representa el desplazamiento."
  ),
  tarjeta(
    "s11-fis-proyectil", "s11-fisica", "Movimiento parabólico",
    "Sin resistencia del aire, el movimiento horizontal tiene velocidad constante y el vertical aceleración g. Ambos movimientos se analizan por separado y comparten el mismo tiempo.",
    "Se lanza horizontalmente una esfera desde una mesa. Si se desprecia el aire, ¿qué ocurre con su velocidad horizontal durante la caída?",
    "Permanece constante", ["Aumenta por la gravedad", "Disminuye hasta cero", "Cambia de sentido en el punto más alto"],
    "La gravedad actúa verticalmente; no existe aceleración horizontal en el modelo ideal."
  ),
  tarjeta(
    "s11-fis-diagrama", "s11-fisica", "Diagrama de cuerpo libre",
    "Representa todas las fuerzas externas que actúan sobre un cuerpo: peso, normal, fricción, tensión o fuerza aplicada. La aceleración depende de la fuerza neta, no de una fuerza aislada.",
    "Una caja se desliza sobre un piso rugoso mientras alguien la empuja hacia la derecha. ¿Qué fuerzas horizontales deben aparecer en su diagrama?",
    "Empuje hacia la derecha y fricción hacia la izquierda", ["Peso hacia abajo y normal hacia arriba solamente", "Solo la velocidad de la caja", "Una fuerza centrífuga horizontal y el peso"],
    "La fricción se opone al deslizamiento relativo. Peso y normal son verticales y no reemplazan las fuerzas horizontales."
  ),
  tarjeta(
    "s11-fis-momentum", "s11-fisica", "Cantidad de movimiento",
    "La cantidad de movimiento es p=m·v. En un sistema aislado se conserva la suma vectorial de los momentos antes y después de una interacción, aunque la energía cinética pueda cambiar.",
    "Dos patinadores inicialmente en reposo se empujan y se separan en sentidos opuestos. ¿Qué relación deben cumplir sus momentos finales?",
    "Tienen igual magnitud y sentidos opuestos", ["Ambos tienen momento cero mientras se mueven", "El de mayor masa siempre tiene mayor rapidez", "Sus momentos apuntan en el mismo sentido"],
    "El momento total inicial era cero y se conserva; por tanto, los momentos finales se cancelan vectorialmente."
  ),
  tarjeta(
    "s11-fis-energia", "s11-fisica", "Conservación de energía mecánica",
    "Si solo actúan fuerzas conservativas, la suma de energía cinética y potencial permanece constante. La fricción transforma parte de la energía mecánica en energía interna.",
    "Una esfera desciende por una pista sin fricción desde una altura h. ¿Qué transformación ocurre mientras baja?",
    "Disminuye la energía potencial y aumenta en igual medida la cinética", ["Aumentan ambas energías", "La energía total desaparece por el movimiento", "La energía cinética se transforma en masa"],
    "Sin fricción, la energía mecánica se conserva: la pérdida de energía potencial se convierte en cinética."
  ),
  tarjeta(
    "s11-fis-presion", "s11-fisica", "Presión hidrostática",
    "En un fluido en reposo, la presión debida a la columna es p=ρgh. Depende de la densidad, la gravedad y la profundidad, no de la forma del recipiente.",
    "Dos recipientes de formas distintas contienen el mismo líquido y tienen puntos a igual profundidad. ¿Cómo se comparan las presiones hidrostáticas en esos puntos?",
    "Son iguales", ["La del recipiente más ancho es mayor", "La del recipiente más estrecho es mayor", "Dependen del volumen total del recipiente"],
    "La presión hidrostática depende de ρ, g y h. La geometría del recipiente no aparece en la expresión."
  ),
  tarjeta(
    "s11-fis-onda", "s11-fisica", "Frecuencia, período y longitud de onda",
    "La frecuencia f cuenta oscilaciones por segundo y el período T dura una oscilación: f=1/T. Para una onda, v=λf; al cambiar de medio puede cambiar la rapidez y la longitud de onda, no la frecuencia de la fuente.",
    "Una onda tiene frecuencia de 5 Hz y longitud de onda de 2 m. ¿Cuál es su rapidez de propagación?",
    "10 m/s", ["2,5 m/s", "7 m/s", "0,4 m/s"],
    "v=λf=2×5=10 m/s. La frecuencia no debe confundirse con el período."
  ),
  tarjeta(
    "s11-fis-refraccion", "s11-fisica", "Refracción de la luz",
    "Es el cambio de dirección y rapidez de la luz al pasar entre medios con distinto índice de refracción. La frecuencia se conserva; la longitud de onda cambia.",
    "Un rayo pasa del aire al vidrio con incidencia oblicua. Como el vidrio tiene mayor índice de refracción, ¿qué sucede con el rayo transmitido?",
    "Se acerca a la normal y disminuye su rapidez", ["Se aleja de la normal y aumenta su rapidez", "Conserva la rapidez y cambia la frecuencia", "Se refleja por completo en cualquier ángulo"],
    "Al entrar a un medio de mayor índice, la luz reduce su rapidez y se desvía hacia la normal, salvo condiciones particulares de incidencia."
  ),
  tarjeta(
    "s11-fis-ohm", "s11-fisica", "Ley de Ohm",
    "Para un elemento óhmico a temperatura constante, V=IR. La corriente depende del voltaje aplicado y de la resistencia; en serie la corriente es común y en paralelo el voltaje es común.",
    "Una resistencia de 6 Ω se conecta a una fuente ideal de 12 V. ¿Qué corriente circula por ella?",
    "2 A", ["72 A", "0,5 A", "18 A"],
    "I=V/R=12/6=2 A. Multiplicar V por R no corresponde a la ley de Ohm."
  ),

  // QUÍMICA: estructura, enlaces, soluciones, reacciones y equilibrio.
  tarjeta(
    "s11-qui-isotopos", "s11-quimica", "Isótopos",
    "Átomos del mismo elemento con igual número de protones y distinto número de neutrones. Por ello conservan el número atómico, pero cambia el número másico.",
    "Dos átomos tienen 6 protones. Uno posee 6 neutrones y el otro 8. ¿Qué relación existe entre ellos?",
    "Son isótopos del mismo elemento", ["Son iones con cargas distintas necesariamente", "Son elementos diferentes", "Tienen igual número másico"],
    "El número de protones define el elemento. Cambiar neutrones produce isótopos con masas distintas."
  ),
  tarjeta(
    "s11-qui-config", "s11-quimica", "Configuración electrónica",
    "Describe cómo se distribuyen los electrones en niveles y subniveles de energía. Los electrones de valencia explican buena parte de la reactividad y de los enlaces.",
    "Un átomo neutro tiene número atómico 11. ¿Qué distribución por niveles corresponde a su estado fundamental?",
    "2, 8, 1", ["2, 9", "8, 3", "2, 8, 2"],
    "El átomo neutro tiene 11 electrones: se distribuyen 2 en el primer nivel, 8 en el segundo y 1 en el tercero."
  ),
  tarjeta(
    "s11-qui-polaridad", "s11-quimica", "Polaridad del enlace",
    "La diferencia de electronegatividad produce distribución desigual de electrones. La polaridad molecular también depende de la geometría: los dipolos pueden reforzarse o cancelarse.",
    "El agua tiene enlaces O–H polares y geometría angular. ¿Por qué la molécula es polar?",
    "Los dipolos de los enlaces no se cancelan por su geometría angular", ["Porque sus enlaces son iónicos", "Porque tiene una geometría lineal", "Porque los electrones se transfieren por completo"],
    "La forma angular impide cancelar los dipolos O–H. En una molécula lineal simétrica podrían compensarse."
  ),
  tarjeta(
    "s11-qui-molaridad", "s11-quimica", "Molaridad",
    "Concentración molar: M=n/V, donde n es cantidad de soluto en moles y V es volumen final de solución en litros. No equivale a gramos por litro sin conocer la masa molar.",
    "Se disuelven 0,5 mol de NaCl hasta obtener 2,0 L de solución. ¿Cuál es la molaridad?",
    "0,25 mol/L", ["1,0 mol/L", "2,5 mol/L", "4,0 mol/L"],
    "M=0,5/2,0=0,25 mol/L. El volumen usado es el de la solución final."
  ),
  tarjeta(
    "s11-qui-dilucion", "s11-quimica", "Dilución de soluciones",
    "Al agregar solvente sin perder soluto, los moles de soluto permanecen constantes: M₁V₁=M₂V₂. La concentración baja porque aumenta el volumen.",
    "Se toman 100 mL de una solución 2,0 M y se diluyen hasta 500 mL. ¿Cuál es la concentración final?",
    "0,40 M", ["1,0 M", "2,5 M", "10 M"],
    "M₂=(2,0×100)/500=0,40 M. La cantidad de soluto no cambia durante la dilución."
  ),
  tarjeta(
    "s11-qui-limitante", "s11-quimica", "Reactivo limitante",
    "Es el reactivo que se consume primero según la proporción de la ecuación balanceada. Determina la cantidad máxima de producto; el otro reactivo queda en exceso.",
    "Para 2H₂+O₂→2H₂O se mezclan 3 mol de H₂ y 2 mol de O₂. ¿Cuál es el reactivo limitante?",
    "H₂", ["O₂", "Ambos se consumen exactamente", "No se puede determinar con la ecuación"],
    "La proporción exige 2 mol de H₂ por 1 mol de O₂. Para 2 mol de O₂ harían falta 4 mol de H₂, pero solo hay 3."
  ),
  tarjeta(
    "s11-qui-equilibrio", "s11-quimica", "Equilibrio químico y Le Châtelier",
    "En equilibrio dinámico las velocidades directa e inversa son iguales. Un cambio de concentración, presión o temperatura puede desplazar la composición hacia el lado que contrarresta la perturbación.",
    "En N₂(g)+3H₂(g)⇌2NH₃(g), se aumenta la presión a temperatura constante. ¿Hacia dónde se desplaza el equilibrio ideal?",
    "Hacia la formación de NH₃, donde hay menos moles gaseosos", ["Hacia N₂ y H₂, donde hay más moles gaseosos", "No cambia porque el equilibrio detiene las reacciones", "Se desplaza siempre hacia el lado endotérmico"],
    "Al aumentar la presión se favorece el lado con menor número de moles gaseosos: 2 frente a 4."
  ),
  tarjeta(
    "s11-qui-cinetica", "s11-quimica", "Cinética química",
    "Estudia la velocidad de reacción. Temperatura, concentración, superficie de contacto y catalizadores pueden modificarla; un catalizador reduce la energía de activación sin cambiar el equilibrio final.",
    "Se agrega un catalizador a una reacción reversible que ya alcanza equilibrio. ¿Qué efecto se espera?",
    "Acelera la llegada al equilibrio sin cambiar la constante de equilibrio", ["Aumenta el rendimiento de equilibrio en todos los casos", "Cambia el valor de la constante de equilibrio", "Detiene la reacción inversa"],
    "El catalizador ofrece una ruta de menor energía de activación para ambos sentidos; no altera la termodinámica del equilibrio."
  ),
  tarjeta(
    "s11-qui-gases", "s11-quimica", "Ley de los gases ideales",
    "PV=nRT relaciona presión, volumen, cantidad de gas y temperatura absoluta. Para una cantidad fija, P y V son inversamente proporcionales si T permanece constante.",
    "Un gas ideal se comprime a temperatura constante hasta ocupar la mitad del volumen inicial. ¿Qué ocurre con su presión?",
    "Se duplica", ["Se reduce a la mitad", "Permanece igual", "Se cuadruplica"],
    "Por la ley de Boyle, P₁V₁=P₂V₂. Si V se reduce a la mitad, P debe duplicarse."
  ),
  tarjeta(
    "s11-qui-organica", "s11-quimica", "Grupos funcionales orgánicos",
    "Los grupos funcionales determinan propiedades y reactividad de moléculas orgánicas. Alcoholes contienen –OH; ácidos carboxílicos, –COOH; aldehídos, –CHO; cetonas, un carbonilo interno.",
    "Una molécula orgánica presenta el grupo –COOH. ¿A qué familia pertenece?",
    "Ácidos carboxílicos", ["Alcoholes", "Aldehídos", "Alquenos"],
    "El grupo carboxilo –COOH identifica a los ácidos carboxílicos; no debe confundirse con el hidroxilo –OH de alcoholes."
  ),

  // BIOLOGÍA: genética molecular, metabolismo, homeostasis y ecología.
  tarjeta(
    "s11-bio-transcripcion", "s11-biologia", "Transcripción genética",
    "Proceso en el que una secuencia de ADN sirve de molde para sintetizar ARN. En células eucariotas ocurre en el núcleo; el ARN mensajero procesado puede salir al citoplasma.",
    "Una mutación altera una región promotora y disminuye la unión de la ARN polimerasa. ¿Qué proceso se afecta de manera más directa?",
    "La transcripción del gen", ["La traducción de proteínas ya sintetizadas", "La separación de cromátidas en meiosis II", "La difusión de oxígeno por la membrana"],
    "El promotor regula el inicio de la transcripción; menos unión de ARN polimerasa suele reducir el ARN producido."
  ),
  tarjeta(
    "s11-bio-traduccion", "s11-biologia", "Traducción y código genético",
    "El ribosoma lee codones del ARN mensajero y ensambla aminoácidos transportados por ARNt. Un codón especifica un aminoácido o una señal de terminación.",
    "Si cambia un codón del ARN mensajero por otro que codifica el mismo aminoácido, ¿qué tipo de mutación puntual puede ocurrir?",
    "Mutación silenciosa", ["Mutación que siempre detiene la traducción", "Duplicación cromosómica", "Entrecruzamiento meiótico"],
    "El código genético es degenerado: distintos codones pueden codificar el mismo aminoácido y no cambiar la secuencia proteica."
  ),
  tarjeta(
    "s11-bio-crossing", "s11-biologia", "Entrecruzamiento meiótico",
    "Durante la profase I, cromátidas no hermanas de cromosomas homólogos intercambian segmentos. Este proceso genera nuevas combinaciones de alelos y aumenta la variabilidad genética.",
    "Dos gametos de un mismo individuo pueden portar combinaciones distintas de alelos aunque procedan de los mismos cromosomas. ¿Qué proceso contribuye a ello?",
    "Entrecruzamiento y distribución independiente en meiosis", ["Mitosis de las células somáticas", "Replicación sin recombinación", "Traducción del ARN mensajero"],
    "La recombinación y la segregación independiente reorganizan alelos durante la meiosis."
  ),
  tarjeta(
    "s11-bio-biomoleculas", "s11-biologia", "Biomoléculas",
    "Carbohidratos y lípidos almacenan energía; proteínas cumplen funciones estructurales, catalíticas y de transporte; ácidos nucleicos almacenan y expresan información hereditaria.",
    "Una enzima pierde su forma tridimensional al aumentar mucho la temperatura. ¿Qué tipo de biomolécula se ha desnaturalizado?",
    "Una proteína", ["Un triglicérido", "Un polisacárido", "Un nucleótido libre"],
    "Las enzimas son proteínas cuya actividad depende de su estructura tridimensional; el calor puede alterar esa conformación."
  ),
  tarjeta(
    "s11-bio-fotosintesis", "s11-biologia", "Factores limitantes de fotosíntesis",
    "La tasa fotosintética depende de factores como intensidad lumínica, concentración de CO₂ y temperatura. Aumentar uno solo deja de elevar la tasa cuando otro se vuelve limitante.",
    "En un cultivo con luz abundante, la tasa fotosintética deja de aumentar al elevar más la intensidad lumínica. ¿Qué interpretación es consistente?",
    "Otro factor, como CO₂ o temperatura, limita ahora la tasa", ["La planta dejó de realizar fotosíntesis permanentemente", "La clorofila se transforma en glucosa", "La intensidad lumínica se volvió una variable dependiente"],
    "Cuando la curva se satura, otro factor limita el proceso; no significa que la fotosíntesis se haya detenido."
  ),
  tarjeta(
    "s11-bio-ciclos", "s11-biologia", "Ciclos biogeoquímicos",
    "El carbono, nitrógeno, fósforo y agua circulan entre atmósfera, hidrosfera, litosfera y seres vivos. La materia se recicla, mientras la energía fluye por los ecosistemas.",
    "La fertilización excesiva introduce nitratos y fosfatos a un lago. ¿Qué proceso puede desencadenarse?",
    "Eutrofización por proliferación de algas y posterior disminución del oxígeno", ["Aumento permanente del oxígeno disuelto", "Interrupción del ciclo del agua", "Conversión directa de fosfato en nitrógeno atmosférico"],
    "El enriquecimiento de nutrientes favorece floraciones algales; su descomposición consume oxígeno y puede causar hipoxia."
  ),
  tarjeta(
    "s11-bio-feedback", "s11-biologia", "Retroalimentación negativa",
    "Mecanismo homeostático en el que la respuesta reduce la desviación inicial. Ejemplo: aumento de glucosa → secreción de insulina → descenso de glucosa.",
    "Cuando baja la temperatura corporal, se activa el temblor muscular y aumenta la producción de calor. ¿Qué principio regula esta respuesta?",
    "Retroalimentación negativa", ["Retroalimentación positiva", "Selección natural inmediata", "Difusión facilitada"],
    "La respuesta contrarresta la caída de temperatura y devuelve la variable hacia su intervalo regulado."
  ),
  tarjeta(
    "s11-bio-resistencia", "s11-biologia", "Selección natural y resistencia",
    "Una población contiene variación heredable. Si un ambiente favorece ciertos rasgos, sus portadores dejan más descendencia y la frecuencia de esos rasgos puede aumentar entre generaciones.",
    "Después de varias generaciones de exposición a un antibiótico, aumenta la proporción de bacterias resistentes. ¿Cuál es la explicación evolutiva más sólida?",
    "El antibiótico selecciona variantes resistentes que ya estaban presentes o surgieron por mutación", ["Cada bacteria decide adaptarse al antibiótico", "El antibiótico induce siempre la mutación específica que necesita", "Las bacterias resistentes dejan de reproducirse"],
    "La selección cambia frecuencias en la población; no es una adaptación voluntaria ni dirigida por necesidad."
  ),
  tarjeta(
    "s11-bio-osmosis", "s11-biologia", "Tonicidad y ósmosis",
    "El agua atraviesa una membrana semipermeable hacia el compartimento con mayor concentración efectiva de solutos no permeables. El efecto celular depende de la tonicidad del medio.",
    "Un glóbulo rojo se coloca en una solución hipertónica. ¿Qué cambio se espera?",
    "Pierde agua y se encoge", ["Gana agua hasta romperse", "Mantiene su volumen porque no hay pared celular", "Se divide por meiosis"],
    "El medio hipertónico tiene mayor concentración efectiva de solutos; el agua sale de la célula por ósmosis."
  ),

  // LECTURA CRÍTICA: estructura, argumentación y textos discontinuos.
  tarjeta(
    "s11-lc-tesis-evidencia", "s11-lectura", "Tesis, razones y evidencia",
    "La tesis expresa la postura central; las razones la justifican y la evidencia aporta datos, ejemplos o fuentes verificables. Una cita no respalda una tesis si no existe relación lógica entre ambas.",
    "Un editorial sostiene que debe ampliarse la ciclovía y cita mediciones que muestran una reducción de accidentes en vías similares. ¿Qué función cumple la medición?",
    "Es evidencia que respalda la tesis", ["Es la tesis principal", "Es una conclusión que contradice la postura", "Es un dato irrelevante por ser cuantitativo"],
    "La propuesta es la tesis; las mediciones son evidencia usada para justificarla."
  ),
  tarjeta(
    "s11-lc-concesion", "s11-lectura", "Conectores concesivos y argumentativos",
    "Conectores como aunque, si bien y no obstante introducen una objeción o contraste que no anula necesariamente la tesis. Su función depende de la relación entre las proposiciones.",
    "«Aunque la medida aumenta el costo inicial, reduce el gasto de energía durante su vida útil». ¿Qué relación establece «aunque»?",
    "Presenta una concesión antes de defender una ventaja", ["Introduce una causa suficiente", "Enumera dos consecuencias equivalentes", "Reemplaza la tesis por una definición"],
    "La primera proposición reconoce una dificultad; la segunda conserva la valoración favorable de la medida."
  ),
  tarjeta(
    "s11-lc-falacia", "s11-lectura", "Generalización apresurada",
    "Falacia que extrae una conclusión general a partir de pocos casos o de una muestra sesgada. La fuerza de una generalización depende de la calidad y representatividad de la evidencia.",
    "Tras entrevistar a cuatro turistas que tuvieron retrasos, un columnista afirma que «todos los vuelos del país son impuntuales». ¿Qué falla en el razonamiento?",
    "Generaliza con una muestra insuficiente y posiblemente sesgada", ["Confunde una correlación con una causa", "Ataca la vida personal del interlocutor", "Usa una analogía necesariamente válida"],
    "Cuatro experiencias no representan todos los vuelos; la conclusión excede lo que permiten los datos."
  ),
  tarjeta(
    "s11-lc-grafica", "s11-lectura", "Lectura crítica de gráficas",
    "Interpretar una gráfica exige revisar título, variables, unidades, escala, periodo y fuente. Una escala truncada o un denominador omitido puede exagerar visualmente una diferencia.",
    "Una gráfica compara dos barras de 98 % y 100 %, pero el eje vertical inicia en 97 %. ¿Qué efecto puede producir esa decisión?",
    "Exagerar visualmente una diferencia pequeña", ["Demostrar que la diferencia es estadísticamente significativa", "Convertir porcentajes en frecuencias absolutas", "Eliminar la necesidad de conocer la muestra"],
    "Al truncar el eje, la distancia entre barras parece mucho mayor en proporción a la escala visible."
  ),
  tarjeta(
    "s11-lc-sesgo", "s11-lectura", "Sesgo e intención de la fuente",
    "Evaluar una fuente implica identificar autoría, propósito, fecha, método, intereses y corroboración independiente. Un interés no invalida automáticamente una fuente, pero exige contrastarla.",
    "Una empresa publica un informe sobre la seguridad de su propio producto y no describe el método utilizado. ¿Qué evaluación es más rigurosa?",
    "Reconocer el posible conflicto de interés y buscar evidencia independiente y metodología", ["Aceptar el informe porque proviene del fabricante", "Descartarlo sin revisar ningún dato", "Concluir que el producto es seguro por su publicidad"],
    "El conflicto de interés y la falta de método reducen la fuerza probatoria; se debe contrastar, no aceptar ni descartar automáticamente."
  ),

  // SOCIALES Y CIUDADANAS: Estado, historia, economía y territorio.
  tarjeta(
    "s11-sc-estado-derecho", "s11-sociales", "Estado social de derecho",
    "El Estado debe garantizar derechos, igualdad material y condiciones para una vida digna, además de someter el poder público a la Constitución y la ley.",
    "Un municipio diseña un programa para que comunidades rurales accedan a servicios de salud que no llegan por barreras geográficas. ¿Qué principio orienta la medida?",
    "Igualdad material y garantía efectiva de derechos", ["Neutralidad estatal entendida como no intervenir nunca", "Supremacía de la autoridad local sobre la Constitución", "Privilegio de quienes ya tienen acceso"],
    "La igualdad material permite medidas para superar barreras reales, no solo reconocer formalmente los mismos derechos."
  ),
  tarjeta(
    "s11-sc-mecanismos", "s11-sociales", "Mecanismos de protección de derechos",
    "La tutela protege derechos fundamentales ante amenaza o vulneración bajo requisitos constitucionales; las acciones populares protegen derechos e intereses colectivos, como ambiente y espacio público.",
    "Una comunidad denuncia contaminación de un humedal que afecta a todos los habitantes. ¿Qué mecanismo se relaciona directamente con la defensa del interés colectivo?",
    "Acción popular", ["Acción de tutela de manera automática para cualquier interés colectivo", "Revocatoria del mandato", "Habeas data para rectificar una calificación"],
    "La acción popular busca proteger derechos e intereses colectivos; la tutela se centra en derechos fundamentales en casos concretos."
  ),
  tarjeta(
    "s11-sc-participacion", "s11-sociales", "Participación democrática",
    "Voto, plebiscito, referendo, consulta popular, cabildo abierto, iniciativa legislativa y revocatoria son mecanismos distintos de participación y control ciudadano.",
    "La ciudadanía busca decidir mediante votación si apoya una decisión política del Ejecutivo sobre un asunto de importancia nacional. ¿Qué mecanismo corresponde en términos generales?",
    "Plebiscito", ["Revocatoria del mandato", "Acción de tutela", "Acción de cumplimiento"],
    "El plebiscito consulta al pueblo una decisión política del Ejecutivo; la revocatoria busca terminar anticipadamente un mandato elegido."
  ),
  tarjeta(
    "s11-sc-frente-nacional", "s11-sociales", "Frente Nacional en Colombia",
    "Acuerdo bipartidista de alternancia presidencial y reparto del poder entre liberales y conservadores (1958–1974). Buscó reducir la violencia partidista, pero restringió la competencia política y excluyó otras fuerzas.",
    "Un historiador afirma que el Frente Nacional contribuyó a estabilizar la competencia entre los dos partidos tradicionales, pero limitó el pluralismo. ¿Qué interpretación integra ambas ideas?",
    "Redujo la confrontación bipartidista institucionalizando un acuerdo que restringió la participación de otras fuerzas", ["Eliminó todas las causas de violencia y garantizó pluralismo pleno", "Sustituyó el sistema electoral por una monarquía", "Fue un acuerdo exclusivamente económico sin efectos políticos"],
    "La interpretación reconoce tanto el objetivo de pacificación como la exclusión de alternativas políticas."
  ),
  tarjeta(
    "s11-sc-guerra-fria", "s11-sociales", "Guerra Fría",
    "Conflicto geopolítico e ideológico entre Estados Unidos y la Unión Soviética, con competencia militar, económica, tecnológica y apoyo a conflictos indirectos, sin guerra directa general entre ambas potencias.",
    "Un país latinoamericano recibe apoyo de una potencia y su gobierno es presentado como parte de la contención del comunismo. ¿Qué contexto internacional ayuda a explicar esa política?",
    "La lógica de bloques y contención de la Guerra Fría", ["La expansión del feudalismo medieval", "La descolonización del siglo XIX", "La unificación política de Europa en el siglo XV"],
    "La rivalidad entre bloques influyó en alianzas, intervenciones y conflictos en América Latina durante el siglo XX."
  ),
  tarjeta(
    "s11-sc-oferta-demanda", "s11-sociales", "Oferta, demanda y equilibrio",
    "En el modelo básico, el precio de equilibrio iguala cantidad ofrecida y demandada. Un aumento de demanda desplaza su curva y tiende a elevar precio y cantidad de equilibrio, si lo demás permanece constante.",
    "Una cosecha exitosa aumenta la oferta de arroz y la demanda permanece igual. ¿Qué predice el modelo básico de mercado?",
    "El precio de equilibrio tiende a bajar y la cantidad a subir", ["El precio y la cantidad tienden a subir", "El precio tiende a subir y la cantidad a bajar", "No puede cambiar ninguna variable"],
    "Un desplazamiento de la oferta hacia la derecha reduce el precio de equilibrio y aumenta la cantidad transada, ceteris paribus."
  ),
  tarjeta(
    "s11-sc-inflacion", "s11-sociales", "Inflación y poder adquisitivo",
    "La inflación es el aumento sostenido del nivel general de precios. Si los ingresos nominales crecen menos que los precios, cae el poder adquisitivo real.",
    "El salario nominal aumenta 5 % en un año y el nivel de precios sube 9 %. ¿Qué ocurre aproximadamente con el poder adquisitivo?",
    "Disminuye", ["Aumenta 14 %", "Permanece igual", "Se duplica"],
    "Los precios crecieron más que el ingreso nominal; con el mismo salario se compran menos bienes y servicios."
  ),
  tarjeta(
    "s11-sc-urbanizacion", "s11-sociales", "Urbanización y migración",
    "La urbanización modifica la distribución de población y actividades económicas. Sus efectos dependen de empleo, vivienda, movilidad, servicios, segregación y capacidad de planeación territorial.",
    "Una ciudad recibe población migrante rápidamente, pero no amplía transporte ni vivienda. ¿Qué consecuencia urbana es más probable?",
    "Presión sobre vivienda y servicios, con riesgo de expansión informal", ["Desaparición automática del desempleo", "Reducción inevitable de la densidad urbana", "Eliminación de las diferencias territoriales"],
    "El crecimiento poblacional sin planificación puede aumentar déficits de vivienda, movilidad y servicios básicos."
  ),
  tarjeta(
    "s11-sc-cartografia", "s11-sociales", "Escala cartográfica",
    "La escala relaciona una distancia en el mapa con la distancia real. En una escala 1:50.000, 1 cm representa 50.000 cm en el terreno, es decir, 500 m.",
    "En un mapa 1:50.000 dos municipios están separados por 6 cm. ¿Cuál es la distancia real aproximada?",
    "3 km", ["300 m", "30 km", "12 km"],
    "6×50.000 cm=300.000 cm=3.000 m=3 km. Es necesario convertir centímetros a kilómetros."
  ),

  // INGLÉS: estructuras y comprensión contextual tipo Saber 11.
  tarjeta(
    "s11-en-passive", "s11-ingles", "Passive voice",
    "Se forma con be + past participle y pone el foco en la acción o el resultado, no necesariamente en quien la realiza. El tiempo verbal se conserva en be.",
    "A report says: 'The samples ___ in a controlled laboratory yesterday.' Which option completes the sentence correctly?",
    "were analysed", ["are analyse", "have analyse", "was analysing"],
    "The subject 'samples' is plural and the time marker 'yesterday' requires past simple passive: were + past participle."
  ),
  tarjeta(
    "s11-en-conditional", "s11-ingles", "First conditional",
    "Describe una situación futura posible: if + present simple, will + verbo base. La cláusula con if no suele llevar will en esta estructura.",
    "Complete: 'If the temperature ___ below zero tonight, the water will freeze.'",
    "falls", ["will fall", "fell", "falling"],
    "The first conditional uses present simple after 'if' and 'will' in the result clause."
  ),
  tarjeta(
    "s11-en-modals", "s11-ingles", "Modal verbs for deduction",
    "Must, might, may y can't expresan distintos grados de certeza. La conclusión debe apoyarse en las pistas del contexto, no solo en una traducción literal.",
    "A student sees the laboratory lights on, hears equipment running, but cannot see anyone inside. What is the most cautious conclusion?",
    "Someone might be working in the laboratory", ["Someone must be working there", "Nobody can be inside", "The laboratory was closed yesterday"],
    "The clues allow a possibility, not certainty. 'Might' is more cautious than 'must'."
  ),
  tarjeta(
    "s11-en-connectors", "s11-ingles", "Contrast connectors",
    "However, although, whereas y despite expresan contraste con estructuras distintas. Although introduce una oración; despite suele ir seguido de un sustantivo o gerundio.",
    "Choose the correct connector: '___ the device was expensive, the school decided to buy it because it reduced energy use.'",
    "Although", ["Despite", "Because of", "Therefore"],
    "'Although' can introduce the clause 'the device was expensive'. 'Despite' would need a noun phrase or gerund."
  ),
  tarjeta(
    "s11-en-inference", "s11-ingles", "Reading inference",
    "Una inferencia válida combina pistas explícitas con conocimiento lingüístico y evita añadir hechos que el texto no respalda. Debe distinguirse de una opinión personal.",
    "Read: 'Maya checked the forecast, packed a raincoat and moved the outdoor meeting to the library.' What can be inferred?",
    "She expected rain or considered it likely", ["The meeting had already been cancelled", "The library was closed", "Maya dislikes outdoor activities"],
    "The forecast and the raincoat support the inference that rain was expected; the other options add unsupported information."
  ),
  tarjeta(
    "s11-en-cloze", "s11-ingles", "Cloze: grammar in context",
    "En una tarea de completar texto, la opción se decide por significado, categoría gramatical, tiempo verbal, concordancia y cohesión con las oraciones vecinas.",
    "Complete: 'The researchers repeated the experiment ___ the first results were not consistent.'",
    "because", ["although", "unless", "meanwhile"],
    "The second clause gives the reason for repeating the experiment. 'Because' expresses cause."
  ),
];

// Retos de aplicación: todos tienen cuatro opciones únicas y una explicación
// concreta para cada distractor.
const reto = (id, conceptos, modo, competencia, contexto, dificultad, pregunta, correcta, distractores, porque, explicacion) => ({
  id, conceptos, modo, competencia, contexto, dificultad, pregunta, correcta,
  distractores, porque, explicacion, revision: "revisado", prioridad: 2,
});

export const SABER11_RETOS = [
  reto(
    "s11-r-mate-dispersion", ["s11-mate-desviacion"], "aplicar", "matematicas.interpretacion", "análisis de resultados", 2,
    "Dos grupos presentan media de 70 puntos. En A, la desviación estándar es 4; en B, es 15. ¿Qué conclusión está respaldada por esos datos?",
    "Los resultados de A están más concentrados alrededor de su media",
    ["A tiene necesariamente una media mayor", "B tiene más estudiantes", "A obtuvo el puntaje máximo más alto"],
    ["La media informada es igual en ambos grupos; la desviación mide dispersión, no el tamaño de la media.", "La desviación estándar no informa cuántos estudiantes integran cada grupo.", "No se conoce el puntaje máximo y la dispersión no lo determina."],
    "Una desviación estándar menor indica menor dispersión de los puntajes respecto a la media."
  ),
  reto(
    "s11-r-mate-cuadratica", ["s11-mate-cuadratica", "s11-mate-razon-cambio"], "aplicar", "matematicas.formulacion", "optimización de ingresos", 3,
    "La ganancia diaria de un puesto se estima por G(x)=-3x²+36x-40, donde x son decenas de productos vendidos. ¿Qué cantidad maximiza la ganancia según el modelo?",
    "60 productos",
    ["36 productos", "120 productos", "30 productos"],
    ["El coeficiente 36 es b, no la coordenada del vértice; debe calcularse -b/(2a).", "120 corresponde a duplicar un parámetro sin usar el vértice.", "30 no satisface x=-36/[2(-3)]=6 decenas."],
    "La parábola abre hacia abajo y su vértice está en x=6, es decir, 60 productos."
  ),
  reto(
    "s11-r-mate-probabilidad", ["s11-mate-condicional", "s11-mate-combinaciones"], "aplicar", "matematicas.formulacion", "muestreo sin reemplazo", 3,
    "Una caja contiene 5 sensores funcionales y 3 defectuosos. Se eligen dos sin devolver el primero. Si el primero fue funcional, ¿cuál es la probabilidad de que el segundo también lo sea?",
    "4/7",
    ["5/8", "5/7", "4/8"],
    ["5/8 es la proporción inicial, pero ya se retiró un sensor funcional.", "Quedan 4 funcionales entre 7 sensores, no 5 entre 7.", "El denominador debe ser 7 porque ya se extrajo una unidad."],
    "Dado que la primera extracción fue funcional, quedan 4 funcionales de un total de 7."
  ),
  reto(
    "s11-r-mate-interes", ["s11-mate-interes-compuesto"], "aplicar", "matematicas.formulacion", "educación financiera", 2,
    "Una deuda de $2.000.000 aumenta 3 % mensual compuesto durante dos meses, sin pagos. ¿Cuál es el saldo aproximado?",
    "$2.121.800",
    ["$2.120.000", "$2.060.000", "$2.180.000"],
    ["Sumar 3 % dos veces al capital inicial omite que el segundo interés se calcula sobre el saldo acumulado.", "Ese saldo considera un solo mes de interés.", "Se aplicó 9 % en vez de dos periodos al 3 %."],
    "Saldo=2.000.000×1,03²=$2.121.800."
  ),
  reto(
    "s11-r-fis-grafica", ["s11-fis-mruv"], "aplicar", "ciencias.explicacion", "gráfica velocidad-tiempo", 2,
    "Un móvil mantiene 10 m/s durante 4 s y luego aumenta linealmente hasta 18 m/s en los siguientes 2 s. ¿Qué desplazamiento realiza en los 6 s?",
    "68 m",
    ["28 m", "60 m", "108 m"],
    ["28 m suma velocidades sin multiplicar por tiempo.", "60 m supone que mantuvo 10 m/s todo el intervalo.", "108 m usa la velocidad final durante los seis segundos."],
    "Área bajo v-t: rectángulo 10×4=40 m más trapecio (10+18)/2×2=28 m; total 68 m."
  ),
  reto(
    "s11-r-fis-momentum", ["s11-fis-momentum"], "aplicar", "ciencias.explicacion", "colisión", 3,
    "Un carrito de 2 kg se mueve a 3 m/s y choca con otro de 1 kg en reposo. Se acoplan y continúan juntos. Si no hay fuerza externa horizontal neta, ¿cuál es su velocidad final?",
    "2 m/s",
    ["3 m/s", "6 m/s", "1 m/s"],
    ["La rapidez inicial no se conserva al acoplarse; se conserva la cantidad de movimiento.", "6 m/s resulta de multiplicar masa total por rapidez, no de dividir el momento inicial.", "1 m/s no conserva el momento inicial de 6 kg·m/s."],
    "Momento inicial=2×3=6 kg·m/s. Masa final=3 kg; v=6/3=2 m/s."
  ),
  reto(
    "s11-r-fis-circuito", ["s11-fis-ohm"], "aplicar", "ciencias.explicacion", "circuitos", 2,
    "Dos resistencias de 6 Ω se conectan en paralelo a una fuente ideal de 12 V. ¿Cuál es la corriente total entregada por la fuente?",
    "4 A",
    ["2 A", "1 A", "12 A"],
    ["2 A es la corriente por cada resistencia, no la suma de las dos ramas.", "1 A no corresponde a V/R para ninguna rama ni al total.", "12 es el voltaje; la corriente se expresa en amperios."],
    "Cada rama recibe 12 V y conduce 2 A; las corrientes se suman: 4 A."
  ),
  reto(
    "s11-r-fis-ondas", ["s11-fis-onda", "s11-fis-refraccion"], "relacionar", "ciencias.explicacion", "propagación de ondas", 3,
    "Una onda luminosa pasa del aire a un material donde viaja más lentamente. La fuente no cambia su frecuencia. ¿Qué magnitud disminuye en el material?",
    "La longitud de onda",
    ["La frecuencia", "El período de la fuente", "La energía total de la fuente necesariamente"],
    ["La frecuencia permanece determinada por la fuente al cruzar la frontera.", "El período es el inverso de la frecuencia y tampoco cambia.", "El enunciado no permite concluir que la energía total de la fuente cambie."],
    "Como v=λf y f permanece constante, una menor rapidez implica menor longitud de onda."
  ),
  reto(
    "s11-r-qui-limitante", ["s11-qui-limitante"], "aplicar", "ciencias.formulacion", "estequiometría", 3,
    "La reacción es N₂+3H₂→2NH₃. Se mezclan 2 mol de N₂ con 3 mol de H₂. ¿Cuántos moles de NH₃ pueden formarse como máximo?",
    "2 mol",
    ["4 mol", "6 mol", "1 mol"],
    ["4 mol requerirían 6 mol de H₂ y no hay suficiente.", "6 mol confunde los coeficientes con los moles iniciales.", "1 mol subestima la producción: 3 mol de H₂ permiten formar 2 mol de NH₃."],
    "El H₂ es limitante: 3 mol de H₂ producen 2 mol de NH₃ según la proporción 3:2."
  ),
  reto(
    "s11-r-qui-dilucion", ["s11-qui-molaridad", "s11-qui-dilucion"], "aplicar", "ciencias.uso", "preparación de soluciones", 2,
    "Se necesitan 250 mL de NaCl 0,20 M. Hay una solución madre 1,0 M. ¿Qué volumen de solución madre debe medirse antes de completar con agua hasta 250 mL?",
    "50 mL",
    ["200 mL", "25 mL", "125 mL"],
    ["200 mL no conserva la cantidad de soluto requerida; se despeja el volumen inicial.", "25 mL daría una concentración final de 0,10 M.", "125 mL daría una concentración final de 0,50 M."],
    "M₁V₁=M₂V₂: V₁=(0,20×250)/1,0=50 mL."
  ),
  reto(
    "s11-r-qui-equilibrio", ["s11-qui-equilibrio"], "aplicar", "ciencias.explicacion", "equilibrio químico", 3,
    "En una reacción exotérmica reversible, el sistema está en equilibrio. Se eleva la temperatura sin cambiar volumen ni composición inicial. ¿Qué tendencia predice Le Châtelier?",
    "El equilibrio se desplaza hacia los reactivos", 
    ["Se desplaza hacia los productos", "La constante de equilibrio permanece necesariamente igual", "La reacción directa se vuelve imposible"],
    ["En una reacción exotérmica, el calor actúa como producto; añadir calor favorece el sentido que lo consume.", "La constante de equilibrio sí depende de la temperatura.", "En equilibrio dinámico las reacciones directa e inversa continúan ocurriendo."],
    "El aumento de temperatura favorece el sentido endotérmico, que en este caso es el inverso."
  ),
  reto(
    "s11-r-qui-cinetica", ["s11-qui-cinetica"], "error", "ciencias.argumentacion", "interpretación experimental", 2,
    "Un estudiante concluye que un catalizador aumenta la cantidad final de producto porque observó que la reacción terminó más rápido. ¿Cuál es el error?",
    "Confunde velocidad de reacción con posición del equilibrio",
    ["El catalizador cambia la constante de equilibrio", "El catalizador aumenta la cantidad de producto en el equilibrio", "El catalizador se consume por completo durante la reacción"],
    ["La constante de equilibrio depende de la temperatura, no de la presencia de un catalizador.", "A temperatura fija, el catalizador acelera ambos sentidos y no cambia la composición de equilibrio.", "Un catalizador se regenera en el mecanismo global; no se consume estequiométricamente."],
    "Un proceso más rápido no implica mayor rendimiento de equilibrio; son propiedades distintas."
  ),
  reto(
    "s11-r-bio-osmosis", ["s11-bio-osmosis"], "aplicar", "ciencias.explicacion", "transporte celular", 2,
    "Una célula vegetal se coloca en una solución concentrada de sal. El protoplasto se separa de la pared celular. ¿Qué fenómeno explica la observación?",
    "Plasmólisis por salida de agua mediante ósmosis",
    ["Turgencia por entrada neta de agua", "Mitosis acelerada por la sal", "Difusión de la pared celular hacia el núcleo"],
    ["La solución externa hipertónica hace salir agua; el protoplasto pierde volumen y se separa de la pared.", "La turgencia ocurre cuando entra agua y la vacuola presiona la pared.", "La sal no acelera la mitosis como explicación directa del fenómeno.", "La pared no difunde hacia el núcleo; se observa pérdida de agua celular."],
    "La pérdida osmótica de agua causa plasmólisis en células vegetales."
  ),
  reto(
    "s11-r-bio-genetica", ["s11-bio-crossing", "s11-bio-traduccion"], "aplicar", "ciencias.uso", "genética mendeliana", 3,
    "En una especie, A domina sobre a. Dos individuos heterocigotos Aa se cruzan. ¿Qué proporción genotípica se espera en la descendencia bajo segregación mendeliana?",
    "1 AA : 2 Aa : 1 aa",
    ["3 AA : 1 aa", "1 Aa : 1 aa", "Todas Aa"],
    ["La proporción 3:1 describe fenotipos si hay dominancia completa, no genotipos.", "Ese resultado corresponde a un cruce distinto y omite el genotipo AA.", "Cada progenitor puede aportar A o a; no todos reciben alelos distintos."],
    "El cuadro de Punnett Aa×Aa produce AA, Aa, Aa y aa."
  ),
  reto(
    "s11-r-bio-experimento", ["s11-bio-fotosintesis"], "aplicar", "ciencias.indagacion", "diseño experimental", 3,
    "Se compara la fotosíntesis de plantas con dos concentraciones de CO₂. ¿Qué variable debe mantenerse constante para atribuir las diferencias al CO₂?",
    "La intensidad lumínica, además de las demás condiciones pertinentes",
    ["Cambiar simultáneamente la temperatura", "Usar especies distintas en cada grupo", "Medir la fotosíntesis en horarios diferentes sin control"],
    ["La luz puede afectar la tasa fotosintética y sería una variable de confusión.", "Cambiar temperatura introduce otro factor que puede explicar el resultado.", "La especie puede tener tasas fotosintéticas distintas y sesgar la comparación.", "El horario puede modificar la luz y las condiciones ambientales."],
    "Para evaluar el efecto del CO₂, se cambia esa variable y se controlan luz, temperatura, agua, especie y tiempo de medición."
  ),
  reto(
    "s11-r-bio-ciclos", ["s11-bio-ciclos"], "relacionar", "ciencias.explicacion", "ecosistema acuático", 3,
    "Tras una floración algal, aumenta la descomposición y cae el oxígeno disuelto. ¿Qué relación causal explica mejor el descenso del oxígeno?",
    "Los microorganismos descomponedores consumen oxígeno al degradar la biomasa",
    ["Las algas convierten todo el oxígeno en nitrógeno", "La fotosíntesis deja de producir materia orgánica", "El fósforo desplaza físicamente al oxígeno del agua"],
    ["La respiración de microorganismos durante la descomposición demanda oxígeno disuelto.", "La transformación de oxígeno en nitrógeno no explica el proceso.", "La floración se asocia con producción de biomasa, no con ausencia de materia orgánica.", "El fósforo puede favorecer la eutrofización, pero no desplaza físicamente al oxígeno."],
    "La descomposición de la biomasa algal incrementa la demanda biológica de oxígeno."
  ),
  reto(
    "s11-r-lc-argumento", ["s11-lc-tesis-evidencia", "s11-lc-sesgo"], "error", "lectura.critica", "evaluación de argumentos", 3,
    "Un texto afirma que una política redujo la deserción porque, tras implementarla, el indicador bajó 8 %. No presenta comparación ni analiza otros cambios simultáneos. ¿Qué limitación tiene la conclusión?",
    "Atribuye causalidad sin descartar explicaciones alternativas",
    ["La afirmación es necesariamente falsa por usar porcentajes", "Confunde el autor con el narrador", "Presenta una falacia ad hominem"],
    ["Una variación temporal no basta para demostrar que la política causó el cambio; pueden existir otros factores.", "Los porcentajes pueden ser evidencia válida si se conoce su base y método.", "No se describe un texto literario ni una confusión de voces narrativas.", "No se ataca a una persona; la falla es causal."],
    "La evidencia muestra una asociación temporal, pero no identifica el efecto causal sin un diseño comparativo adecuado."
  ),
  reto(
    "s11-r-lc-conector", ["s11-lc-concesion"], "aplicar", "lectura.global", "cohesión textual", 2,
    "«La energía solar requiere inversión inicial; ___, reduce los costos de operación a largo plazo». ¿Qué conector expresa el contraste esperado?",
    "sin embargo",
    ["por consiguiente", "por ejemplo", "de hecho"],
    ["Introduce consecuencia, no contraste entre costo inicial y beneficio posterior.", "Introduce un ejemplo, no la relación argumentativa.", "Refuerza una afirmación, pero no marca el contraste entre las dos ideas."],
    "El conector señala que la segunda idea matiza o contrasta con la primera."
  ),
  reto(
    "s11-r-lc-grafica", ["s11-lc-grafica"], "aplicar", "lectura.local", "texto discontinuo", 2,
    "Un informe muestra que las ventas pasaron de 100 a 120 unidades. ¿Cuál afirmación interpreta correctamente el cambio respecto al valor inicial?",
    "Aumentaron 20 unidades, equivalentes al 20 %",
    ["Aumentaron 20 %, equivalentes a 20 unidades siempre", "Aumentaron 120 %", "Se duplicaron"],
    ["El aumento absoluto es 20; el relativo es 20/100=20 %. La unidad y el porcentaje no son intercambiables en cualquier base.", "El 20 % se calcula respecto al valor inicial, no equivale siempre a 20 unidades.", "120 es el valor final, no el porcentaje de aumento.", "120 no es el doble de 100."],
    "El cambio relativo es (120-100)/100=0,20=20 %."
  ),
  reto(
    "s11-r-social-perspectivas", ["s11-sc-estado-derecho", "s11-sc-urbanizacion"], "relacionar", "sociales.perspectivas", "política pública urbana", 3,
    "Un proyecto de transporte reduce tiempos de viaje en el centro, pero exige desalojar viviendas en la periferia. ¿Qué análisis responde mejor a la competencia de perspectivas?",
    "Contrastar beneficios, costos y derechos de los grupos afectados antes de evaluar alternativas",
    ["Afirmar que el proyecto es justo porque beneficia a más personas", "Descartar todo beneficio económico porque hay afectados", "Evaluar únicamente el costo de construcción"],
    ["Una mayoría beneficiada no elimina los derechos ni los impactos desiguales sobre una minoría.", "Ignora que las políticas pueden tener beneficios reales y que deben ponderarse junto con sus costos.", "El análisis de perspectivas incluye impactos sociales, territoriales y de derechos, no solo costos financieros."],
    "El análisis reconoce intereses y consecuencias distribuidas de manera desigual, sin reducir la decisión a un único indicador."
  ),
  reto(
    "s11-r-social-tutela", ["s11-sc-mecanismos", "s11-sc-estado-derecho"], "aplicar", "sociales.pensamiento", "protección de derechos", 2,
    "Una entidad pública niega un medicamento indispensable y la demora amenaza de forma inmediata la salud de una persona. ¿Qué mecanismo puede buscar la protección urgente de su derecho fundamental?",
    "Acción de tutela, si se cumplen sus requisitos constitucionales",
    ["Acción popular como vía ordinaria para cualquier reclamo individual", "Plebiscito", "Revocatoria del mandato del director de la entidad"],
    ["La acción popular protege intereses colectivos; no es la vía ordinaria para un derecho individual urgente.", "El plebiscito consulta una decisión política general.", "La revocatoria se dirige a determinados cargos de elección popular, no a funcionarios administrativos."],
    "La tutela permite solicitar protección judicial de derechos fundamentales ante amenaza o vulneración, conforme a los requisitos aplicables."
  ),
  reto(
    "s11-r-social-economia", ["s11-sc-oferta-demanda", "s11-sc-inflacion"], "aplicar", "sociales.sistemico", "mercado y política económica", 3,
    "Una sequía reduce la producción de café mientras la demanda internacional permanece estable. En el modelo básico, ¿qué efecto se espera inicialmente?",
    "Menor cantidad ofrecida y presión al alza sobre el precio",
    ["Mayor oferta y menor precio", "Menor demanda causada automáticamente por la sequía", "Precio constante por definición"],
    ["La sequía reduce la oferta, no la aumenta.", "No se deduce una caída automática de la demanda a partir del choque de oferta.", "El precio puede ajustarse cuando cambia la oferta y la demanda permanece estable."],
    "Un desplazamiento de la oferta a la izquierda tiende a elevar el precio y reducir la cantidad de equilibrio."
  ),
  reto(
    "s11-r-social-historia", ["s11-sc-frente-nacional", "s11-sc-guerra-fria"], "aplicar", "sociales.perspectivas", "fuentes históricas", 3,
    "Dos fuentes sobre un conflicto latinoamericano de los años sesenta usan etiquetas ideológicas opuestas para describir al mismo movimiento. ¿Qué procedimiento permite evaluar sus versiones?",
    "Comparar autoría, contexto, propósito y evidencia con otras fuentes independientes",
    ["Aceptar la fuente más cercana cronológicamente sin contrastarla", "Elegir la versión que use más adjetivos", "Concluir que ambas son falsas porque discrepan"],
    ["La cercanía temporal aporta valor, pero no garantiza imparcialidad ni suficiencia.", "El lenguaje enfático no equivale a evidencia.", "La discrepancia exige análisis y corroboración, no rechazo automático."],
    "La crítica de fuentes identifica perspectivas y contrasta evidencias antes de establecer una explicación histórica."
  ),
  reto(
    "s11-r-en-reading", ["s11-en-inference"], "aplicar", "ingles.parte6", "B1 reading", 3,
    "Read: 'The city introduced a bike-sharing scheme. Although the number of users increased, the report notes that most trips replaced walking rather than car journeys.' What is the report's main qualification?",
    "The scheme grew, but its effect on reducing car use may be limited",
    ["The scheme failed because nobody used it", "Most users replaced car journeys", "The report proves that traffic disappeared"],
    ["The text says the number of users increased, so it did not fail for lack of users.", "It says most trips replaced walking, not car journeys.", "No evidence says traffic disappeared."],
    "The contrast introduced by 'although' and the final clause limit the conclusion about environmental impact."
  ),
  reto(
    "s11-r-en-cloze", ["s11-en-conditional", "s11-en-connectors"], "aplicar", "ingles.parte7", "grammar in context", 2,
    "Complete the sentence: 'If the laboratory ___ the samples correctly, the results will be reliable.'",
    "stores",
    ["will store", "stored", "storing"],
    ["The first conditional uses present simple in the if-clause.", "Will is normally used in the result clause, not in this if-clause.", "Past simple would change the conditional meaning.", "A gerund alone cannot function as the finite verb here."],
    "The structure is if + present simple, followed by will + base verb."
  ),
];
