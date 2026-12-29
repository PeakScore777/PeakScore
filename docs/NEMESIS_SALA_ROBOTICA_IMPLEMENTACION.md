# Sala robótica 3D y holograma de Nemesis — PeakScore

## Estado de esta entrega

La sala interior es una escena Three.js navegable y ahora incluye un primer holograma humanoide basado en un modelo GLB real, riggeado y animado. No se implementan todavía lobby, campaña, narración, debates ni persistencia narrativa.

## Ruta de prueba

\`/aprender/sala-ia\`

La ruta requiere una sesión autenticada. No se añade al catálogo ni a la navegación general.

## Sala

- Sala compacta de laboratorio industrial.
- Tablero mural ancho, apagado y completamente vacío; está reservado para integrar el motor de dibujo de OmegaX.
- Mesa rectangular elevada, con chasis metálico, patas estructurales, ventilación lateral, cubierta de vidrio oscuro y líneas LED integradas.
- Racks de servidores laterales, módulos de refrigeración, consolas, cableado, rejillas de suelo y paneles técnicos.

## Nemesis — modelo humanoide

Se reemplazó el personaje procedural de cápsulas/esferas por un modelo humanoide completo, vestido y riggeado:

- Modelo: **Realistic Female Character**, de Mint.
- Archivo animado: GLB con esqueleto humanoide y 16 movimientos.
- Animaciones utilizadas: \`idle-subtle\` como estado base y \`walk\` cuando se activa la prop \`walking\`.
- Modelo cargado con \`useGLTF\`; es clonado con \`SkeletonUtils.clone\` para aislar su esqueleto.
- Altura normalizada aproximadamente a 2,04 m y apoyada en el suelo de la sala.
- Materiales originales conservados como base y transformados en una proyección holográfica cian.
- Shader de material añade Fresnel, scanlines y variación temporal.
- Estados cromáticos: neutral cian, enfado rojo, tristeza azul tenue y remordimiento cian desaturado.
- El emisor de suelo y las partículas son elementos de proyección, no sustitutos de la anatomía.

### Licencia y origen del recurso

El modelo y el archivo animado se publican en Mint bajo CC0 1.0 Universal; el propio GLB animado declara: \`CC0 1.0. Character: Mint, mint.gg. Motions: Mesh2Motion.\`

- Página del modelo y licencia: https://mint.gg/free-3d-models/realistic-female-character
- GLB animado usado: https://cdn.mint.gg/moving-free/v1/b0ozcj0es94hisfh/mint-animated-realistic-female-character.glb
- La licencia CC0 permite modificar, utilizar y redistribuir el recurso sin atribución obligatoria. Se conserva esta nota de procedencia para trazabilidad.

**Nota de alojamiento:** el GLB se carga desde el CDN público de Mint, no está copiado dentro del repositorio. La CSP permite únicamente ese host adicional para la descarga del modelo. Si más adelante queremos que la sala funcione sin depender del CDN, habrá que incorporar el binario al repositorio o a un storage propio.

## Límites de esta primera versión

- El modelo tiene un rig corporal de 17 huesos; no dispone de un rig facial completo.
- Los estados emocionales modifican la proyección y la iluminación; todavía no deforman la expresión facial mediante blendshapes.
- La prop \`speaking\` añade una variación corporal sutil, pero no es sincronización labial.
- La prop \`walking\` selecciona el clip \`walk\`; la escena no activa la marcha automáticamente.
- No hay todavía clips de señalar el tablero, conversar con gestos o caminar hacia la mesa.
- La iluminación usa luces y sombras en tiempo real; no es un sistema completo de iluminación global.

## Renderizado y rendimiento

- Three.js 0.185.1, React Three Fiber 9 y Drei 10 ya presentes en el proyecto.
- Sin dependencias npm nuevas.
- Una figura de 19.404 triángulos, más los datos del esqueleto y las animaciones.
- El GLB animado se solicita al entrar a la sala; hay precarga de GLTF y el renderer aplica el perfil adaptativo existente.
- La CSP añade \`https://cdn.mint.gg\` únicamente a \`connect-src\`.

## Validación pendiente

La rama incluye pruebas de contrato para el uso de GLB, esqueleto, AnimationMixer, estados holográficos y CSP. Hace falta ejecutar el test, TypeScript, lint y abrir la escena en Chrome para revisar escala, orientación, transparencia y animación reales.


## Ajuste de escala, proyección IA y carga de texturas

- Altura de referencia del humanoide: **1,69 m**, normalizada desde su bounding box GLB antes de renderizar.
- El material reemplaza visualmente la paleta original por una proyección monocromática cian/azul de luz dura.
- Shader v3: contorno Fresnel más definido, scanlines, microtrama de circuito sobre coordenadas de cámara y pulso de señal.
- La variante enfadada pasa a rojo intenso; tristeza conserva azul atenuado.
- CSP: \`img-src\` y \`connect-src\` permiten \`blob:\`. GLTFLoader crea Blob URLs para texturas embebidas y ImageBitmapLoader puede leerlas mediante fetch; permitirlas solo en img-src no cubre ese flujo.
- Tras cambiar la CSP, hay que reiniciar el servidor Next.js local para que la política nueva se aplique a los documentos.


## Escala de sala y pantalla de campaña

- La cubierta de la mesa queda a **1,40 m** sobre el suelo mediante una escala vertical de 0,85 aplicada al conjunto físico.
- La huella horizontal de la mesa se reduce al 72 % para que no domine toda la habitación.
- Nemesis conserva una altura normalizada de **1,69 m** y se desplaza al borde delantero derecho de la mesa, más cerca del punto de observación.
- `/aprender/sala-ia` es ahora la pantalla de campaña cinematográfica; presenta el mismo holograma 3D en un encuadre de personaje.
- `/aprender/sala-ia/laboratorio` es la ruta autenticada de la sala 3D. La acción principal del menú entra en esa ruta y el botón de salida del laboratorio regresa al menú.
- El menú utiliza tipografía condensada, composición lateral, scanlines discretas, señal ámbar y un personaje holográfico cian. Es una identidad original de PeakScore, no una copia de los recursos de Black Ops.
