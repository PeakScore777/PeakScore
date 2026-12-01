# PEAK GUARD — Contexto y plan de los bots de seguridad

> Especificación inicial de producto/arquitectura. Primer bot: FIREWALL.  
> Repositorio: `PeakScore777/PeakScore` · Rama: `feat/founder-intro`.  
> Este documento no significa que los bots ya estén desplegados.

## 1. Objetivo y principios

PEAK GUARD es el sistema de seguridad y moderación de PeakScore. Tendrá seis módulos especializados, cada uno con identidad visual y perfil propio como una cuenta de bot de Discord. Comparten un núcleo de coordinación, pero tienen responsabilidades y permisos separados.

Los bots podrán aparecer como autores de mensajes y publicar avisos útiles. No deben conversar entre sí ni llenar los chats de alertas: lo público será excepcional; los detalles técnicos irán a un canal privado de seguridad/auditoría.

Principios:
- Controles críticos siempre en backend; el frontend solo comunica el resultado.
- Reglas deterministas (roles, enlaces, velocidad, repetición) deben funcionar sin IA ni APIs pagas.
- Cada bot es una identidad de sistema/no-login; no crear usuarios humanos falsos ni credenciales reutilizables.
- Permisos mínimos por módulo. Los bots no cambian su propia configuración, no se conceden permisos ni se autoelevan.
- IA opcional para apoyar clasificación y revisión; nunca ejecuta expulsiones permanentes por sí sola.
- Toda acción deja evidencia, motivo, fecha, actor y resultado auditable.
- El camino síncrono debe ser rápido; análisis pesado se procesa de forma asíncrona.

## 2. Los seis perfiles oficiales

Cada perfil debe tener avatar, nombre visible, identificador único, insignia `BOT`, etiqueta `Bot oficial de PeakScore`, biografía, acento visual, estado y capacidades. No tendrá campos editables por usuarios normales. Se abrirá con el mismo patrón de perfil de la comunidad y aparecerá en una sección `Bots oficiales` de la lista de miembros.

| Bot | Usuario | Misión | Comunicación |
|---|---|---|---|
| SENTINEL | `@sentinel` | Anti-raid, patrones de altas sospechosas y protección temporal | Aviso público solo ante incidente colectivo |
| FIREWALL | `@firewall` | Puerta de entrada de mensajes/perfiles, enlaces, spam, frecuencia y filtros básicos | Avisos individuales; público solo si afecta a toda la comunidad |
| PHANTOM | `@phantom` | Accesos indebidos, saltos de permisos y señales de intrusión | Alertas relevantes; normalmente privadas |
| AEGIS | `@aegis` | Insultos, acoso, amenazas, advertencias y expedientes | Advertencias privadas; nunca exhibir al usuario |
| VAULT | `@vault` | Auditoría de datos, roles, RLS, privilegios y accesos sensibles | Canal privado de auditoría |
| OVERWATCH | `@overwatch` | Correlación, deduplicación y resumen de incidentes | Avisos colectivos excepcionales y canal privado |

### Perfil inicial: FIREWALL

- **Nombre:** FIREWALL
- **Usuario:** `@firewall`
- **Insignia:** `BOT · Seguridad`
- **Biografía:** `Protejo los chats y perfiles de PeakScore. Bloqueo enlaces no autorizados, spam y contenido que incumple las normas de la comunidad.`
- **Acento:** rojo/rojo-naranja sobre grafito y acero; evitar morado/azul.
- **Avatar oficial inicial:** `public/images/bots/firewall-avatar.svg` (emblema SVG optimizado, 512 × 512).
- **Personalidad:** breve, neutral, clara y sin sarcasmo.
- **Funciones:** autorización por rol, bloqueo de enlaces, anti-flood, repetición, menciones abusivas, validación de campos de perfil y avisos discretos.

### Biografías y acentos de los otros bots

