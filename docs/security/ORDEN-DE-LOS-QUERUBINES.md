# ORDEN DE GUARDIANES CELESTIALES — Seguridad de PeakScore

> Diseño de producto y arquitectura. Primer guardián: **KÉRUV, Ofanim del Umbral**.  
> Repositorio: `PeakScore777/PeakScore` · Rama: `feat/founder-intro`.  
> El avatar Ofanim vectorial y el MP4 exportado para el banner están integrados al perfil. La migración de protección de mensajes ya está aplicada en Supabase PeakScore el 1 de diciembre de 2026. KÉRUV no publica como autor de sistema.

## 1. Identidad y concepto

La **Orden de Guardianes Celestiales** es la familia de guardianes digitales de PeakScore. No son cuentas humanas, no tienen contraseña, no pueden iniciar sesión y no deben compartir una cuenta real. Cada guardián tiene nombre, avatar, banner, biografía, badge de sistema y una misión específica.

La inspiración visual es celestial, solemne y protectora: un ojo central rodeado por anillos orbitales entrelazados, geometría sagrada, oro antiguo, marfil, plata y fondos grafito. KÉRUV es una entidad no humana; no debe convertirse en una persona ni en un ángel humano. Evitar estética de antivirus genérico, robots, calaveras, emojis y paletas moradas/azules.

La Orden usa seis identidades originales:

| Nombre | Título | Misión |
|---|---|---|
| KÉRUV | Ofanim del Umbral | Protege mensajes y perfiles: enlaces no autorizados, spam, flood y validaciones previas a publicación |
| OREN | Guardián del Firmamento | Detecta ráfagas de registros, raids y actividad coordinada |
| ELIOR | Guardián de la Llave | Vigila autorizaciones, accesos indebidos, escaladas de privilegio y bypasses |
| RAFAEL | Serafín de la Restauración | Promueve la convivencia: advierte ante ataques personales y amenazas explícitas, registra reincidencias y remite casos al Founder para revisión humana |
| LUMEN | Guardián del Archivo | Auditoría de datos, privacidad, RLS, privilegios, cambios de roles y accesos sensibles |
| NÉBIR | Guardián de la Vigilia | Coordina eventos, correlaciona incidentes y entrega informes al equipo de moderación |

Los guardianes son identidades de sistema, no usuarios humanos. RAFAEL toma su nombre del ángel Rafael del libro de Tobías; su apariencia de Serafín de seis alas es una interpretación artística inspirada en Isaías 6, no una afirmación de que el texto bíblico identifique a Rafael como Serafín.

## 2. KÉRUV — primer perfil oficial

- **Nombre visible:** KÉRUV
- **Identificador visible:** `@keruv`
- **Título:** Ofanim del Umbral
- **Badge:** `OFANIM`
- **Estado de interfaz:** `Protección de mensajes · Ofanim del Umbral` (estado visual, no telemetría real)
- **Biografía:** `Soy Kéruv, guardián celestial inspirado en los Ofanim. Protejo los mensajes frente a enlaces externos no autorizados, spam repetitivo y envíos acelerados.`
- **Paleta:** oro antiguo `#D6B56C`, marfil, plata, grafito oscuro.
- **Avatar fijo:** `public/images/bots/keruv-avatar.svg`
- **Banner fijo:** `public/images/bots/keruv-banner.mp4`
- **Póster/fallback del banner:** `public/images/bots/keruv-banner-poster.svg` (vectorial, estático, 16:9)

### Cómo actualizar solo avatar y banner

No uses el editor de banners de los miembros. Los recursos de KÉRUV son estáticos del repositorio y su ficha usa rutas fijas:

