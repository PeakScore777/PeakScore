# PeakScore Meetings — configuración de LiveKit

## Alcance

PeakScore usa LiveKit Cloud como transporte WebRTC para audio, cámara y pantalla. La aplicación firma los tokens en Next.js; el navegador nunca recibe el API secret.

Este módulo no usa LiveKit Inference, agentes alojados, STT/TTS, grabaciones ni exportaciones. No habilites esos productos para probar las salas.

## Plan gratuito

Antes de activar Meetings, confirma que el proyecto está en **Build**:

- Precio publicado: **$0/mes**, sin tarjeta de crédito requerida.
- **5.000 minutos de conexión WebRTC por mes** (se suman los minutos de todos los participantes).
- **100 conexiones concurrentes**.
- **50 GB** de transferencia descendente incluida.

En Build, las asignaciones son límites duros: al agotarse, las nuevas solicitudes fallan en lugar de generar cargos por exceso. Los proyectos gratuitos de la misma cuenta comparten sus asignaciones. Revisa el consumo en LiveKit Cloud → Project settings → Usage and limits antes de ampliar las pruebas.

Ejemplo de consumo: una sala con 25 participantes durante 60 minutos consume 1.500 minutos-participante. El backend limita cada sala a 25 participantes y aplica un límite preventivo global de 90 conexiones, por debajo de las 100 conexiones del plan Build.

## Crear el proyecto y copiar credenciales

1. Abre https://cloud.livekit.io/ y crea un proyecto nuevo.
2. Elige y conserva el plan **Build (Free)**. No selecciones Ship ni Scale.
3. En los ajustes del proyecto, copia el **Project URL** (empieza por `wss://`).
4. Abre **Settings → Keys** y crea/copia el **API key** y el **API secret** del mismo proyecto.
5. No publiques esos valores, no los envíes por chat y no uses prefijos `NEXT_PUBLIC_`. El secret solo pertenece al servidor.

## Desarrollo local en Windows

En la raíz de PeakScore, en PowerShell, copia la plantilla **solo si todavía no existe** `.env.local`:

```powershell
if (-not (Test-Path .env.local)) {
  Copy-Item .env.example .env.local
  Write-Host "Plantilla local creada."
} else {
  Write-Host ".env.local ya existe; no se modificó ni se sobrescribió."
}
```

Si ya tienes `.env.local`, **no vuelvas a copiar la plantilla encima**. Abre el archivo existente, conserva todas las variables de Gemini, Cloudflare, Rafael y demás servicios, y agrega o actualiza únicamente las cinco variables de Meetings al final.

Edita `.env.local` y rellena:

```dotenv
LIVEKIT_URL=wss://TU-PROYECTO.livekit.cloud
LIVEKIT_API_KEY=TU_API_KEY
LIVEKIT_API_SECRET=TU_API_SECRET

# Déjalos en false hasta comprobar el plan Build y las credenciales.
PEAKSCORE_MEETINGS_ENABLED=false
PEAKSCORE_LIVEKIT_FREE_TIER_CONFIRMED=false
```

Cuando hayas comprobado en LiveKit que el proyecto sigue en Build, puedes activar únicamente el entorno Preview/local para la prueba:

```dotenv
PEAKSCORE_MEETINGS_ENABLED=true
PEAKSCORE_LIVEKIT_FREE_TIER_CONFIRMED=true
```

Reinicia `npm run dev` después de cambiar las variables.

## Vercel

En el proyecto **peak-score** → **Settings → Environment Variables**, crea:

| Variable | Tipo | Entorno inicial |
| --- | --- | --- |
| `LIVEKIT_URL` | Plain | Preview |
| `LIVEKIT_API_KEY` | Sensitive/Secret | Preview |
| `LIVEKIT_API_SECRET` | Sensitive/Secret | Preview |
| `PEAKSCORE_MEETINGS_ENABLED` | Plain, valor `true` tras verificar Build | Preview |
| `PEAKSCORE_LIVEKIT_FREE_TIER_CONFIRMED` | Plain, valor `true` tras verificar Build | Preview |

Para Production, deja ambas banderas en `false` hasta terminar la validación de la experiencia, permisos y límites. No habilites Production por copiar las variables de Preview.

Después de guardar variables, crea un nuevo deployment de Preview para que el runtime las reciba. No incluyas secretos en logs, capturas o commits.

## Seguridad y apagado

- Los tokens de participante los emite `/api/community/meetings/token` tras validar sesión, visibilidad/RLS, pertenencia y rol.
- Los tokens expiran a los 15 minutos; los permisos de micrófono, cámara y pantalla se conceden desde el backend.
- Si el plan cambia, no se puede confirmar el coste cero o se agotan los límites, cambia `PEAKSCORE_MEETINGS_ENABLED=false` y vuelve a desplegar.
- No cambies a un plan de pago para resolver límites sin revisar primero el consumo y decidir explícitamente el presupuesto.

## Fuentes oficiales

- [LiveKit pricing](https://livekit.com/pricing)
- [LiveKit quotas and limits](https://docs.livekit.io/deploy/admin/quotas-and-limits/)
- [LiveKit API keys](https://docs.livekit.io/reference/api/projects/keys/)
- [LiveKit rooms and participants](https://docs.livekit.io/intro/basics/rooms-participants-tracks/rooms/)
