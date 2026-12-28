/**
 * Illustrated art for OmegaX diagrams (5 reference pieces).
 *
 * The pieces are real illustrations, not geometry written in code: the three
 * cells and the neuron are adapted from SwissBioPics (CC BY 4.0, every organelle
 * is its own group), the mitochondrion from Servier Medical Art (CC BY 3.0) and
 * the metaphase is an original OmegaX drawing. Each one is recoloured to the
 * OmegaX palette and every structure carries `data-part`, so the engine can
 * point at it, dim the rest, label it and animate it by id.
 * Provenance and licence checks: docs/OMEGAX-ILLUSTRATION-PROVENANCE.md.
 * The markup lives in omegax-art-markup.ts (generated, loaded only by the renderer).
 */
export type ArtKey = "animal-cell" | "plant-cell" | "mitochondria" | "neuron" | "metaphase" | "bogota-1948";
export type ArtLabel = { part: string; text: string; long: string; anchor: [number, number]; /** Forced side of the label column (otherwise the side its anchor is on). */ side?: "left" | "right" };
export type ArtMeta = { w: number; h: number; title: string; credit: string | null; labels: ArtLabel[] };

export const ART_META: Record<ArtKey, ArtMeta> = {"animal-cell": {"w": 1050, "h": 775, "title": "Célula animal", "credit": "Adaptada de SwissBioPics (Philippe Le Mercier, SIB Instituto Suizo de Bioinformática), CC BY 4.0. Recoloreada y recortada por OmegaX.", "labels": [{"part": "membrana", "text": "Membrana plasmática", "anchor": [583, 740], "long": "Membrana plasmática"}, {"part": "citoplasma", "text": "Citoplasma", "anchor": [770, 595], "long": "Citoplasma"}, {"part": "nucleo", "text": "Núcleo", "anchor": [520, 530], "long": "Núcleo"}, {"part": "nucleolo", "text": "Nucléolo", "anchor": [497, 438], "long": "Nucléolo"}, {"part": "reticulo-rugoso", "text": "Retículo rugoso", "anchor": [639, 502], "long": "Retículo endoplasmático rugoso"}, {"part": "reticulo-liso", "text": "Retículo liso", "anchor": [570, 344], "long": "Retículo endoplasmático liso"}, {"part": "golgi", "text": "Aparato de Golgi", "anchor": [652, 259], "long": "Aparato de Golgi"}, {"part": "mitocondria", "text": "Mitocondria", "anchor": [525, 665], "long": "Mitocondria"}, {"part": "ribosomas", "text": "Ribosomas", "anchor": [640, 610], "long": "Ribosomas"}, {"part": "lisosoma", "text": "Lisosoma", "anchor": [433, 243], "long": "Lisosoma"}]}, "plant-cell": {"w": 775, "h": 575, "title": "Célula vegetal", "credit": "Adaptada de SwissBioPics (Philippe Le Mercier, SIB Instituto Suizo de Bioinformática), CC BY 4.0. Recoloreada y recortada por OmegaX.", "labels": [{"part": "pared", "text": "Pared celular", "anchor": [723, 352], "long": "Pared celular"}, {"part": "membrana", "text": "Membrana plasmática", "anchor": [699, 382], "long": "Membrana plasmática"}, {"part": "citoplasma", "text": "Citoplasma", "anchor": [668, 179], "long": "Citoplasma"}, {"part": "vacuola", "text": "Vacuola central", "anchor": [274, 310], "long": "Vacuola central"}, {"part": "cloroplasto", "text": "Cloroplasto", "anchor": [221, 152], "long": "Cloroplasto"}, {"part": "nucleo", "text": "Núcleo", "anchor": [596, 268], "long": "Núcleo"}, {"part": "nucleolo", "text": "Nucléolo", "anchor": [575, 292], "long": "Nucléolo"}, {"part": "mitocondria", "text": "Mitocondria", "anchor": [298, 95], "long": "Mitocondria"}, {"part": "reticulo-rugoso", "text": "Retículo rugoso", "anchor": [545, 210], "long": "Retículo endoplasmático"}, {"part": "golgi", "text": "Aparato de Golgi", "anchor": [537, 149], "long": "Aparato de Golgi"}]}, "neuron": {"w": 1190, "h": 760, "title": "La neurona", "credit": "Adaptada de SwissBioPics (Philippe Le Mercier, SIB Instituto Suizo de Bioinformática), CC BY 4.0. Recoloreada, recortada y con flecha de impulso añadida por OmegaX.", "labels": [{"part": "dendritas", "text": "Dendritas", "anchor": [137, 87], "long": "Dendritas", "side": "left"}, {"part": "soma", "text": "Soma", "anchor": [188, 275], "long": "Soma (cuerpo celular)", "side": "left"}, {"part": "nucleo", "text": "Núcleo", "anchor": [291, 359], "long": "Núcleo", "side": "left"}, {"part": "glia", "text": "Célula de Schwann", "anchor": [655, 265], "long": "Célula de Schwann (forma la mielina)", "side": "right"}, {"part": "terminales", "text": "Terminales sinápticas", "anchor": [1112, 362], "long": "Terminales sinápticas", "side": "right"}, {"part": "axon", "text": "Axón", "anchor": [998, 388], "long": "Axón", "side": "right"}, {"part": "mielina", "text": "Vaina de mielina", "anchor": [723, 392], "long": "Vaina de mielina", "side": "right"}, {"part": "nodo-ranvier", "text": "Nodo de Ranvier", "anchor": [611, 396], "long": "Nodo de Ranvier", "side": "right"}, {"part": "cono-axonico", "text": "Cono axónico", "anchor": [513, 398], "long": "Cono axónico", "side": "right"}, {"part": "impulso", "text": "Dirección del impulso", "anchor": [760, 531], "long": "Dirección del impulso nervioso", "side": "right"}]}, "mitochondria": {"w": 258, "h": 130, "title": "La mitocondria", "credit": "Adaptada de Servier Medical Art (smart.servier.com), CC BY 3.0. Recoloreada, con ADN y ribosomas añadidos por OmegaX.", "labels": [{"part": "membrana-externa", "text": "Membrana externa", "anchor": [126.5, 6.3], "long": "Membrana externa"}, {"part": "espacio-intermembranoso", "text": "Espacio entre membranas", "anchor": [54, 112], "long": "Espacio intermembranoso (entre las dos membranas)"}, {"part": "membrana-interna", "text": "Membrana interna", "anchor": [17.7, 63], "long": "Membrana interna"}, {"part": "crestas", "text": "Crestas", "anchor": [118, 62], "long": "Crestas mitocondriales"}, {"part": "matriz", "text": "Matriz", "anchor": [232, 52], "long": "Matriz"}, {"part": "adn-mitocondrial", "text": "ADN mitocondrial", "anchor": [119, 31], "long": "ADN mitocondrial"}, {"part": "ribosomas", "text": "Ribosomas", "anchor": [146, 30], "long": "Ribosomas"}]}, "metaphase": {"w": 1000, "h": 680, "title": "Metafase", "credit": null, "labels": [{"part": "membrana", "text": "Membrana celular", "anchor": [36, 340], "long": "Membrana celular", "side": "left"}, {"part": "cromosomas", "text": "Cromosomas duplicados", "anchor": [484, 100], "long": "Cromosomas duplicados", "side": "right"}, {"part": "cromatidas", "text": "Cromátidas hermanas", "anchor": [516, 408], "long": "Cromátidas hermanas", "side": "right"}, {"part": "centromero", "text": "Centrómero", "anchor": [505, 205], "long": "Centrómero", "side": "right"}, {"part": "cinetocoros", "text": "Cinetocoros", "anchor": [467, 475], "long": "Cinetocoros", "side": "left"}, {"part": "huso", "text": "Microtúbulos del huso", "anchor": [340, 278], "long": "Microtúbulos del huso", "side": "left"}, {"part": "centrosomas", "text": "Centrosoma", "anchor": [150, 300], "long": "Centrosoma", "side": "left"}, {"part": "centriolos", "text": "Centriolos", "anchor": [141, 360], "long": "Centriolos", "side": "left"}, {"part": "placa", "text": "Placa metafásica", "anchor": [500, 612], "long": "Placa metafásica", "side": "right"}]}, "bogota-1948": {"w": 1000, "h": 620, "title": "El Bogotazo, 9 de abril de 1948", "credit": "Reconstrucción ilustrativa original de OmegaX: no es una fotografía ni un retrato fiel, y no muestra a personas reales.", "labels": [{"part": "capitolio", "text": "Capitolio Nacional", "long": "Capitolio Nacional, en la Plaza de Bolívar", "anchor": [330, 300], "side": "left"}, {"part": "tranvia", "text": "Tranvía", "long": "Tranvía: varios ardieron el 9 de abril", "anchor": [130, 415], "side": "left"}, {"part": "multitud", "text": "Multitud", "long": "La multitud reaccionó con protestas", "anchor": [60, 540], "side": "left"}, {"part": "hito-conferencia", "text": "30 mar 1948", "long": "30 mar 1948: IX Conferencia Panamericana", "anchor": [150, 604], "side": "left"}, {"part": "hito-asesinato", "text": "9 abr 1948", "long": "9 abr 1948: asesinato de Gaitán", "anchor": [420, 590], "side": "left"}, {"part": "catedral", "text": "Catedral Primada", "long": "Catedral Primada", "anchor": [780, 300], "side": "right"}, {"part": "edificios", "text": "Edificios del centro", "long": "Edificios del centro, afectados", "anchor": [950, 300], "side": "right"}, {"part": "humo", "text": "Humo", "long": "Humo de los incendios", "anchor": [880, 140], "side": "right"}, {"part": "incendio", "text": "Incendios", "long": "Incendios", "anchor": [890, 350], "side": "right"}, {"part": "hito-violencia", "text": "1948–1958", "long": "1948–1958: La Violencia", "anchor": [690, 576], "side": "right"}, {"part": "hito-frente", "text": "1958", "long": "1958: Frente Nacional", "anchor": [900, 562], "side": "right"}]}} as unknown as Record<ArtKey, ArtMeta>;