1. En Visual Studio Code, abre `public/images/bots/`.
2. Usa `keruv-avatar.svg` como recurso vectorial de perfil. Está diseñado en cuadrado con el ojo y los anillos centrados, sin cuerpo humano y sin perder nitidez al escalar.
3. El banner activo es `keruv-banner.mp4`, el vídeo exportado y guardado en la rama. La ficha lo reproduce en silencio, en bucle y con `keruv-banner-poster.svg` como imagen inmediata mientras carga.
4. Sube los dos archivos por GitHub a `feat/founder-intro`. No hay que cambiar componentes, rutas ni base de datos.
5. El banner MP4 utiliza `keruv-banner-poster.svg` para mostrar una imagen nítida mientras el vídeo carga.

El avatar Ofanim y los recursos de banner se sirven desde rutas estáticas. El vídeo MP4 conserva la animación exportada de Flow; el póster SVG muestra la identidad mientras carga, y el preload limitado a metadatos reduce descargas innecesarias.

### Prompt preparado para Google Flow

El banner que acompaña al perfil usa MP4 en 16:9. Para generar una nueva versión en Flow, adjunta el avatar como referencia y usa esta instrucción:

> Wide cinematic fantasy banner for KÉRUV, an original celestial Ophanim guardian of PeakScore. A single radiant golden eye floats at the exact center, surrounded by several large interlocking antique-gold and silver orbital rings on different axes, engraved with subtle sacred geometry and tiny eye motifs. The rings rotate slowly and independently around the central eye; the eye blinks once and pulses with warm ivory-gold light. The entity remains an eye and rotating rings for the entire clip. No person, no humanoid, no human face, no head, no torso, no body, no robot, no wings. Deep charcoal celestial sanctuary, soft golden volumetric light, restrained drifting particles, premium realistic 3D materials, symmetrical and protective, polished but not overexposed. Camera almost locked with gentle cinematic parallax, smooth motion, consistent proportions, seamless-feeling loop. No text, no logo, no watermark, no cuts, no extra characters.

Pega el prompt y adjunta también el archivo del avatar en el panel de referencias/ingredients. Pegar solo el texto no entrega a Flow una referencia visual.

### Segundo guardián: RAFAEL

- **Nombre visible:** RAFAEL
- **Identificador visible:** `@rafael`
- **Título:** Serafín de la Restauración
- **Badge:** `SERAFÍN`
- **Estado de interfaz:** `Convivencia y restauración · Serafín`
- **Biografía:** `Soy Rafael, Serafín de la Restauración de PeakScore. Cuido la convivencia, detecto insultos, acoso y amenazas, y emito advertencias preventivas. La reincidencia se remite al equipo de moderación para revisión humana.`
- **Avatar fijo:** `public/images/bots/rafael-avatar.webp`
- **Banner fijo:** `public/images/bots/rafael-banner.mp4`
- **Paleta:** marfil, oro antiguo y grafito oscuro.

#### Función real de RAFAEL

RAFAEL se ejecuta en PostgreSQL después de insertar un mensaje en `community_messages`. La versión actual utiliza reglas deterministas y conservadoras para reconocer amenazas explícitas, amenazas de doxxing/seguimiento, ataques directos, insultos aislados, algunas variantes leetspeak y ciertos patrones de acoso. Excluye prefijos frecuentes de explicación, cita y reporte para evitar convertir automáticamente una denuncia en una infracción. No utiliza un clasificador de IA y no representa cobertura completa de insultos, acoso contextual, ironía o amenazas implícitas.

- Publica una advertencia en el mismo canal. Solo la reciben los miembros que ya pueden leer ese canal según RLS.
- El aviso se publica como un mensaje ordinario del chat, con la identidad, avatar, hora e insignia `APP` de RAFAEL. El cuerpo incluye una mención interna segura `@{user_id|account_name}` que el frontend muestra como `@account_name`; no se presenta como tarjeta de registro ni embed de moderación.
- Cuenta advertencias por usuario en una ventana móvil de 30 días.
- En la tercera advertencia ordinaria, añade o actualiza un caso en una cola privada de revisión del Founder. Las amenazas explícitas y posibles exposiciones de datos se remiten a revisión humana prioritaria desde la primera detección.
- El registro privado conserva categoría, IDs, fechas y número de advertencias; no guarda el cuerpo original del mensaje.
- El Founder puede consultar la cola mediante `/api/admin/community/rafael-review-queue` y cerrar un caso con una resolución.
- RAFAEL no borra, bloquea ni retiene mensajes; tampoco aplica baneos, expulsiones o silencios automáticamente. Las sanciones requieren revisión humana y el flujo de moderación existente.

