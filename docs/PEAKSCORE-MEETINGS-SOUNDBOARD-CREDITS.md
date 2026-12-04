# PeakScore Meetings — créditos del soundboard

Este documento describe las fuentes que aparecen actualmente en `MEETING_SOUNDS` dentro de `components/community/CommunityMeetingRoom.tsx`. No debe usarse como certificación legal: las licencias deben confirmarse en las páginas fuente antes de redistribuir, cambiar archivos o publicar un nuevo build comercial.

## Efectos disponibles en el soundboard

| Efecto | Archivo/fuente usada | Creador | Licencia declarada en el catálogo | Fuente |
|---|---|---|---|---|
| ¡A correr! | `/meetings/sounds/race-start.mp3` | vintprox | CC0 | https://freesound.org/people/vintprox/sounds/854137/ |
| 3, 2, 1, ¡Ya! | `/meetings/sounds/race-countdown.mp3` | steel2008 | CC0 | https://freesound.org/people/steel2008/sounds/231277/ |
| Airhorn | `/meetings/sounds/airhorn.mp3` | neopolitansixth | CC0 | https://freesound.org/people/neopolitansixth/sounds/547020/ |
| Sad Trombone | Freesound preview CDN | kirbydx | CC0 | https://freesound.org/people/kirbydx/sounds/175409/ |
| Sad Trombone (respaldo) | Freesound preview CDN | TaranP | CC0 declarado en el inventario de respaldo | https://freesound.org/people/TaranP/sounds/362206/ |
| Aplausos | `/meetings/sounds/applause.mp3` | qubodup | CC0 | https://freesound.org/people/qubodup/sounds/182571/ |
| Ba-dum-tss | `/meetings/sounds/ba-dum-tss.mp3` | DJczyszy | CC0 | https://freesound.org/people/DJczyszy/sounds/431811/ |
| Grillos | SFXFree CDN | guitarguy1985 | CC0 declarado en el catálogo | https://sfxfree.com/sound/fs-69439-awkward-silence-cricket-chirp |

Las fuentes, rutas locales, respaldos y metadatos anteriores reflejan el código revisado. Algunas fuentes externas dependen de disponibilidad del proveedor. No alojar ni convertir un preview externo en un archivo redistribuible sin confirmar las condiciones de descarga y licencia de la fuente original.

## Notificaciones locales del VC

Los sonidos de entrada/salida y controles de micrófono/cámara se reproducen desde `lib/community/meeting-sounds.ts`, separados del soundboard:

| Evento | Archivo cargado por la aplicación | Fuente documentada en el inventario local |
|---|---|---|
| Entrada | `/meetings/sounds/meeting-join.wav` | Qvantor — https://freesound.org/people/Qvantor/sounds/878254/ |
| Salida | `/meetings/sounds/meeting-leave.wav` | Qvantor — https://freesound.org/people/Qvantor/sounds/878252/ |
| Clic de interfaz | `/meetings/sounds/meeting-click.wav` | Origen/licencia no documentados: confirmar antes de redistribuir |
| Micrófono activado | `/meetings/sounds/meeting-mic-on.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878244/ |
| Micrófono desactivado | `/meetings/sounds/meeting-mic-off.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878243/ |
| Cámara activada | `/meetings/sounds/meeting-camera-on.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878250/ |
| Cámara desactivada | `/meetings/sounds/meeting-camera-off.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878251/ |

El reproductor de notificaciones usa Web Audio, carga recursos del mismo origen y mantiene un caché de buffers por sesión de navegador.

## Controles de mantenimiento

- No añadir un sonido sin registrar fuente, creador, licencia y fallback.
- Evitar afirmar que una licencia se verificó nuevamente si solo se heredó metadata antigua.
- Mantener las atribuciones asociadas al sonido usado realmente, no a efectos reemplazados.
- No usar clips con licencia no comercial en una experiencia comercial sin permiso compatible.
- Si cambia una fuente, actualizar este documento y el inventario junto con el código.
