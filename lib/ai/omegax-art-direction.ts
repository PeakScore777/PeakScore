/**
 * OmegaX art direction: a brief compiler between "what the lesson needs" and
 * "what the image model is asked". It does not draw anything; it decides, per
 * subject, the 17 things an illustrator would ask before touching a pencil
 * (goal, type, aesthetic, setting, perspective, framing, composition,
 * protagonist, secondary elements, light, depth, palette, detail, context,
 * format, aspect) and renders them as one short English prompt.
 *
 * Rules that hold for every template:
 *  - the picture never contains text (labels, dates and captions are HTML/SVG);
 *  - only historical people with documented looks are portrayed (omegax-personajes.ts),
 *    always as an illustration; anyone living is an anonymous figure;
 *  - a historical scene is always an "illustrative reconstruction" and says so;
 *  - exact mathematics is never delegated to an image.
 */

import { subjectPaletteFor } from "./omegax-subject-palettes";

export type ArtTemplateId =
  | "historical-scene"
  | "anatomy-biology"
  | "experimental-physics"
  | "chemistry"
  | "ecosystem"
  | "character-situation"
  | "geography"
  | "contextual-english";

export type ArtBrief = {
  template: ArtTemplateId;
  /** 1 */ theme: string;
  /** 2 */ educationalGoal: string;
  /** 3 */ illustrationType: string;
  /** 4 */ aesthetic: string;
  /** 5 */ setting: string;
  /** 6 */ perspective: string;
  /** 7 */ framing: string;
  /** 8 */ composition: string;
  /** 9 */ protagonist: string;
  /** 10 */ secondaryElements: string[];
  /** 11 */ lighting: string;
  /** 12 */ depth: string;
  /** 13 */ palette: string;
  /** 14 */ detailLevel: string;
  /** 15 */ context: string;
  /** 16 */ format: "raster" | "layered-raster";
  /** 17 */ aspect: "4:3" | "3:2" | "16:9" | "1:1";
  /** Always true for history: the caption the board must show. */
  reconstruction: boolean;
  /** Layers wanted when the piece is built in several passes (each needs real alpha). */
  layers: string[];
  /** What may never appear in the picture. */
  forbidden: string[];
};

type TemplateSeed = Omit<ArtBrief, "template" | "theme" | "educationalGoal" | "setting" | "protagonist" | "secondaryElements" | "context" | "layers" | "reconstruction"> & {
  match: RegExp;
  forbidden: string[];
};

const COMMON_FORBIDDEN = [
  "text, letters, numbers, captions, signs with writing",
  "logos, watermarks, signatures",
  "photorealism, 3D render, movie-poster look",
  "duplicated, cloned or deformed figures",
  "the face of any living person",
];