El trigger solo se ejecuta al insertar mensajes nuevos. Editar un mensaje antiguo no crea advertencias adicionales. Los patrones deben ampliarse con fixtures y pruebas de falsos positivos antes de activar categorías más ambiguas.

## 3. Identidad de sistema: qué cuenta usa

**KÉRUV no usa ninguna cuenta de usuario de Supabase Auth.** Su `system-guardian:keruv` es una identidad sintética solo de presentación en el frontend, no un UUID humano ni un registro de `auth.users` o `public.profiles`. Por tanto:
- No tiene email, contraseña, sesión, número de teléfono ni tokens de inicio.
- No hereda el rol de Founder/Admin ni los permisos de una persona.
- Su perfil es de solo lectura y los miembros no pueden editarlo.
- El estado `Protección de mensajes` describe la función programada; no significa que la migración ya esté desplegada ni que exista un worker autónomo.

Este modelo sirve para mostrar avatar, banner, perfil y badge sin falsificar una persona. Los guardianes no se insertan en `auth.users`, `profiles` ni `community_messages`; los avisos se guardan en `community_bot_messages`, con `bot_key` validado y escrituras desde triggers o backend confiable. La FK y las políticas de `community_messages.author_id` siguen reservadas a autores humanos. No insertar IDs sintéticos en `community_messages` ni usar la cuenta del Founder como autor del bot. La tabla `community_bot_messages` mantiene la salida administrativa de KÉRUV privada y permite que los avisos de RAFAEL se lean solo en los canales que el miembro ya puede consultar por RLS.

## 4. Protección que sí ejecuta KÉRUV

La migración `supabase/migrations/20261201162056_keruv_message_guard.sql` instala un trigger en PostgreSQL sobre `community_messages`. La protección corre también cuando un cliente intenta insertar directamente desde Supabase; no depende de que el frontend muestre un aviso. La migración `20261201162056` ya figura aplicada en el proyecto PeakScore. Se apoya en el rate limit existente (5 mensajes por minuto) y evita crear un segundo contador redundante.

- Bloquea URLs externas en mensajes de estudiantes y miembros regulares. Los roles `fundador`, `administrador`, `moderador`, `profesor` y `docente` pueden compartir enlaces, pero siguen sujetos al límite antiflood.
- Normaliza algunos intentos comunes de ofuscar enlaces: puntos entre corchetes/paréntesis, expresiones `dot`/`punto`, caracteres invisibles y espacios insertados en URLs.
- Complementa el rate limit existente de PostgreSQL (5 mensajes por minuto) bloqueando mensajes normalizados sustancialmente idénticos durante 12 segundos en el mismo canal.
- Detecta enlaces camuflados (`hxxp`, puntos entre corchetes, `dot`/`punto`), acortadores conocidos, destinos IPv4 y URLs con credenciales incrustadas. Los destinos sospechosos se bloquean también para staff.
- Protege biografías y estados de perfil de miembros regulares contra enlaces externos; los acortadores y destinos IP sospechosos se rechazan para todos los roles.
- Limita a cinco menciones directas únicas por mensaje para miembros regulares, sin contar dos veces la misma cuenta.
- El filtro de enlaces también se ejecuta al editar el cuerpo. La detección de duplicados se aplica a nuevas publicaciones. No almacena el texto bloqueado ni usa un proveedor de IA externo.
- Las restricciones temporales y permisos de acceso siguen siendo responsabilidad de RLS y de los procedimientos existentes. KÉRUV no expulsa ni silencia automáticamente a personas.

