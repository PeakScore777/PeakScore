# Auditoría de costos del motor OmegaX (clase Studdy)

Fecha: 2026-12-07 · Rama: `feat/founder-intro` · Estado: **diagnóstico y plan, sin implementar**

Esta auditoría responde a la Fase 1–7 solicitadas. Las cifras de arquitectura salen de leer el
código de esta rama; los precios salen de las páginas oficiales consultadas hoy. Donde no pude
medir en ejecución real (no tengo claves ni red hacia los proveedores desde el entorno de
trabajo), lo digo explícitamente y marco el dato como **supuesto**.

---

## 1. Mapa de la arquitectura actual

```
Lobby (LessonAITutor.tsx)
  └─ beginWorkspaceClass()
       ├─ POST /api/orby/class-title        → Gemini 3.5-flash-lite → (fallback) Cloudflare → (fallback) título local
       ├─ GET  /api/orby/studdy-stream      → sonda de disponibilidad
       └─ monta <OmegaXStuddyClass>
            ├─ POST /api/orby/studdy-stream  (1 por bloque de clase y 1 por interrupción)
            │     → Gemini (cadena de modelos) → (fallback) Cloudflare Gemma
            │     → responde NDJSON: say | write | circle | highlight | image | diagram | ask | newcol
            ├─ POST /api/orby/class-voice    (token efímero de Gemini Live)
            ├─ WSS  Gemini Live              (audio de cada frase)
            ├─ POST /api/orby/voice-speech   (Gemini TTS, solo si Live falla)
            └─ POST /api/orby/generate-image → Cloudflare FLUX (presupuesto de neuronas)
```

Contabilidad existente: una sola tabla, `orby_cloudflare_neuron_budget(budget_date,
neurons_reserved)`, con la función `orby_reserve_cloudflare_neuron_budget`. Reserva antes de
inferir y **falla cerrado**. No distingue estudiante, clase, función, modelo ni consumo real.

---

## 2. Tabla de llamadas por clase

Supuestos explícitos: un bloque ≈ 40–80 s de voz hablada ⇒ **≈ 1 bloque por minuto**; 5 frases
(`say`) por bloque; el estudiante interrumpe ≈ 1 vez cada 4 minutos.

| Momento | Endpoint | Proveedor | Llamadas en 10 min | 30 min | 60 min |
|---|---|---|---|---|---|
| Título | `/api/orby/class-title` | Gemini (+CF fallback) | 1 | 1 | 1 |
| Sonda | `GET /studdy-stream` | — | 1 | 1 | 1 |
| Bloques | `/studdy-stream` | Gemini | 10 | 30 | 60 |
| Interrupciones | `/studdy-stream` | Gemini | 2 | 7 | 15 |
| Token de voz | `/api/orby/class-voice` | Gemini | ~52 | ~155 | ~310 |
| Audio por frase | WSS Live | Gemini | ~50 | ~150 | ~300 |
| TTS de respaldo | `/api/orby/voice-speech` | Gemini | variable | variable | variable |
| **Imágenes** | `/api/orby/generate-image` | **Cloudflare FLUX** | **≤5** | **≤15** | **≤30** |
| Diagramas | — (SVG en el navegador) | ninguno | 5 | 15 | 30 |
| Transcripción | Web Speech API (navegador) | ninguno | 0 | 0 | 0 |
| Embeddings / documentos | no se usan en esta clase | — | 0 | 0 | 0 |

Observación importante: el recuento de `class-voice` (≈ 310 en una hora) es alto **por un cambio
que introduje hoy**: una sesión Live nueva por frase, para cortar un defecto en el que el audio de
una frase se mezclaba con la siguiente. Es correcto en calidad pero es derroche de sesiones, y
debe revertirse a una sesión por bloque en cuanto se confirme la causa raíz (punto 11.6).

---

## 3. Principales desperdicios de tokens

Medido sobre el código actual:

