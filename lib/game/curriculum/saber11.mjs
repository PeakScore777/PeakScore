// @ts-check
/**
 * Estructura curricular de Saber 11 para El Dorado.
 *
 * Fuente: Guía de orientación del Examen Saber 11.º 2026-2 (Icfes, febrero de
 * 2026) y los marcos de referencia de las cinco pruebas. Los pesos son el
 * porcentaje de preguntas por competencia que publica la guía. Esta estructura
 * es solo el mapa: qué se evalúa. El contenido real (conceptos y preguntas)
 * vive en el banco del servidor y se enlaza con `mapa.mjs`; la cobertura se
 * calcula en `cobertura.mjs` y nunca se da por hecha.
 *
 * Identificadores estables: `prueba.componente.tema`. No los renombres: el
 * progreso de los estudiantes se guarda con ellos.
 */

/** @typedef {{ id: string; nombre: string; subtemas: string[] }} Tema */
/** @typedef {{ id: string; nombre: string; temas: Tema[] }} Componente */
/** @typedef {{ id: string; nombre: string; peso: number; habilidades: string[] }} Competencia */
/** @typedef {{ id: string; nombre: string; preguntas: number; competencias: Competencia[]; componentes: Componente[]; niveles?: string[] }} Prueba */

/** @param {string} id @param {string} nombre @param {string[]} [subtemas] @returns {Tema} */
const t = (id, nombre, subtemas = []) => ({ id, nombre, subtemas });

