# OmegaX Visual Engine 2.0 — auditoría, arquitectura y estado (27/12/2026)

## 1. Auditoría: por qué el resultado artístico sigue siendo insuficiente

| Causa | Evidencia en el código | Peso |
|---|---|---|
| **Ausencia de recursos completos** | Solo 6 piezas tienen arte real (`omegax-art.ts`): 4 adaptadas de SwissBioPics/Servier y 2 propias. Las otras ~25 recetas (`omegax-science-diagrams.ts`) son geometría procedural. | **Principal** |
| **El arte raster no está curado** | La ruta raster YA existe en producción: `image` → `/api/orby/generate-image` (Cloudflare FLUX, brief escrito por un modelo de texto, caché, etiquetas SVG encima). La calidad depende de un modelo de difusión y de un prompt, sin revisión por tema, sin capas ni variantes responsive. | **Principal** |
| **Escalado** | La clase pide 1024×768 (`class-1024x768`) y la muestra a ~1200 px o más en un tablero de 1918 px: se ve suave en pantallas grandes y de alta densidad. | Alto |
| **Mi error de la ronda anterior** | `enforceVisualPlan` convertía una `image` del Bogotazo en la escena vectorial propia. Es decir, el planificador sustituía justo el recurso que debía ser pintado. Corregido en esta ronda. | Alto (corregido) |
| Selección de modalidad | `chooseModality` es una lista de expresiones regulares con 7 modalidades; no decidía la **tecnología** (raster/SVG/híbrido/texto) ni la materia. | Medio |
| `scienceKindFor` incompleto | «estructura atómica» no reconocía la forma femenina «atómica» (solo «atómico/s»). Corregido. | Bajo |
| Rendimiento SVG | No es el cuello de botella: las piezas pintadas tienen 38–1363 nodos (célula animal 379, vegetal 986, neurona 1363); memoria JS medida 21–25 MB. | Descartado |
| Instrucciones del modelo | Ya exigen `image` para escenas reconocibles y prohíben sketch para multitudes/ciudades. No era la causa. | Descartado |

Hallazgo adicional al probar Lectura Crítica: una `write` de estilo `text` se **recorta a su primera oración** (`condenseBoardNote`). Un fragmento a analizar perdía su segunda oración. La directiva de recurso ahora pide `style "quote"` (no condensable) y palabras copiadas literalmente.

## 2. Arquitectura resultante

- **`lib/ai/omegax-resource-plan.ts`** decide la tecnología antes de dibujar: familia visual (las 9 modalidades de la fase 4), formato (`raster | svg | hybrid | text`) y motor (`runtime-image`, `painted-art`, `science-recipe`, `plot`, `incline`, `diagram`, `sketch`, `table`, `text-notes`). Viaja al modelo como directiva (`resourceDirective`) junto con la estrategia pedagógica existente. Reutiliza `planVisualStrategy`; no la reemplaza.
- **Escenas históricas**: siguen siendo imagen pintada con anotaciones vectoriales. La escena vectorial queda **solo como respaldo** (`enforceVisualPlan` devuelve `fallback`; la clase lo muestra si la imagen no se puede generar o no hay cuota).
- **`lib/ai/omegax-assets.ts`**: catálogo y compuerta de calidad. Cada activo declara id, materia, tema, tipo, formato, resolución, autor, fuente, licencia por activo, atribución, fecha, versión, descripción, componentes interactivos, **anclas normalizadas (0–1)**, estados de animación y revisión artística y científica (con `expert: false` mientras ningún docente la firme). Rechaza licencias desconocidas, falta de procedencia, anclas fuera de la imagen, activos de respaldo presentados como finales y rasters estirados, sin PNG de respaldo, de proporción distinta o menores de 1600 px.
- **Capa raster curada** (`lib/ai/omegax-raster-art.ts`, `components/aprender/OmegaXScienceDiagram.tsx`): un PNG/WebP por capas reemplaza el marcado vectorial de una clave existente conservando ids, etiquetas, anclas, regiones y capas, así que señalar, acercar y construir siguen funcionando. Elige la variante por ancho medido × densidad de píxeles (nunca una más pequeña de lo necesario ni estirada). Las capas transparentes se descargan **solo** cuando se señala una parte o se revela por capas; la escena completa se ve sola.
- **`scripts/art/build-raster.mjs`** (`npm run art:raster -- <id>`): desde `assets-source/omegax-art/<id>/scene.png` (+ `layers/*.png`, `layers.json`) genera WebP a 640/1280/1920/2560 (sin superar el original) y un PNG de respaldo, y reescribe el registro.
- **`lib/ai/omegax-coverage.ts`** + `scripts/art/coverage.mjs` → `docs/OMEGAX-COVERAGE-SABER11.md`: nivel real por tema (curada, calculada, diagrama, esquema, generada, texto, sin-recurso).

## 3. Lo que NO se pudo hacer (y por qué)

1. **No hay ilustración editorial del Bogotazo.** Con las restricciones (sin APIs de pago, red limitada a registros de paquetes y GitHub, sin Wikimedia) no existe aquí ningún medio honesto de producir una escena pintada con personas, tranvía, perspectiva y luz. La escena que se ve hoy en clase la pinta el modelo de difusión de producción (no probado aquí: sin credenciales) y, si falla, aparece la reconstrucción vectorial, declarada como `fallback` en el catálogo. La tubería para recibir el PNG curado está lista y probada; falta el archivo de un ilustrador.
2. **Gemini Live y la generación real de imágenes no se probaron.**
3. Sin validación de un docente de biología o historia (`expert: false` en todos los activos).
4. ADN y mitosis (salvo la metafase) siguen siendo esquemas procedurales; Inglés (escenas) depende de la imagen generada en clase; «prepositions» no tiene receta propia.

## 4. Mediciones (navegador headless, tablero 1918×1032)

Prueba de la tubería con un raster **de ensayo** (la escena vectorial rasterizada a 2560 px y recortada en 6 capas; no es arte nuevo y se retiró del repositorio):

| | vectorial | raster por capas |
|---|---|---|
| Nodos SVG del tablero completo | 460 | 86 |
| Descarga de la escena (DPR 1) | 0 (el marcado, 23 KB, va dentro del JS) | `scene-1280.webp` 34 KB |
| DPR 2 | — | `scene-2560.webp` 69 KB |
| Móvil 390 px, DPR 2 | — | variante 1280 (no 2560) |
| Capas | — | 5–18 KB cada una, solo tras señalar una parte |
| Memoria JS | 26 MB | 25 MB |

Límite del ensayo: los recortes de capa eran cajas rectangulares, por eso al atenuar las demás se veían los rectángulos. Las capas reales deben ser recortes con alfa.

## 5. Pruebas
`tests/omegax-visual-engine2.test.mjs` (14): compuerta de calidad, anclas normalizadas, rechazo de rasters estirados o sin respaldo, elección de variante, script de build (WebP + PNG, sin ampliar, capas con transparencia, rechazo de tamaños incorrectos), plan de recursos por materia, el Bogotazo conserva su `image` con respaldo, honestidad del inventario, fragmentos de lectura sin recortar.
