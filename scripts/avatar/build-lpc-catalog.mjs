#!/usr/bin/env node
/**
 * PeakScore Avatar — generador del catálogo LPC.
 *
 * Lee las definiciones originales del Universal LPC Spritesheet Character
 * Generator (public/avatar-assets/lpc/sheet_definitions y palette_definitions)
 * y produce dos archivos estáticos que consume el apartado Avatar del perfil:
 *
 *   public/avatar-assets/lpc/catalog.json  -> categorías, piezas, capas, colores
 *   public/avatar-assets/lpc/credits.json  -> autores y licencias por pieza
 *
 * No copia código del generador (GPL-3.0): solo interpreta sus datos y
 * conserva la autoría y licencia de cada recurso gráfico.
 *
 * Uso: node scripts/avatar/build-lpc-catalog.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LPC = path.join(ROOT, "public/avatar-assets/lpc");
const DEFS = path.join(LPC, "sheet_definitions");
const PALETTES = path.join(LPC, "palette_definitions");
const SHEETS = path.join(LPC, "spritesheets");

/** Complexiones disponibles en el editor (orden = orden en la interfaz). */
const BODY_TYPES = ["male", "female", "muscular", "teen", "child", "pregnant"];
/** Animaciones que se usan en el editor. Bit por animación. */
const ANIMS = ["idle", "walk", "run"];
/**
 * Animaciones de combate para el juego. Van en bits aparte (desde el 4.º), así
 * que los del editor siguen valiendo lo mismo y el editor nunca las ve.
 */
const GAME_ANIMS = ["slash", "thrust", "spellcast", "shoot", "hurt", "jump", "backslash", "halfslash", "combat_idle", "emote"];
/** Capas de ataque de armas: hojas aparte con fotogramas de 128 o 192 px. */
const ATTACK_LAYERS = {
  slash_128: ["slash", 128],
  backslash_128: ["backslash", 128],
  halfslash_128: ["halfslash", 128],
  slash_oversize: ["slash", 192],
  thrust_oversize: ["thrust", 192],
};

// ---------------------------------------------------------------------------
// Categorías estilo catálogo. Cada grupo se asigna por carpeta de origen y,
// cuando hace falta, por type_name. El primer grupo que coincide gana.
// ---------------------------------------------------------------------------
const CATEGORIES = [
  {
    id: "cuerpo",
    label: "Cuerpo",
    groups: [
      { id: "piel", label: "Piel", match: (d) => d.dir === "body" && d.type === "body" || d.dir.startsWith("body/special") },
      { id: "cabezas", label: "Razas y cabezas", match: (d) => d.dir.startsWith("head/heads") },
      { id: "expresion", label: "Expresiones", match: (d) => d.dir.startsWith("head/faces") },
      { id: "ojos", label: "Ojos y cejas", match: (d) => d.dir.startsWith("head/eyes") || d.dir.startsWith("head/eyebrows") },
      { id: "nariz", label: "Nariz", match: (d) => d.dir.startsWith("head/nose") },
      { id: "orejas", label: "Orejas", match: (d) => d.dir.startsWith("head/ears") || d.dir.startsWith("head/furry_ears") },
      { id: "cuernos", label: "Cuernos y aletas", match: (d) => d.dir.startsWith("head/appendages") },
      { id: "colas", label: "Colas", match: (d) => d.dir.startsWith("body/tails") || (d.dir.startsWith("body/lizard") && d.type === "tail") },
      { id: "extras", label: "Detalles", match: (d) => d.type === "shadow" || d.type === "wrinkles" || d.dir.startsWith("body/prostheses") },
    ],
  },
  {
    id: "cabello",
    label: "Cabello",
    groups: [
      { id: "corto", label: "Corto", match: (d) => ["hair/short", "hair/bald", "hair/spiky", "hair/bob"].some((p) => d.dir.startsWith(p)) },
      { id: "largo", label: "Largo", match: (d) => ["hair/long", "hair/xlong", "hair/curly"].some((p) => d.dir.startsWith(p)) },
      { id: "recogido", label: "Recogidos", match: (d) => ["hair/braids", "hair/pigtails"].some((p) => d.dir.startsWith(p)) },
      { id: "afro", label: "Afro y trenzas", match: (d) => d.dir.startsWith("hair/afro") },
      { id: "mechones", label: "Mechones", match: (d) => d.dir.startsWith("hair/extensions") },
      { id: "vello", label: "Barba y bigote", match: (d) => d.dir.startsWith("hair/beards") || d.dir.startsWith("hair/mustaches") },
    ],
  },
  {
    id: "ropa",
    label: "Ropa",
    groups: [
      { id: "camisas", label: "Camisas", match: (d) => d.dir.startsWith("torso/shirts") },
      { id: "abrigos", label: "Abrigos y chalecos", match: (d) => d.dir.startsWith("torso/jacket") || d.dir.startsWith("torso/vest") },
      { id: "vestidos", label: "Vestidos y kimonos", match: (d) => d.dir.startsWith("torso/dresses") },
      { id: "armaduras", label: "Armaduras", match: (d) => d.dir.startsWith("torso/armour") || d.type === "chainmail" || d.dir === "arms" && d.type === "arms" || d.dir === "legs" || d.dir.startsWith("arms/shoulders") || d.type === "bauldron" },
      { id: "pantalones", label: "Pantalones", match: (d) => ["legs/pants", "legs/shorts", "legs/leggings"].some((p) => d.dir.startsWith(p)) },
      { id: "faldas", label: "Faldas", match: (d) => d.dir.startsWith("legs/skirts") },
      { id: "cintura", label: "Cinturones y delantales", match: (d) => d.dir.startsWith("torso/waist") || d.dir.startsWith("torso/aprons") || d.type === "bandages" },
      { id: "calzado", label: "Calzado", match: (d) => d.dir.startsWith("feet") },
      { id: "manos", label: "Guantes y muñecas", match: (d) => d.dir.startsWith("arms") },
    ],
  },
  {
    id: "accesorios",
    label: "Accesorios",
    groups: [
      { id: "alas", label: "Alas", match: (d) => d.type.startsWith("wings") },
      { id: "capas", label: "Capas", match: (d) => d.dir.startsWith("torso/cape") },
      { id: "espalda", label: "Mochilas", match: (d) => d.dir.startsWith("torso/backpack") },
      { id: "sombreros", label: "Sombreros", match: (d) => d.dir.startsWith("headwear/hats") },
      { id: "cascos", label: "Cascos", match: (d) => d.dir.startsWith("headwear/helmets") },
      { id: "tocados", label: "Capuchas y pañuelos", match: (d) => d.dir.startsWith("headwear/coverings") },
      { id: "joyas", label: "Joyas", match: (d) => d.dir.startsWith("headwear/neck") || d.type.startsWith("earring") },
      { id: "rostro", label: "Gafas y parches", match: (d) => d.dir.startsWith("headwear/accessories") },
    ],
  },
  {
    id: "equipo",
    label: "Equipo",
    groups: [
      { id: "blasones", label: "Ribetes y blasones", match: (d) => d.dir.startsWith("weapons/shields") && ["shield_pattern", "shield_paint", "shield_trim"].includes(d.type) },
      { id: "escudos", label: "Escudos", match: (d) => d.dir.startsWith("weapons/shields") },
      { id: "espadas", label: "Espadas", match: (d) => d.dir.startsWith("weapons/sword") },
      { id: "contundentes", label: "Mazas y hachas", match: (d) => d.dir.startsWith("weapons/blunt") },
      { id: "astas", label: "Lanzas", match: (d) => d.dir.startsWith("weapons/polearm") },
      { id: "distancia", label: "Arcos y distancia", match: (d) => d.dir.startsWith("weapons/ranged") },
      { id: "magia", label: "Báculos", match: (d) => d.dir.startsWith("weapons/magic") },
      { id: "herramientas", label: "Herramientas", match: (d) => d.dir.startsWith("tools") },
    ],
  },
];

