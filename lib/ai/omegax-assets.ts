import { ART_KEYS, ART_LAYERS, ART_META, type ArtKey as AnyArtKey } from "@/lib/ai/omegax-art";

type ArtKey = Exclude<AnyArtKey, "drawing">;
/**
 * Asset catalogue and quality gate (OmegaX Visual Engine 2.0, phase 8).
 *
 * Every illustration the board can show has ONE record here: who made it, where it came from, under which licence (per
 * asset, never per library), what it is made of, which parts are interactive and where they are. The tests refuse an
 * asset that lacks provenance, an unknown licence, a raster that was stretched past its source, or an anchor outside
 * the picture. Nothing is "approved" because it loaded: `review` says who looked at it and how.
 */
export type AssetFormat = "svg-live" | "svg-painted" | "svg-procedural" | "raster" | "raster-layered";
/** in-review: used in class, but the four-screen review and a teacher's signature are still missing. */
export type AssetStatus = "in-review" | "approved" | "fallback" | "fixture";
export type AssetLicense = "CC BY 4.0" | "CC BY 3.0" | "CC0" | "Propia (OmegaX)";
/** The only licences accepted without a conversation: a new one needs a row in docs/OMEGAX-ILLUSTRATION-PROVENANCE.md first. */
export const ACCEPTED_LICENSES: readonly AssetLicense[] = ["CC BY 4.0", "CC BY 3.0", "CC0", "Propia (OmegaX)"];

export type AssetReview = {
  /** How the picture was inspected (screenshots at four sizes) and what was checked automatically. */
  artistic: string;
  /** Scientific / historical correctness: what was checked and by whom. `expert: false` = no teacher or specialist has signed it yet. */
  scientific: { checked: string; expert: boolean } | null;
};

export type RasterVariant = { width: number; height: number; format: "webp" | "png" | "avif"; src: string };
export type RasterLayer = { id: string; /** `data-part` tokens this layer carries. */ parts: string[]; variants: RasterVariant[] };
/** A curated painted picture that replaces the vector markup of an existing art key (same ids, labels, regions and layers). */
export type RasterArt = {
  /** The whole picture in its original size: always viewable on its own. */
  composite: RasterVariant[];
  /** Full-canvas transparent slices (same size as the composite) for pointing, building and animating parts. */
  layers: RasterLayer[];
  /** Pixel size of the source file the variants came from: no variant may be wider. */
  source: { width: number; height: number };
};

export type AssetRecord = {
  id: string;
  subject: "ciencias" | "sociales" | "matematicas" | "lectura" | "ingles";
  topic: string;
  resourceType: "ilustracion-cientifica" | "escena-ilustrada" | "proceso-animado";
  format: AssetFormat;
  status: AssetStatus;
  /** Intrinsic size in the picture's own units (vector: the viewBox; raster: pixels of the source). */
  width: number;
  height: number;
  author: string;
  source: string;
  license: AssetLicense;
  attribution: string | null;
  addedAt: string;
  version: number;
  description: string;
  /** `data-part` ids that can be pointed, dimmed, zoomed or revealed. */
  interactive: string[];
  /** Normalised anchors (0..1 of the picture): they keep pointing at the right structure at any size. */
  anchors: Record<string, [number, number]>;
  animationStates: string[];
  review: AssetReview;
  /** Why this is not final art (fallback / fixture). */
  limitation?: string;
};

