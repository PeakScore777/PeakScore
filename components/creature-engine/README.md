# Motor de criaturas

Una criatura de fuego que evoluciona, se viste, se transforma y usa poderes. No conoce la página que la muestra ni la marca del producto: recibe un `<canvas>`, un estado y órdenes.

## Capas

| Capa | Archivos | Qué decide |
| --- | --- | --- |
| Datos | `lib/creature/*`, `lib/streak/*` | Etapas, formas, poderes, ADN, equipamiento, cofres. Sin navegador: lo usa también la API |
| Modelos | `art/creatures/*.blend` → `public/creatures/*.glb` | Malla, pesos y esqueleto, producidos con Blender |
| Biblioteca | `library.ts` | Descarga con avance real, caché y liberación de GPU |
| Cuerpo | `body.ts`, `character.ts` | Medidas, huesos, pesos de la ropa y montaje |
| Aspecto | `fire.ts`, `face.ts`, `materials.ts` | Fuego, rostro y telas |
| Mascotas míticas | `pets/load.ts`, `pets/materials.ts`, `pets/pet.ts`; datos en `lib/creature/{forms,variants,energy}.ts` | Seis especies, piel por zonas, posturas, reposo y variantes |
| Equipo | `kit.ts`, `garments/*`, `wear.ts` | Una función por prenda que se ajusta a las cinco etapas |
| Animación | `animator.ts`, `posing.ts` | Director por capas y prioridades |
| Poderes | `powers.ts`, `effects.ts` | Preparación, efecto, espera, cancelación y recuperación |
| Escenas | `mascot-engine.ts`, `chest-engine.ts`, `runtime.ts`, `stage.ts`, `ground.ts` | Física, gestos, cámara, luz, calidad adaptable |
| Interfaz | `components/racha/*` | Página, armario, cofres, formas, poderes y estudio |

`lib/creature/anatomy.json` es la única fuente de medidas: la leen Blender y el motor, por eso la ropa encaja en el modelo exportado.

## Director de animación

Cuatro capas: respiración y peso → estado sostenido (dormida, agarrada, cayendo, acariciada, cargando) → un gesto con prioridad → mirada y muelles. Prioridades: reposo 0, reacción 1, suceso 2, poder 3, transformación 4. Un gesto menor no interrumpe a uno mayor y toda postura se alcanza suavizada. El mismo director mueve a la llama y a las seis mascotas: cada especie traduce la postura a sus patas, alas, orejas y colas en `pets/pet.ts`.

## Cómo ampliar

- **Prenda**: añade la ficha en `lib/streak/catalog.ts` y su constructor en `garments/`. El test falla si falta uno de los dos.
- **Incompatibilidad o sinergia**: una regla en `lib/creature/equipment.ts`.
- **Carrera**: crea sus prendas en `garments/worlds.ts`, su conjunto en `catalog.ts` y escribe el identificador en `lib/streak/careers.ts`. Las carreras sin conjunto son plan de producción: la interfaz no las muestra.
- **Especie**: función en `art/creatures/source/build_pets.py`, ficha en `lib/creature/forms.ts`, medidas en `BODY` y presentación en `MascotEngine.present`.
- **Variante**: una línea en `lib/creature/variants.ts` (paleta, dibujo de piel y piezas) y su día en `DAYS`. No descarga nada nuevo: tiñe el mismo modelo.
- **Poder**: ficha en `lib/creature/powers.ts`, rama en `PowerCaster` y gesto en `ACTIONS`.
- **Modelos**: `art/creatures/source/produce.sh` regenera `.blend` y `.glb`. Necesita Python con `bpy`, `numpy` y `scikit-image`, y Node con `@gltf-transform/core`, `extensions`, `functions` y `meshoptimizer`. No son dependencias de la aplicación.

## Guardado

Todo vive en `app_metadata.racha` y solo lo escribe `app/api/streak`. El servidor recalcula propiedad y desbloqueos con las mismas funciones puras que usa la interfaz: lo que llega del navegador nunca se da por bueno.

## Zonas de color de las mascotas

El modelo no trae colores. Cada vértice guarda seis valores (`zone0..2`): oclusión, vientre, remates, lomo, brillo y boca. `petMaterial` los pinta con la paleta de la variante. Por eso una especie pesa menos de 450 KB y todas sus variantes comparten archivo.

## Linaje y energía

La semilla sale del identificador de la cuenta en el servidor (`seedFrom`) y ordena las variantes de cada especie. No se guarda ni cambia. El estado `ACTIVE / LOW_ENERGY / DORMANT / REIGNITING` lo calcula `energyFor` con los datos de la racha.

## Todavía no activo

`lib/creature/contracts.ts` define resonancias académicas, temporadas y tarjeta pública. Son interfaces: no hay pantallas ni datos detrás. Tampoco existen aún cóndor, ciervo, tigre, roc, tortuga, dragón de hielo, guardián de cristal ni golem.

Los modelos se esculpen por código en Blender (campos de distancia, reducción y pesos calculados). Son editables, pero no los ha retocado a mano un artista: por eso su ficha dice `pendiente-arte`.
