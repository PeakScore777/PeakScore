/**
 * Generador de personajes armados para la tienda de avatares.
 *
 * Combina arquetipos (caballero, pirata, maga…), razas (orco, elfa, lobo…) y
 * temas de color con un generador pseudoaleatorio con semilla, así que el
 * resultado es siempre el mismo. Cada personaje se valida contra el catálogo
 * real en build-avatar-shop.mjs; los inválidos o repetidos se descartan.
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
];

/** Piezas que se pintan con el color secundario del tema. */
const SECONDARY_SLOTS = new Set(["legs", "shoes", "belt", "sash", "cape_trim", "vest", "neck", "gloves", "arms"]);

/**
 * Genera definiciones de personajes (mismo formato que CHARACTERS) a partir
 * de arquetipos y razas. `isValid(def)` debe devolver true si la combinación
 * existe en el catálogo; las inválidas se descartan.
 */
export function generateCharacters({ catalog, target, seed = 20261214, isValid, takenNames, takenKeys }) {
  const rng = createRng(seed);
  const { items, paletteSets } = catalog;
  const results = [];
  const weighted = (list) => list.flatMap((entry) => Array(entry.weight ?? 1).fill(entry));
  const archetypes = weighted(ARCHETYPES);
  const races = weighted(RACES);
  const places = ["del norte", "del sur", "del valle", "de las cumbres", "del puerto", "de la frontera", "del reino", "de la isla", "del desierto", "de la ciudadela", "del pantano", "de la llanura", "de los acantilados", "del bosque viejo", "de la torre", "del faro"];
  let attempts = 0;

  const paletteFor = (channel, theme, color) => {
    const set = paletteSets[channel.o] ?? [];
    const material = channel.m;
    let names;
    if (material === "metal") names = theme.metal;
    else if (material === "hair") names = theme.hair;
    else names = color === "cloth2" ? [...theme.cloth].reverse() : theme.cloth;
    const options = names.map((name) => `${material}.ulpc.${name}`).filter((id) => set.includes(id));
    if (options.length) return color === "cloth2" ? options[0] : rng.pick(options);
    const ulpc = set.filter((id) => id.includes(".ulpc."));
    return rng.pick(ulpc.length ? ulpc : set);
  };

  const variantFor = (item, theme) => {
    if (!item.v) return null;
    const matches = item.v.filter((v) => v.id.split(/[ _]/).some((word) => theme.words.includes(word)));
    return (matches.length ? rng.pick(matches) : rng.pick(item.v)).id;
  };

  while (results.length < target && attempts < target * 40) {
    attempts++;
    const arch = rng.pick(archetypes);
    const race = rng.pick(races);
    const theme = rng.pick(THEMES);
    const bodyType = rng.chance(0.5) ? "male" : "female";
    const fits = (id) => items[id] && items[id].b.includes(bodyType);

    const entries = [];
    const usedSlots = new Set();
    const add = (id, colorKind) => {
      const item = items[id];
      if (!item || !fits(id) || usedSlots.has(item.t)) return false;
      const colors = {};
      for (const channel of item.ch ?? []) {
        if (channel.g) continue;
        colors[channel.k] = paletteFor(channel, theme, colorKind === "cloth2" ? "cloth2" : colorKind);
      }
      const variant = variantFor(item, theme);
      entries.push([id, Object.keys(colors).length ? colors : null, null, variant]);
      usedSlots.add(item.t);
      return true;
    };

    // Raza: cabeza, cuerpo especial y rasgos propios
    const head = rng.pick(race.heads[bodyType] ?? race.heads.male);
    if (race.body) add(race.body);
    add(head);
    for (const group of race.extra ?? []) if (rng.chance(0.8)) add(rng.pick(group));

    // Arquetipo: primero las piezas base y luego los complementos
    const slotEntries = Object.entries(arch.slots);
    const baseFirst = [...slotEntries.filter(([, spec]) => !spec.ids.some((id) => items[id]?.nd)), ...slotEntries.filter(([, spec]) => spec.ids.some((id) => items[id]?.nd))];
    for (const [slotKey, spec] of baseFirst) {
      if (!rng.chance(spec.p)) continue;
      const candidates = rng.shuffle(spec.ids.filter((id) => fits(id) && (!items[id].nd || usedSlots.has(items[id].nd))));
      const colorKind = SECONDARY_SLOTS.has(slotKey) && spec.color === "cloth" ? "cloth2" : spec.color;
      for (const id of candidates) if (add(id, colorKind)) break;
    }

    // Peinado y expresión para quienes los usan
    if (race.human && !usedSlots.has("hair") && rng.chance(0.85)) {
      const hairGroups = ["corto", "largo", "recogido", "afro"];
      const pool = Object.keys(items).filter((id) => hairGroups.includes(items[id].g) && fits(id));
      const hairId = rng.pick(pool);
      const item = items[hairId];
      const channel = item.ch?.[0];
      const hairName = rng.chance(0.7) ? rng.pick(NATURAL_HAIR) : rng.pick(theme.hair);
      const paletteId = channel ? `hair.ulpc.${hairName}` : null;
      const colors = channel && paletteSets[channel.o]?.includes(paletteId) ? { [channel.k]: paletteId } : null;
      entries.push([hairId, colors, null, item.v ? rng.pick(item.v).id : null]);
      usedSlots.add("hair");
    }
    if (race.human && rng.chance(0.35)) add(rng.pick(["face_happy", "face_angry", "face_happy2", "face_shame", "face_blush", "face_look_r"]));

    // Debe vestir algo de torso y algo de piernas para no parecer incompleto.
    const hasTorso = ["clothes", "armour", "dress", "jacket", "chainmail"].some((slot) => usedSlots.has(slot)) || race.body;
    if (!hasTorso) continue;

    const def = {
      bodyType,
      skin: rng.pick(race.skins),
      eyes: rng.pick(["eye.ulpc.blue", "eye.ulpc.brown", "eye.ulpc.green", "eye.ulpc.gray", "eye.ulpc.purple", "eye.ulpc.red", "eye.ulpc.yellow"]),
      pieces: entries,
      archetype: arch.id,
      family: arch.family,
      race: race.id,
      raceLabel: race.label,
      ...(arch.season ? { season: arch.season } : {}),
    };

    const key = entries.map(([id]) => id).filter((id) => !id.startsWith("heads_human_male") || id !== "heads_human_male").sort().join("|");
    if (takenKeys.has(key)) continue;
    if (!isValid(def)) continue;

    const title = bodyType === "male" ? arch.m : arch.f;
    const raceWord = bodyType === "male" ? race.m : race.f;
    let name = [title, raceWord, theme.epithet].filter(Boolean).join(" ");
    if (takenNames.has(name)) {
      const variants = rng.shuffle(places).map((place) => `${name} ${place}`);
      name = variants.find((candidate) => !takenNames.has(candidate)) ?? null;
    }
    if (!name) continue;

    takenKeys.add(key);
    takenNames.add(name);
    results.push({ ...def, id: `gen-${String(results.length + 1).padStart(4, "0")}`, name });
  }

  return results;
}
