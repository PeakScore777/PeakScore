/**
 * Catálogo del armario de la racha. No depende del navegador: lo usan la
 * página, el laboratorio y la API que valida lo que se guarda.
 */

export const SLOTS = [
  { id: "hat", label: "Cabeza" },
  { id: "face", label: "Cara" },
  { id: "top", label: "Ropa" },
  { id: "neck", label: "Cuello" },
  { id: "hands", label: "Manos" },
  { id: "back", label: "Espalda" },
  { id: "feet", label: "Pies" },
  { id: "color", label: "Color" },
] as const;

export type SlotId = (typeof SLOTS)[number]["id"];
export type GarmentSlot = Exclude<SlotId, "color">;
export type Look = Partial<Record<SlotId, string>>;

export const RARITIES = {
  comun: { label: "Común" },
  poco: { label: "Poco común" },
  rara: { label: "Rara" },
  epica: { label: "Épica" },
  legendaria: { label: "Legendaria" },
  mitica: { label: "Mítica" },
} as const;
export type Rarity = keyof typeof RARITIES;
export const RARITY_ORDER = Object.keys(RARITIES) as Rarity[];

/** Para una colección nueva basta añadirla aquí y usarla en sus prendas. */
export const COLLECTIONS = {
  clasica: "Clásica",
  colombia: "Colombia",
  futbol: "Fútbol colombiano",
  pista: "Racing",
  escarabajo: "Ciclismo colombiano",
  nocturna: "Carrera nocturna",
  profesiones: "Carreras y profesiones",
  deportes: "Deportes",
  naturaleza: "Naturaleza",
  fantasia: "Fantasía",
  campeon: "Campeón",
} as const;
export type CollectionId = keyof typeof COLLECTIONS;

export interface WardrobeItem {
  id: string;
  slot: SlotId;
  name: string;
  /** Días de racha que hay que alcanzar para conseguirla. */
  days: number;
  rarity: Rarity;
  collection: CollectionId;
  text: string;
}

const rarityFor = (days: number): Rarity => (days >= 300 ? "mitica" : days >= 150 ? "legendaria" : days >= 60 ? "epica" : days >= 21 ? "rara" : days >= 8 ? "poco" : "comun");
const item = (slot: SlotId, id: string, name: string, days: number, collection: CollectionId, text: string): WardrobeItem => ({
  slot, id, name, days, rarity: rarityFor(days), collection, text,
});

