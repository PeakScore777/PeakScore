# OmegaX — paridad con Studdy medida en los videos del 7 al 10 de diciembre de 2026

**Rama:** `omegax/studdy-1000` (sale de `feat/founder-intro`, HEAD `d0e17be`)
**Material:** 4 grabaciones de Studdy (16 min en total): arquitectura explicada por el propio tutor de Studdy, dos clases del Bogotazo y una de preparación ICFES. Se revisaron cuadro por cuadro (1 cuadro cada 4 s, y 1 por segundo en la apertura).

## 1. Lo que se vio en Studdy

### Arquitectura (la explica su propio tutor en el video 1)
- LLM Kimi-K2, voz ElevenLabs, imágenes por "llamada de función" con una descripción detallada como argumento.
- Salida en **NDJSON**: un objeto JSON por línea; el frontend ejecuta cada línea apenas llega.
- **IDs estables**: si el ID ya existe se hace *merge/update*, no *append*. Las anotaciones (CircleAnnotate, Highlight) se anclan al DOM de la pizarra por ese ID.
- **PageFlow**: sistema de coordenadas por espacios y columnas.
- Latencia total = T_LLM + T_render + T_TTS.

OmegaX ya tenía esta arquitectura (NDJSON, IDs estables, `circle`/`highlight`, organizador espacial). Las diferencias estaban en la forma de la pizarra, el vocabulario de marcas y el ritmo.

### Dónde escribe
- La pizarra es una **fila de columnas que crece hacia la derecha**. Cada subtema es una columna: título corto en negrita → 1 a 3 notas → su imagen o esquema → marcas.
- La cámara **se desliza de lado una columna a la vez**: la columna anterior sigue visible a la izquierda (continuidad). Solo baja cuando una columna crece hacia abajo.
- Se ven unas 3 columnas a la vez en 1918 px.

### Cómo escribe
- Letra de marcador estrecha e inclinada (tipo Caveat), con un lápiz que sigue el trazo (~45 ms por carácter: el título de 56 caracteres tarda ~2,5 s).
- Notas breves con **etiqueta en negrita**: "Dato clave: …", "Saldo trágico: …", "1. Descarte: …".
- **Tinta de color dentro de la frase** para bandos opuestos: "Liberales" en rojo vs. "Conservadores" en azul.
- La **pregunta al estudiante se escribe en la pizarra** ("¿Qué crees que pasa en una ciudad cuando matan al líder…?", "¿Qué prefieres intentar primero? A. … B. …").

### Qué subraya y marca
- Marcador amarillo detrás del título; marcador azul/menta sobre un término ("Ids estables", "Descarte", "OEA").
- Óvalo rojo o azul alrededor de la palabra clave ("LEER", "Jorge Eliécer Gaitán") o de un bloque entero ("Saldo trágico").
- **Panel menta** detrás de una lista clave ("El Efecto Dominó").
- **Tachado** y subrayado a mano.

### Cuándo y dónde genera imágenes
- Estilo: acuarela y tinta de libro de texto, con rótulos pequeños y flechas.
- Cadencia: en historia, una imagen por columna (~cada 20–40 s de voz); en la clase ICFES, ~1 por minuto, alternando con tabla (azul) y diagrama de cajas.
- La primera imagen aparece ~20 s después de empezar, al lado o debajo del texto que ilustra.
- La nube de puntos de colores se ve solo 1–2 s: la imagen ya se estaba generando mientras hablaba.

## 2. Qué cambió en OmegaX

| Studdy | Antes en OmegaX | Ahora |
|---|---|---|
| Lienzo horizontal, cámara una columna a la vez | Páginas verticales; la cámara saltaba una pantalla completa | Páginas lado a lado; la cámara se desliza lo justo para mostrar la columna nueva y deja la anterior a la vista; la rueda del ratón mueve de lado; el botón dice "Nuevo contenido →" |
| Letra de marcador estrecha | Kalam (redonda, ancha) | Caveat solo en la pizarra (controles y subtítulos sin cambios) |
| Subrayar, tachar, panel de color | Solo `circle` y `highlight` | Acciones `underline`, `strike` y `box`; las marcas viejas no se vuelven a animar cuando llega una nueva |
| Palabras en color dentro de la frase | No existía | `[rojo:Liberales] vs. [azul:Conservadores]` (máx. 6 por nota) |
| "Etiqueta:" en negrita | No existía | Automático al inicio de cada línea (1 a 5 palabras) |
| Pregunta escrita en la pizarra | Solo se decía | Se escribe sola mientras se dice (estilo `question`, opciones A/B en líneas propias); las preguntas Saber 11 formales siguen con su propio flujo |
| Una imagen por subtema | Apoyo visual cada 3 bloques | Temas dibujables: en el siguiente bloque sin visual; abstractos: cada 2 |
| Columna = subtema | Sin regla de columnas | Prompt: `newcol` → heading corto → 1–3 notas breves → su visual → marcas; descartar opciones con `strike` |