/**
 * Complementos: piezas que van encima de otra (ribetes, cuellos, mangas,
 * viseras, plumas...). type_name del complemento -> ranura que necesita.
 */
const ADDON_NEEDS = {
  wings_dots: "wings", wings_edge: "wings", shoes_toe: "shoes",
  hairextl: "hair", hairextr: "hair", ponytail: "hair", updo: "hair",
  ears_inner: "ears", expression_crying: "expression",
  facial_left_trim: "facial_left", facial_right_trim: "facial_right",
  bandana_overlay: "bandana", hairtie_rune: "hairtie", headcover_rune: "headcover",
  hat_trim: "hat", hat_accessory: "hat", hat_overlay: "hat", hat_buckle: "hat", accessory: "hat", visor: "hat",
  apron: "legs", sash_tie: "sash", buckles: "belt", cargo: "backpack", backpack_straps: "backpack",
  cape_trim: "cape", dress_sleeves: "dress", dress_sleeves_trim: "dress_sleeves", dress_trim: "dress",
  jacket_trim: "jacket", jacket_collar: "jacket", jacket_pockets: "jacket", sleeves: "clothes",
  shield_trim: "shield", shield_pattern: "shield", shield_paint: "shield", weapon_magic_crystal: "weapon",
};

/** Carpetas que no se publican en el catálogo de estudiantes. */
const EXCLUDED_DIRS = ["body/wounds"];