export const ART_TEMPLATES: Record<ArtTemplateId, TemplateSeed> = {
  "historical-scene": {
    match: /\b(histor|guerra|bogotazo|independencia|revoluci|batalla|conquista|colonia|siglo|imperio|1[0-9]{3}|expedici[oó]n|constituyente|frente nacional)\b/i,
    illustrationType: "editorial historical illustration, wide establishing scene",
    aesthetic: "painterly editorial illustration for a history textbook: confident ink drawing under layered gouache and watercolor, period-accurate architecture, clothing and vehicles, human warmth in every figure",
    perspective: "slightly elevated three-quarter view that shows the square and the buildings around it",
    framing: "wide establishing shot with the hero landmark centered and generous breathing room at the edges",
    composition: "three clear planes: foreground figures in motion, middle ground with the main event, background with the landmark buildings and sky",
    lighting: "natural afternoon light, soft shadows; warm light where fire burns, cooler tone in smoke",
    depth: "atmospheric perspective: background buildings paler and softer, smoke and haze between planes",
    palette: "muted period palette of ochre, brick red, slate grey, sepia and soft teal with one warm accent for fire",
    detailLevel: "high: architectural ornament, varied clothing, individual gestures; a crowd of distinct people, never repeated figures",
    format: "layered-raster",
    aspect: "16:9",
    forbidden: [...COMMON_FORBIDDEN, "modern objects or anachronisms", "gore or graphic violence"],
  },
  "anatomy-biology": {
    match: /\b(c[eé]lula|celular|mitosis|meiosis|adn|dna|organelo|neurona|tejido|[oó]rgano|sistema (?:nervioso|circulatorio|digestivo|respiratorio)|cuerpo humano|coraz[oó]n|pulm[oó]n|bacteria|virus|anatom)/i,
    illustrationType: "scientific specimen plate, cutaway where internal structure matters",
    aesthetic: "clean school-manual plate by a scientific illustrator: precise ink outlines, soft gouache volume, every structure separated by color and correct in proportion",
    perspective: "orthographic front or cutaway section, no distortion",
    framing: "subject large and centered with a wide empty margin so labels can sit outside",
    composition: "one hero structure, parts arranged so each can be pointed at without crossing others",
    lighting: "even, shadowless studio light with a soft contact shadow",
    depth: "light overlap between structures to suggest volume, plain background",
    palette: "distinct hue per structure (membrane, nucleus, organelles) in friendly mid-saturation tones on pale paper white",
    detailLevel: "medium-high: textured membranes and internal folds where they teach something",
    format: "layered-raster",
    aspect: "4:3",
    forbidden: [...COMMON_FORBIDDEN, "gore", "invented organelles"],
  },
  "experimental-physics": {
    match: /\b(experimento|laboratorio|p[eé]ndulo|circuito|[oó]ptica|lente|espejo|onda|calor|presi[oó]n|plano inclinado|pol[eé]a|resorte|imán|iman|electr)/i,
    illustrationType: "experiment-setup illustration: the apparatus, shown working",
    aesthetic: "clear technical-yet-friendly illustration of real apparatus on a bench, accurate construction, soft gouache colors, thin ink outlines",
    perspective: "three-quarter view of the bench at eye level",
    framing: "apparatus fills two thirds of the frame, free space beside it for formulas",
    composition: "one apparatus, left-to-right flow of the process, moving parts visibly distinct",
    lighting: "clean laboratory light, soft shadows grounding each object",
    depth: "bench in the foreground, plain wall behind",
    palette: "neutral greys and wood tones with saturated accents on the parts that matter",
    detailLevel: "medium: correct construction, no clutter",
    format: "raster",
    aspect: "4:3",
    forbidden: [...COMMON_FORBIDDEN, "numeric readouts or dials with digits"],
  },
  chemistry: {
    match: /\b(qu[ií]mic|mol[eé]cula|[aá]tomo|at[oó]mic|reacci[oó]n|ion|enlace|tabla peri[oó]dica|soluci[oó]n|[aá]cido|base|mezcla|laboratorio de qu)/i,
    illustrationType: "chemistry process illustration: glassware, particles and what happens inside",
    aesthetic: "friendly textbook illustration with accurate glassware and clearly stylized particles, soft watercolor transparency",
    perspective: "front view, with a magnified bubble that shows the particles",
    framing: "container centered, particle close-up beside it",
    composition: "macro view and particle view side by side, same colors linking them",
    lighting: "soft translucent light through glass",
    depth: "shallow: plain background, transparent liquids with visible layers",
    palette: "one color per substance, kept consistent between macro and particle views",
    detailLevel: "medium: simple spheres for particles, correct glassware",
    format: "raster",
    aspect: "4:3",
    forbidden: [...COMMON_FORBIDDEN, "chemical formulas drawn as letters", "dangerous procedure details"],
  },
  ecosystem: {
    match: /\b(ecosistema|bioma|cadena tr[oó]fica|selva|p[aá]ramo|humedal|biodiversidad|fotos[ií]ntesis|ciclo del agua|ciclo del carbono|poblaci[oó]n|h[aá]bitat)/i,
    illustrationType: "ecosystem cross-section or panoramic habitat scene",
    aesthetic: "lush hand-painted nature illustration for a school atlas, accurate species, layered gouache and watercolor",
    perspective: "side cross-section that shows sky, canopy, ground and water together",
    framing: "full habitat visible, no cropping of key species",
    composition: "producers, consumers and decomposers each in their own band, flows readable by eye",
    lighting: "soft daylight from one side with warm and cool shadows",
    depth: "three planes with atmospheric haze",
    palette: "natural greens, earth browns, water blues, warm accents for animals",
    detailLevel: "high but orderly: species distinct, no filler",
    format: "layered-raster",
    aspect: "16:9",
    forbidden: [...COMMON_FORBIDDEN, "predation gore"],
  },
  "character-situation": {
    match: /\b(situaci[oó]n|dilema|conflicto|ciudadan|convivencia|participaci[oó]n|derechos|democracia|constituci[oó]n|norma|protesta|mediaci[oó]n|tolerancia)/i,
    illustrationType: "narrative scene with a clear everyday situation",
    aesthetic: "warm animated-storybook illustration: expressive faces, natural proportions, distinct figures, soft gouache",
    perspective: "eye-level, as if standing in the scene",
    framing: "medium-wide shot where gestures and relationships are readable",
    composition: "protagonist and counterpart in the middle ground, setting hints in the background",
    lighting: "soft natural light, friendly shadows",
    depth: "simple foreground, clear middle, soft background",
    palette: "warm, harmonious, two accent colors to separate the parties",
    detailLevel: "medium: clothing and props that explain the situation",
    format: "raster",
    aspect: "3:2",
    forbidden: [...COMMON_FORBIDDEN, "stereotyped caricatures"],
  },
  geography: {
    match: /\b(mapa|geograf|regi[oó]n|relieve|cordillera|r[ií]o|clima|territorio|latitud|hemisferio|continent|colombia|am[eé]rica|oc[eé]ano)/i,
    illustrationType: "illustrated atlas map or landscape cross-section",
    aesthetic: "hand-drawn atlas for a school textbook: fine ink for coasts, rivers and relief, soft watercolor fills, charming symbols for mountains and forests",
    perspective: "top-down map view, or side profile for relief",
    framing: "whole territory visible with a margin for labels and compass outside",
    composition: "borders, rivers and relief readable without text; main feature largest",
    lighting: "flat with gentle relief shading",
    depth: "relief suggested by hill-shading only",
    palette: "paper-white background, green lowlands, ochre highlands, blue water",
    detailLevel: "medium: simple repeated symbols, no names",
    format: "raster",
    aspect: "4:3",
    forbidden: [...COMMON_FORBIDDEN, "place names", "borders that are not real"],
  },
  "contextual-english": {
    match: /\b(ingl[eé]s|english|vocabulario|aviso|di[aá]logo|conversaci[oó]n|menu|men[uú]|anuncio|cartel)\b/i,
    illustrationType: "everyday-situation scene that gives context to a short English text",
    aesthetic: "friendly textbook illustration of a real-life place (cafe, airport, school, shop), clear and modern, soft gouache",
    perspective: "eye-level",
    framing: "medium-wide, the place identifiable at a glance",
    composition: "two characters in a clear action, props that carry the vocabulary",
    lighting: "bright indoor or daylight, soft shadows",
    depth: "foreground props, characters, simple background",
    palette: "fresh, bright, two accent colors",
    detailLevel: "medium: props recognizable, every sign, menu and screen left blank",
    format: "raster",
    aspect: "3:2",
    forbidden: [...COMMON_FORBIDDEN, "any English words in the image (the text lives on the board)"],
  },
};

