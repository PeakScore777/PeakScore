// @ts-check
/**
 * Enlace entre el banco del juego y la estructura de Saber 11.
 *
 * Cada concepto del banco pertenece a un tema curricular (`prueba.componente.tema`).
 * Además, cada tipo de actividad entrena una competencia distinta: reconocer un
 * concepto no es lo mismo que aplicarlo. Así el perfil separa, por ejemplo,
 * "uso del conocimiento" de "explicación de fenómenos" en Ciencias.
 */

/** Tema curricular de cada concepto. Los que no estén aquí caen en el tema por defecto de su `tema` del banco. */
/** @type {Record<string, string>} */
const POR_CONCEPTO = {
  // Ciencias · biológico
  ...Object.fromEntries(["celula", "membrana", "nucleo", "procariota", "mitocondria", "cloroplasto", "ribosoma", "pared", "niveles", "difusion", "osmosis", "transporte-activo", "citoplasma", "vacuola", "lisosoma", "unicelular"].map((id) => [id, "ciencias.biologico.celula"])),
  ...Object.fromEntries(["fotosintesis", "respiracion", "atp", "autotrofo", "heterotrofo", "enzima", "glucosa", "clorofila", "fermentacion", "respiracion-celular"].map((id) => [id, "ciencias.biologico.metabolismo"])),
  "flujo-energia": "ciencias.biologico.ecologia",
  ...Object.fromEntries(["adn", "gen", "cromosoma", "mitosis", "meiosis", "alelo-dominante", "alelo-recesivo", "genotipo", "mutacion", "asexual", "fenotipo", "heterocigoto", "homocigoto", "arn"].map((id) => [id, "ciencias.biologico.genetica"])),
  ...Object.fromEntries(["homeostasis", "insulina", "hormona", "neurona", "termorregulacion", "glucagon", "rinon", "retroalimentacion"].map((id) => [id, "ciencias.biologico.organismo"])),
  anticuerpo: "ciencias.cts.salud",
  vacuna: "ciencias.cts.salud",
  resistencia: "ciencias.cts.salud",
  ...Object.fromEntries(["ecosistema", "poblacion", "productor", "descomponedor", "cadena", "mutualismo", "parasitismo", "comensalismo", "competencia", "ciclo-carbono", "habitat", "nicho", "depredacion", "consumidor-primario"].map((id) => [id, "ciencias.biologico.ecologia"])),
  biodiversidad: "ciencias.biologico.evolucion",
  invasora: "ciencias.cts.ambiente",
  ...Object.fromEntries(["seleccion-natural", "adaptacion", "especie", "fosil", "especiacion", "ancestro", "extincion"].map((id) => [id, "ciencias.biologico.evolucion"])),
  // Ciencias · químico
  atomo: "ciencias.quimico.materia",
  "tabla-periodica": "ciencias.quimico.materia",
  "estados-materia": "ciencias.quimico.materia",
  molecula: "ciencias.quimico.enlaces",
  "enlace-covalente": "ciencias.quimico.enlaces",
  mezcla: "ciencias.quimico.mezclas",
  reaccion: "ciencias.quimico.reacciones",
  "conservacion-masa": "ciencias.quimico.reacciones",
  ph: "ciencias.quimico.acidos",
  // Ciencias · físico
  velocidad: "ciencias.fisico.cinematica",
  aceleracion: "ciencias.fisico.cinematica",
  fuerza: "ciencias.fisico.dinamica",
  gravedad: "ciencias.fisico.dinamica",
  inercia: "ciencias.fisico.dinamica",
  "accion-reaccion": "ciencias.fisico.dinamica",
  palanca: "ciencias.fisico.dinamica",
  "energia-cinetica": "ciencias.fisico.energia",
  densidad: "ciencias.fisico.termica",
  arquimedes: "ciencias.fisico.termica",
  circuito: "ciencias.fisico.electricidad",
  "acert-agua": "ciencias.fisico.termica",
  "acert-pesas": "ciencias.fisico.dinamica",
  // Matemáticas
  porcentaje: "matematicas.algebra.proporcionalidad",
  proporcion: "matematicas.algebra.proporcionalidad",
  fraccion: "matematicas.algebra.numeros",
  potencia: "matematicas.algebra.numeros",
  ecuacion: "matematicas.algebra.ecuaciones",
  pendiente: "matematicas.geometria.cartesiano",
  grafica: "matematicas.estadistica.datos",
  promedio: "matematicas.estadistica.medidas",
  media: "matematicas.estadistica.medidas",
  mediana: "matematicas.estadistica.medidas",
  probabilidad: "matematicas.estadistica.probabilidad",
  area: "matematicas.geometria.planas",
  perimetro: "matematicas.geometria.planas",
  "acert-caracol": "matematicas.algebra.ecuaciones",
  "acert-bate": "matematicas.algebra.ecuaciones",
  "acert-maquinas": "matematicas.algebra.proporcionalidad",
  "acert-nenufar": "matematicas.algebra.funciones",
  "acert-porcentaje": "matematicas.algebra.proporcionalidad",
  "acert-cumple": "matematicas.estadistica.probabilidad",
  "acert-moneda": "matematicas.estadistica.probabilidad",
  "acert-reloj": "matematicas.algebra.sucesiones",
  "acert-promedio": "matematicas.estadistica.medidas",
  "acert-area": "matematicas.geometria.planas",
  "acert-secuencia": "matematicas.algebra.sucesiones",
  "acert-velas": "lectura.razonamiento.inferencia",
  "acert-hermanos": "lectura.razonamiento.inferencia",
  "acert-correlacion": "matematicas.estadistica.muestras",
  "acert-muestra": "matematicas.estadistica.muestras",
  // Lectura crítica
  "idea-principal": "lectura.continuos.informativos",
  conector: "lectura.continuos.informativos",
  tono: "lectura.continuos.literarios",
  inferencia: "lectura.razonamiento.inferencia",
  intencion: "lectura.razonamiento.inferencia",
  "acert-autor": "lectura.razonamiento.inferencia",
  argumento: "lectura.razonamiento.argumentos",
  tesis: "lectura.razonamiento.argumentos",
  "hecho-opinion": "lectura.continuos.argumentativos",
  "acert-todos": "lectura.razonamiento.logica",
  "acert-contrarreciproco": "lectura.razonamiento.logica",
  "acert-negacion": "lectura.razonamiento.logica",
  "acert-mentiroso": "lectura.razonamiento.logica",
  // Sociales
  constitucion: "sociales.historia-colombia.contemporanea",
  tutela: "sociales.ciudadania.derechos",
  dddhh: "sociales.ciudadania.derechos",
  "ramas-poder": "sociales.ciudadania.estado",
  "separacion-poderes": "sociales.ciudadania.estado",
  democracia: "sociales.ciudadania.participacion",
  independencia: "sociales.historia-colombia.republica",
  muisca: "sociales.historia-colombia.precolombina-colonia",
  regiones: "sociales.geografia.fisica",
  contaminacion: "ciencias.cts.ambiente",
  // Inglés
  "simple-present": "ingles.gramatica.tiempos",
  "past-simple": "ingles.gramatica.tiempos",
  "present-continuous": "ingles.gramatica.tiempos",
  "past-continuous": "ingles.gramatica.tiempos",
  "future-going": "ingles.gramatica.tiempos",
  "present-perfect": "ingles.gramatica.tiempos",
  comparatives: "ingles.gramatica.avanzada",
  superlatives: "ingles.gramatica.avanzada",
  should: "ingles.gramatica.avanzada",
  can: "ingles.gramatica.avanzada",
  "there-is": "ingles.gramatica.basica",
  prepositions: "ingles.gramatica.basica",
  "vocab-sign": "ingles.comprension.avisos",
  "vocab-false-friend": "ingles.vocabulario.social",
  "vocab-weather": "ingles.vocabulario.mundo",
  // Ampliación Saber 11 basada en el temario y checklists enviados.
  ...Object.fromEntries([
    ["s11-mate-desviacion", "matematicas.estadistica.medidas"],
    ["s11-mate-muestra", "matematicas.estadistica.muestras"],
    ["s11-mate-combinaciones", "matematicas.estadistica.probabilidad"],
    ["s11-mate-condicional", "matematicas.estadistica.probabilidad"],
    ["s11-mate-exponencial", "matematicas.algebra.funciones"],
    ["s11-mate-cuadratica", "matematicas.algebra.funciones"],
    ["s11-mate-interes-compuesto", "matematicas.algebra.proporcionalidad"],
    ["s11-mate-razon-cambio", "matematicas.algebra.funciones"],
    ["s11-mate-semejanza", "matematicas.geometria.relaciones"],
    ["s11-mate-cilindro", "matematicas.geometria.solidos"],
    ["s11-mate-sistemas", "matematicas.algebra.ecuaciones"],
    ["s11-fis-mruv", "ciencias.fisico.cinematica"],
    ["s11-fis-proyectil", "ciencias.fisico.cinematica"],
    ["s11-fis-diagrama", "ciencias.fisico.dinamica"],
    ["s11-fis-momentum", "ciencias.fisico.dinamica"],
    ["s11-fis-energia", "ciencias.fisico.energia"],
    ["s11-fis-presion", "ciencias.fisico.termica"],
    ["s11-fis-onda", "ciencias.fisico.ondas"],
    ["s11-fis-refraccion", "ciencias.fisico.ondas"],
    ["s11-fis-ohm", "ciencias.fisico.electricidad"],
    ["s11-qui-isotopos", "ciencias.quimico.materia"],
    ["s11-qui-config", "ciencias.quimico.materia"],
    ["s11-qui-polaridad", "ciencias.quimico.enlaces"],
    ["s11-qui-molaridad", "ciencias.quimico.mezclas"],
    ["s11-qui-dilucion", "ciencias.quimico.mezclas"],
    ["s11-qui-limitante", "ciencias.quimico.reacciones"],
    ["s11-qui-equilibrio", "ciencias.quimico.reacciones"],
    ["s11-qui-cinetica", "ciencias.quimico.reacciones"],
    ["s11-qui-gases", "ciencias.quimico.acidos"],
    ["s11-qui-organica", "ciencias.quimico.enlaces"],
    ["s11-bio-transcripcion", "ciencias.biologico.genetica"],
    ["s11-bio-traduccion", "ciencias.biologico.genetica"],
    ["s11-bio-crossing", "ciencias.biologico.genetica"],
    ["s11-bio-biomoleculas", "ciencias.biologico.metabolismo"],
    ["s11-bio-fotosintesis", "ciencias.biologico.metabolismo"],
    ["s11-bio-ciclos", "ciencias.biologico.ecologia"],
    ["s11-bio-feedback", "ciencias.biologico.organismo"],
    ["s11-bio-resistencia", "ciencias.biologico.evolucion"],
    ["s11-bio-osmosis", "ciencias.biologico.celula"],
    ["s11-lc-tesis-evidencia", "lectura.razonamiento.argumentos"],
    ["s11-lc-concesion", "lectura.razonamiento.inferencia"],
    ["s11-lc-falacia", "lectura.razonamiento.argumentos"],
    ["s11-lc-grafica", "lectura.discontinuos.datos"],
    ["s11-lc-sesgo", "lectura.razonamiento.inferencia"],
    ["s11-sc-estado-derecho", "sociales.ciudadania.estado"],
    ["s11-sc-mecanismos", "sociales.ciudadania.derechos"],
    ["s11-sc-participacion", "sociales.ciudadania.participacion"],
    ["s11-sc-frente-nacional", "sociales.historia-colombia.siglo-xx"],
    ["s11-sc-guerra-fria", "sociales.historia-universal.siglo-xx"],
    ["s11-sc-oferta-demanda", "sociales.economia.mercado"],
    ["s11-sc-inflacion", "sociales.economia.mercado"],
    ["s11-sc-urbanizacion", "sociales.geografia.humana"],
    ["s11-sc-cartografia", "sociales.geografia.cartografia"],
    ["s11-en-passive", "ingles.gramatica.avanzada"],
    ["s11-en-conditional", "ingles.gramatica.avanzada"],
    ["s11-en-modals", "ingles.gramatica.avanzada"],
    ["s11-en-connectors", "ingles.gramatica.avanzada"],
    ["s11-en-inference", "ingles.comprension.textos"],
    ["s11-en-cloze", "ingles.gramatica.avanzada"],
    ["s11x-mate-notacion", "matematicas.algebra.numeros"],
    ["s11x-mate-conjuntos", "matematicas.estadistica.conjuntos"],
    ["s11x-mate-tabla", "matematicas.estadistica.datos"],
    ["s11x-mate-trigonometria", "matematicas.geometria.relaciones"],
    ["s11x-mate-pitagoras", "matematicas.geometria.relaciones"],
    ["s11x-mate-transformacion", "matematicas.geometria.transformaciones"],
    ["s11x-mate-secuencia", "matematicas.algebra.sucesiones"],
    ["s11x-mate-funcion", "matematicas.algebra.funciones"],
    ["s11x-mate-logaritmo", "matematicas.algebra.funciones"],
    ["s11x-mate-correlacion", "matematicas.estadistica.muestras"],
    ["s11x-fis-caida", "ciencias.fisico.cinematica"],
    ["s11x-fis-circular", "ciencias.fisico.cinematica"],
    ["s11x-fis-newton", "ciencias.fisico.dinamica"],
    ["s11x-fis-trabajo", "ciencias.fisico.energia"],
    ["s11x-fis-fluidos", "ciencias.fisico.termica"],
    ["s11x-fis-termodinamica", "ciencias.fisico.termica"],
    ["s11x-fis-coulomb", "ciencias.fisico.electricidad"],
    ["s11x-fis-paralelo", "ciencias.fisico.electricidad"],
    ["s11x-qui-separacion", "ciencias.quimico.mezclas"],
    ["s11x-qui-ph", "ciencias.quimico.acidos"],
    ["s11x-qui-balanceo", "ciencias.quimico.reacciones"],
    ["s11x-qui-nomenclatura", "ciencias.quimico.materia"],
    ["s11x-qui-titulacion", "ciencias.quimico.acidos"],
    ["s11x-qui-redox", "ciencias.quimico.reacciones"],
    ["s11x-qui-gas", "ciencias.quimico.acidos"],
    ["s11x-bio-mendel", "ciencias.biologico.genetica"],
    ["s11x-bio-respiracion", "ciencias.biologico.metabolismo"],
    ["s11x-bio-organelos", "ciencias.biologico.celula"],
    ["s11x-bio-nicho", "ciencias.biologico.ecologia"],
    ["s11x-bio-ciclos", "ciencias.biologico.ecologia"],
    ["s11x-bio-homeostasis", "ciencias.biologico.organismo"],
    ["s11x-bio-inmunidad", "ciencias.cts.salud"],
    ["s11x-lc-literario", "lectura.continuos.literarios"],
    ["s11x-lc-grafica", "lectura.discontinuos.datos"],
    ["s11x-lc-fuente", "lectura.razonamiento.inferencia"],
    ["s11x-lc-falacia-causal", "lectura.razonamiento.argumentos"],
    ["s11x-sc-ramas", "sociales.ciudadania.estado"],
    ["s11x-sc-participacion", "sociales.ciudadania.participacion"],
    ["s11x-sc-colonia", "sociales.historia-colombia.precolombina-colonia"],
    ["s11x-sc-ilustracion", "sociales.historia-universal.moderna"],
    ["s11x-sc-territorio", "sociales.geografia.fisica"],
    ["s11x-sc-economia", "sociales.economia.mercado"],
    ["s11x-en-notice", "ingles.comprension.avisos"],
    ["s11x-en-presentperfect", "ingles.gramatica.tiempos"],
    ["s11x-en-phrasal", "ingles.gramatica.avanzada"],
    ["s11x-en-reading", "ingles.comprension.textos"],
    ["s11x-lc-informativo", "lectura.continuos.informativos"],
    ["s11x-lc-argumentativo", "lectura.continuos.argumentativos"],
    ["s11x-lc-caricatura", "lectura.discontinuos.iconicos"],
    ["s11x-lc-instrucciones", "lectura.discontinuos.instructivos"],
    ["s11x-lc-logica", "lectura.razonamiento.logica"],
    ["s11x-mate-area", "matematicas.geometria.planas"],
    ["s11x-mate-limit", "matematicas.algebra.funciones"],
    ["s11x-mate-pendiente", "matematicas.geometria.cartesiano"],
    ["s11x-sc-republica", "sociales.historia-colombia.republica"],
    ["s11x-sc-1991", "sociales.historia-colombia.contemporanea"],
    ["s11x-sc-medieval", "sociales.historia-universal.antigua-media"],
    ["s11x-sc-sistemas", "sociales.economia.sistemas"],
    ["s11x-sc-desigualdad", "sociales.economia.desarrollo"],
    ["s11x-cts-ambiente", "ciencias.cts.ambiente"],
    ["s11x-cts-impacto", "ciencias.cts.impactos"],
    ["s11x-en-personal", "ingles.vocabulario.personal"],
    ["s11x-en-world", "ingles.vocabulario.mundo"],
    ["s11x-en-social", "ingles.vocabulario.social"],
    ["s11x-en-basic-grammar", "ingles.gramatica.basica"],
  ]),
};