// ---------------------------------------------------------------------------
// Traducción de nombres. Primero nombres exactos; después palabras sueltas.
// ---------------------------------------------------------------------------
const EXACT_NAMES = {
  "Body Color": "Tono de piel", Skeleton: "Esqueleto", Zombie: "Zombi", Shadow: "Sombra", Wrinkles: "Arrugas",
  "Hook Hand": "Garfio", "Peg leg": "Pata de palo",
  "Bat Wings": "Alas de murciélago", "Feathered Wings": "Alas de plumas", "Lunar Wings": "Alas lunares",
  "Pixie Wings": "Alas de hada", "Transparent Pixie Wings": "Alas de hada translúcidas",
  "Dragonfly Wings": "Alas de libélula", "Transparent Dragonfly Wings": "Alas de libélula translúcidas",
  "Monarch Wings": "Alas monarca", "Monarch Wings Dots": "Puntos de alas monarca", "Monarch Wings Edge": "Borde de alas monarca",
  "Lizard Wings (Alt Colors)": "Alas de dragón", "Lizard Wings": "Alas de reptil", "Batlike Lizard Wings": "Alas de dragón nocturno",
  "Lizard tail": "Cola de reptil", "Lizard Tail (Alt Colors)": "Cola de dragón", "Cat Tail": "Cola de gato",
  "Wolf Tail": "Cola de lobo", "Fluffy Wolf Tail": "Cola de lobo esponjosa",
  Fin: "Aleta", "Short fin": "Aleta corta", "Backwards Horns": "Cuernos hacia atrás", "Curled Horns": "Cuernos enroscados",
  "Big ears": "Orejas grandes", "Elven ears": "Orejas élficas", "Long ears": "Orejas largas", "Dragon Ears": "Orejas de dragón",
  "Downward Elven Ears": "Orejas élficas caídas", "Hanging Elven Ears": "Orejas élficas colgantes", "Medium Elven Ears": "Orejas élficas medianas",
  "Cat Ears": "Orejas de gato", "Wolf Ears": "Orejas de lobo", "Feather Ears": "Orejas de plumas",
  "Side Wolf Ears": "Orejas laterales de lobo", "Side Cat Ears": "Orejas laterales de gato",
  "Thick Eyebrows": "Cejas gruesas", "Thin Eyebrows": "Cejas finas", "Cyclops Eyes": "Ojo de cíclope", "Alt Cyclops Eyes": "Ojo de cíclope alterno",
  "Big nose": "Nariz grande", "Button nose": "Nariz de botón", "Elderly nose": "Nariz madura", "Large nose": "Nariz ancha", "Straight nose": "Nariz recta",
  Angry: "Enojo", "Angry Alt": "Enojo intenso", Blush: "Sonrojo", "Closed Eyes": "Ojos cerrados", "Closing Eyes": "Parpadeo",
  "Rolling Eyes": "Ojos en blanco", Happy: "Feliz", "Happy Alt": "Muy feliz", "Looking Left": "Mirada a la izquierda",
  "Looking Right": "Mirada a la derecha", Neutral: "Neutral", Sad: "Triste", "Sad Alt": "Muy triste", Shame: "Vergüenza",
  Eyeroll: "Fastidio", Shock: "Sorpresa",
  "Human Male": "Humano", "Human Female": "Humana", "Human Male Small": "Humano juvenil", "Human Female Small": "Humana juvenil",
  "Human Male Plump": "Humano robusto", "Human Male Gaunt": "Humano delgado", "Human Male Elderly": "Humano mayor",
  "Human Female Elderly": "Humana mayor", "Human Elderly Small": "Persona mayor", Goblin: "Duende", "Orc male": "Orco",
  "Orc female": "Orca", "Wolf male": "Lobo", "Wolf female": "Loba", Minotaur: "Minotauro", "Minotaur female": "Minotaura",
  Boarman: "Jabalí", Wartotaur: "Verrugotauro", Lizard: "Reptil", "Lizard female": "Reptil (complexión femenina)",
  "Lizard male": "Reptil (complexión masculina)", Mouse: "Ratón", Rabbit: "Conejo", Sheep: "Oveja", Pig: "Cerdo",
  Troll: "Trol", Vampire: "Vampiro", Frankenstein: "Monstruo", Jack: "Calabaza", Alien: "Alienígena", Skeleton2: "Calavera",
  "5 O'clock Shadow": "Barba de tres días", "Basic Beard": "Barba básica", "Medium Beard": "Barba media",
  "Trimmed Beard": "Barba recortada", "Winter Beard": "Barba de invierno", Mustache: "Bigote", "Big Mustache": "Bigote grande",
  "Chevron Mustache": "Bigote chevron", "French Mustache": "Bigote francés", "Handlebar Mustache": "Bigote manillar",
  "Horseshoe Mustache": "Bigote herradura", "Lampshade Mustache": "Bigote lámpara", "Walrus Mustache": "Bigote de morsa",
  Afro: "Afro", Cornrows: "Trenzas pegadas", "Dreadlocks long": "Rastas largas", "Dreadlocks short": "Rastas cortas",
  "Flat top fade": "Flat top degradado", "Flat top straight": "Flat top recto", Natural: "Natural",
  "Twists fade": "Twists degradado", "Twists straight": "Twists rectos", Balding: "Entradas", Buzzcut: "Rapado",
  "High and tight": "Militar", Longhawk: "Cresta larga", Shorthawk: "Cresta corta", Bob: "Bob", "Bob side part": "Bob de lado",
  Lob: "Melena", Braid: "Trenza", Braid2: "Trenza doble", "Half up": "Semirecogido", "High ponytail": "Coleta alta",
  "Long tied": "Largo atado", Ponytail: "Coleta", Ponytail2: "Coleta baja", "Bangs bun": "Moño con flequillo",
  "Large Curls": "Rizos grandes", "Large Curls XLong": "Rizos muy largos", "Curly long": "Rizado largo",
  "Curly short": "Rizado corto", "Curly short 2": "Rizado corto 2", Jewfro: "Rizos voluminosos", Long: "Largo",
  "Long center part": "Largo con raya al medio", "Long messy": "Largo despeinado", "Long messy2": "Largo despeinado 2",
  "Long straight": "Largo liso", Loose: "Suelto", Wavy: "Ondulado", Bunches: "Dos colitas", Pigtails: "Coletas",
  "Pigtails bangs": "Coletas con flequillo", Bangs: "Flequillo", Bangsshort: "Flequillo corto", Bedhead: "Recién levantado",
  Cowlick: "Remolino", "Cowlick tall": "Remolino alto", Curtains: "Cortinas", Idol: "Ídolo", Messy: "Despeinado",
  Messy1: "Despeinado 1", Messy2: "Despeinado 2", Messy3: "Despeinado 3", Mop: "Fregona", Page: "Paje", Page2: "Paje 2",
  Halfmessy: "Medio despeinado", Spiked: "Puntas", Spiked2: "Puntas 2", "Spiked beehive": "Colmena de puntas",
  "Spiked liberty": "Puntas libertad", "Spiked liberty2": "Puntas libertad 2", "Spiked porcupine": "Puercoespín",
  "Long band": "Largo con cinta", Princess: "Princesa", Xlong: "Muy largo", "XLong Wavy": "Muy largo ondulado",
  Longsleeve: "Manga larga", Shortsleeve: "Manga corta", Sleeveless: "Sin mangas", Cardigan: "Cárdigan",
  "Shortsleeve Cardigan": "Cárdigan manga corta", Tunic: "Túnica", Robe: "Túnica larga", Blouse: "Blusa",
  Corset: "Corsé", Scoop: "Escote redondo",
  "Collared coat": "Abrigo con cuello", "Frock coat": "Levita", "Iverness cloak": "Capa Inverness", "Santa coat": "Abrigo navideño",
  Tabard: "Tabardo", "Trench coat": "Gabardina", Vest: "Chaleco", "Vest open": "Chaleco abierto", Bodice: "Corpiño",
  "Sash dress": "Vestido con fajín", "Slit dress": "Vestido abierto", Kimono: "Kimono", "Split Kimono": "Kimono abierto",
  Leather: "Cuero", Legion: "Legión", Plate: "Placas", Chainmail: "Cota de malla", Armour: "Armadura", Bandages: "Vendas",
  Epaulets: "Charreteras", Mantal: "Manto", Pauldrons: "Hombreras", Bauldron: "Talabarte", Gloves: "Guantes",
  "Stud Ring": "Anillo", Bracers: "Brazales", Cuffs: "Puños", "Lace Cuffs": "Puños de encaje",
  Pants: "Pantalón", "Long Pants": "Pantalón largo", "Cuffed Pants": "Pantalón con dobladillo", "Formal Pants": "Pantalón formal",
  "Striped Formal Pants": "Pantalón formal a rayas", Pantaloons: "Bombachos", "Wide pants": "Pantalón ancho",
  Shorts: "Pantaloneta", "Short Shorts": "Pantaloneta corta", Hose: "Calzas", Leggings: "Leggings", "Leggings 2": "Leggings 2",
  "Belle skirt": "Falda de gala", Overskirt: "Sobrefalda", "Straight skirt": "Falda recta", "Legion skirt": "Falda de legión",
  "Plain skirt": "Falda sencilla", "Slit skirt": "Falda abierta", Apron: "Delantal", "Apron full": "Delantal completo",
  "Apron half": "Medio delantal", Overalls: "Overol", Suspenders: "Tirantes", "Belly belt": "Cinturón bajo",
  "Double Belt": "Cinturón doble", "Formal Belt": "Cinturón formal", "Leather Belt": "Cinturón de cuero",
  "Leather Belt Alt": "Cinturón de cuero 2", "Loose Belt": "Cinturón suelto", "Mage Belt": "Cinturón de mago",
  "Robe Belt": "Cordón de túnica", Sash: "Fajín", "Narrow sash": "Fajín angosto", Waistband: "Pretina", Buckles: "Hebillas", Obi: "Obi",
  "Basic Boots": "Botas básicas", "Folded Rim Boots": "Botas dobladas", "Revised Boots": "Botas de viaje", "Rimmed Boots": "Botas con borde",
  Hoofs: "Pezuñas", Sandals: "Sandalias", Slippers: "Pantuflas", "Basic Shoes": "Zapatos básicos", Ghillies: "Ghillies",
  "Revised Shoes": "Zapatos de viaje", "Sara Shoes": "Zapatos Sara", "Ankle Socks": "Medias tobilleras", "High Socks": "Medias altas",
  "Tabi Socks": "Medias tabi", "Plated Toe": "Puntera de metal", "Thick Plated Toe": "Puntera reforzada",
  Solid: "Capa lisa", Tattered: "Capa desgastada", "Cape Trim": "Ribete de capa",
  Backpack: "Mochila", Basket: "Canasto", Jetpack: "Jetpack", "Jetpack fins": "Aletas de jetpack", "Square pack": "Morral cuadrado",
  Straps: "Correas", Ore: "Carga de mineral", Wood: "Carga de leña", Quiver: "Carcaj",
  Hood: "Capucha", Hijab: "Hiyab", "Sack Cloth Hood": "Capucha de saco", Bandana: "Bandana", "Bordered Bandana": "Bandana con borde",
  "Pirate Bandana": "Bandana pirata", "Skull Bandana Overlay": "Calavera para bandana", "Hair Tie": "Lazo", Kerchief: "Pañoleta",
  "Thick Headband": "Diadema gruesa", "Tied Headband": "Cinta atada",
  "Crusader shield": "Escudo cruzado", "Plus shield": "Escudo de cruz", Kite: "Escudo cometa", Round: "Escudo redondo",
  Spartan: "Escudo espartano", Heater: "Escudo heráldico",
  "Arming Sword": "Espada de armas", Dagger: "Daga", Glowsword: "Espada luminosa", Katana: "Katana", Longsword: "Espada larga",
  "Longsword alt": "Espada larga 2", Rapier: "Estoque", Saber: "Sable", Scimitar: "Cimitarra", Club: "Garrote", Flail: "Mangual",
  Mace: "Maza", Waraxe: "Hacha de guerra", Cane: "Bastón", "Dragon spear": "Lanza de dragón", Halberd: "Alabarda",
  "Long spear": "Lanza larga", Scythe: "Guadaña", Spear: "Lanza", Trident: "Tridente", Ammo: "Munición", Great: "Arco largo",
  Normal: "Arco", Recurve: "Arco recurvo", Boomerang: "Bumerán", Crossbow: "Ballesta", Slingshot: "Cauchera",
  Crystal: "Cristal", "Diamond staff": "Báculo de diamante", "Gnarled staff": "Báculo nudoso", "Loop staff": "Báculo de anillo",
  "S staff": "Báculo serpiente", "Simple staff": "Báculo simple", Wand: "Varita", Axe: "Hacha", Hammer: "Martillo", Hoe: "Azadón",
  Pickaxe: "Pica", "Fishing Rod": "Caña de pescar", Shovel: "Pala", "Watering Can": "Regadera", Whip: "Látigo",
  Necklace: "Collar",
  "Round Shield": "Escudo redondo", "Spartan Shield": "Escudo espartano", "Scutum shield": "Escudo romano",
  "Scutum shield trim": "Ribete de escudo romano", "Two engrailed shield": "Escudo dentado",
  "Two engrailed shield trim": "Ribete de escudo dentado", "Heater Shield Base": "Escudo heráldico",
  "Heater Shield Paint": "Pintura de escudo heráldico", "Heater Shield Trim": "Ribete de escudo heráldico",
  "Revised Heater Shield Base": "Escudo heráldico II", "Revised Heater Shield Paint": "Pintura de escudo heráldico II",
  "Revised Heater Shield Trim": "Ribete de escudo heráldico II",
  "Jack O Lantern": "Calabaza", Rat: "Rata", Plain: "Liso", Single: "Mechón", Unkempt: "Desaliñado", Swoop: "Barrido",
  "Side Swoop": "Barrido de lado", "Side Parted w/Bangs": "Raya al lado con flequillo", "Side Parted w/Bangs 2": "Raya al lado con flequillo 2",
  Bangslong: "Flequillo largo", Bangslong2: "Flequillo largo 2", "Relm w/Ponytail": "Relm con coleta", Shoulderl: "Al hombro izquierdo",
  Shoulderr: "Al hombro derecho", "High Bun": "Moño alto", Tears: "Lágrimas", Pixie: "Pixie", Sunglasses: "Gafas de sol",
  Shades: "Gafas oscuras", Bowtie: "Corbatín", "Bowtie 2": "Corbatín 2", Necktie: "Corbata", Cravat: "Pañuelo de cuello",
  Jabot: "Chorrera", "Formal Tophat": "Sombrero de copa", Tricorne: "Tricornio", Cavalier: "Sombrero de mosquetero",
  "Cavalier feather": "Sombrero de mosquetero con pluma", Greathelm: "Gran yelmo", Barbarian: "Casco bárbaro",
  "Barbarian Viking": "Casco vikingo", "Barbarian nasal": "Casco bárbaro nasal", "Horned helmet": "Casco con cuernos",
  "Xeon helmet": "Casco Xeon", Mail: "Capucha de malla", Flattop: "Yelmo plano", Morion: "Morrión", Armet: "Armete",
  Bascinet: "Bacinete", Barbuta: "Barbuta", "Christmas hat": "Gorro navideño", "Santa trim": "Gorro de Papá Noel",
  "Elf trim": "Gorro de elfo", "Wizard hat Base": "Sombrero de mago", "Celestial Wizard hat": "Sombrero de mago celeste",
  "Celestial Wizard moon hat": "Sombrero de mago lunar", "Large hat": "Sombrero de ala ancha", "Formal Bowler hat": "Bombín",
  Crown: "Corona", Tiara: "Tiara",
  "Eye Color": "Color de ojos", Handle: "Mango", "Inner Ear": "Interior de oreja", "Helmet Strands": "Crines del casco",
  "Hair Band": "Banda", "Legion Pattern": "Patrón de legión", "Kettle Inner": "Interior del casco", Clip: "Broche",
  "Leather Armor Belt": "Cinturón de armadura",
};