export const WARDROBE: readonly WardrobeItem[] = [
  // Colores
  item("color", "mint", "Menta", 5, "clasica", "Fuego verde de sales de cobre."),
  item("color", "ocean", "Océano", 14, "clasica", "La llama más caliente es la azul."),
  item("color", "gum", "Chicle", 21, "clasica", "Rosa intenso con vientre crema."),
  item("color", "night", "Medianoche", 75, "clasica", "Carbón violeta con brasas encendidas."),
  item("color", "gold", "Oro", 150, "clasica", "Metal líquido con brillo propio."),
  item("color", "rainbow", "Arcoíris", 365, "clasica", "Cambia de tono sin parar."),

  // Clásica
  item("top", "tee", "Camiseta de chispa", 1, "clasica", "Algodón naranja con una chispa al pecho."),
  item("feet", "sneakers", "Tenis", 2, "clasica", "Suela de goma y cordones blancos."),
  item("hat", "cap", "Gorra de chispa", 3, "clasica", "Visera curva y botón arriba."),
  item("face", "round", "Gafas redondas", 5, "clasica", "Montura dorada para estudiar."),
  item("neck", "scarf", "Bufanda", 7, "clasica", "Lana tejida que ondea al saltar."),
  item("hat", "beanie", "Gorro de lana", 10, "clasica", "Punto grueso con pompón."),
  item("back", "bag", "Morral escolar", 14, "clasica", "Lona con correas y bolsillo."),
  item("face", "shades", "Gafas de sol", 14, "clasica", "Lente oscuro con reflejo."),
  item("hands", "mittens", "Manoplas", 18, "clasica", "A juego con el gorro de lana."),
  item("top", "hoodie", "Buzo", 21, "clasica", "Felpa carbón con bolsillo canguro."),
  item("neck", "bow", "Corbatín", 25, "clasica", "Satén rojo para días de examen."),
  item("hat", "grad", "Birrete", 30, "clasica", "Borla dorada que se balancea."),
  item("feet", "boots", "Botas", 40, "clasica", "Cuero con puño vuelto."),
  item("top", "suit", "Traje", 45, "clasica", "Solapa, camisa y corbata."),
  item("face", "hearts", "Gafas de corazón", 45, "clasica", "Para quien ama su racha."),
  item("back", "cape", "Capa", 75, "clasica", "Terciopelo rojo que vuela contigo."),
  item("feet", "skates", "Patines", 90, "clasica", "Cuatro ruedas que giran."),
  item("hat", "crown", "Corona", 100, "clasica", "Oro labrado a la medida del fuego."),
  item("top", "hero", "Superhéroe", 100, "clasica", "Traje de una pieza con emblema."),
  item("face", "visor", "Visor", 120, "clasica", "Pantalla ámbar que escanea."),
  item("back", "jetpack", "Jetpack", 200, "clasica", "Dos turbinas que empujan al saltar."),

  // Colombia
  item("neck", "poncho", "Pañuelo raboegallo", 4, "colombia", "El pañuelo rojo de arrieros y cosecheros."),
  item("feet", "alpargatas", "Alpargatas", 8, "colombia", "Suela de fique y galón tricolor."),
  item("hat", "aguadeno", "Sombrero aguadeño", 12, "colombia", "Palma de iraca con cinta negra, de Aguadas."),
  item("back", "mochila", "Mochila tejida", 16, "colombia", "Tejido de lana con greca geométrica."),
  item("top", "ruana", "Ruana cafetera", 20, "colombia", "Lana virgen en tonos café."),
  item("top", "tricolor", "Orgullo colombiano", 28, "colombia", "Uniforme con la franja tricolor en diagonal."),
  item("hat", "explorer", "Sombrero de expedición", 35, "colombia", "Ala ancha y pluma de guacamaya."),
  item("top", "expedition", "Chaleco de páramo", 42, "colombia", "Bolsillos, brújula y mangas remangadas."),
  item("back", "trek", "Morral de montaña", 48, "colombia", "Aislante enrollado y banderín."),
  item("feet", "trekboots", "Botas de travesía", 52, "colombia", "Suela dentada para la cordillera."),
  item("hat", "vueltiao", "Sombrero vueltiao", 60, "colombia", "Caña flecha trenzada, símbolo del pueblo zenú."),
  item("top", "champion_co", "Campeón colombiano", 80, "colombia", "Chaqueta de podio con vivos tricolores."),

  // Automovilismo
  item("hands", "race_gloves", "Guantes de piloto", 24, "pista", "Palma de gamuza y puño ajustado."),
  item("feet", "race_boots", "Botines de piloto", 32, "pista", "Caña alta y suela fina para sentir el pedal."),
  item("top", "race_suit", "Mono de piloto", 50, "pista", "Ignífugo, claro, con el número 11."),
  item("neck", "hans", "Collarín de seguridad", 55, "pista", "Carbono que protege el cuello."),
  item("hat", "race_helmet", "Casco integral", 70, "pista", "Cubre toda la llama y su visera ahumada se levanta."),
  item("back", "wing", "Alerón", 85, "pista", "Carga aerodinámica para no despegar."),

  // Ciclismo
  item("hands", "bike_gloves", "Guantes de ciclista", 22, "escarabajo", "Dedos libres y palma acolchada."),
  item("feet", "cleats", "Zapatillas de ruta", 26, "escarabajo", "Cierre de rosca y suela rígida."),
  item("face", "sport", "Gafas de ruta", 34, "escarabajo", "Lente panorámico iridiscente."),
  item("top", "maillot", "Maillot de líder", 38, "escarabajo", "Amarillo de líder y culote negro."),
  item("hat", "aero_helmet", "Casco aerodinámico", 58, "escarabajo", "Cola de gota y canales de aire."),
  item("neck", "medal", "Medalla", 50, "escarabajo", "Cinta tricolor y sol en relieve."),

  // Nocturna
  item("feet", "neon_shoes", "Zapatillas luminosas", 65, "nocturna", "La suela se enciende al pisar."),
  item("hands", "neon_gloves", "Guantes reflectantes", 72, "nocturna", "Nudillos con luz propia."),
  item("top", "neon_suit", "Traje reflectante", 95, "nocturna", "Tejido técnico con fibra óptica."),
  item("back", "neon_pack", "Baliza dorsal", 110, "nocturna", "Marca tu ritmo con pulsos de luz."),
  item("hat", "neon_helmet", "Casco nocturno", 130, "nocturna", "Visera ámbar y banda de luz."),

  // Campeón
  item("hands", "gold_gloves", "Guantes de oro", 140, "campeon", "Placas doradas sobre cuero negro."),
  item("feet", "gold_boots", "Botas de oro", 160, "campeon", "Puntera y talón chapados."),
  item("top", "gold_suit", "Traje de campeón", 180, "campeon", "Carbón mate con vetas doradas."),
  item("back", "champion_cape", "Capa de campeón", 240, "campeon", "Negra por fuera, brasa por dentro."),
  item("hat", "laurel", "Laurel de campeón", 300, "campeon", "Hojas de oro que rodean la llama."),

  // Fútbol colombiano: diseños propios con colores nacionales y de ciudad, sin escudos ni marcas
  item("face", "fut_paint", "Pintura tricolor", 2, "futbol", "Tres trazos en cada mejilla, listos para el himno."),
  item("top", "fut_local", "Tricolor de local", 6, "futbol", "Camiseta amarilla, pantaloneta azul y medias rojas."),
  item("feet", "fut_boots_black", "Guayos clásicos", 6, "futbol", "Cuero negro con seis taches."),
  item("hat", "fut_band", "Vincha tricolor", 9, "futbol", "Felpa que deja la llama al aire."),
  item("neck", "fut_scarf", "Bufanda de hincha", 11, "futbol", "Tejida para cantar noventa minutos."),
  item("top", "fut_azul", "Azul de la capital", 13, "futbol", "Degradado azul, dorsal 9."),
  item("top", "fut_cardenal", "Roja de la capital", 15, "futbol", "Roja con vivos blancos, dorsal 8."),
  item("hands", "fut_ball", "Balón", 17, "futbol", "Gira sobre la mano y salta contigo."),
  item("top", "fut_verde", "Verdiblanca de la montaña", 19, "futbol", "Franjas verdes y blancas, dorsal 11."),
  item("hat", "fut_beanie", "Gorro de hincha", 23, "futbol", "Lana tricolor con pompón."),
  item("feet", "fut_boots", "Guayos tricolor", 27, "futbol", "Amarillos, con suela azul y raya roja."),
  item("top", "fut_escarlata", "Escarlata del valle", 29, "futbol", "Roja con banda oscura, dorsal 5."),
  item("hands", "flag_co", "Bandera de Colombia", 31, "futbol", "Ondea de verdad cuando saltas."),
  item("top", "fut_caribe", "Rojiblanca del Caribe", 33, "futbol", "Rayas rojas y blancas, dorsal 9."),
  item("neck", "whistle", "Silbato", 36, "futbol", "Pita el inicio de tu jornada de estudio."),
  item("top", "fut_cafetero", "Aurirroja cafetera", 39, "futbol", "Amarilla con greca roja, dorsal 6."),
  item("hands", "captain", "Cinta de capitán", 44, "futbol", "Quien la lleva no falta un solo día."),
  item("top", "fut_visita", "Tricolor de visitante", 47, "futbol", "Azul noche con zigzag y dorsal 7."),
  item("hands", "fut_gloves", "Guantes de portero", 54, "futbol", "Palma de látex y nudillos reforzados."),
  item("top", "fut_portero", "Uniforme de portero", 57, "futbol", "Codos y rodillas acolchados, dorsal 1."),
  item("back", "fut_flag", "Bandera de capa", 62, "futbol", "La tricolor en la espalda, como en la vuelta olímpica."),
  item("color", "team", "Tricolor", 66, "futbol", "Cuerpo amarillo y puntas rojas."),
  item("top", "fut_dt", "Director técnico", 68, "futbol", "Buzo de concentración con la palabra PROFE."),
  item("top", "fut_retro", "Retro tricolor", 88, "futbol", "Roja con franjas, al estilo de los noventa."),
  item("hat", "fut_jester", "Gorro de carnaval", 92, "futbol", "Tres puntas con cascabel que se mueven solas."),
  item("neck", "gold_boot", "Medalla de goleador", 115, "futbol", "Oro hexagonal con el número uno."),
  item("feet", "fut_boots_gold", "Guayos de oro", 170, "futbol", "Para quien siempre define."),
  item("hands", "fut_cup", "Copa de oro", 220, "futbol", "Se levanta con las dos manos y una racha enorme."),

  // Más Racing
  item("hat", "pit_headset", "Auriculares de boxes", 9, "pista", "Con micrófono para hablar con el equipo."),
  item("top", "pit_crew", "Equipo de boxes", 25, "pista", "Cambian cuatro ruedas en dos segundos."),
  item("top", "kart_suit", "Mono de kart", 37, "pista", "Donde empiezan todos los campeones."),
  item("hat", "kart_helmet", "Casco de kart", 41, "pista", "Integral, con el 23 a los lados."),
  item("face", "rally_goggles", "Antiparras de rally", 46, "pista", "Cinta tricolor y lente ámbar."),
  item("hands", "checkered", "Bandera a cuadros", 49, "pista", "La que todos quieren ver primero."),
  item("top", "rally_suit", "Mono de rally", 53, "pista", "Con el barro de la última etapa."),
  item("hat", "rally_helmet", "Casco de rally", 61, "pista", "Abierto, con visera e intercomunicador."),
  item("feet", "moto_boots", "Botas de moto", 64, "pista", "Hebillas metálicas y puntera rígida."),
  item("hands", "moto_gloves", "Guantes de moto", 67, "pista", "Nudillos de carbono."),
  item("top", "moto_suit", "Traje de moto", 78, "pista", "Cuero con hombreras y deslizaderas."),
  item("hat", "moto_helmet", "Casco de moto", 82, "pista", "Visera naranja que se levanta."),
  item("back", "check_cape", "Capa a cuadros", 105, "pista", "La bandera de meta, ahora en tu espalda."),
  item("top", "champ_racing", "Mono de campeón", 190, "pista", "Blanco y oro, dorsal 1."),
  item("hat", "champ_helmet", "Casco de campeón", 210, "pista", "Franja dorada y visera ahumada."),
  item("hands", "race_cup", "Trofeo de carrera", 230, "pista", "Base a cuadros y gema roja."),
  item("top", "maillot_co", "Maillot tricolor", 43, "escarabajo", "Franjas nacionales sobre culote azul."),
  item("top", "bmx_kit", "Uniforme de BMX", 63, "escarabajo", "Dorsal 80, hecho para volar."),
  item("hat", "bmx_helmet", "Casco de BMX", 69, "escarabajo", "Mentonera y visera larga."),
  item("top", "escalador", "Maillot de escalador", 74, "escarabajo", "Lunares para quien manda en la montaña."),

  // Colombia
  item("top", "cumbiero", "Traje de cumbia", 24, "colombia", "Camisa blanca con vivos rojos."),
  item("hat", "cumbia", "Sombrero de cumbia", 34, "colombia", "Caña flecha con cinta roja."),

  // Profesiones
  item("hands", "book", "Libro", 3, "profesiones", "Tapa roja con letras doradas."),
  item("top", "teacher", "Docencia", 7, "profesiones", "Cárdigan de lana con coderas."),
  item("hands", "seedling", "Plántula", 10, "profesiones", "Crece un poco cada día, como tu racha."),
  item("top", "agronomist", "Agronomía", 12, "profesiones", "Overol de dril y camisa de cuadros."),
  item("face", "mask", "Tapabocas", 13, "profesiones", "Tres pliegues y tiras elásticas."),
  item("top", "nurse_scrubs", "Enfermería", 16, "profesiones", "Uniforme coral con cuatro bolsillos."),
  item("feet", "clogs", "Zuecos clínicos", 17, "profesiones", "Para turnos largos."),
  item("hat", "surgeon_cap", "Gorro quirúrgico", 18, "profesiones", "Se anuda atrás."),
  item("neck", "stethoscope", "Estetoscopio", 20, "profesiones", "La campana se balancea al moverte."),
  item("top", "med_coat", "Medicina", 22, "profesiones", "Bata blanca, corbata y bolígrafos."),
  item("face", "lab_goggles", "Gafas de laboratorio", 23, "profesiones", "Protección transparente."),
  item("top", "sci_coat", "Ciencias", 26, "profesiones", "Bata con manchas de reactivo y carné."),
  item("hands", "flask", "Matraz", 27, "profesiones", "Las burbujas suben de verdad."),
  item("hat", "hard_hat", "Casco de obra", 29, "profesiones", "Nervaduras, ala y barbuquejo."),
  item("top", "engineer", "Ingeniería", 31, "profesiones", "Chaleco reflectante, radio y cinturón."),
  item("hands", "wrench", "Llave inglesa", 33, "profesiones", "Acero con mango forrado."),
  item("feet", "work_boots", "Botas de seguridad", 36, "profesiones", "Puntera de acero."),
  item("hat", "headphones", "Auriculares", 38, "profesiones", "Aros luminosos y micrófono."),
  item("top", "dev_hoodie", "Ingeniería de sistemas", 39, "profesiones", "Buzo con llaves en el pecho."),
  item("hands", "laptop", "Portátil", 42, "profesiones", "Con código de colores en pantalla."),
  item("hat", "beret", "Boina", 44, "profesiones", "Fieltro rojo, un poco ladeada."),
  item("top", "designer", "Diseño", 46, "profesiones", "Delantal con pintura fresca."),
  item("hands", "brush", "Pincel y paleta", 48, "profesiones", "Cinco colores listos para mezclar."),
  item("hat", "arch_helmet", "Casco de arquitectura", 51, "profesiones", "Blanco, para visitar la obra."),
  item("top", "architect", "Arquitectura", 53, "profesiones", "Chaqueta de cuadros y cuello alto."),
  item("hands", "blueprint", "Planos", 54, "profesiones", "Una casa dibujada en azul."),
  item("back", "plan_tube", "Portaplanos", 56, "profesiones", "Tubo rígido en bandolera."),
  item("feet", "loafers", "Mocasines", 58, "profesiones", "Charol con herraje dorado."),
  item("hat", "fedora", "Sombrero de fieltro", 59, "profesiones", "Negro con cinta granate."),
  item("top", "law_suit", "Derecho", 61, "profesiones", "Traje, corbata roja e insignia."),
  item("hands", "gavel", "Mazo", 63, "profesiones", "Orden en la sala."),
  item("hands", "briefcase", "Maletín", 65, "profesiones", "Cuero con cierres dorados."),
  item("hat", "chef_hat", "Gorro de chef", 70, "profesiones", "Alto y con once pliegues."),
  item("top", "chef_coat", "Gastronomía", 72, "profesiones", "Doble botonadura y mandil rojo."),
  item("hands", "pan", "Sartén con huevo", 74, "profesiones", "El huevo salta contigo."),
  item("top", "vet_scrubs", "Veterinaria", 76, "profesiones", "Uniforme verde con una huella."),
  item("top", "dentist", "Odontología", 79, "profesiones", "Azul, con una muela en el bolsillo."),
  item("hands", "toothbrush", "Cepillo gigante", 81, "profesiones", "Para predicar con el ejemplo."),
  item("hat", "press_hat", "Sombrero de prensa", 84, "profesiones", "Con la acreditación en la cinta."),
  item("top", "reporter", "Periodismo", 86, "profesiones", "Chaleco lleno de bolsillos."),
  item("neck", "camera", "Cámara", 89, "profesiones", "Cuelga del cuello, lista para la foto."),
  item("hands", "news_mic", "Micrófono de noticias", 94, "profesiones", "Cubo naranja con una chispa."),
  item("hat", "dj_headphones", "Auriculares dorados", 98, "profesiones", "De estudio de grabación."),
  item("top", "stage_jacket", "Música", 102, "profesiones", "Chaqueta de lentejuelas y charreteras."),
  item("hands", "microphone", "Micrófono", 108, "profesiones", "Rejilla metálica y anillo de oro."),
  item("back", "guitar", "Guitarra", 112, "profesiones", "Seis clavijas doradas."),
  item("face", "aviators", "Gafas de aviador", 118, "profesiones", "Lente en gota y montura fina."),
  item("hat", "pilot_cap", "Gorra de capitán", 122, "profesiones", "Alas doradas y visera de charol."),
  item("neck", "arrow_tie", "Corbata con pisacorbata", 124, "profesiones", "Nudo pequeño, detalle dorado."),
  item("top", "aviator", "Aviación", 126, "profesiones", "Cuatro galones en la manga."),
  item("hat", "fire_helmet", "Casco de bomberos", 135, "profesiones", "Escudo 119 y banda reflectante."),
  item("top", "fire_coat", "Bomberos", 138, "profesiones", "Chaquetón con broches metálicos."),
  item("hands", "extinguisher", "Extintor", 142, "profesiones", "Manguera, seguro y manómetro."),
  item("back", "hose", "Equipo de respiración", 145, "profesiones", "Botella amarilla y manguera enrollada."),
  item("feet", "rain_boots", "Botas de agua", 148, "profesiones", "Amarillas, para no resbalar."),
  item("feet", "space_boots", "Botas lunares", 155, "profesiones", "Suela metálica para poca gravedad."),
  item("hands", "space_gloves", "Guantes espaciales", 165, "profesiones", "Con anillo de presión."),
  item("top", "space_suit", "Ingeniería aeroespacial", 175, "profesiones", "Panel de control y bandera en el pecho."),
  item("back", "space_pack", "Soporte vital", 200, "profesiones", "Tres pilotos que parpadean."),
  item("hat", "space_helmet", "Casco espacial", 250, "profesiones", "Visera dorada que se levanta."),
  item("hands", "surgical_gloves", "Guantes quirúrgicos", 19, "profesiones", "Nitrilo ajustado."),
  item("hands", "work_gloves", "Guantes de trabajo", 28, "profesiones", "Cuero amarillo con puño de lona."),
  item("back", "wings_gold", "Alas doradas", 330, "campeon", "Tres filas de plumas que se abren al saltar."),
  item("hat", "champion_crown", "Corona de campeón", 360, "campeon", "Alada, con los colores del país en las gemas."),

  // Mundos y oficios sumados después
  item("top", "polyglot", "Idiomas", 20, "profesiones", "Saluda en ocho lenguas."),
  item("hands", "globe", "Globo terráqueo", 20, "profesiones", "Gira sobre su eje."),
  item("top", "coach_pe", "Educación física", 24, "profesiones", "Chaqueta y pantalón de calentamiento."),
  item("top", "logistics", "Logística", 25, "profesiones", "Chaleco con franja y bolsillos."),
  item("hands", "parcel", "Paquete", 25, "profesiones", "Con su código de barras."),
  item("top", "mechanic", "Mecánica automotriz", 28, "profesiones", "Overol con huellas de grasa."),
  item("hat", "mech_cap", "Gorra de taller", 28, "profesiones", "Azul con ribete rojo y tuerca."),
  item("hands", "tire", "Llanta", 29, "profesiones", "Rin de cinco tuercas."),
  item("top", "biologist", "Biología", 31, "profesiones", "Camisa de campo con hoja bordada."),
  item("hands", "net", "Red y mariposa", 31, "profesiones", "La mariposa revolotea y nunca se deja atrapar."),
  item("top", "psychologist", "Psicología", 35, "profesiones", "Cárdigan lila con la letra psi."),
  item("hands", "notebook", "Libreta de notas", 35, "profesiones", "Argollas y lápiz."),
  item("top", "historian", "Historia y arqueología", 42, "profesiones", "Chaqueta de expedición con bandolera."),
  item("hands", "magnifier", "Lupa", 42, "profesiones", "Para mirar de cerca el pasado."),
  item("top", "electrician", "Electricidad", 44, "profesiones", "Con cartuchera de herramientas."),
  item("hands", "bulb", "Bombillo", 44, "profesiones", "Se enciende solo."),
  item("hat", "weld_mask", "Careta de soldar", 48, "profesiones", "Se levanta para dejar ver la cara."),
  item("top", "welder", "Soldadura", 48, "profesiones", "Delantal y mangas de carnaza."),
  item("hands", "torch", "Antorcha de soldar", 49, "profesiones", "Chispa azul que parpadea."),
  item("top", "finance", "Economía y finanzas", 52, "profesiones", "Traje azul de raya fina."),
  item("hands", "chart", "Gráfica", 51, "profesiones", "Barras y una línea que sube."),
  item("top", "director", "Cine y audiovisual", 53, "profesiones", "Negro de rodaje."),
  item("hands", "clapper", "Claqueta", 53, "profesiones", "Se abre y se cierra: acción."),
  item("top", "astronomer", "Astronomía", 58, "profesiones", "Bata nocturna con constelación."),
  item("hands", "telescope", "Telescopio", 59, "profesiones", "Tubo azul y anillos dorados."),
  item("top", "robotics", "Robótica e IA", 88, "profesiones", "Panel con pulso y luces."),
  item("hands", "robot", "Robot de bolsillo", 89, "profesiones", "Parpadea cuando te mira."),
  item("hands", "basket_ball", "Balón de baloncesto", 15, "deportes", "Naranja, con sus ocho gajos."),
  item("top", "basket_kit", "Baloncesto", 16, "deportes", "Dorsal 24."),
  item("hands", "racket", "Raqueta", 33, "deportes", "Cuerdas tensas y pelota."),
  item("top", "tennis_kit", "Tenis", 34, "deportes", "Blanco con franja verde."),
  item("hat", "swim_cap", "Gorro de natación", 46, "deportes", "Silicona que cubre toda la llama."),
  item("top", "swim_kit", "Natación", 46, "deportes", "Neopreno con ola."),
  item("hands", "box_gloves", "Guantes de boxeo", 67, "deportes", "Acolchados y brillantes."),
  item("top", "box_robe", "Boxeo", 67, "deportes", "Bata de entrada al ring."),
  item("hat", "leaf_crown", "Corona de hojas", 36, "naturaleza", "Hojas de tres verdes y flores."),
  item("top", "forest", "Bosque", 44, "naturaleza", "Tejido de hojas con cinturón de corteza."),
  item("hands", "shell", "Concha con perla", 85, "naturaleza", "Se cierra en abanico."),
  item("hat", "ocean_crown", "Corona de coral", 90, "naturaleza", "Olas de coral y siete perlas."),
  item("top", "ocean", "Océano", 95, "naturaleza", "Escamas que brillan."),
  item("hat", "wizard_hat", "Sombrero de mago", 60, "fantasia", "La punta se mece sola."),
  item("top", "wizard_robe", "Túnica de mago", 60, "fantasia", "Violeta con estrellas doradas."),
  item("hands", "staff", "Bastón de cristal", 75, "fantasia", "El cristal late al usar poderes."),
  item("hands", "lyre", "Lira", 74, "fantasia", "Cinco cuerdas de oro."),
  item("top", "toga", "Toga", 72, "fantasia", "Lino blanco con banda dorada."),
  item("hands", "fan", "Abanico de guerra", 110, "fantasia", "Nueve varillas rojas y crema."),
  item("hat", "samurai_helmet", "Casco de samurái", 120, "fantasia", "Láminas en la nuca y cuernos dorados."),
  item("top", "samurai_armor", "Armadura de samurái", 120, "fantasia", "Placas lacadas unidas con cordón."),
  item("hands", "shield_round", "Escudo", 145, "fantasia", "Franja dorada y umbo de metal."),
  item("hat", "knight_helmet", "Yelmo", 150, "fantasia", "Abierto al frente y con penacho."),
  item("top", "knight_armor", "Armadura de caballero", 150, "fantasia", "Acero pulido con hombreras."),
];