| Fuente | Tamaño | Se reenvía |
|---|---|---|
| `OMEGAX_STREAM_SYSTEM_PROMPT` | **10 598 caracteres ≈ 2 950 tokens** | en **cada** bloque |
| Transcripción | hasta **6 000 caracteres ≈ 1 670 tokens** | en cada bloque |
| Resumen de pizarra (últimos 40 elementos) | hasta **3 000 caracteres ≈ 830 tokens** | en cada bloque, completo |
| Instrucción + sección + tema | ≈ 600–1 900 caracteres | en cada bloque |
| **Entrada total por bloque (régimen)** | **≈ 5 700 tokens** | |
| Salida por bloque (`maxOutputTokens: 2 400`) | ≈ 400–700 tokens reales | |

Desperdicios concretos:

1. **El prompt fijo se paga 60 veces en una clase de una hora** (≈ 177 000 tokens de entrada solo
   de instrucciones). Es el candidato número uno para *prompt caching*.
2. **El prefijo no es estable**: `openingVariant` y la sección se insertan antes del contexto, y el
   orden actual pone el tema y la transcripción antes de la instrucción. Para que un caché de
   prefijo funcione, todo lo estático debe ir primero y byte a byte igual.
3. **La pizarra se reenvía entera** en cada bloque aunque solo hayan cambiado 3 o 4 elementos.
4. **La transcripción es texto crudo**, no un resumen; crece hasta el tope y luego se trunca por el
   principio, que es justo donde está el plan de la clase.
5. `maxOutputTokens: 2 400` es 3–4 veces lo que un bloque usa de verdad. No se paga lo no generado,
   pero impide detectar bucles y encarece los reintentos.

---

## 4. Principales desperdicios en imágenes

Este es el problema económico grave y el más fácil de arreglar.

1. **No existe caché de ilustraciones.** Revisado `app/api/orby/generate-image/route.ts`: no hay
   clave determinista, ni búsqueda previa, ni almacenamiento. Cada clase genera sus imágenes desde
   cero. Si 2 000 estudiantes ven mitosis, son 2 000 generaciones de la misma lámina.
2. **No hay deduplicación de solicitudes concurrentes.** Dos pestañas del mismo estudiante, o dos
   estudiantes a la vez, generan dos veces.
3. **Las imágenes no se persisten.** Se entregan como `URL.createObjectURL` y mueren al recargar;
   volver a la clase vuelve a pagar.
4. **La política "una imagen cada dos bloques" es por bloque, no por presupuesto**: en una hora son
   hasta 30 imágenes = **5 400 neuronas**, el 54 % de la asignación diaria gratuita (10 000) para un
   solo estudiante-hora. Eso es exactamente lo que agotó la cuota hoy.
5. **Competencia por la misma bolsa.** Hasta hoy el texto de respaldo en Cloudflare consumía del
   mismo presupuesto que los dibujos; ya lo separé (techo de 6 000 para texto, 2 000 reservadas
   para imágenes), pero sigue siendo una bolsa única para toda la plataforma, no por estudiante.

---

## 5. Problemas de la contabilidad de consumo

| Lo que hace hoy | Lo que falta |
|---|---|
| Reserva neuronas estimadas antes de inferir | No registra el consumo **real** devuelto por Cloudflare |
| Un contador global por día | Nada por estudiante, clase, función, modelo ni mes |
| Cuenta solo Cloudflare | Gemini (texto, Live, TTS) no se contabiliza en absoluto |
| Falla cerrado al agotarse | No hay alertas ni umbrales intermedios |
| La reserva se mantiene si la petición falla | Correcto como principio, pero no distingue fallo **antes** de enviar (no facturable, debería liberarse) de fallo **después** con resultado ambiguo (facturable, debe conservarse) |

No hay forma hoy de responder "cuánto costó esta clase" ni "cuánto gasta este estudiante".

---

## 6. Precios vigentes (consultados hoy)