const WORDS = {
  topknot: "moño", visor: "visera", helm: "yelmo", greathelm: "gran yelmo", barbarian: "bárbaro", viking: "vikingo",
  wizard: "de mago", celestial: "celeste", christmas: "navideño", bowler: "bombín", tophat: "de copa", captain: "de capitán",
  lieutenant: "de teniente", admiral: "de almirante", commodore: "de comodoro", stitching: "cosido", thatching: "de paja",
  cockade: "con escarapela", large: "grande", second: "segundo", base: "base", buckle: "hebilla", centurion: "de centurión",
  pigface: "hocico", raised: "levantada", grated: "enrejada", slit: "de rendija", narrow: "angosta", round: "redondo",
  pointed: "puntiagudo", horned: "con cuernos", kettle: "de hierro", bowtie: "corbatín", necktie: "corbata", chain: "cadena",
  beaded: "de cuentas", nerd: "de pasta", halfmoon: "de media luna", secretary: "de lectura", pregnancy: "de maternidad",
  shirts: "camisa", skirts: "falda", tears: "lágrimas", ears: "orejas", cat: "gato", wolf: "lobo", skin: "color piel",
  side: "laterales", human: "humano", boarman: "jabalí", rat: "rata", mouse: "ratón", goblin: "duende", orc: "orco",
  pig: "cerdo", rabbit: "conejo", sheep: "oveja", troll: "trol", minotaur: "minotauro", frock: "levita", sugarloaf: "pan de azúcar",
  norman: "normando", bicorne: "bicornio", tricorne: "tricornio", athwart: "transversal", foreaft: "longitudinal",
  cavalier: "de mosquetero", parted: "con raya", plain: "sencilla", sunglasses: "gafas de sol", hat: "sombrero",
  tshirt: "camiseta", tanktop: "camiseta sin mangas", shortsleeves: "mangas cortas", cardigan: "cárdigan", original: "clásica",
  longsleeve: "manga larga", longsleeves: "mangas largas", shortsleeve: "manga corta", sleeveless: "sin mangas",
  shirt: "camisa", tunic: "túnica", robe: "túnica", blouse: "blusa", corset: "corsé", jacket: "chaqueta", coat: "abrigo",
  vest: "chaleco", dress: "vestido", kimono: "kimono", pants: "pantalón", skirt: "falda", boots: "botas", shoes: "zapatos",
  hood: "capucha", cloak: "capa", gloves: "guantes", belt: "cinturón", hat: "sombrero", cap: "gorra", crown: "corona",
  tiara: "tiara", bandana: "bandana", mask: "máscara", helm: "yelmo", bow: "arco", sword: "espada", staff: "báculo",
  left: "izquierdo", right: "derecho", long: "largo", short: "corto", xlong: "muy largo", wavy: "ondulado", straight: "liso",
  curly: "rizado", braid: "trenza", bang: "flequillo", trim: "ribete", sleeves: "mangas", oversized: "amplias", overlay: "detalle",
  earring: "arete", earrings: "aretes", simple: "sencillo", stud: "de botón", moon: "luna", pear: "pera", princess: "princesa",
  emerald: "esmeralda", eyepatch: "parche", small: "pequeño", ambidextrous: "doble", glasses: "gafas", monocle: "monóculo",
  frame: "montura", color: "color", amulet: "amuleto", charm: "dije", gem: "gema", cut: "talla", cross: "cruz", star: "estrella",
  spider: "araña", dangling: "colgante", box: "caja", oval: "óvalo", ring: "anillo", natural: "natural", marquise: "marquesa",
  pearl: "perla", necklace: "collar", scarf: "bufanda", collar: "cuello", cape: "capa", buttons: "botones", lace: "encaje",
  lapel: "solapa", pockets: "bolsillos", feather: "pluma", crest: "cresta", plumage: "penacho", horns: "cuernos", upward: "hacia arriba",
  downward: "hacia abajo", helmet: "casco", wings: "alas", shield: "escudo", paint: "pintado", wood: "madera", revised: "revisado",
  skull: "calavera", tilt: "inclinado", center: "central", hat: "sombrero", striped: "a rayas", collared: "con cuello",
  formal: "formal", laced: "con cordones", polo: "polo", buttoned: "abotonado", vneck: "cuello en V", scoop: "escote redondo",
  cuffed: "con puños", skintone: "color piel", tie: "lazo", rune: "runa", knot: "nudo", alt: "alterno", child: "infantil",
  female: "femenino", male: "masculino",
};

