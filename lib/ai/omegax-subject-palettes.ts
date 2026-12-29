/**
 * Subject colour key for OmegaX illustrations.
 *
 * An image model left alone paints a heart one shade of pink and a cell in the
 * colours of the house style. A school plate does not: arteries are red and
 * veins are blue, the nucleus is not the same colour as the mitochondrion, and
 * an Entente soldier is not dressed like a German one. This module is the
 * knowledge a scientific or historical illustrator carries in their head, as
 * data: for a topic it returns ONE short clause that the prompt appends, so
 * every structure comes out in the colour a student will meet in the exam
 * booklet.
 *
 * Rules:
 *  - matching is bilingual (the class model writes the scene in English, the
 *    student writes in Spanish) and the first, most specific entry wins;
 *  - a clause names colours for STRUCTURES, never words to paint (the picture
 *    stays wordless; labels are drawn by the board);
 *  - clauses are short (the prompt has a fixed budget) and in English;
 *  - `colors` carries the same key as hex values so SVG recipes can reuse it.
 */

export type SubjectPaletteId =
  | "plant-cell" | "animal-cell" | "bacteria" | "heart" | "blood-vessels" | "respiratory" | "digestive" | "neuron"
  | "dna" | "photosynthesis" | "flower" | "water-cycle" | "earth-layers" | "atom" | "molecule" | "circuit"
  | "ph-scale" | "light-spectrum" | "skeleton-muscle" | "ecosystem" | "eye"
  | "ww1-map" | "ww1-scene" | "ww1-trench" | "map-physical";

export type SubjectPalette = {
  id: SubjectPaletteId;
  /** Spanish and English words that put a topic here. Tested against the lower-cased text. */
  match: RegExp;
  /** One sentence for the image prompt. */
  clause: string;
  /** Same key as hex colours, for drawings made by code. */
  colors: Record<string, string>;
};

