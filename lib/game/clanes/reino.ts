/**
 * Reglas visuales y de progreso del Reino (pantalla de mejoras con honor).
 *
 * Cada estructura es INDEPENDIENTE: lo que se ve de una depende solo de su propio nivel (0–40). Las torres no esperan a las
 * murallas ni el portón a las torres. Las funciones son puras: las usan el dibujo de la escena, la tarjeta de cada mejora
 * (para anunciar qué cambia en el siguiente nivel) y las pruebas.
 */
export const NIVEL_MAX = 40;
export const nv = (n: unknown) => Math.max(0, Math.min(NIVEL_MAX, Math.floor(Number(n)) || 0));

export type EstiloMuro = "ninguno" | "empalizada" | "piedra" | "piedra_oscura";
/** Empalizada: 1–7 (el anillo se va cerrando); piedra clara desde el 8; piedra oscura desde el 24. */
export const muroEstilo = (l: number): EstiloMuro => { const n = nv(l); return n >= 24 ? "piedra_oscura" : n >= 8 ? "piedra" : n >= 1 ? "empalizada" : "ninguno"; };
/** Fracción del anillo ya levantada (de 0 a 1). Con piedra el anillo está completo. */
export const muroProgreso = (l: number) => { const n = nv(l); return n >= 8 ? 1 : n / 7; };
/** Antorchas sobre la muralla de piedra: una cada 4 niveles desde el 12, hasta 8. */
export const muroAntorchas = (l: number) => { const n = nv(l); return n < 12 ? 0 : Math.min(8, Math.floor(n / 4) - 2); };
export const muroBanderas = (l: number) => (nv(l) >= 16 ? 4 : 0);
/** Foso de agua alrededor de la muralla desde el 30; se completa en el 36. */
export const fosoProgreso = (l: number) => { const n = nv(l); return n < 30 ? 0 : Math.min(1, (n - 29) / 7); };

export type EstiloTorre = "madera" | "round_media" | "round_alta" | "round_alta_tejado" | "square_alta_tejado";
export const torresCantidad = (l: number) => { const n = nv(l); return n <= 0 ? 0 : n >= 12 ? 4 : n >= 8 ? 3 : n >= 4 ? 2 : 1; };
export const torreEstilo = (l: number): EstiloTorre => { const n = nv(l); return n >= 34 ? "square_alta_tejado" : n >= 24 ? "round_alta_tejado" : n >= 14 ? "round_alta" : n >= 6 ? "round_media" : "madera"; };
export const torrePieza = (e: EstiloTorre) => (e === "madera" ? null : `torre_${e}`);

export type EstiloPorton = "ninguno" | "empalizada" | "casa_guardia" | "casa_guardia_puente" | "casa_guardia_oscura";
export const portonEstilo = (l: number): EstiloPorton => { const n = nv(l); return n >= 32 ? "casa_guardia_oscura" : n >= 20 ? "casa_guardia_puente" : n >= 8 ? "casa_guardia" : n >= 1 ? "empalizada" : "ninguno"; };

export const vigiaEstilo = (l: number): EstiloTorre | "ninguno" => { const n = nv(l); return n <= 0 ? "ninguno" : n >= 30 ? "round_alta_tejado" : n >= 16 ? "round_alta" : n >= 6 ? "round_media" : "madera"; };

export type Hito = { n: number; texto: string };
export type Grupo = "defensa" | "reino" | "ejercito";
export type Info = { clave: string; nombre: string; grupo: Grupo; corto: string; hitos: Hito[] };