- **SENTINEL:** “Vigilo patrones de acceso sospechosos y protejo la comunidad ante ataques coordinados.” Acero y naranja de alerta.
- **PHANTOM:** “Detecto intentos de acceso indebido y actividad que busca saltarse los permisos de PeakScore.” Grafito y plata.
- **AEGIS:** “Ayudo a mantener conversaciones respetuosas y registro las infracciones de las normas de convivencia.” Acero y dorado tenue.
- **VAULT:** “Superviso los permisos y los accesos a los datos para proteger la información de la comunidad.” Acero con verde de seguridad muy medido.
- **OVERWATCH:** “Reúno señales de seguridad y preparo informes claros para el equipo de moderación.” Grafito y plata con señal ámbar.

### Modelo de identidad

Las identidades deben ser cuentas de sistema sin inicio de sesión humano. No crear usuarios falsos con contraseñas conocidas ni entregarles `service_role`. Antes de modificar mensajes, auditar el esquema actual de autores/perfiles. Si los mensajes actuales exigen un `profiles.id`, diseñar una identidad de sistema y un tipo de autor explícito sin romper mensajes históricos.

## 3. Política estricta de enlaces

**Los estudiantes no pueden publicar enlaces externos en ningún espacio de la comunidad. Sin excepciones por antigüedad, nivel, cantidad de mensajes o verificación.** Pueden conversar normalmente, pero no publicar URLs, dominios, invitaciones ni identificadores de redes sociales usados para dirigir tráfico externo.

| Rol | Enlaces en chat | Biografía/firma/estado | Promoción externa |
|---|---|---|---|
| Founder | Permitidos por política | Permitidos por política | Solo con autorización explícita |
| Admin | Permitidos por política | Permitidos por política | Solo con autorización explícita |
| Moderador | Permitidos por política | Permitidos por política | Solo con autorización explícita |
| Profesor PeakScore | Permitidos por política | Permitidos por política | Solo contenido relacionado con PeakScore y reglas internas |
| Estudiante | **Bloqueados** | **Bloqueados** | **Bloqueada** |

El permiso de enlaces de los roles de confianza no autoriza spam, phishing, malware, acortadores sospechosos ni publicidad de preICFES competidores. Los enlaces de staff también respetan listas permitidas/rechazadas y límites de frecuencia. Excepciones de dominios/campañas requieren autorización expresa del Founder y registro.

Aplicar el filtro a mensajes, respuestas, hilos, biografía, firma visual, estado, nombre visible y todos los endpoints alternativos de edición. No limitarse a buscar `http`: normalizar Unicode, retirar caracteres invisibles, analizar dominios/URLs, Markdown, invitaciones, `www`, esquemas, separadores y evasiones comunes. Evitar bloqueos de palabras corrientes. Los eventos internos no deben exponer datos privados al público.

## 4. Insultos y advertencias

Distinguir el uso ofensivo de una mención legítima en una explicación académica, cita o reporte. Amenazas, acoso grave y ataques discriminatorios se bloquean/escalan inmediatamente; no esperan a acumular advertencias.

Escalamiento inicial propuesto para infracciones leves/repetidas:
1. Primera: bloquear el mensaje y mostrar aviso educativo.
2. Segunda: advertencia formal registrada.
3. Tercera: restricción de escritura de 10 minutos.
4. Cuarta: restricción de 1 hora.
5. Reincidencia posterior: expediente para revisión humana y posible restricción superior.

Founder configura umbrales y ventana de reincidencia/caducidad. El usuario consulta advertencias activas y motivos; moderadores revisan falsos positivos. AEGIS recomienda decisiones en casos ambiguos. FIREWALL aplica reglas deterministas. Ninguna IA impone expulsiones permanentes.

## 5. Verificación antes de escribir

Ningún usuario escribe en los chats comunitarios hasta que el backend confirme los requisitos configurados:
1. Correo verificado.
2. Teléfono verificado por OTP.
3. Normas aceptadas y ninguna restricción activa.
4. Controles de velocidad/antifraude satisfechos.
5. FIREWALL habilita el permiso de escritura.

