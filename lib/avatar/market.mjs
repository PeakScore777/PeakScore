/**
 * Mercado de avatares: reglas compartidas por el navegador, el servidor y los
 * scripts de generación.
 *
 * - Personajes: el personaje número N se arma siempre igual a partir de su
 *   número (arquetipo × raza × tema de color, con azar con semilla). Así el
 *   servidor puede rehacerlo para cobrar el precio correcto sin guardar
 *   50.000 filas, y el navegador solo dibuja los de la página que mira.
 * - Colores: cada variante o paleta de una pieza se vende por separado
 *   (oferta "piece:<id>~<color>"); la oferta "piece:<id>" trae todos.
 *
 * JavaScript puro (sin TypeScript) para que también lo use Node en scripts/.
 */

// --------------------------------------------------------------------------
// Azar reproducible
// --------------------------------------------------------------------------
export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    shuffle: (list) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

// --------------------------------------------------------------------------
// Temas de color: paletas de tela y metal, palabras para variantes y epíteto
// --------------------------------------------------------------------------
export const THEMES = [
  { id: "carmesi", epithet: "carmesí", cloth: ["red", "maroon"], metal: ["gold", "steel"], words: ["red", "maroon"], hair: ["redhead", "red"] },
  { id: "zafiro", epithet: "de zafiro", cloth: ["blue", "navy"], metal: ["silver", "steel"], words: ["blue", "navy"], hair: ["blue", "navy", "black"] },
  { id: "bosque", epithet: "del bosque", cloth: ["forest", "green"], metal: ["bronze", "brass"], words: ["forest", "green"], hair: ["green", "chestnut"] },
  { id: "obsidiana", epithet: "de obsidiana", cloth: ["black", "charcoal"], metal: ["iron", "steel"], words: ["black", "charcoal"], hair: ["raven", "black"] },
  { id: "marfil", epithet: "de marfil", cloth: ["white", "gray"], metal: ["silver", "ceramic"], words: ["white", "gray"], hair: ["platinum", "white"] },
  { id: "oro", epithet: "de oro", cloth: ["yellow", "tan"], metal: ["gold", "brass"], words: ["yellow", "gold", "tan"], hair: ["blonde", "gold"] },
  { id: "amatista", epithet: "de amatista", cloth: ["purple", "lavender"], metal: ["silver", "gold"], words: ["purple", "lavender"], hair: ["purple", "violet"] },
  { id: "roble", epithet: "de roble", cloth: ["brown", "walnut", "leather"], metal: ["bronze", "iron"], words: ["brown", "walnut", "leather"], hair: ["chestnut", "dark_brown"] },
  { id: "marea", epithet: "de la marea", cloth: ["teal", "sky"], metal: ["steel", "silver"], words: ["teal", "sky"], hair: ["blue", "ash"] },
  { id: "ceniza", epithet: "de ceniza", cloth: ["gray", "slate"], metal: ["iron", "steel"], words: ["gray", "slate"], hair: ["ash", "gray", "dark_gray"] },
  { id: "ocaso", epithet: "del ocaso", cloth: ["orange", "maroon"], metal: ["copper", "bronze"], words: ["orange", "maroon"], hair: ["ginger", "carrot"] },
  { id: "rosa", epithet: "de rosa", cloth: ["pink", "rose"], metal: ["gold", "silver"], words: ["pink", "rose"], hair: ["pink", "rose", "strawberry"] },
  { id: "medianoche", epithet: "de medianoche", cloth: ["navy", "black"], metal: ["steel", "silver"], words: ["navy", "black"], hair: ["raven", "navy"] },
  { id: "granate", epithet: "de granate", cloth: ["maroon", "red"], metal: ["bronze", "gold"], words: ["maroon", "red"], hair: ["dark_brown", "redhead"] },
  { id: "dunas", epithet: "de las dunas", cloth: ["tan", "yellow"], metal: ["brass", "bronze"], words: ["tan", "yellow"], hair: ["sandy", "light_brown"] },
  { id: "cobre", epithet: "de cobre", cloth: ["orange", "brown"], metal: ["copper", "bronze"], words: ["orange", "brown"], hair: ["ginger", "chestnut"] },
];

const NATURAL_HAIR = ["chestnut", "dark_brown", "light_brown", "black", "raven", "blonde", "sandy", "ginger", "redhead", "ash", "gray"];
const HUMAN_SKINS = ["body.ulpc.light", "body.ulpc.amber", "body.ulpc.olive", "body.ulpc.taupe", "body.ulpc.bronze", "body.ulpc.brown", "body.ulpc.black",
  "body.lpcr.ivory", "body.lpcr.porcelain", "body.lpcr.peach", "body.lpcr.tan", "body.lpcr.tawny", "body.lpcr.honey", "body.lpcr.coffee"];

// --------------------------------------------------------------------------
// Razas: cabeza por complexión, piel y piezas propias
// --------------------------------------------------------------------------
export const RACES = [
  { id: "humano", label: "Humanos", m: "", f: "", heads: { male: ["heads_human_male", "heads_human_male_gaunt", "heads_human_male_plump"], female: ["heads_human_female"] }, skins: HUMAN_SKINS, human: true, weight: 9 },
  { id: "veterano", label: "Humanos", m: "veterano", f: "veterana", heads: { male: ["heads_human_male_elderly"], female: ["heads_human_female_elderly"] }, skins: HUMAN_SKINS, human: true, weight: 2 },
  { id: "elfo", label: "Elfos", m: "élfico", f: "élfica", heads: { male: ["heads_human_male_gaunt", "heads_human_male"], female: ["heads_human_female"] }, extra: [["head_ears_elven", "head_ears_medium", "head_ears_hang", "head_ears_down"]], skins: ["body.lpcr.ivory", "body.lpcr.porcelain", "body.ulpc.light", "body.lpcr.peach", "body.ulpc.lavender"], human: true, weight: 4 },
  { id: "orco", label: "Orcos", m: "orco", f: "orca", heads: { male: ["heads_orc_male"], female: ["heads_orc_female"] }, skins: ["body.ulpc.dark_green", "body.ulpc.green", "body.ulpc.pale_green", "body.ulpc.olive"], weight: 4 },
  { id: "duende", label: "Duendes", m: "duende", f: "duende", heads: { male: ["heads_goblin"], female: ["heads_goblin"] }, extra: [["head_ears_big", "head_ears_long"]], skins: ["body.ulpc.bright_green", "body.ulpc.green", "body.ulpc.pale_green"], weight: 3 },
  { id: "trol", label: "Troles", m: "trol", f: "trol", heads: { male: ["heads_troll"], female: ["heads_troll"] }, skins: ["body.ulpc.blue", "body.ulpc.lavender", "body.ulpc.fur_grey", "body.ulpc.pale_green"], weight: 2 },
  { id: "lobo", label: "Licántropos", m: "licántropo", f: "licántropa", heads: { male: ["heads_wolf_male"], female: ["heads_wolf_female"] }, extra: [["tail_wolf", "tail_wolf_fluffy"]], skins: ["body.ulpc.fur_grey", "body.ulpc.fur_brown", "body.ulpc.fur_black", "body.ulpc.fur_white", "body.ulpc.fur_tan"], weight: 4 },
  { id: "minotauro", label: "Minotauros", m: "minotauro", f: "minotaura", heads: { male: ["heads_minotaur"], female: ["heads_minotaur_female"] }, extra: [["feet_hoofs"]], skins: ["body.ulpc.fur_brown", "body.ulpc.fur_black", "body.ulpc.fur_tan", "body.ulpc.fur_copper"], weight: 3 },
  { id: "dragon", label: "Dracónidos", m: "dracónido", f: "dracónida", heads: { male: ["heads_lizard_male"], female: ["heads_lizard_female"] }, extra: [["tail_lizard", "tail_lizard_alt"]], skins: ["body.ulpc.green", "body.ulpc.dark_green", "all.lpcr.garnet", "all.lpcr.teal", "all.lpcr.emerald", "all.lpcr.cerulean"], weight: 4 },
  { id: "esqueleto", label: "No muertos", m: "esqueleto", f: "esqueleto", heads: { male: ["heads_skeleton"], female: ["heads_skeleton"] }, body: "body_skeleton", skins: ["body.ulpc.light"], weight: 3 },
  { id: "zombi", label: "No muertos", m: "zombi", f: "zombi", heads: { male: ["heads_zombie"], female: ["heads_zombie"] }, body: "body_zombie", skins: ["body.ulpc.light"], weight: 2 },
  { id: "vampiro", label: "No muertos", m: "vampiro", f: "vampira", heads: { male: ["heads_vampire"], female: ["heads_vampire"] }, skins: ["body.lpcr.porcelain", "body.lpcr.ivory", "body.ulpc.light", "body.ulpc.lavender"], weight: 3 },
  { id: "raton", label: "Roedores", m: "ratón", f: "ratona", heads: { male: ["heads_mouse", "heads_rat"], female: ["heads_mouse", "heads_rat"] }, skins: ["body.ulpc.fur_grey", "body.ulpc.fur_tan", "body.ulpc.fur_white", "body.ulpc.fur_brown"], weight: 2 },
  { id: "conejo", label: "Conejos", m: "conejo", f: "coneja", heads: { male: ["heads_rabbit"], female: ["heads_rabbit"] }, skins: ["body.ulpc.fur_white", "body.ulpc.fur_tan", "body.ulpc.fur_brown", "body.ulpc.fur_grey"], weight: 2 },
  { id: "jabali", label: "Jabalíes", m: "jabalí", f: "jabalí", heads: { male: ["heads_boarman", "heads_pig", "heads_wartotaur"], female: ["heads_boarman", "heads_pig"] }, skins: ["body.ulpc.fur_brown", "body.ulpc.fur_black", "body.lpcr.peach", "body.ulpc.fur_tan"], weight: 2 },
  { id: "oveja", label: "Ovejas", m: "lanudo", f: "lanuda", heads: { male: ["heads_sheep"], female: ["heads_sheep"] }, skins: ["body.ulpc.fur_white", "body.ulpc.fur_tan", "body.ulpc.fur_grey"], weight: 1 },
  { id: "alien", label: "Alienígenas", m: "alienígena", f: "alienígena", heads: { male: ["heads_alien"], female: ["heads_alien"] }, skins: ["body.ulpc.lavender", "body.ulpc.pale_green", "body.ulpc.blue", "all.lpcr.cyan"], weight: 2 },
  { id: "monstruo", label: "Monstruos", m: "cosido", f: "cosida", heads: { male: ["heads_frankenstein"], female: ["heads_frankenstein"] }, skins: ["body.ulpc.pale_green", "body.ulpc.zombie_green", "body.ulpc.green"], weight: 1 },
  { id: "calabaza", label: "Monstruos", m: "calabaza", f: "calabaza", heads: { male: ["heads_jack"], female: ["heads_jack"] }, skins: ["body.ulpc.light", "body.ulpc.olive"], weight: 1 },
];

// --------------------------------------------------------------------------
// Arquetipos. Cada ranura es una lista de piezas posibles con su probabilidad;
// las que no existen para la complexión se descartan solas.
// p = probabilidad de llevar la ranura; color = "cloth" | "metal" | "cloth2".
// --------------------------------------------------------------------------
const S = (ids, p = 1, color = "cloth") => ({ ids, p, color });

