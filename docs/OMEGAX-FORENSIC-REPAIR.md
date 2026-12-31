# Reparación forense del motor de enseñanza de OmegaX

31 de diciembre de 2026 · rama `feat/founder-intro` · partida: `05fb823d2`

## Cómo leer las pruebas

| Etiqueta | Qué demuestra |
|---|---|
| **Unidad** | La decisión del programa, con entradas inventadas (`npm run test:orby-illustration`). |
| **Servidor** | La ruta real de Next respondiendo, con Supabase inalcanzable a propósito. |
| **Navegador** | Chrome real con la clase real y **tutor de guion** (`/dev/omegax-board`). |
| **Live simulado** | Chrome + SDK real `@google/genai` + reproductor real, contra un servidor de Live **falso** (WebSocket con voz sintética). |
| **Supabase real** | Consulta de solo lectura al proyecto PeakScore. |

**Sin probar:** Gemini Live real, el modelo que escribe la clase, Cloudflare y la revisión visual con Gemini. Aquí no hay credenciales ni salida de red hacia ellos.

## Medido antes y después (mismo arnés, código anterior frente al nuevo)

| Caso | Antes | Después | Con qué |
|---|---|---|---|
| Live se cierra a media frase | Se oyen 3,4 s de 6,8; `session-closed`; el resto se pierde | Otra voz lee solo lo que faltaba («seguía porque…»); 100 % oída | Live simulado |
| «espera» y luego «continúa» | La frase cortada no vuelve | Retoma en «y la gente lo seguía porque…» | Live simulado |
| Palabra encendida tras interrumpir | Desaparece | Quieta en «seguía» a los 0,15 s y a los 2,5 s | Live simulado |
| Frase que añade la propia clase | 0 bytes, sin voz (`no-audio`) | Suena (228 180 bytes, 4,8 s) | Live simulado |
| `q2` sin contexto, enunciado ni opciones | «Tienes un minuto y quince segundos», sin pregunta | No aparece; el bloque siguiente la pide completa | Live simulado |
| Subtítulo al abrir el cuadro de escribir (1366×768) | Sube 62 px | 0 px | Navegador |
| Fondo y sombra del subtítulo | Blanco al 94 % y sombra | Ninguno | Navegador |
| Supabase caído, estudiante con sesión | `401 UNAUTHENTICATED` | `503 AUTH_UNREACHABLE`, pasajero | Servidor |

No hay medida comparable de latencia real ni de calidad de imagen: no se afirma mejora en ninguna.

## Defectos

### F-01 · Una red caída se contestaba «Inicia sesión»
- **Evidencia:** tres `POST /api/orby/studdy-stream` 401 de ~10,7 s. En los registros de Supabase, `/auth/v1/user` solo tiene respuestas 200 (300 de 300).
- **Dónde:** `studdy-stream`, `class-voice`, `class-state`, `class-title`, `voice-speech` y `generate-image` (`POST`/`GET`).
- **Secuencia:** `getUser()` no alcanza Supabase → devuelve error → la ruta trata cualquier error como «sin sesión» → 401.
- **Causa (confirmada, reproducida):** `if (error || !user) return 401`.
- **Arreglo:** `lib/supabase/require-user.ts`: 401 solo si Supabase contesta que no hay sesión; 503 pasajero si no contesta. 4 s por intento.
- **Pruebas:** A1, A2, H2 (unidad); petición real a las rutas (servidor).
- **Límite:** por qué falló la red en ese equipo no se puede saber desde aquí.

### F-02 · Un sondeo lento cambiaba el motor
- **Evidencia:** `PROBE_TIMEOUT` → `lesson-tutor-fallback`.
- **Dónde:** `LessonAITutor.tsx`, `canUseStuddyStreamClass`.
- **Causa (confirmada):** el sondeo se rendía a los 5 s y la ruta podía tardar 10,7 s.
- **Arreglo:** `decideEngine`: el respaldo entra solo si el servidor contesta que no hay motor. Un 401 real renueva el token una vez y, si no, pide iniciar sesión.
- **Prueba:** A3 (unidad).

