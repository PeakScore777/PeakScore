# ORDEN DE LOS QUERUBINES — Seguridad de PeakScore

> Diseño de producto y arquitectura. Primer guardián: **KÉRUV, Querubín del Umbral**.  
> Repositorio: `PeakScore777/PeakScore` · Rama: `feat/founder-intro`.  
> La identidad visual de KÉRUV ya está integrada en el directorio. Sus controles de seguridad y publicación automática todavía deben conectarse en backend.

## 1. Identidad y concepto

La **Orden de los Querubines** es la familia de guardianes digitales de PeakScore. No son cuentas humanas, no tienen contraseña, no pueden iniciar sesión y no deben compartir una cuenta real. Cada querubín tiene nombre, avatar, banner, biografía, badge de sistema y una misión específica.

La inspiración visual es celestial, solemne y protectora: armaduras blancas/plata, oro antiguo, halos, alas, geometría sagrada y fondos oscuros. Evitar estética de antivirus genérico, robots, calaveras, emojis y paletas moradas/azules.

La Orden usa seis identidades originales:

| Nombre | Título | Misión |
|---|---|---|
| KÉRUV | Querubín del Umbral | Protege mensajes y perfiles: enlaces no autorizados, spam, flood y validaciones previas a publicación |
| OREN | Querubín del Firmamento | Detecta ráfagas de registros, raids y actividad coordinada |
| ELIOR | Querubín de la Llave | Vigila autorizaciones, accesos indebidos, escaladas de privilegio y bypasses |
| SÉRIA | Querubina de la Concordia | Moderación de insultos, acoso, amenazas, reincidencia y revisión de reportes |
| LUMEN | Querubín del Archivo | Auditoría de datos, privacidad, RLS, privilegios, cambios de roles y accesos sensibles |
| NÉBIR | Querubín de la Vigilia | Coordina eventos, correlaciona incidentes y entrega informes al equipo de moderación |

Los nombres son identidades de fantasía originales del producto; no representan usuarios humanos.

## 2. KÉRUV — primer perfil oficial

- **Nombre visible:** KÉRUV
- **Identificador visible:** `@keruv`
- **Título:** Querubín del Umbral
- **Badge:** `QUERUBÍN`
- **Estado de interfaz:** `Vigilancia activa · Querubín del Umbral` (estado visual, no telemetría real)
- **Biografía:** `Soy Kéruv, Querubín del Umbral de PeakScore. Protejo los mensajes y perfiles para mantener la comunidad segura, respetuosa y libre de spam y enlaces dañinos.`
- **Paleta:** oro antiguo `#D6B56C`, marfil, plata, grafito oscuro.
- **Avatar fijo:** `public/images/bots/keruv-avatar.webp`
- **Banner fijo:** `public/images/bots/keruv-banner.mp4`
- **Póster/fallback del banner:** `public/images/bots/keruv-banner-poster.webp`

### Cómo actualizar solo avatar y banner

No uses el editor de banners de los miembros. Los recursos de KÉRUV son estáticos del repositorio y su ficha usa rutas fijas:

1. En Visual Studio Code, abre `public/images/bots/`.
2. Reemplaza `keruv-avatar.webp` con el avatar final manteniendo exactamente ese nombre. Recomendación: WebP, cuadrado 512×512, optimizado para perfil.
3. Copia el vídeo exportado de Google Flow como `keruv-banner.mp4` en esa misma carpeta. Recomendación: MP4/H.264, 16:9 horizontal, 6–8 s, silencioso, 720p o 1080p optimizado. Mantenerlo ligero para que la tarjeta no se vuelva lenta.
4. Sube los dos archivos por GitHub a `feat/founder-intro`. No hay que cambiar componentes, rutas ni base de datos.
5. El banner usa `keruv-banner-poster.webp` mientras el MP4 no esté presente o no se pueda reproducir.

El avatar de referencia ya se guarda en `public/images/bots/keruv-avatar.webp`. El banner definitivo queda reservado para el clip que se generará en Google Flow.

### Prompt preparado para Google Flow

Crear un clip en **Video**, orientación **horizontal 16:9**, duración **6–8 segundos**, sin audio. Mantener un encuadre ancho para cabecera de perfil. Flow permite generar vídeo desde texto, referencias y fotogramas inicial/final; selecciona un modelo compatible con la función y revisa la resolución y créditos indicados en el panel antes de generar. <https://support.google.com/flow/answer/16353334> <https://support.google.com/flow/answer/16352836>

