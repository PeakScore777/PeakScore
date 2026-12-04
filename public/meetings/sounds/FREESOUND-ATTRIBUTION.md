# PeakScore Meetings — inventario de recursos de audio

Este archivo enumera los archivos locales de notificación que realmente utiliza `lib/community/meeting-sounds.ts`. La lista de sonidos del soundboard principal está documentada por separado en `docs/PEAKSCORE-MEETINGS-SOUNDBOARD-CREDITS.md`.

## Notificaciones del VC

| Evento | Archivo usado | Creador y fuente documentada | Licencia declarada en inventario |
|---|---|---|---|
| Entrada | `meeting-join.wav` | Qvantor — https://freesound.org/people/Qvantor/sounds/878254/ | CC0 |
| Salida | `meeting-leave.wav` | Qvantor — https://freesound.org/people/Qvantor/sounds/878252/ | CC0 |
| Micrófono activado | `meeting-mic-on.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878244/ | CC0 |
| Micrófono desactivado | `meeting-mic-off.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878243/ | CC0 |
| Cámara activada | `meeting-camera-on.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878250/ | CC0 |
| Cámara desactivada | `meeting-camera-off.mp3` | Qvantor — https://freesound.org/people/Qvantor/sounds/878251/ | CC0 |
| Clic de interfaz | `meeting-click.wav` | No consta fuente en el inventario actual | Pendiente de verificación |

Los archivos de entrada y salida se sirven como WAV; los tonos de micrófono y cámara se sirven como MP3. El código cliente actual realiza la carga y decodificación local desde `lib/community/meeting-sounds.ts`.

## Antes de redistribuir

La atribución heredada no sustituye la consulta actual de las páginas originales ni la conservación de las condiciones de la licencia. Confirmar el origen del clic de interfaz y revisar las fuentes originales antes de empaquetar o redistribuir los recursos.