/** Qué cambia en cada estructura y a partir de qué nivel. Debe coincidir con lo que dibuja la escena. */
export const ESTRUCTURAS_REINO: Info[] = [
  { clave: "murallas", nombre: "Murallas", grupo: "defensa", corto: "Cierran la ciudad", hitos: [
    { n: 1, texto: "Primeras estacas de la empalizada" }, { n: 4, texto: "La empalizada rodea media ciudad" }, { n: 8, texto: "Muralla de piedra completa y guardia en el adarve" },
    { n: 12, texto: "Antorchas sobre el muro" }, { n: 16, texto: "Banderas del clan en la muralla" }, { n: 20, texto: "Segundo guardia, con ballesta" }, { n: 24, texto: "Piedra oscura reforzada" },
    { n: 30, texto: "Foso de agua alrededor" }, { n: 36, texto: "Murallas dobles" }, { n: 38, texto: "Muralla exterior de piedra oscura" } ] },
  { clave: "torres", nombre: "Torres", grupo: "defensa", corto: "Defienden la muralla", hitos: [
    { n: 1, texto: "Primera torre de madera" }, { n: 4, texto: "Segunda torre" }, { n: 6, texto: "Torres de piedra" }, { n: 8, texto: "Cuatro torres, una por esquina" },
    { n: 12, texto: "Seis torres" }, { n: 14, texto: "Torres altas" }, { n: 20, texto: "Ocho torres" }, { n: 24, texto: "Techos de tejas" }, { n: 28, texto: "Diez torres" }, { n: 34, texto: "Torres cuadradas de élite en las esquinas" } ] },
  { clave: "porton", nombre: "Portón", grupo: "defensa", corto: "La entrada de la ciudad", hitos: [
    { n: 1, texto: "Portón de madera" }, { n: 8, texto: "Casa de guardia de piedra con su guardia" }, { n: 20, texto: "Puente levadizo y segundo guardia" }, { n: 32, texto: "Portón monumental oscuro con antorchas" } ] },
  { clave: "vigia", nombre: "Torre de vigía", grupo: "defensa", corto: "Ve venir al enemigo", hitos: [
    { n: 1, texto: "Atalaya de madera" }, { n: 6, texto: "Torre de piedra" }, { n: 16, texto: "Torre alta" }, { n: 30, texto: "Torre con tejado y bandera" } ] },
  { clave: "salon", nombre: "Salón del trono", grupo: "reino", corto: "El castillo del clan", hitos: [
    { n: 1, texto: "Choza del líder" }, { n: 3, texto: "Faroles" }, { n: 5, texto: "Casa del líder" }, { n: 9, texto: "Gran salón y cocinera" }, { n: 17, texto: "Torre del homenaje, mayordomo y bufón" },
    { n: 25, texto: "Castillo con murallas interiores, rey y reina" }, { n: 33, texto: "Palacio imperial con capilla y leones" } ] },
  { clave: "jardines", nombre: "Jardines", grupo: "reino", corto: "Plaza y jardines", hitos: [
    { n: 1, texto: "Pozo en la plaza" }, { n: 3, texto: "Parterres de flores" }, { n: 5, texto: "Faroles en la plaza" }, { n: 9, texto: "Fuente del castillo y bardo" }, { n: 17, texto: "Bancos y estatuas" },
    { n: 25, texto: "Jardines del castillo y príncipes" }, { n: 33, texto: "Arboleda en la avenida" } ] },
  { clave: "estandartes", nombre: "Estandartes", grupo: "reino", corto: "Tu escudo al viento", hitos: [
    { n: 1, texto: "Primera bandera" }, { n: 10, texto: "Banderas en la avenida y heraldo" }, { n: 20, texto: "Banderas en la plaza" }, { n: 37, texto: "Hilera completa" } ] },
  { clave: "biblioteca", nombre: "Biblioteca", grupo: "reino", corto: "Distrito cultural", hitos: [
    { n: 1, texto: "Casa de estudio" }, { n: 5, texto: "Cartel y farol" }, { n: 9, texto: "Biblioteca de piedra" }, { n: 17, texto: "Jardín de lectura y erudito" }, { n: 25, texto: "Gran biblioteca, estatua y librería" } ] },
  { clave: "cuartel", nombre: "Cuartel", grupo: "ejercito", corto: "Distrito militar", hitos: [
    { n: 1, texto: "Barracón" }, { n: 5, texto: "Campo de entrenamiento y capitán" }, { n: 9, texto: "Cuartel de piedra y reclutas" }, { n: 17, texto: "Segundo cuartel y bandera" }, { n: 25, texto: "Cuarteles de piedra oscura" } ] },
  { clave: "herreria", nombre: "Herrería", grupo: "ejercito", corto: "Forja armas", hitos: [
    { n: 1, texto: "Forja y herrero" }, { n: 3, texto: "Cajas de materiales" }, { n: 5, texto: "Antorcha y barriles" }, { n: 9, texto: "Armería" } ] },
  { clave: "establos", nombre: "Establos", grupo: "ejercito", corto: "Caballos y carretas", hitos: [
    { n: 1, texto: "Establo y mozo de cuadra" }, { n: 3, texto: "Heno" }, { n: 5, texto: "Carreta" }, { n: 9, texto: "Barandal para caballos" }, { n: 17, texto: "Segundo establo" } ] },
  { clave: "almacen", nombre: "Almacén", grupo: "ejercito", corto: "Mercado y talleres", hitos: [
    { n: 1, texto: "Cajas y carreta" }, { n: 3, texto: "Primer puesto de mercado" }, { n: 5, texto: "Segundo puesto" }, { n: 9, texto: "Tienda y tercer puesto" }, { n: 17, texto: "Posada del mercado" }, { n: 25, texto: "Gran mercado" } ] },
];
export const INFO_ESTRUCTURA = new Map(ESTRUCTURAS_REINO.map((i) => [i.clave, i]));

