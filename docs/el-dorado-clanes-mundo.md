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

## Fortaleza que crece, territorio y terrenos

- La fortaleza se dibuja con la suma real de niveles de sus 12 estructuras: cada mejora agrega edificios, puestos, arbustos, banderas y braseros al patio (`fortaleza.ts`, `CRECE`).
- El territorio base de cada clan crece con su nivel (`radioBase`: 50 m a 112 m). Dentro de cualquier territorio se talan árboles, matas y rocas (`pintor.ts`, `setTerritorios`; los workers reciben los círculos).
- Cada clan puede comprar hasta 16 lotes alrededor de su fortaleza (`territorio.ts`). El precio es por m² (bosque cuesta el doble). El servidor calcula el precio y bloquea agua, lava/hielo, bordes del mapa y lotes de otros clanes.
- Persistencia: `supabase/migrations/20261222190000_el_clan_terrenos.sql` (tabla + `el_clan_comprar_terreno` + `el_terrenos_mapa`). **No está aplicada a producción**: hasta que se aplique, la API responde 503 al comprar y el mapa muestra los lotes con el botón desactivado.
- Limitación conocida: la base no valida la geometría entre clanes vecinos (solo el servidor); dos clanes que compren a la vez lotes del segundo anillo que se toquen podrían solaparse.
