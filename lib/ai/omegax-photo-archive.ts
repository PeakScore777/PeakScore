import type { OmegaXImageLabel } from "./omegax-stream-protocol";

/**
 * Archive photographs with verified rights. The tutor asks for one by id ("photo"); nothing is generated and no quota is used.
 * An entry without author, archive number, licence and the page that proves it does not belong here.
 */
export type ArchivePhoto = { src: string; w: number; h: number; caption: string; credit: string; author: string; date: string; archive: string; licence: string; evidence: string; changes: string; labels: OmegaXImageLabel[] };
const mark = (id: string, text: string, x: number, y: number): OmegaXImageLabel => ({ id, text, part: text, region: x < 50 ? "left" : "right", x, y });
export const PHOTO_ARCHIVE = {
  "trinchera-somme-1916": {
    src: "/omegax-photos/trinchera-somme-1916.jpg", w: 1126, h: 860,
    caption: "Trinchera alemana capturada por tropas británicas, Ovillers-la-Boisselle (Somme), julio de 1916",
    credit: "Foto: John Warwick Brooke, Imperial War Museums Q 3990. Dominio público.",
    author: "Lt. John Warwick Brooke (1886–1929), fotógrafo oficial británico", date: "julio de 1916", archive: "Imperial War Museums, Q 3990",
    licence: "Dominio público (obra del Gobierno británico anterior a 1957, PD-BritishGov)",
    evidence: "https://commons.wikimedia.org/wiki/File:Cheshire_Regiment_trench_Somme_1916.jpg",
    changes: "Copia reducida (1126 × 860) del original de 1400 × 1069. Los rótulos se dibujan encima en vectores; la foto no se retoca.",
    labels: [mark("alambre", "Alambre de púas", 17, 3), mark("troncos", "Pared de troncos", 15, 36), mark("descanso", "Tropa en descanso", 17, 56), mark("casco", "Casco de acero", 80, 9), mark("fusil", "Fusil", 83, 22), mark("escalon", "Escalón en la tierra", 68, 51)],
  },
} satisfies Record<string, ArchivePhoto>;
export type ArchivePhotoId = keyof typeof PHOTO_ARCHIVE;
/** The archive photograph that really shows what a failed picture had to show, if there is one. Only a clear match counts. */
export const archivePhotoFor = (text: string): ArchivePhotoId | null => /trincher/i.test(text) && /primera guerra|gran guerra|somme|191[4-8]|first world war|world war i\b/i.test(text) ? "trinchera-somme-1916" : null;
export const isArchivePhoto = (id: unknown): id is ArchivePhotoId => typeof id === "string" && Object.hasOwn(PHOTO_ARCHIVE, id);
