// Royal Kingdom 5.0: copia a las carpetas públicas ya existentes SOLO las piezas exteriores de CastleKingdom que el renderizador usa.
// Las fuentes (assets-source/) no se tocan. No crea carpetas nuevas ni duplica lo que ya está exportado (se compara por hash).
// El paquete CastleKingdom no puede redistribuirse como biblioteca independiente: estas copias son parte del juego (ver LICENSE.txt).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const RAIZ = new URL("..", import.meta.url).pathname;
const SRC = path.join(RAIZ, "assets-source/clanes/medieval/CastleKingdom");
const PUB = path.join(RAIZ, "public/game/el-dorado/clanes");
const md5 = (f) => crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex");

/** [carpeta de origen dentro de CastleKingdom, carpeta pública, archivos]. Las torres, el portón, los foso/patio se leen como PNG tal cual. */
const LISTA = [
  ["02_Towers_Gatehouse/Round_Tower", "muralla", ["round_tower_light_base_door_32x32.png", "round_tower_roof_red_32x48.png"]],
  ["02_Towers_Gatehouse/Round_Tower/recolors", "muralla", ["round_tower_dark_base_32x32.png", "round_tower_dark_base_door_32x32.png", "round_tower_dark_mid_32x16.png", "round_tower_dark_top_battlements_32x32.png", "round_tower_roof_blue_32x48.png", "round_tower_roof_green_32x48.png", "round_tower_roof_slate_32x48.png"]],
  ["02_Towers_Gatehouse/Square_Tower", "muralla", ["square_tower_light_base_door_32x32.png", "square_tower_roof_red_32x48.png"]],
  ["02_Towers_Gatehouse/Square_Tower/recolors", "muralla", ["square_tower_dark_base_32x32.png", "square_tower_dark_base_door_32x32.png", "square_tower_dark_mid_32x16.png", "square_tower_dark_top_battlements_32x32.png", "square_tower_roof_blue_32x48.png", "square_tower_roof_green_32x48.png", "square_tower_roof_slate_32x48.png"]],
  ["02_Towers_Gatehouse/Gatehouse", "muralla", ["gatehouse_light_80x64.png", "gate_doors_ajar_22x34.png"]],
  ["02_Towers_Gatehouse/Gatehouse/recolors", "muralla", ["gatehouse_dark_80x64.png"]],
  ["02_Towers_Gatehouse/Drawbridge", "muralla", ["drawbridge_lowering_32x80_8f.png"]],
  ["Tilesets", "muralla", ["castle_wall_light_in_moat_47_6f.png", "castle_wall_dark_in_moat_47_6f.png", "moat_grass_bank_over_water_47_6f.png"]],
  ["01_Castle_Exterior/Curtain_Walls", "muralla", ["castle_wall_dark_overlay_47.png", "castle_wall_light_overlay_47.png"]],
  // Heráldica (08_Heraldry): identidad por clan = escudo (campo + emblema + marco), bandera colgante, gallardete, estandarte y tabardo.
  ["08_Heraldry/Banners/examples", "kingdom/assets", ["hanging_banner_dragon_sable_16x32.png", "hanging_banner_eagle_azure_16x32.png", "hanging_banner_lion_gules_16x32.png", "hanging_banner_rose_purpure_16x32.png", "hanging_banner_sun_azure_16x32.png", "hanging_banner_tower_vert_16x32.png", "pennant_key_32x16.png", "pennant_stag_32x16.png", "pennant_star_32x16.png"]],
  ["08_Heraldry/Standards", "kingdom/assets", ["standard_lion_gules_32x32_6f.png"]],
  ["08_Heraldry/Standards/examples", "kingdom/assets", ["standard_eagle_azure_32x32_6f.png", "standard_moon_purpure_32x32_6f.png", "standard_tree_vert_32x32_6f.png", "standard_wolf_sable_32x32_6f.png"]],
  ["08_Heraldry/Tabards", "kingdom/assets", ["tabard_icon_gules_or_16x16.png"]],
  ["08_Heraldry/Tabards/recolors", "kingdom/assets", ["tabard_icon_azure_argent_16x16.png", "tabard_icon_azure_or_16x16.png", "tabard_icon_gules_argent_16x16.png", "tabard_icon_purpure_argent_16x16.png", "tabard_icon_sable_or_16x16.png", "tabard_icon_vert_or_16x16.png"]],
  ["08_Heraldry/Shields_32x32/frames", "kingdom/assets", ["shield_heater_frame_32x32.png"]],
  ["08_Heraldry/Shields_32x32/fields/heater", "kingdom/assets", ["field_heater_plain_gules_or_32x32.png", "field_heater_per_pale_gules_or_32x32.png", "field_heater_quarterly_gules_or_32x32.png"]],
  ["08_Heraldry/Shields_32x32/fields/heater/recolors", "kingdom/assets", ["field_heater_per_pale_azure_argent_32x32.png", "field_heater_per_pale_azure_or_32x32.png", "field_heater_per_pale_gules_argent_32x32.png", "field_heater_per_pale_purpure_argent_32x32.png", "field_heater_per_pale_sable_or_32x32.png", "field_heater_per_pale_vert_or_32x32.png", "field_heater_plain_azure_argent_32x32.png", "field_heater_plain_purpure_argent_32x32.png", "field_heater_plain_sable_or_32x32.png", "field_heater_plain_vert_or_32x32.png", "field_heater_quarterly_azure_argent_32x32.png", "field_heater_quarterly_azure_or_32x32.png", "field_heater_quarterly_gules_argent_32x32.png", "field_heater_quarterly_purpure_argent_32x32.png", "field_heater_quarterly_sable_or_32x32.png", "field_heater_quarterly_vert_or_32x32.png"]],
  ["08_Heraldry/Emblems_16x16/recolors", "kingdom/assets", ["emblem_anchor_sable_16x16.png", "emblem_boar_sable_16x16.png", "emblem_crown_sable_16x16.png", "emblem_dragon_sable_16x16.png", "emblem_eagle_sable_16x16.png", "emblem_key_sable_16x16.png", "emblem_lion_sable_16x16.png", "emblem_moon_sable_16x16.png", "emblem_rose_sable_16x16.png", "emblem_stag_sable_16x16.png", "emblem_star_sable_16x16.png", "emblem_sun_sable_16x16.png", "emblem_sword_sable_16x16.png", "emblem_tower_sable_16x16.png", "emblem_tree_sable_16x16.png", "emblem_wolf_sable_16x16.png"]], // gitleaks:allow
  // Distrito militar (09_Siege), torneo (10_Tournament_Horses) y luz (12_Light_Atmosphere): piezas usadas por la ciudad según el nivel.
  ["09_Siege/Engines", "kingdom/assets", ["catapult_fire_48x32_6f.png", "trebuchet_fire_48x64_8f.png", "ballista_fire_32x32_4f.png", "battering_ram_swing_48x32_6f.png", "siege_tower_roll_32x64_4f.png", "siege_ladder_16x48.png", "mantlet_32x32.png"]],
  ["09_Siege/Camp", "kingdom/assets", ["palisade_wall_16x32.png", "palisade_post_16x32.png", "palisade_gate_32x32.png", "cheval_de_frise_32x16.png"]],
  ["10_Tournament_Horses/Jousting_List", "kingdom/assets", ["tilt_barrier_16x32.png", "tilt_end_post_16x32.png"]],
  ["10_Tournament_Horses/Tents", "kingdom/assets", ["pavilion_red_white_48x48_4f.png"]],
  ["10_Tournament_Horses/Archery", "kingdom/assets", ["archery_target_16x32.png"]],
  ["10_Tournament_Horses/Quintain", "kingdom/assets", ["quintain_spin_32x32_6f.png"]],
  ["12_Light_Atmosphere/Braziers", "kingdom/assets", ["brazier_iron_bowl_32x32_6f.png", "brazier_stone_pillar_16x32_6f.png", "brazier_gold_royal_32x48_6f.png"]],
  ["12_Light_Atmosphere/Candles", "kingdom/assets", ["floor_candelabra_16x48_6f.png"]],
  ["12_Light_Atmosphere/Lanterns", "kingdom/assets", ["courtyard_lantern_post_16x48_4f.png"]],
  ["12_Light_Atmosphere/Glow", "kingdom/assets", ["torch_halo_r28_57x57.png"]],
  ["10_Tournament_Horses/Horses/horse", "kingdom/assets", ["horse_walk_4dir_4f.png"]],
  ["10_Tournament_Horses/Horses/horse/recolors", "kingdom/assets", ["horse_grey_walk_4dir_4f.png", "horse_black_walk_4dir_4f.png", "horse_chestnut_walk_4dir_4f.png", "horse_white_walk_4dir_4f.png"]],
  ["10_Tournament_Horses/Horses/armoured_horse", "kingdom/assets", ["armoured_horse_idle_right_32x32_2f.png"]],
];

const informe = [];
for (const [de, a, archivos] of LISTA) {
  for (const f of archivos) {
    const o = path.join(SRC, de, f), d = path.join(PUB, a, f);
    if (!fs.existsSync(o)) { informe.push({ f, estado: "FALTA EN FUENTE" }); continue; }
    if (fs.existsSync(d)) { informe.push({ f, estado: md5(o) === md5(d) ? "ya exportado" : "CONFLICTO: mismo nombre, otro contenido" }); continue; }
    fs.copyFileSync(o, d);
    informe.push({ f, estado: "exportado" });
  }
}
for (const r of informe) console.log(r.estado.padEnd(24), r.f);
if (informe.some((r) => r.estado.startsWith("CONFLICTO") || r.estado.startsWith("FALTA"))) process.exit(1);