Archivos: `lib/ai/omegax-ink.ts` (nuevo, puro), `lib/ai/omegax-stream-protocol.ts`, `components/aprender/OmegaXStuddyClass.tsx`, `app/globals.css`, `app/layout.tsx`, `tests/omegax-studdy-parity.test.mjs` (nuevo) y tres contratos actualizados.

Reglas que se respetaron: la teoría sigue siendo para estudiar (frases completas, nunca palabras sueltas), los círculos siguen limitados (2 por bloque, uno por concepto), solo modelos gratuitos y ningún nombre ni recurso de Studdy.

## 2 bis. Corrección del 11/12 (segunda revisión de los videos)

La primera lectura de los videos se equivocó en el cuadernillo. Revisando cuadro por cuadro el video del 10/12 (segundos 118-145 y 216-246) queda claro que Studdy hace dos cosas distintas:

- **El cuadernillo es un DIBUJO.** A los ~2:00 aparece una ilustración de acuarela: el cuadernillo "ICFES Saber 11" y la hoja de respuestas sobre un pupitre de madera, con un lápiz encima. El texto de adentro es decorativo y no se lee. Es una imagen generada, no un documento.
- **La pregunta se ESCRIBE A MANO en la pizarra.** A los ~3:45 Studdy escribe, con el mismo lápiz y la misma letra con que escribe la teoría: el encabezado "Reto de Lógica Matemática", el enunciado, y debajo "Opciones:" con A, B y C en líneas propias. Al lado, un diagrama pequeño. Nunca mete la pregunta dentro de un documento.

OmegaX hacía justo lo contrario: pedirle "dibuja un cuadernillo" devolvía un documento tipo formulario con una pregunta del ICFES adentro. Cambios:

| | Antes | Ahora |
|---|---|---|
| "dibuja un cuadernillo" | Documento con texto real y una pregunta dentro | Ilustración dibujada del cuadernillo y la hoja de respuestas sobre el pupitre; sin pregunta |
| Pregunta Saber 11 | Podía salir dentro del documento | Siempre escrita en la pizarra: encabezado, contexto, enunciado y "Opciones:" con A–D en líneas propias |
| Motor `booklet` | Acción del protocolo + componente + CSS | Eliminado por completo; el modelo ya no puede producirlo |
| Listas | Siempre en tarjeta menta | Texto normal, como en Studdy; el panel de color solo con la acción `box` |

Se eliminaron `components/aprender/OmegaXExamBooklet.tsx`, la acción `booklet` del protocolo (tipos, saneado, `buildOmegaXBookletPages`, `omegaXBookletPart`) y sus 48 líneas de CSS. `components/simulacros/BookletView.tsx`, que es el simulacro real, no se tocó.

## 3. Verificación
- `npm run test:orby-illustration`: 151/151 (incluye las pruebas nuevas; se reescribieron 11 bloques que afirmaban lo contrario sobre el cuadernillo). `npm run test:orby`: 386/386.
- Todas las suites del repo: las mismas fallas que ya había antes del cambio (reuniones de comunidad, comentarios de creador), ninguna nueva.
- `tsc --noEmit`: sin errores nuevos (el de `ChispasFeed.tsx` ya existía). ESLint sin advertencias en los archivos tocados.
- Render en Chrome de las marcas con Caveat: correcto (tinta, etiqueta, subrayado, tachado, panel, pregunta).

## 4. Pendiente de probar en tu navegador (con tus claves)
- Pedirle "dibuja un cuadernillo": debe salir una ilustración dibujada del cuadernillo sobre el pupitre, sin ninguna pregunta.
- Pedirle una pregunta tipo Saber 11: debe quedar escrita a mano en la pizarra con "Opciones:" y A–D.
- Una clase real del Bogotazo y otra de matemáticas: que la cámara se deslice una columna a la vez, que el modelo use `strike` al descartar y la tinta de color sin abusar, y la cadencia de imágenes frente a la cuota gratuita diaria.
- Panel de chat abierto + desplazamiento horizontal en 1366 × 768.
- Celular (1 columna): deslizar con el dedo entre columnas.