/** Known scenes with their documented context (more can be added; none invents a face). */
const SCENE_PRESETS: Array<{ match: RegExp; theme: string; setting: string; protagonist: string; secondary: string[]; context: string; layers: string[] }> = [
  {
    match: /\b(bogotazo|9 de abril|1948)\b/i,
    theme: "Bogotá, 9 April 1948 (El Bogotazo)",
    setting: "Plaza de Bolívar in 1948: the neoclassical Capitolio Nacional, the Catedral Primada, the Palacio de Justicia area, stone paving, period street lamps and a tram line",
    protagonist: "the plaza itself seen from above: a dense, diverse crowd in period clothing (felt hats, ruanas, overcoats, women in long skirts) moving and gathering, no single identifiable person",
    secondary: ["a period electric tram stopped on its rails", "volumetric dark smoke rising from burning buildings on the edges", "damaged facades with broken windows", "fires with warm orange light", "scattered ruanas and hats on the ground"],
    context: "historical context: political violence after the assassination of a presidential candidate; the scene is an illustrative reconstruction, not a document",
    layers: ["background (sky and mountains)", "architecture", "crowd", "tram", "smoke", "foreground"],
  },
];

export function detectArtTemplate(text: string): ArtTemplateId {
  const value = text.normalize("NFC");
  const order: ArtTemplateId[] = ["contextual-english", "geography", "anatomy-biology", "chemistry", "experimental-physics", "ecosystem", "historical-scene", "character-situation"];
  for (const id of order) if (ART_TEMPLATES[id].match.test(value)) return id;
  return "character-situation";
}

