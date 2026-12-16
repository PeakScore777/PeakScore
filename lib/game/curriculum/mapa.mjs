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
  acertijos: "lectura.razonamiento.logica",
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
