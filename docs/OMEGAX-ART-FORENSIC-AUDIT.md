# OmegaX — auditoría forense del motor artístico (27-dic-2026)

Sin commit ni push. Lo que sigue distingue **verificado en código/navegador**, **verificado en documentación** y **no verificable aquí**.

## 1. Ruta real de una imagen generada

`acción image` → `startClassImage`/`prefetchClassImage` (OmegaXStuddyClass) → `createOrbyTeachingIllustration` (`orby-illustration-client.ts`) → `POST /api/orby/generate-image` → brief (modelo de texto, o escena+etiquetas que trae la clase) → `sanitizeOrbyIllustrationBrief` → `buildOrbyIllustrationPrompt(brief, "omegax-class")` (ahora con la **dirección de arte** de `omegax-art-direction.ts` + cláusula «sin texto») → `generateWithCloudflareImage(prompt, 4, {width:1024,height:768})` (`lib/ai/cloudflare-workers-ai.ts`).

| Pregunta | Respuesta (verificada en código) |
|---|---|
| Modelo | **FLUX.2 Klein 4B** (`@cf/black-forest-labs/flux-2-klein-4b`) por defecto; `CLOUDFLARE_IMAGE_MODEL` elige `schnell`, `klein4b` o `klein9b`. **No** es Schnell por defecto. |
| Parámetros | Klein: formulario multipart con `prompt`, `width`, `height`. Schnell: `prompt` + `steps` (4). |
| Resolución real | **Máximo 1024 px** por lado (el código fija 512–1024 de ancho y 384–1024 de alto); la clase pide 1024×768. Un PNG de 1024 px **no puede** llenar 1918 px sin verse blando. |
| Formato | La API devuelve base64; se entrega como `data:image/png`. El cliente usa el archivo tal cual (blob URL) o lo repinta en canvas si hay que quitar el fondo. No hay conversión WebP/AVIF. |
| Almacenamiento | Las clases usan `persist:false`: blob en el navegador, se revoca al salir. Solo las imágenes de Orby persistidas van al bucket `orby-images` (≤1 MB). |
| ¿Llega al tablero? | Sí, vía `OmegaXAnnotatedImage` (imagen + etiquetas SVG fuera). **Se sustituye** por arte pintado validado (células, neurona, mitocondria) o, si falla, por un esquema SVG o por la escena vectorial de historia (`fallback`). |
| Sin imagen | Línea «Sin ilustración — motivo» con reintento, o el fallback vectorial. |

**Causa real de los dibujos mediocres** (en código, sin credenciales no se puede medir la parte generativa): (1) el Bogotazo que se ve en el tablero **es la escena vectorial procedural** (`bogota-1948`, declarada `fallback`): rectángulos, siluetas repetidas y humo de óvalos; (2) el modelo generativo, cuando responde, está limitado a 1024 px y a un prompt genérico de «ilustración de libro»; (3) las gráficas matemáticas se reservaban en **una sola columna** (540 px a 1918).

## 2. Prueba real de generación — **no ejecutada**

Este entorno no tiene `CLOUDFLARE_ACCOUNT_ID` ni `CLOUDFLARE_API_TOKEN` (solo existe `.env.example`) y el proxy bloquea `api.cloudflare.com` (HTTP 403). **Bloqueo exacto:** faltan credenciales y salida de red a Cloudflare. No hay ninguna imagen FLUX generada en esta auditoría; las capturas del Bogotazo son el fallback vectorial y se presentan como tal.

Para ejecutarla en una máquina con acceso: definir las dos variables, `npm run dev`, abrir `/dev/omegax-board?scenario=G` con la ruta real o llamar a `POST /api/orby/generate-image` con `{mode:"scene", scene:"…"}`, guardar el `imageDataUrl` original y registrar `model`, `timings` y el tamaño real del PNG.

## 3. Modelos y costos (documentación de Cloudflare, consultada hoy)

- Cuota gratuita: **10 000 neuronas/día**, reinicio 00:00 UTC.
- FLUX.1 schnell: 4,80 neuronas por tile 512² + 9,60 por paso (≈58 neuronas por 1024×768 a 4 pasos ⇒ ~170 imágenes/día).
- FLUX.2 Klein 4B: **104,20 neuronas por MP** (mínimo 1 MP) ⇒ ~95 imágenes/día; el código reserva 180 por imagen (≈55/día, margen de seguridad).
- FLUX.2 Klein 9B: 1363,64 neuronas por primer MP ⇒ ~7 imágenes/día.
- FLUX.2 dev: 37,5 neuronas por tile de salida por paso.
- Referencias (pi-ai): los modelos FLUX.2 aceptan hasta **4 imágenes de referencia**; `width/height/seed/guidance`; `steps` solo en dev. La página **no declara** resolución máxima, calidad real ni licencia de uso comercial: eso exige leer los términos de Black Forest Labs. **No migré de modelo**: sin credenciales no hay forma de medir calidad real.
- No se usa ninguna API de pago: `PEAKSCORE_CLOUDFLARE_FREE_TIER_CONFIRMED` y el tope diario siguen vigentes.