const HELMS = ["hat_helmet_armet", "hat_helmet_armet_simple", "hat_helmet_greathelm", "hat_helmet_bascinet", "hat_helmet_barbuta", "hat_helmet_close", "hat_helmet_sugarloaf", "hat_helmet_norman", "hat_helmet_nasal", "hat_helmet_bascinet_round", "hat_helmet_pointed", "hat_helmet_flattop"];
const BOOTS = ["feet_boots_basic", "feet_boots_rim", "feet_boots_revised", "feet_boots_fold"];
const PANTS = ["legs_pants", "legs_pants2", "legs_cuffed", "legs_widepants", "legs_pantaloons", "legs_hose", "legs_leggings"];
const SHIRTS = ["torso_clothes_longsleeve", "torso_clothes_longsleeve2", "torso_clothes_shortsleeve", "torso_clothes_tshirt", "torso_clothes_longsleeve_laced", "torso_clothes_longsleeve2_buttoned", "torso_clothes_blouse", "torso_clothes_blouse_longsleeve", "torso_clothes_tunic", "torso_clothes_sleeveless2"];
const BELTS = ["belt_leather", "belt_leather2", "belt_double", "belt_loose", "belt_sash", "belt_belly"];
const SKIRTS = ["legs_skirt_straight", "legs_skirts_plain", "legs_skirt_belle", "legs_skirts_slit", "legs_skirt_overskirt"];
const STAFFS = ["weapon_magic_gnarled", "weapon_magic_loop", "weapon_magic_s", "weapon_magic_simple", "weapon_magic_diamond"];
const NECK = ["neck_amulet_star", "neck_amulet_cross", "neck_amulet_dangle", "neck_amulet_spider", "neck_necklace", "neck_charm_star", "neck_gem_emerald", "neck_gem_pearl"];

