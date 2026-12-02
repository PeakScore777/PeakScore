# PeakScore Meetings · Chat independiente y moderación silenciosa

Fecha: 2 de diciembre de 2026  
Rama: `feat/founder-intro`

## Decisiones de arquitectura

- El chat de una llamada no reutiliza `community_messages`. Cada llamada LiveKit tiene una fila en `community_meeting_sessions`; sus mensajes se guardan en `community_meeting_messages` y se consultan por `session_id`.
- Al terminar una llamada, la API cierra la sesión cuando LiveKit confirma que ya no quedan participantes. La siguiente llamada usa una sesión nueva, sin arrastrar el historial anterior.
- Realtime también se filtra por sesión. La carga del historial se hace al abrir el panel y el chat sigue siendo flotante: no redimensiona la galería de vídeo.
- El servidor vuelve a comprobar identidad, acceso al canal y permiso `send_messages` antes de aceptar un mensaje. La ruta falla cerrada si la función de permisos no puede responder.
- El cliente de voz no consulta ni publica en el chat textual del canal. La API de Meetings es el único flujo de lectura y escritura del chat de llamada.

## Moderación

1. KÉRUV ejecuta la revisión previa a publicación, incluyendo el clasificador Gemini cuando la capa determinista necesita contexto.
2. RAFAEL aplica la clasificación determinista y la revisión contextual posterior. Cuando detecta una infracción, el mensaje se elimina de la sesión de reunión.
3. Los intentos bloqueados se registran en el libro de advertencias compartido, por lo que se conserva la política existente de reincidencia y silencio temporal.
4. Las amenazas graves y los datos privados continúan por el flujo urgente existente de MIGUEL, incluidas las contenciones temporales y auditadas cuando corresponda.
5. Los guardianes no se unen a LiveKit ni aparecen como participantes. El panel de voz no muestra el banner de “Protección activa” ni revela qué bot tomó la decisión. La persona solo recibe una explicación neutral de que el mensaje fue retenido o de que su participación está temporalmente pausada.

Las protecciones siguen siendo del lado del servidor. Ocultar sus nombres en la interfaz no desactiva los clasificadores, el registro de advertencias, los silencios ni las contenciones.

## Interfaz de controles

La elasticidad de hover y pulsación se aplica al SVG del icono dentro del control. La superficie, el borde y el fondo del botón permanecen quietos. La última regla de `app/community-meetings.css` anula estilos anteriores y respeta `prefers-reduced-motion`.

## Migraciones nuevas

Aplicar en orden con el resto de migraciones pendientes del proyecto:

- `20261202221607_community_meeting_private_chat_sessions.sql`
- `20261202222718_meeting_chat_rafael_strike_feedback.sql`
- `20261202222723_rafael_meeting_automatic_timeout_owner.sql`

La migración de sesiones añade el permiso de escritura del chat de llamada y reutiliza el RPC anti-raid existente de MIGUEL; no crea una copia que pueda debilitar su comprobación original.

## Validaciones

El workflow `PeakScore checks` incluye los contratos de Meetings y MIGUEL, TypeScript, ESLint y el build de producción, además de las suites de regresión comunitaria. El despliegue y la aplicación de migraciones son pasos operativos aparte.
