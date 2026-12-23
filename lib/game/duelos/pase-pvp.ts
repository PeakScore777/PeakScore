/**
 * Pase PvP: el mini pase de Duelos. Es distinto del Pase Estelar (otras recompensas, otro progreso).
 * El progreso sale solo de tus partidas de Duelos (victoria 3, empate 2, derrota 1).
 * Las recompensas se muestran y se desbloquean; la entrega al inventario necesita un endpoint del servidor que aún no existe.
 *
 * Tema visual: "El Despertar" — ruinas, reliquias y civilizaciones antiguas. Son las mismas
 * piezas de avatar de siempre (mismo offerId/pieza, nada de arte nuevo), solo con nombres y
 * presentación de reliquia arqueológica; el look (colores piedra/oro viejo/pátina) vive en el CSS.
 */
export const TEMA_PASE_PVP = { titulo: "The Awakening", subtitulo: "Ancient ruins, relics and lost civilizations" } as const;

export type PiezaPase = { offerId: string; name: string; rarity: string; piece: { id: string; variant?: string; colors?: Record<string, string> } };
export type NivelPvp = { nivel: number; puntos: number; kind: "coins" | "pieza"; monedas?: number; pieza?: PiezaPase };

const PIEZAS: PiezaPase[] = [{"offerId": "piece:facial_glasses_shades~gold", "name": "Visor de obsidiana dorada", "rarity": "rare", "piece": {"id": "facial_glasses_shades", "variant": "gold"}}, {"offerId": "piece:head_ears_zabos~all_lpcr_bronze", "name": "Amuleto felino de bronce ancestral", "rarity": "rare", "piece": {"id": "head_ears_zabos", "colors": {"color_1": "all.lpcr.bronze"}}}, {"offerId": "piece:head_ears_zabos~hair_ulpc_purple", "name": "Tótem felino de jade morado", "rarity": "rare", "piece": {"id": "head_ears_zabos", "colors": {"color_1": "hair.ulpc.purple"}}}, {"offerId": "piece:neck_capetie~cloth_ulpc_bluegray", "name": "Manto de ceremonia gris piedra", "rarity": "rare", "piece": {"id": "neck_capetie", "colors": {"color_1": "cloth.ulpc.bluegray"}}}, {"offerId": "piece:neck_capeclip~all_lpcr_lemon", "name": "Capa del guardián dorado", "rarity": "rare", "piece": {"id": "neck_capeclip", "colors": {"color_1": "all.lpcr.lemon"}}}, {"offerId": "piece:hat_tricorne_lieutenant~red", "name": "Yelmo del centinela rojo", "rarity": "rare", "piece": {"id": "hat_tricorne_lieutenant", "variant": "red"}}, {"offerId": "piece:hat_hood_sack_cloth~cloth_ulpc_white", "name": "Capucha del peregrino de las ruinas", "rarity": "rare", "piece": {"id": "hat_hood_sack_cloth", "colors": {"color_1": "cloth.ulpc.white"}}}, {"offerId": "piece:hat_bicorne_athwart_commodore~green", "name": "Corona de jade del templo", "rarity": "rare", "piece": {"id": "hat_bicorne_athwart_commodore", "variant": "green"}}, {"offerId": "piece:hat_helmet_armet_simple~all_lpcr_oak", "name": "Máscara ritual de madera sagrada", "rarity": "epic", "piece": {"id": "hat_helmet_armet_simple", "colors": {"color_1": "all.lpcr.oak"}}}, {"offerId": "piece:hat_helmet_bascinet~all_lpcr_charcoal", "name": "Yelmo de piedra volcánica", "rarity": "epic", "piece": {"id": "hat_helmet_bascinet", "colors": {"color_1": "all.lpcr.charcoal"}}}, {"offerId": "piece:weapon_ranged_slingshot", "name": "Honda del cazador ancestral", "rarity": "rare", "piece": {"id": "weapon_ranged_slingshot", "variant": "slingshot"}}, {"offerId": "piece:wings_monarch~teal", "name": "Alas del guardián eterno", "rarity": "legendary", "piece": {"id": "wings_monarch", "variant": "teal"}}];
const NIVELES_PIEZA = [2, 4, 6, 8, 10, 12, 14, 16, 17, 18, 19, 20];
export const NIVELES_PVP = 20;

export const NIVELES: NivelPvp[] = Array.from({ length: NIVELES_PVP }, (_, i) => {
  const nivel = i + 1;
  const puntos = 6 * nivel + nivel * (nivel - 1);
  const k = NIVELES_PIEZA.indexOf(nivel);
  return k >= 0 ? { nivel, puntos, kind: "pieza" as const, pieza: PIEZAS[k] } : { nivel, puntos, kind: "coins" as const, monedas: 10 + nivel * 5 };
});

export const puntosPvp = (v: number, e: number, d: number) => v * 3 + e * 2 + d;
export const nivelPvp = (pts: number) => NIVELES.filter((n) => n.puntos <= pts).length;

export type EstadoPremioPvp = "bloqueada" | "obtener" | "obtenida";

/** Estado visual del premio; el servidor vuelve a validar los puntos al reclamarlo. */
export function estadoPremioPvp(nivel: NivelPvp, puntos: number, reclamada: boolean): EstadoPremioPvp {
  if (reclamada) return "obtenida";
  return puntos >= nivel.puntos ? "obtener" : "bloqueada";
}
