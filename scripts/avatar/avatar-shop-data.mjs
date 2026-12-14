/**
 * Datos de la tienda de avatares de PeakScore.
 *
 * - FREE_ITEMS: el "kit de mendigo" que todos tienen desde el inicio.
 * - GROUP_PRICES: precio en PeakCoins de cada pieza suelta según su sección.
 * - CHARACTERS: personajes completos. Comprarlos desbloquea todas sus piezas.
 *
 * `node scripts/avatar/build-avatar-shop.mjs` valida todo contra el catálogo
 * y genera public/avatar-assets/lpc/shop.json y la semilla SQL de precios.
 * El precio que se cobra siempre sale de la base de datos, nunca del navegador.
 */

/** Kit gratuito: un personaje sencillo, un peinado por complexión y ropa de mendigo. */
export const FREE_ITEMS = [
  "body",
  "shadow",
  "heads_human_male",
  "heads_human_female",
  "heads_human_male_small",
  "heads_human_female_small",
  "heads_human_child",
  "face_neutral",
  "hair_unkempt", // peinado masculino gratuito
  "hair_long_messy", // peinado femenino gratuito
  "torso_clothes_shortsleeve",
  "legs_shorts",
  "belt_loose",
  "torso_clothes_child_shirt",
  "legs_childpants",
  "legs_pregnantpants",
];

/** Aspecto inicial: ropa gastada en tonos tierra. */
export const STARTER_AVATAR = {
  bodyType: "male",
  skin: "body.ulpc.light",
  eyes: "eye.ulpc.brown",
  pieces: {
    shadow: { id: "shadow" },
    body: { id: "body" },
    head: { id: "heads_human_male" },
    expression: { id: "face_neutral" },
    hair: { id: "hair_unkempt", colors: { color_1: "hair.ulpc.dark_brown" } },
    clothes: { id: "torso_clothes_shortsleeve", colors: { color_1: "cloth.ulpc.walnut" } },
    legs: { id: "legs_shorts", colors: { color_1: "cloth.ulpc.leather" } },
    belt: { id: "belt_loose" },
  },
};

/** PeakCoins por pieza suelta, según la sección del catálogo. */
export const GROUP_PRICES = {
  piel: 320, cabezas: 260, expresion: 40, ojos: 60, nariz: 40, orejas: 120, cuernos: 160, colas: 220, extras: 80,
  corto: 90, largo: 110, recogido: 110, afro: 110, mechones: 60, vello: 70,
  camisas: 80, abrigos: 150, vestidos: 170, armaduras: 230, pantalones: 70, faldas: 80, cintura: 50, calzado: 70, manos: 60,
  alas: 420, capas: 190, espalda: 150, sombreros: 150, cascos: 230, tocados: 90, joyas: 70, rostro: 80,
  escudos: 210, blasones: 60, espadas: 230, contundentes: 210, astas: 230, distancia: 230, magia: 250, herramientas: 120,
};

