# El Dorado — integración de los paquetes gráficos

Fuente original: `assets-source/el-dorado/` (no se modifica). `node scripts/el-dorado/build-runtime-assets.mjs`
copia solo lo que el juego usa a `public/game/el-dorado/` (sin re-escalar; el motor dibuja con
nearest-neighbor), recorta lo necesario de Serene Village y escribe `manifest.json` y
`lib/game/world/deco-catalog.ts`.

## Ya estaba integrado antes de esta fase
- Top-Down Animals: 12 especies con `sheet.json` (cuadros, fps, pivote, velocidad) → `lib/game/world/fauna.ts`.
- StarterVillage: 21 edificios (aldea), vaca/oveja/cerdo/pato de granja.
- Pipoya BaseChip: piedra, almenas y arcos de las fortalezas de clan (`components/game/clanes/fortaleza.ts`).

## Integrado en esta fase (conectado y funcionando en el juego)
| Recurso | Dónde se ve | Archivos |
|---|---|---|
| StarterVillage `props/` (barriles, cajas, bancas, carreta, colmenas, buzones, letreros, macetas, leña, tendedero…) | Aldea Guatavita, puerto | `map.ts` (`ADORNOS_ALDEA`, puerto) |
| StarterVillage `nature/` (manzanos, robles, pinos, arbustos con flores y bayas, flores, troncos, rocas, nenúfares) | Aldea, laguna (nenúfares) | `map.ts` |
| StarterVillage `farming/crops` (repollo, zanahoria, maíz, ahuyama; 4 etapas) + espantapájaros | Huerta de la aldea (reemplaza los cultivos dibujados con código) | `map.ts` |
| StarterVillage `animations/` (faroles, bandera, tendedero) | Plaza, capilla, puerto | `art.ts` (`decoSprite`, fps de la hoja) |
| StarterVillage `interior/` (estufa, estantería, reloj, cuadro, matas, armario, barriles, cajón de comida, mostrador, cómoda, vela) | Interiores de casas, tienda y choza | `interiors.ts` (`MUEBLES`) |
| StarterVillage `characters/` (12 oficios, idle/walk × 4 direcciones) | 12 habitantes con oficio y rutina día/noche | `vecinos.ts`, `engine.ts` |
| Serene Village: 24 casas (rojo/verde/azul), 5 árboles, 4 arboledas, 18 adornos, fogata y olas animadas | Caserío del Oriente (nuevo), puerto | `map.ts` (`CASERIO`), `serene/` |
| Pipoya `Fog/` (fog1, fog2, fog5) | Niebla que se desliza en Bosque de la Niebla, Cementerio y Páramo | `engine.ts` (`drawNiebla`) |
| Fauna: el perro se acerca a saludar | Aldea | `fauna.ts` |

Rendimiento: los adornos y los habitantes cargan su imagen **bajo demanda** (la primera vez que entran en
pantalla) y quedan en caché por cuadro; los habitantes lejos de la cámara se congelan; la niebla se pinta
solo cerca de su región.

## Sin usar y por qué
- StarterVillage `tilesets/`, `tiled/`, `example_maps/`: el suelo del mundo se genera por código (biomas,
  caminos, transiciones); cambiarlo a tiles exigiría reescribir el generador del mapa.
- StarterVillage camas, sillas y mesas en vista cenital: los interiores son escena de lado; se usaron solo
  muebles de vista frontal.
- StarterVillage `characters/hero`: el protagonista usa el sistema LPC (no se reemplaza).
- StarterVillage `buildings/winter`, `props/winter`, `nature/winter`: no hay bioma de nieve.
- StarterVillage `animations/chest_open`, `chimney_smoke`, `falling_leaves`, `fireflies`: el juego ya tiene
  cofres, partículas de hojas y luciérnagas propias; el humo necesitaría la posición de cada chimenea.
- Serene Village tiles de terreno y `RPG_MAKER_*`/`Construct 3`: mismas razones que los tilesets (autotiles
  de RPG Maker, otro formato).
- Pipoya `[A]_type1-3` (autotiles de agua, cascadas, lava, muros de cueva/mazmorra): requieren un mapa de
  tiles con autotiling; el mundo no tiene acantilados ni mazmorras de tiles. `Door Animation/` y `Effect/`:
  sin un lugar coherente todavía. Quedan para cuando existan mazmorras.

## Licencias y atribuciones
- **Starter Village** — TheTogi. Uso comercial permitido; no redistribuir ni revender los recursos. "Art by TheTogi".
- **Serene Village Revamped** — LimeZu, **CC BY 4.0** (atribución obligatoria): "Serene Village Revamped by LimeZu".
  https://limezu.itch.io/serenevillagerevamped
- **Pipoya RPG Tileset 16x16** — Pipoya, https://pipoya.itch.io/ : uso comercial y personal, se puede editar,
  no redistribuir ni revender.
- **Top-Down Animals** — Pixelwright Studio (licencia en el paquete).

Los créditos también están en `public/game/el-dorado/CREDITOS.md`.

**Pendiente:** el repositorio guarda `assets-source/` completo. Si el repositorio se hace público, eso cuenta
como redistribuir los paquetes originales: habría que sacarlos del repositorio o hacerlo privado.
