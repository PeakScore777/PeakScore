// Ampliacion avanzada de El Dorado basada en los temarios y checklists ICFES
// entregados: Matemáticas, Física, Química, Biología, Lectura, Sociales e Inglés.
// Preguntas originales de contexto y aplicación; no son definiciones de primaria.

const tarjeta = (id, tema, frente, reverso, pregunta, correcta, distractores, explicacion) => ({
  id, tema, frente, reverso, pregunta, correcta, distractores, explicacion, prioridad: 2,
});

export const SABER11_AMPLIACION_CONCEPTOS = [
  // MATEMÁTICAS: aritmética, conjuntos, datos, geometría, funciones y trigonometría.
  tarjeta("s11x-mate-notacion", "s11-matematicas", "Notación científica y orden de magnitud",
    "La notación científica expresa un número como a×10ⁿ, con 1≤|a|<10. El exponente permite comparar órdenes de magnitud y controlar conversiones de unidades. En cálculos aplicados conviene conservar unidades y revisar si el resultado es razonable.",
    "Un laboratorio registra una bacteria de 0,0000048 m. ¿Cuál escritura en notación científica representa la misma longitud?",
    "4,8×10⁻⁶ m", ["4,8×10⁻⁵ m", "48×10⁻⁶ m", "0,48×10⁻⁶ m"],
    "Se desplaza la coma seis lugares a la derecha para obtener 4,8; por eso el exponente es −6."
  ),
  tarjeta("s11x-mate-conjuntos", "s11-matematicas", "Operaciones entre conjuntos",
    "La unión A∪B reúne los elementos que pertenecen al menos a uno de los conjuntos; la intersección A∩B contiene los comunes. Para contar una unión se evita sumar dos veces la intersección: |A∪B|=|A|+|B|−|A∩B|.",
    "En un grupo de 40 estudiantes, 23 practican fútbol, 18 baloncesto y 7 ambos. ¿Cuántos practican al menos uno de los dos deportes?",
    "34 estudiantes", ["41 estudiantes", "48 estudiantes", "16 estudiantes"],
    "23+18−7=34. Los siete que practican ambos se habían contado dos veces."
  ),
  tarjeta("s11x-mate-tabla", "s11-matematicas", "Interpretación de tablas y tasas",
    "Una variación absoluta compara cantidades mediante una resta; una variación relativa divide ese cambio por el valor inicial. Distinguir ambas evita confundir puntos porcentuales, porcentajes y unidades cuando se interpretan tablas o gráficas.",
    "Una tabla reporta que la proporción de hogares con internet pasó de 40 % a 50 %. ¿Cuál interpretación distingue correctamente el cambio?",
    "Aumentó 10 puntos porcentuales, equivalente a un aumento relativo del 25 %", ["Aumentó 10 % en términos relativos", "Aumentó 25 puntos porcentuales", "Aumentó 50 puntos porcentuales"],
    "La diferencia es 50−40=10 puntos porcentuales. En relación con el valor inicial, 10/40=25 %."
  ),
  tarjeta("s11x-mate-trigonometria", "s11-matematicas", "Razones trigonométricas",
    "En un triángulo rectángulo, seno=cateto opuesto/hipotenusa, coseno=cateto adyacente/hipotenusa y tangente=opuesto/adyacente. La elección de la razón depende de qué lados se conocen y cuál se necesita; no de memorizar una fórmula sin leer el diagrama.",
    "Una rampa de 5 m forma un ángulo de 30° con el suelo. ¿Qué altura alcanza su extremo? Usa sen(30°)=0,5.",
    "2,5 m", ["5 m", "4,33 m", "10 m"],
    "La altura es el cateto opuesto y la rampa la hipotenusa: h=5×sen(30°)=2,5 m."
  ),
  tarjeta("s11x-mate-pitagoras", "s11-matematicas", "Teorema de Pitágoras y distancia",
    "En un triángulo rectángulo, el cuadrado de la hipotenusa equivale a la suma de los cuadrados de los catetos. En el plano cartesiano, la distancia entre dos puntos se obtiene aplicando la misma relación a las diferencias horizontal y vertical.",
    "Un dron se desplaza 6 km al este y 8 km al norte desde su punto de partida. Si se mide la distancia directa desde el origen, ¿qué valor se obtiene?",
    "10 km", ["14 km", "48 km", "7 km"],
    "Los desplazamientos forman los catetos: √(6²+8²)=√100=10 km."
  ),
  tarjeta("s11x-mate-transformacion", "s11-matematicas", "Transformaciones en el plano",
    "Una traslación suma el mismo vector a todos los puntos; una rotación gira alrededor de un centro; una reflexión invierte respecto a un eje y una homotecia cambia la escala desde un centro. Las transformaciones rígidas conservan longitudes y ángulos.",
    "El punto P(2,−1) se refleja respecto al eje y. ¿Cuáles son sus nuevas coordenadas?",
    "(−2,−1)", ["(2,1)", "(−2,1)", "(1,−2)"],
    "La reflexión respecto al eje y cambia el signo de x y conserva y."
  ),
  tarjeta("s11x-mate-secuencia", "s11-matematicas", "Sucesiones aritméticas y geométricas",
    "En una sucesión aritmética se suma una diferencia constante; en una geométrica se multiplica por una razón constante. Para modelar crecimiento o decrecimiento se identifica qué operación se repite, en lugar de extrapolar solo con los primeros términos.",
    "Una colonia registra 3, 6, 12, 24 bacterias en intervalos iguales. Si el patrón continúa, ¿cuántas habrá en el siguiente intervalo?",
    "48", ["27", "36", "30"],
    "Cada término duplica al anterior: la razón geométrica es 2."
  ),
  tarjeta("s11x-mate-funcion", "s11-matematicas", "Dominio, rango y función",
    "Una función asigna a cada entrada del dominio exactamente una salida. El dominio reúne entradas permitidas y el rango los valores que efectivamente toma la función. En modelos contextuales también se revisan restricciones físicas, como cantidades no negativas o denominadores distintos de cero.",
    "El costo de un taxi se modela como C(t)=5.000+2.000t, donde t son kilómetros recorridos. ¿Qué restricción contextual debe cumplir t?",
    "t≥0", ["t<0", "t debe ser entero negativo", "C(t)=0 para todo t"],
    "La distancia recorrida no puede ser negativa; el dominio contextual es t≥0."
  ),
  tarjeta("s11x-mate-logaritmo", "s11-matematicas", "Relación exponencial y logarítmica",
    "El logaritmo responde a qué exponente se debe elevar una base para obtener un número: log_b(x)=y equivale a bʸ=x. Es útil para despejar el tiempo en modelos de crecimiento o decaimiento exponencial.",
    "Una inversión sigue M=100(1,1)^t. ¿Qué operación permite despejar t cuando se conoce M?",
    "Usar logaritmos: t=log(M/100)/log(1,1)", ["Restar 1,1 a M", "Dividir M entre 100 y multiplicar por 1,1", "Elevar M al cuadrado"],
    "Se aísla la potencia y luego se aplican logaritmos a ambos lados."
  ),
  tarjeta("s11x-mate-correlacion", "s11-matematicas", "Correlación y causalidad",
    "La correlación describe cómo varían conjuntamente dos variables, pero no demuestra que una cause la otra. Una tercera variable, selección de la muestra o causalidad inversa pueden explicar la asociación. La conclusión debe limitarse al diseño y los datos disponibles.",
    "En varios barrios se observa que donde hay más piscinas también hay más casos de insolación. ¿Cuál conclusión es metodológicamente válida?",
    "Existe asociación, pero no se demuestra que las piscinas causen la insolación", ["Las piscinas causan todos los casos", "La correlación prueba causalidad directa", "No puede existir ninguna relación entre las variables"],
    "Una asociación observacional no descarta variables de confusión, como temperatura o actividad al aire libre."
  ),

  // FÍSICA: cinemática, dinámica, energía, fluidos, termodinámica y electromagnetismo.
  tarjeta("s11x-fis-caida", "s11-fisica", "Caída libre y lanzamiento vertical",
    "Cerca de la superficie terrestre y despreciando el aire, todos los cuerpos tienen aceleración gravitacional aproximadamente constante hacia abajo. En un lanzamiento vertical, la velocidad se reduce al subir, es cero instantáneamente en la altura máxima y aumenta en magnitud al bajar.",
    "Una pelota se lanza verticalmente hacia arriba. En el punto más alto, ¿qué afirmación describe correctamente su movimiento?",
    "Su velocidad instantánea es cero, pero su aceleración sigue dirigida hacia abajo", ["Su velocidad y aceleración son cero", "La aceleración cambia hacia arriba", "La gravedad deja de actuar"],
    "En la cima solo se anula la velocidad vertical instantánea; la gravedad continúa actuando."
  ),
  tarjeta("s11x-fis-circular", "s11-fisica", "Movimiento circular y aceleración centrípeta",
    "En el movimiento circular uniforme la rapidez puede ser constante aunque la velocidad cambie de dirección. La aceleración centrípeta apunta al centro y tiene magnitud v²/r; si aumenta la rapidez, la aceleración crece con su cuadrado.",
    "Un vehículo toma una curva de radio fijo al doble de rapidez. ¿Cómo cambia la aceleración centrípeta?",
    "Se cuadruplica", ["Se duplica", "Se reduce a la mitad", "Permanece igual"],
    "a_c=v²/r. Al reemplazar v por 2v, la aceleración pasa a 4v²/r."
  ),
  tarjeta("s11x-fis-newton", "s11-fisica", "Segunda ley de Newton y fuerza neta",
    "La aceleración de un cuerpo depende de la fuerza neta y de su masa: ΣF=ma. Si varias fuerzas actúan a la vez, se suman vectorialmente por ejes; no se debe confundir la fuerza individual con la resultante.",
    "Una caja de 4 kg recibe 30 N hacia la derecha y fricción de 10 N hacia la izquierda. ¿Cuál es su aceleración horizontal?",
    "5 m/s² hacia la derecha", ["10 m/s² hacia la derecha", "7,5 m/s² hacia la izquierda", "20 m/s² hacia la derecha"],
    "La fuerza neta es 30−10=20 N. Entonces a=20/4=5 m/s² hacia la derecha."
  ),
  tarjeta("s11x-fis-trabajo", "s11-fisica", "Trabajo, potencia y energía",
    "El trabajo de una fuerza constante es W=F·d·cosθ. La potencia mide la rapidez con que se transfiere energía, P=W/t. Una fuerza perpendicular al desplazamiento realiza trabajo nulo, aunque su presencia pueda cambiar la dirección del movimiento.",
    "Una grúa eleva verticalmente una carga a velocidad constante. Si duplica la altura y mantiene el mismo tiempo de elevación, ¿qué ocurre con el trabajo contra la gravedad y la potencia media?",
    "Ambos se duplican", ["El trabajo se duplica y la potencia no cambia", "La potencia se duplica y el trabajo no cambia", "Ambos se reducen a la mitad"],
    "El trabajo mgh duplica al duplicar h; al hacerse en el mismo tiempo, P=W/t también se duplica."
  ),
  tarjeta("s11x-fis-fluidos", "s11-fisica", "Principio de Arquímedes",
    "Un cuerpo sumergido recibe un empuje hacia arriba igual al peso del fluido desplazado. Si el empuje supera el peso, el cuerpo asciende; si es menor, se hunde; si se igualan, puede permanecer en equilibrio. El volumen desplazado depende de la parte sumergida.",
    "Un bloque desplaza 0,003 m³ de agua. Toma la densidad del agua como 1.000 kg/m³ y g=10 m/s². ¿Cuál es el empuje?",
    "30 N", ["3 N", "300 N", "0,3 N"],
    "E=ρgV=1.000×10×0,003=30 N."
  ),
  tarjeta("s11x-fis-termodinamica", "s11-fisica", "Procesos isotérmicos, isobáricos e isocóricos",
    "Un proceso isotérmico mantiene temperatura; uno isobárico, presión; y uno isocórico o isovolumétrico, volumen. En un gas ideal estos cambios se relacionan mediante PV=nRT. Identificar qué magnitud permanece constante permite seleccionar la ley pertinente.",
    "Un gas ideal se calienta en un recipiente rígido y cerrado. ¿Qué magnitud permanece constante durante el proceso?",
    "El volumen", ["La presión", "La temperatura", "La energía interna necesariamente"],
    "El recipiente rígido impide el cambio de volumen; al elevar la temperatura, la presión puede aumentar."
  ),
  tarjeta("s11x-fis-coulomb", "s11-fisica", "Ley de Coulomb y campo eléctrico",
    "La fuerza eléctrica entre cargas puntuales es proporcional al producto de sus magnitudes e inversamente proporcional al cuadrado de la distancia. Cargas de igual signo se repelen y de signos opuestos se atraen; el campo describe la fuerza por unidad de carga de prueba.",
    "La distancia entre dos cargas puntuales se triplica sin cambiar sus magnitudes. ¿Cómo cambia la magnitud de la fuerza eléctrica?",
    "Queda en la novena parte", ["Se triplica", "Queda en la tercera parte", "Se multiplica por nueve"],
    "La ley de Coulomb incluye 1/r²; al usar 3r, la fuerza se divide por 3²=9."
  ),
  tarjeta("s11x-fis-paralelo", "s11-fisica", "Circuitos en serie y paralelo",
    "En serie circula la misma corriente por cada elemento y las resistencias se suman. En paralelo, el voltaje es igual en cada rama y la corriente total es la suma de las corrientes de rama; añadir una rama ideal reduce la resistencia equivalente.",
    "Dos resistencias iguales se conectan en paralelo a una batería ideal. Frente a conectar una sola resistencia, ¿qué ocurre con la resistencia equivalente?",
    "Se reduce a la mitad", ["Se duplica", "Permanece igual", "Se hace cuatro veces mayor"],
    "Para dos resistencias iguales R en paralelo, 1/R_eq=1/R+1/R, de modo que R_eq=R/2."
  ),

  // QUÍMICA: mezclas, nomenclatura, pH, balanceo y reacciones.
  tarjeta("s11x-qui-separacion", "s11-quimica", "Separación de mezclas",
    "La técnica de separación se elige por una propiedad física: filtración por tamaño de partícula, decantación por densidad e inmiscibilidad, destilación por diferencias de punto de ebullición, cromatografía por distinta afinidad entre fases y centrifugación por sedimentación acelerada.",
    "Una muestra contiene etanol y agua, líquidos miscibles con puntos de ebullición diferentes. ¿Qué técnica permite separarlos aprovechando esa diferencia?",
    "Destilación", ["Filtración", "Tamizado", "Imantación"],
    "La destilación vaporiza y condensa componentes según sus diferentes volatilidades; las otras técnicas no separan líquidos miscibles así."
  ),
  tarjeta("s11x-qui-ph", "s11-quimica", "pH y neutralización",
    "El pH se define como −log[H⁺] en una aproximación de soluciones diluidas. A 25 °C, pH menor que 7 indica acidez, 7 neutralidad y mayor que 7 basicidad. Una neutralización ácido-base produce agua y una sal, según las especies que reaccionan.",
    "Una solución acuosa presenta una concentración de iones hidrógeno [H⁺]=1×10⁻³ mol/L. ¿Cuál es el pH aproximado en escala logarítmica?",
    "3", ["−3", "7", "11"],
    "pH=−log(10⁻³)=3; al aumentar la concentración de H⁺, el pH disminuye."
  ),
  tarjeta("s11x-qui-balanceo", "s11-quimica", "Balanceo y conservación de masa",
    "Balancear una ecuación ajusta coeficientes para conservar el número de átomos de cada elemento, no cambia subíndices de las fórmulas. La conservación de la masa se cumple al considerar el sistema completo, incluidos gases que entran o salen.",
    "Al balancear Fe+O₂→Fe₂O₃, ¿cuáles coeficientes enteros mínimos corresponden en ese orden?",
    "4, 3, 2", ["2, 1, 1", "1, 3, 2", "3, 2, 4"],
    "4Fe+3O₂→2Fe₂O₃ tiene 4 átomos de hierro y 6 de oxígeno en ambos lados."
  ),
  tarjeta("s11x-qui-nomenclatura", "s11-quimica", "Nomenclatura inorgánica",
    "La nomenclatura identifica compuestos según su composición y estado de oxidación. En óxidos, ácidos, hidróxidos y sales, reconocer los iones o grupos presentes ayuda a asignar el nombre y a escribir fórmulas eléctricamente neutras.",
    "Un compuesto iónico está formado por Ca²⁺ y Cl⁻. ¿Cuál fórmula neutra y nombre corresponden?",
    "CaCl₂, cloruro de calcio", ["CaCl, cloruro de calcio", "Ca₂Cl, dicloruro de calcio", "CaCl₃, tricloruro de calcio"],
    "Se necesitan dos iones cloruro −1 para compensar la carga +2 del calcio."
  ),
  tarjeta("s11x-qui-titulacion", "s11-quimica", "Titulación ácido-base",
    "En una titulación, una solución de concentración conocida reacciona con otra de concentración desconocida hasta alcanzar el punto de equivalencia. La relación entre volúmenes y concentraciones depende de la estequiometría de la reacción, no siempre de una igualdad 1:1.",
    "Se titulan 20 mL de HCl con NaOH 0,10 M. La reacción es 1:1 y se gastan 15 mL de base. ¿Cuál era la concentración del ácido?",
    "0,075 M", ["0,15 M", "0,10 M", "0,030 M"],
    "M_aV_a=M_bV_b. M_a=(0,10×15)/20=0,075 M."
  ),
  tarjeta("s11x-qui-redox", "s11-quimica", "Oxidación-reducción",
    "En una reacción redox cambian los números de oxidación: oxidarse es perder electrones y aumentar el número de oxidación; reducirse es ganar electrones y disminuirlo. El agente oxidante se reduce y el agente reductor se oxida.",
    "En la reacción de desplazamiento Zn+Cu²⁺→Zn²⁺+Cu, ¿qué especie pierde electrones y, por tanto, experimenta oxidación?",
    "El zinc (Zn)", ["El ion Cu²⁺", "El cobre metálico", "Ninguna: no hay transferencia electrónica"],
    "Zn pasa de 0 a +2 y pierde dos electrones; por tanto, se oxida."
  ),
  tarjeta("s11x-qui-gas", "s11-quimica", "Leyes de los gases",
    "Para una cantidad fija de gas ideal, PV/T es constante. A temperatura constante, la presión varía inversamente con el volumen (Boyle); a presión constante, el volumen es proporcional a la temperatura absoluta (Charles). La temperatura debe expresarse en kelvin.",
    "Un gas ocupa 2 L a 300 K y presión constante. Se calienta hasta 450 K. ¿Cuál será su volumen ideal?",
    "3 L", ["1,5 L", "2,5 L", "4 L"],
    "V₂=V₁T₂/T₁=2×450/300=3 L."
  ),

  // BIOLOGÍA: célula, herencia, metabolismo, homeostasis y ecología.
  tarjeta("s11x-bio-mendel", "s11-biologia", "Cruces mendelianos y probabilidad",
    "En un cruce monohíbrido Aa×Aa con dominancia completa y segregación independiente, la proporción genotípica esperada es 1:2:1 y la fenotípica 3:1. Son proporciones probabilísticas para grandes descendencias, no una garantía exacta en pocas crías.",
    "En Aa×Aa, A domina completamente sobre a. ¿Cuál es la probabilidad de descendencia con fenotipo recesivo?",
    "25 %", ["50 %", "75 %", "100 %"],
    "Solo aa expresa el rasgo recesivo: una de las cuatro combinaciones equiprobables."
  ),
  tarjeta("s11x-bio-respiracion", "s11-biologia", "Respiración celular y ATP",
    "La respiración celular transfiere energía química de moléculas orgánicas a ATP. En condiciones aerobias, la glucosa se oxida y el oxígeno actúa como aceptor final de electrones; la fermentación permite regenerar NAD⁺ cuando no hay oxígeno, pero produce mucho menos ATP.",
    "Una célula muscular trabaja intensamente cuando el suministro de oxígeno es insuficiente. ¿Qué vía permite regenerar NAD⁺ para sostener la glucólisis?",
    "Fermentación láctica", ["Ciclo de Calvin", "Fijación de nitrógeno", "Fotosíntesis oxigénica"],
    "La fermentación convierte piruvato en lactato y regenera NAD⁺, lo que permite que continúe la glucólisis."
  ),
  tarjeta("s11x-bio-organelos", "s11-biologia", "Organelos y función celular",
    "Los organelos eucariotas se especializan: mitocondrias participan en respiración celular, ribosomas sintetizan proteínas, retículo endoplasmático procesa moléculas y aparato de Golgi modifica y distribuye productos. Relacionar estructura y función permite interpretar efectos de daños celulares.",
    "Una célula pancreática produce y exporta grandes cantidades de proteínas. ¿Qué estructura participa directamente en su síntesis inicial para secreción?",
    "Ribosomas asociados al retículo endoplasmático rugoso", ["Lisosomas", "Cloroplastos", "Centríolos"],
    "Las proteínas destinadas a secreción se sintetizan en ribosomas unidos al retículo rugoso y luego se procesan en la vía secretora."
  ),
  tarjeta("s11x-bio-nicho", "s11-biologia", "Hábitat, nicho y competencia",
    "El hábitat es el lugar donde vive una especie; el nicho comprende las condiciones, recursos e interacciones que definen su papel ecológico. Dos especies con nichos muy solapados pueden competir intensamente, aunque no ocupen exactamente el mismo microhábitat.",
    "Dos especies de aves comen las mismas semillas, anidan en el mismo estrato y están activas a las mismas horas. Si el alimento escasea, ¿qué interacción puede aumentar?",
    "Competencia interespecífica", ["Mutualismo obligatorio", "Parasitismo sin contacto", "Comensalismo sin efecto"],
    "Comparten un recurso limitante y parte importante de su nicho; por ello aumenta la competencia entre especies."
  ),
  tarjeta("s11x-bio-ciclos", "s11-biologia", "Ciclos del carbono y nitrógeno",
    "Los ciclos biogeoquímicos mueven materia entre organismos y reservorios abióticos. En el ciclo del carbono intervienen fotosíntesis, respiración y combustión; en el nitrógeno, fijación, nitrificación, asimilación y desnitrificación. Alterar flujos puede modificar ecosistemas y clima.",
    "El uso intensivo de fertilizantes aumenta nitratos en un lago. ¿Qué secuencia puede explicar una disminución posterior del oxígeno disuelto?",
    "Eutrofización, proliferación de algas y descomposición microbiana de biomasa", ["Aumento inmediato de la transparencia y del oxígeno", "Conversión de nitratos directamente en oxígeno", "Desaparición de productores sin cambio en descomposición"],
    "El exceso de nutrientes favorece floraciones; al morir las algas, su descomposición aumenta el consumo de oxígeno."
  ),
  tarjeta("s11x-bio-homeostasis", "s11-biologia", "Sistemas y homeostasis",
    "La homeostasis mantiene variables internas dentro de rangos funcionales mediante receptores, centros de control y efectores. La retroalimentación negativa contrarresta el cambio inicial; la positiva lo amplifica durante procesos específicos, como el parto o la coagulación.",
    "Tras una comida, aumenta la glucosa sanguínea y el páncreas libera insulina. ¿Qué efecto contribuye a recuperar el equilibrio?",
    "Las células captan glucosa y disminuye la glucemia", ["El hígado libera más glucosa a la sangre", "La insulina bloquea toda entrada celular de glucosa", "La temperatura corporal se eleva hasta producir glucosa"],
    "La insulina facilita la captación y almacenamiento de glucosa, reduciendo la variable que activó la respuesta."
  ),
  tarjeta("s11x-bio-inmunidad", "s11-biologia", "Inmunidad y vacunación",
    "La inmunidad adaptativa reconoce antígenos y genera respuestas específicas; los linfocitos B producen anticuerpos y ciertos linfocitos T coordinan o destruyen células infectadas. La memoria inmunológica permite responder con mayor rapidez ante exposiciones posteriores.",
    "Una persona vacunada responde más rápido al reencontrarse con el mismo patógeno. ¿Qué explica principalmente esa respuesta secundaria?",
    "Células de memoria específicas generadas tras la primera exposición", ["Antibióticos almacenados de forma permanente", "Mutaciones dirigidas del patógeno dentro del cuerpo", "Ausencia completa de respuesta inmunitaria"],
    "La vacunación induce memoria adaptativa; no almacena antibióticos ni elimina la necesidad de respuesta inmune."
  ),

  // LECTURA CRÍTICA: fuentes, textos, argumentos y discontinuos.
  tarjeta("s11x-lc-literario", "s11-lectura", "Narrador y perspectiva literaria",
    "En un texto literario, la voz narradora no debe confundirse automáticamente con el autor. Un narrador en primera persona ofrece una perspectiva limitada; uno omnisciente puede conocer pensamientos de varios personajes. La focalización condiciona la información disponible para el lector.",
    "Un relato cuenta los hechos desde la voz de un personaje que desconoce lo que ocurre en otra habitación. ¿Qué efecto produce esa focalización?",
    "Limita la información a lo que el personaje percibe o conoce", ["Garantiza que el narrador sea el autor real", "Permite conocer todos los pensamientos de todos los personajes", "Elimina cualquier punto de vista del relato"],
    "La narración queda restringida al conocimiento del personaje; el lector no recibe información que él no pueda tener."
  ),
  tarjeta("s11x-lc-grafica", "s11-lectura", "Ejes y escalas en textos discontinuos",
    "Leer una gráfica exige revisar título, variables, unidades, escala, origen de ejes y fuente. Un eje truncado puede amplificar visualmente diferencias pequeñas; una asociación en una gráfica tampoco basta para probar una relación causal.",
    "Una infografía muestra dos barras de 98 y 100, pero su eje vertical empieza en 97. ¿Qué efecto puede producir esa escala?",
    "Hacer que una diferencia de 2 unidades parezca visualmente mucho mayor", ["Ocultar que los dos valores son cercanos", "Convertir los valores en porcentajes automáticamente", "Demostrar que la diferencia es estadísticamente significativa"],
    "Al iniciar el eje cerca de los valores, la longitud visual de las barras exagera la diferencia."
  ),
  tarjeta("s11x-lc-fuente", "s11-lectura", "Contraste y evaluación de fuentes",
    "Evaluar fuentes implica identificar autoría, fecha, propósito, audiencia, método, evidencias y posibles conflictos de interés. Dos textos pueden diferir sin que uno sea automáticamente falso; contrastarlos con evidencia independiente permite valorar sus alcances.",
    "Una empresa financia un informe sobre la seguridad de su propio producto y no publica el método de análisis. ¿Qué decisión lectora es más rigurosa?",
    "Considerar el posible conflicto de interés y buscar metodología y fuentes independientes", ["Aceptar el informe porque tiene diseño profesional", "Descartarlo sin revisar ningún dato", "Tomar la publicidad de la empresa como corroboración independiente"],
    "La financiación no invalida automáticamente el informe, pero exige examinar transparencia, método y corroboración."
  ),
  tarjeta("s11x-lc-falacia-causal", "s11-lectura", "Causalidad y falacias argumentativas",
    "Un argumento causal necesita evidencia que descarte explicaciones alternativas y establezca una secuencia compatible con el mecanismo propuesto. Que dos hechos ocurran juntos o en orden temporal no demuestra por sí solo que uno cause el otro.",
    "Después de instalar cámaras, una escuela registra menos incidentes. La rectoría afirma que las cámaras fueron la única causa, sin comparar otros cambios. ¿Cuál es la debilidad?",
    "Atribuye causalidad exclusiva sin controlar explicaciones alternativas", ["Usa una fuente primaria", "Confunde una metáfora con una hipérbole", "Presenta una conclusión matemática necesaria"],
    "Pudieron cambiar la vigilancia, las normas o el reporte; el dato temporal no aísla el efecto de las cámaras."
  ),

  // SOCIALES: Estado, participación, historia, geografía y economía.
  tarjeta("s11x-sc-ramas", "s11-sociales", "Separación de poderes y control",
    "La separación de poderes distribuye funciones estatales para limitar la concentración de autoridad. El Congreso legisla y ejerce control político; el Ejecutivo administra y ejecuta políticas; la Rama Judicial resuelve controversias y controla la aplicación del derecho conforme a sus competencias.",
    "Un ministro es citado por el Congreso para explicar la ejecución de un programa público. ¿Qué función institucional se está ejerciendo?",
    "Control político del Legislativo sobre el Ejecutivo", ["Administración de justicia por el Congreso", "Control electoral del Ejecutivo sobre los jueces", "Reforma constitucional automática"],
    "La citación a un ministro es una herramienta de control político que ejerce el Congreso sobre el gobierno."
  ),
  tarjeta("s11x-sc-participacion", "s11-sociales", "Plebiscito, referendo y consulta",
    "Los mecanismos de participación tienen objetos distintos. El plebiscito consulta al pueblo sobre una decisión política del Ejecutivo; el referendo somete a votación la aprobación o derogación de una norma; la consulta popular plantea una pregunta general sobre un asunto de trascendencia.",
    "El presidente busca conocer el respaldo ciudadano a una decisión política del Gobierno que no consiste en aprobar o derogar un texto normativo. ¿Qué mecanismo corresponde en términos generales?",
    "Plebiscito", ["Referendo derogatorio", "Acción popular", "Revocatoria del mandato de un alcalde"],
    "El plebiscito consulta una decisión política del Ejecutivo; el referendo recae sobre una norma."
  ),
  tarjeta("s11x-sc-colonia", "s11-sociales", "Orden colonial y jerarquías sociales",
    "La sociedad colonial americana se organizó mediante jerarquías jurídicas, económicas y étnicas, con privilegios desiguales y relaciones de dependencia. Analizar el periodo exige reconocer tanto las instituciones imperiales como las resistencias, negociaciones y continuidades de los pueblos indígenas y afrodescendientes.",
    "Un documento colonial asigna cargos administrativos y acceso a ciertos privilegios según el origen familiar y la clasificación social. ¿Qué rasgo del orden colonial evidencia?",
    "Una jerarquía social y política que distribuía privilegios de forma desigual", ["La igualdad plena de ciudadanía", "La separación completa entre economía y origen social", "La inexistencia de autoridades imperiales"],
    "La asignación diferenciada de cargos y privilegios refleja una estructura jerárquica propia del orden colonial."
  ),
  tarjeta("s11x-sc-ilustracion", "s11-sociales", "Ilustración y revoluciones modernas",
    "La Ilustración defendió el uso de la razón, la crítica de la autoridad tradicional y principios como derechos y soberanía. Sus ideas influyeron en revoluciones políticas, pero su aplicación fue desigual y coexistió con exclusiones sociales, económicas y coloniales.",
    "Una declaración revolucionaria afirma que la autoridad política debe justificarse por la voluntad de los ciudadanos y no solo por herencia monárquica. ¿Qué principio ilustrado refleja?",
    "Soberanía popular", ["Derecho divino de los reyes", "Mercantilismo colonial", "Absolutismo hereditario"],
    "La legitimidad basada en la voluntad de los ciudadanos se relaciona con la soberanía popular."
  ),
  tarjeta("s11x-sc-territorio", "s11-sociales", "Geografía física y territorio",
    "La geografía relaciona relieve, clima, hidrografía, población y usos del suelo. Una misma amenaza natural produce impactos distintos según exposición, vulnerabilidad, infraestructura y planificación territorial; por eso el análisis espacial debe integrar factores físicos y sociales.",
    "Dos municipios reciben lluvias de intensidad similar, pero uno sufre inundaciones más graves por urbanizar rondas de río y tener drenaje insuficiente. ¿Qué explica mejor la diferencia?",
    "La vulnerabilidad y la ocupación del territorio amplifican el riesgo", ["La lluvia deja de ser un factor físico", "La altitud explica necesariamente todos los daños", "La inundación depende solo del número de habitantes"],
    "La amenaza puede ser parecida; la exposición y la vulnerabilidad modifican las consecuencias."
  ),
  tarjeta("s11x-sc-economia", "s11-sociales", "Proteccionismo y libre comercio",
    "El proteccionismo utiliza aranceles, cuotas u otras barreras para favorecer productores nacionales; el libre comercio reduce restricciones al intercambio. Cada política tiene efectos distributivos sobre precios, empleo, consumidores, empresas y relaciones comerciales.",
    "Un gobierno aumenta el arancel a un producto importado para proteger a productores locales. ¿Cuál efecto es plausible en el mercado interno?",
    "Puede subir el precio del importado y reducir la presión competitiva sobre productores locales", ["Los costos para consumidores necesariamente desaparecen", "La oferta nacional aumenta automáticamente sin inversión", "El arancel elimina toda importación por definición"],
    "El arancel encarece el producto importado y puede favorecer al productor local, aunque no garantiza aumentos automáticos de producción."
  ),

  // INGLÉS: avisos, tiempos verbales, conectores y lectura.
  tarjeta("s11x-en-notice", "s11-ingles", "Notices and public signs",
    "In the notices task, identify the communicative purpose, the intended audience and the action requested. Words such as must, mustn't, keep out, due to and until change the meaning of a sign; the answer should fit the location and context.",
    "A sign at a museum entrance reads: 'FRAGILE EXHIBITS. PLEASE DO NOT TOUCH.' What are visitors expected to do?",
    "Look at the objects without handling them", ["Take photographs with flash", "Move the exhibits carefully", "Touch the objects only briefly"],
    "The notice prohibits touching fragile exhibits; it does not give permission to move or handle them."
  ),
  tarjeta("s11x-en-presentperfect", "s11-ingles", "Present perfect vs. past simple",
    "Use the present perfect (have/has + past participle) for experiences or past actions connected to the present when the exact finished time is not the focus. Use the past simple with a finished time expression such as yesterday, last year or in 2022.",
    "Choose the correct sentence: 'The research team ___ three reports this year, and the year is not over yet.'",
    "has published", ["published yesterday", "have publish", "is publish"],
    "The singular subject 'team' takes 'has'; the unfinished time period 'this year' supports the present perfect."
  ),
  tarjeta("s11x-en-phrasal", "s11-ingles", "Phrasal verbs in context",
    "A phrasal verb combines a verb with a particle and often has a meaning that cannot be translated word by word. Context determines whether a phrase such as carry out, find out, give up or look after expresses an action, discovery, abandonment or care.",
    "Complete the sentence: 'The scientists will ___ the experiment again to check whether the result is reliable.'",
    "carry out", ["give up", "look after", "find out"],
    "'Carry out an experiment' means to perform it. The other options do not fit the intended meaning."
  ),
  tarjeta("s11x-en-reading", "s11-ingles", "Inference and author's purpose",
    "B1 reading questions often require combining details, contrast markers and the writer's stance. An inference must be supported by the passage, while an attractive answer that adds an unstated cause, intention or outcome should be rejected.",
    "Read: 'The new bus route shortened the journey for central districts. However, residents in the outer neighbourhoods still need two transfers.' What is the writer's main point?",
    "The improvement is uneven because peripheral residents still face difficulties", ["The bus route has made all journeys shorter", "The writer opposes every form of public transport", "The outer neighbourhoods no longer need buses"],
    "The contrast introduced by 'however' limits the positive claim and highlights unequal benefits."
  ),
  // Temas que faltaban en la primera cobertura curricular.
  tarjeta("s11x-lc-informativo", "s11-lectura", "Propósito y estructura informativa",
    "Los textos informativos organizan hechos, datos y explicaciones para comunicar un tema. La idea principal no siempre coincide con el primer enunciado: se identifica relacionando título, desarrollo, datos, ejemplos y cierre, y distinguiendo información central de detalles de apoyo.",
    "Un artículo presenta primero cifras de contaminación, luego explica sus fuentes y termina comparando políticas de reducción. ¿Qué estructura predomina y qué función cumple la comparación final?",
    "Estructura expositiva; la comparación permite evaluar alternativas de solución", ["Narración cronológica; la comparación introduce un personaje", "Texto instructivo; la comparación enumera pasos obligatorios", "Descripción literaria; la comparación sustituye los datos"],
    "El artículo explica un fenómeno con datos y causas; la comparación final contrasta alternativas y sus resultados."
  ),
  tarjeta("s11x-lc-argumentativo", "s11-lectura", "Tesis, contraargumento y conclusión",
    "Un texto argumentativo plantea una tesis, la sostiene con razones y evidencias y puede reconocer objeciones para responderlas. Un contraargumento no destruye necesariamente la tesis: puede delimitarla, matizarla o fortalecer la conclusión al mostrar que el autor considera una postura rival.",
    "Una columna defiende ampliar el transporte público, admite que la obra tendrá costos altos y responde que los beneficios de movilidad compensan la inversión. ¿Qué función cumple esa objeción?",
    "Es un contraargumento reconocido y respondido para matizar la defensa de la tesis", ["Es la tesis principal del autor", "Es una evidencia que demuestra por sí sola el ahorro", "Es una conclusión que abandona la postura inicial"],
    "El autor reconoce una dificultad real y la incorpora a su razonamiento antes de sostener su postura."
  ),
  tarjeta("s11x-lc-caricatura", "s11-lectura", "Lectura crítica de caricaturas",
    "En una caricatura política, la exageración, la ironía, los símbolos y la relación entre imagen y texto construyen una postura. Para interpretarla se identifica el referente, el blanco de la crítica y el contraste entre lo que el personaje dice y lo que la imagen sugiere.",
    "Una caricatura muestra a un funcionario cortando una cinta inaugural frente a un hospital sin techo, mientras afirma: 'La obra está terminada'. ¿Qué contradicción sostiene la sátira?",
    "El discurso oficial presenta un éxito que la imagen desmiente mediante las condiciones reales de la obra", ["La caricatura afirma que los hospitales no necesitan techo", "El funcionario está inaugurando una obra plenamente funcional", "La imagen solo describe el clima y no critica una gestión"],
    "La ironía surge del contraste entre la afirmación de terminación y la evidencia visual de una infraestructura incompleta."
  ),
  tarjeta("s11x-lc-instrucciones", "s11-lectura", "Interpretación de instructivos y reglamentos",
    "Los instructivos establecen acciones, condiciones, excepciones y secuencias. Palabras como antes, después, salvo, únicamente y siempre cambian el alcance de una regla. En preguntas de lectura se debe respetar el orden y las condiciones explícitas, sin añadir permisos que el texto no concede.",
    "Un reglamento permite ingresar al laboratorio únicamente con bata y gafas; además, prohíbe entrar durante la calibración. Un estudiante tiene ambos elementos, pero el equipo está calibrándose. ¿Puede entrar?",
    "No, porque la prohibición temporal se aplica incluso cuando cumple el requisito de vestuario", ["Sí, porque la bata y las gafas anulan cualquier otra regla", "Sí, si entra por menos de cinco minutos", "No, porque el reglamento prohíbe usar gafas"],
    "Cumplir una condición necesaria no elimina una prohibición independiente que está vigente durante la calibración."
  ),
  tarjeta("s11x-lc-logica", "s11-lectura", "Lógica proposicional y cuantificadores",
    "La lógica proposicional permite evaluar relaciones entre enunciados mediante negación, conjunción, disyunción e implicación. La negación de 'todos cumplen' es 'al menos uno no cumple', no 'ninguno cumple'. Distinguir estas formas evita errores al evaluar argumentos y conclusiones.",
    "Un informe afirma: 'Todos los sensores del lote superaron la prueba'. ¿Cuál enunciado niega correctamente esa afirmación?",
    "Al menos un sensor del lote no superó la prueba", ["Ningún sensor del lote superó la prueba", "Todos los sensores fallaron la prueba", "Al menos un sensor superó la prueba"],
    "La negación de una afirmación universal requiere un contraejemplo: basta un sensor que no haya superado la prueba."
  ),
  tarjeta("s11x-mate-area", "s11-matematicas", "Áreas de figuras compuestas",
    "El área de una figura compuesta se obtiene descomponiéndola en regiones conocidas o restando áreas. Es indispensable conservar las unidades cuadradas y no confundir perímetro con área. Cuando hay regiones superpuestas o vacíos, se debe contar cada parte una sola vez.",
    "Un patio rectangular mide 12 m por 8 m y tiene en el centro una fuente cuadrada de 3 m de lado. ¿Qué área queda disponible para circulación?",
    "87 m²", ["96 m²", "84 m²", "63 m²"],
    "El rectángulo tiene 96 m² y la fuente 9 m²; el área libre es 96−9=87 m²."
  ),
  tarjeta("s11x-mate-limit", "s11-matematicas", "Límite de una función",
    "El límite describe el valor al que se aproxima f(x) cuando x se acerca a un punto, aunque la función no esté definida allí. En expresiones racionales se pueden factorizar términos comunes y simplificar antes de sustituir. El límite lateral permite detectar comportamientos distintos a cada lado.",
    "Una función está dada por f(x)=(x²−9)/(x−3) para x≠3. ¿A qué valor se aproxima f(x) cuando x tiende a 3?",
    "6", ["0", "3", "No existe porque f(3) no está definida"],
    "Para x≠3 se factoriza x²−9=(x−3)(x+3), por lo que f(x)=x+3. Al acercarse x a 3, el límite es 6; no depende de que f(3) esté definida."
  ),
  tarjeta("s11x-mate-pendiente", "s11-matematicas", "Pendiente y tasa de cambio",
    "La pendiente de una recta representa la razón de cambio entre dos variables: m=(y₂−y₁)/(x₂−x₁). En un modelo contextual indica cuánto cambia una magnitud por cada unidad de otra, y su signo permite reconocer crecimiento o decrecimiento.",
    "Una factura de agua pasa de $18.000 con 4 m³ a $30.000 con 8 m³, bajo un modelo lineal. ¿Cuál es la pendiente del costo respecto al consumo?",
    "$3.000 por cada m³", ["$4.500 por cada m³", "$12.000 por cada m³", "$7.500 por cada m³"],
    "La pendiente es (30.000−18.000)/(8−4)=3.000 pesos por metro cúbico."
  ),
  tarjeta("s11x-sc-republica", "s11-sociales", "Centralismo y federalismo en el siglo XIX",
    "Durante el siglo XIX colombiano, las disputas entre centralismo y federalismo expresaron diferencias sobre la distribución territorial del poder, la autonomía regional y la autoridad nacional. Para interpretar estos procesos se relacionan proyectos políticos, conflictos armados y formas de organización estatal.",
    "Un dirigente defiende que las provincias administren sus propios recursos y conserven amplias competencias frente al gobierno nacional. ¿Con cuál proyecto político se relaciona principalmente?",
    "Federalismo", ["Centralismo", "Absolutismo monárquico", "Gobierno colonial directo"],
    "La propuesta privilegia autonomía regional y distribución territorial del poder, rasgos del federalismo."
  ),
  tarjeta("s11x-sc-1991", "s11-sociales", "Constitución de 1991 y Estado social de derecho",
    "La Constitución Política de 1991 redefinió instituciones, amplió mecanismos de participación y fortaleció la protección de derechos. El Estado social de derecho exige que las autoridades no se limiten a reconocer derechos formalmente, sino que adopten medidas para hacerlos efectivos, respetando diversidad y controles institucionales.",
    "Una política elimina barreras de acceso a educación para comunidades rurales históricamente excluidas. ¿Qué dimensión del Estado social de derecho busca materializar?",
    "La igualdad material mediante acciones que hagan efectivo el acceso a derechos", ["La igualdad formal entendida como tratar idénticamente situaciones desiguales", "La concentración del poder en una sola autoridad", "La sustitución de mecanismos judiciales por decisiones privadas"],
    "La política intenta corregir barreras reales y hacer efectivo un derecho; no basta con declarar que todos tienen la misma oportunidad."
  ),
  tarjeta("s11x-sc-medieval", "s11-sociales", "Feudalismo y organización medieval",
    "En buena parte de la Europa medieval, el feudalismo articuló relaciones de dependencia personal, tenencia de tierras y obligaciones entre señores y vasallos. No fue un sistema idéntico en todos los territorios ni una economía completamente cerrada, pero ayuda a explicar la fragmentación del poder político.",
    "Un señor concede tierras y protección a un vasallo a cambio de fidelidad y obligaciones militares. ¿Qué relación social y política describe el caso?",
    "Una relación feudal de vasallaje", ["Una relación salarial industrial", "Un contrato de libre comercio contemporáneo", "Una democracia representativa moderna"],
    "La concesión de tierras y protección a cambio de fidelidad y servicio militar es característica del vasallaje."
  ),
  tarjeta("s11x-sc-sistemas", "s11-sociales", "Sistemas económicos y relaciones laborales",
    "Los sistemas económicos organizan la propiedad, la producción y la distribución de bienes. En economías de mercado predominan decisiones descentralizadas y propiedad privada, mientras que en modelos de planificación estatal el Estado coordina una mayor parte de la producción. En la práctica existen combinaciones y regulaciones diversas.",
    "Un país mantiene empresas privadas, pero el Estado define metas de producción para sectores estratégicos y controla algunos precios. ¿Qué interpretación es más precisa?",
    "Es una economía mixta con intervención estatal relevante", ["Es necesariamente una economía sin mercados", "Es un sistema puramente laissez-faire", "Es una economía donde no existe propiedad privada"],
    "La coexistencia de empresas privadas y decisiones estatales en sectores clave caracteriza una economía mixta."
  ),
  tarjeta("s11x-sc-desigualdad", "s11-sociales", "Desigualdad y desarrollo territorial",
    "Los indicadores de desarrollo no se reducen al crecimiento del PIB. La desigualdad de ingresos, el acceso a servicios y las diferencias centro-periferia muestran cómo se distribuyen oportunidades y recursos. Un promedio nacional puede ocultar brechas importantes entre regiones o grupos sociales.",
    "El PIB per cápita nacional aumenta, pero los municipios periféricos pierden acceso a salud y educación. ¿Qué conclusión evita confundir crecimiento con desarrollo?",
    "El crecimiento promedio no garantiza una distribución equitativa ni mejoras en bienestar para todos los territorios", ["El aumento del PIB demuestra que desapareció la pobreza", "La pérdida de servicios no afecta el desarrollo", "Las diferencias territoriales son imposibles cuando crece el PIB"],
    "El crecimiento agregado puede coexistir con desigualdad y deterioro de servicios; se requieren indicadores distributivos y sociales."
  ),
  tarjeta("s11x-cts-ambiente", "s11-biologia", "Acidificación y contaminación ambiental",
    "El aumento de CO₂ atmosférico incrementa su disolución en el océano y favorece la formación de ácido carbónico, lo que reduce el pH. La lluvia ácida se relaciona con óxidos de azufre y nitrógeno; ambas alteraciones pueden afectar organismos, ecosistemas y materiales, aunque sus mecanismos no son idénticos.",
    "Una zona costera registra descenso del pH del agua y menor disponibilidad de carbonato para organismos con conchas. ¿Qué proceso explica mejor el fenómeno?",
    "La absorción de CO₂ por el océano y el equilibrio químico del sistema carbonato", ["La evaporación convierte el agua salada en ácido sulfúrico", "La fotosíntesis elimina todos los iones carbonato", "El aumento de salinidad neutraliza necesariamente el CO₂"],
    "El CO₂ disuelto forma especies ácidas y desplaza equilibrios, reduciendo la disponibilidad de carbonato para estructuras calcáreas."
  ),
  tarjeta("s11x-cts-impacto", "s11-biologia", "Impacto social y ambiental de la tecnología",
    "La evaluación de tecnologías considera beneficios, riesgos, incertidumbre, distribución de costos y efectos ambientales. Una innovación puede aumentar productividad y, a la vez, generar residuos, dependencia o desigualdad en el acceso. Una valoración rigurosa compara evidencia y grupos afectados.",
    "Una variedad transgénica reduce pérdidas por plagas, pero exige comprar semillas patentadas cada temporada. ¿Qué análisis integra mejor sus efectos?",
    "Evaluar simultáneamente beneficios productivos, impactos ecológicos y dependencia económica de los agricultores", ["Concluir que toda tecnología transgénica es inocua", "Rechazarla solo porque es una tecnología reciente", "Medir únicamente el rendimiento por hectárea"],
    "Una evaluación CTS considera más de una dimensión: producción, biodiversidad, propiedad, costos y autonomía de los productores."
  ),
  tarjeta("s11x-en-personal", "s11-ingles", "Personal information and everyday situations",
    "In A2 reading and vocabulary tasks, select words by their role in the situation, not by isolated translation. Expressions about appointments, schedules, health, family and school often contain clues in surrounding phrases such as book an appointment, miss a class or fill in a form.",
    "A notice says: 'Please bring your student ID and arrive ten minutes before your appointment.' What should the student do?",
    "Take the student ID and arrive early for the scheduled meeting", ["Arrive ten minutes after the appointment", "Bring a passport to cancel the meeting", "Send the student ID after the appointment"],
    "The notice asks the student to bring the ID and arrive ten minutes before the scheduled time."
  ),
  tarjeta("s11x-en-world", "s11-ingles", "Environment and travel vocabulary",
    "In context-based vocabulary, nearby words help identify the correct meaning. Terms such as harvest, drought, wildlife, commute and flood describe environmental or travel situations; the best option must fit both the grammar and the real-world relationship expressed in the sentence.",
    "Complete the sentence: 'After three months without rain, the region declared a severe ___ that damaged crops.'",
    "drought", ["harvest", "commute", "wildlife"],
    "A drought is a long period with little or no rain; it can damage crops. The other words do not name that weather event."
  ),
  tarjeta("s11x-en-social", "s11-ingles", "Work and social interaction vocabulary",
    "Work-related vocabulary often appears in short notices, conversations and informational texts. Distinguish shift, salary, employer, employee and deadline by their grammatical role and context; a plausible translation can still be wrong if it does not fit the relationship in the sentence.",
    "A job advertisement says: 'The position includes a night ___ from 10 p.m. to 6 a.m.' Which word completes it?",
    "shift", ["salary", "deadline", "employer"],
    "A shift is a scheduled period of work. Salary is payment, deadline is a due date, and employer is the hiring organisation."
  ),
  tarjeta("s11x-en-basic-grammar", "s11-ingles", "Articles, prepositions and agreement",
    "Grammar in context tests agreement, articles and prepositions as part of a meaningful sentence. The choice depends on countability, reference and fixed patterns: an appointment, at school, interested in, and a singular subject with a singular verb.",
    "Choose the correct option: 'The students are interested ___ applying for the science programme.'",
    "in", ["on", "at", "for"],
    "The adjective interested is followed by the preposition in before a gerund or noun phrase."
  ),
];