## 5. Tercera ronda (11/12, grabación del estudiante 20261212-0041, clase "célula")

| Problema visto | Causa | Arreglo |
|---|---|---|
| La voz repetía el final ("…luna. (luna)") | Gemini Live a veces repite las últimas palabras después de terminar la frase; solo se cortaba cuando volvía a *empezar* la frase | `echoesSentence`: cuando ya se oyó toda la frase y Live dice palabras de ella otra vez, se corta el último tramo después de la pausa |
| Salía "Nuevo contenido" y la cámara no seguía | La cámara se bloqueaba mientras había una pregunta en espera y 12 s después de mover el tablero a mano | La cámara SIEMPRE sigue a la profe; cada nota que escribe la trae de vuelta; botón eliminado |
| La cámara cortaba la mitocondria por la mitad | Las "páginas" dejaban franjas en blanco entre pantallas y la cámara se paraba en cualquier punto | El tablero es una fila continua de columnas iguales y la cámara se detiene en el borde de una columna |
| Mucho espacio en blanco | 2 columnas anchas a 1920 px y dibujos de 2 columnas que mandaban lo siguiente a otra pantalla | 3 columnas desde ~1650 px (como Studdy) y cada dibujo ocupa una columna |
| Dibujos mejorables | Estilo "libro escolar" plano | Dirección de arte de ilustrador profesional: línea de tinta segura, acuarela y gouache cálidos, look animado (no realista), sujeto protagonista y espacio para las etiquetas |
| Profe poco viva | — | Prompt: genio que lo vuelve fácil, humor colombiano que enseña (la mitocondria = la planta eléctrica del barrio), retos al estudiante, cero repeticiones, y los dibujos se explican como en una exposición |

Tiempos que ya estaban y se mantienen: 10 s para responder una pregunta normal (sin reloj en pantalla) y 1:15 con reloj para una pregunta tipo Saber 11; si no responde, la profe la resuelve completa.

## 6. Auditoría de integridad (11/12): preguntas Saber 11, eco de voz y etiquetas

### 6.1 Preguntas Saber 11 que no se escribían y no activaban el 1:15 — causas reales

Las tres rutas eran reales y se reprodujeron con NDJSON en `tests/omegax-integrity.test.mjs`:

| Ruta | Causa en el código | Efecto |
|---|---|---|
| **A** | El modelo dice la pregunta completa en un `say` que termina en «…D. El ADN se duplica al revés.». `isQuestionToStudent` exigía que el texto terminara en `?`, así que no se convertía en `ask`. | Sin espera, nada escrito y sin reloj. |
| **B** | `omegaXQuestionForBoard` rechaza textos de más de 220 caracteres; la pregunta del ADN tiene ~300. | Aunque fuera `ask`, no se escribía en la pizarra. |
| **C** | `sanitizeOmegaXAction` convertía un `ask` con `kind:"icfes"` pero sin `q` en una pregunta normal; uno sin clave fallaba la validación y caía al flujo normal. | Espera normal de 10 s en silencio, en lugar de 1:15. |
| extra | Las notas de la pregunta se registraban **al parsear**, antes del deduplicador de la pizarra. | Una pregunta podía validarse con una nota que nunca se mostró. |

**Corrección:**
- `lib/ai/omegax-formal-question.ts` (nuevo, puro): `parseSpokenChoices` detecta opciones con letras en una línea hablada. **Solo 4 opciones A–D después de un enunciado real** se tratan como candidata Saber 11; con 2–3 opciones («¿Qué prefieres? A… B…») sigue siendo una pregunta pedagógica normal. Que el texto mencione el examen no la vuelve formal.
- Una pregunta A–D hablada se reconstruye como notas reales con un mismo `q` (enunciado y «Opciones:» con A–D, más el contexto si lo dijo) y un `ask` formal. La voz la sigue leyendo mientras se escribe.
- `ask` formal sin `q`: se mantiene formal y se ata a la última pregunta escrita en la pizarra.
- Sin clave: **un único pedido controlado** al mismo proveedor gratuito (`event:"answer-key"` en `studdy-stream`, temperatura 0, una línea `{"a":"key",...}`). Solo se acepta una letra A–D; nunca se inventa. Se lanza apenas se conoce la pregunta y se espera como máximo 12 s.
- Si aun así no hay clave: no hay reloj falso. Se avisa en pantalla («Esta vez no hay reloj…»), se registra en consola y el estudiante tiene 75 s, no 10.
- Las notas de la pregunta se registran **cuando se escriben en la pizarra**.
- El anuncio «Tienes un minuto y quince segundos…» queda exento del filtro de líneas repetidas, para que una segunda pregunta no pierda su anuncio.
- Instrumentación: `[OmegaX Timing] question:formal-route` con `route` = `complete` | `A:spoken-as-say` | `B:too-long-for-the-normal-writer` | `C:missing-id` | `C:missing-key` | `C:missing-notes`, más `question:key` y `question:formal-rejected`.
- `omegax-question-timer.ts` **no se tocó**: ya hacía lectura → anuncio (1:15 congelado) → 75 s. El problema era que el flujo nunca llegaba a usarlo.