/** Tema por defecto cuando un concepto nuevo del banco aún no se ha clasificado. */
/** @type {Record<string, string>} */
const POR_TEMA_BANCO = {
  celula: "ciencias.biologico.celula",
  energia: "ciencias.biologico.metabolismo",
  herencia: "ciencias.biologico.genetica",
  homeostasis: "ciencias.biologico.organismo",
  ecologia: "ciencias.biologico.ecologia",
  evolucion: "ciencias.biologico.evolucion",
  quimica: "ciencias.quimico.reacciones",
  fisica: "ciencias.fisico.dinamica",
  matematicas: "matematicas.algebra.numeros",
  lectura: "lectura.continuos.informativos",
  sociales: "sociales.ciudadania.estado",
  ingles: "ingles.gramatica.basica",
};

/**
 * Tema curricular de un concepto del banco.
 * @param {string} conceptId @param {string} temaBanco
 * @returns {string | null}
 */
export function topicOf(conceptId, temaBanco) {
  return POR_CONCEPTO[conceptId] ?? POR_TEMA_BANCO[temaBanco] ?? null;
}

/** Inglés: parte del examen que entrena cada concepto. */
/** @type {Record<string, string>} */
const PARTE_INGLES = {
  "vocab-sign": "ingles.parte2",
  "vocab-weather": "ingles.parte1",
  "vocab-false-friend": "ingles.parte1",
  "s11-en-passive": "ingles.parte4",
  "s11-en-conditional": "ingles.parte7",
  "s11-en-modals": "ingles.parte4",
  "s11-en-connectors": "ingles.parte7",
  "s11-en-inference": "ingles.parte6",
  "s11-en-cloze": "ingles.parte7",
  should: "ingles.parte3",
  can: "ingles.parte3",
};

