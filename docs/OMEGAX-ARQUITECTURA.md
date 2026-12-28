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
