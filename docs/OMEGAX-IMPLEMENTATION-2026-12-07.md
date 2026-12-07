# OmegaX — implementación y endurecimiento técnico

**Fecha:** 2026-12-07  
**Rama de trabajo:** `feat/founder-intro`  
**Repositorio:** `PeakScore777/PeakScore`  
**Alcance:** primera tanda de correcciones derivadas de la auditoría técnica y de la investigación pública de Studdy, Knowunity y Studocu.

> Este documento es la bitácora de implementación. Diferencia código modificado, decisiones pendientes y validaciones realmente ejecutadas. No declara funcionalidad como terminada por el hecho de haber escrito su contrato.

## 1. Decisiones técnicas

1. **No reconstruir la pizarra.** Mantener `OrbyBoard.tsx`, `orby-board.ts` y los visuales SVG tipados existentes. La brecha principal es temporal y de orquestación de voz, no la falta de un renderer.
2. **No habilitar Gemini API para el alumnado de PeakScore.** Las condiciones adicionales de Gemini API efectivas desde el 2026-03-23 exigen que el desarrollador tenga 18 años o más y prohíben integrar el servicio en aplicaciones dirigidas a menores o que probablemente sean usadas por menores. PeakScore está dirigido a estudiantes de décimo y undécimo. No se intenta sortear esta restricción con una casilla de edad, un alias de proveedor o una variable de entorno.
3. **No cambiar silenciosamente a servicios facturables.** Mantener los guards de cuota gratuita, el cierre ante cuota agotada y los límites por usuario. Ninguna caída debe activar una API de pago como fallback.
4. **Separar conversación natural de clasificación académica.** Risas, saludos, confirmaciones y respuestas breves son parte de una clase. La clasificación de alcance no debe interpretarlos como solicitudes ajenas al ICFES.
5. **Corregir el cálculo de reserva de Whisper.** La duración llega en segundos, mientras que la tarifa publicada está expresada por minuto; convertir unidades antes de reservar.
6. **No inventar sincronía fonética.** Las transcripciones parciales y los snapshots de pizarra no son timestamps palabra-a-palabra. Usar eventos reales de audio/segmento si el proveedor los expone; en otro caso etiquetar la coordinación como aproximada.

## 2. Estado inicial observado

- `LessonAITutor.tsx` concentra sesión, audio, mensajes, transcripciones, herramientas, pizarra y persistencia.
- `OrbyBoard.tsx` ya representa SVG progresivo, diagramas tipados, anotaciones y layouts espaciales.
- `orby-board-actions.ts` ya aplica secuencias, generaciones, IDs idempotentes y dependencias para acciones del tablero.
- La ruta Live ya usa `spokenCue` y el reloj de reproducción para revelar snapshots cuando se alcanza una frase; es coordinación aproximada por texto y ritmo de audio, no alineación fonética palabra-a-palabra.
- `realtime-session/route.ts` crea sesiones Gemini Live y tokens efímeros.
- `voice-speech/route.ts` tiene una ruta TTS de Gemini.
- `OmegaXFreeVoiceTurn.tsx` y `cloudflare-voice-turn/route.ts` implementan voz segmentada: grabación, STT, generación y reproducción mediante voz del navegador. Esto no equivale a una llamada de voz continua.
- `cloudflare-workers-ai.ts` reserva un máximo interno diario de 8.000 Neurons, pero el estimador Whisper divide por 60 una duración que ya está en segundos.
- `orby-request-filter.ts` ya permite saludos y confirmaciones, pero requiere pruebas explícitas de expresiones sociales/coloquiales y separación de intención.

## 3. Cambios de esta tanda

### 3.1 Conversación natural
- [x] Añadir un reconocimiento explícito y acotado de risas/interjecciones (por ejemplo, `jaja`, `jajaja bro`, `jeje`, `xd`, `lol`).
- [x] Evitar búsquedas de conocimiento académico para una interjección pura; conservar el contexto de clase y permitir la respuesta conversacional.
- [x] Añadir regresiones para interjecciones y mantener las pruebas existentes de confirmaciones/alcance.