/** Nombres por id cuando el nombre original se repite entre piezas distintas. */
const ID_NAMES = {
  body_skeleton: "Cuerpo de esqueleto", heads_skeleton: "Cráneo de esqueleto", body_zombie: "Cuerpo de zombi", heads_zombie: "Cabeza de zombi",
  hairext_topknot_long: "Extensión de moño largo", hairext_topknot_short: "Extensión de moño corto",
  // Complementos: el nombre dice qué son y sobre qué van.
  torso_jacket_pockets: "Bolsillos para chaqueta", torso_jacket_frock_buttons: "Botones para levita", torso_jacket_frock_collar: "Cuello para levita",
  torso_jacket_frock_lace: "Encaje para levita", torso_jacket_frock_lapel: "Solapas para levita",
  dress_kimono_longsleeve: "Mangas largas de kimono", dress_kimono_oversize: "Mangas amplias de kimono",
  dress_kimono_longsleeve_trim: "Ribete de mangas largas de kimono", dress_kimono_oversize_trim: "Ribete de mangas amplias de kimono",
  dress_kimono_trim: "Ribete de kimono", dress_kimono_split_trim: "Ribete de kimono abierto",
  torso_clothes_longsleeves: "Mangas largas para camisa", torso_clothes_longsleeves2: "Mangas largas para camisa II",
  torso_clothes_longsleeves_cuffed: "Mangas con puños para camisa", torso_clothes_shortsleeves: "Mangas cortas para camisa",
  torso_clothes_shortsleeves2: "Mangas cortas para camisa II",
  hat_cap_cavalier_feather: "Pluma para sombrero de mosquetero", hat_cap_leather_feather: "Pluma para gorra de cuero", hat_cap_bonnie_feather: "Pluma para boina",
  hat_cap_bonnie_trim: "Ribete para boina", hat_holiday_elf: "Adorno de gorro de elfo", hat_holiday_santa: "Adorno de gorro de Papá Noel",
  hat_tricorne_thatch: "Paja para tricornio", hat_tricorne_stitched: "Costuras para tricornio",
  hat_tricorne_captain_skull: "Calavera para tricornio", hat_tricorne_captain_trim: "Ribete de tricornio de capitán", hat_tricorne_lieutenant_trim: "Ribete de tricornio de teniente",
  hat_bicorne_athwart_admiral_cockade: "Escarapela para bicornio", hat_bicorne_athwart_admiral_trim: "Ribete de bicornio de almirante",
  hat_bicorne_athwart_basic_skull: "Calavera para bicornio", hat_bicorne_athwart_captain_skull: "Calavera para bicornio de capitán",
  hat_bicorne_athwart_commodore_trim: "Ribete de bicornio de comodoro", hat_bicorne_foreaft_commodore_trim: "Ribete de bicornio longitudinal",
  hat_magic_celestial_trim: "Adorno de sombrero celeste", hat_magic_celestial_moon_trim: "Adorno lunar de sombrero celeste",
  hat_magic_wizard_belt: "Cinta para sombrero de mago", hat_magic_wizard_buckle: "Hebilla para sombrero de mago",
  hat_accessory_wings: "Alas para casco", hat_accessory_horns_short: "Cuernos cortos para casco", hat_accessory_horns_upward: "Cuernos hacia arriba para casco",
  hat_accessory_horns_downward: "Cuernos hacia abajo para casco", hat_accessory_crest: "Cresta para casco", hat_accessory_plumage: "Penacho para casco",
  hat_visor_round: "Visera redonda", hat_visor_round_raised: "Visera redonda levantada",
  hat_headband_hairtie_rune: "Runa para lazo", hat_headband_thick_rune: "Runa para diadema",
  head_ears_avyon_skin: "Piel de orejas de pluma", head_ears_lykon_skin: "Piel de orejas de lobo", head_ears_zabos_skin: "Piel de orejas de gato",
  facial_monocle_left_frame: "Montura de monóculo izquierdo", facial_monocle_right_frame: "Montura de monóculo derecho",
  hairext_braidl: "Trenza izquierda", hairext_braidr: "Trenza derecha", hairext_xlong_braidl: "Trenza izquierda muy larga", hairext_xlong_braidr: "Trenza derecha muy larga",
  hairext_long_straightl: "Mechón izquierdo largo liso", hairext_long_straightr: "Mechón derecho largo liso",
  hairext_long_wavyl: "Mechón izquierdo largo ondulado", hairext_long_wavyr: "Mechón derecho largo ondulado",
  hairext_xlong_bangl: "Mechón izquierdo muy largo", hairext_xlong_bangr: "Mechón derecho muy largo",
  hairext_xlong_curlyl: "Mechón izquierdo rizado", hairext_xlong_curlyr: "Mechón derecho rizado",
  hairext_xlong_wavyl: "Mechón izquierdo muy largo ondulado", hairext_xlong_wavyr: "Mechón derecho muy largo ondulado",
  wings_monarch_dots: "Puntos para alas de mariposa", wings_monarch_edge: "Borde para alas de mariposa",
  backpack_straps: "Correas de mochila", belt_obi_knot_left: "Nudo de obi izquierdo", belt_obi_knot_right: "Nudo de obi derecho",
  weapon_magic_crystal: "Cristal para báculo", buckles: "Hebillas para cinturón",
  arms_armour: "Armadura de brazos", legs_armour: "Armadura de piernas", feet_armour: "Botas de armadura",
  torso_armour_plate: "Peto de placas", torso_armour_leather: "Peto de cuero", torso_armour_legion: "Peto de legión",
  shoulders_legion: "Hombreras de legión", hat_helmet_legion: "Casco de legión", hat_accessory_plumage_legion: "Penacho de legión",
};