/** The art piece that answers a science request, when there is one. */
export function artKeyFor(request: { kind: string; stage?: string; variant?: string }): ArtKey | undefined {
  if (request.kind === "history") return "bogota-1948";
  if (request.kind === "cell") return request.variant === "vegetal" ? "plant-cell" : "animal-cell";
  if (request.kind === "neuron") return "neuron";
  if (request.kind === "mitochondria") return "mitochondria";
  if (request.kind === "mitosis" && request.stage === "metafase") return "metaphase";
  return undefined;
}

/**
 * Build order of every piece: each layer is a group of structures (their `data-part` ids) that enters together.
 * A layer is a valid composition on its own (nothing is drawn outside its container and nothing already on the
 * board moves, because the markup is written once and layers only change opacity). Structures that no layer names
 * (cytoskeleton, peroxisomes…) enter with the last one.
 */
export type ArtLayer = { title: string; parts: string[] };
export const ART_LAYERS: Record<ArtKey, ArtLayer[]> = {
  "bogota-1948": [
    { title: "Bogotá y los cerros", parts: ["cielo", "cerros", "ciudad"] },
    { title: "La Plaza de Bolívar", parts: ["capitolio", "catedral", "plaza"] },
    { title: "La Carrera Séptima y el tranvía", parts: ["calle", "tranvia"] },
    { title: "La multitud", parts: ["multitud"] },
    { title: "Edificios, humo e incendios", parts: ["edificios", "humo", "incendio"] },
    { title: "Línea de tiempo", parts: ["linea", "hito-conferencia", "hito-asesinato", "hito-violencia", "hito-frente"] },
  ],
  "animal-cell": [
    { title: "Contorno celular", parts: ["membrana"] },
    { title: "Citoplasma", parts: ["citoplasma"] },
    { title: "Núcleo y nucléolo", parts: ["nucleo", "nucleolo"] },
    { title: "Retículo endoplasmático", parts: ["reticulo-rugoso", "reticulo-liso"] },
    { title: "Mitocondrias", parts: ["mitocondria"] },
    { title: "Aparato de Golgi", parts: ["golgi"] },
    { title: "Ribosomas y otras estructuras", parts: ["ribosomas", "lisosoma"] },
  ],
  "plant-cell": [
    { title: "Pared celular", parts: ["pared"] },
    { title: "Membrana y citoplasma", parts: ["membrana", "citoplasma"] },
    { title: "Núcleo y nucléolo", parts: ["nucleo", "nucleolo"] },
    { title: "Vacuola central", parts: ["vacuola"] },
    { title: "Cloroplastos", parts: ["cloroplasto"] },
    { title: "Mitocondrias y retículo", parts: ["mitocondria", "reticulo-rugoso", "reticulo-liso"] },
    { title: "Aparato de Golgi y otras estructuras", parts: ["golgi"] },
  ],
  neuron: [
    { title: "Soma", parts: ["soma", "membrana"] },
    { title: "Núcleo y orgánulos", parts: ["nucleo", "mitocondria", "golgi", "reticulo-rugoso"] },
    { title: "Dendritas", parts: ["dendritas"] },
    { title: "Axón y mielina", parts: ["axon", "cono-axonico", "mielina", "glia"] },
    { title: "Nodos y terminales", parts: ["nodo-ranvier", "terminales"] },
    { title: "Dirección del impulso", parts: ["impulso"] },
  ],
  mitochondria: [
    { title: "Membrana externa", parts: ["membrana-externa"] },
    { title: "Espacio entre membranas", parts: ["espacio-intermembranoso"] },
    { title: "Membrana interna y crestas", parts: ["membrana-interna", "crestas"] },
    { title: "Matriz", parts: ["matriz"] },
    { title: "ADN y ribosomas", parts: ["adn-mitocondrial", "ribosomas"] },
  ],
  metaphase: [
    { title: "Célula", parts: ["membrana", "citoplasma"] },
    { title: "Centrosomas", parts: ["centrosomas", "centriolos"] },
    { title: "Huso mitótico", parts: ["huso"] },
    { title: "Cromosomas en la placa", parts: ["cromosomas", "cromatidas", "centromero"] },
    { title: "Cinetocoros", parts: ["cinetocoros"] },
    { title: "Placa metafásica", parts: ["placa"] },
  ],
};