const reto = (id, conceptos, modo, competencia, contexto, dificultad, pregunta, correcta, distractores, porque, explicacion) => ({
  id, conceptos, modo, competencia, contexto, dificultad, pregunta, correcta,
  distractores, porque, explicacion, revision: "revisado", prioridad: 2,
});

export const SABER11_AMPLIACION_RETOS = [
  reto("s11x-r-mate-sets", ["s11x-mate-conjuntos"], "aplicar", "matematicas.formulacion", "encuesta escolar", 2,
    "En una encuesta a 120 estudiantes, 68 usan bus, 54 bicicleta y 22 ambos medios. ¿Cuántos no usan ninguno de los dos?",
    "20 estudiantes",
    ["2 estudiantes", "42 estudiantes", "98 estudiantes"],
    ["La unión no es 68+54, porque los 22 que usan ambos se cuentan una sola vez.", "42 es la cantidad que usa solo uno de los dos medios.", "98 cuenta quienes usan al menos uno, no quienes no usan ninguno."],
    "La unión es 68+54−22=100; por tanto, 120−100=20 no usan ninguno."
  ),
  reto("s11x-r-mate-trig", ["s11x-mate-trigonometria", "s11x-mate-pitagoras"], "aplicar", "matematicas.formulacion", "medición indirecta", 3,
    "Desde un punto a 12 m de la base de una torre se observa su cima con un ángulo de elevación de 45°. Si se desprecia la altura del observador y tan(45°)=1, ¿cuál es la altura aproximada de la torre?",
    "12 m",
    ["6 m", "12√2 m", "24 m"],
    ["La mitad de la distancia horizontal no corresponde a la razón tangente.", "12√2 sería la hipotenusa si ambos catetos fueran 12 m.", "Duplicar la distancia no se desprende de la relación trigonométrica."],
    "tan(45°)=altura/12=1; por tanto, la altura es 12 m."
  ),
  reto("s11x-r-mate-limit", ["s11x-mate-limit"], "aplicar", "matematicas.interpretacion", "análisis de continuidad", 3,
    "Al estudiar el costo promedio de producir x unidades, un modelo genera C(x)=(x²−16)/(x−4) para x distinto de 4. ¿Cuál es el límite del costo modelado cuando x se aproxima a 4?",
    "8",
    ["0", "4", "No existe porque el modelo no está definido en x=4"],
    ["La factorización permite cancelar el factor común y calcular el valor al que se aproxima la función.", "La expresión no tiende a cero; tras simplificar queda x+4.", "Que el modelo tenga un hueco en x=4 no impide que exista un límite."],
    "Al factorizar x²−16=(x−4)(x+4), para x≠4 queda x+4. El límite cuando x→4 es 8."
  ),
  reto("s11x-r-mate-secuencia", ["s11x-mate-secuencia"], "relacionar", "matematicas.interpretacion", "modelo de crecimiento", 2,
    "Dos modelos describen la cantidad de usuarios: A aumenta 200 usuarios cada mes; B aumenta 10 % respecto al mes anterior. ¿Cuál afirmación los diferencia correctamente?",
    "A es aritmético con incremento fijo y B es exponencial con razón multiplicativa",
    ["Ambos son lineales porque aumentan cada mes", "A es exponencial y B aritmético", "Ambos mantienen constante el porcentaje de aumento"],
    ["Un incremento fijo describe una sucesión aritmética; el crecimiento porcentual se aplica al valor acumulado.", "Se invirtieron las definiciones de incremento aditivo y multiplicativo.", "En el modelo A se mantiene el incremento absoluto, no necesariamente el porcentaje."],
    "La regla de A suma una cantidad constante; la de B multiplica por 1,10 cada mes."
  ),
  reto("s11x-r-fis-circular", ["s11x-fis-circular"], "aplicar", "ciencias.explicacion", "seguridad vial", 3,
    "Dos vehículos recorren una curva con el mismo radio. El vehículo 2 circula al doble de rapidez que el vehículo 1. ¿Qué relación hay entre sus aceleraciones centrípetas?",
    "La del vehículo 2 es cuatro veces mayor",
    ["Es el doble", "Es la mitad", "Son iguales porque el radio no cambia"],
    ["La dependencia es cuadrática respecto a la rapidez, no lineal.", "Duplicar v multiplica v² por cuatro, no por dos.", "El radio es igual, pero la rapidez sí cambia y afecta v²/r."],
    "a_c=v²/r; al duplicar la rapidez, la aceleración centrípeta se cuadruplica."
  ),
  reto("s11x-r-fis-newton", ["s11x-fis-newton"], "aplicar", "ciencias.explicacion", "diagrama de fuerzas", 3,
    "Un ascensor de 500 kg acelera hacia arriba a 2 m/s². Usa g=10 m/s². ¿Cuál es la tensión aproximada del cable?",
    "6.000 N",
    ["5.000 N", "4.000 N", "1.000 N"],
    ["5.000 N sería el peso y correspondería a aceleración nula.", "La tensión debe superar el peso porque la aceleración apunta hacia arriba.", "1.000 N es la diferencia entre tensión y peso, no la tensión total."],
    "Tomando arriba positivo: T−mg=ma; T=500(10+2)=6.000 N."
  ),
  reto("s11x-r-fis-energia", ["s11x-fis-trabajo"], "aplicar", "ciencias.explicacion", "potencia mecánica", 2,
    "Un motor realiza 12.000 J de trabajo en 20 s. ¿Cuál es su potencia media durante ese intervalo?",
    "600 W",
    ["240.000 W", "12.000 W", "166,7 W"],
    ["Multiplicar trabajo por tiempo no calcula potencia.", "El trabajo es energía en joules; la potencia requiere dividir por tiempo.", "20/12.000 invierte la razón y no da watts."],
    "P=W/t=12.000/20=600 J/s=600 W."
  ),
  reto("s11x-r-fis-thermo", ["s11x-fis-termodinamica"], "aplicar", "ciencias.uso", "leyes de los gases", 2,
    "Un gas ideal ocupa 3 L a 2 atm. Se comprime isotérmicamente hasta 1,5 L. ¿Cuál es la presión final?",
    "4 atm",
    ["1 atm", "2,5 atm", "6 atm"],
    ["La presión no se reduce cuando el volumen disminuye a temperatura constante.", "No basta sumar el cambio de volumen a la presión.", "6 atm no satisface la relación inversa P₁V₁=P₂V₂."],
    "Por Boyle: P₂=(2×3)/1,5=4 atm."
  ),
  reto("s11x-r-fis-coulomb", ["s11x-fis-coulomb"], "aplicar", "ciencias.uso", "interacción eléctrica", 3,
    "La fuerza entre dos cargas es 18 N a cierta distancia. Si la distancia se reduce a la mitad sin cambiar las cargas, ¿cuál es la nueva magnitud?",
    "72 N",
    ["36 N", "9 N", "4,5 N"],
    ["El doble correspondería a una dependencia 1/r, pero Coulomb depende de 1/r².", "Al reducir la distancia aumenta la fuerza, no disminuye.", "La fuerza se multiplica por cuatro al dividir la distancia entre dos."],
    "F es proporcional a 1/r²; al usar r/2, la fuerza pasa a 4×18=72 N."
  ),
  reto("s11x-r-qui-titulacion", ["s11x-qui-titulacion"], "aplicar", "ciencias.indagacion", "análisis de laboratorio", 3,
    "Se neutralizan 25 mL de H₂SO₄ con NaOH 0,20 M. La reacción es H₂SO₄+2NaOH→Na₂SO₄+2H₂O y se requieren 20 mL de base. ¿Cuál es la molaridad del ácido?",
    "0,080 M",
    ["0,16 M", "0,040 M", "0,20 M"],
    ["0,16 M omite que cada mol de ácido consume dos moles de base.", "0,040 M divide por dos veces cuando debe calcular primero los moles de ácido.", "0,20 M es la concentración de NaOH, no la del ácido."],
    "Moles de NaOH=0,20×0,020=0,004; moles de ácido=0,002. M=0,002/0,025=0,080 M."
  ),
  reto("s11x-r-qui-redox", ["s11x-qui-redox"], "relacionar", "ciencias.explicacion", "reacciones redox", 3,
    "En la reacción 2Mg+O₂→2MgO, ¿qué especie actúa como agente oxidante?",
    "El oxígeno molecular",
    ["El magnesio", "El óxido de magnesio", "Ninguna especie cambia electrones"],
    ["El magnesio pierde electrones y se oxida; por ello actúa como reductor.", "MgO es el producto, no la especie que acepta electrones en los reactivos.", "Los números de oxidación cambian: Mg pasa a +2 y O a −2."],
    "El oxígeno gana electrones y se reduce; la especie que se reduce es el agente oxidante."
  ),
  reto("s11x-r-bio-mendel", ["s11x-bio-mendel"], "aplicar", "ciencias.uso", "herencia mendeliana", 3,
    "En una planta, A determina semilla lisa y domina sobre a, rugosa. Se cruza Aa con aa. ¿Qué proporción fenotípica se espera?",
    "50 % lisas y 50 % rugosas",
    ["100 % lisas", "75 % lisas y 25 % rugosas", "100 % rugosas"],
    ["El progenitor aa solo aporta alelos a, por lo que no todas las crías reciben A.", "La proporción 3:1 corresponde al cruce Aa×Aa con dominancia completa.", "La mitad de la descendencia recibe A y expresa el rasgo dominante."],
    "Aa produce gametos A o a; aa solo produce a. La descendencia es 1/2 Aa y 1/2 aa."
  ),
  reto("s11x-r-bio-inmunidad", ["s11x-bio-inmunidad"], "relacionar", "ciencias.explicacion", "respuesta inmunológica", 2,
    "Una persona presenta una respuesta de anticuerpos más rápida tras una segunda exposición al mismo antígeno. ¿Qué mecanismo explica la rapidez?",
    "La activación de linfocitos B de memoria",
    ["La producción de antibióticos por los glóbulos rojos", "La conversión del antígeno en una hormona", "La ausencia de reconocimiento específico"],
    ["Los anticuerpos son producidos por células plasmáticas derivadas de linfocitos B, no por glóbulos rojos.", "Un antígeno no se convierte en hormona como parte de la memoria inmunológica.", "La segunda respuesta depende precisamente del reconocimiento específico y de células de memoria."],
    "Los linfocitos B de memoria reconocen el antígeno y permiten una respuesta humoral secundaria más rápida."
  ),
  reto("s11x-r-lc-fuentes", ["s11x-lc-fuente", "s11x-lc-falacia-causal"], "error", "lectura.critica", "evaluación de evidencia", 3,
    "Un artículo cita solo testimonios de personas que compraron un producto y concluye que funciona para toda la población. ¿Qué información fortalecería más la conclusión?",
    "Un estudio con método transparente, muestra pertinente y grupo de comparación",
    ["Más testimonios seleccionados por la empresa", "Un anuncio con una frase de un experto sin datos", "Una encuesta abierta solo a compradores satisfechos"],
    ["Aumentar testimonios del mismo grupo no corrige el sesgo de selección.", "Una cita sin método ni datos no permite estimar el efecto.", "La encuesta voluntaria a satisfechos mantiene el sesgo de selección."],
    "La representatividad, el control de variables y la transparencia metodológica permiten evaluar mejor la afirmación."
  ),
  reto("s11x-r-sc-participacion", ["s11x-sc-participacion"], "aplicar", "sociales.pensamiento", "mecanismos de participación", 2,
    "Habitantes de un municipio quieren someter a votación una pregunta general sobre si debe prohibirse una actividad en una zona de protección ambiental. No se está aprobando ni derogando un texto legal específico. ¿Qué mecanismo puede corresponder?",
    "Consulta popular",
    ["Referendo derogatorio", "Acción de tutela", "Control político"],
    ["El referendo recae sobre una norma; el caso plantea una pregunta general sobre un asunto de interés territorial.", "La tutela protege derechos fundamentales ante amenaza o vulneración, no consulta decisiones colectivas.", "El control político fiscaliza al gobierno desde corporaciones públicas; no es votación ciudadana."],
    "La consulta popular plantea a la ciudadanía una pregunta de trascendencia para que se pronuncie."
  ),
  reto("s11x-r-sc-economia", ["s11x-sc-economia"], "relacionar", "sociales.sistemico", "política comercial", 3,
    "Un país impone un arancel alto a un insumo importado que también usan sus industrias nacionales. ¿Qué consecuencia no intencionada debe considerar el análisis?",
    "Puede elevar los costos de producción de empresas locales que dependen de ese insumo",
    ["El arancel reduce necesariamente el costo del insumo", "Los productores locales quedan exentos de todos los impuestos", "El comercio exterior deja de existir automáticamente"],
    ["Un arancel encarece la importación y puede trasladarse al costo de quienes usan el insumo.", "La protección puede elevar el precio del importado, no reducirlo.", "Un arancel regula el comercio, pero no elimina por sí solo todas las importaciones."],
    "Una misma medida puede proteger a un productor final y perjudicar a otras empresas que usan insumos importados."
  ),
  reto("s11x-r-en-reading", ["s11x-en-reading", "s11x-en-phrasal"], "aplicar", "ingles.parte6", "B1 reading", 3,
    "Read: 'The council carried out a survey before changing the route. Although most central residents supported the plan, commuters from the outskirts reported longer journeys.' What is the most accurate conclusion?",
    "The plan received mixed feedback and affected groups differently",
    ["Everyone supported the change", "The survey was conducted after the route changed", "The new route shortened every journey"],
    ["The passage explicitly reports longer journeys for commuters from the outskirts.", "The phrase 'before changing the route' places the survey earlier.", "The contrast introduced by 'although' shows that effects were not uniformly positive."],
    "The passage contrasts central residents' support with the negative experience of some peripheral commuters."
  ),
];