/** Order matters: the first entry that matches wins, so specific subjects come before general ones. */
export const SUBJECT_PALETTES: readonly SubjectPalette[] = [
  {
    id: "ww1-trench",
    match: /(trinchera|trench|no.?man'?s.?land|tierra de nadie|frente occidental|western front|somme|verdun)/,
    clause: "Color key: churned mud in warm browns and wet grey, dull olive-khaki British uniforms and flat steel helmets, French uniforms and helmets in pale horizon blue, German uniforms in grey-green with a round-topped steel helmet, rusty dark barbed wire, overcast pearl-grey sky, wooden duckboards in pale timber, one small accent of red poppies",
    colors: { mud: "#7a5c3e", british: "#8a8453", french: "#8fa6c0", german: "#7b8174", wire: "#4a3f38", sky: "#c9cfd3", poppy: "#c8382c" },
  },
  {
    id: "ww1-map",
    // A map of the alliances: needs both a WWI marker and a map or alliance word, in any order.
    match: /(?=[\s\S]*(?:primera guerra mundial|first world war|world war (?:i|1|one)\b|gran guerra|great war|ww1|1914|triple entente|triple alianza|potencias centrales|central powers|allied powers))(?=[\s\S]*(?:\bmapa\b|\bmap\b|alianza|alliance|entente|europa|europe|territor|potencias|powers))/,
    clause: "Color key: the Allied powers (United Kingdom, France, Russia and their friends) in soft blue, the Central Powers (Germany, Austria-Hungary, the Ottoman Empire, Bulgaria) in warm red-pink, neutral countries in pale cream-grey, seas in very light blue-grey, one small orange-red burst marking the spark in Sarajevo",
    colors: { entente: "#b9cfe6", centrales: "#e8a1a8", neutral: "#e9e6dc", sea: "#dfe8ee", spark: "#d9582b" },
  },
  {
    id: "ww1-scene",
    match: /(primera guerra mundial|first world war|world war (?:i|1|one)\b|gran guerra|great war|ww1|1914|sarajevo|archiduque|archduke|franz ferdinand|francisco fernando)/,
    clause: "Color key: muted period palette of sepia, slate-grey and olive, Austro-Hungarian dress uniforms in pale blue-grey with green feathers, an open touring car in dove-grey with brass lamps, cobblestones in warm grey, a single warm red accent for the shot and its flash",
    colors: { sepia: "#a08462", slate: "#6b7580", olive: "#7d7a4a", austro: "#aab8c8", accent: "#c8382c" },
  },
  {
    id: "plant-cell",
    match: /(c[eé]lula vegetal|plant cell|c[eé]lula de (?:una )?planta|pared celular|cell wall|cloroplasto|chloroplast)/,
    clause: "Color key: rigid cell wall in olive-green, thin membrane inside it in darker green, big central vacuole pale sky-blue, chloroplasts bright leaf-green with stacked darker discs, nucleus violet with a darker violet nucleolus, mitochondria orange, rough ER teal with dark dots, Golgi golden-yellow stacks, cytoplasm pale cream-yellow",
    colors: { wall: "#8a9a3a", membrane: "#4f7a3a", vacuole: "#bfe0ee", chloroplast: "#5fae3c", nucleus: "#8e6bbf", mitochondria: "#f08a2c", er: "#2e9d95", golgi: "#e2b93b", cytoplasm: "#fbf3d0" },
  },
  {
    id: "bacteria",
    match: /(bacteria|bacteri|procariota|prokaryot|nucleoide|nucleoid)/,
    clause: "Color key: capsule pale yellow, cell wall tan, membrane brown, cytoplasm cream, nucleoid a tangled violet loop, small plasmid rings blue, ribosomes tiny dark-red dots, flagella and pili warm grey-brown",
    colors: { capsule: "#f1e3a0", wall: "#c8a679", nucleoid: "#7c55b0", plasmid: "#3b73c4", flagella: "#8b7b6b" },
  },
  {
    id: "heart",
    match: /(coraz[oó]n|\bheart\b|aur[ií]cula|ventr[ií]culo|atrium|atria\b|ventricle|v[aá]lvula card|aorta)/,
    clause: "Color key: oxygen-rich side (left atrium, left ventricle, aorta, pulmonary veins) bright red; oxygen-poor side (right atrium, right ventricle, venae cavae, pulmonary arteries) blue; heart muscle wall deep rose-red, valves cream-white, fat and coronary vessels small red and blue branches on the surface",
    colors: { oxygenRich: "#d62f2f", oxygenPoor: "#2f63c9", muscle: "#b5404f", valve: "#f3e8d0" },
  },
  {
    id: "blood-vessels",
    match: /(arteria|artery|arteries|\bvena\b|\bvenas\b|\bvein\b|veins\b|capilar|capillar|circulaci[oó]n|circulat|sangre|\bblood\b|gl[oó]bulo|eritrocit|red blood cell|plaqueta|platelet)/,
    clause: "Color key: arteries carry oxygen-rich blood in bright red, veins carry oxygen-poor blood in blue (the only exception is the pulmonary pair: pulmonary arteries blue, pulmonary veins red), capillaries a purple-red bridge between them, red blood cells red biconcave discs, white blood cells pale cream with a purple nucleus, platelets tiny pink fragments, plasma pale straw-yellow",
    colors: { artery: "#d62f2f", vein: "#2f63c9", capillary: "#8a3f7a", rbc: "#c4262e", wbc: "#efe6d2", platelet: "#f0a5b8", plasma: "#f6e7b0" },
  },
  {
    id: "respiratory",
    match: /(pulm[oó]n|pulmones|\blung\b|\blungs\b|respiratori|respirat|alv[eé]olo|alveol|tr[aá]quea|trachea|bronquio|bronch|diafragma|diaphragm)/,
    clause: "Color key: lungs soft pink, trachea and bronchi pale blue-grey with whitish cartilage rings, alveoli tiny pink bubbles wrapped in a net of red and blue capillaries, diaphragm muscle red-brown, oxygen arrows light blue and carbon-dioxide arrows warm grey",
    colors: { lung: "#f1a4ae", airway: "#b8c8d6", diaphragm: "#a44a3a", oxygen: "#6bb6e8", co2: "#8a8680" },
  },
  {
    id: "digestive",
    match: /(digesti|digest|est[oó]mago|stomach|intestino|intestine|h[ií]gado|\bliver\b|p[aá]ncreas|pancreas|es[oó]fago|esophag|ves[ií]cula biliar|gallbladder)/,
    clause: "Color key: esophagus and stomach salmon-pink, liver deep red-brown, gallbladder green, pancreas yellow-orange, small intestine coiled peach-pink, large intestine broader and tan-brown, food bolus warm beige",
    colors: { stomach: "#eb8f86", liver: "#8a3b2f", gallbladder: "#5aa24a", pancreas: "#e8a53a", smallIntestine: "#f0b090", largeIntestine: "#b98a5f" },
  },
  {
    id: "neuron",
    match: /(neurona|neuron|ax[oó]n|axon|dendrita|dendrite|sinapsis|synapse|mielina|myelin|sistema nervioso|nervous system|cerebro|\bbrain\b)/,
    clause: "Color key: cell body and dendrites lavender-violet, nucleus deep purple, axon pale yellow, myelin sheath cream-white segments with small gaps between them, axon terminals orange, neurotransmitters tiny bright-green dots crossing the synapse, brain tissue soft pink-grey",
    colors: { soma: "#b79ad9", nucleus: "#5b3f8c", axon: "#f2e08a", myelin: "#f7f0d8", terminal: "#f08a2c", transmitter: "#4cc26b", brain: "#e7b9bf" },
  },
  {
    id: "dna",
    match: /(\badn\b|\bdna\b|doble h[eé]lice|double helix|nucle[oó]tido|nucleotide|gen[eé]tic|genetic|cromosoma|chromosome|\barn\b|\brna\b)/,
    clause: "Color key: the two sugar-phosphate backbones deep blue-teal ribbons, bases in the classic code: adenine green, thymine red, guanine yellow, cytosine blue, with A paired to T and G paired to C across the rungs; chromosomes in magenta-purple with a pale centromere",
    colors: { backbone: "#2a6f8f", adenine: "#4cae4f", thymine: "#d9453b", guanine: "#f0c23c", cytosine: "#3b7fd4", chromosome: "#a0409e" },
  },
  {
    id: "animal-cell",
    match: /(c[eé]lula animal|animal cell|c[eé]lula eucariota|eukaryot|c[eé]lula\b|\bcell\b|organelo|organelle|mitocondria|mitochondri|n[uú]cleo celular)/,
    clause: "Color key: thin membrane warm rose, cytoplasm pale peach, nucleus violet with a darker violet nucleolus and a double envelope, mitochondria orange-red with inner folds, rough ER teal with small dark-red dots, Golgi stacks golden-yellow, lysosomes green, centrioles dark blue, vesicles light blue",
    colors: { membrane: "#e58b95", cytoplasm: "#fde6d2", nucleus: "#8e6bbf", nucleolus: "#5b3f8c", mitochondria: "#e8643a", er: "#2e9d95", golgi: "#e2b93b", lysosome: "#58a85a", centriole: "#2f4f9d", vesicle: "#a9d3ee" },
  },
  {
    id: "photosynthesis",
    match: /(fotos[ií]ntesis|photosynth|clorofila|chlorophyll|estoma|stomata|\bhoja\b|\bleaf\b|\bleaves\b)/,
    clause: "Color key: leaf and stem fresh green with a lighter green midrib, roots warm brown in dark soil, sunlight warm gold rays, water droplets and the upward water path blue, carbon dioxide arrows warm grey, oxygen arrows light sky-blue, glucose orange hexagon",
    colors: { leaf: "#4fae4a", root: "#8a5f3a", sun: "#f5c542", water: "#3f8fd6", co2: "#8a8680", oxygen: "#7cc4ee", glucose: "#f08a2c" },
  },
  {
    id: "flower",
    match: /(\bflor\b|\bflores\b|\bflower\b|polinizaci|pollinat|p[eé]talo|petal|estambre|stamen|pistilo|pistil)/,
    clause: "Color key: petals vivid pink or violet, sepals and stem green, stamens with golden-yellow anthers and pollen, pistil pale green with a sticky cream stigma, ovary light green, bees warm yellow and dark brown stripes",
    colors: { petal: "#e56fa8", green: "#4fae4a", anther: "#f2c230", stigma: "#f6efc8" },
  },
  {
    id: "water-cycle",
    match: /(ciclo del agua|water cycle|evaporaci|evaporat|precipitaci|precipitat|condensaci|condensat|hidrolog)/,
    clause: "Color key: sun warm yellow-orange, ocean deep blue fading to turquoise at the shore, rising vapor as pale blue wavy arrows, clouds white-grey, rain and runoff mid blue, snow caps white, groundwater blue under brown soil, vegetation green",
    colors: { sun: "#f5a623", ocean: "#1f5fa8", vapor: "#a9d3ee", cloud: "#e3e8ee", rain: "#4a86c8", soil: "#8a6a4a", plants: "#4fae4a" },
  },
  {
    id: "earth-layers",
    match: /(capas de la tierra|earth'?s layers|layers of the earth|corteza terrestre|earth'?s crust|manto terrestre|earth'?s mantle|n[uú]cleo (?:interno|externo)|outer core|inner core|volc[aá]n|volcano|tect[oó]nic|magma|lava)/,
    clause: "Color key: crust thin brown-grey, mantle orange, outer core bright yellow-orange liquid, inner core pale yellow-white, magma and lava glowing red-orange, ash cloud dark grey, volcano slopes brown with green foothills",
    colors: { crust: "#7a6a5a", mantle: "#e8782f", outerCore: "#f5b82e", innerCore: "#fbefb0", magma: "#e8452a" },
  },
  {
    id: "molecule",
    match: /(mol[eé]cula|molecule|enlace (?:qu[ií]mico|covalente|i[oó]nico)|chemical bond|covalent|ionic bond|agua h2o|h2o|co2|di[oó]xido de carbono|metano|methane|amon[ií]aco|ammonia)/,
    clause: "Color key: the standard molecular-model colors: hydrogen white, carbon dark grey, oxygen red, nitrogen blue, sulfur yellow, chlorine green, phosphorus orange, sodium violet, with plain grey sticks for bonds",
    colors: { hydrogen: "#f4f4f4", carbon: "#3b3b3b", oxygen: "#d9302c", nitrogen: "#2f5fc4", sulfur: "#f0d03a", chlorine: "#3fb04a", phosphorus: "#f08a2c", sodium: "#8a5fc4" },
  },
  {
    id: "atom",
    match: /([aá]tomo|\batom\b|atomic|at[oó]mic|prot[oó]n|\bproton\b|neutr[oó]n|neutron|electr[oó]n|electron|modelo de bohr|bohr)/,
    clause: "Color key: protons red, neutrons grey, electrons small bright blue, nucleus a tight cluster at the center, electron shells thin pale-grey rings, energy jumps shown as a small yellow spark",
    colors: { proton: "#d9302c", neutron: "#8a8a8a", electron: "#2f8fe8", shell: "#c9ccd1", spark: "#f5d03a" },
  },
  {
    id: "circuit",
    match: /(circuito|circuit|bater[ií]a|battery|resistencia el[eé]ctrica|resistor|bombillo|bombilla|light bulb|corriente el[eé]ctrica|electric current|voltaje|voltage)/,
    clause: "Color key: wires dark grey, battery with a red positive end and a blue-black negative end, current arrows orange, resistor tan with colored bands, bulb warm yellow when lit with a soft glow, switch silver",
    colors: { wire: "#4a4a52", positive: "#d9302c", negative: "#2b3a67", current: "#f08a2c", bulb: "#f7d44a" },
  },
  {
    id: "ph-scale",
    match: /(\bph\b|escala de ph|ph scale|[aá]cido\b|\bacids?\b|alcalin|indicador universal|universal indicator|neutralizaci|base fuerte|base d[eé]bil|strong base|weak base)/,
    clause: "Color key: the universal-indicator scale from acid to base: strong acid red, acid orange, weak acid yellow, neutral green, weak base blue-green and blue, strong base violet-purple",
    colors: { strongAcid: "#d9302c", acid: "#f08a2c", weakAcid: "#f2d33a", neutral: "#4fae4a", base: "#3b7fd4", strongBase: "#7a46b8" },
  },
  {
    id: "light-spectrum",
    match: /(espectro|spectrum|prisma|prism|arco ?[ií]ris|rainbow|refracci|refract|luz blanca|white light|dispersi[oó]n de la luz)/,
    clause: "Color key: white light entering a clear glass prism and fanning out in the true spectrum order red, orange, yellow, green, blue, indigo, violet, with the rays kept straight and thin",
    colors: { red: "#e53935", orange: "#fb8c00", yellow: "#fdd835", green: "#43a047", blue: "#1e88e5", indigo: "#3949ab", violet: "#8e24aa" },
  },
  {
    id: "skeleton-muscle",
    match: /(esqueleto|skeleton|\bhueso\b|\bhuesos\b|\bbone\b|bones\b|m[uú]sculo|muscle|tend[oó]n|tendon|articulaci[oó]n|cart[ií]lago|cartilage)/,
    clause: "Color key: bones ivory-cream with a slightly darker marrow cavity, cartilage pale blue-grey, muscles red-pink with visible fibre lines, tendons and ligaments white-silver, joint capsule pale yellow",
    colors: { bone: "#efe6cf", cartilage: "#b8c8d6", muscle: "#c4424a", tendon: "#f3f1ec" },
  },
  {
    id: "eye",
    match: /(\bojo\b|\bojos\b|\beye\b|retina|c[oó]rnea|cornea|iris\b|cristalino|nervio [oó]ptico|optic nerve)/,
    clause: "Color key: sclera white, cornea clear with a soft shine, iris blue or brown, pupil black, lens pale transparent yellow, retina pink-red, optic nerve cream-yellow, vitreous humor clear pale blue",
    colors: { sclera: "#f6f3ee", iris: "#3b7fd4", retina: "#e8727a", nerve: "#f2e2a0" },
  },
  {
    id: "ecosystem",
    match: /(cadena tr[oó]fica|food chain|food web|red tr[oó]fica|descomponedor|decomposer|ecosistema|ecosystem)/,
    clause: "Color key: producers green, herbivores warm brown and tan, carnivores deeper orange-brown, decomposers (fungi, worms) soft purple and beige, energy-flow arrows golden yellow, sun warm yellow, water blue, soil dark brown",
    colors: { producer: "#4fae4a", herbivore: "#c49a6c", carnivore: "#b8652f", decomposer: "#a98bc0", energy: "#f2c230" },
  },
  {
    id: "map-physical",
    match: /(\bmapa\b|\bmap\b|relieve|relief|cordillera|mountain range|geograf|geograph|continente|\bcontinent\b|regi[oó]n natural)/,
    clause: "Color key: seas blue (deeper blue offshore, pale turquoise near the coast), lowlands and plains green, highlands ochre and tan, high mountains warm brown with white peaks, deserts sand yellow, rainforest dark green, rivers thin bright blue, borders thin dark dashes",
    colors: { sea: "#6fa8dc", lowland: "#9ccf8a", highland: "#d8b56a", mountain: "#9a7452", desert: "#ecd58a", forest: "#2f7d44", river: "#2f8fe8" },
  },
] as const;

/** The palette for a topic, scene or request, or null when no subject has a documented colour key. */
export function subjectPaletteFor(text: string): SubjectPalette | null {
  const value = text.normalize("NFC").toLowerCase();
  for (const palette of SUBJECT_PALETTES) if (palette.match.test(value)) return palette;
  return null;
}

/** The sentence the prompt appends, or "" when the subject has no key. */
export function subjectPaletteClause(text: string): string {
  const palette = subjectPaletteFor(text);
  return palette ? palette.clause.replace(/[.\s]+$/, "") + "." : "";
}