| Proveedor | Unidad | Precio | Fuente |
|---|---|---|---|
| Cloudflare Workers AI | 1 000 neuronas | **USD 0,011** | developers.cloudflare.com/workers-ai/platform/pricing |
| Cloudflare Workers AI | asignación gratuita | **10 000 neuronas/día**, reinicio 00:00 UTC | ídem |
| FLUX en este repo | 1 imagen (estimada) | 180 neuronas ≈ **USD 0,00198** | `cloudflare-workers-ai.ts` + precio anterior |
| Kimi K3.1 Pro | 1 M tokens | **USD 2,00 entrada / 10,00 salida**, caché 0,20 | platform.kimi.ai (vía resúmenes de precio) |
| Kimi K2.6 | 1 M tokens | ≈ **USD 0,95 entrada / 4,00 salida**, caché 0,15 | ídem |

Advertencias sobre Kimi, que el documento pedía verificar:

- **K2.6 y K2.7 Code dejaron de aceptar registros nuevos el 31 de octubre de 2026 y Moonshot planea
  retirar la serie K2 a finales de diciembre de 2026.** No se debe diseñar sobre K2.6.
- Kimi es un **modelo de lenguaje con visión**: entiende imágenes y puede escribir SVG o código.
  **No encontré un endpoint de generación de imágenes rasterizadas de Moonshot.** Para píxeles
  seguiría haciendo falta FLUX u otro motor de difusión. Son capacidades distintas, como señalaba
  el documento.
- Los precios de Kimi han variado mucho en 90 días (una fuente registra K3.1 Pro subiendo de 2,00 a
  4,00). Cualquier presupuesto debe recalcularse al contratar.

Nota: el nivel gratuito de Gemini que usamos hoy no tiene precio publicado aplicable porque no se
factura; por eso los escenarios de abajo usan tarifas tipo Kimi como representación del día en que
se pase a una API comercial.

---

## 7. Arquitectura optimizada propuesta

**Visual-first, image-API-last**, en cuatro capas:

**A. Motor visual nativo (coste cero).** Ya existe `Diagram` en `OmegaXStuddyClass.tsx`: cajas,
flechas, niveles, animación de trazo. Hoy lo subutiliza el prompt. Propongo ampliarlo a un conjunto
pequeño de *plantillas declarativas* que el modelo invoca por nombre y parámetros, no dibujando:

```json
{"a":"figure","kind":"cycle","title":"Mitosis","steps":["Profase","Metafase","Anafase","Telofase"]}
{"a":"figure","kind":"axes","fx":"sin(x)","from":0,"to":6.28}
{"a":"figure","kind":"timeline","events":[{"year":"1948","label":"Bogotazo"}]}
{"a":"figure","kind":"structure","parts":["Fosfato","Azúcar","Base"]}
{"a":"figure","kind":"compare","left":["Mitosis","2 células"],"right":["Meiosis","4 células"]}
```

Entre 8 y 12 plantillas (ciclo, flujo, ejes/función, línea de tiempo, estructura en capas, tabla
comparativa, diagrama de Venn, circuito, molécula simple, pirámide/escala) cubren la mayoría de lo
que hoy se pide a FLUX, cuestan **0 neuronas** y **0 tokens extra** (20–60 tokens de salida frente
a los 150–250 de un prompt de imagen). Reutilizar lo que hay: `OrbyBoard.tsx`,
`IllustrationImage`, `orby-live-tools.ts`. No crear otro sistema paralelo.

**B. Biblioteca académica compartida.** Tabla `orby_illustration_cache` con clave determinista:

```
sha256(concepto_normalizado | asignatura | tipo | estilo_v | plantilla_v | resolución | modelo)
```

Flujo: buscar → si existe, devolver URL firmada de Supabase Storage (0 neuronas) → si no existe,
tomar un *lock* por esa clave (deduplica concurrentes) → generar una vez → guardar → servir. Solo
se comparten láminas académicas genéricas; jamás nada derivado de datos del estudiante.

