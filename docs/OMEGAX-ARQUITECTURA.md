# OmegaX: arquitectura del tutor (27 dic 2026)

Un solo orquestador y una sola llamada al modelo por bloque. No hay agentes que conversen entre sí: los "especialistas" son
módulos de código que siempre se ejecutan (director, conocimiento, verificador) o partes del prompt que viajan solo con su materia.

## Flujo de un bloque

```mermaid
flowchart TD
  S[Estudiante habla, escribe o mueve una simulación] --> I[Intención · omegax-student-intent]
  I -->|espera| W[Silencio, sin llamar al modelo]
  I -->|continúa| Q[Sigue la frase cortada y la cola guardada, sin llamar al modelo]
  I -->|acércate / regresa| Z[El dibujo cambia ya · omegax-visual-command]
  I --> P[Fase y evidencia · omegax-pedagogy + omegax-mastery]
  Z --> P
  P --> D[Director: profundidad, técnica, tono, preguntar o no · omegax-director]
  D --> A[Directivas por prioridad dentro del límite]
  A --> R[Ruta studdy-stream]
  R --> C[Prompt por materia · omegax-prompt-composer]
  R --> K[Tarjetas de conocimiento · omegax-knowledge]
  C & K --> M[Modelo]
  M --> V[Verificación: cuentas, ciencia, repeticiones, etiquetas]
  V --> B[Pizarra + voz]
  B --> G[Guardado · omegax-checkpoint]
```

## Cerrar y volver

```mermaid
flowchart LR
  B[Cada frase o cambio en la pizarra] --> L[(Navegador, por cuenta)]
  B -->|cada 25 s y al salir| T[(Tabla omegax_student_state, RLS)]
  O[Abrir el mismo tema] --> F{¿Hay clase guardada de esta cuenta?}
  F -->|no| N[Clase nueva]
  F -->|sí, la más reciente| Q["¿Continuamos desde ahí?"]
  Q -->|Continuar| X[Pizarra, memoria y última frase escuchada → evento resume]
  Q -->|Empezar de nuevo| Y[Se borra la copia y empieza]
```

La "última frase" sale del reproductor (avance del subtítulo), no de lo que el modelo había escrito. Una frase cortada se guarda
como cortada. En otra pantalla, las piezas se vuelven a colocar con el mismo organizador.

## Dónde está cada cosa

| Pieza | Archivo |
|---|---|
| Prompt por materia | `lib/ai/omegax-prompt-composer.ts` |
| 154 conceptos (los 351 temas del temario llegan a uno) | `lib/ai/omegax-knowledge.ts`, `omegax-knowledge-more.ts`, `tests/fixtures/saber11-temario.json` |
| Órdenes de voz sin llamar al modelo («más despacio», «repite», «tengo una pregunta») | `lib/ai/omegax-voice-command.ts` |
| Cuentas, unidades, ecuaciones químicas y 22 fechas | `lib/ai/omegax-verify.ts` |
| Director y presupuesto de directivas | `lib/ai/omegax-director.ts` |
| Órdenes sobre el dibujo | `lib/ai/omegax-visual-command.ts` |
| 11 simulaciones (cálculo / dibujo) | `lib/ai/omegax-simulations.ts` / `components/aprender/OmegaXSimulation.tsx` |
| Guardado y reanudación | `lib/ai/omegax-checkpoint.ts`, `app/api/orby/class-state/route.ts` |
| Tabla con RLS (SIN APLICAR) | `supabase/migrations/20261227210000_omegax_student_state.sql` |
| Integración | `components/aprender/OmegaXStuddyClass.tsx`, `app/api/orby/studdy-stream/route.ts` |
| Pruebas / benchmark | `tests/omegax-god-tier.test.mjs`, `npm run bench:omegax` (`-- --real` con tu clave) |

## Problemas encontrados y su causa

