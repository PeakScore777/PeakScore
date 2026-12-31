# Simón y Abril

Modelos propios, hechos con código (campos de distancia → malla) y armados en Blender. Para retocarlos a mano, abre `fuente/simon.blend` o `fuente/abril.blend`: traen esqueleto, Shape Keys, materiales y clips (pistas NLA).

| Archivo | Qué hace |
| --- | --- |
| `cara.py` | Cara de cada uno (medida en su hoja), 22 músculos y pintura de la piel |
| `pelo.py` | Mechones trazados y fundidos en una sola superficie; diadema |
| `cuerpo.py` | Proporciones, ropa y antebrazos (usa el patrón de `../persona.py`) |
| `construir.py` | Junta las piezas y hornea la oclusión → `/tmp/<quien>.pkl` |
| `poses.mjs` | Graba gestos, visemas y clips con el mismo código que mueve la clase |
| `exportar.py` | `.blend`, `fuente/<quien>-animado.glb` y `/tmp/<quien>-clase.glb` |
| `comprimir.mjs` | GLB de la app (`public/omegax/profes`), completo y `-ligero` |
| `laminas.py` | Retratos de respaldo y hoja de presentación |

Requisitos: `pip install bpy fast-simplification scikit-image scipy pillow`; para comprimir, `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp` en una carpeta aparte y ejecutar desde ella.

En la clase los clips no se reproducen: `lib/ai/omegax-face.ts` y `omegax-tutor-rig.ts` mueven huesos y músculos en vivo. Los modelos anteriores están en `../anterior`.