/** Personajes armados. `v` elige la primera variante que contiene esa palabra. */
export const CHARACTERS = [
  {
    id: "cacique-dorado",
    name: "Cacique de El Dorado",
    tagline: "Cubierto de oro para entrar a la laguna sagrada.",
    bodyType: "male",
    skin: "body.ulpc.bronze",
    pieces: [
      ["heads_human_male"], ["hair_long", { color_1: "hair.ulpc.black" }], ["hat_formal_crown", null, null, "crown_gold"],
      ["torso_clothes_sleeveless2", { color_1: "cloth.ulpc.yellow" }], ["neck_necklace_chain", null, "gold"],
      ["facial_earrings_moon", null, "gold"], ["arms_bracers", { color_1: "cloth.ulpc.yellow" }],
      ["legs_skirts_legion", { color_1: "cloth.ulpc.yellow" }], ["feet_sandals"], ["wings_feathered", null, "blonde"],
      ["shoulders_pauldrons", { color_1: "metal.ulpc.gold" }], ["cape_solid", { color_1: "cloth.ulpc.orange" }],
      ["arms_armour", { color_1: "metal.ulpc.gold" }], ["neck_amulet_star"],
      ["shield_round", null, "gold"], ["weapon_polearm_spear", null, "gold"],
    ],
  },
  {
    id: "guerrero-jaguar",
    name: "Guerrero jaguar",
    tagline: "Caza entre la niebla con lanza y escudo de oro.",
    bodyType: "male",
    skin: "body.ulpc.brown",
    pieces: [
      ["heads_human_male"], ["hair_plain", { color_1: "hair.ulpc.black" }], ["head_ears_cat", null, "blonde"], ["tail_cat", null, "blonde"],
      ["torso_armour_leather"], ["arms_bracers", { color_1: "cloth.ulpc.leather" }], ["legs_shorts", { color_1: "cloth.ulpc.walnut" }],
      ["feet_sandals"], ["neck_necklace_beaded_large"], ["shoulders_pauldrons", { color_1: "metal.ulpc.bronze" }],
      ["cape_solid", { color_1: "cloth.ulpc.orange" }], ["shield_round", null, "gold"], ["weapon_polearm_longspear", null, "gold"],
    ],
  },
  {
    id: "chamana-laguna",
    name: "Chamana de la laguna",
    tagline: "Habla con los espíritus del agua y de la selva.",
    bodyType: "female",
    skin: "body.ulpc.amber",
    pieces: [
      ["heads_human_female"], ["hair_long", { color_1: "hair.ulpc.black" }], ["hat_headband_thick"],
      ["torso_clothes_robe", null, null, "forest green"], ["neck_necklace_beaded_large"], ["facial_earrings_emerald", null, "green"],
      ["feet_sandals"], ["wings_feathered", null, "chestnut"], ["cape_solid", { color_1: "cloth.ulpc.forest" }],
      ["arms_bracers", { color_1: "cloth.ulpc.forest" }], ["weapon_magic_loop"],
    ],
  },
  {
    id: "guardiana-niebla",
    name: "Guardiana de la niebla",
    tagline: "Vigila las ruinas desde lo alto de los árboles.",
    bodyType: "female",
    skin: "body.ulpc.olive",
    pieces: [
      ["heads_human_female"], ["hair_high_ponytail", { color_1: "hair.ulpc.black" }], ["hat_headband_tied"],
      ["torso_clothes_sleeveless", null, "forest"], ["torso_armour_leather"], ["legs_skirts_slit", { color_1: "cloth.ulpc.leather" }],
      ["arms_bracers", { color_1: "cloth.ulpc.leather" }], ["neck_necklace_simple", null, "gold"], ["feet_sandals"],
      ["cape_solid", { color_1: "cloth.ulpc.forest" }], ["weapon_ranged_bow_recurve", null, "gold"],
    ],
  },
  {
    id: "serpiente-templo",
    name: "Serpiente del templo",
    tagline: "Guardián escamado del oro escondido en el monte.",
    bodyType: "male",
    skin: "body.ulpc.green",
    pieces: [
      ["heads_lizard_male"], ["tail_lizard"], ["wings_feathered", null, "carrot"],
      ["torso_clothes_sleeveless2", { color_1: "cloth.ulpc.teal" }], ["legs_skirts_legion", { color_1: "cloth.ulpc.teal" }],
      ["neck_necklace_chain", null, "gold"], ["feet_sandals"], ["shoulders_pauldrons", { color_1: "metal.ulpc.gold" }],
      ["arms_bracers", { color_1: "cloth.ulpc.teal" }], ["weapon_polearm_dragonspear", null, "gold"],
    ],
  },
  {
    id: "explorador-ruinas",
    name: "Explorador de ruinas",
    tagline: "Abre trocha con su machete buscando la ciudad perdida.",
    bodyType: "male",
    skin: "body.ulpc.light",
    pieces: [
      ["heads_human_male"], ["hair_plain", { color_1: "hair.ulpc.dark_brown" }], ["hat_headband_kerchief"],
      ["torso_clothes_vest", null, "tan"], ["torso_armour_leather"], ["legs_pantaloons", { color_1: "cloth.ulpc.walnut" }],
      ["feet_boots_basic"], ["neck_necklace_beaded_small"], ["arms_bracers", { color_1: "cloth.ulpc.leather" }], ["weapon_sword_scimitar"],
    ],
  },
  {
    id: "caballero",
    name: "Caballero de la torre",
    tagline: "Armadura de placas, yelmo cerrado y escudo cometa.",
    bodyType: "male",
    skin: "body.ulpc.light",
    pieces: [
      ["heads_human_male"], ["hair_buzzcut", { color_1: "hair.ulpc.dark_brown" }],
      ["torso_armour_plate", { color_1: "metal.ulpc.steel" }], ["arms_armour", { color_1: "metal.ulpc.steel" }],
      ["shoulders_pauldrons", { color_1: "metal.ulpc.steel" }], ["legs_armour", { color_1: "metal.ulpc.steel" }],
      ["feet_armour", { color_1: "metal.ulpc.steel" }], ["hat_helmet_armet", { color_1: "metal.ulpc.steel" }],
      ["cape_solid", { color_1: "cloth.ulpc.maroon" }], ["shield_kite", null, "red"], ["weapon_sword_longsword"],
    ],
  },
  {
    id: "zombi",
    name: "Zombi del pantano",
    tagline: "Piel verdosa, ropa rota y cero ganas de estudiar.",
    bodyType: "male",
    skin: "body.ulpc.light",
    pieces: [
      ["body_zombie"], ["heads_zombie"], ["torso_clothes_shortsleeve", { color_1: "cloth.ulpc.slate" }],
      ["legs_pants", { color_1: "cloth.ulpc.walnut" }], ["cape_tattered", { color_1: "cloth.ulpc.charcoal" }],
    ],
  },
  {
    id: "esqueleto",
    name: "Esqueleto guardián",
    tagline: "Huesos, casco nasal, cimitarra y escudo redondo.",
    bodyType: "male",
    pieces: [
      ["body_skeleton"], ["heads_skeleton"], ["hat_helmet_nasal", { color_1: "metal.ulpc.iron" }],
      ["shield_round"], ["weapon_sword_scimitar"],
    ],
  },
  {
    id: "vampiro",
    name: "Conde vampiro",
    tagline: "Levita, pañuelo de cuello y capa de medianoche.",
    bodyType: "male",
    skin: "body.ulpc.light",
    pieces: [
      ["heads_vampire"], ["hair_swoop", { color_1: "hair.ulpc.raven" }], ["torso_jacket_frock", null, "black"],
      ["legs_formal", { color_1: "cloth.ulpc.black" }], ["feet_boots_basic", { color_1: "cloth.ulpc.black" }],
      ["neck_cravat", { color_1: "cloth.ulpc.white" }], ["cape_solid", { color_1: "cloth.ulpc.red" }],
    ],
  },
  {
    id: "orco",
    name: "Orco de guerra",
    tagline: "Cuero, hombreras, hacha de guerra y casco bárbaro.",
    skin: "body.ulpc.dark_green",
    bodyType: "male",
    pieces: [
      ["heads_orc_male"], ["torso_armour_leather"], ["shoulders_pauldrons", { color_1: "metal.ulpc.iron" }],
      ["legs_pants", { color_1: "cloth.ulpc.leather" }], ["feet_boots_rim", { color_1: "cloth.ulpc.leather" }],
      ["hat_helmet_barbarian"], ["shield_round"], ["weapon_blunt_waraxe"],
    ],
  },
  {
    id: "licantropo",
    name: "Licántropo",
    tagline: "Cabeza y cola de lobo con brazales de cazador.",
    skin: "body.ulpc.fur_grey",
    bodyType: "male",
    pieces: [
      ["heads_wolf_male"], ["tail_wolf", null, "brown"], ["torso_clothes_sleeveless_laced", null, "brown"],
      ["legs_pantaloons", { color_1: "cloth.ulpc.walnut" }], ["arms_bracers", { color_1: "cloth.ulpc.leather" }],
    ],
  },
  {
    id: "minotauro",
    name: "Minotauro del laberinto",
    tagline: "Armadura de legión, pezuñas y alabarda.",
    skin: "body.ulpc.fur_brown",
    bodyType: "male",
    pieces: [
      ["heads_minotaur"], ["torso_armour_legion", { color_1: "metal.ulpc.bronze" }],
      ["shoulders_legion", { color_1: "metal.ulpc.bronze" }], ["legs_skirts_legion", { color_1: "cloth.ulpc.maroon" }],
      ["feet_hoofs"], ["weapon_polearm_halberd"],
    ],
  },
  {
    id: "archimago",
    name: "Archimaga celeste",
    tagline: "Túnica azul, sombrero de estrellas y báculo nudoso.",
    bodyType: "female",
    pieces: [
      ["heads_human_female"], ["hair_long", { color_1: "hair.ulpc.white" }], ["torso_clothes_robe", null, "blue"],
      ["belt_robe"], ["hat_magic_celestial", null, "navy"], ["feet_slippers", { color_1: "cloth.ulpc.navy" }],
      ["weapon_magic_gnarled"],
    ],
  },
  {
    id: "hechicera",
    name: "Hechicera lunar",
    tagline: "Vestido con fajín, sombrero lunar y amuleto de estrella.",
    bodyType: "female",
    pieces: [
      ["heads_human_female"], ["hair_xlong_wavy", { color_1: "hair.ulpc.platinum" }], ["dress_sash", null, "purple"],
      ["hat_magic_celestial_moon", null, "purple"], ["neck_amulet_star"], ["feet_slippers", { color_1: "cloth.ulpc.purple" }],
      ["weapon_magic_loop"],
    ],
  },
  {
    id: "pirata",
    name: "Capitana pirata",
    tagline: "Tricornio de capitán, parche y sable.",
    bodyType: "female",
    pieces: [
      ["heads_human_female"], ["hair_long_tied", { color_1: "hair.ulpc.redhead" }], ["torso_clothes_blouse_longsleeve", null, "white"],
      ["belt_sash", null, "red"], ["legs_pantaloons", { color_1: "cloth.ulpc.navy" }], ["feet_boots_fold", { color_1: "cloth.ulpc.black" }],
      ["hat_tricorne_captain", null, "black"], ["facial_eyepatch_left", null, "black"], ["weapon_sword_saber"],
    ],
  },
  {
    id: "samurai",
    name: "Samurái errante",
    tagline: "Kimono, obi, moño alto y katana.",
    bodyType: "female",
    pieces: [
      ["heads_human_female"], ["hair_topknot_long", { color_1: "hair.ulpc.raven" }], ["dress_kimono", null, "navy"],
      ["belt_obi", null, "red"], ["feet_sandals", { color_1: "cloth.ulpc.walnut" }], ["weapon_sword_katana"],
    ],
  },
  {
    id: "arquera",
    name: "Arquera élfica",
    tagline: "Orejas élficas, capucha, carcaj y arco largo.",
    bodyType: "female",
    pieces: [
      ["heads_human_female"], ["head_ears_elven"], ["hair_braid", { color_1: "hair.ulpc.blonde" }],
      ["torso_armour_leather"], ["hat_hood_cloth", { color_1: "cloth.ulpc.forest" }], ["legs_leggings", { color_1: "cloth.ulpc.forest" }],
      ["feet_boots_revised", { color_1: "cloth.ulpc.leather" }], ["arms_bracers", { color_1: "cloth.ulpc.leather" }],
      ["quiver"], ["weapon_ranged_bow_great"],
    ],
  },
  {
    id: "hada",
    name: "Hada del bosque",
    tagline: "Alas de hada, corpiño y báculo simple.",
    bodyType: "female",
    pieces: [
      ["heads_human_female"], ["head_ears_elven"], ["hair_pixie", { color_1: "hair.ulpc.green" }],
      ["wings_pixie", null, "green"], ["dress_bodice", null, "green"], ["legs_leggings", { color_1: "cloth.ulpc.green" }],
      ["feet_slippers", { color_1: "cloth.ulpc.forest" }], ["weapon_magic_simple"],
    ],
  },
  {
    id: "draconido",
    name: "Dracónido",
    tagline: "Cabeza, alas y cola de dragón con lanza dracónica.",
    skin: "body.ulpc.green",
    bodyType: "male",
    pieces: [
      ["heads_lizard_male"], ["wings_lizard_alt", null, "red"], ["tail_lizard_alt", null, "red"],
      ["torso_armour_plate", { color_1: "metal.ulpc.gold" }], ["legs_pants", { color_1: "cloth.ulpc.maroon" }],
      ["weapon_polearm_dragonspear"],
    ],
  },
  {
    id: "vikingo",
    name: "Vikingo del norte",
    tagline: "Casco vikingo, cota de malla, barba y escudo redondo.",
    bodyType: "male",
    pieces: [
      ["heads_human_male"], ["hair_long", { color_1: "hair.ulpc.ginger" }], ["beards_medium", { color_1: "hair.ulpc.ginger" }],
      ["torso_clothes_longsleeve", { color_1: "cloth.ulpc.navy" }], ["torso_chainmail", { color_1: "metal.ulpc.iron" }],
      ["legs_pants", { color_1: "cloth.ulpc.walnut" }], ["feet_boots_fold", { color_1: "cloth.ulpc.leather" }],
      ["hat_helmet_barbarian_viking"], ["shield_round"], ["weapon_blunt_waraxe"],
    ],
  },
  {
    id: "legionario",
    name: "Legionario",
    tagline: "Casco, armadura y falda de legión con escudo romano.",
    bodyType: "male",
    pieces: [
      ["heads_human_male"], ["hat_helmet_legion", { color_1: "metal.ulpc.bronze" }],
      ["torso_armour_legion", { color_1: "metal.ulpc.bronze" }], ["shoulders_legion", { color_1: "metal.ulpc.bronze" }],
      ["legs_skirts_legion", { color_1: "cloth.ulpc.red" }], ["feet_sandals", { color_1: "cloth.ulpc.leather" }],
      ["shield_scutum"], ["weapon_polearm_spear"],
    ],
  },
  {
    id: "calabaza",
    name: "Espantapájaros calabaza",
    tagline: "Cabeza de calabaza, capa rota y guadaña.",
    bodyType: "male",
    pieces: [
      ["heads_jack"], ["torso_clothes_shortsleeve", { color_1: "cloth.ulpc.orange" }], ["legs_pants", { color_1: "cloth.ulpc.walnut" }],
      ["cape_tattered", { color_1: "cloth.ulpc.black" }], ["weapon_polearm_scythe"],
    ],
  },
  {
    id: "papa-noel",
    name: "Papá Noel",
    tagline: "Abrigo navideño, gorro y costal de regalos. Solo en diciembre.",
    bodyType: "male",
    season: "Temporada",
    pieces: [
      ["heads_human_male_elderly"], ["beards_winter", { color_1: "hair.ulpc.white" }], ["torso_jacket_santa", null, "red"],
      ["hat_holiday_christmas"], ["hat_holiday_santa", null, "red"], ["legs_pants", { color_1: "cloth.ulpc.red" }],
      ["feet_boots_basic", { color_1: "cloth.ulpc.black" }], ["belt_leather", null, "charcoal"], ["backpack", null, "leather"],
    ],
  },
  {
    id: "visitante",
    name: "Visitante estelar",
    tagline: "Cabeza alienígena, jetpack y espada luminosa.",
    skin: "body.ulpc.lavender",
    bodyType: "male",
    pieces: [
      ["heads_alien"], ["torso_clothes_tshirt", { color_1: "cloth.ulpc.teal" }], ["legs_leggings", { color_1: "cloth.ulpc.charcoal" }],
      ["feet_boots_revised", { color_1: "cloth.ulpc.gray" }], ["backpack_jetpack"], ["backpack_jetpack_fins"],
      ["weapon_sword_glowsword"],
    ],
  },
  {
    id: "minero",
    name: "Minero de las grutas",
    tagline: "Casco de hierro, pica y canasto lleno de mineral.",
    bodyType: "male",
    pieces: [
      ["heads_human_male"], ["beards_beard", { color_1: "hair.ulpc.chestnut" }], ["hat_helmet_kettle"],
      ["torso_clothes_shortsleeve", { color_1: "cloth.ulpc.slate" }], ["torso_aprons_overalls"],
      ["legs_pants", { color_1: "cloth.ulpc.walnut" }], ["feet_boots_basic", { color_1: "cloth.ulpc.leather" }],
      ["backpack_basket"], ["backpack_contents_ore"], ["tool_pickaxe"],
    ],
  },
];

/** Descuento de un personaje frente a comprar sus piezas por separado. */
export const CHARACTER_DISCOUNT = 0.6;