### 6.2 Eco de la voz («…la luna. Luna.») — causa real

En `omegax-live-voice.ts`, si el **primer** evento `outputTranscription` ya traía la frase completa más el eco, todo quedaba guardado en `heard`, `fullAt` se marcaba en 0 y el eco nunca pasaba por `echoesSentence`. Además, el corte se hacía en `turnComplete`, cuando el estudiante a veces ya lo había oído.

**Corrección:**
- `extraAfterSentence` alinea la frase palabra por palabra contra todo lo oído (sin depender de cómo llegan los trozos) y devuelve solo lo dicho después de su última palabra.
- `echoCutPoint` corta **en cuanto llega el audio del eco**: busca la última pausa tras la cual llegó como mucho el largo del eco y antes de la cual el ritmo es humano (1,4–4,8 palabras/s). Una pausa de coma dentro de la frase no pasa esa prueba. El reproductor cancela el audio programado después del corte. El corte en `turnComplete` queda como respaldo.
- La guarda contra la voz de la profe que entra por el micrófono pasa a `isTeacherEchoHeard`, que es pura: solo actúa mientras ella suena, y una respuesta que nombra una opción («la B…») nunca se descarta.
- `isRepeatedLine` (entre acciones) sigue igual. Funcionan juntos: uno evita que se encole la misma frase y el otro corta el eco dentro del audio de una frase.

### 6.3 Etiquetas mal escritas — causa real y origen separado

- **Etiquetas SVG:** llegan de dos fuentes, las `labels` del modelo de la clase y las etiquetas que devuelve la ruta de imágenes. Se aceptaban por largo, posición y región, sin mirar las palabras. Ahora `lib/ai/omegax-label-check.ts` (local y determinista) exige que **cada palabra** esté en un vocabulario académico validado o en las palabras que la propia clase ya escribió o dijo. Solo se restauran tildes de una palabra conocida (Proteina → Proteína). Una palabra desconocida elimina la etiqueta entera, sin sustituirla por otra parecida. Las descartadas se registran como `image:labels-dropped` con su fuente (`class` o `route`).
- **Pseudotexto dentro de los píxeles (p. ej. «PDD», «IX»):** el estilo de los dibujos que agregué en la ronda anterior decía «generous space around it **for labels**». Mencionar etiquetas en la parte positiva del prompt invita al modelo de difusión a pintar rótulos. Se quitó, y una prueba verifica que la parte positiva no contenga «label». Esto se ataca desde el prompt; no se puede verificar en los píxeles sin generar imágenes.

### 6.4 Verificación
- `npm run test:orby-illustration`: 172/172 (incluye 18 pruebas nuevas en `tests/omegax-integrity.test.mjs`).
- `npm run test:orby`: 386/386.
- `npx tsc --noEmit`: sin errores en OmegaX. El único error es `components/aprender/ChispasFeed.tsx(1074)`, previo y ajeno.
- `npm run lint`: ningún archivo nuevo con problemas; los 57 archivos con avisos o errores ya estaban así. Todo lo de OmegaX queda limpio.
- `npm run build`: aquí no se puede completar. Las 33 fallas son descargas de Google Fonts bloqueadas por la red de esta máquina, en todas las fuentes del proyecto. Además, `npm run build` ejecuta `npm test` primero, y ese paso ya fallaba antes por las suites de reuniones de comunidad.

### 6.5 Pendiente
- Probar con las claves reales: el pedido de clave (`answer-key`) contra Gemini o Cloudflare, el corte temprano del eco con audio real de Gemini Live y si la pseudoescritura dentro de las imágenes bajó.
- Si el `ask` formal llega sin `q` y en la pizarra no hay ninguna pregunta, no hay nada que recuperar: se avisa y no hay reloj.