El teléfono nunca aparece en perfiles, chats ni vistas normales de moderación. Minimizar su retención y guardar estado/referencia protegida.

**Bloqueo de lanzamiento:** Supabase Auth admite OTP por SMS, pero requiere un proveedor y límites de envío/verificación. SMS no debe asumirse gratuito. Antes de activarlo en producción, elegir proveedor, comprobar costes/cuotas para Colombia, límites, recuperación y protección contra abuso. En desarrollo usar números de prueba/mock, no SMS reales en bucle. El teléfono reduce cuentas desechables pero no evita cuentas múltiples; combinar con límites por número, IP/sesión, antigüedad y velocidad de registro. No usar huellas invasivas del dispositivo.

## 6. Cómo hablan los bots

Los bots aparecen como autores de sistema, con avatar, nombre y badge `BOT`.
- Bloqueos/advertencias/requisitos de verificación: aviso individual discreto.
- Eventos técnicos y evidencia: canal privado de seguridad.
- Aviso público: solo incidente colectivo, modo de protección, interrupción o comunicado relevante.
- Agrupar eventos repetidos, deduplicar alertas y limitar frecuencia.
- Nunca publicar evidencia sensible, teléfonos o detalles que faciliten evadir filtros.

Mensajes iniciales de FIREWALL:
- **Enlace no permitido:** “No se publicó tu mensaje porque contiene un enlace externo no permitido para tu rol. Puedes consultar las normas de la comunidad.”
- **Spam/flood:** “Tu mensaje no se publicó porque estás enviando contenido demasiado rápido o repetido. Espera un momento antes de volver a intentarlo.”
- **Perfil con enlace:** “No se guardaron los cambios porque tu perfil contiene un enlace externo no permitido para tu rol.”
- **Verificación pendiente:** “Para escribir en la comunidad primero debes completar la verificación de tu cuenta en Ajustes.”

## 7. Arquitectura técnica

Adaptar tras auditar el esquema y migraciones existentes; no duplicar tablas por asumir nombres.

### Camino síncrono de mensajes
1. Next.js valida sesión y obtiene el rol desde fuente confiable.
2. Backend valida verificación, sanciones y permisos del canal.
3. FIREWALL normaliza y revisa texto, enlaces, velocidad, duplicados y menciones.
4. Si falla, rechaza antes de insertar y registra un evento mínimo.
5. Si pasa, inserta el mensaje y emite evento de auditoría.
6. Análisis adicional se encola para AEGIS/SENTINEL/OVERWATCH sin bloquear el envío normal.

### Edición de perfil
1. Backend determina el rol real.
2. Valida campos editables y límites de tamaño.
3. FIREWALL bloquea enlaces en los campos de estudiantes.
4. Persiste solo después de validar el cambio completo.
5. Registra intentos bloqueados y decisiones.

### Límites de confianza
- Nunca confiar en rol enviado por cliente, `user_metadata` editable o banderas del navegador.
- RLS en tablas expuestas y privilegio mínimo en funciones.
- Claves `service_role`/secret solo en servidor.
- FIREWALL no necesita permiso para borrar la comunidad ni cambiar roles.
- Idempotencia en eventos y acciones para evitar sanciones duplicadas.
- Cola/outbox para análisis pesado; la ruta síncrona no espera a IA.

Entidades a evaluar (solo tras auditar las existentes): `community_bot_profiles`, `community_security_events`, `community_moderation_cases`, `community_member_restrictions`, `community_user_strikes`, `community_rate_limit_buckets`, `community_guard_rules`, `community_bot_actions`. Los nombres son propuestas, no migraciones aprobadas.

## 8. Orden de implementación