/** Conjuntos: combinaciones de prendas reales que ya están pensadas para verse juntas. */
export interface Outfit {
  id: string;
  name: string;
  text: string;
  collection: CollectionId;
  look: Look;
}
const outfit = (collection: CollectionId, id: string, name: string, text: string, look: Look): Outfit => ({ collection, id, name, text, look });

export const OUTFITS: readonly Outfit[] = [
  outfit("clasica", "estudiante", "Primer día", "Lista para estudiar.", { hat: "cap", top: "tee", back: "bag", face: "round" }),
  outfit("clasica", "invierno", "Páramo frío", "Lana de pies a cabeza.", { hat: "beanie", neck: "scarf", top: "hoodie", hands: "mittens", feet: "boots" }),
  outfit("clasica", "grado", "Día de grado", "Lo que se viene.", { hat: "grad", top: "suit", neck: "bow", hands: "book" }),

  outfit("colombia", "colombia", "Colombia", "Vueltiao y tricolor.", { hat: "vueltiao", top: "tricolor", neck: "medal", feet: "alpargatas" }),
  outfit("colombia", "cafetera", "Ruta cafetera", "Del cafetal a la plaza.", { hat: "aguadeno", top: "ruana", neck: "poncho", back: "mochila", feet: "alpargatas" }),
  outfit("colombia", "cumbia", "Noche de cumbia", "Sombrero, pañuelo y ritmo.", { hat: "cumbia", top: "cumbiero", neck: "poncho", back: "mochila", feet: "alpargatas" }),
  outfit("colombia", "explorador", "Explorador andino", "Rumbo a la cordillera.", { hat: "explorer", top: "expedition", back: "trek", feet: "trekboots" }),
  outfit("colombia", "campeon_co", "Podio colombiano", "Chaqueta de ceremonia.", { hat: "laurel", top: "champion_co", neck: "medal", hands: "flag_co", feet: "cleats" }),

  outfit("futbol", "fut_local", "Tricolor de local", "Amarilla, azul y roja.", { hat: "fut_band", face: "fut_paint", top: "fut_local", hands: "fut_ball", feet: "fut_boots" }),
  outfit("futbol", "fut_visita", "Tricolor de visitante", "Azul noche, capitán.", { top: "fut_visita", hands: "captain", feet: "fut_boots_gold" }),
  outfit("futbol", "fut_portero", "Portero", "Aquí no entra nada.", { hat: "fut_band", top: "fut_portero", hands: "fut_gloves", feet: "fut_boots_black" }),
  outfit("futbol", "fut_azul", "Azul capitalino", "Camiseta 9.", { top: "fut_azul", neck: "fut_scarf", hands: "fut_ball", feet: "fut_boots_black" }),
  outfit("futbol", "fut_cardenal", "Rojo capitalino", "Camiseta 8.", { top: "fut_cardenal", hands: "captain", feet: "fut_boots_black" }),
  outfit("futbol", "fut_verde", "Verdiblanco", "Camiseta 11.", { top: "fut_verde", hands: "fut_ball", feet: "fut_boots_black" }),
  outfit("futbol", "fut_escarlata", "Escarlata", "Camiseta 5.", { top: "fut_escarlata", hands: "captain", feet: "fut_boots_black" }),
  outfit("futbol", "fut_caribe", "Rojiblanco", "Camiseta 9, con brisa.", { top: "fut_caribe", hands: "fut_ball", feet: "fut_boots" }),
  outfit("futbol", "fut_cafetero", "Aurirrojo", "Camiseta 6.", { top: "fut_cafetero", hands: "fut_ball", feet: "fut_boots" }),
  outfit("futbol", "fut_retro", "Leyenda de los noventa", "Copa en mano.", { top: "fut_retro", hands: "fut_cup", neck: "gold_boot", feet: "fut_boots_gold" }),
  outfit("futbol", "fut_hincha", "Hincha de corazón", "Tribuna completa.", { hat: "fut_jester", face: "fut_paint", top: "fut_local", neck: "fut_scarf", back: "fut_flag", hands: "flag_co", color: "team" }),
  outfit("futbol", "fut_dt", "Director técnico", "Tres sesiones por día.", { hat: "cap", top: "fut_dt", neck: "whistle", hands: "fut_ball" }),

  outfit("pista", "piloto", "Piloto", "Casco, mono, guantes y botines.", { hat: "race_helmet", top: "race_suit", neck: "hans", hands: "race_gloves", feet: "race_boots", back: "wing" }),
  outfit("pista", "kart", "Kart", "La primera carrera.", { hat: "kart_helmet", top: "kart_suit", hands: "race_gloves", feet: "race_boots" }),
  outfit("pista", "moto", "Moto", "Cuero y carbono.", { hat: "moto_helmet", top: "moto_suit", hands: "moto_gloves", feet: "moto_boots" }),
  outfit("pista", "rally", "Rally", "Barro y copiloto.", { hat: "rally_helmet", face: "rally_goggles", top: "rally_suit", hands: "moto_gloves", feet: "race_boots" }),
  outfit("pista", "boxes", "Equipo de boxes", "Dos segundos y fuera.", { hat: "pit_headset", top: "pit_crew", hands: "checkered", feet: "race_boots" }),
  outfit("pista", "campeon_pista", "Campeón de Racing", "Bandera a cuadros y trofeo.", { hat: "champ_helmet", top: "champ_racing", hands: "race_cup", back: "check_cape", feet: "gold_boots" }),

  outfit("escarabajo", "escarabajo", "Escarabajo", "Líder en la montaña.", { hat: "aero_helmet", face: "sport", top: "maillot", hands: "bike_gloves", feet: "cleats" }),
  outfit("escarabajo", "tricolor_ruta", "Tricolor de ruta", "Con los colores del país.", { hat: "aero_helmet", face: "sport", top: "maillot_co", hands: "bike_gloves", feet: "cleats" }),
  outfit("escarabajo", "escalador", "Rey de la montaña", "Lunares y medalla.", { hat: "aero_helmet", top: "escalador", neck: "medal", hands: "bike_gloves", feet: "cleats" }),
  outfit("escarabajo", "bmx", "BMX", "Pura potencia.", { hat: "bmx_helmet", face: "rally_goggles", top: "bmx_kit", hands: "moto_gloves" }),
  outfit("nocturna", "nocturno", "Carrera nocturna", "Se ve a un kilómetro.", { hat: "neon_helmet", top: "neon_suit", hands: "neon_gloves", back: "neon_pack", feet: "neon_shoes" }),

  outfit("profesiones", "medicina", "Medicina", "Turno de urgencias.", { hat: "surgeon_cap", top: "med_coat", neck: "stethoscope", hands: "surgical_gloves" }),
  outfit("profesiones", "enfermeria", "Enfermería", "Cuidar también es ciencia.", { hat: "surgeon_cap", face: "mask", top: "nurse_scrubs", neck: "stethoscope" }),
  outfit("profesiones", "ingenieria", "Ingeniería", "Casco, chaleco y llave.", { hat: "hard_hat", top: "engineer", hands: "wrench", feet: "work_boots" }),
  outfit("profesiones", "sistemas", "Ingeniería de sistemas", "Compila a la primera.", { hat: "headphones", top: "dev_hoodie", hands: "laptop" }),
  outfit("profesiones", "ciencias", "Ciencias", "Hipótesis, prueba y matraz.", { face: "lab_goggles", top: "sci_coat", hands: "flask" }),
  outfit("profesiones", "derecho", "Derecho", "Se abre la sesión.", { hat: "fedora", top: "law_suit", hands: "gavel" }),
  outfit("profesiones", "diseno", "Diseño", "Color por todas partes.", { hat: "beret", top: "designer", hands: "brush" }),
  outfit("profesiones", "arquitectura", "Arquitectura", "Del plano a la obra.", { hat: "arch_helmet", face: "round", top: "architect", hands: "blueprint", back: "plan_tube" }),
  outfit("profesiones", "docencia", "Docencia", "Enseñar deja huella.", { face: "round", top: "teacher", hands: "book" }),
  outfit("profesiones", "agronomia", "Agronomía", "El campo también se estudia.", { hat: "aguadeno", top: "agronomist", hands: "seedling", feet: "rain_boots" }),
  outfit("profesiones", "gastronomia", "Gastronomía", "Sale un pedido.", { hat: "chef_hat", top: "chef_coat", hands: "pan" }),
  outfit("profesiones", "veterinaria", "Veterinaria", "Pacientes de cuatro patas.", { hat: "surgeon_cap", top: "vet_scrubs", neck: "stethoscope" }),
  outfit("profesiones", "odontologia", "Odontología", "Sonrisa garantizada.", { face: "mask", top: "dentist", hands: "toothbrush" }),
  outfit("profesiones", "periodismo", "Periodismo", "En vivo y en directo.", { hat: "press_hat", top: "reporter", neck: "camera", hands: "news_mic", feet: "boots" }),
  outfit("profesiones", "musica", "Música", "Prueba de sonido.", { hat: "dj_headphones", top: "stage_jacket", hands: "microphone", back: "guitar", feet: "boots" }),
  outfit("profesiones", "aviacion", "Aviación", "Listos para despegar.", { hat: "pilot_cap", face: "aviators", top: "aviator", neck: "arrow_tie", hands: "briefcase" }),
  outfit("profesiones", "bomberos", "Bomberos", "Fuego amigo.", { hat: "fire_helmet", top: "fire_coat", hands: "extinguisher", back: "hose", feet: "rain_boots" }),
  outfit("profesiones", "aeroespacial", "Ingeniería aeroespacial", "Cuenta regresiva.", { hat: "space_helmet", top: "space_suit", hands: "space_gloves", back: "space_pack", feet: "space_boots" }),

  outfit("campeon", "campeon", "Campeón", "Oro sobre carbón.", { hat: "laurel", top: "gold_suit", neck: "medal", hands: "gold_gloves", back: "champion_cape", feet: "gold_boots" }),
  outfit("campeon", "leyenda", "Leyenda", "Un año entero ardiendo.", { color: "gold", hat: "champion_crown", top: "gold_suit", hands: "gold_gloves", back: "wings_gold", feet: "gold_boots" }),

  outfit("profesiones", "idiomas", "Idiomas", "El mundo en una frase.", { face: "round", top: "polyglot", hands: "globe" }),
  outfit("profesiones", "edufisica", "Educación física", "Calentamiento antes de todo.", { hat: "cap", top: "coach_pe", neck: "whistle", hands: "basket_ball" }),
  outfit("profesiones", "logistica", "Logística", "Entregado a tiempo.", { hat: "cap", top: "logistics", hands: "parcel" }),
  outfit("profesiones", "automotriz", "Mecánica automotriz", "Lista para el taller.", { hat: "mech_cap", top: "mechanic", hands: "tire", feet: "work_boots" }),
  outfit("profesiones", "biologia", "Biología", "Trabajo de campo.", { hat: "explorer", top: "biologist", hands: "net", feet: "trekboots" }),
  outfit("profesiones", "psicologia", "Psicología", "Escuchar con atención.", { face: "round", top: "psychologist", hands: "notebook" }),
  outfit("profesiones", "historia", "Historia", "El pasado deja pistas.", { hat: "fedora", top: "historian", hands: "magnifier", back: "bag" }),
  outfit("profesiones", "electricidad", "Electricidad", "Se hizo la luz.", { hat: "hard_hat", top: "electrician", hands: "bulb", feet: "work_boots" }),
  outfit("profesiones", "soldadura", "Soldadura", "Chispa azul.", { hat: "weld_mask", top: "welder", hands: "torch", feet: "work_boots" }),
  outfit("profesiones", "economia", "Economía", "Curva hacia arriba.", { face: "round", top: "finance", hands: "chart" }),
  outfit("profesiones", "cine", "Cine", "Cámara, y acción.", { hat: "beret", face: "shades", top: "director", hands: "clapper" }),
  outfit("profesiones", "astronomia", "Astronomía", "Noche despejada.", { face: "round", top: "astronomer", hands: "telescope", neck: "scarf" }),
  outfit("profesiones", "robotica", "Robótica e IA", "Con su primer robot.", { hat: "headphones", top: "robotics", hands: "robot" }),
  outfit("deportes", "baloncesto", "Baloncesto", "Triple sobre la bocina.", { hat: "fut_band", top: "basket_kit", hands: "basket_ball" }),
  outfit("deportes", "tenis", "Tenis", "Ventaja al saque.", { hat: "fut_band", top: "tennis_kit", hands: "racket" }),
  outfit("deportes", "natacion", "Natación", "Al agua, con fuego y todo.", { hat: "swim_cap", face: "lab_goggles", top: "swim_kit" }),
  outfit("deportes", "boxeo", "Boxeo", "Diez asaltos de estudio.", { top: "box_robe", hands: "box_gloves", neck: "medal" }),
  outfit("naturaleza", "bosque", "Guardián del bosque", "Hojas de tres verdes.", { hat: "leaf_crown", top: "forest", hands: "seedling" }),
  outfit("naturaleza", "oceano", "Océano", "Fuego bajo el agua.", { hat: "ocean_crown", top: "ocean", hands: "shell" }),
  outfit("fantasia", "mago", "Mago", "Estrellas y un bastón.", { hat: "wizard_hat", top: "wizard_robe", hands: "staff", back: "cape" }),
  outfit("fantasia", "olimpo", "Olimpo", "Laurel, lira y toga.", { hat: "laurel", top: "toga", hands: "lyre" }),
  outfit("fantasia", "samurai", "Samurái", "Disciplina diaria.", { hat: "samurai_helmet", top: "samurai_armor", hands: "fan" }),
  outfit("fantasia", "caballero", "Caballero", "Escudo en alto.", { hat: "knight_helmet", top: "knight_armor", hands: "shield_round", back: "cape" }),
];