/** @type {Prueba[]} */
export const SABER11 = [
  {
    id: "lectura",
    nombre: "Lectura Crítica",
    preguntas: 41,
    competencias: [
      { id: "lectura.local", nombre: "Identificar y entender contenidos locales", peso: 25, habilidades: ["Significado de palabras en contexto", "Comprensión de frases y expresiones", "Relaciones semánticas", "Información explícita", "Referentes", "Comprensión de enunciados"] },
      { id: "lectura.global", nombre: "Comprender cómo se articulan las partes de un texto", peso: 42, habilidades: ["Idea principal", "Ideas secundarias", "Estructura textual", "Coherencia y cohesión", "Conectores", "Tesis y argumentos", "Propósito comunicativo", "Inferencias", "Causa y efecto", "Conclusiones", "Presuposiciones"] },
      { id: "lectura.critica", nombre: "Reflexionar y evaluar el contenido", peso: 33, habilidades: ["Posturas", "Intención del autor", "Evaluación de argumentos", "Contradicciones", "Validez de afirmaciones", "Sesgos", "Evidencias y conclusiones", "Comparación de perspectivas", "Evaluación de fuentes"] },
    ],
    componentes: [
      { id: "lectura.continuos", nombre: "Textos continuos", temas: [
        t("lectura.continuos.literarios", "Textos literarios", ["Cuento", "Novela", "Poesía", "Dramaturgia", "Narrador y punto de vista", "Figuras literarias", "Metáfora e ironía", "Alegoría"]),
        t("lectura.continuos.informativos", "Textos informativos", ["Artículo de prensa", "Crónica", "Divulgación científica"]),
        t("lectura.continuos.argumentativos", "Textos argumentativos", ["Ensayo", "Columna de opinión", "Texto filosófico"]),
      ] },
      { id: "lectura.discontinuos", nombre: "Textos discontinuos", temas: [
        t("lectura.discontinuos.datos", "Tablas, gráficas e infografías", ["Tablas", "Gráficas", "Infografías", "Diagramas"]),
        t("lectura.discontinuos.iconicos", "Cómics, caricaturas y avisos", ["Cómic", "Caricatura", "Aviso publicitario"]),
        t("lectura.discontinuos.instructivos", "Manuales, etiquetas y reglamentos", ["Manual", "Etiqueta", "Reglamento"]),
      ] },
      { id: "lectura.razonamiento", nombre: "Razonamiento y lógica", temas: [
        t("lectura.razonamiento.argumentos", "Argumentos y falacias", ["Tesis", "Premisas y conclusiones", "Evidencia", "Falacias", "Contraejemplo", "Ad hominem", "Generalización apresurada"]),
        t("lectura.razonamiento.logica", "Lógica de enunciados", ["Proposiciones", "Negación", "Conjunción y disyunción", "Condicional", "Implicación", "Contrarrecíproco", "Cuantificadores universales y existenciales"]),
        t("lectura.razonamiento.inferencia", "Inferencia e intención", ["Inferencia", "Ironía", "Intención del autor", "Sesgo de muestra"]),
      ] },
    ],
  },
  {
    id: "matematicas",
    nombre: "Matemáticas",
    preguntas: 50,
    competencias: [
      { id: "matematicas.interpretacion", nombre: "Interpretación y representación", peso: 34, habilidades: ["Leer tablas y gráficas", "Cambiar de representación", "Interpretar funciones"] },
      { id: "matematicas.formulacion", nombre: "Formulación y ejecución", peso: 43, habilidades: ["Plantear el problema", "Escoger la herramienta", "Ejecutar procedimientos"] },
      { id: "matematicas.argumentacion", nombre: "Argumentación", peso: 23, habilidades: ["Validar procedimientos", "Justificar afirmaciones", "Detectar errores de razonamiento"] },
    ],
    componentes: [
      { id: "matematicas.estadistica", nombre: "Estadística", temas: [
        t("matematicas.estadistica.datos", "Representación de datos", ["Tablas", "Barras", "Circulares", "Histogramas", "Líneas", "Frecuencia absoluta y relativa", "Diagramas de caja", "Diagramas de dispersión"]),
        t("matematicas.estadistica.medidas", "Medidas de tendencia y dispersión", ["Promedio", "Mediana", "Moda", "Rango", "Varianza", "Desviación estándar", "Cuartiles", "Percentiles", "Valores atípicos"]),
        t("matematicas.estadistica.muestras", "Población, muestra e inferencia", ["Población", "Muestra", "Sesgo", "Correlación", "Estimación del error"]),
        t("matematicas.estadistica.probabilidad", "Probabilidad y conteo", ["Probabilidad", "Principio de adición y multiplicación", "Factorial", "Combinaciones", "Permutaciones", "Eventos independientes y dependientes", "Modelo binomial"]),
        t("matematicas.estadistica.conjuntos", "Conjuntos", ["Unión", "Intersección", "Contenencia"]),
      ] },
      { id: "matematicas.geometria", nombre: "Geometría", temas: [
        t("matematicas.geometria.planas", "Figuras planas", ["Triángulos", "Cuadriláteros", "Polígonos", "Círculo", "Ángulos", "Perímetro", "Área"]),
        t("matematicas.geometria.solidos", "Cuerpos y volúmenes", ["Prismas", "Cilindros", "Conos", "Esferas", "Pirámides", "Área superficial", "Volumen"]),
        t("matematicas.geometria.relaciones", "Semejanza, congruencia y teoremas", ["Pitágoras", "Tales", "Semejanza", "Congruencia", "Ley de senos", "Ley de cosenos"]),
        t("matematicas.geometria.cartesiano", "Plano cartesiano", ["Coordenadas", "Paralelas y perpendiculares", "Pendiente"]),
        t("matematicas.geometria.transformaciones", "Transformaciones", ["Reflexión", "Rotación", "Traslación", "Homotecia"]),
      ] },
      { id: "matematicas.algebra", nombre: "Álgebra y cálculo", temas: [
        t("matematicas.algebra.numeros", "Números y operaciones", ["Enteros", "Racionales", "Fracciones", "Decimales", "Potencias", "Raíces", "Valor absoluto", "Intervalos", "Notación científica"]),
        t("matematicas.algebra.proporcionalidad", "Proporcionalidad y porcentajes", ["Razones", "Regla de tres", "Porcentajes", "Interés"]),
        t("matematicas.algebra.ecuaciones", "Expresiones y ecuaciones", ["Expresiones algebraicas", "Polinomios", "Factorización", "Ceros y raíces", "Ecuaciones", "Inecuaciones", "Sistemas", "Modelación"]),
        t("matematicas.algebra.funciones", "Funciones", ["Lineal", "Cuadrática", "Por tramos", "Racional", "Exponencial", "Logarítmica", "Trigonométrica", "Dominio y rango", "Crecimiento", "Inyectividad e inversa", "Transformaciones", "Razón de cambio"]),
        t("matematicas.algebra.sucesiones", "Sucesiones y patrones", ["Patrones", "Sucesiones aritméticas", "Sucesiones geométricas"]),
      ] },
    ],
  },
  {
    id: "sociales",
    nombre: "Sociales y Ciudadanas",
    preguntas: 50,
    competencias: [
      { id: "sociales.pensamiento", nombre: "Pensamiento social", peso: 30, habilidades: ["Conceptos de ciencias sociales", "Constitución y organización del Estado", "Procesos históricos"] },
      { id: "sociales.perspectivas", nombre: "Interpretación y análisis de perspectivas", peso: 40, habilidades: ["Intereses de los actores", "Supuestos y prejuicios", "Contraste de fuentes"] },
      { id: "sociales.sistemico", nombre: "Pensamiento reflexivo y sistémico", peso: 30, habilidades: ["Relaciones entre dimensiones", "Consecuencias de decisiones", "Evaluación de soluciones"] },
    ],
    componentes: [
      { id: "sociales.historia-colombia", nombre: "Historia de Colombia", temas: [
        t("sociales.historia-colombia.precolombina-colonia", "Pueblos precolombinos, Conquista y Colonia", ["Culturas indígenas", "Muiscas", "Conquista", "Encomienda", "Colonia", "Organización social y económica colonial"]),
        t("sociales.historia-colombia.republica", "Independencia y siglo XIX", ["Independencia", "Patria Boba", "Formación de la República", "Federalismo y centralismo", "Regeneración", "Constitución de 1886", "Guerra de los Mil Días", "Separación de Panamá (1903)"]),
        t("sociales.historia-colombia.siglo-xx", "Siglo XX", ["Hegemonías", "Masacre de las Bananeras (1928)", "Bogotazo (9 de abril de 1948)", "La Violencia", "Conflictos agrarios y laborales", "Frente Nacional", "Conflicto armado", "Narcotráfico"]),
        t("sociales.historia-colombia.contemporanea", "Constitución de 1991 y procesos de paz", ["Constitución de 1991", "Procesos de paz", "Transformaciones recientes"]),
      ] },
      { id: "sociales.historia-universal", nombre: "Historia universal y latinoamericana", temas: [
        t("sociales.historia-universal.antigua-media", "Antigüedad y Edad Media", ["Civilizaciones antiguas", "Grecia y Roma", "Edad Media"]),
        t("sociales.historia-universal.moderna", "Renacimiento, Ilustración y revoluciones", ["Renacimiento", "Ilustración", "Revoluciones", "Revolución Industrial", "Independencias latinoamericanas"]),
        t("sociales.historia-universal.siglo-xx", "Siglo XX y globalización", ["Imperialismo", "Guerras mundiales", "Guerra Fría", "Descolonización", "Globalización"]),
      ] },
      { id: "sociales.geografia", nombre: "Geografía", temas: [
        t("sociales.geografia.fisica", "Geografía física", ["Relieve", "Clima y tiempo atmosférico", "Hidrografía", "Cuencas hidrográficas", "Regiones naturales", "Placas tectónicas y sismos"]),
        t("sociales.geografia.humana", "Geografía humana y económica", ["Población", "Migraciones", "Urbanización", "Recursos", "Uso del suelo"]),
        t("sociales.geografia.cartografia", "Cartografía y territorio", ["Mapas", "Escalas", "Fronteras", "Conflictos territoriales"]),
      ] },
      { id: "sociales.ciudadania", nombre: "Constitución y ciudadanía", temas: [
        t("sociales.ciudadania.estado", "Estado social de derecho y ramas del poder", ["Estado social de derecho", "Ramas del poder", "Organización del Estado", "Control político"]),
        t("sociales.ciudadania.derechos", "Derechos y mecanismos de protección", ["Derechos fundamentales", "DESC", "Derechos colectivos", "Tutela", "Acción popular"]),
        t("sociales.ciudadania.participacion", "Democracia y participación", ["Mecanismos de participación", "Pluralismo", "Diversidad", "Convivencia"]),
      ] },
      { id: "sociales.economia", nombre: "Economía y sociedad", temas: [
        t("sociales.economia.mercado", "Mercado y políticas económicas", ["Oferta y demanda", "Equilibrio de mercado", "Elasticidad", "Inflación", "Impuestos", "Aranceles", "Subsidios", "Producto interno bruto"]),
        t("sociales.economia.sistemas", "Sistemas económicos y trabajo", ["Capitalismo", "Socialismo", "Trabajo", "Sindicatos", "Movimientos sociales"]),
        t("sociales.economia.desarrollo", "Desigualdad y desarrollo sostenible", ["Pobreza", "Desigualdad", "Desarrollo sostenible"]),
      ] },
    ],
  },
  {
    id: "ciencias",
    nombre: "Ciencias Naturales",
    preguntas: 58,
    competencias: [
      { id: "ciencias.uso", nombre: "Uso comprensivo del conocimiento científico", peso: 30, habilidades: ["Reconocer conceptos", "Relacionar conceptos", "Usar modelos"] },
      { id: "ciencias.explicacion", nombre: "Explicación de fenómenos", peso: 30, habilidades: ["Explicar por qué ocurre", "Predecir", "Argumentar con teorías"] },
      { id: "ciencias.indagacion", nombre: "Indagación", peso: 40, habilidades: ["Hipótesis", "Variables", "Diseño experimental", "Interpretar datos", "Controles", "Conclusiones"] },
    ],
    componentes: [
      { id: "ciencias.biologico", nombre: "Biológico", temas: [
        t("ciencias.biologico.celula", "Célula y transporte", ["Orgánulos", "Procariota y eucariota", "Membrana", "Transporte celular"]),
        t("ciencias.biologico.metabolismo", "Metabolismo y energía", ["Fotosíntesis", "Factores que limitan la fotosíntesis", "Respiración celular", "Fermentación", "Biomoléculas"]),
        t("ciencias.biologico.genetica", "Genética y reproducción", ["ADN y ARN", "Cromosomas", "Mendel", "Cuadro de Punnett", "Genotipo y fenotipo", "Dominancia incompleta y codominancia", "Mutaciones", "Reproducción sexual y asexual", "Mitosis", "Meiosis"]),
        t("ciencias.biologico.evolucion", "Evolución y biodiversidad", ["Selección natural", "Adaptación", "Biodiversidad"]),
        t("ciencias.biologico.organismo", "Homeostasis y sistemas del cuerpo", ["Homeostasis", "Nutrición", "Circulación", "Sistema nervioso", "Sistema endocrino"]),
        t("ciencias.biologico.ecologia", "Ecosistemas", ["Biosfera", "Población y comunidad", "Hábitat y nicho", "Cadenas tróficas", "Relaciones ecológicas", "Ciclos del agua, carbono, nitrógeno y fósforo", "Conservación"]),
      ] },
      { id: "ciencias.fisico", nombre: "Físico", temas: [
        t("ciencias.fisico.cinematica", "Cinemática", ["Magnitudes y unidades", "Gráficas posición-tiempo y velocidad-tiempo", "Velocidad", "Aceleración", "MRU", "MRUV", "Caída libre", "Lanzamiento vertical y parabólico", "Movimiento circular"]),
        t("ciencias.fisico.dinamica", "Fuerzas y leyes de Newton", ["Diagramas de cuerpo libre", "Inercia", "F = m·a", "Acción y reacción", "Fricción", "Gravitación", "Impulso y cantidad de movimiento", "Momento"]),
        t("ciencias.fisico.energia", "Trabajo y energía", ["Trabajo", "Potencia", "Energía cinética", "Energía potencial", "Conservación"]),
        t("ciencias.fisico.termica", "Calor, presión y fluidos", ["Temperatura", "Calor y trabajo", "Dilatación", "Presión hidrostática", "Flotación", "Calor específico", "Procesos isotérmicos, isobáricos e isocóricos", "Leyes de la termodinámica"]),
        t("ciencias.fisico.ondas", "Ondas, sonido y luz", ["Amplitud", "Frecuencia y periodo", "Longitud de onda", "Reflexión y refracción", "Difracción e interferencia", "Resonancia", "Sonido", "Luz", "Óptica"]),
        t("ciencias.fisico.electricidad", "Electricidad y magnetismo", ["Carga", "Fuerza electrostática y ley de Coulomb", "Corriente, voltaje y resistencia", "Ley de Ohm", "Circuitos en serie y paralelo", "Campo eléctrico", "Campo magnético", "Magnetismo"]),
      ] },
      { id: "ciencias.quimico", nombre: "Químico", temas: [
        t("ciencias.quimico.materia", "Estructura de la materia", ["Propiedades de la materia", "Modelos atómicos", "Protones, neutrones y electrones", "Configuración electrónica", "Tabla periódica y propiedades periódicas", "Estados"]),
        t("ciencias.quimico.enlaces", "Enlaces y compuestos", ["Enlace iónico", "Enlace covalente", "Polaridad", "Estructuras de Lewis", "Geometría molecular", "Moléculas", "Iones", "Nomenclatura inorgánica"]),
        t("ciencias.quimico.mezclas", "Mezclas y soluciones", ["Mezclas homogéneas y heterogéneas", "Filtración", "Decantación", "Destilación", "Cromatografía", "Solubilidad", "Concentración", "Titulación"]),
        t("ciencias.quimico.reacciones", "Reacciones químicas", ["Tipos de reacciones", "Balanceo", "Estequiometría", "Reactivo limitante", "Rendimiento porcentual", "Conservación de la masa", "Cinética y equilibrio", "Energía"]),
        t("ciencias.quimico.acidos", "Ácidos, bases y gases", ["pH e indicadores", "Ácidos, bases e hidróxidos", "Neutralización", "Óxidos, sales y oxoácidos", "Gases ideales"]),
      ] },
      { id: "ciencias.cts", nombre: "Ciencia, tecnología y sociedad", temas: [
        t("ciencias.cts.ambiente", "Ambiente y sostenibilidad", ["Cambio climático", "Contaminación", "Energías renovables", "Recursos naturales"]),
        t("ciencias.cts.salud", "Salud pública y biotecnología", ["Salud pública", "Biotecnología", "Antibióticos y resistencia"]),
        t("ciencias.cts.impactos", "Impactos sociales de la ciencia", ["Riesgos", "Tecnología y ambiente", "Ciencia cotidiana", "Uso de evidencia e incertidumbre"]),
      ] },
    ],
  },
  {
    id: "ingles",
    nombre: "Inglés",
    preguntas: 55,
    // La guía 2026-2 nombra cuatro niveles alineados con el MCER; el texto
    // extraído confirma Pre A1 y A1. Verificar la nomenclatura exacta en la figura de la guía.
    niveles: ["Pre A1", "A1", "A2", "B1"],
    competencias: [
      { id: "ingles.parte1", nombre: "Parte 1: relacionar descripciones con palabras", peso: 11, habilidades: ["Vocabulario"] },
      { id: "ingles.parte2", nombre: "Parte 2: avisos y situaciones", peso: 11, habilidades: ["Comprender avisos"] },
      { id: "ingles.parte3", nombre: "Parte 3: completar conversaciones", peso: 11, habilidades: ["Expresiones comunes"] },
      { id: "ingles.parte4", nombre: "Parte 4: gramática en un texto", peso: 18, habilidades: ["Estructuras gramaticales"] },
      { id: "ingles.parte5", nombre: "Parte 5: comprensión de texto básico", peso: 16, habilidades: ["Comprensión literal"] },
      { id: "ingles.parte6", nombre: "Parte 6: comprensión de texto complejo", peso: 11, habilidades: ["Inferencia", "Opinión del autor"] },
      { id: "ingles.parte7", nombre: "Parte 7: completar texto (vocabulario y gramática)", peso: 22, habilidades: ["Léxico y gramática en contexto"] },
    ],
    componentes: [
      { id: "ingles.vocabulario", nombre: "Vocabulario", temas: [
        t("ingles.vocabulario.personal", "Vida personal", ["Saludos", "Familia", "Casa", "Colegio", "Comida", "Ropa", "Cuerpo y salud"]),
        t("ingles.vocabulario.mundo", "Mundo y entorno", ["Animales", "Naturaleza", "Clima", "Medioambiente", "Ciudad", "Transporte", "Viajes"]),
        t("ingles.vocabulario.social", "Trabajo y cultura", ["Profesiones", "Tecnología", "Deportes", "Cultura", "Rutinas"]),
      ] },
      { id: "ingles.gramatica", nombre: "Gramática", temas: [
        t("ingles.gramatica.basica", "Estructuras básicas", ["Verb to be", "Pronombres", "Artículos", "Sustantivos contables e incontables", "Adjetivos", "Adverbios", "Preposiciones", "Cuantificadores"]),
        t("ingles.gramatica.tiempos", "Tiempos verbales", ["Presente simple", "Presente continuo", "Pasado simple", "Pasado continuo", "Contraste pasado simple y present perfect", "Futuro", "Present perfect", "Irregulares"]),
        t("ingles.gramatica.avanzada", "Estructuras intermedias", ["Comparativos", "Superlativos", "Cuantificadores", "Modales", "Condicionales", "Voz pasiva", "Conectores", "Preguntas"]),
      ] },
      { id: "ingles.comprension", nombre: "Comprensión", temas: [
        t("ingles.comprension.avisos", "Avisos y conversaciones", ["Avisos", "Diálogos"]),
        t("ingles.comprension.textos", "Lectura de textos", ["Texto básico", "Texto complejo"]),
      ] },
    ],
  },
];

/** Todos los temas con su prueba y componente. */
export function allTopics() {
  const out = [];
  for (const p of SABER11) for (const c of p.componentes) for (const tema of c.temas) out.push({ prueba: p.id, componente: c.id, ...tema });
  return out;
}

/** @param {string} topicId */
export function pruebaOf(topicId) {
  return topicId.split(".")[0];
}