### F-03 · Reintentos ciegos y contexto perdido
- **Dónde:** `OmegaXStuddyClass.tsx`, `requestBlock`.
- **Causa (confirmada):** todo fallo se repetía seis veces, también el 401; al reintentar se perdían la calificación y las correcciones pendientes; al séptimo la clase quedaba muerta con «Revisa la terminal (npm run dev)».
- **Arreglo:** `requestFailure` separa sesión, petición rechazada y pasajero. Se conserva lo pendiente, se reintenta cada 30 s y al volver la red, y hay botón «Reintentar».
- **Pruebas:** A4 (unidad); `&fallos=2`, `&estado=401`, `&estado=400` (navegador): tras dos fallos la clase empezó sola a los 5,3 s.

### F-04 · Un tropiezo apagaba el guardado de toda la clase
- **Evidencia:** `class-state` 503. **La tabla `omegax_student_state` no existe en producción** (Supabase real: `to_regclass` nulo y 20 respuestas 404).
- **Causa (confirmada, son dos):** la migración `20261227210000_omegax_student_state.sql` nunca se aplicó; y cualquier 503 o 401 apagaba el guardado.
- **Arreglo:** `NO_TABLE` 501, `RLS_DENIED` 403, `UNAVAILABLE` 503. Lo pasajero se reintenta entre 10 s y 5 min.
- **Pruebas:** B1, B2 (unidad).
- **Límite:** hasta aplicar la migración la clase se guarda **solo en el navegador**. Guardar en la cuenta con la tabla real no está probado.

### F-05 · La frase interrumpida se daba por oída
- **Dónde:** `omegax-pcm-player.ts`, `playPcmStream().stop()`.
- **Causa (confirmada):** al parar llamaba `onProgress(1)`; la clase leía «100 % oído» y no guardaba el resto. Interrumpir antes del primer sonido también perdía la frase.
- **Arreglo:** el corte informa la posición real; `restOfLine` retoma desde la cláusula cortada.
- **Pruebas:** C2, C4 (unidad con el reproductor real); interrumpir y continuar (Live simulado).

### F-06 · La sesión de Live que se cierra perdía el final
- **Evidencia:** `session-closed`.
- **Dónde:** `omegax-live-voice.ts`, `die`/`endLine`; `speak`.
- **Causa (confirmada):** solo un atasco marcaba la frase como incompleta; un cierre o un `turnComplete` anticipado, no.
- **Arreglo:** los tres casos dicen qué falta; otra voz lee solo eso y, si no hay, se muestra para leer.
- **Pruebas:** C6 (unidad); `corte` (Live simulado).

### F-07 · Líneas con cero bytes
- **Evidencia:** una línea que termina con cero bytes; `no-audio`.
- **Causa (confirmada):** solo pedían voz las frases del flujo. Las que añade la clase se decían sin haberla pedido.
- **Arreglo:** `voiceFor` la pide si falta.
- **Prueba:** escenario `bog` (Live simulado).
- **Límite:** la línea de tu registro pudo ser esta u otra sin respuesta del proveedor; esa se lee con la otra voz (caso `mudo`).

### F-08 · «Completada» sin prueba
- **Causa (confirmada):** cualquier final que no fuera interrupción contaba como oído; una interrupción de la voz de respaldo se registraba como `completed`.
- **Arreglo:** `omegax-line-state.ts`: `pending → receiving → playing → interrupted → resumed → completed | failed`. `completed` exige audio hasta el final o un motivo escrito. El registro añade `state`, `heardPercent` y `truncated`.
- **Pruebas:** C1, C5 (unidad).

### F-09 · Subtítulo con cápsula y que se movía
- **Causa (confirmada):** fondo y sombra en `.omx-subtitle-line`; `data-typing` lo subía; los avisos empujaban la línea; sin voz, un temporizador encendía palabras.
- **Arreglo:** texto directo, franja fija de dos líneas, avisos fuera del flujo. Sin voz no se enciende ninguna palabra.
- **Pruebas:** H1, C3 (unidad); 9 tamaños, de 390×844 y 844×390 a 1920×1080 (navegador).
- **Límite:** el proveedor no da tiempos por palabra: la palabra sale de la fracción de audio reproducida.