**C. FLUX solo cuando aporta.** Presupuesto por clase: **1 imagen** por defecto, una segunda solo
con justificación pedagógica y presupuesto disponible. Sin imagen si una plantilla lo resuelve.

**D. Texto multimodelo por tarea.** Un enrutador (`lib/ai/omegax-router.ts`) que asigne:
bloque de enseñanza → modelo principal; respuestas cortas, saludos, "no sé", correcciones de una
línea → modelo económico; título → económico; nada → local cuando se puede resolver sin modelo.
Prefijo estático idéntico en todas las llamadas para activar caché de prompt.

---

## 8. Costos antes y después

Supuestos: clase de 60 min = 60 bloques + 15 interrupciones; entrada 5 700 tok/bloque, salida
600 tok/bloque; 30 imágenes; tarifas Kimi K3.1 Pro (2,00 / 10,00 / 0,20 caché) y Cloudflare
0,011 USD por 1 000 neuronas. **Son proyecciones, no mediciones.**

| Concepto | Hoy | Optimizado | Cómo |
|---|---|---|---|
| Entrada de texto | 428 000 tok = **USD 0,86** | 150 000 tok (90 000 en caché) = **USD 0,14** | caché de prefijo, prompt comprimido, pizarra por deltas, transcripción resumida |
| Salida de texto | 45 000 tok = **USD 0,45** | 38 000 tok = **USD 0,38** | plantillas en vez de prompts de imagen |
| Imágenes | 30 × 0,00198 = **USD 0,059** | 0,3 × 0,00198 = **USD 0,0006** | 1 imagen por clase y 90 % de aciertos en caché |
| **Total por clase-hora** | **≈ USD 1,37** | **≈ USD 0,52** | **−62 %** |
| **Llamadas a FLUX por clase** | **30** | **0,3** | **−99 %** |

Escalabilidad (clases de una hora, mismas tarifas):

| Estudiantes | Clases c/u | Hoy | Optimizado |
|---|---|---|---|
| 100 | 1 | USD 137 | USD 52 |
| 1 000 | 1 | USD 1 370 | USD 520 |
| 10 000 | 5 | USD 68 500 | USD 26 000 |
| 100 000 | 10 | **USD 1 370 000** | **USD 520 000** |

Y el dato que importa para el plan gratuito actual: con 10 000 neuronas diarias y 180 por imagen,
hoy la plataforma entera soporta **55 imágenes al día**, es decir **menos de dos clases**. Con
caché compartida y una imagen por clase, las mismas neuronas dan para **cientos de clases diarias**,
porque la segunda clase sobre un tema ya no genera nada.

El objetivo de reducir un 80 % las llamadas innecesarias a generación de imágenes se alcanza —en
proyección— con las medidas A+B+C. **No lo presento como ahorro garantizado**: hay que medirlo con
el contador del punto 9 antes y después.

---

## 9. Riesgos de calidad y latencia

| Riesgo | Mitigación |
|---|---|
| Las plantillas SVG se ven pobres frente a una lámina FLUX | Diseñar las 10 plantillas con la misma calidad visual del tablero actual y revisarlas una por una antes de activar la política |
| La caché compartida devuelve una imagen que no encaja con el matiz de la clase | Clave por concepto y tipo, no por frase; si el concepto es demasiado específico, generar |
| Comprimir el prompt degrada la personalidad | Recortar solo repeticiones; conservar literal lo pedagógico y la personalidad; comparar 10 clases antes/después |
| La pizarra por deltas rompe la continuidad | Enviar siempre los ids vigentes aunque no el texto completo |
| El caché de prefijo obliga a un orden rígido | Separar en dos mensajes: estático (sistema) y dinámico (usuario) |
| Latencia de la búsqueda en caché | Es una consulta por clave primaria; ~20 ms frente a 3–8 s de FLUX |

---

## 10. Archivos que habría que modificar