**Límite actual:** esto es un guardián determinista de mensajes, no un clasificador de IA ni un sistema completo de moderación de perfiles, raids o amenazas. La identidad de autor de sistema sigue desactivada; KÉRUV no publica haciéndose pasar por una persona.

## 5. Extensiones pendientes de protección

### Enlaces por rol

La migración actual bloquea enlaces en los mensajes de chat de miembros regulares. La moderación de enlaces en biografías, firmas visuales, estados y otros campos de perfil aún requiere conectarse a sus endpoints específicos; no afirmar que esos campos están protegidos por el trigger de mensajes.

Founder, Admin, Moderador y Profesor PeakScore pueden compartir enlaces según las reglas internas, pero no spam, phishing, malware, acortadores sospechosos ni promoción de preICFES competidores. Los permisos se determinan en backend desde los roles reales, nunca desde valores enviados por el navegador. Cualquier allowlist de dominios requiere configuración del Founder y auditoría.

El filtro de mensajes implementado normaliza algunas variantes comunes de puntos, espacios y caracteres invisibles antes de comprobar URLs. La cobertura de otros formatos de enlaces ofuscados debe probarse y ampliarse con casos reales.

### Spam, flood y menciones

- Implementado en mensajes: el trigger existente limita a 5 publicaciones por minuto por usuario.
- Implementado en mensajes: cooldown de 12 segundos para mensajes idénticos normalizados de 12 o más caracteres; también se detectan fragmentos sustanciales repetidos tres veces en un solo mensaje.
- Implementado en mensajes: máximo de cinco menciones únicas directas por publicación para miembros regulares; repetir la misma mención no consume otro cupo.
- La detección de raids entre varias cuentas, cuentas desechables y abuso coordinado de endpoints de perfil aún está pendiente.
- Los límites de carga de imágenes existentes continúan funcionando por separado.

### Requisitos antes de escribir

El backend debe comprobar correo verificado, teléfono verificado si se activa esta política, aceptación de normas, ausencia de restricciones y límites antifraude. El teléfono nunca se muestra en perfiles ni chats.

**OTP por SMS no se considera gratuito por defecto.** Antes de activarlo, verificar proveedor, cuota, coste para Colombia, límites y recuperación. No activar facturación ni enviar OTP en bucles. Mantener un entorno de pruebas sin SMS real.

### Advertencias y moderación

KÉRUV actualmente rechaza mensajes que infringen las reglas deterministas, pero no emite advertencias, no crea expedientes, no clasifica amenazas con IA y no aplica expulsiones o silencios automáticos. Esas funciones quedan para una fase posterior con revisión humana y permisos del backend.

## 6. Arquitectura y fronteras de confianza

- Next.js autentica la sesión humana y obtiene sus roles desde fuentes fiables.
- KÉRUV ejecuta controles deterministas de forma síncrona antes de insertar mensajes o guardar perfiles.
- La clasificación pesada se procesa en segundo plano y no bloquea cada mensaje.
- RLS sigue siendo la frontera de seguridad para tablas públicas.
- Las claves secretas y `service_role` permanecen exclusivamente en servidor.
- Cada evento registra regla, motivo, actor, objetivo, fecha y resultado con datos mínimos.
- Acciones idempotentes; un mismo evento no debe duplicar advertencias o sanciones.
- Ningún guardián puede cambiar su propia política, asignarse roles, autoelevarse o eliminar la comunidad.

Tablas a evaluar tras la auditoría, sin duplicar las existentes: `community_security_events`, `community_moderation_cases`, `community_member_restrictions`, `community_user_strikes`, `community_rate_limit_buckets`, `community_guard_rules`, `community_bot_actions`, y una tabla/autoría de sistema para publicaciones internas.