### F-10 · Pregunta incompleta en pantalla
- **Evidencia:** `q2` sin `options`, `stem`, `context`.
- **Causa (confirmada):** se validaba al preguntar, con las notas ya escritas, y si fallaba se preguntaba igual.
- **Arreglo:** `omegax-question-contract.ts` valida antes de escribir. Si solo falta la clave, se pide; si falta lo demás, se retiene y se reescribe (2 intentos). La corrección (`omegax-question-feedback.ts`) recibe la opción elegida, la justificación, la competencia y el nivel, en siete pasos.
- **Pruebas:** E1–E3 (unidad); retener, mostrar completa, responder C y calificar (navegador).
- **Límite:** que el modelo obedezca los siete pasos no está probado.

### F-11 · Eventos viejos
- **Causa (hipótesis de riesgo, no se reprodujo):** una imagen que llega tarde o una acción de un turno anterior podía aplicarse sobre algo más nuevo.
- **Arreglo:** `omegax-class-events.ts`: sobre con `classId, sessionId, conceptId, eventId, revision, sequence, timestamp, type, payload`; una sola aplicación; lo interrumpido solo vuelve si se retoma; se guarda con la clase.
- **Pruebas:** D1–D4 (unidad).
- **Límite:** vive en el navegador; `answer_feedback`, `complete_concept`, `interrupt` y `resume` están en el tipo, y hoy los resuelve el flujo de la clase, no una acción del modelo.

### F-12 · Imágenes
- **Evidencia:** 3030/`CONTENT_REJECTED`, 502, imágenes deformes, código técnico en la pizarra.
- **Causa (confirmada):** se publicaba con validar cabecera y tamaño; el mensaje con `CONTENT_REJECTED, ref. …` llegaba al estudiante.
- **Arreglo:** el archivo debe abrirse y no estar vacío; la revisión compara con lo pedido (`matches`); hasta 3 pinturas; otra escena o un cuerpo deforme no se publican. Un texto rechazado no se reenvía. Si falla: foto de archivo solo si muestra lo mismo; si no, se explica con palabras. Si nadie revisó la imagen, el tutor recibe orden de no describir detalles.
- **Pruebas:** F1, F2 (unidad); `imagen=falla` (navegador).
- **Límite:** la revisión visual funciona solo en cuentas de prueba adultas con Gemini gratuito. Para los demás hay validación técnica, no semántica. Una imagen con garabatos leves se publica si los tres intentos los tienen.

### F-13 · Enseñanza
- **Arreglo:** recorrido qué → cómo → por qué → relaciones → evidencia → aplicación → Saber 11 en la instrucción; el programa exige 5 frases entre dos preguntas propias del tutor (no toca respuestas ni preguntas Saber 11). Los tutores dicen su nombre al relevarse.
- **Límite:** el efecto en la calidad de la clase necesita el modelo real.

## Reanudación de sesiones de Live

Cada frase usa su propia sesión con un token de un solo uso (60 s para abrir). No se guarda un `handle`: reanudar traería de vuelta una frase que la clase ya sabe continuar por texto. La recuperación conserva concepto, pregunta, respuesta, pizarra y lo último oído.

## Los 30 escenarios

| Escenario | Prueba |
|---|---|
| Imagen correcta · alternativa | Navegador (tarjeta de prueba) · Unidad F2 |
| 3030 · tiempo agotado · imagen inválida | Unidad (F1 y pruebas previas del canal); **sin proveedor real** |
| Pregunta incompleta · completa | Unidad E1, E2 y navegador |
| Audio sin fragmentos · interrumpido · retomado | Unidad C2, C4, C5 y Live simulado |
| Sesión de Live cortada · recuperada | Unidad C6 y Live simulado |
| Token vencido · 401 permanente | Unidad A2, A4 y navegador |
| Recuperar contexto · reconectar a media clase | Unidad D2 y navegador (`fallos=2`) |
| Supabase inalcanzable | Unidad A1 y servidor |
| RLS negado | Unidad B2 |
| Persistencia correcta | Copia del navegador (pruebas previas); **cuenta sin probar: falta la tabla** |
| Respondida · correcta · incorrecta | Unidad E3; incorrecta en navegador |
| Frase repetida · frase con datos distintos | Unidad G1 |
| Mitosis cambia de fase · célula vegetal | Unidad D4 y navegador |
| Chat durante el karaoke · corte a media palabra · continuar | Navegador y Live simulado |
| Cambio de tamaño o giro | Navegador, 390×844 ↔ 844×390, sin solapes |