export const ARCHETYPES = [
  {
    id: "caballero", family: "Guerreros", m: "Caballero", f: "Caballera", weight: 6,
    slots: {
      armour: S(["torso_armour_plate"], 1, "metal"), arms: S(["arms_armour"], 0.85, "metal"), shoulders: S(["shoulders_pauldrons", "shoulders_epaulets", "shoulders_mantal"], 0.8, "metal"),
      legs: S(["legs_armour"], 0.85, "metal"), shoes: S(["feet_armour", ...BOOTS], 1, "metal"), hat: S(HELMS, 0.85, "metal"),
      shield: S(["shield_kite", "shield_heater_wood", "shield_heater_revised_wood", "shield_crusader", "shield_plus", "shield_round", "shield_two_engrailed"], 0.85),
      weapon: S(["weapon_sword_longsword", "weapon_sword_longsword_alt", "weapon_sword_arming", "weapon_blunt_mace", "weapon_blunt_flail"], 0.95),
      cape: S(["cape_solid"], 0.45), visor: S(["hat_visor_grated", "hat_visor_slit", "hat_visor_round", "hat_visor_grated_narrow", "hat_visor_slit_narrow"], 0.25, "metal"),
      accessory: S(["hat_accessory_plumage", "hat_accessory_crest", "hat_accessory_wings"], 0.25),
    },
  },
  {
    id: "barbaro", family: "Guerreros", m: "Bárbaro", f: "Bárbara", weight: 4,
    slots: {
      armour: S(["torso_armour_leather"], 0.7), clothes: S(["torso_clothes_sleeveless2", "torso_clothes_sleeveless", "torso_clothes_sleeveless_laced"], 0.6),
      arms: S(["arms_bracers"], 0.7), shoulders: S(["shoulders_pauldrons", "shoulders_mantal"], 0.4, "metal"), legs: S(["legs_pantaloons", "legs_pants", "legs_shorts"], 1),
      shoes: S(["feet_boots_rim", "feet_boots_fold", "feet_sandals"], 0.9), hat: S(["hat_helmet_barbarian", "hat_helmet_barbarian_nasal", "hat_helmet_horned"], 0.6, "metal"),
      weapon: S(["weapon_blunt_waraxe", "weapon_blunt_flail", "weapon_blunt_mace"], 1), shield: S(["shield_round"], 0.4), belt: S(BELTS, 0.6), beard: S(["beards_medium", "beards_beard", "beards_winter"], 0.5),
    },
  },
  {
    id: "vikingo", family: "Guerreros", m: "Vikingo", f: "Vikinga", weight: 4,
    slots: {
      clothes: S(["torso_clothes_longsleeve", "torso_clothes_longsleeve2"], 1), chainmail: S(["torso_chainmail"], 0.8, "metal"), legs: S(["legs_pants", "legs_pantaloons"], 1),
      shoes: S(["feet_boots_fold", "feet_boots_rim"], 1), hat: S(["hat_helmet_barbarian_viking", "hat_helmet_spangenhelm_viking", "hat_helmet_spangenhelm"], 0.85),
      shield: S(["shield_round"], 0.85), weapon: S(["weapon_blunt_waraxe", "weapon_polearm_spear", "weapon_sword_arming"], 1), cape: S(["cape_tattered", "cape_solid"], 0.4),
      beard: S(["beards_medium", "beards_beard", "beards_winter", "beards_trimmed"], 0.7), belt: S(["belt_leather", "belt_double"], 0.6),
    },
  },
  {
    id: "legionario", family: "Guerreros", m: "Legionario", f: "Legionaria", weight: 3,
    slots: {
      armour: S(["torso_armour_legion"], 1, "metal"), shoulders: S(["shoulders_legion"], 0.8, "metal"), legs: S(["legs_skirts_legion"], 1), shoes: S(["feet_sandals"], 1),
      hat: S(["hat_helmet_legion", "hat_helmet_maximus"], 0.9, "metal"), accessory: S(["hat_accessory_plumage_legion", "hat_accessory_crest_centurion", "hat_accessory_plumage_centurion"], 0.5),
      shield: S(["shield_scutum", "shield_spartan"], 0.85), weapon: S(["weapon_polearm_spear", "weapon_sword_arming", "weapon_polearm_trident"], 1), cape: S(["cape_solid"], 0.5),
    },
  },
  {
    id: "samurai", family: "Guerreros", m: "Samurái", f: "Samurái", weight: 3,
    slots: {
      dress: S(["dress_kimono", "dress_kimono_split"], 1), sleeves: S(["dress_kimono_longsleeve", "dress_kimono_oversize"], 0.4), legs: S(["legs_widepants", "legs_pantaloons"], 0.6),
      sash: S(["belt_obi"], 1), shoes: S(["feet_sandals", "feet_socks_tabi"], 1), hair: S(["hair_topknot_long", "hair_topknot_short", "hair_topknot_long2"], 0.6),
      weapon: S(["weapon_sword_katana"], 1),
    },
  },
  {
    id: "pirata", family: "Aventureros", m: "Pirata", f: "Pirata", weight: 5,
    slots: {
      clothes: S(["torso_clothes_blouse_longsleeve", "torso_clothes_longsleeve_laced", "torso_clothes_longsleeve", "torso_clothes_sleeveless_striped", "torso_clothes_blouse"], 1),
      vest: S(["torso_clothes_vest", "torso_clothes_vest_open"], 0.4), jacket: S(["torso_jacket_frock", "torso_jacket_collared"], 0.25), sash: S(["belt_sash"], 0.7),
      legs: S(["legs_pantaloons", "legs_pants", "legs_widepants", "legs_shorts"], 1), shoes: S(["feet_boots_fold", "feet_boots_rim", "feet_boots_basic"], 0.9),
      hat: S(["hat_tricorne", "hat_tricorne_captain", "hat_tricorne_lieutenant", "hat_bicorne_athwart_basic", "hat_bicorne_athwart_captain", "hat_bandana_pirate", "hat_bandana"], 0.9),
      hat_skull: S(["hat_tricorne_captain_skull", "hat_bicorne_athwart_captain_skull", "hat_bicorne_athwart_basic_skull", "hat_bandana_pirate_skull"], 0.35),
      facial_eyes: S(["facial_eyepatch_left", "facial_eyepatch_right", "facial_eyepatch_small_left"], 0.45),
      weapon: S(["weapon_sword_saber", "weapon_sword_scimitar", "weapon_sword_rapier", "weapon_sword_dagger"], 1),
      prosthesis_leg: S(["prosthesis_peg_leg"], 0.08), prosthesis_hand: S(["prosthesis_hook"], 0.08), beard: S(["beards_trimmed", "beards_handlebar", "beards_5oclock_shadow"], 0.35),
    },
  },
  {
    id: "mosquetero", family: "Aventureros", m: "Mosquetero", f: "Mosquetera", weight: 3,
    slots: {
      jacket: S(["torso_jacket_tabard", "torso_jacket_frock", "torso_jacket_collared"], 1), clothes: S(["torso_clothes_longsleeve_formal", "torso_clothes_blouse_longsleeve"], 0.6),
      legs: S(["legs_pantaloons", "legs_formal", "legs_hose"], 1), shoes: S(["feet_boots_fold", "feet_boots_rim"], 1), hat: S(["hat_cap_cavalier"], 1), hat_feather: S(["hat_cap_cavalier_feather"], 0.7),
      weapon: S(["weapon_sword_rapier", "weapon_sword_saber"], 1), cape: S(["cape_solid"], 0.5), neck: S(["neck_jabot", "neck_cravat"], 0.5), beard: S(["beards_french", "beards_handlebar"], 0.4),
    },
  },
  {
    id: "mago", family: "Magia", m: "Mago", f: "Maga", weight: 6,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_longsleeve", "torso_clothes_longsleeve2", "torso_clothes_tunic"], 1), jacket: S(["torso_jacket_iverness"], 0.4),
      legs: S(["legs_pants", "legs_widepants", ...SKIRTS], 0.8), belt: S(["belt_robe", "belt_mage", "belt_sash"], 0.7), shoes: S(["feet_slippers", "feet_shoes_basic", "feet_sandals"], 0.9),
      hat: S(["hat_magic_wizard", "hat_magic_celestial", "hat_magic_celestial_moon", "hat_magic_large"], 0.85), hat_buckle: S(["hat_magic_wizard_buckle", "hat_magic_wizard_belt"], 0.3),
      weapon: S(STAFFS, 1), crystal: S(["weapon_magic_crystal"], 0.25), neck: S(NECK, 0.45), beard: S(["beards_winter", "beards_medium"], 0.45),
      cape: S(["cape_solid"], 0.3),
    },
  },
  {
    id: "druida", family: "Magia", m: "Druida", f: "Druida", weight: 3,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_tunic", "torso_clothes_longsleeve_laced", "torso_clothes_sleeveless"], 1), hat: S(["hat_hood_cloth", "hat_headband_tied", "hat_headband_thick"], 0.7),
      cape: S(["cape_tattered", "cape_solid"], 0.6), legs: S(["legs_pants", "legs_leggings", "legs_skirts_plain"], 0.8), belt: S(["belt_robe", "belt_loose"], 0.7),
      shoes: S(["feet_sandals", "feet_shoes_ghillies"], 0.8), weapon: S(["weapon_magic_gnarled", "weapon_magic_simple", "weapon_magic_s"], 1), neck: S(["neck_amulet_dangle", "neck_charm_oval", "neck_gem_natural"], 0.5),
    },
  },
  {
    id: "nigromante", family: "Magia", m: "Nigromante", f: "Nigromante", weight: 2,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_longsleeve", "torso_jacket_iverness"], 1), hat: S(["hat_hood_cloth", "hat_hood_sack_cloth", "hat_magic_large"], 0.8),
      cape: S(["cape_tattered"], 0.7), legs: S(["legs_pants", "legs_skirts_slit"], 0.8), shoes: S(["feet_boots_basic", "feet_slippers"], 0.8),
      weapon: S(["weapon_polearm_scythe", "weapon_magic_s", "weapon_magic_diamond"], 1), neck: S(["neck_amulet_spider", "neck_amulet_cross"], 0.6),
    },
  },
  {
    id: "arquero", family: "Aventureros", m: "Arquero", f: "Arquera", weight: 5,
    slots: {
      armour: S(["torso_armour_leather"], 0.6), clothes: S(SHIRTS, 0.7), hat: S(["hat_hood_cloth", "hat_cap_leather", "hat_cap_bonnie"], 0.7), hat_feather: S(["hat_cap_leather_feather", "hat_cap_bonnie_feather"], 0.4),
      legs: S(["legs_leggings", "legs_pants", "legs_hose"], 1), shoes: S(["feet_boots_revised", "feet_boots_basic", "feet_boots_fold"], 1), arms: S(["arms_bracers"], 0.6),
      quiver: S(["quiver"], 0.9), weapon: S(["weapon_ranged_bow_normal", "weapon_ranged_bow_recurve", "weapon_ranged_bow_great"], 1), cape: S(["cape_solid", "cape_tattered"], 0.35),
    },
  },
  {
    id: "cazador", family: "Aventureros", m: "Cazador", f: "Cazadora", weight: 3,
    slots: {
      clothes: S(SHIRTS, 1), vest: S(["torso_clothes_vest"], 0.4), hat: S(["hat_cap_leather", "hat_bandana2"], 0.6), hat_feather: S(["hat_cap_leather_feather"], 0.4),
      legs: S(PANTS, 1), shoes: S(BOOTS, 1), weapon: S(["weapon_ranged_crossbow", "weapon_ranged_slingshot", "weapon_polearm_spear"], 1),
      backpack: S(["backpack", "backpack_squarepack"], 0.5), belt: S(BELTS, 0.6), gloves: S(["arms_gloves"], 0.4),
    },
  },
  {
    id: "explorador", family: "Aventureros", m: "Explorador", f: "Exploradora", weight: 3,
    slots: {
      clothes: S(SHIRTS, 1), jacket: S(["torso_jacket_pockets", "torso_jacket_trench", "torso_jacket_collared"], 0.4), legs: S(PANTS, 1), shoes: S(BOOTS, 1),
      hat: S(["hat_cap_bonnie", "hat_formal_bowler", "hat_cap_leather"], 0.6), backpack: S(["backpack", "backpack_squarepack"], 0.9), straps: S(["backpack_straps"], 0.4),
      glasses: S(["facial_glasses_round", "facial_glasses", "facial_glasses_sunglasses"], 0.3), weapon: S(["weapon_polearm_cane", "weapon_sword_dagger", "tool_shovel"], 0.6),
    },
  },
  {
    id: "asesino", family: "Aventureros", m: "Asesino", f: "Asesina", weight: 3,
    slots: {
      armour: S(["torso_armour_leather"], 0.6), clothes: S(["torso_clothes_longsleeve", "torso_clothes_longsleeve2", "torso_clothes_sleeveless2"], 0.7), hat: S(["hat_hood_cloth", "hat_bandana"], 0.8),
      mask: S(["facial_mask_plain"], 0.5), legs: S(["legs_leggings", "legs_pants", "legs_hose"], 1), shoes: S(["feet_boots_revised", "feet_socks_tabi", "feet_boots_basic"], 1),
      weapon: S(["weapon_sword_dagger", "weapon_sword_rapier", "weapon_ranged_crossbow"], 1), cape: S(["cape_solid", "cape_tattered"], 0.5), arms: S(["arms_bracers", "arms_gloves"], 0.5),
    },
  },
  {
    id: "guardia", family: "Guerreros", m: "Guardia", f: "Guardia", weight: 4,
    slots: {
      chainmail: S(["torso_chainmail"], 0.8, "metal"), jacket: S(["torso_jacket_tabard"], 0.7), clothes: S(["torso_clothes_longsleeve", "torso_clothes_longsleeve2"], 0.6),
      hat: S(["hat_helmet_morion", "hat_helmet_kettle", "hat_helmet_mail", "hat_helmet_nasal"], 0.9, "metal"), legs: S(["legs_pants", "legs_hose", "legs_armour"], 1),
      shoes: S(BOOTS, 1), weapon: S(["weapon_polearm_halberd", "weapon_polearm_spear", "weapon_polearm_longspear"], 1), shield: S(["shield_heater_wood", "shield_kite", "shield_round"], 0.4),
    },
  },
  {
    id: "gladiador", family: "Guerreros", m: "Gladiador", f: "Gladiadora", weight: 2,
    slots: {
      shoulders: S(["shoulders_legion", "shoulders_pauldrons"], 0.8, "metal"), arms: S(["arms_bracers"], 0.8), legs: S(["legs_skirts_legion", "legs_shorts"], 1), shoes: S(["feet_sandals"], 1),
      hat: S(["hat_helmet_maximus", "hat_helmet_xeon", "hat_helmet_horned"], 0.8, "metal"), weapon: S(["weapon_polearm_trident", "weapon_sword_arming", "weapon_blunt_flail"], 1),
      shield: S(["shield_round", "shield_spartan"], 0.6), belt: S(["belt_leather", "belt_double"], 0.6),
    },
  },
  {
    id: "minero", family: "Oficios", m: "Minero", f: "Minera", weight: 2,
    slots: {
      clothes: S(SHIRTS, 1), overalls: S(["torso_aprons_overalls", "torso_aprons_suspenders"], 0.7), legs: S(PANTS, 1), shoes: S(BOOTS, 1),
      hat: S(["hat_helmet_kettle", "hat_helmet_flattop", "hat_bandana"], 0.8), backpack: S(["backpack_basket"], 0.6), cargo: S(["backpack_contents_ore"], 0.5), weapon: S(["tool_pickaxe", "tool_shovel"], 1),
      beard: S(["beards_beard", "beards_medium", "beards_mustache"], 0.5),
    },
  },
  {
    id: "granjero", family: "Oficios", m: "Granjero", f: "Granjera", weight: 3,
    slots: {
      clothes: S(SHIRTS, 1), overalls: S(["torso_aprons_overalls", "torso_aprons_suspenders", "torso_aprons_apron", "torso_aprons_apron_half"], 0.6), legs: S(PANTS, 1),
      shoes: S(["feet_boots_basic", "feet_boots_fold", "feet_shoes_basic"], 1), hat: S(["hat_tricorne", "hat_headband_kerchief", "hat_bandana"], 0.6), hat_trim: S(["hat_tricorne_thatch"], 0.6),
      weapon: S(["tool_hoe", "tool_shovel", "tool_watering_can", "weapon_polearm_scythe"], 1), backpack: S(["backpack_basket"], 0.3), cargo: S(["backpack_contents_wood"], 0.3),
    },
  },
  {
    id: "herrero", family: "Oficios", m: "Herrero", f: "Herrera", weight: 2,
    slots: {
      clothes: S(["torso_clothes_sleeveless2", "torso_clothes_shortsleeve", "torso_clothes_tshirt"], 1), apron: S(["torso_aprons_apron", "torso_aprons_apron_full", "torso_aprons_apron_half"], 0.9),
      legs: S(PANTS, 1), shoes: S(BOOTS, 1), gloves: S(["arms_gloves"], 0.8), weapon: S(["tool_hammer", "weapon_blunt_mace"], 1), beard: S(["beards_beard", "beards_medium"], 0.5),
      hat: S(["hat_headband_thick", "hat_bandana"], 0.3),
    },
  },
  {
    id: "lenador", family: "Oficios", m: "Leñador", f: "Leñadora", weight: 2,
    slots: {
      clothes: S(["torso_clothes_longsleeve", "torso_clothes_longsleeve2", "torso_clothes_longsleeve2_buttoned"], 1), vest: S(["torso_clothes_vest"], 0.3), legs: S(PANTS, 1), shoes: S(BOOTS, 1),
      weapon: S(["tool_axe", "weapon_blunt_waraxe"], 1), backpack: S(["backpack_basket"], 0.5), cargo: S(["backpack_contents_wood"], 0.5), beard: S(["beards_beard", "beards_winter"], 0.5),
      hat: S(["hat_cap_leather", "hat_headband_kerchief"], 0.3),
    },
  },
  {
    id: "noble", family: "Realeza", m: "Noble", f: "Noble", weight: 4,
    slots: {
      jacket: S(["torso_jacket_frock", "torso_jacket_collared", "torso_jacket_trench"], 0.7), jacket_trim: S(["torso_jacket_frock_buttons", "torso_jacket_frock_lace", "torso_jacket_frock_lapel", "torso_jacket_frock_collar"], 0.4),
      clothes: S(["torso_clothes_longsleeve_formal", "torso_clothes_blouse_longsleeve", "torso_clothes_corset", "torso_clothes_longsleeve_formal_striped"], 1), vest: S(["dress_bodice", "torso_clothes_vest"], 0.4),
      legs: S(["legs_formal", "legs_formal_striped", "legs_skirt_belle", "legs_skirt_straight"], 1), shoes: S(["feet_shoes_basic", "feet_shoes_revised", "feet_boots_fold"], 1),
      hat: S(["hat_formal_tophat", "hat_formal_bowler", "hat_cap_cavalier"], 0.5), neck: S(["neck_cravat", "neck_jabot", "neck_bowtie", "neck_gem_pearl", "neck_necklace_beaded_large"], 0.8),
      weapon: S(["weapon_polearm_cane", "weapon_sword_rapier"], 0.4), glasses: S(["facial_monocle_right", "facial_glasses_halfmoon"], 0.2), wrists: S(["wrists_cuffs_lace", "wrists_cuffs"], 0.4),
    },
  },
  {
    id: "monarca", family: "Realeza", m: "Rey", f: "Reina", weight: 3,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_longsleeve_formal", "torso_clothes_blouse_longsleeve"], 1), jacket: S(["torso_jacket_tabard", "torso_jacket_frock"], 0.4),
      cape: S(["cape_solid"], 0.95), cape_trim: S(["cape_trim"], 0.7), legs: S(["legs_formal", "legs_skirt_belle", "legs_hose"], 1), shoes: S(["feet_shoes_revised", "feet_boots_fold"], 1),
      hat: S(["hat_formal_crown", "hat_formal_tiara"], 1), weapon: S(["weapon_magic_diamond", "weapon_sword_longsword", "weapon_polearm_cane"], 0.6), neck: S(["neck_gem_princess", "neck_gem_round", "neck_necklace_chain", "neck_gem_marquise"], 0.7),
      beard: S(["beards_winter", "beards_trimmed"], 0.4),
    },
  },
  {
    id: "bardo", family: "Aventureros", m: "Bardo", f: "Barda", weight: 3,
    slots: {
      clothes: S(["torso_clothes_longsleeve_laced", "torso_clothes_blouse", "torso_clothes_tunic", "torso_clothes_blouse_longsleeve"], 1), vest: S(["torso_clothes_vest", "dress_bodice"], 0.5),
      legs: S(["legs_pantaloons", "legs_hose", "legs_skirts_slit", "legs_skirt_overskirt"], 1), shoes: S(["feet_boots_fold", "feet_shoes_ghillies", "feet_slippers"], 1),
      hat: S(["hat_cap_bonnie", "hat_cap_bonnie_tilt", "hat_cap_cavalier"], 0.8), hat_feather: S(["hat_cap_bonnie_feather", "hat_cap_cavalier_feather"], 0.4), cape: S(["cape_solid"], 0.4),
      neck: S(["neck_scarf", "neck_bowtie2"], 0.4), weapon: S(["weapon_sword_rapier", "weapon_sword_dagger"], 0.5),
    },
  },
  {
    id: "monje", family: "Magia", m: "Monje", f: "Monja", weight: 2,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_tunic", "torso_clothes_longsleeve"], 1), hat: S(["hat_hood_cloth", "hat_hood_sack_cloth"], 0.6), belt: S(["belt_robe", "belt_loose"], 0.9),
      legs: S(["legs_widepants", "legs_pants", "legs_skirts_plain"], 0.8), shoes: S(["feet_sandals"], 1), weapon: S(["weapon_magic_simple", "weapon_polearm_cane"], 0.6), neck: S(["neck_amulet_cross", "neck_necklace_beaded_small"], 0.5),
    },
  },
  {
    id: "marinero", family: "Aventureros", m: "Marinero", f: "Marinera", weight: 2,
    slots: {
      clothes: S(["torso_clothes_sleeveless_striped", "torso_clothes_tshirt", "torso_clothes_shortsleeve", "torso_clothes_longsleeve_formal_striped"], 1), legs: S(["legs_widepants", "legs_pants", "legs_shorts"], 1),
      shoes: S(["feet_sandals", "feet_boots_basic"], 0.8), hat: S(["hat_bandana", "hat_bandana2", "hat_bicorne_foreaft"], 0.6), neck: S(["neck_scarf", "neck_necktie"], 0.5),
      weapon: S(["weapon_polearm_trident", "weapon_sword_dagger", "tool_rod"], 0.5),
    },
  },
  {
    id: "estudiante", family: "PeakScore", m: "Estudiante", f: "Estudiante", weight: 4,
    slots: {
      clothes: S(["torso_clothes_shortsleeve_polo", "torso_clothes_longsleeve2_polo", "torso_clothes_tshirt", "torso_clothes_longsleeve2_buttoned", "torso_clothes_longsleeve2_cardigan", "torso_clothes_shortsleeve_cardigan"], 1),
      legs: S(["legs_pants", "legs_pants2", "legs_cuffed", "legs_skirt_straight", "legs_skirts_plain", "legs_shorts"], 1), shoes: S(["feet_shoes_basic", "feet_shoes_revised", "feet_socks_high"], 1),
      backpack: S(["backpack", "backpack_squarepack"], 0.85), glasses: S(["facial_glasses_round", "facial_glasses_nerd", "facial_glasses", "facial_glasses_secretary"], 0.5),
      neck: S(["neck_necktie", "neck_bowtie"], 0.25), hat: S(["hat_headband_hairtie", "hat_headband_thick"], 0.15),
    },
  },
  {
    id: "nomada", family: "Aventureros", m: "Nómada", f: "Nómada", weight: 2,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_tunic", "torso_clothes_longsleeve"], 1), hat: S(["hat_hood_hijab", "hat_headband_kerchief", "hat_hood_cloth"], 0.9),
      sash: S(["belt_sash", "belt_sash_narrow"], 0.7), legs: S(["legs_widepants", "legs_pantaloons"], 1), shoes: S(["feet_sandals", "feet_slippers"], 1),
      weapon: S(["weapon_sword_scimitar", "weapon_polearm_spear", "weapon_sword_dagger"], 1), mask: S(["facial_mask_plain"], 0.3),
    },
  },
  {
    id: "hada", family: "Fantasía", m: "Hado", f: "Hada", weight: 3,
    slots: {
      wings: S(["wings_pixie", "wings_pixie_transparent", "wings_dragonfly", "wings_dragonfly_transparent", "wings_monarch"], 1), wings_dots: S(["wings_monarch_dots"], 0.3), wings_edge: S(["wings_monarch_edge"], 0.3),
      dress: S(["dress_sash", "dress_slit", "torso_clothes_tunic", "torso_clothes_blouse", "torso_clothes_sleeveless2"], 1), legs: S(["legs_leggings", "legs_skirts_plain", "legs_hose"], 0.7),
      shoes: S(["feet_slippers", "feet_sandals"], 0.8), weapon: S(["weapon_magic_simple", "weapon_magic_loop", "weapon_magic_diamond"], 0.6), ears: S(["head_ears_elven", "head_ears_medium"], 0.5),
    },
  },
  {
    id: "angel", family: "Fantasía", m: "Ángel", f: "Ángel", weight: 3,
    slots: {
      wings: S(["wings_feathered", "wings_lunar"], 1), clothes: S(["torso_clothes_robe", "torso_clothes_tunic", "torso_clothes_longsleeve", "dress_sash"], 1), belt: S(["belt_robe", "belt_sash_narrow"], 0.6),
      legs: S(["legs_skirts_plain", "legs_pants", "legs_widepants"], 0.6), shoes: S(["feet_sandals", "feet_slippers"], 0.8), weapon: S(["weapon_sword_glowsword", "weapon_polearm_spear", "weapon_magic_diamond"], 0.6),
      armour: S(["torso_armour_plate"], 0.25, "metal"),
    },
  },
  {
    id: "jinete", family: "Fantasía", m: "Jinete de dragón", f: "Jinete de dragón", weight: 3,
    slots: {
      wings: S(["wings_lizard", "wings_lizard_alt", "wings_lizard_bat", "wings_bat"], 1), armour: S(["torso_armour_plate", "torso_armour_leather"], 0.8, "metal"), legs: S(["legs_pants", "legs_armour", "legs_leggings"], 1),
      shoes: S(BOOTS, 1), hat: S(["hat_helmet_horned", "hat_helmet_pointed", "hat_helmet_xeon"], 0.5, "metal"), weapon: S(["weapon_polearm_dragonspear", "weapon_polearm_longspear", "weapon_sword_longsword"], 1),
      horns: S(["head_horns_curled", "head_horns_backwards"], 0.3),
    },
  },
  {
    id: "demonio", family: "Fantasía", m: "Demonio", f: "Demonia", weight: 2,
    slots: {
      horns: S(["head_horns_curled", "head_horns_backwards"], 1), wings: S(["wings_bat", "wings_lizard_bat"], 0.8), tail: S(["tail_lizard", "tail_cat"], 0.5),
      clothes: S(["torso_clothes_sleeveless2", "torso_clothes_longsleeve", "torso_clothes_corset"], 1), legs: S(["legs_leggings", "legs_pants", "legs_skirts_slit"], 1), shoes: S(BOOTS, 0.8),
      weapon: S(["weapon_polearm_trident", "weapon_polearm_scythe", "weapon_magic_s"], 0.8),
    },
  },
  {
    id: "espacial", family: "Fantasía", m: "Viajero estelar", f: "Viajera estelar", weight: 2,
    slots: {
      clothes: S(["torso_clothes_tshirt", "torso_clothes_longsleeve2", "torso_clothes_sleeveless2"], 1), legs: S(["legs_leggings", "legs_leggings2", "legs_pants2"], 1), shoes: S(["feet_boots_revised", "feet_armour"], 1),
      backpack: S(["backpack_jetpack"], 0.9), fins: S(["backpack_jetpack_fins"], 0.6), weapon: S(["weapon_sword_glowsword"], 0.8), glasses: S(["facial_glasses_sunglasses", "facial_glasses_shades"], 0.3),
      hat: S(["hat_helmet_xeon"], 0.3, "metal"),
    },
  },
  {
    id: "espantapajaros", family: "Temporada", m: "Espantapájaros", f: "Espantapájaros", weight: 1,
    slots: {
      clothes: S(["torso_clothes_shortsleeve", "torso_clothes_longsleeve", "torso_clothes_tunic"], 1), legs: S(["legs_pants", "legs_pantaloons"], 1), hat: S(["hat_tricorne", "hat_magic_large"], 0.8), hat_trim: S(["hat_tricorne_thatch", "hat_tricorne_stitched"], 0.7),
      cape: S(["cape_tattered"], 0.7), weapon: S(["weapon_polearm_scythe", "tool_hoe"], 0.8), overalls: S(["torso_aprons_suspenders"], 0.3),
    },
  },
  {
    id: "navidad", family: "Temporada", m: "Duende navideño", f: "Duende navideña", weight: 2, season: "Temporada",
    slots: {
      jacket: S(["torso_jacket_santa"], 0.7), clothes: S(["torso_clothes_longsleeve", "torso_clothes_tunic", "torso_clothes_blouse_longsleeve"], 1),
      hat: S(["hat_holiday_christmas"], 1), hat_trim: S(["hat_holiday_elf", "hat_holiday_santa"], 0.9), legs: S(["legs_pants", "legs_hose", "legs_leggings", "legs_skirts_plain"], 1),
      shoes: S(["feet_boots_basic", "feet_slippers"], 1), belt: S(["belt_leather", "belt_double"], 0.6), backpack: S(["backpack"], 0.4), neck: S(["neck_scarf"], 0.5),
    },
  },
  {
    id: "aldeano", family: "Oficios", m: "Aldeano", f: "Aldeana", weight: 4,
    slots: {
      clothes: S(SHIRTS, 1), legs: S(["legs_pants", "legs_shorts", "legs_skirts_plain", "legs_cuffed"], 0.9), shoes: S(["feet_shoes_basic", "feet_sandals", "feet_slippers"], 0.6),
      belt: S(["belt_loose", "belt_leather"], 0.3), hat: S(["hat_headband_kerchief", "hat_bandana"], 0.2),
    },
  },
  {
    id: "mercader", family: "Oficios", m: "Mercader", f: "Mercader", weight: 2,
    slots: {
      clothes: S(["torso_clothes_tunic", "torso_clothes_longsleeve", "torso_clothes_blouse"], 1), vest: S(["torso_clothes_vest"], 0.5), legs: S(PANTS, 1), shoes: S(["feet_shoes_basic", "feet_boots_basic"], 0.8),
      backpack: S(["backpack", "backpack_squarepack"], 0.5), belt: S(["belt_leather", "belt_sash"], 0.4),
    },
  },
  {
    id: "pescador", family: "Oficios", m: "Pescador", f: "Pescadora", weight: 2,
    slots: {
      clothes: S(["torso_clothes_shortsleeve", "torso_clothes_tshirt", "torso_clothes_sleeveless_striped"], 1), legs: S(["legs_shorts", "legs_pants", "legs_widepants"], 1),
      shoes: S(["feet_sandals", "feet_boots_basic"], 0.6), weapon: S(["tool_rod"], 0.9), hat: S(["hat_tricorne", "hat_bandana"], 0.3),
    },
  },
  {
    id: "arcangel", family: "Celestiales", m: "Arcángel", f: "Arcángel", weight: 4,
    slots: {
      wings: S(["wings_feathered", "wings_lunar"], 1), armour: S(["torso_armour_plate"], 0.9, "metal"), shoulders: S(["shoulders_pauldrons", "shoulders_epaulets"], 0.7, "metal"),
      arms: S(["arms_armour"], 0.6, "metal"), legs: S(["legs_armour", "legs_skirts_plain", "legs_pants"], 1, "metal"), shoes: S(["feet_armour", "feet_sandals"], 1, "metal"),
      weapon: S(["weapon_sword_glowsword", "weapon_sword_longsword", "weapon_polearm_spear"], 1), shield: S(["shield_round", "shield_kite", "shield_crusader"], 0.4),
      cape: S(["cape_solid"], 0.5), hat: S(["hat_formal_tiara", "hat_helmet_pointed", "hat_helmet_xeon"], 0.35, "metal"),
    },
  },
  {
    id: "serafin", family: "Celestiales", m: "Serafín", f: "Serafina", weight: 3,
    slots: {
      wings: S(["wings_feathered", "wings_lunar", "wings_pixie_transparent"], 1), clothes: S(["torso_clothes_robe", "torso_clothes_tunic", "dress_sash"], 1),
      belt: S(["belt_robe", "belt_sash_narrow", "belt_sash"], 0.8), legs: S(["legs_skirts_plain", "legs_widepants", "legs_skirt_straight"], 0.7), shoes: S(["feet_sandals", "feet_slippers"], 0.9),
      weapon: S(["weapon_magic_diamond", "weapon_magic_loop", "weapon_magic_simple"], 0.7), neck: S(["neck_amulet_star", "neck_gem_pearl", "neck_charm_star"], 0.6), hat: S(["hat_formal_tiara"], 0.3, "metal"),
    },
  },
  {
    id: "angel_caido", family: "Celestiales", m: "Ángel caído", f: "Ángel caída", weight: 3,
    slots: {
      wings: S(["wings_bat", "wings_lizard_bat", "wings_feathered"], 1), clothes: S(["torso_clothes_longsleeve", "torso_clothes_sleeveless2", "torso_clothes_corset"], 1),
      armour: S(["torso_armour_leather", "torso_armour_plate"], 0.5, "metal"), legs: S(["legs_leggings", "legs_pants", "legs_skirts_slit"], 1), shoes: S(["feet_boots_revised", "feet_boots_rim"], 1),
      weapon: S(["weapon_polearm_scythe", "weapon_sword_longsword", "weapon_sword_glowsword"], 0.9), horns: S(["head_horns_curled", "head_horns_backwards"], 0.35), cape: S(["cape_tattered"], 0.5),
    },
  },
  {
    id: "guardian", family: "Celestiales", m: "Ángel guardián", f: "Ángel guardiana", weight: 3,
    slots: {
      wings: S(["wings_feathered", "wings_lunar"], 1), chainmail: S(["torso_chainmail"], 0.6, "metal"), jacket: S(["torso_jacket_tabard"], 0.8),
      legs: S(["legs_pants", "legs_hose", "legs_armour"], 1), shoes: S(BOOTS, 1), shield: S(["shield_kite", "shield_heater_wood", "shield_round", "shield_crusader"], 0.8),
      weapon: S(["weapon_sword_arming", "weapon_polearm_spear", "weapon_sword_glowsword"], 1), hat: S(["hat_helmet_nasal", "hat_helmet_pointed"], 0.3, "metal"),
    },
  },
  {
    id: "valquiria", family: "Celestiales", m: "Valquirio", f: "Valquiria", weight: 3,
    slots: {
      wings: S(["wings_feathered"], 0.8), chainmail: S(["torso_chainmail"], 0.8, "metal"), armour: S(["torso_armour_plate", "torso_armour_leather"], 0.5, "metal"),
      legs: S(["legs_pants", "legs_skirts_plain", "legs_armour"], 1), shoes: S(["feet_boots_fold", "feet_boots_rim"], 1),
      hat: S(["hat_helmet_spangenhelm_viking", "hat_helmet_barbarian_viking", "hat_helmet_horned"], 0.9, "metal"), accessory: S(["hat_accessory_wings"], 0.5),
      weapon: S(["weapon_polearm_spear", "weapon_polearm_longspear", "weapon_sword_arming"], 1), shield: S(["shield_round"], 0.7),
    },
  },
  {
    id: "paladin", family: "Guerreros", m: "Paladín", f: "Paladina", weight: 4,
    slots: {
      armour: S(["torso_armour_plate"], 1, "metal"), jacket: S(["torso_jacket_tabard"], 0.6), arms: S(["arms_armour"], 0.8, "metal"), shoulders: S(["shoulders_pauldrons", "shoulders_mantal"], 0.8, "metal"),
      legs: S(["legs_armour"], 0.9, "metal"), shoes: S(["feet_armour"], 1, "metal"), hat: S(["hat_helmet_greathelm", "hat_helmet_close", "hat_helmet_armet"], 0.7, "metal"),
      shield: S(["shield_crusader", "shield_kite", "shield_heater_revised_wood"], 0.9), weapon: S(["weapon_blunt_mace", "weapon_sword_longsword", "weapon_sword_glowsword"], 1),
      cape: S(["cape_solid"], 0.6), cape_trim: S(["cape_trim"], 0.4), neck: S(["neck_amulet_cross"], 0.3),
    },
  },
  {
    id: "ninja", family: "Aventureros", m: "Ninja", f: "Ninja", weight: 3,
    slots: {
      clothes: S(["torso_clothes_longsleeve", "torso_clothes_longsleeve2", "dress_kimono"], 1), mask: S(["facial_mask_plain"], 0.9), hat: S(["hat_hood_cloth", "hat_bandana", "hat_headband_tied"], 0.8),
      legs: S(["legs_widepants", "legs_leggings", "legs_pants"], 1), sash: S(["belt_obi", "belt_sash"], 0.7), shoes: S(["feet_socks_tabi", "feet_sandals"], 1),
      weapon: S(["weapon_sword_katana", "weapon_sword_dagger"], 1), arms: S(["arms_bracers", "arms_gloves"], 0.5),
    },
  },
  {
    id: "sacerdote", family: "Magia", m: "Sacerdote", f: "Sacerdotisa", weight: 3,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_tunic"], 1), cape: S(["cape_solid"], 0.4), belt: S(["belt_robe", "belt_sash_narrow"], 0.8),
      legs: S(["legs_skirts_plain", "legs_widepants"], 0.6), shoes: S(["feet_sandals", "feet_slippers"], 1), hat: S(["hat_hood_cloth", "hat_formal_tiara", "hat_hood_hijab"], 0.6),
      weapon: S(["weapon_magic_simple", "weapon_magic_diamond", "weapon_magic_loop"], 0.9), neck: S(["neck_amulet_cross", "neck_amulet_star", "neck_necklace_beaded_small"], 0.8),
    },
  },
  {
    id: "profesor", family: "PeakScore", m: "Profesor", f: "Profesora", weight: 3,
    slots: {
      clothes: S(["torso_clothes_longsleeve2_buttoned", "torso_clothes_longsleeve_formal", "torso_clothes_longsleeve2_cardigan", "torso_clothes_blouse_longsleeve"], 1),
      vest: S(["torso_clothes_vest"], 0.3), jacket: S(["torso_jacket_collared", "torso_jacket_frock"], 0.3), legs: S(["legs_formal", "legs_pants", "legs_skirt_straight"], 1),
      shoes: S(["feet_shoes_basic", "feet_shoes_revised"], 1), glasses: S(["facial_glasses_round", "facial_glasses_halfmoon", "facial_glasses", "facial_glasses_secretary"], 0.8),
      neck: S(["neck_necktie", "neck_bowtie", "neck_cravat"], 0.5), weapon: S(["weapon_polearm_cane"], 0.25), beard: S(["beards_trimmed", "beards_mustache", "beards_winter"], 0.3),
    },
  },
  {
    id: "detective", family: "Aventureros", m: "Detective", f: "Detective", weight: 3,
    slots: {
      jacket: S(["torso_jacket_trench", "torso_jacket_iverness", "torso_jacket_collared"], 1), clothes: S(["torso_clothes_longsleeve_formal", "torso_clothes_longsleeve2_buttoned"], 0.8),
      legs: S(["legs_formal", "legs_formal_striped", "legs_pants"], 1), shoes: S(["feet_shoes_revised", "feet_boots_basic"], 1), hat: S(["hat_formal_bowler", "hat_formal_tophat", "hat_cap_leather"], 0.8),
      glasses: S(["facial_monocle_right", "facial_glasses_round"], 0.4), weapon: S(["weapon_polearm_cane"], 0.4), neck: S(["neck_necktie", "neck_scarf"], 0.4),
    },
  },
  {
    id: "cocinero", family: "Oficios", m: "Cocinero", f: "Cocinera", weight: 2,
    slots: {
      clothes: S(["torso_clothes_shortsleeve", "torso_clothes_longsleeve", "torso_clothes_tshirt"], 1), apron: S(["torso_aprons_apron_full", "torso_aprons_apron", "torso_aprons_apron_half"], 1),
      legs: S(["legs_pants", "legs_widepants", "legs_skirts_plain"], 1), shoes: S(["feet_shoes_basic", "feet_slippers"], 0.9), hat: S(["hat_bandana", "hat_headband_kerchief"], 0.6),
      neck: S(["neck_scarf"], 0.3),
    },
  },
  {
    id: "alquimista", family: "Magia", m: "Alquimista", f: "Alquimista", weight: 3,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_tunic", "torso_clothes_longsleeve_laced"], 1), apron: S(["torso_aprons_apron", "torso_aprons_apron_full"], 0.5),
      legs: S(["legs_pants", "legs_widepants", "legs_skirts_plain"], 0.9), shoes: S(["feet_boots_basic", "feet_shoes_basic"], 0.9), glasses: S(["facial_glasses_round", "facial_glasses_nerd", "facial_glasses_shades"], 0.6),
      backpack: S(["backpack_squarepack", "backpack"], 0.4), weapon: S(["weapon_magic_crystal", "weapon_magic_s", "weapon_magic_simple"], 0.6), gloves: S(["arms_gloves"], 0.4),
    },
  },
  {
    id: "ladron", family: "Aventureros", m: "Ladrón", f: "Ladrona", weight: 3,
    slots: {
      clothes: S(["torso_clothes_longsleeve", "torso_clothes_sleeveless2", "torso_clothes_longsleeve2"], 1), hat: S(["hat_hood_cloth", "hat_bandana", "hat_bandana2"], 0.8),
      mask: S(["facial_mask_plain"], 0.4), cape: S(["cape_solid", "cape_tattered"], 0.4), legs: S(["legs_leggings", "legs_pants", "legs_hose"], 1),
      shoes: S(["feet_boots_revised", "feet_boots_basic", "feet_socks_tabi"], 1), weapon: S(["weapon_sword_dagger", "weapon_ranged_slingshot"], 0.9), backpack: S(["backpack", "backpack_squarepack"], 0.4),
    },
  },
  {
    id: "jardinero", family: "Oficios", m: "Jardinero", f: "Jardinera", weight: 2,
    slots: {
      clothes: S(["torso_clothes_shortsleeve", "torso_clothes_tshirt", "torso_clothes_longsleeve2"], 1), overalls: S(["torso_aprons_overalls", "torso_aprons_apron_half"], 0.6),
      legs: S(["legs_pants", "legs_shorts", "legs_cuffed"], 1), shoes: S(["feet_boots_basic", "feet_sandals"], 0.9), hat: S(["hat_tricorne", "hat_headband_kerchief", "hat_bandana"], 0.5),
      hat_trim: S(["hat_tricorne_thatch"], 0.5), weapon: S(["tool_watering_can", "tool_hoe", "tool_shovel"], 1), gloves: S(["arms_gloves"], 0.5),
    },
  },
  {
    id: "emperador", family: "Realeza", m: "Emperador", f: "Emperatriz", weight: 2,
    slots: {
      armour: S(["torso_armour_plate", "torso_armour_legion"], 0.6, "metal"), jacket: S(["torso_jacket_tabard"], 0.7), clothes: S(["torso_clothes_robe", "torso_clothes_longsleeve_formal"], 0.6),
      cape: S(["cape_solid"], 1), cape_trim: S(["cape_trim"], 0.8), legs: S(["legs_formal", "legs_armour", "legs_skirts_legion"], 1), shoes: S(["feet_boots_fold", "feet_armour", "feet_sandals"], 1),
      hat: S(["hat_formal_crown", "hat_formal_tiara", "hat_helmet_maximus"], 1, "metal"), weapon: S(["weapon_sword_longsword", "weapon_polearm_spear", "weapon_magic_diamond"], 0.8),
      neck: S(["neck_gem_princess", "neck_gem_round", "neck_necklace_chain"], 0.6),
    },
  },
  {
    id: "carpintero", family: "Oficios", m: "Carpintero", f: "Carpintera", weight: 2,
    slots: {
      clothes: S(["torso_clothes_shortsleeve", "torso_clothes_longsleeve2_buttoned", "torso_clothes_tshirt"], 1), overalls: S(["torso_aprons_overalls", "torso_aprons_suspenders", "torso_aprons_apron"], 0.8),
      legs: S(["legs_pants", "legs_cuffed", "legs_pants2"], 1), shoes: S(["feet_boots_basic", "feet_boots_fold"], 1), weapon: S(["tool_hammer", "tool_saw", "tool_axe"], 1),
      belt: S(["belt_leather", "belt_double"], 0.5), cargo: S(["backpack_contents_wood"], 0.2), backpack: S(["backpack_basket"], 0.3),
    },
  },
  {
    id: "cazadragones", family: "Guerreros", m: "Cazadragones", f: "Cazadragones", weight: 3,
    slots: {
      armour: S(["torso_armour_leather", "torso_armour_plate"], 1, "metal"), arms: S(["arms_bracers", "arms_armour"], 0.7, "metal"), legs: S(["legs_pants", "legs_armour"], 1),
      shoes: S(BOOTS, 1), cape: S(["cape_tattered", "cape_solid"], 0.6), tail: S(["tail_lizard"], 0.2), horns: S(["head_horns_backwards"], 0.25),
      weapon: S(["weapon_polearm_dragonspear", "weapon_ranged_bow_great", "weapon_blunt_waraxe"], 1), shield: S(["shield_round", "shield_kite"], 0.35),
    },
  },
  {
    id: "brujo", family: "Magia", m: "Brujo", f: "Bruja", weight: 3,
    slots: {
      clothes: S(["torso_clothes_robe", "torso_clothes_corset", "torso_clothes_longsleeve"], 1), hat: S(["hat_magic_wizard", "hat_magic_large", "hat_magic_celestial_moon"], 0.9),
      cape: S(["cape_tattered", "cape_solid"], 0.6), legs: S(["legs_skirts_slit", "legs_pants", "legs_leggings"], 0.9), shoes: S(["feet_boots_basic", "feet_slippers"], 0.9),
      weapon: S(["weapon_magic_s", "weapon_magic_gnarled", "weapon_polearm_scythe"], 0.9), neck: S(["neck_amulet_spider", "neck_amulet_dangle"], 0.6), tail: S(["tail_cat"], 0.2),
    },
  },
  {
    id: "fantasma", family: "Fantasía", m: "Pirata fantasma", f: "Pirata fantasma", weight: 2,
    slots: {
      clothes: S(["torso_clothes_blouse_longsleeve", "torso_clothes_longsleeve_laced"], 1), jacket: S(["torso_jacket_frock"], 0.5), legs: S(["legs_pantaloons", "legs_widepants"], 1),
      shoes: S(["feet_boots_fold"], 0.9), hat: S(["hat_tricorne_captain", "hat_bicorne_athwart_captain"], 0.9), hat_skull: S(["hat_tricorne_captain_skull", "hat_bicorne_athwart_captain_skull"], 0.6),
      weapon: S(["weapon_sword_saber", "weapon_sword_scimitar"], 1), cape: S(["cape_tattered"], 0.6),
    },
  },
  {
    id: "tribal", family: "Guerreros", m: "Guerrero tribal", f: "Guerrera tribal", weight: 2,
    slots: {
      clothes: S(["torso_clothes_sleeveless", "torso_clothes_sleeveless2"], 0.6), legs: S(["legs_shorts", "legs_skirts_plain"], 1), shoes: S(["feet_sandals"], 0.7),
      arms: S(["arms_bracers"], 0.6), neck: S(["neck_necklace_beaded_large", "neck_necklace_beaded_small"], 0.7), hat: S(["hat_headband_thick", "hat_headband_tied"], 0.5),
      weapon: S(["weapon_polearm_spear", "weapon_blunt_mace", "weapon_ranged_slingshot"], 1), shield: S(["shield_round"], 0.4),
    },
  },
];