## 7. Reconstrucción metodológica (sin commit, pendiente de autorización)

**Hecho y probado (pruebas sintéticas con los módulos reales; no hubo clase real con Gemini Live):**
- Memoria pedagógica (`omegax-teaching-memory.ts`), etapas marco → zoom → visualización → calibración → corrección decididas por código, filtro de paráfrasis y de preguntas ya respondidas.
- **Bug encontrado:** el servidor no leía `teaching`, así que la memoria nunca llegaba al modelo. Corregido en `studdy-stream/route.ts`.
- Intención del estudiante (`omegax-student-intent.ts`): «dibuja la metafase» ya no se toma como «la B»; una instrucción, duda o pregunta nueva no consume la pregunta formal pendiente ni la califica como desconocida.
- Verificador científico determinista (`omegax-science-check.ts`) + hechos de mitosis en el prompt: la interfase no es fase de la mitosis, anafase = cromátidas hermanas, citocinesis ≠ división del núcleo.
- Columna nueva automática por subtema (`placeInFreshColumn`) y títulos académicos validados.
- Pruebas: `tests/omegax-methodology.test.mjs` (8 de comportamiento). `test:orby-illustration` 180/180, `test:orby` 386/386, tsc y eslint limpios en lo tocado.

**Pendiente (no hecho):** instrumentación de voz por id de línea (caso A/B) y comparación Live vs TTS; rediseño del modo specimen con QC y esquemas SVG científicos; paleta semántica; historial de subtítulos; pruebas visuales a 1918×1034, 1366×768 y móvil; clase real con Gemini Live; `npm run build` (bloqueado en el sandbox por Google Fonts).

## 8. Ronda de validación (voz, specimen científico, paleta, subtítulos)

Todo en `feat/founder-intro`, sin commit ni push.

**Honestidad de las pruebas.** No hay credenciales de Gemini Live en este entorno: NINGUNA prueba de voz es de una clase real. Las 10 pruebas de `tests/omegax-voice-scenarios.test.mjs` ejecutan la clase real `OmegaXLiveVoice` contra una sesión simulada. Prueban idempotencia, cancelación y eventos tardíos, no lo que Google envía en producción.

**Voz.** Ids de sesión/turno/línea (`lib/ai/omegax-voice-trace.ts`), trazas sin texto, libro de segmentos que descarta duplicados dentro del mismo turno (la misma frase en dos turnos NO es duplicado) y eventos tardíos, cancelación real al interrumpir (cierra la sesión y descarta audio posterior), la sesión perdedora de la carrera Live/TTS se cancela, `interrupted` sin audio libera la línea, 120 ms de asentamiento entre líneas.
Repetición reproducible (`/tmp/old-vs-new.mjs`, misma entrega duplicada de un trozo): HEAD `97d576c` → 2 trozos de audio y transcripción duplicada; ahora → 1 trozo y transcripción única.

**Specimen.** `lib/ai/omegax-science-diagrams.ts`: escenas deterministas con ids estables, etiquetas ligadas a estructuras, validador (solapes, fuera de lienzo, ilegible), pasos progresivos y foco/zoom. Mitosis completa (interfase, profase, metafase, anafase, telofase, citocinesis animal/vegetal y resumen). Acción `science` en el protocolo. Modo compacto en columnas < 460 px: números sobre la estructura + leyenda en texto.

**Paleta.** Tinta, oro (concepto), verde azulado (explicación) y coral (atención); fondos planos, sin degradados.

**Subtítulos.** Solo la intervención actual, ventana de ≤14 palabras ya pronunciadas, sin fragmentos sueltos.

**Pruebas por viewport** (Chrome headless, `boardColumns`):
| Viewport | Zonas | Columna | Modo | Texto de etiqueta |
|---|---|---|---|---|
| 1918×1034 | 3 | 570 px | etiquetas laterales | ≈15 px |
| 1366×768 | 2 | 607 px | etiquetas laterales | ≈16 px |
| 820×1180 | 2 | 368 px | números + leyenda | leyenda 18 px |
| 390×844 | 1 | 351 px | números + leyenda | leyenda 18 px |

**Pendiente.** Clase real con Gemini Live; `npm run build` (la fuente de Google da 403 en el entorno); recetas de diagrama más allá de la mitosis; eventos de traza de reproducción/subtítulo definidos pero aún no emitidos.

## 9. Auditoría de la nueva grabación (2026-12-26)

Cambios hechos (sin commit, rama `feat/founder-intro`):