/** Términos de heráldica para los blasones del escudo heráldico. */
const HERALDRY = {
  barry: "Burelado", bend: "Banda", bend_sinister: "Barra", bendy: "Bandado", bendy_sinister: "Barrado",
  bordure: "Bordura", chevron: "Cabrio", chevron_inverted: "Cabrio invertido", chief: "Jefe", cross: "Cruz",
  fess: "Faja", lozengy: "Losanjado", pale: "Palo", pall: "Perla", paly: "Palado", per_bend: "Tronchado",
  per_bend_sinister: "Tajado", per_chevron: "Mantelado", per_chevron_inverted: "Calzado", per_fess: "Cortado",
  per_pale: "Partido", per_saltire: "Cuartelado en sotuer", quarterly: "Cuartelado", saltire: "Sotuer",
};

/** Colores y materiales para nombrar variantes y paletas. */
const DUPLICATES = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "duplicates.json"), "utf8"));
  } catch {
    return { pieces: {}, variants: {} };
  }
})();

const COLOR_WORDS = {
  tawny: "leonado", honey: "miel", aegean: "egeo", amethyst: "amatista", apple: "manzana", apricot: "albaricoque", azure: "azur",
  cerise: "cereza", cerulean: "cerúleo", chocolate: "chocolate", coral: "coral", cornflower: "aciano", denim: "mezclilla", dove: "paloma",
  fern: "helecho", garnet: "granate", heather: "brezo", ice: "hielo", lemon: "limón", linen: "lino", mauve: "malva", midnight: "medianoche",
  mustard: "mostaza", neptune: "neptuno", ochre: "ocre", olivine: "olivino", periwinkle: "pervinca", powder: "talco", royal: "real",
  salmon: "salmón", sepia: "sepia", shadow: "sombra", smoke: "humo", soot: "hollín", spring: "primavera", swamp: "pantano",
  tumeric: "cúrcuma", umber: "sombra tostada", ruby: "rubí", hazel: "avellana", beige: "beige",
  black: "Negro", white: "Blanco", gray: "Gris", grey: "Gris", red: "Rojo", orange: "Naranja", yellow: "Amarillo", gold: "Dorado",
  green: "Verde", blue: "Azul", navy: "Azul marino", purple: "Morado", violet: "Violeta", pink: "Rosado", rose: "Rosa", brown: "Café",
  tan: "Canela", teal: "Verde azulado", sky: "Celeste", lavender: "Lavanda", maroon: "Granate", forest: "Bosque", charcoal: "Carbón",
  slate: "Pizarra", walnut: "Nogal", leather: "Cuero", bluegray: "Gris azulado", silver: "Plata", steel: "Acero", iron: "Hierro",
  bronze: "Bronce", brass: "Latón", copper: "Cobre", ceramic: "Cerámica", blonde: "Rubio", ash: "Ceniza", sandy: "Arena",
  platinum: "Platino", strawberry: "Fresa", redhead: "Pelirrojo", ginger: "Jengibre", carrot: "Zanahoria", chestnut: "Castaño",
  light: "Claro", dark: "Oscuro", raven: "Azabache", amber: "Ámbar", olive: "Oliva", taupe: "Topo", pale: "Pálido", bright: "Brillante",
  zombie: "Zombi", fur: "Pelaje", copper2: "Cobre", lizard: "Reptil", pirate: "Pirata", ivory: "Marfil", porcelain: "Porcelana",
  peach: "Durazno", coffee: "Café oscuro", oak: "Roble", maple: "Arce", mahogany: "Caoba", cream: "Crema", lime: "Lima",
  mint: "Menta", indigo: "Índigo", magenta: "Magenta", cyan: "Cian", beige: "Beige", wine: "Vino", plum: "Ciruela", sand: "Arena",
  coral: "Coral", bone: "Hueso", undead: "No muerto", blood: "Sangre", moss: "Musgo", sage: "Salvia",
};

function titleCase(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const EXACT_LOWER = new Map(Object.entries(EXACT_NAMES).map(([k, v]) => [k.toLowerCase(), v]));
/** Sustantivos que en español van primero ("sombrero de mago", no "de mago sombrero"). */
const NOUNS = new Set([
  "sombrero", "yelmo", "gran yelmo", "visera", "gorra", "gafas", "gafas de sol", "collar", "amuleto", "dije", "gema", "aretes",
  "arete", "cuernos", "penacho", "cresta", "casco", "capucha", "monóculo", "parche", "máscara", "corona", "bufanda", "cinturón",
  "camisa", "camiseta", "falda", "pantalón", "orejas", "abrigo", "levita", "chaleco", "túnica", "blusa", "kimono", "botas",
  "zapatos", "guantes", "bicornio", "tricornio", "ribete", "montura", "cadena", "moño", "lazo", "trenza", "mechón",
]);

function translateName(name) {
  const exact = EXACT_NAMES[name] ?? EXACT_LOWER.get(name.toLowerCase());
  if (exact) return exact;
  const words = name.replace(/[_/]/g, " ").split(/\s+/).filter(Boolean);
  const translated = words.map((w) => WORDS[w.toLowerCase()] ?? COLOR_WORDS[w.toLowerCase()]?.toLowerCase() ?? w);
  // Si casi nada se tradujo, se conserva el nombre original (suele ser nombre propio).
  const changed = translated.filter((w, i) => w !== words[i] && !/^\d+$/.test(words[i])).length;
  if (changed === 0) return titleCase(name.replace(/_/g, " "));
  // El primer sustantivo pasa al inicio: "celeste de mago sombrero" -> "sombrero celeste de mago".
  const nounIndex = translated.findIndex((w) => NOUNS.has(w.toLowerCase()));
  if (nounIndex > 0) {
    const [noun] = translated.splice(nounIndex, 1);
    translated.unshift(noun);
  }
  return titleCase(translated.join(" ").replace(/\s+/g, " "));
}

function translateColor(raw, itemName = "") {
  // Las variantes suelen repetir el nombre de la pieza ("kite blue gray"): se quita.
  const nameWords = new Set(itemName.toLowerCase().split(/\s+/));
  let words = raw.replace(/[_.]/g, " ").split(/\s+/).filter(Boolean);
  while (words.length > 1 && nameWords.has(words[0].toLowerCase())) words = words.slice(1);
  const out = words
    .map((w) => COLOR_WORDS[w.toLowerCase()] ?? WORDS[w.toLowerCase()] ?? w)
    .filter((w, i, list) => i === 0 || w.toLowerCase() !== list[i - 1].toLowerCase());
  const allColors = words.every((w) => COLOR_WORDS[w.toLowerCase()]);
  if (allColors && out.length === 2) return `${titleCase(out[0].toLowerCase())} y ${out[1].toLowerCase()}`;
  return titleCase(out.join(" ").toLowerCase());
}

// ---------------------------------------------------------------------------
// Utilidades de lectura
// ---------------------------------------------------------------------------
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith(".json")) out.push(full);
  }
  return out.sort();
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const existsCache = new Map();
function exists(relPath) {
  if (!existsCache.has(relPath)) existsCache.set(relPath, fs.existsSync(path.join(SHEETS, relPath)));
  return existsCache.get(relPath);
}