## 7. Orden de implementación

1. **KÉRUV:** identidad visual, perfil de solo lectura y rutas fijas de avatar/banner (capa visual actual).
2. **KÉRUV:** filtros de enlace por rol, spam/flood, validación de perfiles y rate limiting en backend.
3. **KÉRUV:** identidad de autor de sistema segura y mensajes de aviso, sin suplantar usuarios.
4. **RAFAEL:** advertencias deterministas, revisión humana, apelaciones y escalamiento de convivencia.
5. **OREN:** anti-raid, señales de cuentas desechables y contención temporal.
6. **ELIOR y LUMEN:** auditoría de autorización, RLS, privilegios y privacidad.
7. **NÉBIR:** correlación, deduplicación y resumen de incidentes.

## 8. Pruebas de aceptación visual para KÉRUV

- Aparece bajo `Guardianes` en la lista global de miembros, en desktop y móvil.
- No cuenta como miembro humano ni altera el número de estudiantes.
- Al pulsarlo abre su ficha de solo lectura sin llamar a `/api/community/profile/:id` ni buscar un UUID.
- El avatar se carga desde `/images/bots/keruv-avatar.svg`.
- El banner intenta cargar `/images/bots/keruv-banner.svg` y muestra el póster mientras no exista o no cargue.
- El perfil no muestra controles para editar avatar/banner ni permite asignar cosmetics por usuarios.
- Reemplazar los dos archivos en el repositorio no requiere migración Supabase.

## 9. Estado real

- [x] Nombre y biografía de KÉRUV definidos.
- [x] Identidad de sistema virtual integrada al directorio global de la comunidad.
- [x] Sección visual `Guardianes` separada de los miembros humanos.
- [x] Perfil de KÉRUV de solo lectura y rutas fijas para avatar/banner configuradas.
- [x] Avatar Ofanim SVG vectorial, con recorte óptico centrado y escalable, en `public/images/bots/keruv-avatar.svg`.
- [x] Póster estático SVG 16:9, a juego con el Ofanim, en `public/images/bots/keruv-banner-poster.svg` (~3,8 KB).
- [x] Banner MP4 de Flow integrado desde `public/images/bots/keruv-banner.mp4` (~1,59 MB), con reproducción silenciosa y poster de respaldo.
- [ ] Asegurar conteo humano de miembros independiente del bot.
- [x] KÉRUV endurecido en Supabase: normalización de `hxxp`, puntos camuflados y dominios escritos, detección de acortadores/IP/URLs con credenciales, protección de biografía/estado, cinco menciones únicas y duplicados normalizados durante 12 segundos.
- [x] RAFAEL integrado como segundo guardián visual con perfil de solo lectura, avatar WebP y banner MP4.
- [x] RAFAEL clasifica amenazas explícitas, doxxing/seguimiento, ataques personales directos, insultos aislados y variantes limitadas de leetspeak; excluye prefijos comunes de cita/reporte.
- [x] Las amenazas clasificadas como severidad alta se remiten a revisión humana prioritaria desde el primer evento; las advertencias ordinarias siguen el umbral de tres en 30 días.
- [x] RAFAEL registra advertencias mínimas y remite reincidencias a una cola privada de revisión del Founder; no aplica sanciones automáticamente.
- [x] Cola de revisión de RAFAEL protegida y API privada para consultar/cerrar casos.
- [ ] Ampliar cobertura contextual/lingüística con fixtures y medición de falsos positivos.
- [ ] Diseñar autoría de sistema más amplia para futuros guardianes, si necesitan publicar otros tipos de eventos.
- [ ] Ejecutar suite de pruebas y build. La rama ya tenía un contrato de CI fallido `community-user-audio-controls` antes de la integración del perfil inicial; no asumir que el build queda aprobado sin ejecutar y revisar la suite completa.