/**
 * Competencia que evidencia una respuesta, según la prueba del concepto y el
 * tipo de actividad. Reconocer y definir prueban el uso del concepto; aplicar
 * prueba explicación, formulación o evaluación crítica.
 * @param {string} topic @param {string} tipo @param {string} conceptId
 */
export function competenciaOf(topic, tipo, conceptId) {
  const prueba = topic.split(".")[0];
  const aplica = tipo === "aplicar";
  switch (prueba) {
    case "ciencias":
      return aplica ? (topic.includes(".cts.") ? "ciencias.indagacion" : "ciencias.explicacion") : "ciencias.uso";
    case "matematicas":
      if (topic.includes(".estadistica.datos")) return "matematicas.interpretacion";
      return aplica || conceptId.startsWith("acert-") ? "matematicas.formulacion" : "matematicas.interpretacion";
    case "lectura":
      if (topic.includes(".razonamiento.")) return "lectura.critica";
      return aplica ? "lectura.global" : "lectura.local";
    case "sociales":
      if (topic.includes(".historia-")) return "sociales.perspectivas";
      return aplica ? "sociales.sistemico" : "sociales.pensamiento";
    case "ingles":
      return PARTE_INGLES[conceptId] ?? (topic.includes(".gramatica.") ? "ingles.parte4" : "ingles.parte5");
    default:
      return null;
  }
}