export type ArtBriefInput = { topic: string; goal?: string; subject?: string; scene?: string; template?: ArtTemplateId };

export function compileArtBrief(input: ArtBriefInput): ArtBrief {
  const text = `${input.topic} ${input.scene ?? ""} ${input.subject ?? ""}`;
  const template = input.template ?? detectArtTemplate(text);
  const seed = ART_TEMPLATES[template];
  const preset = SCENE_PRESETS.find((item) => item.match.test(text));
  const { match: _match, ...rest } = seed;
  void _match;
  // A documented colour key (arteries red, veins blue, Entente vs Central Powers...) replaces the template's generic palette.
  const colorKey = subjectPaletteFor(text);
  return {
    ...rest,
    ...(colorKey ? { palette: colorKey.clause.replace(/^Color key:\s*/, "") } : {}),
    template,
    theme: preset?.theme ?? input.topic.trim(),
    educationalGoal: input.goal?.trim() || `help a Saber 11 student recognise and explain: ${input.topic.trim()}`,
    setting: preset?.setting ?? (input.scene?.trim() || input.topic.trim()),
    protagonist: preset?.protagonist ?? (input.scene?.trim() || input.topic.trim()),
    secondaryElements: preset?.secondary ?? [],
    context: preset?.context ?? "",
    layers: preset ? preset.layers : [],
    reconstruction: template === "historical-scene",
  };
}

/** Honest policy for portraits: never an invented face, never a grey silhouette sold as finished. */
export function portraitPolicy(documentedHistoricalPerson: boolean): { allowed: boolean; instruction: string } {
  return documentedHistoricalPerson
    ? { allowed: true, instruction: "Illustrated portrait from the documented looks, labelled as an illustration, never as a photograph." }
    : { allowed: false, instruction: "No portrait: draw anonymous figures; do not invent a likeness and do not show a placeholder as if it were the person." };
}

/** Compact English prompt (≤ maxLength) from a brief. The no-text clause is appended by the caller and never trimmed. */
export function renderArtPrompt(brief: ArtBrief, maxLength = 1_300): string {
  const parts = [
    `${brief.illustrationType}: ${brief.theme}.`,
    `Scene: ${brief.setting}.`,
    `Main subject: ${brief.protagonist}.`,
    brief.secondaryElements.length ? `Also: ${brief.secondaryElements.join("; ")}.` : "",
    `Style: ${brief.aesthetic}.`,
    `View: ${brief.perspective}; ${brief.framing}. Composition: ${brief.composition}.`,
    `Light: ${brief.lighting}. Depth: ${brief.depth}. Palette: ${brief.palette}. Detail: ${brief.detailLevel}.`,
    `Never show: ${brief.forbidden.join("; ")}.`,
  ].filter(Boolean);
  let prompt = parts.join(" ");
  // Trim the optional middle first; the subject, style and the never-show clause are the last to go.
  while (prompt.length > maxLength && parts.length > 4) {
    parts.splice(parts.length - 3, 1);
    prompt = parts.join(" ");
  }
  return prompt.length > maxLength ? prompt.slice(0, maxLength).replace(/[;,]?\s*\S*$/, "") + "." : prompt;
}