/** Piezas que se pintan con el color secundario del tema. */
const SECONDARY_SLOTS = new Set(["legs", "shoes", "belt", "sash", "cape_trim", "vest", "neck", "gloves", "arms"]);


// --------------------------------------------------------------------------
// Rarezas y precios
// --------------------------------------------------------------------------
export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
export const RARITY_LABELS = { common: "Común", uncommon: "Poco común", rare: "Rara", epic: "Épica", legendary: "Legendaria", mythic: "Mítica" };

export function pieceRarity(price) {
  return price < 40 ? "common" : price < 90 ? "uncommon" : price < 160 ? "rare" : price < 260 ? "epic" : price < 500 ? "legendary" : "mythic";
}

export function characterRarity(price) {
  return price < 450 ? "common" : price < 650 ? "uncommon" : price < 850 ? "rare" : price < 1100 ? "epic" : price < 1400 ? "legendary" : "mythic";
}

export const CHARACTER_DISCOUNT = 0.6;
const round10 = (n) => Math.round(n / 10) * 10;
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/** Precio de un personaje: sus piezas (sin las gratis) con descuento. */
export function bundlePrice(itemIds, piecePrices) {
  const full = itemIds.reduce((sum, id) => sum + (piecePrices[id] ?? 0), 0);
  return { full, price: Math.max(150, round10(full * CHARACTER_DISCOUNT)) };
}

