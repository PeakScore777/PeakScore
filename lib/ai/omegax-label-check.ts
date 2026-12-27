/**
 * Spelling and sense check of the Spanish labels drawn over an illustration,
 * local and deterministic (no paid API, no extra model call).
 *
 * Root cause (11 Dec 2026): a label such as «Preteína deformmunda» reached
 * the board because labels were accepted for their length, position and
 * region only — nothing looked at the words. Labels come from two places,
 * both checked here: the class model's own "labels" (anchors) and the labels
 * the image route returns from its text stage.
 *
 * A label is shown only if EVERY word in it is known:
 *  - a word of the validated academic vocabulary below, or
 *  - a word the class itself already used in Spanish (board notes, what the
 *    teacher said, the caption, the topic) — the terms of THIS explanation.
 * The only repair is restoring the accents of a known word written without
 * them ("Proteina" → "Proteína") when that spelling maps to exactly one
 * known word. A word is never swapped for a different, similar-looking one
 * ("Preteína" is not silently turned into "Proteína"): an unknown word drops
 * the whole label. No label is better than an invented term.
 */

const FUNCTION_WORDS = [
  "a", "al", "con", "de", "del", "e", "el", "en", "entre", "la", "las", "lo", "los", "o", "para", "por", "sin", "su", "sus", "u", "un", "una", "y",
];

/** Validated academic vocabulary of the five Saber 11 areas (lowercase, exact accents). */
const ACADEMIC_WORDS = `
célula células celular celulares membrana membranas núcleo núcleos nucléolo citoplasma citosol mitocondria mitocondrias mitocondrial mitocondriales
cresta crestas matriz cloroplasto cloroplastos tilacoide tilacoides grana estroma ribosoma ribosomas retículo endoplasmático endoplásmico rugoso liso
aparato golgi lisosoma lisosomas vacuola vacuolas pared vesícula vesículas centriolo centriolos centrosoma citoesqueleto flagelo flagelos cilio cilios
cromosoma cromosomas cromátida cromátidas cromatina centrómero huso mitótico acromático gen genes adn arn arnm arnt atp adp nadh glucosa oxígeno dióxido
carbono agua proteína proteínas aminoácido aminoácidos enzima enzimas sustrato lípido lípidos glúcido carbohidrato carbohidratos nucleótido nucleótidos
base bases nitrogenada nitrogenadas adenina timina guanina citosina uracilo hélice doble cadena codón codones anticodón triplete tripletes mutación
interfase profase prometafase metafase anafase telofase citocinesis mitosis meiosis gameto gametos óvulo espermatozoide cigoto embrión feto
acrosoma cabeza cola pieza intermedia zona pelúcida corona radiada fecundación célula huevo diploide haploide
corazón aurícula aurículas ventrículo ventrículos válvula válvulas aorta arteria arterias vena venas capilar capilares cava pulmonar pulmonares pulmón pulmones
tráquea bronquio bronquios bronquiolo alvéolo alvéolos diafragma laringe faringe esófago estómago intestino delgado grueso hígado páncreas vesícula biliar
riñón riñones nefrona uréter vejiga uretra cerebro cerebelo médula espinal neurona neuronas dendrita dendritas axón mielina vaina soma sinapsis terminal terminales
hueso huesos músculo músculos tendón ligamento cartílago piel ojo retina córnea cristalino iris pupila nervio óptico oído tímpano cóclea
sangre plasma glóbulo glóbulos rojos blancos plaqueta plaquetas hemoglobina anticuerpo antígeno virus bacteria bacterias hongo hongos parásito
hoja hojas raíz raíces tallo flor flores pétalo pétalos sépalo estambre pistilo ovario polen semilla semillas fruto estoma estomas xilema floema clorofila
fotosíntesis respiración luz solar energía química cadena alimenticia trófica productor productores consumidor consumidores descomponedor descomponedores
ecosistema población comunidad hábitat nicho bioma especie especies depredador presa
átomo átomos protón protones neutrón neutrones electrón electrones órbita órbitas orbital capa capas molécula moléculas ion iones enlace enlaces covalente iónico
ácido base sal solución soluto solvente mezcla reactivo reactivos producto productos reacción catalizador ph
fuerza fuerzas peso normal fricción rozamiento tensión aplicada componente componentes vector vectores masa aceleración velocidad gravedad
plano inclinado ángulo bloque superficie resorte polea palanca fulcro carga potencia resistencia circuito batería pila bombillo bombilla interruptor cable
corriente voltaje resistencia imán polo norte sur campo magnético eléctrico onda ondas amplitud longitud frecuencia cresta valle lente espejo rayo
eje ejes origen vértice pendiente recta curva parábola función gráfica punto puntos coordenada coordenadas intersección máximo mínimo área perímetro
radio diámetro circunferencia círculo triángulo cuadrado rectángulo hipotenusa cateto catetos opuesto adyacente seno coseno tangente
río ríos mar océano cordillera montaña montañas volcán valle llanura costa isla península lago selva páramo desierto
mapa capital frontera región departamento país continente norte sur este oeste
cuadernillo hoja respuestas pupitre lápiz borrador óvalo óvalos pregunta opción opciones
congreso presidente gobierno senado cámara corte constitución ciudadano ciudadanos derecho derechos deber deberes estado poder ejecutivo legislativo judicial
liberales conservadores partido multitud tranvía balcón plaza calle palacio iglesia catedral radio
normal deformada deformado sana sano enferma enfermo dañada dañado intacta intacto mutada mutado original copia nueva nuevo vieja viejo
externa externo interna interno superior inferior anterior posterior izquierda izquierdo derecha derecho central lateral principal secundaria secundario
primaria primario madre hija hijas hijos padre entrada salida flujo inicio final antes después alto baja bajo grande pequeña pequeño
nucleico nucleicos proteico proteica celulosa enzimático enzimática genético genética genoma genotipo fenotipo alelo alelos dominante recesivo herencia evolución selección natural
vital unidad básica vida división energía átomo elemento elementos compuesto compuestos
`;

