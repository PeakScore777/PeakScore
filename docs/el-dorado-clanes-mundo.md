# Mundo de los clanes (10 km x 10 km)

Isla de 10.000 x 10.000 m (coordenadas en metros, y hacia abajo) con 24 regiones. No necesita migraciones: usa `el_clanes.region` (`^[a-z-]{2,24}$`) y `pos_x/pos_y` enteros.

## Código (`lib/game/clanes/mundo/`)
- `zonas.ts`: las 24 regiones (ids, centro, radio, paleta, flora, plazas). `regionesDelMundo()` es lo que valida el servidor.
- `terreno.ts`: función pura `campo(x,y)` (altura, color, bosque, campos, nieve, lava, dunas, pantano). Determinista.
- `rutas.ts`: ríos, caminos, puentes y plazas fijas por región (`plazasDe`).
- `objetos.ts` / `proc.ts` / `sprites.ts`: árboles, poblados y decoración. Reusa el arte pixel del manifiesto y añade sprites procedurales.
- `pintor.ts` / `vista.ts`: render por chunks con 5 niveles de detalle (de 0,14 a 35,8 m por texel), caché LRU y cola priorizada.
- `fauna-mapa.ts`: animales deterministas según el hábitat. Sin NPC ni enemigos.
- `plazas.ts`: `elegirPlaza` (servidor, al crear clan) y `plazaDeClan` (reubica clanes con coordenadas viejas).

## Reglas
- Crear un clan elige la primera plaza libre de la región; si no hay, responde 409.
- Las regiones sin explorar siguen con niebla (`el_explorar` no cambió).
- Tests: `tests/el-dorado-mundo-clanes.test.mjs` (en `npm run test:juego`).