| Problema | Causa | Solución |
|---|---|---|
| Cerrar la clase lo perdía todo | Nunca se guardaba nada | Guardado versionado por cuenta y tarjeta para continuar |
| El tutor creía dicho lo que no se oyó | La transcripción se escribía al empezar la frase | Se recorta a lo que sonó |
| Tras interrumpir, el hilo se perdía | La cola se borraba | Se conserva; "continúa" la retoma, y si hubo pregunta el modelo la recibe |
| Una petición sobrante en cada interrupción | El ciclo pedía otro bloque mientras el estudiante terminaba de hablar | El ciclo espera |
| "Dibújalo" o un chiste contaban como autoexplicación mala | Todo mensaje se evaluaba como explicación | Solo cuentan las respuestas |
| 58.231 caracteres de instrucciones en todas las materias | Un prompt único | Módulos por materia |
| Una cuenta falsa podía decirse y escribirse | Nadie la recalculaba | Se descarta y se avisa al modelo |
| Girar el celular montaba piezas unas sobre otras | Las posiciones eran de la pantalla anterior | Se colocan de nuevo |
| `next build` fallaba al minificar el CSS (también en `f5bf58a56`) | Tailwind leía como clases las etiquetas de tinta de `lib/ai` y las pruebas (`[rojo:[key:x]]`) | `@source not` para esas carpetas en `app/globals.css` |
| El dominio se mezclaba entre dos cuentas del mismo computador | Una sola clave en el navegador | Clave por cuenta |

## Estado real

| Componente | Implementado | Integrado | Simulación | Servicio real | Visto en navegador |
|---|---|---|---|---|---|
| Director, conocimiento, prompt por materia | sí | sí | sí | **no** | la petición enviada |
| Verificador de cuentas | sí | sí | 40.000 igualdades generadas | **no** | no |
| "Espera", "continúa", zoom | sí | sí | sí | voz **no** | sí |
| Guardar y continuar (navegador) | sí | sí | sí | — | sí |
| Guardar en la cuenta | sí | sí | SQL y RLS en un Postgres local | **bloqueado**: falta aplicar la migración | no |
| Simulaciones | sí | sí | 22.000 estados | que el modelo las pida bien: **no** | sí, 11 en 4 tamaños |
| Tono y prosodia | instrucciones | sí | sí | **no** | — |

## Clases largas (ronda del 27 dic, noche)

| Problema | Causa | Solución y medida |
|---|---|---|
| La memoria crecía sin tope | Ideas, dominio y técnicas se acumulaban por concepto | Topes por recencia: estable en 3.000 bloques simulados (antes 667 KB) |
| 29.000 nodos con 54 páginas | Se dibujaban todas | Solo las cercanas: unos 900, constante |
| El mapa de páginas se salía de la pantalla | Una celda por página | Siete alrededor de la actual |
| Al volver se abría una página casi vacía | Se iba a lo último escrito | Se vuelve a lo que estaba mirando |
| Una frase contaba para el subtema siguiente | El encabezado nuevo se escribe antes de que acabe la frase | Cada frase lleva su subtema |
| La ruta de la clase era una sola | Nunca se renovaba | Al completarla o cambiar de tema se pide otra |
| La copia para la cuenta superaba el límite | Se enviaba entera | Se recortan las páginas más antiguas, nunca la memoria |

## Límites que conviene saber

- Las 154 tarjetas las escribió Claude con conocimiento de manual: ningún docente las ha revisado (`reviewed: false`).
- El verificador demuestra que algo es falso (igualdad numérica, conversión, ecuación sin balancear, fecha de una lista corta). No certifica explicaciones ni entiende causas históricas.
- Cada pregunta Saber 11 calificada hace una petición pequeña más: una segunda solución independiente. Si las claves no coinciden, no se califica.
- El benchmark sin modelo usa estudiantes guionizados: mide decisiones y tamaño, no aprendizaje.
- Un dibujo generado que solo vivía en la pestaña no se recupera al volver; queda con "Reintentar".
- Si había una pregunta abierta al cerrar, el tutor la vuelve a hacer: el reloj no se reanuda a medias.
- El conocimiento publicado en el laboratorio (`orby_search_knowledge_concepts`) sigue sin usarse en esta clase.

## La pizarra que dibuja (27 dic 2026, noche)

```mermaid
flowchart LR
  M[Modelo: science / draw / point] --> V[Operaciones limpiadas · drawing/free]
  V --> L[Escena: objetos con identidad, capas, contenedores, anclas · drawing/library]
  L --> C{Validador · drawing/scene}
  C -->|falla| X[No se muestra]
  C -->|pasa| R[Reloj de trazos · drawing/clock + OmegaXLiveDrawing]
  Voz[Duración de la frase] --> R
  Est[Estudiante habla o escribe] -->|congela| R
```

