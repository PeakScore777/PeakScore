# El Dorado · Motor de aprendizaje Saber 11 (iteración 1)

Este documento resume la auditoría, lo que se construyó en esta iteración, la
cobertura real del banco y lo que falta. La cobertura se calcula con código
(`lib/game/curriculum/cobertura.mjs`), no a mano: si un tema no tiene
contenido, aparece como pendiente.

## 1. Auditoría (estado antes de esta iteración)

- El juego vive en `/juego` (`app/juego`, `components/game/JuegoApp.tsx`). No existe `app/aprender/el-dorado`.
- Banco en el servidor con una sola zona (`selva`): 163 conceptos en 13 temas y 14 preguntas de aplicación. Las respuestas solo viven en el servidor y `/api/juego/responder` las revisa. Esto se conserva.
- El dominio era una caja Leitner por concepto (`peakscore.juego.v1`, solo en el navegador). La esquirla dorada era caja ≥ 4: acertar en días distintos, pero siempre con el mismo tipo de pregunta. No distinguía reconocer, recordar o aplicar.
- Una pregunta fallada volvía a salir igual en el mismo combate. No había explicación de por qué la opción elegida era incorrecta.
- No había estructura curricular, ni competencias, ni perfil, ni diagnóstico, ni sincronización con la cuenta.

## 2. Qué se construyó

| Pieza | Archivo |
|---|---|
| Estructura curricular de las 5 pruebas (competencias con pesos oficiales de la guía 2026-2, componentes, temas y subtemas) | `lib/game/curriculum/saber11.mjs` |
| Clasificación de cada concepto del banco en un tema, y de cada respuesta en una competencia según su modalidad | `lib/game/curriculum/mapa.mjs` |
| Cobertura verificable por prueba, tema y competencia | `lib/game/curriculum/cobertura.mjs` |
| Motor de dominio por evidencias (5 estados, modalidades, contextos, retención diferida, refuerzo) | `lib/game/mastery.mjs` |
| 27 retos originales de aplicación, relación y detección de errores, con el error conceptual de cada distractor | `lib/game/server/retos-saber11.mjs` |
| El servidor devuelve modalidad, competencia y "por qué tu opción no era" | `lib/game/server/bank.ts`, `app/api/juego/responder/route.ts` |
| Evidencias guardadas por el servidor (service_role) y lectura con RLS | `lib/game/server/evidencias.ts`, `app/api/juego/dominio/route.ts` |
| Migración (sin aplicar) | `supabase/migrations/20261216040000_juego_dominio.sql` |
| Prueba del Sabio (diagnóstico de 15 preguntas) y "¿Qué debo entrenar?" | `components/game/JuegoApp.tsx` (`sageTrial`, `sagePath`) |
| Perfil académico "Tu saber" en el menú de pausa | `components/game/panels.tsx` (`AcademicBoard`) |
| Pruebas | `tests/juego-dominio.test.mjs` |

### Dominio por evidencias

1. **Descubierto**: lo vio.
2. **Reconocido**: lo identificó entre opciones.
3. **Recordado**: lo recuperó sin ver la respuesta (definir) en dos sesiones distintas.
4. **Comprendido**: además lo aplicó, lo relacionó o encontró un error en una situación.
5. **Dominado (esquirla dorada)**: además dos modalidades, dos contextos, un acierto al menos 3 días después de otro, y sin errores en sus dos últimas evidencias.

Las evidencias a menos de 10 minutos cuentan como una sola sesión: acertar en racha no da dominio. Las autoevaluaciones de las flashcards cuentan como práctica, nunca como prueba.

Un error deja el concepto en refuerzo. El refuerzo solo se libera con un acierto en otra modalidad o en otra sesión. El siguiente lote de preguntas pregunta ese concepto de otra forma (definir) y prioriza retos de aplicación sobre él.

Para conservar las partidas, las cajas Leitner viejas se migran solas. Una caja ≥ 4 entra como "Recordado con retención comprobada", no como "Dominado", porque nunca se comprobó que pudiera aplicarlo.

### Seguridad