const CAMBIO_POR_NIVEL: Record<string, string> = {
  murallas: "Se añade otro remate o detalle defensivo a la muralla",
  torres: "La siguiente torre recibe un nuevo accesorio defensivo",
  porton: "La entrada gana otro refuerzo, luminaria o elemento ornamental",
  vigia: "La atalaya incorpora otra pieza de vigilancia",
  salon: "El salón suma otro elemento arquitectónico o de mobiliario",
  jardines: "Se añade una nueva planta, parterre o pieza de jardín",
  estandartes: "Se coloca otro estandarte en la ciudad",
  biblioteca: "La biblioteca incorpora otro mueble o elemento de estudio",
  cuartel: "El distrito militar recibe otro equipo o suministro",
  herreria: "La herrería incorpora otra pieza de forja y materiales",
  establos: "Los establos reciben otro elemento para cuidar y equipar caballos",
  almacen: "El mercado suma otro puesto, carga o elemento de almacenamiento",
};

/** Cada nivel tiene una mejora; los hitos conservan su nombre especial cuando coinciden. */
export function proximoHito(clave: string, nivel: number): Hito | null {
  const info = INFO_ESTRUCTURA.get(clave);
  if (!info) return null;
  const siguiente = nv(nivel) + 1;
  if (siguiente > NIVEL_MAX) return null;
  return info.hitos.find((h) => h.n === siguiente) ?? {
    n: siguiente,
    texto: CAMBIO_POR_NIVEL[clave] ?? "Se añade un nuevo detalle visual al distrito",
  };
}
/** Lo último que ya se desbloqueó. */
export function hitoActual(clave: string, nivel: number): Hito | null {
  const info = INFO_ESTRUCTURA.get(clave);
  const hechos = info?.hitos.filter((h) => h.n <= nv(nivel)) ?? [];
  return hechos[hechos.length - 1] ?? null;
}
/** Un nivel que desbloquea algo nuevo se celebra más fuerte que uno que solo suma. */
export const esHito = (clave: string, nivel: number) => Boolean(INFO_ESTRUCTURA.get(clave)?.hitos.some((h) => h.n === nivel));

export const GRUPOS: { id: Grupo; titulo: string; detalle: string }[] = [
  { id: "defensa", titulo: "Defensa", detalle: "Murallas, torres y portón" },
  { id: "reino", titulo: "Reino", detalle: "Salón, jardines y cultura" },
  { id: "ejercito", titulo: "Ejército y recursos", detalle: "Cuartel, herrería y almacén" },
];