| Pieza | Archivo |
|---|---|
| Curvas, tramas, cámara en perspectiva, geometría | `lib/ai/drawing/kit.ts` |
| Objeto, trazo, capa, validador, tiempos, cámara de zoom | `lib/ai/drawing/scene.ts` |
| Las 17 operaciones que puede enviar el tutor | `lib/ai/drawing/free.ts` |
| Personas desde un esqueleto, edificios, humo y fuego | `people.ts`, `architecture.ts`, `atmosphere.ts` |
| Escenas propias | `lib/ai/drawing/scenes/` (célula animal y vegetal, mitocondria, neurona, mitosis, circuito, Bogotá 1948, trinchera 1916) |
| Dibujo en pantalla | `components/aprender/OmegaXLiveDrawing.tsx` |

**Causas de lo que estaba mal**

| Problema | Causa | Solución |
|---|---|---|
| Los dibujos aparecían hechos | Solo cambiaba la opacidad de un SVG completo | Cada trazo tiene inicio y duración; la capa dura lo que dura su frase |
| El Bogotazo salía vacío | El planificador lo convertía en una petición al generador de imágenes | La pizarra tiene su propia escena y ya no pide imagen |
| Célula, neurona y mitocondria eran arte ajeno | SwissBioPics y Servier | Dibujos originales. `omegax-art-markup.ts` y `omegax-raster-art.ts` siguen en el repositorio, pero nada los muestra |
| La trinchera era una fotografía | Archivo pegado | Escena propia; la petición antigua de la foto abre el dibujo |
| Siete dibujos de mitosis | Una receta por etapa | Una sola función del tiempo: los mismos seis cromosomas de principio a fin |
| Líneas guía sobre otros orgánulos | Anclas escritas a mano | La geometría elige el punto y el lado que menos cruza |

**Límites**

- Modelo real, voz real y sincronía con audio real: sin probar (no hay clave). El tiempo de la frase se estima por su longitud.
- Los dibujos libres (`draw`) dependen de lo bien que el modelo elija formas; el motor garantiza límites y contención, no belleza.
- Las fachadas del Bogotazo están simplificadas y la posición del tranvía, los incendios y las personas es ilustrativa: lo dice el pie de la escena.
- Ningún docente ha revisado las láminas (`status: "in-review"`).
- Otros hechos históricos no tienen escena propia: se enseñan con mapa y línea de tiempo.

## Segunda fase de la pizarra viva (28 dic 2026)

**Defectos encontrados y corregidos**
- Mitosis: la pestaña y el texto leían la fase pedida; el dibujo, su propio tiempo; el subtítulo, la voz. Ahora manda `lib/ai/omegax-phase.ts`: la fase es la del momento del dibujo (`readPhase`) y todo cambia en el mismo render. Durante el cambio se muestra «A → B», sin etiquetas ni subtítulo viejo. La clase espera a que la célula llegue (`waitForPhase`) antes de hablar de la fase nueva, y una frase que abre con otra fase lleva antes la célula hasta allí (`phaseOfLine`).
- La interfase se abandonaba sin terminar de dibujarse ni mostrar sus nombres.
- Célula: el Golgi tenía la cara cis hacia la membrana; las líneas radiales sin nombre son ahora microtúbulos rotulados; el retículo rugoso nace de la envoltura nuclear; la membrana es una bicapa con proteínas (dibujada mucho más gruesa que en la realidad).
- Rendimiento: las escenas con volumen bajaron a 14 cuadros por segundo. `lib/ai/drawing/bake.ts` aplana lo terminado y quieto; al acercarse, se aplana otra vez a ese tamaño.
- Espacio: el paginador pasó arriba; en pantallas altas las escenas históricas se encuadran 4:3 (`SciScene.view`); en el celular el dibujo usa los márgenes.

**Comprobar con el modelo real**: `npm run check:pizarra -- --voces` (8 peticiones, necesita `GEMINI_API_KEY` en `.env.local`). Revisa las órdenes del modelo; no la voz ni la belleza del dibujo. Hasta el 28 dic 2026 no se ha ejecutado con clave.

## Tercera ronda: profes, estilo editorial e historia por escenas (28 dic 2026)

**Los dos profes**