export const ART_ASPECT_SIZE: Record<ArtBrief["aspect"], { width: number; height: number }> = {
  "4:3": { width: 1024, height: 768 },
  "3:2": { width: 1024, height: 683 },
  "16:9": { width: 1024, height: 576 },
  "1:1": { width: 1024, height: 1024 },
};

/** Caption the board shows under a historical image (HTML, never painted). */
export function artCaption(brief: ArtBrief): string | null {
  return brief.reconstruction ? "Reconstrucción ilustrativa" : null;
}

/* ───────────── resolution and cost (Workers AI, FLUX.2 Klein) ───────────── */

/** Documented range for FLUX.2 Klein 4B on Workers AI: 256–1920 px per side. Nothing larger is ever requested. */
export const KLEIN_MIN_SIDE = 256;
export const KLEIN_MAX_SIDE = 1920;
/**
 * Main PC scenes: the documented limit of the long side at 4:3, the aspect the board's annotated picture
 * (anchors in % of the image, 4:3 box) is built for. A 16:9 panorama needs that component reworked first.
 */
export const ART_HERO_SIZE = { width: 1920, height: 1440 } as const;

export function clampKleinSize(width: number, height: number): { width: number; height: number } {
  const snap = (value: number) => Math.min(KLEIN_MAX_SIDE, Math.max(KLEIN_MIN_SIDE, Math.round(value / 16) * 16));
  return { width: snap(width), height: snap(height) };
}

/**
 * Neurons to RESERVE for one image. Published prices: Klein 4B 104.2 per MP
 * (1 MP minimum), Klein 9B 1363.64 for the first MP and 181.82 per extra MP,
 * 21.48 (4B) per input-reference MP. How the API rounds a partial MP is not
 * documented, so the estimate rounds UP: it errs towards spending less per day.
 * An estimate, never a measurement: measure on the real account.
 */
export function estimateImageNeurons(model: "klein4b" | "klein9b", width: number, height: number, references = 0): number {
  const mp = Math.max(1, Math.ceil((width * height) / 1_000_000));
  if (model === "klein9b") return Math.ceil(1363.64 + (mp - 1) * 181.82 + references * 181.82);
  return Math.ceil(104.2 * mp + references * 21.48);
}

/** Width and height from a PNG header (IHDR); null if the bytes are not a PNG. Used to reject images smaller than requested. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((value, index) => bytes[index] !== value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

export type ImageInfo = { mime: "image/png" | "image/jpeg" | "image/webp"; width: number; height: number };

/**
 * What a generated file really is, read from its own bytes. The provider only documents "Base64 string", not the format, and a
 * JPEG was being thrown away as "not a PNG" after paying for it. A JPEG keeps its size in the SOF segment, which can come after
 * a long EXIF or ICC block, so this needs the whole file and not its first bytes.
 */
export function imageInfo(bytes: Uint8Array): ImageInfo | null {
  const png = pngSize(bytes);
  if (png) return { mime: "image/png", ...png };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let at = 2; at + 9 < bytes.length;) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1];
      if (marker === 0xff) { at += 1; continue; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { at += 2; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { mime: "image/jpeg", width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
      if (marker === 0xda || marker === 0xd9) return null;
      at += 2 + view.getUint16(at + 2);
    }
    return null;
  }
  if (bytes.length >= 30 && tag(0) === "RIFF" && tag(8) === "WEBP") {
    const kind = tag(12), u24 = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
    if (kind === "VP8X") return { mime: "image/webp", width: u24(24) + 1, height: u24(27) + 1 };
    if (kind === "VP8 ") return { mime: "image/webp", width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    if (kind === "VP8L") { const b = view.getUint32(21, true); return { mime: "image/webp", width: (b & 0x3fff) + 1, height: ((b >>> 14) & 0x3fff) + 1 }; }
  }
  return null;
}