### Fase 0 — Auditoría
- Leer perfiles, roles, mensajes, canales, menciones, RLS y migraciones.
- Enumerar todos los endpoints/server actions de escritura y edición.
- Comprobar cómo se abre/renderiza un perfil desde un mensaje o miembro.
- Revisar tests, rama y despliegue antes de cambiar aplicación.

### Fase 1 — FIREWALL (empezamos aquí)
1. Crear perfil oficial de sistema `@firewall` y su avatar.
2. Mostrar insignia `BOT` y ubicarlo en `Bots oficiales`.
3. Crear un servicio central de reglas para mensajes y perfiles.
4. Aplicar permisos de enlaces por rol; estudiantes bloqueados en todos los campos.
5. Añadir anti-flood, repetición, límites y menciones.
6. Añadir avisos discretos, eventos y controles configurables por Founder.
7. Probar bypasses por endpoints alternos, mutación desde cliente y concurrencia.

### Fase 2 — Verificación
- Gates de correo/teléfono y elegibilidad de escritura.
- Proveedor SMS solo después de revisar costes/cuotas en Colombia.
- Rate limits, cooldown OTP, recuperación y observabilidad.

### Fase 3 — AEGIS
- Advertencias, ventana de reincidencia, revisión y apelación.
- IA opcional y no bloqueante; reglas básicas siguen funcionando sin ella.

### Fase 4 — SENTINEL
- Ráfagas de registro, actividad coordinada y protección temporal.

### Fase 5 — PHANTOM, VAULT y OVERWATCH
- Auditorías de autorización/RLS, eventos privilegiados, correlación y respuesta.

## 9. Pruebas de aceptación de FIREWALL

- Estudiante verificado puede enviar texto normal.
- Estudiante no puede enviar enlaces por chat, respuestas, hilos ni endpoints alternativos.
- Estudiante no puede guardar URL/dominios ni referencias de redes que funcionen como promoción en biografía, firma, estado u otros campos cubiertos.
- Founder/Admin/Moderador/Profesor pueden compartir enlaces conforme a política y listas; no pueden inundar chats ni publicar enlaces maliciosos.
- Unicode invisible, Markdown, texto ofuscado y enlaces camuflados no evaden filtros.
- Un mensaje bloqueado nunca se inserta.
- El usuario recibe feedback privado/discreto; otros miembros no ven el contenido bloqueado.
- Los eventos se agrupan; no llenan el chat.
- Cambiar el rol desde el cliente no desbloquea permisos.
- Ningún bot puede autoelevarse ni expulsar permanentemente.
- Reglas básicas funcionan sin IA y el camino normal de escritura conserva baja latencia.

## 10. Fuentes
- Discord Auto Moderation: https://discord.com/safety/auto-moderation-in-discord
- Security Bot (anti-raid, anti-spam, verificación, anti-link, logging): https://securitybot.gg/
- Supabase Phone Login / OTP: https://supabase.com/docs/guides/auth/phone-login
- Supabase Auth Rate Limits: https://supabase.com/docs/guides/auth/rate-limits
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security

## Estado
- [x] Elegido FIREWALL como primer bot.
- [x] Nombre, usuario, badge, biografía y acento visual definidos.
- [x] Avatar vectorial oficial incorporado en `public/images/bots/firewall-avatar.svg`.
- [x] Ficha de sistema de solo lectura integrada al directorio global de miembros en escritorio y móvil; al pulsarla abre el perfil oficial.
- [ ] Auditar el modelo actual de perfiles/mensajes, endpoints y RLS.
- [ ] Persistir la identidad de sistema en backend, sin cuenta humana de autenticación.
- [ ] Integrar FIREWALL como autor de mensajes mediante un canal interno seguro; todavía no puede publicar en los chats.
- [ ] Implementar y probar filtros de mensajes/perfiles.
- [ ] Definir proveedor y coste de OTP antes de activar SMS en producción.
- [ ] Validar build completo. El CI actual queda bloqueado por el contrato preexistente `community-user-audio-controls`, que ya fallaba en el commit padre anterior a esta integración.