// ---------------------------------------------------------------------------
// Paletas
// ---------------------------------------------------------------------------
const materials = {};
const paletteTable = {};

for (const dir of fs.readdirSync(PALETTES, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const material = dir.name;
  const meta = readJson(path.join(PALETTES, material, `meta_${material}.json`));
  const versions = {};
  for (const file of fs.readdirSync(path.join(PALETTES, material))) {
    if (file.startsWith("meta_") || !file.endsWith(".json")) continue;
    const version = file.replace(`${material}_`, "").replace(".json", "");
    versions[version] = readJson(path.join(PALETTES, material, file));
  }
  materials[material] = { base: meta.base, defaultVersion: meta.default, label: meta.label, versions };
}

/** Registra una paleta y devuelve su id corto. */
function paletteId(material, version, name) {
  const colors = materials[material]?.versions[version]?.[name];
  if (!colors) return null;
  const id = `${material}.${version}.${name}`;
  if (!paletteTable[id]) paletteTable[id] = { n: translateColor(name), c: colors.map((c) => c.toLowerCase()) };
  return id;
}

/** Paleta de origen (colores pintados en el PNG) para un canal de color. */
function sourcePalette(entry) {
  if (Array.isArray(entry.source)) return entry.source.map((c) => c.toLowerCase());
  const material = entry.material;
  const mat = materials[material];
  if (!mat) return null;
  let version = mat.defaultVersion;
  let name = mat.base;
  if (typeof entry.base === "string") {
    const parts = entry.base.split(".");
    if (parts.length === 2) [version, name] = parts;
    else name = parts[0];
  }
  const colors = mat.versions[version]?.[name] ?? mat.versions[mat.defaultVersion]?.[name];
  return colors ? colors.map((c) => c.toLowerCase()) : null;
}

/** Opciones de paleta de un canal. */
function paletteOptions(entry) {
  const ids = [];
  const seen = new Set();
  for (const option of entry.palettes ?? []) {
    const parts = option.split(".");
    const material = parts.length === 2 ? parts[0] : entry.material;
    const version = parts.length === 2 ? parts[1] : parts[0];
    const table = materials[material]?.versions[version];
    if (!table) continue;
    for (const name of Object.keys(table)) {
      const id = paletteId(material, version, name);
      const key = id && paletteTable[id].c.join("");
      if (!id || seen.has(key)) continue;
      seen.add(key);
      ids.push(id);
    }
  }
  return ids;
}

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------
const items = {};
const credits = {};
const groupItems = new Map();
const skipped = { excluded: 0, customAnimation: 0, noBodyType: 0, noAnimation: 0, uncategorized: [] };

for (const file of walk(DEFS)) {
  const base = path.basename(file, ".json");
  if (base.startsWith("meta_")) continue;
  const def = readJson(file);
  const dir = path.relative(DEFS, path.dirname(file)).split(path.sep).join("/");

  if (EXCLUDED_DIRS.some((d) => dir.startsWith(d))) { skipped.excluded++; continue; }

  // Las capas con animaciones especiales (ataques sobredimensionados) no se usan
  // en reposo, caminar o correr; se omiten esas capas, no la pieza completa.
  const allLayerKeys = Object.keys(def).filter((k) => /^layer_\d+$/.test(k)).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)));
  // walk_128 (armas largas con fotograma de 128 px) sí se usa para caminar.
  const layerKeys = allLayerKeys.filter((k) => !def[k].custom_animation || def[k].custom_animation === "walk_128");
  if (layerKeys.length < allLayerKeys.length) skipped.customAnimation++;

  const descriptor = { dir, type: def.type_name ?? base, name: def.name };
  let category = null;
  let group = null;
  for (const cat of CATEGORIES) {
    const g = cat.groups.find((candidate) => candidate.match(descriptor));
    if (g) { category = cat; group = g; break; }
  }
  if (!group) { skipped.uncategorized.push(`${dir}/${base}`); continue; }

  // Canales de color
  let channels = null;
  if (def.recolors) {
    const entries = def.recolors.material ? { color_1: def.recolors } : def.recolors;
    channels = Object.entries(entries).map(([key, entry], index) => {
      const src = sourcePalette(entry);
      return {
        k: key,
        l: entry.label ? translateName(entry.label) : index === 0 ? "Color" : `Color ${index + 1}`,
        m: entry.material,
        // Canal que sigue el tono de piel o el color de ojos global
        g: entry.material === "body" && def.match_body_color ? "skin" : entry.material === "eye" ? "eyes" : undefined,
        s: src,
        o: paletteOptions(entry),
      };
    }).filter((ch) => ch.s && ch.o.length > 0);
  }
  // Algunas definiciones repiten variantes (p. ej. "white" dos veces).
  // Variantes que se ven idénticas a otra (scripts/avatar/find-duplicates.py) no se ofrecen dos veces.
  const repeatedVariants = new Set(DUPLICATES.variants?.[base] ?? []);
  const variants = Array.isArray(def.variants) ? [...new Set(def.variants)].filter((v) => !repeatedVariants.has(v)) : null;
  if (!channels && !variants) continue;

  const declaredAnims = def.animations ?? ["spellcast", "thrust", "walk", "slash", "shoot", "hurt", "watering"];
  const sampleVariant = variants ? variants[0].replaceAll(" ", "_") : null;
  const replacements = def.replace_in_path ? Object.values(def.replace_in_path)[0] : null;

  const layers = [];
  const bodyTypes = new Set();
  for (const key of layerKeys) {
    const layer = def[key];
    const paths = {};
    const masks = {};
    for (const bt of BODY_TYPES) {
      const p = layer[bt];
      if (typeof p !== "string") continue;
      const candidates = p.includes("${") && replacements
        ? [...new Set(Object.values(replacements))].map((value) => p.replace(/\$\{[^}]+\}/, value))
        : [p];
      let mask = 0;
      if (layer.custom_animation === "walk_128") {
        // Una sola hoja de caminar a 128 px; reposo y carrera se derivan de ella.
        if (sampleVariant && candidates.some((candidate) => exists(`${candidate}${sampleVariant}.png`))) mask = 0b111;
        if (mask === 0) continue;
        paths[bt] = p;
        masks[bt] = mask;
        bodyTypes.add(bt);
        continue;
      }
      ANIMS.forEach((anim, bit) => {
        if (!declaredAnims.includes(anim)) return;
        const found = candidates.some((candidate) => exists(sampleVariant ? `${candidate}${anim}/${sampleVariant}.png` : `${candidate}${anim}.png`));
        if (found) mask |= 1 << bit;
      });
      // La capa entra solo si sirve en el editor; las de combate van de pasajeras.
      if (mask === 0) continue;
      GAME_ANIMS.forEach((anim, index) => {
        const found = candidates.some((candidate) => exists(sampleVariant ? `${candidate}${anim}/${sampleVariant}.png` : `${candidate}${anim}.png`));
        if (found) mask |= 1 << (ANIMS.length + index);
      });
      paths[bt] = p;
      masks[bt] = mask;
      bodyTypes.add(bt);
    }
    if (Object.keys(paths).length === 0) continue;
    layers.push({ z: layer.zPos ?? 100, p: paths, a: masks, ...(layer.custom_animation === "walk_128" ? { o: 1 } : {}) });
  }

  // Capas de ataque de las armas (solo el juego las usa).
  const attackLayers = [];
  for (const key of allLayerKeys) {
    const layer = def[key];
    const attack = ATTACK_LAYERS[layer.custom_animation];
    if (!attack) continue;
    const paths = {};
    for (const bt of BODY_TYPES) {
      const p = layer[bt];
      if (typeof p !== "string") continue;
      if (!exists(sampleVariant ? `${p}${sampleVariant}.png` : `${p}.png`)) continue;
      paths[bt] = p;
    }
    if (Object.keys(paths).length === 0) continue;
    attackLayers.push({ z: layer.zPos ?? 100, p: paths, an: attack[0], f: attack[1] });
  }
  if (layers.length === 0) { skipped.noAnimation++; continue; }
  if (bodyTypes.size === 0) { skipped.noBodyType++; continue; }

  const id = base;
  // Los blasones y la pintura solo tienen sentido sobre un escudo heráldico.
  const heraldic = descriptor.type === "shield_pattern" || descriptor.type === "shield_paint";
  const heraldryMatch = /^shield_heater_(revised_)?pattern_(.+)$/.exec(base);
  const displayName = heraldryMatch && HERALDRY[heraldryMatch[2]]
    ? `${HERALDRY[heraldryMatch[2]]}${heraldryMatch[1] ? " II" : ""}`
    : ID_NAMES[base] ?? translateName(def.name);
  const required = def.required_tags ?? (heraldic ? ["heater"] : undefined);
  items[id] = {
    n: displayName,
    t: def.type_name ?? base,
    c: category.id,
    g: group.id,
    b: BODY_TYPES.filter((bt) => bodyTypes.has(bt)),
    l: layers,
    ...(variants ? { v: variants.map((v) => ({ id: v, n: translateColor(v, def.name) })) } : {}),
    ...(channels ? { ch: channels } : {}),
    ...(def.tags ? { tg: def.tags } : {}),
    ...(required ? { rq: required } : {}),
    ...(ADDON_NEEDS[def.type_name] ? { nd: ADDON_NEEDS[def.type_name] } : {}),
    ...(def.replace_in_path ? { rp: def.replace_in_path } : {}),
    ...(def.priority ? { pr: def.priority } : {}),
    ...(attackLayers.length ? { x: attackLayers } : {}),
  };
  if (!groupItems.has(group.id)) groupItems.set(group.id, []);
  groupItems.get(group.id).push(id);

  credits[id] = (def.credits ?? []).map((c) => ({
    f: c.file,
    a: c.authors ?? [],
    l: c.licenses ?? [],
    u: c.urls ?? [],
    ...(c.notes ? { n: c.notes } : {}),
  }));
}