1. **Claves internas visibles (`[key:…]`)**. Causa raíz: el prompt enseña `[rojo:…]` y el modelo mezcló esa sintaxis con el estilo `key`; el parser de tinta dejaba "los corchetes desconocidos tal cual", así que el token llegaba a pizarra, subtítulos y voz. Solución: `lib/ai/omegax-text-guard.ts` (resuelve `[key|clave|concepto…:x]` a tinta de concepto, elimina otras etiquetas, placeholders, claves i18n y `undefined/[object Object]`), aplicado en `text()` del protocolo (todo texto del modelo) y de nuevo en `parseOmegaXInk` (pintado). Registro solo en desarrollo. Prompt: se declara que los únicos corchetes son los de color.
2. **Una sola pregunta activa**. `lib/ai/omegax-question-ledger.ts`: ids únicos, estados pendiente/respondida/archivada, historial, una sola no archivada a la vez. La clase archiva la anterior al abrir otra (sale de la composición, se conserva en el historial) y marca la activa con "Pregunta". Pendiente: una interfaz para consultar el historial (hoy solo datos).
3. **Diagramas v2** (`omegax-science-diagrams.ts`, `OmegaXScienceDiagram.tsx`): composición en píxeles del contenedor, tamaño de texto fijo (16 px), etiquetas laterales con líneas guía o numeración + leyenda según el ancho, misma escala de célula en todas las fases, altura reservada calculada por el compositor, cromátidas hermanas como tubos, cinetocoros por cromosoma, centriolos con áster, doble envoltura nuclear (punteada al deshacerse/rehacerse), fibras del huso hasta los cinetocoros, anafase y telofase separadas por construcción (se mide en pruebas), citocinesis animal (estrangulamiento) y vegetal (placa celular).
4. **Animación con propósito**: condensación (cromosomas desde hebra estirada), migración de centrosomas, huso que crece desde los polos, alineación en la placa, separación de cromátidas desde el centro, membrana que se estrangula (morph), placa celular que crece desde el centro. Sin movimiento en interfase ni en la vista general; `prefers-reduced-motion` lo desactiva.
5. **Coherencia científica**: el prompt prohíbe definir la mitosis como "produce dos células hijas" a secas (núcleo primero, citocinesis después, solape con telofase tardía); `omegax-science-check.ts` rechaza confusiones nuevas y el test comprueba que lo dibujado coincide con lo explicado en cada fase.
6. **Subtítulos**: pruebas de segmento completo, sin palabras cortadas, sin duplicados ni frases obsoletas, progreso monótono, interrupción.

### Límite de la validación de voz
No hay credenciales de Gemini Live en este entorno. Todas las pruebas de voz (`omegax-voice-scenarios`, repetición, interrupción, reconexión GoAway, cancelación) usan una sesión simulada: demuestran el comportamiento del pipeline, **no** lo que Gemini Live envía en producción. La corrección del eco/duplicados queda pendiente de una clase real.

### Pruebas
`npm run test:orby-illustration` y `npm run test:orby` (ver informe). Fallos previos y ajenos: parity "Caveat on the board" (fuente retirada en `app/layout.tsx`) y "Orby resuelve su sesión en cliente…".

## 10. Ronda del 27/12/2026

- **Pregunta única (causa de la repetición)**: la pregunta de selección múltiple se registraba en el registro solo cuando llegaba la acción `ask`, segundos después de aparecer sus notas; una tarjeta "PREGUNTA" posterior convivía con ella. Ahora el registro abre la pregunta formal en cuanto se reúnen sus notas (archiva la anterior al instante) y el `ask` solo la completa. Un único estado (`questionLedgerRef`) decide qué elementos se pintan, cuál lleva la marca "Pregunta" y si corre el reloj formal.
- **Etapas**: nueva `prometafase` y profase inicial redefinida (envoltura completa, cromatina que se condensa, centrosomas que se separan, microtúbulos cortos, sin huso formado). Prometafase: envoltura fragmentada y microtúbulos unidos a los cinetocoros. La vista general agrupa Interfase | Mitosis: núcleo (profase, metafase, anafase, telofase) | Citocinesis: citoplasma.
- **Definición y envoltura**: prompt, hechos y verificador (`omegax-science-check.ts`) distinguen ciclo celular = interfase + fase M, mitosis = división del núcleo, citocinesis = citoplasma; rechazan "la envoltura desaparece al comenzar la profase", "la citocinesis es una fase de la mitosis" y "se rompen y la célula muere".
- **Preguntas**: el prompt exige alternar tipos (predicción, identificación, comparación, causa-consecuencia, aplicación, razonamiento) y opciones defendibles (errores de segregación).
- **Composición**: una etapa de mitosis ocupa dos columnas en pantallas de 3+ zonas (escala máxima 1,9); la altura reservada la calcula el compositor; los párrafos usan una fuente de lectura clara y los títulos/marcas conservan la letra manuscrita.
- **Voz**: sin credenciales de Gemini Live no se ejecutó ninguna clase real. Sigue **pendiente** validar con audio real: repeticiones de frases, segmentos duplicados, cancelación por interrupción, sincronía subtítulo-voz y paso de parcial a definitivo. Las pruebas existentes son simuladas.