### 3.2 Reserva de cuota
- [x] Corregir la estimación Whisper de segundos a minutos.
- [x] Añadir una prueba que impida reintroducir la conversión incorrecta.
- [ ] Mantener la reserva conservadora y el rechazo cerrado si la reserva Supabase no está disponible.

### 3.3 Elegibilidad de proveedor
- [x] Bloquear las rutas de Gemini Live y Gemini TTS usadas por la experiencia estudiantil.
- [x] Devolver un error explícito y accionable; esas rutas se cierran antes de solicitar micrófono o enviar contenido a Google.
- [x] Mantener Cloudflare como candidato de voz alternativo sin habilitarlo como sustituto hasta verificar modelos, cuota, calidad de español y streaming real.

## 4. Arquitectura objetivo de voz + pizarra

La implementación objetivo se entrega en fases compatibles con el código existente:

1. **Plan pedagógico:** detectar área, tema, objetivo, nivel aproximado y estado de comprensión.
2. **Guion segmentado:** producir segmentos con texto hablado, subtítulo y acciones de tablero relacionadas.
3. **Validación:** sanitizar acciones, verificar IDs, orden, generación y coherencia entre texto y visuales.
4. **Audio:** emitir fragmentos reproducibles y mantener un reloj de reproducción monotónico en el cliente.
5. **Pizarra:** ejecutar acciones SVG en el orden validado; sincronizar con timestamps/segmentos reales cuando existan.
6. **Interrupción:** cancelar audio y acciones pendientes de la generación anterior, conservar el tablero confirmado y atender la nueva intervención.
7. **Persistencia:** guardar el turno y el checkpoint visual idempotentemente en Supabase.

Contrato de evento propuesto (aún no implementado en esta tanda):

```ts
type LessonSegment = {
  id: string;
  order: number;
  spokenText: string;
  captionText: string;
  boardActions: BoardAction[];
  turnGeneration: number;
};

type BoardAction = {
  id: string;
  sequence: number;
  generation: number;
  operation: "write" | "draw" | "highlight" | "circle" | "underline" | "focus" | "clear-focus";
  targetId?: string;
  payload: Record<string, unknown>;
  audioSegmentId?: string;
  audioOffsetMs?: number; // Solo si el proveedor entrega alineación fiable.
};
```

No inferir `audioOffsetMs` a partir de una transcripción sin metadatos de audio. En ausencia de alineación, coordinar por eventos/segmentos confirmados y describir la experiencia como sincronización aproximada.

## 5. Proveedor alternativo y presupuesto gratuito

Cloudflare Workers AI publica una asignación de 10.000 Neurons por día en Free. La tabla de precios consultada publica, entre otros, Whisper Large v3 Turbo a 46,63 Neurons/minuto, Deepgram Flux STT por WebSocket a 700 Neurons/minuto y Deepgram Aura-1 TTS a 1.363,64 Neurons/1.000 caracteres. La cuota compartida debe cubrir STT, LLM, TTS, embeddings e imágenes; no se puede asumir que una clase larga cabe gratuitamente sin medir.

El proyecto debe seguir reservando presupuesto antes de cada inferencia y detener la sesión antes de superar su tope interno. Se debe verificar en la cuenta Cloudflare que el modelo y la ruta concreta están disponibles bajo Workers Free antes de habilitarlos.

## 6. Investigación pública de referencia