// Nombre original del head seleccionado -> clave de replace_in_path.
// Se guarda el nombre original (en inglés) de las piezas que otras referencian.
const referenced = new Set();
for (const item of Object.values(items)) {
  if (item.rp) for (const typeName of Object.keys(item.rp)) referenced.add(typeName);
}
for (const file of walk(DEFS)) {
  const base = path.basename(file, ".json");
  if (!items[base] || !referenced.has(items[base].t)) continue;
  items[base].on = readJson(file).name.replaceAll(" ", "_");
}

// Blasones aparecen después de los escudos en la interfaz.
const GROUP_ORDER = { blasones: 1 };
const categories = CATEGORIES.map((cat) => ({
  id: cat.id,
  label: cat.label,
  groups: cat.groups
    .map((g) => ({ id: g.id, label: g.label, items: (groupItems.get(g.id) ?? []).sort((a, b) => items[a].n.localeCompare(items[b].n, "es")) }))
    .filter((g) => g.items.length > 0)
    .sort((a, b) => (GROUP_ORDER[a.id] ?? 0) - (GROUP_ORDER[b.id] ?? 0)),
}));

// Compactación: listas de paletas repetidas y rutas iguales por complexión.
const paletteSets = [];
const paletteSetIndex = new Map();
for (const item of Object.values(items)) {
  for (const ch of item.ch ?? []) {
    const key = ch.o.join(",");
    if (!paletteSetIndex.has(key)) { paletteSetIndex.set(key, paletteSets.length); paletteSets.push(ch.o); }
    ch.o = paletteSetIndex.get(key);
    if (ch.g === undefined) delete ch.g;
  }
  for (const layer of item.l) {
    const paths = Object.values(layer.p);
    const masks = Object.values(layer.a);
    if (Object.keys(layer.p).length === item.b.length && new Set(paths).size === 1) layer.p = paths[0];
    if (Object.keys(layer.a).length === item.b.length && new Set(masks).size === 1) layer.a = masks[0];
  }
  for (const layer of item.x ?? []) {
    const paths = Object.values(layer.p);
    if (Object.keys(layer.p).length === item.b.length && new Set(paths).size === 1) layer.p = paths[0];
  }
}

const catalog = {
  v: 1,
  source: "Universal LPC Spritesheet Character Generator",
  frame: 64,
  bodyTypes: BODY_TYPES,
  anims: ANIMS,
  gameAnims: GAME_ANIMS,
  palettes: paletteTable,
  paletteSets,
  categories,
  items,
};

fs.writeFileSync(path.join(LPC, "catalog.json"), JSON.stringify(catalog));
fs.writeFileSync(path.join(LPC, "credits.json"), JSON.stringify(credits));

const kb = (file) => (fs.statSync(path.join(LPC, file)).size / 1024).toFixed(0);
console.log(`Piezas: ${Object.keys(items).length}`);
for (const cat of categories) {
  console.log(`  ${cat.label}: ${cat.groups.map((g) => `${g.label} ${g.items.length}`).join(", ")}`);
}
console.log(`Paletas: ${Object.keys(paletteTable).length}`);
console.log(`Omitidas: ${JSON.stringify({ ...skipped, uncategorized: skipped.uncategorized.length })}`);
if (skipped.uncategorized.length) console.log(`Sin categoría: ${skipped.uncategorized.join(", ")}`);
console.log(`catalog.json ${kb("catalog.json")} KB, credits.json ${kb("credits.json")} KB`);
