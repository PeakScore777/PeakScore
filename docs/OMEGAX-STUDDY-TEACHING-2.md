# OmegaX — Studdy Teaching Experience 2.0

Sin commit ni push. **Voz simulada**: las pruebas de este documento no validan Gemini Live ni audio real.

## Investigación de Studdy
No se consultaron studdyai.com, /nclex ni /partnerships en esta ronda; nada de lo siguiente afirma cómo funciona Studdy por dentro. Se tomó solo lo observable en las capturas y videos que aportó el usuario (pizarra compartida, dibujo mientras habla, clase sin diapositivas).

## Arquitectura del flujo pedagógico
```
plan de clase (buildLessonPlan)  ──►  segmentos con id, op, concepto, visual, inicio/fin, interrumpible, recuperación
        │                                    │
        ▼                                    ▼
 startSession / advance ──► voz (por frase) + applyVisualOnce(opId)  [idempotente]
        │
 el estudiante habla ──► classifyInterruption ──► interrupt():
        │      stop-voice → freeze-animations → keep-drawing → listen → ruta por intención
        │      (repetir | más fácil | otro ejemplo | zoom | mostrar todo | corrección | respuesta | dibuja | ruido)
        ▼
 pickAlternative (5 enfoques distintos, registro por concepto) → resume() desde la frase cortada
        ▼
 escalera de práctica (guiado → asistido → independiente → contextual Saber 11) con pistas antes de la respuesta
        ▼
 exportClassMarkdown (contenido educativo por página, no captura del navegador)
```

## Módulos
- `lib/ai/omegax-lesson-plan.ts`: plan previo, segmentos, `adaptPlan` (omitir comprobación si domina; re-explicación si no).
- `lib/ai/omegax-class-session.ts`: sesión, interrupciones, alternativas, escalera, exportación.
- Integración en `OmegaXStuddyClass.tsx`: cada turno del estudiante añade al `intent` el enfoque **nuevo** (registro `alternativesRef`) cuando pide repetir o simplificar; `app/api/orby/studdy-stream/route.ts` acepta hasta 900 caracteres.

## Alcance real
Hecho y probado (simulado): plan, idempotencia, rutas de interrupción, «dibújalo» sin cerrar ni calificar la pregunta, enfoques realmente distintos, escalera, seis clases completas (mitosis, funciones, Primera Guerra Mundial, circuitos, Lectura Crítica, inglés) y exportación.
**No hecho:** el motor en vivo todavía no camina el plan segmento a segmento (la clase real sigue siendo dirigida por el modelo con el directorio de recursos); no hay botón de exportación en la interfaz; no hay medición de voz real; los «segmentos con ids por frase» están en el modelo puro, no en el reproductor de audio.

## Sistema educativo 2027: qué está conectado al tutor real

Cada bloque de la clase envía a `/api/orby/studdy-stream`, dentro de `teaching`: estrategia visual → recurso → fase pedagógica → **director de clase** → memoria de la clase.

| Pieza | Archivo | Estado |
|---|---|---|
| Matriz curricular y competencias | `lib/ai/omegax-curriculum.ts` | conectada, probada |
| Director: método por materia, previos, error habitual, pregunta por evidencias | `lib/ai/omegax-class-director.ts` | conectado, probado con tutor simulado |
| Escalera de 6 niveles, errores por concepto, repaso espaciado | `lib/ai/omegax-mastery.ts` | conectado; solo en este navegador (localStorage), sin sincronizar con la cuenta |
| Mapas reales | `OmegaXMap`, `scripts/art/build-maps.mjs`, `public/omegax-maps` | conectado, probado; fronteras actuales |
| Gráficas de datos y línea de tiempo a escala | `OmegaXChart`, `OmegaXTimeline` | conectado, probado |
| Plan por segmentos (`omegax-lesson-plan`, `omegax-class-session`) | | módulo sin conexión al tutor real, solo se ve en la galería |
| Gemini Live y calidad de las respuestas del modelo con la nueva directiva | | sin validar: no hay credenciales en este entorno |