Prompt:

> Cinematic fantasy banner for KÉRUV, the Guardian Cherub of the Threshold, original celestial protector of PeakScore. A majestic young adult male cherub knight in ornate ivory-white and polished silver armor with antique-gold filigree, enormous layered white feathered wings extending symmetrically across a wide landscape composition, luminous golden halo rings and subtle sacred geometric engravings behind him. He stands calm and vigilant in a vast dark celestial sanctuary, soft shafts of warm light, floating gold dust, distant marble architecture, deep charcoal shadows, premium realistic 3D fantasy cinematography, refined materials, extremely detailed feathers and armor, majestic but reassuring, solemn guardian presence, balanced wide composition with the face and upper torso in the central safe area. Slow graceful wing movement and a subtle halo glow only; camera almost locked, gentle cinematic parallax. Preserve the same character, face, hair, armor, wings and gold palette from beginning to end. Seamless-feeling loop, no abrupt motion, no cuts, no text, no logos, no watermark added by the prompt, no UI, no weapons, no aggressive battle.

Para conservar la identidad visual del avatar, añádelo como referencia/ingredient si el modelo y el modo de Flow seleccionados admiten referencias. Como alternativa, úsalo como fotograma inicial y pide que la escena termine con una composición equivalente para facilitar un loop. La disponibilidad de referencias y fotogramas depende del modelo elegido. <https://support.google.com/flow/answer/16352836>

## 3. Identidad de sistema: qué cuenta usa

**KÉRUV no usa ninguna cuenta de usuario de Supabase Auth.** Su `system-guardian:keruv` es una identidad sintética solo de presentación en el frontend, no un UUID humano ni un registro de `auth.users` o `public.profiles`. Por tanto:
- No tiene email, contraseña, sesión, número de teléfono ni tokens de inicio.
- No hereda el rol de Founder/Admin ni los permisos de una persona.
- Su perfil es de solo lectura y los miembros no pueden editarlo.
- El estado `Vigilancia activa` es visual; no debe tratarse como indicador de un worker encendido.

Este modelo sirve para mostrar avatar, banner, perfil y badge sin falsificar una persona. El bot todavía no puede publicar mensajes como autor. El esquema actual de `community_messages.author_id` es una FK a `public.profiles(id)` y la política RLS limita las inserciones a `author_id = auth.uid()`. No insertar KÉRUV con ID inventado ni usar la cuenta del Founder.

Cuando toque enviar avisos desde el bot, crear explícitamente una identidad de autor de sistema autorizada por backend (por ejemplo, columna discriminada `author_kind` + `system_author_key` o tabla dedicada de autores del sistema), con política SQL que solo permita emitir al servicio interno. Preservar la FK y el comportamiento de los mensajes humanos; probar reacciones, respuestas, borrado, métricas, Realtime y renderizado antes de activar publicaciones. No dar `service_role` al navegador ni confiar en `author_id` enviado desde el cliente.

## 4. Política de protección de KÉRUV

### Enlaces por rol

Estudiantes no pueden publicar enlaces externos en chats, respuestas, hilos, biografía, firma visual, estado ni campos públicos equivalentes. No hay excepciones por antigüedad, verificación o cantidad de mensajes. Conversación normal sin enlaces sí está permitida.

Founder, Admin, Moderador y Profesor PeakScore pueden compartir enlaces según las reglas internas, pero no spam, phishing, malware, acortadores sospechosos ni promoción de preICFES competidores. Los permisos se determinan en backend desde los roles reales, nunca desde valores enviados por el navegador. Cualquier allowlist de dominios requiere configuración del Founder y auditoría.

El filtro debe normalizar Unicode, caracteres invisibles, Markdown, dominios, invitaciones y URLs ofuscadas. No bloquear palabras normales ni explicaciones académicas sin enlaces. Rechazar el contenido antes de insertar el mensaje.

### Spam, flood y menciones

- Límites por usuario/canal/acción con ventanas atómicas en base de datos.
- Detección de duplicados y mensajes repetidos en ráfaga.
- Límites para menciones masivas y patrones de abuso.
- Respuestas discretas al autor; eventos agrupados en el registro privado.
- Rate limits también en endpoints de perfil y subida.

### Requisitos antes de escribir

El backend debe comprobar correo verificado, teléfono verificado si se activa esta política, aceptación de normas, ausencia de restricciones y límites antifraude. El teléfono nunca se muestra en perfiles ni chats.