type Owner = Pick<AssetRecord, "subject" | "topic" | "resourceType" | "format" | "status" | "author" | "source" | "license" | "addedAt" | "version" | "description" | "review" | "animationStates"> & { limitation?: string };
const HAND = { format: "svg-live" as const, status: "in-review" as const, author: "OmegaX (dibujo original calculado)", license: "Propia (OmegaX)" as AssetLicense, addedAt: "2026-12-27", version: 1, limitation: "Falta la firma de un docente o especialista." };
/** Only what has really been done to it. */
const CHECKED = "Validador geométrico (contención, anclas, uniones, lienzo). Capturas de la clase con guion simulado miradas por Claude el 27/12/2026: célula animal, mitosis, circuito, Bogotazo y trinchera en 1918×1032, 1366×768, 820×1180 y 390×844; las demás solo en 1366×768.";
const CHECKED_28 = "Validador geométrico. Capturas de la clase con guion simulado miradas por Claude el 28/12/2026.";
const built = (rule: string) => ({ checked: "Criterio de construcción, sin revisión de especialista: " + rule + ".", expert: false });
const OWNERS: Record<ArtKey, Owner> = {
  "animal-cell": { ...HAND, subject: "ciencias", topic: "Célula animal", resourceType: "ilustracion-cientifica", source: "lib/ai/drawing/scenes/cell.ts", description: "Célula eucariota animal: membrana, citoplasma, núcleo con poros, nucléolo, retículos, Golgi, mitocondrias, lisosomas, ribosomas y centríolos.", animationStates: [], review: { artistic: CHECKED, scientific: built("cada orgánulo dentro de la célula y el nucléolo dentro del núcleo") } },
  "plant-cell": { ...HAND, subject: "ciencias", topic: "Célula vegetal", resourceType: "ilustracion-cientifica", source: "lib/ai/drawing/scenes/cell.ts", description: "Célula vegetal con pared, vacuola central, cloroplastos con granas, núcleo y orgánulos.", animationStates: [], review: { artistic: CHECKED, scientific: built("pared, vacuola central y cloroplastos solo en esta pieza; sin centríolos") } },
  "neuron": { ...HAND, subject: "ciencias", topic: "La neurona", resourceType: "ilustracion-cientifica", source: "lib/ai/drawing/scenes/neuron.ts", description: "Neurona con dendritas ramificadas, soma, cono axónico, mielina, nodos de Ranvier y terminales.", animationStates: [], review: { artistic: CHECKED, scientific: built("impulso del soma a los terminales") } },
  "mitochondria": { ...HAND, subject: "ciencias", topic: "La mitocondria", resourceType: "ilustracion-cientifica", source: "lib/ai/drawing/scenes/cell.ts", description: "Mitocondria con membrana externa, membrana interna plegada en crestas, matriz, ADN circular y ribosomas.", animationStates: [], review: { artistic: CHECKED, scientific: built("crestas como pliegues continuos de la membrana interna; ADN y ribosomas en la matriz") } },
  "mitosis": { ...HAND, subject: "ciencias", topic: "Mitosis y citocinesis", resourceType: "proceso-animado", source: "lib/ai/drawing/scenes/mitosis.ts", description: "Una sola célula de la interfase a la citocinesis, animal o vegetal, con seis cromosomas que conservan su identidad.", animationStates: ["interfase", "profase", "prometafase", "metafase", "anafase", "telofase", "citocinesis"], review: { artistic: CHECKED, scientific: built("orden de las etapas, unión de los cinetocoros, separación de cromátidas, surco en la animal y placa en la vegetal") } },
  "circuit": { ...HAND, subject: "ciencias", topic: "Circuito en serie", resourceType: "proceso-animado", source: "lib/ai/drawing/scenes/circuit.ts", description: "Pila, conductores, interruptor de cuchilla, resistencia con código de colores y bombillo.", animationStates: ["abierto", "cerrado"], review: { artistic: CHECKED, scientific: built("corriente convencional del + al − por fuera de la pila, electrones al contrario, nada circula si está abierto") } },
  "bogota-1948": { ...HAND, subject: "sociales", topic: "El Bogotazo (9 de abril de 1948)", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/bogota.ts", description: "Plaza de Bolívar en perspectiva: Catedral Primada, Capitolio, cerros, tranvía en llamas, edificios incendiados y multitud.", animationStates: [], review: { artistic: CHECKED, scientific: built("Catedral y cerros al oriente, Capitolio al sur. Fachadas simplificadas; el lugar del tranvía, los incendios y las personas es ilustrativo") } },
  heart: { ...HAND, addedAt: "2026-12-28", subject: "ciencias", topic: "El corazón", resourceType: "ilustracion-cientifica", source: "lib/ai/drawing/scenes/heart.ts", description: "Corazón humano en corte frontal: cavidades, tabique, válvulas, grandes vasos y recorrido de la sangre.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("derecha del paciente a la izquierda del dibujo; pared izquierda más gruesa; aorta por detrás del tronco pulmonar; arteria pulmonar con sangre poco oxigenada. Azul y rojo son una convención") } },
  "sarajevo-1914": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "El atentado de Sarajevo", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/wwi.ts", description: "Esquina del muelle Appel antes del atentado: automóvil descubierto, pareja imperial, público, Puente Latino y ciudad.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("28 de junio de 1914, automóvil descubierto, Puente Latino. La fachada, el público y las posiciones son ilustrativos; el disparo no se muestra") } },
  "dominoes-1914": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "La cadena de declaraciones de 1914", resourceType: "proceso-animado", source: "lib/ai/drawing/scenes/wwi.ts", description: "Siete fichas de dominó que caen en el orden de los hechos de 1914.", animationStates: ["en pie", "sarajevo", "austria-serbia", "rusia", "alemania", "francia", "belgica", "reino-unido"], review: { artistic: CHECKED_28, scientific: built("orden y fechas entre el 28 de junio y el 4 de agosto de 1914; es una metáfora, no una causalidad inevitable") } },
  "trench-section": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "Sistema de trincheras", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/wwi.ts", description: "Corte del terreno: tierra de nadie, alambre, parapeto, primera línea, comunicación, refugio y segunda línea.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("función y orden de las líneas; distancias muy comprimidas para que quepan en un dibujo") } },
  "gaitan-1948": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "Jorge Eliécer Gaitán", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/bogotazo.ts", description: "Gaitán en un balcón ante sus seguidores, con el puño en alto (retrato ilustrado, dibujado a mano en scripts/ilustraciones/a-mano), con micrófono y banderas rojas liberales.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("no se dibuja su rostro; no corresponde a un discurso concreto") } },
  "septima-1948": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "La carrera Séptima el 9 de abril", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/bogotazo.ts", description: "La Séptima con tranvía en llamas, edificios incendiados, humo y gente vista de espaldas.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("tranvías, incendios y protesta documentados; fachadas y posiciones ilustrativas") } },
  "bogota-after-1948": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "Bogotá después del 9 de abril", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/bogotazo.ts", description: "Calle con fachadas quemadas, escombros, rieles y habitantes.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("destrucción del centro documentada; la calle dibujada no es una cuadra concreta") } },
  "armistice-1918": { ...HAND, addedAt: "2026-12-28", subject: "sociales", topic: "Consecuencias de la Primera Guerra Mundial", resourceType: "escena-ilustrada", source: "scripts/arte3d/lam_armisticio.py", description: "Campo que vuelve a crecer entre cráteres, cruces sin nombre, iglesia en ruinas y una familia que regresa.", animationStates: [], review: { artistic: CHECKED_28, scientific: built("cementerios, pueblos destruidos y amapolas documentados; el lugar y las personas son representativos") } },
  "trench-1916": { ...HAND, subject: "sociales", topic: "La guerra de trincheras", resourceType: "escena-ilustrada", source: "lib/ai/drawing/scenes/trench.ts", description: "Trinchera de primera línea hacia 1916: parapeto de sacos, alambre, escalón de tiro, tablas, refugio y soldados.", animationStates: [], review: { artistic: CHECKED, scientific: built("partes de una trinchera de fuego del frente occidental; personas sin identidad") } },
};