/** ¿Ya tiene esta pieza, en todos sus colores o en alguno? */
export function ownsPiece(itemId, usable) {
  if (usable.has(itemId)) return true;
  const prefix = `${itemId}~`;
  for (const owned of usable) if (owned.startsWith(prefix) || owned === itemId.split("~")[0]) return true;
  return false;
}

/**
 * Rebaja por lo que ya tienes: las piezas repetidas no se cobran.
 * Misma cuenta en el navegador y en la base de datos, así que el precio que se
 * muestra es el que se cobra.
 */
export function bundleDiscount(itemIds, itemPrices, usable) {
  let ownedValue = 0;
  let ownedCount = 0;
  const full = itemIds.reduce((sum, id, i) => {
    const price = itemPrices[i] ?? 0;
    if (ownsPiece(id, usable)) { ownedValue += price; ownedCount++; }
    return sum + price;
  }, 0);
  const listPrice = Math.max(150, round10(full * CHARACTER_DISCOUNT));
  if (ownedCount === 0) return { price: listPrice, listPrice, ownedCount, ownedAll: false };
  if (ownedCount === itemIds.length) return { price: 0, listPrice, ownedCount, ownedAll: true };
  const price = Math.max(50, round10((full - ownedValue) * CHARACTER_DISCOUNT));
  return { price: Math.min(price, listPrice), listPrice, ownedCount, ownedAll: false };
}