1. `lib/ai/omegax-stream-protocol.ts` — acción `figure`, prompt comprimido, prefijo estable.
2. `components/aprender/OmegaXStuddyClass.tsx` — renderizador de plantillas, pizarra por deltas, presupuesto de imágenes por clase.
3. `components/aprender/OrbyBoard.tsx` — reutilizar y ampliar los componentes visuales.
4. `app/api/orby/studdy-stream/route.ts` — enrutador por tarea, caché de prefijo, contabilidad de tokens.
5. `app/api/orby/generate-image/route.ts` — clave determinista, búsqueda en caché, lock de concurrencia, persistencia.
6. `components/aprender/orby-illustration-client.ts` — consultar caché antes de pedir, no reintentar errores de cuota.
7. `lib/ai/cloudflare-workers-ai.ts` — registrar consumo real y conciliarlo con la reserva.
8. `lib/ai/orby-illustration.ts` — estilo y versión de plantilla en la clave.
9. **Nuevo** `lib/ai/omegax-router.ts` — asignación tarea → modelo.
10. **Nuevo** `lib/ai/omegax-usage.ts` — registro de uso por estudiante, clase, función, modelo.
11. **Nueva migración** — `orby_illustration_cache` y `orby_ai_usage` (con RLS).
12. `supabase/migrations/…neuron_budget.sql` — presupuestos por estudiante y por clase.
13. `scripts/omegax-doctor.mjs` — informar caché, presupuesto y consumo.
14. `tests/` — contratos nuevos (ver punto 12).

---

## 11. Orden de implementación por prioridad

1. **Caché compartida de ilustraciones + deduplicación + persistencia.** Mayor ahorro, riesgo
   pedagógico nulo.
2. **Presupuesto de imágenes por clase** (1 por defecto) y prohibición de reintentar errores de
   cuota, facturación o autenticación.
3. **Plantillas visuales nativas** (empezar por ciclo, flujo, estructura, línea de tiempo, ejes).
4. **Contabilidad real**: tabla de uso, consumo devuelto por el proveedor, presupuestos por
   estudiante, clase, día, mes, función, proveedor y modelo, con alertas.
5. **Reducción de tokens**: prefijo estable, caché de prompt, pizarra por deltas, resumen progresivo.
6. **Revisar la sesión Live por frase** (ver punto 2) una vez confirmada la causa del audio cruzado.
7. **Enrutador multimodelo**, ya con mediciones que justifiquen cada asignación.

---

## 12. Pruebas para demostrar que no se dañó la pedagogía

- **Contrato**: cada bloque sigue teniendo voz, teoría escrita, un apoyo visual y una pregunta.
- **Contrato**: ninguna imagen se solicita si una plantilla cubre el caso; nunca más de N por clase.
- **Caché**: la misma clave no genera dos veces; dos solicitudes concurrentes producen una sola
  generación.
- **Reintentos**: un 429 de cuota no produce una segunda llamada.
- **Tokens**: medir entrada y salida reales por bloque antes y después; el prefijo estático debe ser
  idéntico byte a byte entre llamadas.
- **Calidad A/B**: 10 clases de los mismos 10 temas, antes y después, revisadas con una rúbrica
  (precisión, orden, profundidad, utilidad de los apuntes, calidad del apoyo visual, variedad).
- **Latencia**: tiempo hasta la primera voz y entre bloques, antes y después.
- **Privacidad**: ninguna entrada de caché deriva de datos del estudiante.

---

## Apéndice. Cambios ya aplicados hoy (fuera de esta auditoría)

Son correcciones de fallos visibles que el usuario pidió directamente, no optimizaciones de costo:

- Separación del presupuesto: el texto de respaldo en Cloudflare ya no puede consumir las neuronas
  reservadas para los dibujos.
- Una petición cancelada por el estudiante ya no desactiva Gemini durante 5 minutos (eso estaba
  empujando toda la clase a Cloudflare y agotando la cuota diaria).
- Título de clase con una sola llamada rápida a un modelo, con tope de 2,2 s.
- Arco de clase en 9 secciones para que la explicación siga un orden.
- Diagramas nativos más grandes y legibles.