## Lo que tiene que hacer una persona

1. Aplicar `supabase/migrations/20261227210000_omegax_student_state.sql` en Supabase. No borra ni cambia datos existentes; crea una tabla nueva con RLS.
2. Dar una clase con las claves reales y mirar en la consola las líneas `[OmegaX Voice]` y `[OmegaX Question]`.

---

# Segunda ronda (31 dic 2026): enseñar primero, comprobar después, evaluar al final

## Causas encontradas

| Lo que se veía | Causa en el código | Corrección |
| --- | --- | --- |
| Pregunta tipo Saber 11 a los 30 segundos | Cinco sitios distintos podían ordenar una pregunta (el diagnóstico inicial, el director, la calibración, el formato y el prompt) y nada en el programa la frenaba | `omegax-class-path.ts`: la etapa sale de lo que **se ha oído y escrito**. Una puerta en el servidor, otra al leer el flujo y otra al mostrar la pregunta |
| «Guerra Mundial Z» daba una clase de instituciones | La palabra «guerra» activaba la vía de historia | `omegax-topic-intent.ts`: tema exacto, ficción separada de realidad, cuatro objetivos propios |
| Ilustración que no correspondía | Se aceptaba cualquier escena que pidiera el modelo | Una escena por idea. La que no muestra la idea se cambia o no se pide |
| La pregunta desaparecía | Una pregunta nueva archivaba la que esperaba; la reconexión la retiraba; se quitaba antes de oír la corrección | `omegax-question-life.ts` y el registro: una visible no se retira hasta responder y corregir |
| La pregunta existía pero no se veía | Tras girar o recargar, la cámara iba a otra columna. En pantallas bajas la pizarra no se podía deslizar hacia abajo | `classHome`/`goHome`. La pregunta toma todo el ancho y, si aun así no cabe, la pizarra se desliza |
| «Porque… no muestre síntomas» repetía la pregunta | «Porque» se leía como duda y «muestre» como petición de dibujo | `omegax-student-intent.ts` sabe que hay una pregunta esperando |
| La clave podía escaparse | El filtro no veía «**La** respuesta correcta es la B» con mayúscula | Corregido, también en las notas escritas |
| Fondo claro bajo el subtítulo | La cápsula blanca es de una versión anterior (`05fb823d2`). Quedaba otra, crema al 94 %, en el aviso de error del mismo bloque | Sin fondo en ninguna capa |

## Qué se comprobó y con qué

**Simulado:** el profesor es un guion que se porta mal a propósito (`/dev/omegax-board?scenario=gmz`), la voz es sintética y el servidor de Live es falso.
**Real:** el navegador (Chrome), el motor de la clase, la pizarra, el SDK de Live y su reproductor.

| Prueba en pantalla | Resultado |
| --- | --- |
| Mismo guion, código anterior (`9debfce42`) | Pregunta sobre «Crisis sistémica» a los 25 s, sin explicación |
| Mismo guion, código nuevo | Primera pregunta básica hacia los 85 s, sobre lo explicado; Saber 11 tras los cuatro objetivos y la comprobación general |
| Respuesta equivocada | Explica con otra analogía y vuelve a preguntar |
| Saber 11 con chat, giro y una duda | Sigue visible en portátil, tableta y móvil |
| Recarga con la pregunta esperando | Sigue visible (tableta y móvil horizontal) |
| Saber 11 incompleta | No se muestra; se pide de nuevo |
| Clave que no coincide al resolverla aparte | No se muestra; la clase cierra sin ella |
| Subtítulo: todas las capas y pseudoelementos, hablando, con chat, escribiendo, enviando y con micrófono | Transparente; diferencia de color con la pizarra de 0 a 1 sobre 255; misma posición |

**No probado:** Gemini Live real, el modelo real y la generación real de imágenes (no hay claves ni salida de red aquí). Las escenas de Guerra Mundial Z están preparadas, pero ninguna se ha generado. La migración `20261227210000_omegax_student_state.sql` sigue sin aplicarse.
