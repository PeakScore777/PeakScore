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
  { clave: "murallas", nombre: "Murallas", grupo: "defensa", corto: "Cierran el reino", hitos: [
    { n: 1, texto: "Primeras estacas de la empalizada" }, { n: 4, texto: "La empalizada rodea medio reino" }, { n: 8, texto: "Muralla de piedra completa" },
    { n: 12, texto: "Antorchas sobre el muro" }, { n: 16, texto: "Banderas del clan en las esquinas" }, { n: 24, texto: "Piedra oscura reforzada" }, { n: 30, texto: "Foso de agua alrededor" }, { n: 36, texto: "Foso completo" } ] },
  { clave: "torres", nombre: "Torres", grupo: "defensa", corto: "Vigilan las esquinas", hitos: [
    { n: 1, texto: "Primera torre de madera" }, { n: 4, texto: "Segunda torre" }, { n: 6, texto: "Torres de piedra" }, { n: 8, texto: "Tercera torre" },
    { n: 12, texto: "Cuatro torres, una por esquina" }, { n: 14, texto: "Torres altas" }, { n: 24, texto: "Techos de tejas" }, { n: 34, texto: "Torres cuadradas de élite" } ] },
  { clave: "porton", nombre: "Portón", grupo: "defensa", corto: "La entrada del reino", hitos: [
    { n: 1, texto: "Portón de madera" }, { n: 8, texto: "Casa de guardia de piedra" }, { n: 20, texto: "Puente levadizo" }, { n: 32, texto: "Casa de guardia oscura con antorchas" } ] },
  { clave: "vigia", nombre: "Torre de vigía", grupo: "defensa", corto: "Ve venir al enemigo", hitos: [
    { n: 1, texto: "Atalaya de madera" }, { n: 6, texto: "Torre de piedra" }, { n: 16, texto: "Torre alta" }, { n: 30, texto: "Torre con tejado y bandera" } ] },
  { clave: "salon", nombre: "Salón del trono", grupo: "reino", corto: "El corazón del clan", hitos: [
    { n: 1, texto: "Casa del líder" }, { n: 3, texto: "Faroles" }, { n: 5, texto: "Puesto de mercado y banco" }, { n: 9, texto: "Salón con bandera" }, { n: 17, texto: "Plaza empedrada" }, { n: 25, texto: "Gran iglesia-salón" } ] },
  { clave: "jardines", nombre: "Jardines", grupo: "reino", corto: "Belleza y descanso", hitos: [
    { n: 1, texto: "Pozo y flores" }, { n: 3, texto: "Setos" }, { n: 5, texto: "Faroles" }, { n: 9, texto: "Arbustos" }, { n: 17, texto: "Bancos" } ] },
  { clave: "estandartes", nombre: "Estandartes", grupo: "reino", corto: "Tu escudo al viento", hitos: [
    { n: 1, texto: "Primeras banderas" }, { n: 10, texto: "Más banderas" }, { n: 25, texto: "Hilera completa" } ] },
  { clave: "biblioteca", nombre: "Biblioteca", grupo: "reino", corto: "Estudio y sabiduría", hitos: [
    { n: 1, texto: "Casa de estudio" }, { n: 5, texto: "Cartel y farol" }, { n: 9, texto: "Biblioteca grande" }, { n: 17, texto: "Jardín de lectura" }, { n: 25, texto: "Gran biblioteca" } ] },
  { clave: "cuartel", nombre: "Cuartel", grupo: "ejercito", corto: "Entrena soldados", hitos: [
    { n: 1, texto: "Barracón" }, { n: 3, texto: "Cartel y cajas" }, { n: 5, texto: "Zona de entrenamiento" }, { n: 9, texto: "Cuartel grande" }, { n: 17, texto: "Torre de madera y bandera" } ] },
  { clave: "herreria", nombre: "Herrería", grupo: "ejercito", corto: "Forja armas", hitos: [
    { n: 1, texto: "Forja encendida" }, { n: 3, texto: "Cajas de materiales" }, { n: 5, texto: "Antorcha y barriles" }, { n: 9, texto: "Herrería real, más grande" }, { n: 17, texto: "Carreta de hierro" } ] },
  { clave: "establos", nombre: "Establos", grupo: "ejercito", corto: "Caballos y carretas", hitos: [
    { n: 1, texto: "Establo" }, { n: 3, texto: "Heno" }, { n: 5, texto: "Carreta y barriles" }, { n: 9, texto: "Granero grande" }, { n: 17, texto: "Bandera y cercas" } ] },
  { clave: "almacen", nombre: "Almacén", grupo: "ejercito", corto: "Guarda recursos", hitos: [
    { n: 1, texto: "Bodega" }, { n: 3, texto: "Heno y cajas" }, { n: 5, texto: "Puesto de mercado" }, { n: 9, texto: "Bodega comercial" }, { n: 17, texto: "Gran almacén" } ] },
];
export const INFO_ESTRUCTURA = new Map(ESTRUCTURAS_REINO.map((i) => [i.clave, i]));

/** El próximo cambio visible de una estructura (null si ya los tiene todos). */
export function proximoHito(clave: string, nivel: number): Hito | null {
  const info = INFO_ESTRUCTURA.get(clave);
  return info?.hitos.find((h) => h.n > nv(nivel)) ?? null;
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