/** Normalised anchor of every labelled part: x / width, y / height. */
export function normalizedAnchors(key: ArtKey): Record<string, [number, number]> {
  const meta = ART_META[key];
  const out: Record<string, [number, number]> = {};
  for (const label of meta.labels) out[label.part] = [Math.round((label.anchor[0] / meta.w) * 10_000) / 10_000, Math.round((label.anchor[1] / meta.h) * 10_000) / 10_000];
  return out;
}

export function assetFor(key: ArtKey): AssetRecord {
  const meta = ART_META[key];
  const owner = OWNERS[key];
  return {
    id: key, ...owner, width: meta.w, height: meta.h,
    attribution: meta.credit,
    interactive: [...new Set(ART_LAYERS[key].flatMap((layer) => layer.parts))],
    anchors: normalizedAnchors(key),
  };
}
export const ASSET_KEYS: ArtKey[] = [...ART_KEYS];
export const ASSETS: AssetRecord[] = ASSET_KEYS.map(assetFor);

/** Everything wrong with a record, in words (empty = it passes the gate). */
export function validateAsset(asset: AssetRecord, raster?: RasterArt): string[] {
  const problems: string[] = [];
  const need = (ok: unknown, message: string) => { if (!ok) problems.push(asset.id + ": " + message); };
  need(asset.id && /^[a-z0-9-]+$/.test(asset.id), "id inválido");
  for (const field of ["topic", "author", "source", "description", "addedAt"] as const) need(String(asset[field] ?? "").trim(), "falta " + field);
  need(ACCEPTED_LICENSES.includes(asset.license), "licencia no aceptada: " + asset.license);
  need(/^\d{4}-\d{2}-\d{2}$/.test(asset.addedAt), "fecha de incorporación inválida");
  need(Number.isInteger(asset.version) && asset.version >= 1, "versión inválida");
  need(asset.width > 0 && asset.height > 0, "sin resolución");
  need(asset.interactive.length > 0, "sin componentes interactivos");
  need(Object.keys(asset.anchors).length > 0, "sin puntos de anclaje");
  need(asset.review.artistic.trim(), "sin revisión artística");
  if (asset.subject === "ciencias" || asset.subject === "sociales") need(asset.review.scientific?.checked, "sin validación científica/histórica");
  if (asset.license.startsWith("CC BY")) need(asset.attribution && /CC BY/.test(asset.attribution) || asset.attribution === null && asset.license === "Propia (OmegaX)", "una licencia CC BY exige atribución visible");
  if (asset.license === "Propia (OmegaX)") need(!asset.attribution || /OmegaX/.test(asset.attribution), "atribución de obra propia incoherente");
  if (asset.status !== "approved") need(asset.limitation, "un activo no aprobado debe decir su limitación");
  for (const [part, [x, y]] of Object.entries(asset.anchors)) need(x >= 0 && x <= 1 && y >= 0 && y <= 1, `ancla «${part}» fuera de la ilustración (${x}, ${y})`);
  const layerParts = new Set(ART_LAYERS[asset.id as ArtKey]?.flatMap((layer) => layer.parts) ?? []);
  for (const part of Object.keys(asset.anchors)) need(layerParts.has(part) || [...layerParts].some((token) => part.startsWith(token)) || layerParts.size === 0, `ancla «${part}» sin capa que la introduzca`);
  if (raster) problems.push(...validateRaster(asset, raster));
  else need(asset.format === "svg-live" || asset.format === "svg-painted" || asset.format === "svg-procedural", "formato raster sin archivos");
  return problems;
}