// --------------------------------------------------------------------------
// Colores a la venta
// --------------------------------------------------------------------------
/** Convierte un id de variante o de paleta en una clave segura: "light brown" → "light_brown". */
export const colorKeyOf = (raw) => String(raw).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);

/** Canal de color principal de una pieza recoloreable (o null). */
export function primaryChannel(item) {
  return (item.ch ?? []).find((ch) => !ch.g) ?? null;
}

/** Colores que se venden por separado de una pieza: [{ key, label, variant?, palette? }]. */
export function colorOptions(catalog, itemId) {
  const item = catalog.items[itemId];
  if (!item) return [];
  if (item.v && item.v.length > 1) {
    const seenNames = new Set();
    return item.v.filter((v) => {
      const label = v.n.toLocaleLowerCase("es");
      if (seenNames.has(label)) return false;
      seenNames.add(label);
      return true;
    }).map((v) => ({ key: colorKeyOf(v.id), label: v.n, variant: v.id }));
  }
  const channel = primaryChannel(item);
  if (channel) {
    // Paletas con exactamente los mismos colores se ofrecen una sola vez.
    // También se omite un segundo color con el mismo nombre (p. ej. dos "Bronce" de colecciones distintas).
    const seenColors = new Set();
    const seenNames = new Set();
    return (catalog.paletteSets[channel.o] ?? []).filter((paletteId) => {
      const signature = (catalog.palettes[paletteId]?.c ?? [paletteId]).join();
      const label = (catalog.palettes[paletteId]?.n ?? paletteId).toLocaleLowerCase("es");
      if (seenColors.has(signature) || seenNames.has(label)) return false;
      seenColors.add(signature);
      seenNames.add(label);
      return true;
    }).map((paletteId) => ({
      key: colorKeyOf(paletteId),
      label: catalog.palettes[paletteId]?.n ?? paletteId,
      palette: paletteId,
      channel: channel.k,
    }));
  }
  return [];
}

/** Clave del color con que está puesta una pieza (para saber si ese color es tuyo). */
export function equippedColorKey(catalog, piece) {
  const item = catalog.items[piece.id];
  if (!item) return null;
  if (item.v && item.v.length > 1) return piece.variant ? colorKeyOf(piece.variant) : null;
  const channel = primaryChannel(item);
  if (channel) {
    const palette = piece.colors?.[channel.k];
    return palette ? colorKeyOf(palette) : null;
  }
  return null;
}

/** Precio de una pieza en todos sus colores. */
export function allColorsPrice(catalog, itemId, unitPrice) {
  const count = colorOptions(catalog, itemId).length;
  return count > 1 ? round5(unitPrice * Math.min(4, 1 + count / 6)) : unitPrice;
}

/**
 * Claves de color equivalentes a como está puesta la pieza. El Mercado vende
 * una sola vez los colores repetidos (mismo nombre o mismos tonos), así que
 * "Azul" comprado sirve para cualquier variante que también se llame "Azul".
 * Si la pieza no trae color explícito, se usa el que dibuja por defecto.
 */
export function equippedColorKeys(catalog, piece) {
  const item = catalog.items[piece.id];
  if (!item) return [];
  const keys = new Set();
  if (item.v && item.v.length > 1) {
    const variant = item.v.find((v) => v.id === piece.variant) ?? item.v[0];
    keys.add(colorKeyOf(variant.id));
    const label = variant.n.toLocaleLowerCase("es");
    for (const v of item.v) if (v.n.toLocaleLowerCase("es") === label) keys.add(colorKeyOf(v.id));
    return [...keys];
  }
  const channel = primaryChannel(item);
  if (!channel) return [];
  const set = catalog.paletteSets[channel.o] ?? [];
  const paletteId = piece.colors?.[channel.k];
  if (!paletteId) return [];
  keys.add(colorKeyOf(paletteId));
  const signature = (catalog.palettes[paletteId]?.c ?? [paletteId]).join();
  const label = (catalog.palettes[paletteId]?.n ?? paletteId).toLocaleLowerCase("es");
  for (const other of set) {
    const sameColors = (catalog.palettes[other]?.c ?? [other]).join() === signature;
    const sameName = (catalog.palettes[other]?.n ?? other).toLocaleLowerCase("es") === label;
    if (sameColors || sameName) keys.add(colorKeyOf(other));
  }
  return [...keys];
}

/** ¿Puede usar esta pieza con este color? (la pieza entera o ese color, o uno equivalente). */
export function pieceIsUsable(catalog, piece, usable) {
  if (usable.has(piece.id)) return true;
  return equippedColorKeys(catalog, piece).some((key) => usable.has(`${piece.id}~${key}`));
}

// --------------------------------------------------------------------------
// Validación de un personaje contra el catálogo
// --------------------------------------------------------------------------
/**
 * entries: [id, colors|null, variantWord|null, exactVariant|null].
 * Devuelve { pieces, tags, errors }.
 */
export function buildPieces(catalog, bodyType, entries) {
  const { items, paletteSets } = catalog;
  const pieces = {};
  const tags = new Set();
  const errors = [];
  for (const [id, colors, variantWord, exactVariant] of entries) {
    const item = items[id];
    if (!item) { errors.push(`no existe ${id}`); continue; }
    if (!item.b.includes(bodyType)) errors.push(`${id} no tiene versión ${bodyType}`);
    if (pieces[item.t]) errors.push(`${id} choca con ${pieces[item.t].id} en ${item.t}`);
    const piece = { id };
    if (item.v) {
      const match = exactVariant ? item.v.find((v) => v.id === exactVariant) : variantWord ? item.v.find((v) => v.id.split(/[ _]/).includes(variantWord)) : null;
      if ((variantWord || exactVariant) && !match) errors.push(`${id} no tiene variante "${variantWord ?? exactVariant}"`);
      piece.variant = (match ?? item.v[0]).id;
    }
    if (colors) {
      for (const [key, palette] of Object.entries(colors)) {
        const channel = item.ch?.find((ch) => ch.k === key && !ch.g);
        if (!channel) { errors.push(`${id} no tiene el canal ${key}`); continue; }
        if (!(paletteSets[channel.o] ?? []).includes(palette)) { errors.push(`${id}: ${palette} no sirve para ${key}`); continue; }
        piece.colors = { ...(piece.colors ?? {}), [key]: palette };
      }
    }
    pieces[item.t] = piece;
    for (const tag of item.tg ?? []) tags.add(tag);
  }
  for (const piece of Object.values(pieces)) {
    for (const tag of items[piece.id]?.rq ?? []) if (!tags.has(tag)) errors.push(`${piece.id} requiere "${tag}"`);
    const base = items[piece.id]?.nd;
    if (base && !pieces[base]) errors.push(`${piece.id} va sobre ${base} y no lo lleva`);
  }
  return { pieces, tags, errors };
}