- [Studdy — AI Whiteboard Tutor](https://studdyai.com/): producto público de tutoría con pizarra y explicaciones paso a paso. Su web no acredita de forma suficiente qué proveedor TTS ni qué motor interno de animación utiliza.
- [Google Cloud — Knowunity case study](https://cloud.google.com/customers/knowunity): describe el uso de RAG y la experimentación/prototipado con Gemini Live y visualizaciones sobre una pizarra virtual. No debe interpretarse como prueba de que esa experiencia esté desplegada para todos sus usuarios.
- [Studocu](https://www.studocu.com/): su oferta pública de IA se centra en transformar materiales de estudio en recursos como resúmenes y cuestionarios; no se encontró evidencia verificable de sincronización de pizarra hablada equivalente a Studdy.
- [Gemini API Additional Terms](https://aistudio.google.com/docs/terms): condiciones vigentes desde 2026-03-23, incluida la restricción de edad y el uso en aplicaciones probablemente accesibles por menores.
- [Gemini Live API](https://ai.google.dev/gemini-api/docs/live): documentación de audio en tiempo real, interrupciones, transcripciones y llamadas a herramientas.
- [Cloudflare Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/): tarifa y asignación gratuita de Neurons.
- [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/): límites de Free y facturación por uso.

## 7. Plan de ejecución

### P0 — seguridad y acceso
- Cerrar rutas Gemini expuestas a estudiantes.
- Verificar que la UI degrade con honestidad y no pida permiso de micrófono antes de confirmar que el proveedor está disponible.

### P1 — filtros y consumo
- Distinguir interjecciones sociales de preguntas académicas.
- Preservar el tema activo en confirmaciones y seguimientos.
- Corregir el presupuesto Whisper y añadir tests de regresión.

### P1 — voz y sincronización
- Comparar Cloudflare Whisper por turnos, Flux STT streaming y Aura TTS con mediciones reales de español colombiano.
- Confirmar disponibilidad gratuita de streaming y restricciones de infraestructura antes de seleccionar arquitectura.
- Diseñar la capa de segmentos/eventos sobre el renderer SVG existente.

### P2 — calidad pedagógica
- Seleccionar método de enseñanza según el estado de aprendizaje y las estrategias ya utilizadas.
- Alternar analogías, explicación paso a paso, dibujo, método socrático y práctica tipo ICFES.
- Mantener una sola fuente de verdad para narración, subtítulos y contenido escrito de la pizarra.

### P2 — validación de salida
- Node tests, TypeScript, ESLint y build.
- Pruebas manuales de micrófono, interrupciones, continuidad, cuota agotada y persistencia.
- Pruebas de las cinco áreas Saber 11 y de pantallas móviles/tablets.

## 8. Criterios de aceptación

- [ ] Un estudiante puede saludar, reírse, confirmar, responder brevemente y pedir otra explicación sin recibir un rechazo de alcance.
- [ ] Las solicitudes explícitamente ajenas al ICFES siguen bloqueadas.
- [ ] Las rutas Gemini no emiten sesiones, TTS ni tokens al alumnado de PeakScore.
- [ ] La reserva Whisper usa segundos/minutos correctamente.
- [ ] El audio y el tablero nunca mezclan generaciones al interrumpir.
- [ ] El tablero conserva el contenido ya confirmado y añade etapas progresivas.
- [ ] Ningún timestamp de voz se inventa a partir de texto.
- [ ] La cuota gratuita no activa facturación o fallback pagado.
- [ ] La clase se valida con el micrófono real y se guarda sin turnos duplicados.

## 9. Validación y cambios realizados

### Código implementado en esta tanda
- `isOrbySocialInterjection()` reconoce risas/interjecciones cortas y permite el turno sin activar recuperación académica.
- La estimación de Whisper ahora convierte segundos a minutos: `durationSeconds / 60 * 46.63`, manteniendo el margen conservador de 1,5.
- `GEMINI_API_STUDENT_AUDIENCE_BLOCK` y `shouldBlockGeminiApiForStudentAudience()` cierran las rutas de sesión Live y TTS. La restricción no se puede sobreescribir con variables de entorno.
- El matcher de `spokenCue` se extrajo a `orby-subtitle-timing.ts` para probar coincidencia de frase, normalización de tildes/puntuación y ausencia de coincidencia.
- La escritura del título se ajustó de 112 ms a 78 ms por carácter, con presupuesto base de 520–1.500 ms y resaltado de 360 ms; se conservan pausas extra por espacios y puntuación. Es un ajuste de velocidad; requiere QA visual para comprobar que no parezca un efecto de tipeo.
- Se añadieron regresiones para risas, estimación de Neurons, rutas Gemini y búsqueda de spokenCue.

### Pruebas
- Las pruebas se añadieron al conjunto `npm run test:orby`.
- No se ejecutó localmente `npm test`, TypeScript, ESLint ni build desde este entorno.
- La primera ejecución de CI detectó que dos contratos estáticos todavía esperaban la velocidad anterior del título (112 ms/1.850 ms/420 ms); se actualizaron para validar el nuevo presupuesto (78 ms/1.500 ms/360 ms) sin quitar las comprobaciones de pausa ni del lápiz.
- GitHub Actions se dispara automáticamente por los commits de esta rama. El resultado final debe asociarse al último SHA, no a ejecuciones canceladas de commits anteriores.

- Fecha de inicio: 2026-12-07.
- Rama objetivo: `feat/founder-intro`.
- `main`: sin cambios.
- Deploy: no ejecutado.
- Estado actual: cambios aplicados en la rama; validación automatizada pendiente de confirmar sobre el SHA final.


## 10. Corrección del arranque de clase y recarga — 2026-12-07

### Diagnóstico confirmado en el código
- El fallback de importación dinámica y `app/orby/loading.tsx` renderizaban `OmegaXWorkspaceSkeleton`, una pantalla de reserva diferente de la interfaz de OmegaX.
- `beginWorkspaceClass()` iniciaba `toggleVoiceMode()`; ese flujo cambiaba del inicio al aula antes de que `/api/orby/realtime-session` confirmara el proveedor. La ruta devuelve 403 para el público estudiantil por la restricción documentada de Gemini API; el aula quedaba montada con el título, pero sin explicación ni tablero.
- El título tenía un resaltado en la zona inferior del renglón, de modo que parecía un subrayado y no una pasada de marcador sobre el cuerpo de las letras.

### Cambios de esta tanda
- [x] Eliminar el skeleton genérico del render provisional durante F5; los fallbacks de ruta e importación dinámica no sustituyen la pantalla por otra interfaz.
- [x] Mantener el inicio visible y mostrar el estado de preparación mientras `/api/lesson-tutor` genera la primera explicación y la pizarra.
- [x] Abrir el aula solo después de recibir contenido del tutor. Si falla la generación Cloudflare o su reserva de cuota gratuita, permanecer en el inicio con un error explícito; no dejar una clase vacía.
- [x] Usar la voz integrada del navegador para leer localmente la explicación de Cloudflare. El micrófono de seguimiento usa la ruta existente de transcripción Cloudflare cuando está configurada y dentro del presupuesto gratuito.
- [x] Mantener clara la diferencia: es una clase por turnos con voz local del dispositivo, no una llamada dúplex de baja latencia como Gemini Live. No se reactivó Gemini ni se añadió un proveedor pagado.
- [x] Retrasar un poco la escritura del título (100 ms por carácter, máximo base de 2.100 ms) y mover la pasada amarilla al centro del texto, con la tinta por encima del resaltado.
- [x] Añadir contratos de regresión para el fallback de recarga, el orden de preparación y la posición del marcador.

### Limitaciones y validación pendiente
- La ruta de texto sigue dependiendo de que Cloudflare Workers AI esté configurado y de que la reserva de Neurons en Supabase esté disponible. Si no lo está, el inicio conserva la pantalla y muestra el fallo, sin cambiar a facturación.
- La síntesis de voz es la voz que el navegador/sistema operativo tenga instalada. No equivale a una voz de tutor Live con interrupción dúplex.
- La voz entrante por micrófono depende de la ruta Whisper gratuita y de su presupuesto; el estudiante también puede continuar por escrito.
- Aún falta probar en navegador real el tiempo de generación, el comportamiento de las voces disponibles, la animación de la pizarra y el recorrido de una clase completa en PC/tablet/móvil.
- No declarar como cumplida la meta de 2,5 segundos sin mediciones de Preview y una muestra real de clases.


### Refuerzo de la primera pizarra
- [x] La petición de apertura se identifica explícitamente y el servidor exige un `board` estructurado y válido; no acepta `board: null`.
- [x] El prompt de apertura exige bloques breves, un visual tipado pertinente y layout 16:9. Las peticiones de seguimiento conservan la opción de omitir visuales si no aportan valor.
- [x] El cliente comprueba además que el primer turno contenga tablero antes de abrir el aula o iniciar la locución. Si falta, permanece en la pantalla de preparación y muestra un error específico; no vuelve a mostrar el título solitario.


## 11. Resultado de validación automatizada — 2026-12-07

**SHA validado:** `7646201f5adebff185277c9abd5c425bd86b7175`

- [x] `npm run test:orby`: 386 pruebas aprobadas, 0 fallidas.
- [x] TypeScript (`npx tsc --noEmit`): aprobado.
- [x] ESLint específico de Meetings: aprobado.
- [x] Build de producción de Next.js: compiló correctamente, terminó TypeScript, generó las 85 páginas estáticas y finalizó la optimización.
- [x] Escaneos de seguridad y CodeQL: aprobados.
- [ ] El workflow general de GitHub Actions no quedó verde. Fallaron contratos fuera de OmegaX en Meetings, Miguel, Archivo Oculto, Comunidad y Rafael/KÉRUV, además del ESLint global del repositorio.
- [ ] El ESLint global informó errores en archivos de Comunidad y en el contrato `tests/community-discord-layout-contract.test.mjs`. En `LessonAITutor.tsx` solo encontró el import sin uso `splitOrbySubtitleSegments`; se retiró en este commit de limpieza. No se cambió el código de las áreas ajenas para no ampliar el alcance.
- [ ] Sigue pendiente QA manual en Vercel Preview: F5, clase completa, micrófono y pruebas en PC/tablet/móvil. No se ha medido aún el objetivo de 2,5 segundos ni se afirma que la locución del navegador sea equivalente a voz Live.
- [ ] No se ejecutó deploy ni se modificó `main`; los cambios permanecen en `feat/founder-intro`.

## 10. Ilustraciones estilo Studdy (tanda 2)

**Diagnóstico.** El prompt de imagen era un bloque de ~2.000 caracteres en español con estilo de instrucción de chat ("Eres el generador…", listas de prohibiciones) y se truncaba a 1.800. FLUX no es un modelo de chat: diluía el sujeto real, ignoraba las negaciones y tendía a pintar pseudo-texto. Además, la ruta por turnos (la única activa para estudiantes mientras Gemini Live está bloqueado) no podía pedir imágenes: dependía de que Gemma dibujara `vector-illustration` a mano con círculos y paths.

**Cambios.**
- `lib/ai/orby-illustration.ts`: pipeline en dos etapas. Gemma (Workers Free, mismo presupuesto de Neurons) escribe un brief JSON con escena concreta en inglés y hasta 6 partes con región y etiqueta en español. El modelo de imagen recibe solo un prompt corto en inglés con estilo fijo de cuaderno ilustrado (tinta + acuarela pastel, fondo blanco cálido, márgenes laterales libres). Fallback determinista sin etiquetas si el brief falla; la cuota agotada sigue cortando sin proveedor de pago.
- Visual `image` acepta `labels: [{text, region}]`; `OrbyBoard` pinta la imagen de izquierda a derecha y escribe las etiquetas a mano con flechas hacia su región, como Studdy. El texto nunca se hornea en los píxeles.
- Nuevo visual `illustration-request` para la ruta por turnos: el modelo reserva un hueco en el layout, el cliente genera la imagen en paralelo a la voz y la sustituye en el mismo índice. En el historial, un hueco sin rellenar se muestra como nota manuscrita.
- Método de pizarra viva en el prompt por turnos: título-metáfora, "Concepto clave", ilustración real, etapas numeradas, "Truco" mnemotécnico, pregunta tipo Saber 11.
- La lógica de generar → comprimir → subir se extrajo a `components/aprender/orby-illustration-client.ts` y la comparten Live y la ruta por turnos.

**Pendiente de validar con credenciales reales:** calidad visual de FLUX.2 Klein 4B con el nuevo prompt, precisión de las regiones de las etiquetas (el brief fija la composición, pero el modelo de imagen puede desplazar partes) y consumo real de Neurons por imagen (brief ~120 + imagen ~180).