/** Index of the layer a structure enters with (the last one when no layer names it). Tokens of a multi-part node: the earliest. */
export function artLayerOf(key: ArtKey, part: string): number {
  const layers = ART_LAYERS[key];
  let best = layers.length - 1;
  for (const token of part.split(/\s+/).filter(Boolean)) {
    const at = layers.findIndex((layer) => layer.parts.includes(token));
    if (at >= 0 && at < best) best = at;
  }
  return best;
}
/** How the picture teaches: "complete" (whole piece, labels and pointing by step), "build" (layers enter one by one), "layers" (whole piece, the next layers ghosted). */
export type ArtReveal = "build" | "layers";

/**
 * Box [x0, y0, x1, y1] of every structure in the piece's own units, measured in a browser on the painted shapes
 * (transforms and strokes included, clipped to the piece's view). Generated by /tmp/art/regions.sh from the final art;
 * the tests keep every organelle inside its container and every label anchor on the structure it names.
 */
export type ArtBox = [number, number, number, number];
export const ART_REGIONS = {"animal-cell":{"citoplasma":[56.6,47.1,971.8,739.2],"membrana":[53.5,43.4,973.7,740.5],"otras":[374.5,52.0,822.0,622.4],"citoesqueleto":[68.5,58.9,961.6,729.0],"centrosoma":[321.6,185.9,412.8,429.1],"nucleo":[399.0,363.7,612.2,576.7],"nucleolo":[483.2,425.7,565.6,504.9],"mitocondria":[438.9,240.7,808.1,709.1],"reticulo-liso":[378.9,301.6,610.0,618.8],"reticulo-rugoso":[390.9,331.0,743.3,624.1],"golgi":[565.2,118.3,808.2,345.1],"peroxisoma":[262.0,185.7,310.2,230.0],"lisosoma":[414.2,224.3,452.9,261.3],"ribosomas":[362.1,284.3,796.8,622.3]},"plant-cell":{"citoplasma":[20.4,0,775,575],"otras":[80.1,45.0,703.8,532.8],"pared":[8.2,9.9,775,574.5],"membrana":[77.6,43.2,704.9,534.6],"citoesqueleto":[84.7,50.4,698.2,527.3],"nucleo":[487.1,238.6,641.4,392.8],"nucleolo":[522.3,286.9,587.8,341.5],"mitocondria":[110.0,77.0,486.8,491.1],"reticulo-liso":[410.5,213.0,667.3,413.4],"reticulo-rugoso":[494.3,185.3,627.7,422.9],"golgi":[423.9,82.8,572.7,187.3],"cloroplasto":[109.5,116.7,539.9,503.7],"peroxisoma":[551.5,445.2,586.4,477.3],"lisosoma":[404.6,209.2,432.6,236.0],"vacuola":[103.5,192.8,409.8,425.5]},"neuron":{"soma":[25.1,17.3,1151.5,747.4],"otras":[148.0,185.3,1109.7,540.9],"dendritas":[25.2,18.7,1151.5,748.8],"membrana":[25.2,16.9,1151.5,747.0],"glia":[538.1,201.3,977.2,408.5],"mielina":[538.1,201.3,977.2,408.5],"golgi":[164.1,216.7,1027.8,420.9],"citoesqueleto":[19.3,29.2,1190,736.2],"reticulo-rugoso":[105.0,172.7,1023.3,509.6],"nucleo":[237.8,305.9,343.7,411.8],"mitocondria":[213.4,254.9,1002.6,466.7],"impulso":[470.0,490.0,1056.0,531.2]},"mitochondria":{"membrana-externa":[5.4,4.7,254.9,126.4],"espacio-intermembranoso":[10.3,10.2,249.8,120.8],"matriz":[17.3,16.8,239.3,114.3],"membrana-interna":[5.5,4.8,255.0,126.4],"crestas":[5.5,4.8,255.0,126.4],"adn-mitocondrial":[112.5,25.0,229.5,78.0],"ribosomas":[28.5,28.5,223.5,76.5]},"metaphase":{"citoplasma":[35.7,44.9,975.8,629.0],"membrana":[35.7,44.9,975.8,629.0],"mitocondria":[217.7,95.2,814.9,598.4],"huso":[0,115,1000,565],"placa":[500,50,500,630],"cromosomas":[461.5,70.3,536,602.6],"cromatidas":[470.3,70.3,527.4,602.6],"centromero":[477.1,108.4,521,570.6],"cinetocoros":[461.5,101.7,536,576.2],"centrosomas":[92,282,908,398],"centriolos":[92,282,908,398]},"bogota-1948":{"cielo":[0,0,1000,360],"cerros":[0,140,1000,360],"ciudad":[0,275,1000,360],"capitolio":[250,214,560,382],"catedral":[610,150,800,370],"plaza":[0,360,1000,620],"calle":[0,420,1000,500],"tranvia":[95,342,345,475],"multitud":[27,442,972,573],"edificios":[832,236,1000,372],"humo":[796.5,24.8,993.0,257.5],"incendio":[277.9,296,979.4,392],"linea":[40,553,960,613],"hito-conferencia":[141,595,159,613],"hito-asesinato":[411,581,429,599],"hito-violencia":[681,567,699,585],"hito-frente":[891,553,909,571]}} as unknown as Record<ArtKey, Record<string, ArtBox>>;
