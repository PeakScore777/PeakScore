# NEMESIS — campaña cinematográfica interactiva

Ruta: `/aprender/sala-ia` (requiere sesión). Bancos de prueba sin sesión, solo en desarrollo:

| Ruta | Para qué |
|---|---|
| `/dev/nemesis/play?at=intro` | La experiencia completa. `at` admite `lobby`, `intro`, `case`, `debate` o el id de una escena (`c8b1`). Con `at=debate`, `debate=<id>` abre uno concreto y `debate=final` el cierre. Con `at=case`, `case=<id>` y `stage=<etapa>` (`question`, `counter`, `resolution`…). `tier=low\|medium\|high\|ultra` |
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
- `cases.ts` (cinco casos escritos), `case-bank.ts` (doce plantillas con semilla), `case-board.ts` y `debate-board.ts` (cómo se ven en el muro), `case-evaluation.ts` (ocho criterios).
- `board-tools.ts`: las acciones que una IA puede pedir a la pizarra, validadas y en cola. El orden en el muro lo decide el organizador de OmegaX (`omegax-board-layout`), y las gráficas y la tinta de colores pasan por sus módulos.
- `voice-provider.ts` y `dev/`: la voz en directo es solo un laboratorio local. Ver [NEMESIS_LIVE_LAB.md](NEMESIS_LIVE_LAB.md). `dictation.ts`: dictado opcional.
- `campaign.ts`, `persistence.ts`: progreso, copia local y sincronización.
- `components/nemesis/`: lobby, HUD de la sala y los paneles de casos y debates. El contenido está en el muro 3D; el panel solo lleva los botones y el cuadro de texto.

## Historia y debates

La historia contiene un error anunciado al principio: en `c5b4` ella dice que avisó y en `c9b4` se descubre que no. Las pistas (los once segundos, la canción, la lámpara, el reverso de la orden) están anotadas en la cabecera de `story.ts`. El registro 500 se abre al terminar los diez debates.

Cada provocación esconde de dos a cuatro fallos de razonamiento (`traps`). El contraargumento va al primero que el estudiante no señaló. La rúbrica tiene siete criterios y no mira de qué lado se está. El analizador local reconoce maneras habituales de señalar cada fallo: puede no reconocer una formulación rara, y lo dice en pantalla.

Las partidas de la edición anterior se abren: `normalizeCampaign` conserva los debates terminados y sus puntos.

El hueco de once minutos se cuenta en la introducción y no se resuelve a propósito: ni quién escribió «NO DEJES QUE LA OTRA DESPIERTE», ni quién es la otra. La copia de Tomás devuelve once segundos. No lo cierres en `story.ts`.

## Casos Saber 11

Antes de cada capítulo la historia se detiene y aparece un caso en el mismo muro: acusación, evidencia, pregunta, defensa escrita o dictada, objeción, segunda pregunta y resultado. Cada campaña recibe diez: los cinco escritos y cinco plantillas distintas con cifras de una semilla. Las respuestas de las plantillas se calculan, y `tests/nemesis-cases.test.mjs` las vuelve a calcular desde lo que se ve en pantalla para 300 semillas.

Son ejercicios originales con el estilo de las competencias del examen, con datos hipotéticos rotulados. No salen de los cuadernillos del ICFES ni están calibrados con estudiantes: el puntaje orienta, no predice un resultado.

En una pantalla alta el muro no cabe en un tamaño legible: el contenido se reparte en su mitad izquierda y la pregunta se lee en el panel.

Las imágenes (`public/nemesis/cases`) son escenas modeladas y renderizadas con Cycles por `render-cases.py` y `render-species.py`. Miden 1920 × 751 y 900 × 600: no son 4K ni fotografías.

## Voz grabada

279 líneas, 33 minutos. Las del caso en inglés mezclan su timbre con el de una voz nativa. Grabadas sin conexión con **Kokoro** (pesos Apache 2.0) y `kokoro-onnx` (MIT), voz `ef_dora`, con el tono algo más bajo. `public/nemesis/voice/index.json` guarda el instante de cada sonido, tomado del propio modelo, y con él se mueven los labios.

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
- `python3 scripts/nemesis/soak.py <segundos> <nivel>` juega la campaña sola y vigila la memoria. Con los diez casos y toda la historia, el montón de JavaScript se mantuvo entre 63 y 67 MB y la GPU no acumuló texturas ni geometrías. Medido sin GPU.

## Personaje

El modelo anterior (CDN de Mint, 17 huesos, sin rostro animable) se sustituyó por uno local: 67 huesos, 66 morphs faciales (51 de ARKit y 15 visemas) y 21 clips.

- Cabeza, manos y esqueleto: MPFB / MakeHuman, **CC0**, a través de `mpfb.glb` del repositorio met4citizen/TalkingHead.
- Movimiento: Mesh2Motion, **CC0**, transferido al esqueleto por `scripts/nemesis/pack-character.mjs`.
- Cuerpo: `anatomy.py` recupera el cuerpo de MakeHuman que estaba escondido bajo la ropa del modelo de partida (datos de MPFB2, **CC0**, en la carpeta `MPFB_DATA`) y el traje se construye sobre él. Se revisa sin holograma con `__nemesis.clay()` en `/dev/nemesis/actor`.
- Cráneo, traje y retoque del rostro: originales, modelados en `scripts/nemesis/build-character.py`. Los ojos, las cejas y los circuitos los dibuja el sombreador.

`python3 scripts/nemesis/film.py salida.mp4` la filma hablando, fotograma a fotograma, con la voz y los tiempos de labios de la campaña. No es una grabación en tiempo real.

## Archivo

`lib/nemesis/archive.ts` guarda dos o tres documentos por capítulo (cartas, transcripciones, informes). Se abren en Archivos al escuchar cada capítulo. Personas, lugares y fechas son ficticios.

## Sala

Geometría original generada por `scripts/nemesis/build-room.py`. La iluminación global se hornea con Cycles y se limpia con Open Image Denoise. En tiempo real solo hay dos luces, las de Nemesis.

## Regenerar los recursos

Las herramientas no son dependencias de la aplicación: `pip install bpy opencv-python playwright` y, en una carpeta aparte, `npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp three`.

1. `MPFB_DATA=<mpfb2/src/mpfb/data> build-character.py mpfb.glb char.glb` y `pack-character.mjs char.glb <clips> mpfb.glb public/nemesis/character`
2. `export-layout.mjs > layout.json`, `build-room.py layout.json <dir>`, `pack-room.py <dir> public/nemesis/room`, `pack-room.mjs <dir>/room.glb public/nemesis/room/room.glb`
3. Con `next dev` activo: `shoot-illustrations.py mpfb.glb public/nemesis/scenes`

Si cambia `room-layout.ts` hay que repetir el paso 2.

## Tipografías

Saira Extra Condensed e IBM Plex Mono, licencia **OFL** (copias en `public/nemesis/fonts`).

## Pendiente de activar

- La migración `20261228120000_nemesis_campaigns.sql` **no está aplicada**. Hasta entonces la campaña se guarda en el dispositivo y la interfaz lo dice.
- El contraargumento con IA usa Cloudflare Workers AI si su nivel gratuito está configurado. Sin él responde el argumento preparado y evalúa el analizador local, que no comprueba si los datos son ciertos.
- El laboratorio de Gemini Live no se ha probado contra el servicio real y los estudiantes no tienen acceso.