| Pieza | Archivo |
|---|---|
| Quiénes son (nombre, voz de Gemini, manera de enseñar, muestra) | `lib/ai/omegax-tutors.ts` |
| Emociones, gestos y boca a partir del sonido (sin pantalla, comprobable) | `lib/ai/omegax-face.ts` |
| El dibujo por capas de cada uno | `lib/ai/omegax-tutor-art.ts` |
| En pantalla y selector | `components/aprender/OmegaXTutor.tsx` |
| Escucha de lo que está sonando (no cambia el audio) | `components/aprender/omegax-voice-tap.ts` |

- Se guarda en el dispositivo y en `user_metadata.omegax_tutor` de la cuenta. No necesita migración.
- Al cambiar de profe en plena clase se conservan el tablero, la frase cortada y lo que el tablero iba a hacer; las frases que estaban listas se piden otra vez con la voz nueva.
- La boca es una **aproximación** desde la señal (energía y formantes): Gemini no entrega fonemas. En silencio y en pausa está cerrada.

**Escenas por nombre**: `{"a":"science","kind":"scene","items":["sarajevo"]}`. Nombres: `sarajevo`, `domino` (segundo item: ficha hasta la que cae), `corte`, `gaitan`, `septima`, `ruinas`. Un nombre que no existe se descarta. Están en `lib/ai/drawing/scenes/wwi.ts` y `bogotazo.ts`; se registran en `SCENE_NAMES` de `library.ts`.

**Ritmo**
- La clase no abandona una ilustración hasta que está terminada y se ha visto 1,6 s (`waitForArt`, máximo 20 s; se corta si habla el alumno).
- Un título nuevo no pasa la página mientras suena una frase del bloque anterior.
- Un título que anuncia un dibujo no se queda en la última columna: abre página con él.

**Laboratorio**: `/dev/omegax-board?scenario=g14&blocks=10&profe=simon` y `scenario=abr&blocks=5&profe=abril`; `&elegir=1` muestra el selector; `&voz=1` deja salir la petición de voz.

**Sin comprobar**: voz real y Gemini Live con estos profes, elección de escenas por el modelo real, guardado del profe en una cuenta real, revisión de un docente.

## Cuarta ronda: voz con intención, profes rehechos y corazón (28 dic 2026)

**Por qué sonaba a robot.** Cada frase se leía en una sesión nueva, con temperatura 0, sin decirle al lector qué se estaba explicando ni qué venía antes, y a Simón se le decía "eres una profe".
**Qué cambió.** `lib/ai/omegax-delivery.ts` decide una nota de actuación por frase (pregunta, cálculo, tono grave, calma…) y la manda junto con la frase anterior como contexto (`voiceTurns`). `readerInstruction` recibe la identidad de cada profe. Si la transcripción muestra que se leyó la nota o la frase anterior en voz alta, ambas se apagan para el resto de la clase. Se apaga del todo con `OMEGAX_VOICE_ACTING=off`.
**Límite de diseño.** Sigue siendo modelo de texto → Gemini Live que lee. No es una conversación nativa de audio a audio: el oído del alumno es el reconocimiento de voz del navegador.
**Sin comprobar.** Nadie ha oído todavía el resultado con la voz real. `npm run check:voces` (necesita `GEMINI_API_KEY` en `.env.local`) graba las voces con y sin nota, mide p50/p95/p99 y fidelidad, y deja `omegax-voces/escuchar.html` para puntuarlas a ciegas.

**Usar mi voz.** `OmegaXMyVoice.tsx` graba, revisa, repite, borra y pide consentimiento; la muestra vive solo en la memoria de la pestaña. `/api/orby/my-voice` dice si se puede activar, y solo dice que sí con `OMEGAX_VOICE_REPLICATION=on`. No lo enciendas sin confirmar que tu proyecto tiene acceso a la replicación oficial: con una clave normal hay reportes de que el campo se acepta y se ignora.

**Profes.** `omegax-tutor-art.ts` dibuja la cabeza como volumen proyectado, manos con falanges, rizos y pliegues; `omegax-face.ts` tiene 19 estados. Seis voces por profe (`omegax-tutors.ts`), guardadas por profe.
**Órdenes nuevas.** "hazlo más fácil" (`easier`), "quiero resolverlo yo" (`alone`: no da la solución) y "repite esa última frase". Antes las dos primeras se calificaban como respuestas.
**Corazón.** `drawing/scenes/heart.ts`, siete capas que aparecen con la explicación. En pantallas de poca altura los nombres van en una leyenda lateral (`aside` en `omegax-science-diagrams.ts`).
**Sitio para el profe.** En teléfono se reservan 172 px bajo el tablero y en tableta vertical 84 px, para que ni el subtítulo ni el profe tapen texto.