## 11. Reconstrucción visual y pedagógica (ronda "PROYECTO OMEGAX")

**Causas técnicas del exceso de texto y de color (auditoría de solo lectura):**
1. El prompt (`lib/ai/omegax-stream-protocol.ts`) pedía "TEORÍA PARA ESTUDIAR… la pizarra debe poder leerse sola… oraciones de 8 a 28 palabras": el pizarrón repetía la voz. Ahora pide 6–18 palabras, una o dos notas por segmento, y el sanitizador (`lib/ai/omegax-board-density.ts`, `condenseBoardNote`) recorta a la primera oración completa las notas >22 palabras (nunca toca fórmulas, números con unidades ni preguntas Saber 11).
2. La mezcla de colores venía de la línea "VARÍA el estilo y el color…" más el CSS que pintaba párrafos enteros de oro/verde azulado. Ahora toda la escritura es tinta oscura; solo `heading` (marca dorada), `key` (negrita con marca dorada) y `warn` (coral) se distinguen; énfasis inline con `[naranja:palabra]`. Se aplica en el CSS (`app/globals.css`, bloque "ink-first") y en el sanitizador, no solo en el prompt.
3. Pocos dibujos y genéricos: `sketch` es geometría descrita por el modelo (lienzo 100×75), `image` depende de FLUX gratuito con cupo, y el banco `orby-visual-bank.ts` tiene 25 visuales. Solo la mitosis tenía motor detallado.

**Arquitectura visual nueva:** el motor de ciencia ahora tiene una receta `cell` (célula animal/vegetal grande, 6 pasos: límite celular, núcleo con doble envoltura, poros, nucléolo y cromatina, mitocondrias con crestas, retículo rugoso con ribosomas, Golgi, y lisosomas/centrosoma o vacuola/cloroplastos), con la misma composición en píxeles, validador (`part-overlap` nuevo: orgánulos sin solaparse) y etiquetas con línea guía. La paleta de **ilustración** (`OMEGAX_ILLUSTRATION`) es independiente de la tipográfica: los dibujos son pasteles multicolor, la escritura es tinta. Brillos con elipses planas (sin degradados SVG).

**Animación:** el renderizador ya anima por CSS/SMIL (entrada, crecimiento, morfismo) y respeta movimiento reducido; no se instaló Motion ni Rive (Rive exige `.riv` autorados y no está instalado; el repo solo lo menciona en `app/dev/streak-lab`). Decisión: mantener CSS/SMIL.

**Recursos y licencias:** ver `docs/OMEGAX-ILLUSTRATION-PROVENANCE.md` (no se incorporó material de terceros).

**Pendiente:** selector de modalidad, pausa de animaciones al interrumpir, estrategias pedagógicas como comportamiento (andamiaje, recuperación espaciada), validación con voz real (sin credenciales Gemini Live) y recetas de ciencia para química/física.

## 12. El contenido "desaparecía" a la izquierda (causa real y corrección)

**Causa real (reproducida con el motor real, no supuesta).** No se borraba nada del estado. Un encabezado abre una columna nueva; la 4.ª columna caía en la página 1, zona 0, y la cámara (`followStack`/`cameraTargetFor`) deslizaba el lienzo 626 px, de modo que la columna 1 (título, definición, metafase) salía del viewport. Además la acción `erase` del modelo filtraba notas del estado.

