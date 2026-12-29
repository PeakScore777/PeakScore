# NEMESIS — campaña cinematográfica interactiva

Ruta: `/aprender/sala-ia` (requiere sesión). Bancos de prueba sin sesión, solo en desarrollo:

| Ruta | Para qué |
|---|---|
| `/dev/nemesis/play?at=intro` | La experiencia completa. `at` admite `lobby`, `intro`, `debate` o el id de una escena (`c8b1`). `tier=low\|medium\|high\|ultra` |
| `/dev/nemesis/lobby?save=chapter` | El lobby con una partida de muestra |
| `/dev/nemesis/actor` | Nemesis sola, manejada desde la consola (`window.__nemesis`) |
| `/dev/nemesis/board?at=1` | Todas las escenas del tablero |
| `/dev/nemesis/illustrate?shot=equipo` | El estudio donde se imprimen las ilustraciones |

## Arquitectura

- `lib/nemesis/story.ts`, `board-script.ts`, `challenges.ts`: contenido.
- `director.ts`: máquina de estados pura. Emite efectos; la escena responde con eventos. No hay cadenas de temporizadores.
- `three/actor.ts`: esqueleto, mezcla de clips, mirada, señalado, respiración, expresiones, labios y caminata.
- `three/hologram-material.ts`: sombreador del holograma. `three/emitter.ts`: proyector.
- `three/board-renderer.ts`: el muro es un canvas usado como textura del cristal.
- `three/player.ts` + `room-layout.ts`: primera persona. El plano es la única fuente: con él se modela la sala y se calculan las colisiones.
- `speech.ts`, `lipsync.ts`, `dictation.ts`: voz del navegador, visemas a partir del texto y dictado opcional.
- `campaign.ts`, `persistence.ts`: progreso, copia local y sincronización.
- `components/nemesis/`: lobby, HUD de la sala, debates en 2D.

## Personaje

El modelo anterior (CDN de Mint, 17 huesos, sin rostro animable) se sustituyó por uno local: 67 huesos, 66 morphs faciales (51 de ARKit y 15 visemas) y 21 clips.

- Cabeza, manos y esqueleto: MPFB / MakeHuman, **CC0**, a través de `mpfb.glb` del repositorio met4citizen/TalkingHead.
- Movimiento: Mesh2Motion, **CC0**, transferido al esqueleto por `scripts/nemesis/pack-character.mjs`.
- Traje, armadura, cuello y peinado: originales, modelados en `scripts/nemesis/build-character.py`.

## Sala

Geometría original generada por `scripts/nemesis/build-room.py`. La iluminación global se hornea con Cycles y se limpia con Open Image Denoise. En tiempo real solo hay dos luces, las de Nemesis.

## Regenerar los recursos

Las herramientas no son dependencias de la aplicación: `pip install bpy opencv-python playwright` y, en una carpeta aparte, `npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp three`.

1. `build-character.py mpfb.glb char.glb` y `pack-character.mjs char.glb <clips> mpfb.glb public/nemesis/character`
2. `export-layout.mjs > layout.json`, `build-room.py layout.json <dir>`, `pack-room.py <dir> public/nemesis/room`, `pack-room.mjs <dir>/room.glb public/nemesis/room/room.glb`
3. Con `next dev` activo: `shoot-illustrations.py mpfb.glb public/nemesis/scenes`

Si cambia `room-layout.ts` hay que repetir el paso 2.

## Tipografías

Saira Extra Condensed e IBM Plex Mono, licencia **OFL** (copias en `public/nemesis/fonts`).

## Pendiente de activar

- La migración `20261228120000_nemesis_campaigns.sql` **no está aplicada**. Hasta entonces la campaña se guarda en el dispositivo y la interfaz lo dice.
- El contraargumento con IA usa Cloudflare Workers AI si su nivel gratuito está configurado. Sin él responde el argumento preparado y evalúa el analizador local, que mide estructura y no veracidad.