const KNOWN = new Set([...FUNCTION_WORDS, ...ACADEMIC_WORDS.split(/\s+/).filter(Boolean)]);

/** The validated academic vocabulary (for other checks, e.g. class titles). */
export const OMEGAX_ACADEMIC_WORDS: ReadonlySet<string> = KNOWN;

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * A misspelling of an academic term ("celullar", "proteinna", "mitocondira"):
 * an unknown word one or two letters away from a known one with the same
 * start. Used to REJECT, never to correct.
 */
export function looksLikeMisspelledTerm(word: string): boolean {
  const lower = word.normalize("NFC").toLocaleLowerCase("es");
  if (lower.length < 6 || KNOWN.has(lower)) return false;
  const bare = stripAccents(lower);
  for (const known of KNOWN) {
    if (known.length < 5 || stripAccents(known).slice(0, 4) !== bare.slice(0, 4)) continue;
    const distance = editDistance(bare, stripAccents(known));
    if (distance >= 1 && distance <= 2 && Math.abs(known.length - lower.length) <= 2) {
      // Regular inflections of a known word are not misspellings ("células", "celulares", "mitocondrias").
      if (/^(s|es|as|os|a|o|mente)$/.test(bare.slice(stripAccents(known).length)) && bare.startsWith(stripAccents(known))) continue;
      if (/^(s|es)$/.test(stripAccents(known).slice(bare.length)) && stripAccents(known).startsWith(bare)) continue;
      return true;
    }
  }
  return false;
}

const stripAccents = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Spanish words of a text, lowercase, accents kept. */
export function labelWords(value: string): string[] {
  return value.normalize("NFC").toLocaleLowerCase("es").match(/[a-záéíóúüñ]+/g) ?? [];
}

/** Every word the class already used in Spanish: the terms of this explanation. */
export function classVocabulary(texts: ReadonlyArray<string | undefined>): Set<string> {
  const known = new Set<string>();
  for (const text of texts) for (const word of labelWords(text ?? "")) if (word.length > 1) known.add(word);
  return known;
}

/**
 * The label as it may be drawn, or null when any word in it cannot be
 * validated. Only missing accents of a known word are restored.
 */
export function checkOmegaXLabel(label: string, classWords: ReadonlySet<string> = new Set()): string | null {
  const text = label.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!text || text.length > 40) return null;
  // Only letters, spaces and a few separators: "PDD-IX", "3x" or "R2" are not labels.
  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ ()/-]*$/.test(text)) return null;
  const tokens = text.split(/([ ()/-]+)/);
  const fixed: string[] = [];
  let words = 0;
  for (const token of tokens) {
    if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(token)) { fixed.push(token); continue; }
    words += 1;
    const lower = token.toLocaleLowerCase("es");
    if (KNOWN.has(lower) || classWords.has(lower)) { fixed.push(token); continue; }
    // Restore accents only when exactly one known word has this spelling without them.
    const bare = stripAccents(lower);
    const matches = new Set([...KNOWN, ...classWords].filter((word) => stripAccents(word) === bare));
    if (matches.size !== 1) return null;
    const [word] = [...matches];
    const upper = token === token.toLocaleUpperCase("es") && token.length > 1;
    fixed.push(upper ? word.toLocaleUpperCase("es") : token[0] === token[0].toLocaleUpperCase("es") ? word[0].toLocaleUpperCase("es") + word.slice(1) : word);
  }
  if (!words || words > 4) return null;
  return fixed.join("");
}

/** Filters (and accent-repairs) a list of labels; dropped ones are reported for the console. */
export function checkOmegaXLabels<T extends { text: string }>(labels: readonly T[], classWords: ReadonlySet<string>): { kept: T[]; dropped: string[] } {
  const kept: T[] = [];
  const dropped: string[] = [];
  for (const label of labels) {
    const checked = checkOmegaXLabel(label.text, classWords);
    if (checked) kept.push({ ...label, text: checked });
    else dropped.push(label.text);
  }
  return { kept, dropped };
}