/** Configuración de vista previa: lo que se vende más la base visible (sombra, cuerpo, cara). */
export function previewConfig(def, pieces, tags) {
  return {
    v: 1,
    bodyType: def.bodyType,
    skin: def.skin ?? "body.ulpc.light",
    eyes: def.eyes ?? "eye.ulpc.brown",
    animation: "idle",
    pieces: {
      shadow: { id: "shadow" },
      ...(pieces.body ? {} : { body: { id: "body" } }),
      ...(tags.has("human") && !pieces.expression ? { expression: { id: "face_neutral" } } : {}),
      ...pieces,
    },
  };
}

// --------------------------------------------------------------------------
// Personajes generados: el número N siempre da el mismo personaje
// --------------------------------------------------------------------------
export const GENERATED_COUNT = 150000;
const GENERATED_SEED = 20261214;

const SYLLABLES_A = ["Ka", "Lu", "Mi", "Ta", "Ro", "Ze", "Ni", "Va", "Sa", "Bru", "Dra", "Eli", "Fen", "Gal", "Iri", "Jo", "Kel", "Lia", "Mar", "Nor", "Ori", "Pe", "Quin", "Rha", "Sil", "Tor", "Ul", "Vel", "Xi", "Yar", "Zan", "Ari", "Bel", "Cai", "Dan", "Ema", "Fa", "Gio", "Ha", "Isa"];
const SYLLABLES_B = ["ra", "lo", "na", "rik", "len", "mar", "dor", "via", "sha", "ton", "ria", "nel", "dra", "mir", "las", "ren", "tha", "vin", "zo", "bel", "cio", "dan", "go", "ka", "li", "mo", "nia", "pa", "ro", "sa"];
const SYLLABLES_C = ["", "", "", "n", "s", "r", "l", "x", "th", "nd"];

const SYLLABLES_D = ["", "ia", "on", "el", "ar", "is", "or", "an", "us"];

/** Nombre propio distinto para cada número de personaje (sistema de base mixta). */
function uniqueName(index) {
  const shuffled = (index * 7919) % GENERATED_COUNT;
  const a = shuffled % SYLLABLES_A.length;
  const b = Math.floor(shuffled / SYLLABLES_A.length) % SYLLABLES_B.length;
  const c = Math.floor(shuffled / (SYLLABLES_A.length * SYLLABLES_B.length)) % SYLLABLES_C.length;
  const d = Math.floor(shuffled / (SYLLABLES_A.length * SYLLABLES_B.length * SYLLABLES_C.length)) % SYLLABLES_D.length;
  return SYLLABLES_A[a] + SYLLABLES_B[b] + SYLLABLES_D[d] + SYLLABLES_C[c];
}

