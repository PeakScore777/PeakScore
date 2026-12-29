# NEMESIS — campaña cinematográfica interactiva

Ruta: `/aprender/sala-ia` (requiere sesión). Bancos de prueba sin sesión, solo en desarrollo:

| Ruta | Para qué |
|---|---|
| `/dev/nemesis/play?at=intro` | La experiencia completa. `at` admite `lobby`, `intro`, `debate` o el id de una escena (`c8b1`). Con `at=debate`, `debate=<id>` abre uno concreto y `debate=final` el cierre. `tier=low\|medium\|high\|ultra` |
| `/dev/nemesis/lobby?save=chapter` | El lobby con una partida de muestra |
| `/dev/nemesis/actor` | Nemesis sola, manejada desde la consola (`window.__nemesis`) |
| `/dev/nemesis/board?at=1` | Todas las escenas del tablero |
| `/dev/nemesis/illustrate?shot=caras` | El estudio donde se imprimen las ilustraciones |

## Arquitectura

- `lib/nemesis/story.ts`, `board-script.ts`, `challenges.ts`: contenido.
- `director.ts`: máquina de estados pura. Emite efectos; la escena responde con eventos. No hay cadenas de temporizadores.
- `three/actor.ts`: esqueleto, mezcla de clips, mirada, señalado, respiración, expresiones, labios y caminata.
- `three/hologram-material.ts`: sombreador del holograma. `three/emitter.ts`: proyector.
- `three/board-renderer.ts`: el muro tiene tres capas en la GPU: la lámina (se sube una vez y la revela el sombreador), la tinta (solo se envía el rectángulo del trazo, 15 veces por segundo) y la luz del lápiz.
- `three/player.ts` + `room-layout.ts`: primera persona. El plano es la única fuente: con él se modela la sala y se calculan las colisiones.
- `speech.ts`: elige la voz. Primero la grabada (`recorded.ts`), después la del navegador, y si no hay ninguna, un reloj de lectura. La interfaz avisa cuando no suena la grabada.
- `live.ts`, `live-persona.ts` y `app/api/nemesis/live`: conversación con Gemini Live en los debates, solo para los adultos autorizados. `dictation.ts`: dictado opcional.
- `campaign.ts`, `persistence.ts`: progreso, copia local y sincronización.
- `components/nemesis/`: lobby, HUD de la sala, debates en 2D.

## Historia y debates

La historia contiene un error anunciado al principio: en `c5b4` ella dice que avisó y en `c9b4` se descubre que no. Las pistas (los once segundos, la canción, la lámpara, el reverso de la orden) están anotadas en la cabecera de `story.ts`. El registro 500 se abre al terminar los diez debates.

Cada provocación esconde de dos a cuatro fallos de razonamiento (`traps`). El contraargumento va al primero que el estudiante no señaló. La rúbrica tiene siete criterios y no mira de qué lado se está. El analizador local reconoce maneras habituales de señalar cada fallo: puede no reconocer una formulación rara, y lo dice en pantalla.

Las partidas de la edición anterior se abren: `normalizeCampaign` conserva los debates terminados y sus puntos.

## Voz grabada

123 líneas, 17 minutos y medio, 5,5 MB. Grabadas sin conexión con **Kokoro** (pesos Apache 2.0) y `kokoro-onnx` (MIT), voz `ef_dora`, con el tono algo más bajo. `public/nemesis/voice/index.json` guarda el instante de cada sonido, tomado del propio modelo, y con él se mueven los labios.

Si cambia un texto hay que volver a grabarlo (una prueba lo detecta): `npx tsx scripts/nemesis/voice/lines.mts > lines.json` y `python3 scripts/nemesis/voice/render.py lines.json <carpeta de kokoro> public/nemesis/voice`.

## Rendimiento

- La calidad se elige al entrar con una prueba de dibujo de unos milisegundos (`lib/nemesis/probe.ts`), que se recuerda una semana. Si contradice a lo que el equipo dice de sí mismo, manda la prueba. En los ajustes se puede fijar a mano.
- Durante la partida solo cambia la resolución (`DynamicResolution`): media móvil, margen entre bajar y subir, y una espera que se duplica cada vez que se arrepiente. En el último escalón apaga el brillo. Nunca se recargan sala, texturas ni partículas, ni se desmonta el lienzo.
- Los niveles bajo y medio usan `nemesis-lite.glb` (la mitad de triángulos, el mismo rostro) y la piel a 1K.
- `/dev/nemesis/lab?at=<escena>&tier=<nivel>` abre el laboratorio de rendimiento sobre la campaña real. La memoria de texturas es una estimación por tamaño; el tiempo de GPU solo aparece si el navegador ofrece un temporizador.
- **WebGPU: investigado, no adoptado.** El `WebGPURenderer` de three.js no admite `ShaderMaterial` ni `EffectComposer`, y de ellos dependen el holograma, el tablero y la imagen final. Habría que reescribirlos en TSL sin una medida que lo justifique.
- Los sombreadores se compilan y las texturas se suben antes de levantar el telón.
- La sala es una malla por material. Partirla además por regiones se midió y no compensa: 2,5 % menos de triángulos a cambio de 27 llamadas más.
- Si el navegador retira el contexto gráfico, la sala se reconstruye en una calidad más baja desde la última escena guardada.
- `python3 scripts/nemesis/profile.py <etiqueta> <ruta> <segundos> <ancho>x<alto> [freno de CPU]` mide la página real.

## Personaje

El modelo anterior (CDN de Mint, 17 huesos, sin rostro animable) se sustituyó por uno local: 67 huesos, 66 morphs faciales (51 de ARKit y 15 visemas) y 21 clips.

- Cabeza, manos y esqueleto: MPFB / MakeHuman, **CC0**, a través de `mpfb.glb` del repositorio met4citizen/TalkingHead.
- Movimiento: Mesh2Motion, **CC0**, transferido al esqueleto por `scripts/nemesis/pack-character.mjs`.
- Cráneo, traje y retoque del rostro: originales, modelados en `scripts/nemesis/build-character.py`. Los ojos, las cejas y los circuitos los dibuja el sombreador.

`python3 scripts/nemesis/film.py salida.mp4` la filma hablando, fotograma a fotograma, con la voz y los tiempos de labios de la campaña. No es una grabación en tiempo real.

## Archivo

`lib/nemesis/archive.ts` guarda dos documentos por capítulo (cartas, transcripciones, informes). Se abren en Archivos al escuchar cada capítulo. Personas, lugares y fechas son ficticios.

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
- El contraargumento con IA usa Cloudflare Workers AI si su nivel gratuito está configurado. Sin él responde el argumento preparado y evalúa el analizador local, que no comprueba si los datos son ciertos.
- Gemini Live necesita `GEMINI_API_KEY`, `PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED=true` y el correo del adulto en `PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS`, en desarrollo o Preview. **No se ha probado contra el servicio real.** Los estudiantes no tienen acceso por las condiciones de Google.