**OTP por SMS no se considera gratuito por defecto.** Antes de activarlo, verificar proveedor, cuota, coste para Colombia, límites y recuperación. No activar facturación ni enviar OTP en bucles. Mantener un entorno de pruebas sin SMS real.

### Advertencias y moderación

Infracciones leves/repetidas pueden escalar de aviso educativo a advertencia formal, restricción temporal y expediente de revisión. Amenazas, acoso grave y ataques discriminatorios se escalan inmediatamente. Moderadores revisan falsos positivos; la IA puede apoyar clasificación, nunca ejecutar expulsiones permanentes autónomamente.

## 5. Arquitectura y fronteras de confianza

- Next.js autentica la sesión humana y obtiene sus roles desde fuentes fiables.
- KÉRUV ejecuta controles deterministas de forma síncrona antes de insertar mensajes o guardar perfiles.
- La clasificación pesada se procesa en segundo plano y no bloquea cada mensaje.
- RLS sigue siendo la frontera de seguridad para tablas públicas.
- Las claves secretas y `service_role` permanecen exclusivamente en servidor.
- Cada evento registra regla, motivo, actor, objetivo, fecha y resultado con datos mínimos.
- Acciones idempotentes; un mismo evento no debe duplicar advertencias o sanciones.
- Ningún querubín puede cambiar su propia política, asignarse roles, autoelevarse o eliminar la comunidad.

Tablas a evaluar tras la auditoría, sin duplicar las existentes: `community_security_events`, `community_moderation_cases`, `community_member_restrictions`, `community_user_strikes`, `community_rate_limit_buckets`, `community_guard_rules`, `community_bot_actions`, y una tabla/autoría de sistema para publicaciones internas.

## 6. Orden de implementación

1. **KÉRUV:** identidad visual, perfil de solo lectura y rutas fijas de avatar/banner (capa visual actual).
2. **KÉRUV:** filtros de enlace por rol, spam/flood, validación de perfiles y rate limiting en backend.
3. **KÉRUV:** identidad de autor de sistema segura y mensajes de aviso, sin suplantar usuarios.
4. **SÉRIA:** advertencias, revisión humana, apelaciones y escalamiento de convivencia.
5. **OREN:** anti-raid, señales de cuentas desechables y contención temporal.
6. **ELIOR y LUMEN:** auditoría de autorización, RLS, privilegios y privacidad.
7. **NÉBIR:** correlación, deduplicación y resumen de incidentes.

## 7. Pruebas de aceptación visual para KÉRUV

- Aparece bajo `Querubines` en la lista global de miembros, en desktop y móvil.
- No cuenta como miembro humano ni altera el número de estudiantes.
- Al pulsarlo abre su ficha de solo lectura sin llamar a `/api/community/profile/:id` ni buscar un UUID.
- El avatar se carga desde `/images/bots/keruv-avatar.webp`.
- El banner intenta cargar `/images/bots/keruv-banner.mp4` y muestra el póster mientras no exista o no cargue.
- El perfil no muestra controles para editar avatar/banner ni permite asignar cosmetics por usuarios.
- Reemplazar los dos archivos en el repositorio no requiere migración Supabase.

## 8. Estado real

- [x] Nombre y biografía de KÉRUV definidos.
- [x] Identidad de sistema virtual integrada al directorio global de la comunidad.
- [x] Sección visual `Querubines` separada de los miembros humanos.
- [x] Perfil de KÉRUV de solo lectura y rutas fijas para avatar/banner configuradas.
- [x] Avatar WebP optimizado subido a `public/images/bots/keruv-avatar.webp` (192×192, ~8 KB).
- [x] Póster provisional optimizado subido a `public/images/bots/keruv-banner-poster.webp` (512×200, ~6.4 KB).
- [ ] Vídeo final creado en Google Flow y copiado como `keruv-banner.mp4` (pendiente del archivo exportado).
- [ ] Asegurar conteo humano de miembros independiente del bot.
- [ ] Conectar reglas de moderación en endpoints y RLS.
- [ ] Diseñar e implementar autoría de sistema segura para mensajes.
- [ ] Ejecutar suite de pruebas y build. La rama ya tenía un contrato de CI fallido `community-user-audio-controls` antes de la integración del perfil inicial; no asumir que el build queda aprobado sin ejecutar y revisar la suite completa.