## Quinta ronda: arte 3D propio (28 dic 2026)

### Qué cambió
Antes, profesores e ilustraciones se dibujaban con trazados SVG calculados. Ese medio ponía el techo: sin luz real, sin volumen, con manos y ropa resueltas a base de curvas. Ahora las figuras se **esculpen** en un taller 3D propio y la clase las usa de dos maneras.

| Pieza | Cómo se hace | Cómo llega al alumno |
|---|---|---|
| Simón y Abril | Modelo esculpido, 19 músculos faciales, huesos en brazos y dedos | Three.js en tiempo real, un solo contexto WebGL compartido |
| Escenas de historia y ciencia | Render con Cycles, capas acumuladas y acabado de acuarela | WebP por capas que un pincel descubre al ritmo de la explicación |
| Mitosis y dominó | Fotogramas renderizados sobre la misma geometría de la clase | Secuencia guiada por la fase, adelante y atrás |

Etiquetas, flechas, círculos y zoom siguen siendo vectoriales y van **encima**: ninguna anotación está dentro del dibujo.

### Auditoría de arte
| Archivo | Problema | Causa | Solución | Prueba |
|---|---|---|---|---|
| `omegax-tutor-art.ts` (retirado) | Caras planas, manos sin dedos creíbles | Cada expresión era un trazado distinto | `rostro.py`, `persona.py`, `omegax-tutor-rig.ts` | modelos, brazos, dedos y boca en `omegax-arte.test.mjs` |
| escenas históricas de `lib/ai/drawing/scenes` | Cajas con textura, gente esquemática | Arquitectura y personas sin volumen ni luz común | `ciudad.py`, `gente.py`, `lam_*.py` | puerta de calidad por lámina |
| corazón, células, neurona | Aspecto de icono | Degradados en vez de forma | `celula.py`, `lam_corazon.py`… | etiquetas sobre su estructura |
| `OmegaXLiveDrawing.tsx` | Un dibujo pintado aparecería de golpe | Solo sabía trazar líneas | Capas descubiertas por máscara de pincel | cobertura completa del pincel |
| `OmegaXScienceDiagram.tsx` | Lámina pequeña bajo el título | El alto del título se descontaba siempre | El dibujo sube junto al título si cabe | medida en navegador |

### Piezas
- `lib/ai/omegax-tutor-rig.ts`: puro; de la pose a músculos, cinemática inversa del brazo y dedos.
- `components/aprender/omegax-tutor-stage.ts`: escena Three.js. Sin WebGL quedan retratos fijos del mismo modelo.
- `lib/ai/drawing/painted.ts` y `plates.ts` (generado; no editar a mano).
- `/dev/omegax-arte` (solo desarrollo): muro con todos los estados de los dos profes.

### Rehacer el arte
```
python3 -m venv /tmp/b3d && /tmp/b3d/bin/pip install bpy numpy scipy scikit-image pillow opencv-python-headless
cd scripts/arte3d
/tmp/b3d/bin/python lam_septima.py --borrador   # prueba rápida; escribe WebP de baja calidad
/tmp/b3d/bin/python lam_septima.py              # final: SIEMPRE después del borrador
/tmp/b3d/bin/python lam_septima.py --retoque    # rehace solo el acabado
node mitosis-datos.mjs                          # geometría de la clase para la mitosis
python3 cuadros.py                              # escribe lib/ai/drawing/plates.ts
```
Sin tarjeta gráfica, cada lámina final tarda entre 1 y 11 minutos. Los renders intermedios quedan en `/tmp/laminas` y no forman parte del repositorio.

### Por qué no Rive
Rive necesita su editor para crear el `.riv`, y aquí no hay forma de producirlo ni de probarlo. Además, `@rive-app/react-canvas` figura en `package.json` sin estar instalado en este entorno. `three` ya era dependencia y permite mezclar expresión, gesto y voz de forma continua. La máquina de estados (`omegax-face.ts`) no depende del dibujo: si un día hay un `.riv`, puede recibir las mismas entradas.