/** The raster half of the gate: explicit sizes, no upscaling, a lossless-or-universal fallback, layers on the same canvas. */
export function validateRaster(asset: AssetRecord, raster: RasterArt): string[] {
  const problems: string[] = [];
  const need = (ok: unknown, message: string) => { if (!ok) problems.push(asset.id + ": " + message); };
  const aspect = asset.width / asset.height;
  const check = (variants: RasterVariant[], what: string) => {
    need(variants.length > 0, what + " sin variantes");
    need(variants.some((variant) => variant.format === "webp" || variant.format === "avif"), what + " sin variante moderna (WebP/AVIF)");
    need(variants.some((variant) => variant.format === "png"), what + " sin respaldo PNG");
    for (const variant of variants) {
      need(variant.width > 0 && variant.height > 0, what + " variante sin dimensiones explícitas");
      need(Math.abs(variant.width / variant.height - aspect) / aspect < 0.01, what + ` variante ${variant.width}×${variant.height} no conserva la proporción`);
      need(variant.width <= raster.source.width, what + ` variante ${variant.width}px más ancha que su original (${raster.source.width}px): estirada`);
      need(/^\/omegax-art\//.test(variant.src), what + " ruta fuera de /omegax-art/");
    }
  };
  check(raster.composite, "composite");
  for (const layer of raster.layers) { check(layer.variants, "capa " + layer.id); need(layer.parts.length > 0, "capa " + layer.id + " sin partes"); }
  need(raster.source.width >= 1600, "original demasiado pequeño para un tablero de 1918 px (mínimo 1600 px de ancho)");
  return problems;
}

/** The smallest variant that is at least `needPx` wide (device pixels), else the largest; modern format first. */
export function pickVariant(variants: readonly RasterVariant[], needPx: number): RasterVariant {
  const rank = (variant: RasterVariant) => (variant.format === "png" ? 1 : 0);
  const sorted = [...variants].sort((a, b) => rank(a) - rank(b) || a.width - b.width);
  const modern = sorted.filter((variant) => variant.format !== "png");
  const pool = modern.length ? modern : sorted;
  return pool.find((variant) => variant.width >= needPx) ?? pool[pool.length - 1];
}