const BY_ID = new Map(WARDROBE.map((entry) => [`${entry.slot}:${entry.id}`, entry]));
export const findItem = (slot: SlotId, id: string | undefined): WardrobeItem | undefined => (id ? BY_ID.get(`${slot}:${id}`) : undefined);

/* ---------- cofres ---------- */

/**
 * Cada día con premio trae un cofre. Su contenido es fijo y se conoce de
 * antemano: no hay azar, compras ni duplicados.
 */
export interface Chest {
  /** Día de racha que lo entrega: es también su identificador. */
  day: number;
  rarity: Rarity;
  items: WardrobeItem[];
}

const highest = (items: readonly WardrobeItem[]): Rarity =>
  RARITY_ORDER[Math.max(...items.map((entry) => RARITY_ORDER.indexOf(entry.rarity)))];

export const CHESTS: readonly Chest[] = [...new Set(WARDROBE.map((entry) => entry.days))]
  .sort((a, b) => a - b)
  .map((day) => {
    const items = WARDROBE.filter((entry) => entry.days === day);
    return { day, items, rarity: highest(items) };
  });
export const findChest = (day: number): Chest | undefined => CHESTS.find((chest) => chest.day === day);

/** Progreso que decide de quién es cada prenda. La mejor racha nunca baja. */
export interface Progress {
  best: number;
  opened: readonly number[];
}
export type ChestStatus = "locked" | "ready" | "opened";
export const chestStatus = (day: number, { best, opened }: Progress): ChestStatus =>
  best < day ? "locked" : opened.includes(day) ? "opened" : "ready";
export const readyChests = (progress: Progress) => CHESTS.filter((chest) => chestStatus(chest.day, progress) === "ready");

/** Una prenda es tuya cuando alcanzaste su día y abriste su cofre. */
export const owns = (entry: WardrobeItem, progress: Progress) => chestStatus(entry.days, progress) === "opened";

/** Quita del conjunto lo que no existe o todavía no es del estudiante. */
export function allowedLook(look: Look, progress: Progress): Look {
  const result: Look = {};
  for (const { id: slot } of SLOTS) {
    const entry = findItem(slot, look[slot]);
    if (entry && owns(entry, progress)) result[slot] = entry.id;
  }
  return result;
}

export const wearsAll = (look: Look, outfitLook: Look) => SLOTS.every(({ id }) => !outfitLook[id] || outfitLook[id] === look[id]);

export const outfitDays = (outfit: Outfit) =>
  Math.max(...SLOTS.map(({ id }) => findItem(id, outfit.look[id])?.days ?? 0));

export const sameLook = (a: Look, b: Look) => SLOTS.every(({ id }) => (a[id] ?? "") === (b[id] ?? ""));