- Las respuestas siguen solo en el servidor.
- Las evidencias en la base de datos las escribe únicamente el servidor después de revisar la respuesta. La migración revoca insert, update y delete a `authenticated`.
- El navegador solo elige el contexto (combate, élite, jefe…), validado contra una lista. No puede marcar aciertos ni dominio.
- La caché local se limpia al cargarla y descarta evidencias inválidas.

### Sincronización

Al entrar con sesión, el juego pide `/api/juego/dominio` y reconstruye el dominio con las evidencias del servidor; la cuenta es la fuente de verdad. Sin migración o sin red, sigue la caché local (`peakscore.juego.dominio.v1`).

## 3. Cobertura de la línea base (antes de la ampliación Saber 11)

Calculada con `coverage()` (cada concepto da 2 preguntas: reconocer y definir; cada reto da 1).

### Lectura Crítica — temas con contenido: 6/9

| Competencia | Preguntas en el banco |
|---|---|
| Identificar y entender contenidos locales | 9 |
| Comprender cómo se articulan las partes de un texto | 3 |
| Reflexionar y evaluar el contenido | 24 |

Temas sin contenido todavía: Tablas, gráficas e infografías, Cómics, caricaturas y avisos, Manuales, etiquetas y reglamentos

### Matemáticas — temas con contenido: 11/15

| Competencia | Preguntas en el banco |
|---|---|
| Interpretación y representación | 28 |
| Formulación y ejecución | 28 |
| Argumentación | 2 |

Temas sin contenido todavía: Conjuntos, Cuerpos y volúmenes, Semejanza, congruencia y teoremas, Transformaciones

### Sociales y Ciudadanas — temas con contenido: 7/16

| Competencia | Preguntas en el banco |
|---|---|
| Pensamiento social | 13 |
| Interpretación y análisis de perspectivas | 8 |
| Pensamiento reflexivo y sistémico | 1 |

Temas sin contenido todavía: Siglo XX, Antigüedad y Edad Media, Renacimiento, Ilustración y revoluciones, Siglo XX y globalización, Geografía humana y económica, Cartografía y territorio, Mercado y políticas económicas, Sistemas económicos y trabajo, Desigualdad y desarrollo sostenible

### Ciencias Naturales — temas con contenido: 18/20

| Competencia | Preguntas en el banco |
|---|---|
| Uso comprensivo del conocimiento científico | 196 |
| Explicación de fenómenos | 15 |
| Indagación | 5 |

Temas sin contenido todavía: Ondas, sonido y luz, Impactos sociales de la ciencia

### Inglés — temas con contenido: 6/8

| Competencia | Preguntas en el banco |
|---|---|
| Parte 1: relacionar descripciones con palabras | 4 |
| Parte 2: avisos y situaciones | 3 |
| Parte 3: completar conversaciones | 5 |
| Parte 4: gramática en un texto | 20 |
| Parte 5: comprensión de texto básico | 1 |
| Parte 6: comprensión de texto complejo | 1 |
| Parte 7: completar texto (vocabulario y gramática) | 1 |

Temas sin contenido todavía: Vida personal, Lectura de textos

**Lectura honesta:** Ciencias (sobre todo el componente biológico) está bien cubierta. Las demás pruebas tienen cobertura inicial: cada competencia tiene al menos una actividad real, pero varias tienen muy pocas preguntas. Matemáticas-Argumentación, Sociales-Pensamiento sistémico e Inglés partes 5 a 7 son las más delgadas.

> **Nota de vigencia:** las tablas de esta sección describen la línea base de la primera iteración. La ampliación de la sección siguiente ya está integrada en el banco activo; no se deben leer esos conteos como el inventario actualizado.

## 4. Ampliación Saber 11 (17 de diciembre de 2026)

La segunda iteración usa como guía los archivos entregados para esta tarea: **2. TEMARIO.pdf** y los checklists de **Matemáticas, Física, Química y Biología**. Se priorizaron los temas que aparecían en esas fuentes y que tenían poca profundidad en el banco anterior.