function hashIndex(index) {
  let h = (GENERATED_SEED ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

const hairPools = new WeakMap();
function hairPool(catalog, bodyType) {
  let byType = hairPools.get(catalog);
  if (!byType) { byType = {}; hairPools.set(catalog, byType); }
  if (!byType[bodyType]) {
    const hairGroups = ["corto", "largo", "recogido", "afro"];
    byType[bodyType] = Object.keys(catalog.items).filter((id) => hairGroups.includes(catalog.items[id].g) && catalog.items[id].b.includes(bodyType));
  }
  return byType[bodyType];
}

const FLAIR = [
  ["wings_feathered", "wings_bat", "wings_pixie", "wings_monarch", "wings_dragonfly", "wings_lunar", "wings_lizard"],
  ["cape_solid", "cape_tattered"],
  ["neck_amulet_star", "neck_gem_pearl", "neck_necklace", "neck_scarf", "neck_charm_star", "neck_amulet_dangle"],
  ["facial_glasses_round", "facial_glasses_sunglasses", "facial_glasses_shades", "facial_eyepatch_left", "facial_monocle_right"],
  ["tail_cat", "tail_wolf_fluffy", "tail_lizard"],
  ["head_horns_curled", "head_horns_backwards"],
  ["backpack", "backpack_squarepack", "backpack_jetpack", "quiver"],
  ["hat_formal_crown", "hat_magic_wizard", "hat_cap_cavalier", "hat_formal_tophat", "hat_bandana_pirate", "hat_holiday_christmas"],
  ["arms_bracers", "arms_gloves", "wrists_cuffs"],
  ["shoulders_pauldrons", "shoulders_epaulets", "shoulders_mantal"],
];

const weighted = (list) => list.flatMap((entry) => Array(entry.weight ?? 1).fill(entry));
const ARCHETYPE_POOL = weighted(ARCHETYPES);
const RACE_POOL = weighted(RACES);

/** Arma una propuesta de personaje (sin validar) con el azar dado. */
function proposeCharacter(catalog, rng, index) {
  const { items, paletteSets } = catalog;
  const arch = rng.pick(ARCHETYPE_POOL);
  const race = rng.pick(RACE_POOL);
  const theme = rng.pick(THEMES);
  const roll = rng.next();
  const bodyType = (arch.family === "Guerreros" || arch.id === "arcangel" || arch.id === "valquiria") && roll < 0.18 ? "muscular" : roll < 0.59 ? "male" : "female";
  const headType = bodyType === "female" ? "female" : "male";
  const fits = (id) => items[id] && items[id].b.includes(bodyType);

  const paletteFor = (channel, color) => {
    const set = paletteSets[channel.o] ?? [];
    const material = channel.m;
    const names = material === "metal" ? theme.metal : material === "hair" ? theme.hair : color === "cloth2" ? [...theme.cloth].reverse() : theme.cloth;
    const options = names.map((name) => `${material}.ulpc.${name}`).filter((id) => set.includes(id));
    if (options.length) return color === "cloth2" ? options[0] : rng.pick(options);
    const ulpc = set.filter((id) => id.includes(".ulpc."));
    return rng.pick(ulpc.length ? ulpc : set);
  };
  const variantFor = (item) => {
    if (!item.v) return null;
    const matches = item.v.filter((v) => v.id.split(/[ _]/).some((word) => theme.words.includes(word)));
    return (matches.length && rng.chance(0.8) ? rng.pick(matches) : rng.pick(item.v)).id;
  };

  const entries = [];
  const usedSlots = new Set();
  const add = (id, colorKind) => {
    const item = items[id];
    if (!item || !fits(id) || usedSlots.has(item.t)) return false;
    const colors = {};
    for (const channel of item.ch ?? []) if (!channel.g) colors[channel.k] = paletteFor(channel, colorKind);
    entries.push([id, Object.keys(colors).length ? colors : null, null, variantFor(item)]);
    usedSlots.add(item.t);
    return true;
  };

  if (race.body) add(race.body);
  add(rng.pick(race.heads[headType] ?? race.heads.male));
  for (const group of race.extra ?? []) if (rng.chance(0.8)) add(rng.pick(group));

  const slotEntries = Object.entries(arch.slots);
  const isAddonSpec = (spec) => spec.ids.some((id) => items[id]?.nd);
  for (const [slotKey, spec] of [...slotEntries.filter(([, s]) => !isAddonSpec(s)), ...slotEntries.filter(([, s]) => isAddonSpec(s))]) {
    if (!rng.chance(spec.p)) continue;
    const candidates = rng.shuffle(spec.ids.filter((id) => fits(id) && (!items[id].nd || usedSlots.has(items[id].nd))));
    const colorKind = SECONDARY_SLOTS.has(slotKey) && spec.color === "cloth" ? "cloth2" : spec.color;
    for (const id of candidates) if (add(id, colorKind)) break;
  }

  // Combinaciones atrevidas: a veces un toque extra de otro estilo (alas, capa, joyas, cola…).
  if (rng.chance(0.4)) {
    const flair = rng.shuffle(FLAIR);
    let extra = 1 + Math.floor(rng.next() * 3);
    for (const group of flair) {
      if (extra <= 0) break;
      const options = group.filter((id) => fits(id) && !usedSlots.has(items[id]?.t) && (!items[id]?.nd || usedSlots.has(items[id].nd)));
      if (options.length && add(rng.pick(options), rng.chance(0.5) ? "cloth" : "cloth2")) extra--;
    }
  }

  if (race.human && !usedSlots.has("hair") && rng.chance(0.88)) {
    const pool = hairPool(catalog, bodyType);
    if (pool.length) {
      const hairId = rng.pick(pool);
      const item = items[hairId];
      const channel = item.ch?.find((ch) => !ch.g);
      const hairName = rng.chance(0.65) ? rng.pick(NATURAL_HAIR) : rng.pick(theme.hair);
      const paletteId = channel ? `hair.ulpc.${hairName}` : null;
      const colors = channel && paletteSets[channel.o]?.includes(paletteId) ? { [channel.k]: paletteId } : null;
      entries.push([hairId, colors, null, item.v ? rng.pick(item.v).id : null]);
      usedSlots.add("hair");
    }
  }
  if (race.human && rng.chance(0.35)) add(rng.pick(["face_happy", "face_angry", "face_happy2", "face_shame", "face_blush", "face_look_r"]));

  const hasTorso = ["clothes", "armour", "dress", "jacket", "chainmail"].some((slot) => usedSlots.has(slot)) || race.body;
  if (!hasTorso) return null;

  const female = bodyType === "female";
  const given = uniqueName(index);
  const title = female ? arch.f : arch.m;
  const raceWord = female ? race.f : race.m;
  const tagline = TAGLINES[arch.id]?.[Math.floor(rng.next() * TAGLINES[arch.id].length)] ?? "Listo para la aventura";
  return {
    bodyType,
    skin: rng.pick(race.skins),
    eyes: rng.pick(["eye.ulpc.blue", "eye.ulpc.brown", "eye.ulpc.green", "eye.ulpc.gray", "eye.ulpc.purple", "eye.ulpc.red", "eye.ulpc.yellow"]),
    pieces: entries,
    family: arch.family,
    race: race.label,
    season: arch.season,
    name: `${given}, ${[title.toLocaleLowerCase("es"), raceWord, theme.epithet].filter(Boolean).join(" ")}`,
    tagline,
  };
}

/**
 * Personaje generado número `index` (0 … GENERATED_COUNT-1), o null.
 * data = { free: string[], piecePrices: Record<string, number> }.
 */
export function generatedCharacter(catalog, data, index) {
  if (!Number.isInteger(index) || index < 0 || index >= GENERATED_COUNT) return null;
  const rng = createRng(hashIndex(index));
  const free = new Set(data.free);
  for (let attempt = 0; attempt < 40; attempt++) {
    const def = proposeCharacter(catalog, rng, index);
    if (!def) continue;
    const { pieces, tags, errors } = buildPieces(catalog, def.bodyType, def.pieces);
    if (errors.length) continue;
    const items = Object.values(pieces).map((p) => p.id).filter((id) => !free.has(id) && data.piecePrices[id] !== undefined);
    if (items.length < 3) continue;
    const { full, price } = bundlePrice(items, data.piecePrices);
    if (!BASE_BODY_TYPES.includes(def.bodyType)) items.push(bodyTypeItem(def.bodyType));
    return {
      id: `char:gen-${index}`,
      index,
      // Si el nombre coincide con el de otro personaje, se le agrega un número (lo calcula el generador).
      name: data.renames?.[index] ? `${def.name} ${data.renames[index]}` : def.name,
      tagline: def.tagline,
      family: def.family,
      race: def.race,
      ...(def.season ? { season: def.season } : {}),
      price,
      fullPrice: full,
      rarity: characterRarity(price),
      items,
      preview: previewConfig(def, pieces, tags),
    };
  }
  return null;
}

/** "char:gen-123" → 123 (o null). */
export function generatedIndexOf(offerId) {
  const match = /^char:gen-(\d{1,6})$/.exec(offerId);
  return match ? Number(match[1]) : null;
}

export const TAGLINES = {
  caballero: ["Acero pulido y juramento firme", "Defiende la muralla hasta el amanecer", "Escudo al frente, siempre"],
  barbaro: ["Fuerza bruta y cero paciencia", "Viene de las tierras sin mapa"],
  vikingo: ["Remo, hacha y canciones de guerra", "Cruzó el mar helado para llegar aquí"],
  legionario: ["Formación cerrada, paso firme", "Disciplina de las legiones antiguas"],
  samurai: ["Calma antes del primer corte", "Honor en cada paso"],
  pirata: ["Mapa robado y sonrisa torcida", "Navega donde no hay ley", "Busca el tesoro que nadie encontró"],
  mosquetero: ["Uno para todos y espada para cada uno", "Duelos al amanecer"],
  mago: ["Conoce más hechizos que fórmulas", "Su bastón brilla cuando acierta", "Lee estrellas y apuntes por igual"],
  druida: ["Habla con los árboles del valle", "Guardián del bosque viejo"],
  nigromante: ["Estudia lo que otros temen", "Sus apuntes están escritos en sombra"],
  arquero: ["Nunca falla el primer disparo", "Ojo de halcón, pulso tranquilo"],
  cazador: ["Sigue huellas que nadie ve", "Paciencia de sobra"],
  explorador: ["Siempre hay otro mapa por llenar", "Mochila lista desde ayer"],
  asesino: ["Silencioso como una página en blanco", "Llega sin que lo escuches"],
  guardia: ["Nadie pasa sin contraseña", "Turno de noche en la puerta norte"],
  gladiador: ["La arena es su escenario", "Gana con el público de su lado"],
  minero: ["Encuentra oro donde otros ven piedra", "Pico al hombro y lámpara encendida"],
  granjero: ["Cosecha lo que siembra", "Madruga más que el gallo"],
  herrero: ["Forja cada pieza a mano", "Martillo y yunque, sin descanso"],
  lenador: ["Tala, carga y vuelve a empezar", "Huele a pino recién cortado"],
  noble: ["Modales impecables y bolsillos llenos", "Siempre bien vestido para la ocasión"],
  monarca: ["Gobierna con corona y calma", "Su palabra es ley en el reino"],
  bardo: ["Convierte cada derrota en canción", "Afina el laúd antes del duelo"],
  monje: ["Medita entre examen y examen", "Disciplina tranquila"],
  marinero: ["Huele a sal y a viaje largo", "Conoce cada nudo del barco"],
  estudiante: ["Rumbo al puntaje perfecto", "Simulacro hecho, café servido", "Apuntes al día y mochila lista"],
  nomada: ["Cruza dunas sin perder el rumbo", "Su casa es el camino"],
  hada: ["Deja polvo brillante por donde pasa", "Pequeña, rápida y traviesa"],
  angel: ["Alas blancas y voluntad de acero", "Vigila desde lo alto"],
  jinete: ["Vuela sobre las nubes del reino", "Domó al dragón más terco"],
  demonio: ["Cuernos, cola y cero miedo", "Viene del fuego de abajo"],
  espacial: ["Despega con el propulsor encendido", "Llegó de otra galaxia a estudiar"],
  espantapajaros: ["Asusta cuervos y también rivales", "Paja por dentro, valor por fuera"],
  navidad: ["Reparte regalos en diciembre", "Taller abierto toda la temporada"],
  arcangel: ["Lidera las legiones del cielo", "Su espada brilla como el amanecer"],
  serafin: ["Canta y las nubes se abren", "Luz pura en cada pluma"],
  angel_caido: ["Cayó del cielo y no se arrepiente", "Alas oscuras, mirada firme"],
  guardian: ["Te cuida en cada simulacro", "Nunca deja a nadie atrás"],
  valquiria: ["Elige a los valientes", "Vuela sobre el campo de batalla"],
  paladin: ["Fe, escudo y martillo", "Protege a los que estudian de noche"],
  ninja: ["Nadie lo vio llegar", "Silencio, sombra y katana"],
  sacerdote: ["Bendice cada examen", "Su luz cura las malas notas"],
  profesor: ["Explica el ICFES como nadie", "Tiza en mano y paciencia infinita"],
  detective: ["Ninguna pista se le escapa", "Resuelve el caso antes del recreo"],
  cocinero: ["Su sopa sube el ánimo", "Cocina para toda la aldea"],
  alquimista: ["Mezcla fórmulas y pociones", "Convierte apuntes en oro"],
  ladron: ["Roba miradas, no puntos", "Entra y sale sin ruido"],
  jardinero: ["Hace florecer el jardín del colegio", "Riega ideas cada mañana"],
  emperador: ["Gobierna un imperio de estudiantes", "Corona, capa y mirada firme"],
  carpintero: ["Construye lo que imagina", "Martillo, sierra y precisión"],
  cazadragones: ["Ha visto dragones de cerca", "Escamas en la mochila como trofeo"],
  brujo: ["Su caldero nunca se apaga", "Conjura respuestas difíciles"],
  fantasma: ["Navega entre la niebla", "Su barco aparece a medianoche"],
  tribal: ["Fuerza de la selva", "Lleva los colores de su clan"],
  aldeano: ["Vive tranquilo en la aldea", "Saluda a todos en el mercado"],
  mercader: ["Siempre tiene algo para vender", "Regatea hasta el último centavo"],
  pescador: ["Madruga para la mejor pesca", "Paciencia de río"],
};

// --------------------------------------------------------------------------
// Linajes: razas y complexiones que se desbloquean en el Mercado
// --------------------------------------------------------------------------
export const BASE_BODY_TYPES = ["male", "female"];
export const bodyTypeItem = (bodyType) => `bodytype-${bodyType}`;

/** ¿Puede usar esta complexión? Hombre y mujer son de todos; el resto se compra. */
export function bodyTypeUsable(bodyType, usable) {
  return BASE_BODY_TYPES.includes(bodyType) || usable.has(bodyTypeItem(bodyType));
}

const LINEAGE_DEFS = [
  { race: "veterano", name: "Sabiduría veterana", tagline: "Canas, arrugas y mil simulacros encima", price: 180 },
  { race: "oveja", name: "Linaje lanudo", tagline: "Suave por fuera, terco por dentro", price: 200 },
  { race: "raton", name: "Linaje roedor", tagline: "Pequeño, veloz y siempre con hambre de saber", price: 220 },
  { race: "conejo", name: "Linaje conejo", tagline: "Orejas largas para escuchar cada pista", price: 220 },
  { race: "duende", name: "Linaje duende", tagline: "Travieso, astuto y con orejas puntiagudas", price: 300 },
  { race: "jabali", name: "Linaje jabalí", tagline: "Colmillos firmes y carácter de hierro", price: 300 },
  { race: "elfo", name: "Linaje élfico", tagline: "Orejas finas y memoria de mil años", price: 350 },
  { race: "trol", name: "Linaje trol", tagline: "Grande, tranquilo y casi indestructible", price: 380 },
  { race: "orco", name: "Sangre orca", tagline: "Colmillos, fuerza y ganas de pelear", price: 420 },
  { race: "monstruo", name: "Linaje cosido", tagline: "Hecho de retazos y relámpagos", price: 450 },
  { race: "zombi", name: "Linaje no muerto", tagline: "Estudia hasta el amanecer… y después también", price: 480 },
  { race: "lobo", name: "Linaje licántropo", tagline: "Aúlla con la luna llena", price: 520 },
  { race: "minotauro", name: "Linaje minotauro", tagline: "Cuernos de toro y fuerza de laberinto", price: 560 },
  { race: "esqueleto", name: "Linaje esquelético", tagline: "Puro hueso, cero miedo", price: 600 },
  { race: "calabaza", name: "Linaje calabaza", tagline: "Una sonrisa encendida todo el año", price: 650 },
  { race: "vampiro", name: "Linaje vampírico", tagline: "Elegante, pálido y nocturno", price: 680 },
  { race: "dragon", name: "Linaje dracónido", tagline: "Escamas, cola y aliento de fuego", price: 720 },
  { race: "alien", name: "Linaje estelar", tagline: "Llegó de otra galaxia a sacar 500", price: 900 },
];

const BODY_LINEAGES = [
  { bodyType: "teen", name: "Complexión juvenil", tagline: "Más bajito y ágil", price: 250 },
  { bodyType: "child", name: "Complexión infantil", tagline: "Pequeño, rápido y adorable", price: 250 },
  { bodyType: "pregnant", name: "Complexión gestante", tagline: "Una silueta para cada historia", price: 300 },
  { bodyType: "muscular", name: "Complexión atlética", tagline: "Hombros anchos y brazos fuertes", price: 400 },
];

/** Kit inicial adaptado a otra complexión: lo que no le sirve se cambia por ropa gratis compatible. */
function dressFor(catalog, data, basePieces, bodyType) {
  const { items } = catalog;
  const pieces = {};
  for (const [slot, piece] of Object.entries(basePieces)) if (items[piece.id]?.b.includes(bodyType)) pieces[slot] = piece;
  for (const id of data.free) {
    const item = items[id];
    if (item && item.b.includes(bodyType) && !pieces[item.t] && ["clothes", "legs", "head", "hair"].includes(item.t)) pieces[item.t] = { id, ...(item.v ? { variant: item.v[0].id } : {}) };
  }
  return pieces;
}

const lineageRarity = (price) => (price < 230 ? "common" : price < 320 ? "uncommon" : price < 460 ? "rare" : price < 620 ? "epic" : price < 800 ? "legendary" : "mythic");

/** Linajes a la venta (razas y complexiones), con su vista previa sobre el kit inicial. */
export function lineages(catalog, data, starter) {
  const { items } = catalog;
  const result = [];
  const basePieces = { ...(starter?.pieces ?? {}) };
  for (const def of LINEAGE_DEFS) {
    const race = RACES.find((r) => r.id === def.race);
    if (!race) continue;
    const heads = [...new Set([...(race.heads.male ?? []), ...(race.heads.female ?? [])])];
    const children = heads.map((h) => `${h.replace(/_(male|female)$/, "")}_child`).filter((h) => items[h]);
    const extras = (race.extra ?? []).flat().filter((id) => items[id]);
    const owned = [...heads, ...children, ...extras, ...(race.body ? [race.body] : [])].filter((id) => items[id] && !data.free.includes(id));
    if (!owned.length) continue;
    const pieces = { ...basePieces, head: { id: heads[0] } };
    if (race.body) pieces.body = { id: race.body };
    for (const group of race.extra ?? []) {
      const id = group.find((g) => items[g]);
      if (id) pieces[items[id].t] = { id, ...(items[id].v ? { variant: items[id].v[0].id } : {}) };
    }
    if (!race.human) { delete pieces.expression; delete pieces.hair; }
    result.push({
      id: `char:linaje-${def.race}`,
      name: def.name,
      tagline: def.tagline,
      family: "Linajes",
      race: race.label,
      lineage: true,
      price: def.price,
      fullPrice: owned.reduce((sum, id) => sum + (data.piecePrices[id] ?? 0), 0),
      rarity: lineageRarity(def.price),
      items: owned,
      preview: { v: 1, bodyType: "male", skin: race.skins[0], eyes: "eye.ulpc.brown", animation: "idle", pieces },
    });
  }
  for (const def of BODY_LINEAGES) {
    result.push({
      id: `char:cuerpo-${def.bodyType}`,
      name: def.name,
      tagline: def.tagline,
      family: "Linajes",
      race: "Complexiones",
      lineage: true,
      price: def.price,
      fullPrice: def.price,
      rarity: lineageRarity(def.price),
      items: [bodyTypeItem(def.bodyType)],
      preview: { v: 1, bodyType: def.bodyType, skin: "body.ulpc.light", eyes: "eye.ulpc.brown", animation: "idle", pieces: dressFor(catalog, data, basePieces, def.bodyType) },
    });
  }
  return result;
}