## 4. Qué se cambió en esta ronda

1. `lib/ai/omegax-art-direction.ts`: **compilador de briefs** con los 17 campos y 8 plantillas (histórica, anatomía/biología, física experimental, química, ecosistemas, personajes/situaciones, geografía, inglés contextual). Conectado a `buildOmegaXClassPrompt` (cláusula `Direction:`). Política de retratos: sin referencia documentada **no hay retrato**. Toda escena histórica lleva «Reconstrucción ilustrativa».
2. Bogotazo: se **eliminó el marco gris del retrato de Gaitán** (capa, ancla y etiqueta). Sigue siendo el fallback vectorial y así está declarado; **no se hizo un nuevo raster** (no hay generador ni ilustrador disponible aquí).
3. Layout medido con `getBoundingClientRect`: la gráfica pasó de 540×405 (11 % de la pantalla) a una losa de dos zonas con gráfica efectiva ≈681×511 px a 1918×1032; a 1366×768 queda en el máximo de la página.
4. `lib/ai/omegax-art-review.ts` + `scripts/art/measure-files.mjs`: revisión **técnica** (registro, licencia, resolución fuente ≥1600, primera carga ≤250 KB, transparencia real de capas, recortes rectangulares rechazados) y revisión **visual humana** (10 criterios, revisor con nombre y ≥2 tamaños vistos). Nada marca `expert:true`; un `fallback` nunca se presenta como arte final.
5. Estándar de resolución: fuente ≥1600 px; 640/1280/1920/2560 son variantes de distribución, nunca reescalado; un PNG de 1024 px de FLUX se considera **boceto de 1 MP**, no arte de pantalla completa. Pendiente (requiere generación real): generación por partes sin costuras.

## 5. Medidas reales (CDP, `getBoundingClientRect`)

| Escenario | Viewport | Antes | Después |
|---|---|---|---|
| Gráfica x²−4 y 2x+1 | 1918×1032 | svg 540×405 (11 %) | svg 1196×511, gráfica ≈681×511 (31 % del área de svg) |
| Gráfica | 1366×768 | 540×348 | 1270×430 (en página nueva) |
| Gráfica | 820×1180 | — | 772×579 |
| Gráfica | 390×844 | — | 351×253 (los números del eje siguen pequeños) |
| Lectura Crítica (cita) | 1918 y 1366 | columna 570 px, texto 18–24 px, **íntegro** | sin cambios; el texto no se reduce |

Límites que siguen abiertos: Lectura Crítica no tiene anotaciones al margen ni esquema de argumento maquetado; la gráfica sigue siendo 4:3 y deja espacio libre al lado.

## 6. Ronda «Cinematic Visual Quality 3.0» (27-dic, tarde)

Hecho: (a) una escena histórica **ya no cae a la receta vectorial**: si falla, se muestra «la escena histórica no está disponible ahora…» y sigue la explicación escrita; una acción `science history` del modelo se convierte en petición de imagen; (b) el generador acepta el rango documentado **256–1920 px** (changelog de Cloudflare del 15-ene-2026) y las escenas principales de historia/ecosistemas piden 1920×1440 (4:3: el componente de anotaciones tiene caja 4:3; un panorama 16:9 exige reescribirlo antes); estimación de neuronas con redondeo hacia arriba (4B: 105 a 1024×768, 313 a 1920×1440; 9B: 1364 a 1024×768); (c) puerta técnica: un PNG menor al 90 % de lo pedido se rechaza; (d) referencias con propósito (`omegax-art-references.ts`, hasta 4, <512 px, licencia y procedencia validadas), registro **vacío**: no hay referencias con licencia revisada y el sandbox no puede descargarlas; (e) gráficas: vértice, raíces, intersecciones y corte con y se calculan desde las fórmulas (`omegax-plot-analysis.ts`).
No hecho: ninguna imagen generada ni probada (sin credenciales), consistencia por referencias **sin probar**, capas animadas reales del Bogotazo, panorama 16:9, comparación medida de Klein 4B/9B/dev, revisión visual humana.