- Se añadieron **58 conceptos con flashcard, pregunta de reconocimiento, distractores y explicación**.
- Se añadieron **25 retos de aplicación** con cuatro opciones y una justificación específica para cada distractor.
- El banco activo queda con **211 conceptos** y **66 preguntas de aplicación**: 58 conceptos nuevos más 153 conceptos anteriores activos; 14 retos base, 27 retos de la primera iteración y 25 nuevos.
- Las nuevas tarjetas cubren estadística y dispersión, muestreo, combinatoria, probabilidad condicional, funciones lineales y cuadráticas, interés compuesto, semejanza y volumen; MRUV, proyectiles, cantidad de movimiento, energía, fluidos, ondas, refracción y circuitos; isótopos, configuración electrónica, enlaces, molaridad, dilución, reactivo limitante, equilibrio, cinética y química orgánica; genética molecular, meiosis, biomoléculas, fotosíntesis, ciclos, homeostasis, selección natural y ósmosis; argumentación y textos discontinuos; Estado, participación, Frente Nacional, Guerra Fría, economía, inflación, urbanización y cartografía; además de lectura y gramática contextual de inglés.
- Las tarjetas nuevas llevan prioridad curricular alta: el plan de partida las presenta antes que los fundamentos antiguos. Se mantienen los IDs históricos de los conceptos retirados para no borrar ni reasignar progreso.
- Se retiraron del banco activo diez acertijos de calentamiento que no aportaban preparación directa para Saber 11.
- Los distractores de las tarjetas de definición ahora se eligen por tema curricular, luego componente y finalmente prueba. Ya no se mezclan acertijos de razonamiento con respuestas de materias distintas por compartir la antigua etiqueta 'acertijos'.

La ampliación se clasifica en 'lib/game/curriculum/mapa.mjs'; su banco está en 'lib/game/server/saber11-extension.mjs'. Las pruebas de dominio ahora incluyen validaciones de cobertura, opciones únicas, explicación de distractores, vínculos curriculares y prioridad de las tarjetas Saber 11.

## 5. Pendiente (no está hecho)

- **Aplicar la migración** `20261216040000_juego_dominio.sql` en producción. Hasta entonces el dominio vive en la caché local de cada navegador.
- **Contenido**: hacen falta muchas más preguntas en Lectura (textos discontinuos, literarios), Matemáticas (geometría de sólidos, transformaciones, funciones no lineales, conjuntos), Sociales (historia universal, siglo XX colombiano, geografía humana y cartografía, economía), Química y Física (ondas, electricidad, termodinámica) e Inglés (partes 1, 5, 6 y 7; niveles A2 y B1).
- **Explicación con palabras propias**: no hay evaluador semántico gratuito confirmado. No se simuló uno. Queda pendiente una actividad de autoexplicación con rúbrica visible.
- **Jefes por fases** (conocimiento → comprensión → aplicación → integrador): hoy un jefe pasa a preguntas de aplicación a mitad de vida. Falta la estructura de 4 fases explícitas.
- **Misiones educativas temáticas** (laboratorio, observatorio, biblioteca, ciudad dividida, mercado, viajero de las siete pruebas) y exploración con manuscritos e inscripciones.
- **Simulador Saber 11** separado del juego, con la distribución oficial, cuyos errores alimenten la ruta.
- **Guardado del diagnóstico en la cuenta**: la tabla `juego_diagnosticos` está en la migración, pero aún no hay un endpoint que la escriba.
- **Métricas de aprendizaje agregadas** (retención, transferencia y evolución de errores entre estudiantes): las evidencias ya lo permiten, falta el tablero.
- **Niveles de inglés**: confirmar la nomenclatura exacta de los cuatro niveles en la figura de la guía 2026-2.

## Fuente

Icfes, *Guía de orientación del Examen Saber 11.º 2026-2*, febrero de 2026: competencias y porcentajes por prueba, componentes de Ciencias (biológico 30 %, físico 30 %, químico 30 %, CTS 10 %), categorías de Matemáticas, siete partes de Inglés y número de preguntas por prueba.