**Solución (el zoom automático al 62 % se abandonó).**
- **Páginas + regiones.** El lienzo sigue siendo una fila de columnas; página N = `zones` columnas. La cámara no se mueve si el bloque ya se ve; si no, salta al inicio de su página (`cameraTargetFor`). En PC lo anterior queda a la izquierda y lo nuevo se desarrolla a la derecha. Cada pila tiene región semántica (`regionOf`: cabecera, previo, ilustración principal, explicación, notas, pregunta) expuesta como `data-omx-region`/`data-omx-page`; `regionBudget` publica el reparto en `data-omx-budget` (diagnóstico, no impone el 40–55 %).
- **Navegador de páginas + minimapa** (`BoardPager`): anterior/siguiente, "Página X de N", minimapa por regiones con clic para saltar. Solo aparece con 2+ páginas.
- **`applyBoardOp` integrado en el flujo real** (`lib/ai/omegax-board-ops.ts`): ADD, UPDATE, MOVE, ANNOTATE, ANIMATE, ARCHIVE, REMOVE, NEW_PAGE (+RESET con dueño). `addElement`, `updateElement`, `syncQuestionBoard`, `openStack`, anotaciones, `erase` y reinicio pasan por `dispatchBoard`; un solo sistema. Idempotente por `opId` (eventos repetidos no duplican); REMOVE se niega sobre título, ilustración, boceto, imagen, diagrama, gráfica, tabla y pregunta.
- **Máquina pedagógica** (`lib/ai/omegax-pedagogy.ts`): diagnóstico → explicación → ejemplo → práctica guiada → recuperación → autoexplicación → ICFES → retroalimentación → repaso; las transiciones dependen de la evidencia (respuesta, confusión, autoexplicación) y de la maestría. Conectada al motor (`advance`/`startConcept`) y enviada al servidor en `teaching` (primero, porque el servidor trunca a 2200).
- **Metafase rehecha**: cromosomas como dos cromátidas hermanas (cápsulas) alineadas en la placa, cinetocoros, microtúbulos del huso por polo, centrosomas con dos centriolos, SVG reutilizable y animable. En columna estrecha se prefiere leyenda numerada (dibujo más grande) cuando el rótulo lateral exigiría escala < 1,1.
- **Banco de pruebas**: `/dev/omegax-board` ejecuta el `OmegaXStuddyClass` real contra un tutor guionado (no prueba voz Gemini Live).

**Fallos previos a esta ronda (demostrado en worktree de `1ae7dedf0`).** `npm run test:orby`: 1 fallo ("Orby resuelve su sesión en cliente…"); `omegax-studdy-parity`: "Caveat on the board" (la fuente se quitó en `50920063b`). Ambos fallan en la base.


## 13. Ronda "ilustraciones bonitas y pizarrón que aprovecha la pantalla" (27/12/2026)

- **Estilo propio.** Paleta pastel por estructura (`OMEGAX_ILLUSTRATION`), contornos del mismo tono, y una capa de volumen suave (degradado radial que solo suma blanco y tinta) sobre cuerpos cerrados. La prueba de paleta ahora comprueba que el sombreado solo usa blanco y tinta.
- **Paquete de biología con composición propia**: núcleo (doble envoltura, poros, nucléolo, cromatina, retículo rugoso pegado), mitocondria (membrana externa, crestas plegadas, matriz, ADN y ribosomas propios), doble hélice con profundidad (las mitades cercanas se dibujan sobre los pares de bases), del ADN al cromosoma (nucleosomas → fibra → cromátidas, centrómero, telómeros), neurona (dendritas ramificadas, soma, axón, mielina, terminales), membrana (bicapa, canal, colesterol, glicoproteína). Las fases de la mitosis y la citocinesis (animal y vegetal con placa celular) ya tenían geometría distinta y ahora comparten el estilo.
- **Otras materias** (mismo motor, mismo estilo): circuito en serie, partes de una onda, átomo, molécula de agua, suma de vectores, Pitágoras, línea de tiempo y mapa de argumento (estas dos con frases del tutor en `items`). El selector (`scienceKindFor`) y el protocolo las conocen.
- **Pantalla.** Un dibujo científico ocupa dos zonas en toda pantalla de dos o más zonas, y en móvil va al inicio de la página siguiente en vez de quedar en una tira sobrante. La regla del presupuesto se aplica al dimensionar: si los dibujos de la página son menos del 40 %, el siguiente recibe un hueco más alto (hasta 90 % de la página).
- **Historial y posición.** El navegador de páginas trae "Preguntas (n)" (todas las preguntas, con su página y estado, clic para ir) y "Volver a la página N" tras consultar una anterior.
- **Pedagogía.** Cada bloque lleva la directiva de fase al tutor; en la ejecución con tutor guionado se observa `explicacion → ejemplo → guiada` en las peticiones reales. No se ha medido cómo responde el modelo real.
