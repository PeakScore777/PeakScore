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
