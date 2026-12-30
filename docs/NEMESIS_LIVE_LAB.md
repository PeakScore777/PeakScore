# Laboratorio de Gemini Live para Nemesis

`/dev/nemesis/live-lab`. Una persona adulta conversa por voz con Nemesis en la sala real: ella responde en audio, mueve los labios, se deja interrumpir y maneja la pizarra.

**Estado: implementado y probado con mensajes simulados. No se ha probado contra el servicio de Google**, porque el entorno donde se escribió no tiene clave, micrófono ni salida de red hacia Google.

## Por qué es solo un laboratorio

Las condiciones de la API de Gemini piden usuarios de 18 años o más y prohíben usarla en servicios dirigidos a menores o a los que probablemente accedan menores. PeakScore lo es. Con la cuota gratuita, además, Google puede usar lo que se diga para mejorar sus productos y puede revisarlo una persona. Hay que releer las [condiciones vigentes](https://ai.google.dev/gemini-api/terms) antes de cada uso: esta nota no es asesoría legal.

Por eso el laboratorio no existe para los estudiantes:

- La página solo se sirve con `next dev`. En una compilación de producción responde 404.
- La ruta que concede el acceso (`app/api/dev/nemesis-live`) lo decide todo en el servidor (`lib/nemesis/dev/live-gate.ts`) y se niega, en este orden, si no es desarrollo, si está en Vercel o en CI, si no se abre desde `localhost`, si falta el interruptor, si el correo no está en la lista de adultos, si no hay clave o si no se confirmó la cuota sin coste. Producción se descarta antes de leer ninguna variable: no hay variable que lo encienda allí.
- La campaña no importa nada del laboratorio. Una prueba lo vigila.
- Empieza con una campaña vacía e inventada. No lee partidas, ni historiales, ni documentos.

La lista de correos es una declaración de quien configura el equipo, no una verificación de identidad.

## Encenderlo

En `.env.local`, que no se sube al repositorio:

```
NEMESIS_LIVE_LAB=true
GEMINI_API_KEY=<tu clave>
PEAKSCORE_GEMINI_FREE_TIER_CONFIRMED=true
PEAKSCORE_GEMINI_LIVE_ADULT_TESTERS=<correo del adulto>
```

Después, `npm run dev` y `http://localhost:3000/dev/nemesis/live-lab`. La clave no sale del servidor: el navegador recibe un token de un solo uso que caduca en quince minutos y ya lleva fijados el modelo, las instrucciones y las herramientas.

## Cómo está hecho

| Pieza | Archivo |
|---|---|
| Interfaz común de voz, y el hueco del futuro proveedor de producción | `lib/nemesis/voice-provider.ts` |
| Proveedor de Gemini Live | `lib/nemesis/dev/gemini-live-dev-provider.ts` |
| Personaje, historia y límites que recibe el modelo | `lib/nemesis/live-persona.ts` |
| Herramientas de la pizarra | `lib/nemesis/board-tools.ts` |

Modelos ofrecidos: `gemini-3.8-live` y `gemini-live-2.5-flash-native-audio`. El micrófono se lee en un `AudioWorklet` a 16 kHz y la respuesta llega a 24 kHz. Al interrumpirla se vacía la cola de audio y se cancelan las acciones de pizarra que esperaban. Si la conexión cae, se reanuda la misma sesión hasta tres veces. A los cuatro minutos sin actividad se cierra sola. Al salir se liberan el micrófono, el audio y los temporizadores.

El modelo pide acciones por nombre con datos: nunca HTML ni código. Cada una se valida, recibe id, orden, duración y capa, y se le contesta cómo terminó. Si una imagen no carga, se le dice, para que no hable de ella.

«Probar la pizarra sin Google» ejecuta una secuencia fija con las mismas herramientas. Sirve para ver la pizarra, no demuestra que el modelo funcione.

## Producción

`FutureProductionVoiceProvider` existe para que otro proveedor, con condiciones aptas para menores, ocupe su lugar sin tocar la sala. Hoy rechaza cualquier sesión. La campaña usa la voz grabada.
