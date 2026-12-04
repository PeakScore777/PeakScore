# PeakScore Community — siguiente fase de blindaje

Fecha: 2026-12-04  
Rama: `feat/community-sentinel-revocation-2026-12-04`  
Alcance: documentación de investigación y verificación; no activa controles nuevos ni sustituye validación de staging.

## Estado verificado en código

Se inspeccionaron:
- `app/api/community/messages/route.ts`
- `app/api/community/attachments/route.ts`
- `app/api/community/miguel/security/route.ts`
- `app/api/community/moderation/route.ts`
- `lib/security/request-guards.ts`
- `supabase/migrations/20261203004058_miguel_raid_guardian.sql`
- `supabase/migrations/20261203004111_miguel_phase_two_security_controls.sql`
- pruebas `tests/miguel-raid-guardian-contract.test.mjs`, `tests/miguel-phase-two-security.test.mjs`, `tests/guardian-moderation-hardening.test.mjs` y `tests/community-live-security-contract.test.mjs`.

Defensas observadas:
- Mutaciones de mensajes, adjuntos y moderación verifican origen, usuario, cuerpo acotado y, según endpoint, límites de velocidad.
- El limitador compartido usa RPC de PostgreSQL y falla cerrado si no está disponible.
- Adjuntos tienen límites de bytes, tipos raster admitidos, saneamiento/re-encode y límites en base de datos.
- MIGUEL detecta ráfagas de cuentas nuevas, serializa el conteo con advisory lock y aplica contención temporal reversible en canales globales, incluidos edits, comentarios, reacciones y votos.
- MIGUEL observa ráfagas de acciones administrativas y aplica contención a operaciones sensibles en la base de datos.
- Las funciones privilegiadas inspeccionadas declaran `SECURITY DEFINER SET search_path = ''`; las tablas de incidentes tienen RLS y revocación de grants directos.
- Hay pruebas de contrato para la mayoría de estos invariantes.

Límites de esta verificación:
- Una prueba de contrato estática no demuestra que la migración esté aplicada, que la ruta esté desplegada o que una política sea correcta en producción.
- Los documentos existentes mencionan rutas de autenticación alternativas (Google OAuth) que deben incluirse en step-up CAPTCHA y no debe proclamarse CAPTCHA adaptativo hasta probarlo.
- El escaneo raster no es antivirus ni análisis de malware.
- No se confirmó en esta revisión el estado completo de LiveKit token minting/revocation en producción ni cada canal Realtime.

## Controles de siguiente etapa priorizados

### P0 — identidad, roles y sesiones
1. Revisar todas las decisiones de autorización contra roles server-controlled/tabla privada; nunca usar `user_metadata` editable por el usuario como fuente de permisos.
2. Auditar cambio de rol, expulsión, timeout, suspensión y revocación: cada uno debe invalidar/denegar sesiones de app, tokens de LiveKit y permisos Realtime anteriores.
3. Para LiveKit: generar tokens cortos, limitar grant a la sala exacta y capacidades mínimas; reservar `roomAdmin` para servidor. En caso de sanción llamar RemoveParticipant/revocación en el servidor y denegar emisión de tokens nuevos consultando estado vigente.
4. Establecer versión de sesión/revocación en servidor para invalidar refresh/session tokens de la app en las rutas críticas.
5. Exigir MFA/step-up para Founder y acciones destructivas de alto impacto. No confiar en estado de UI.

### P0 — canales y realtime
1. Auditar `realtime.messages` y Broadcast/Presence por topic, extensión y tipo de operación. No permitir política genérica `USING (true)` en un canal global de chat multi-tenant.
2. Verificar aislamiento de espacios privados y globales: no basta con el UUID de canal provisto por el cliente; derivar permisos en servidor/SQL.
3. Revocar o refrescar autorización de socket cuando cambian roles, membresías, sanciones o ban.
4. Pruebas de fuga cruzada con dos usuarios, dos espacios, usuario expulsado y token/socket previo a la revocación.

### P1 — anti-automatización y abuso
1. Extender límites por IP, cuenta, bucket, canal y tipo de operación, sin depender solo de IP. Identidad derivada de sesión verificada; no crear fingerprint invasivo.
2. Añadir token bucket/leaky bucket distribuido, límites de concurrencia, jitter y backoff para ráfagas, y respetar Retry-After.
3. Aplicar cuotas diferenciadas para acciones costosas: creación de salas, emisión de tokens, adjuntos, reacciones, menciones, ediciones, invitaciones y búsquedas.
4. Añadir límites de tamaño y complejidad antes del parseo, controles de tiempo y límites de concurrencia de imágenes/audio.
5. Mantener contención temporal reversible y revisión humana para falsos positivos; no banear automáticamente por una sola señal.

### P1 — contenido y archivos
1. Continuar permitiendo únicamente raster validado si no hay scanner; rechazar SVG, HTML, PDF, ZIP, ejecutables y formatos no inspeccionados.
2. Verificar magic bytes además de MIME/extensión, límites de dimensiones/píxeles, re-encoding y bucket privado con rutas no adivinables.
3. Si se habilitan documentos, usar cuarentena y scanner en entorno aislado antes de publicación.
4. Auditar XSS persistente/reflejado en nombres, mensajes, bios, estados, embeds, alt text y metadatos; renderizar texto, nunca HTML proporcionado por usuarios.

### P1 — privilegios y Postgres
1. Inventariar tablas expuestas; exigir RLS y grants mínimos en todas las tablas, vistas, funciones y RPC.
2. Revisar `SECURITY DEFINER`: search_path vacío, nombres schema-qualified, EXECUTE revocado a PUBLIC/anon y otorgado explícitamente; no definirlas en schemas expuestos.
3. Auditar `WITH CHECK` además de `USING` en inserts/updates; comprobar que el usuario no pueda cambiar `author_id`, `space_id`, roles, estado o propietario.
4. Revisar triggers que puedan saltarse rutas API y funciones RPC ejecutables directamente.
5. No usar service-role en requests iniciados por usuario salvo una operación privilegiada estrecha y con autorización validada antes del bypass RLS.

### P2 — auditoría, observabilidad y recuperación
1. Log de seguridad con actor, operación, recurso, resultado, request ID, timestamp y razón; nunca tokens, contraseñas ni contenido sensible innecesario.
2. Alertas para fallas repetidas de auth, anomalías de roles, reconexiones tras sanción, alta de salas, mutaciones masivas y abuso de uploads.
3. Redactar secretos y datos personales; retención corta y acceso del Founder/auditor estrictamente controlado.
4. Runbooks: revocar sesión, desconectar participante, congelar escrituras globales, restaurar permisos y resolver falsos positivos.
5. Copias de seguridad y procedimiento de recuperación probado.

## Pruebas de aceptación requeridas

- Usuario A no puede leer/escribir datos de espacio privado B.
- Usuario que cambia su `user_metadata` no obtiene rol ni acceso adicional.
- Usuario expulsado no puede reconectar con token LiveKit viejo ni emitir otro token.
- Token LiveKit de un usuario normal no tiene `roomAdmin`, `roomCreate`, `roomList` ni capacidad no necesaria.
- Usuario conectado antes de revocar un permiso pierde el acceso Realtime tras el mecanismo de renovación/reconexión definido.
- Edición, adjunto, respuesta, reacción, voto y RPC no eluden holds, slowmode o membresía.
- Peticiones paralelas no superan los límites transaccionales.
- Fallo de limitador o de verificación de identidad falla cerrado en operaciones de escritura.
- Ninguna salida de error incluye secretos, JWT, stack trace o datos privados de otro usuario.
- Ejecutar todas las pruebas de seguridad, TypeScript, ESLint y build en el SHA final; luego ensayo en staging. No aplicar migraciones en producción por esta documentación.


## Realtime presence — audited 2026-12-04

The initial read-only inspection found that the browser created `community-presence` as a public channel and that no `presence` RLS policies existed at that point. Those findings are historical and have since been remediated in production.

Applied and verified:
- The client creates `community-presence` with `config.private: true`.
- Migration `20261204180555_community_presence_and_space_permission_revocation.sql` installs separate authenticated SELECT and INSERT policies for the exact `community-presence` topic. Both require enabled Community and effective global `view_channels`.
- Global restriction, PreICFES membership and PreICFES role changes publish self-only access events. Global role changes are covered by `20261204184359_community_global_role_access_events.sql`; the client closes its local Community chat/Presence channels and reloads.
- Contract tests cover the private client configuration, authorization predicates and revocation listener.

Operational residuals:
- The Dashboard setting `Realtime → Settings → Allow public access` is still not directly readable through the connected project tools. Do not change it globally without inventorying other public Realtime topics across PeakScore.
- Supabase caches Realtime authorization for established WebSocket connections. The event path closes a cooperative PeakScore client, but a hostile client can ignore it. It is not hard server-side socket revocation.
- Presence keys are client-selected and can be spoofed for display/roster purposes. Presence remains display-only and must never authorize actions, roles or access.
- The connected project's JWT expiry is 3,600 seconds (one hour). Supabase access tokens include a `session_id` claim that can be checked against `auth.sessions` on especially sensitive database operations. The current project has 16 session rows and no `not_after` values; this is consistent with default indefinite sessions. Add a measured, scoped `session_id` guard only to high-risk actions rather than every row-level policy, to avoid an unnecessary per-row database lookup.

Supabase official references:
- Realtime Authorization: https://supabase.com/docs/guides/realtime/authorization
- Realtime Settings: https://supabase.com/docs/guides/realtime/settings
- Realtime Presence: https://supabase.com/docs/guides/realtime/presence

## Auth hardening finding — leaked password protection

The project's live Security Issues check reports Supabase Auth leaked-password protection disabled. Enable it in Supabase Auth password security settings and test signup/password-reset UX; this is a project-level setting and has not been changed by this branch.


## Production audit addendum — 2026-12-04

### MIGUEL migration state clarified
A read-only query of the connected Supabase migration ledger confirms the MIGUEL database sequence is already applied:
- `20261203004058_miguel_raid_guardian`
- `20261203004104_miguel_raid_concurrency_and_edit_guard`
- `20261203004106_miguel_new_account_hold_status`
- `20261203004108_miguel_resolution_audit`
- `20261203004110_miguel_incident_detection_audit`
- `20261203004111_miguel_phase_two_security_controls`

The expected private incident and hold tables plus the status/resolution RPCs are present in the connected database. This verifies database migration state only; it does not prove that the matching frontend branch is deployed or that every UI/Realtime behavior has passed an end-to-end incident simulation. The current Vercel check reports an account deployment block, so client rollout remains unconfirmed.

### Realtime authorization and session lifetime
Supabase's current Realtime Authorization documentation states that authorization policies are calculated when a client joins a topic and cached for the connection. The cache is refreshed when a new JWT is sent to Realtime; otherwise the socket is disconnected when that JWT expires. A malicious client can ignore PeakScore's frontend channel-removal event. This is why client-side cleanup is useful UX, but not a strict server-side revocation guarantee.

Recommended next controls:
- Review the project's Auth JWT expiry and choose a safe short-lived window consistent with Supabase's documented refresh and clock-skew tradeoffs; do not arbitrarily set a 1–2 minute JWT.
- For highly sensitive server-side operations, validate the JWT `session_id` against `auth.sessions` so a deleted session is rejected even while a previously issued JWT has not expired.
- Test a hostile stale WebSocket after kick/ban in staging, including no client-side unsubscribe and reconnect with an old JWT.
- Presence data remains display/roster data only. The client chooses its Presence key, so it is not a trusted user identity and must never authorize actions.

### Supabase RLS/advisor findings interpreted
Read-only production queries and advisor output showed:
- 90 public-schema `SECURITY DEFINER` functions; 55 are executable by `authenticated`, and none of the audited public functions are executable by `anon`.
- The 55 signed-in RPCs are not automatically vulnerabilities. The inspected privileged community helpers have `search_path = ''` and delegate to private authorization checks. Do not revoke all authenticated RPCs blindly; audit each signature and caller before changing grants.
- One exception was confirmed: `public.ensure_current_user_season()` is a `SECURITY DEFINER` function with `search_path=public, pg_catalog`, although the committed migration `20261121014000_harden_community_live_session_ownership_and_definer_paths.sql` explicitly sets its path to empty. Its function body schema-qualifies application tables and checks `auth.uid()`, but production configuration has drifted from the intended hardened setting.
- Follow-up: generate a proper new migration through `supabase migration new` in a working checkout, set this function's search path back to empty, then test the season RPC and verify `pg_proc.proconfig`. No production mutation was made in this audit.
- The `rls_enabled_no_policy` advisor warning includes private-schema tables and public internal tables with no policies. The queried public no-policy tables have no direct SELECT/INSERT/UPDATE grant to `anon` or `authenticated`; this is restrictive, not a reason to add broad policies. Keep them closed.
- The advisor reports multiple permissive policies on several community tables, commonly the normal member policy plus a Founder override. Treat these as a performance/maintenance warning; inspect each policy's effective OR semantics before consolidating. Do not remove Founder access or create broad exceptions merely to silence the advisor.
- Supabase Auth currently reports leaked-password protection disabled. Enable it in Dashboard → Authentication → Password Security and test signup/password reset. The connected tools did not expose Auth config mutation, so it remains a manual project setting.

Official Supabase references:
- Realtime Authorization and policy caching: https://supabase.com/docs/guides/realtime/authorization
- JWT session claim and session validation: https://supabase.com/docs/guides/auth/jwts
- Password security / leaked password protection: https://supabase.com/docs/guides/auth/password-security
- Security advisor remediation for SECURITY DEFINER functions: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable

## Fuentes oficiales revisadas

- Discord Anti-Raid: https://support.discord.com/hc/en-us/articles/10989121220631-How-to-Protect-Your-Server-from-Raids-101
- Discord AutoMod: https://support.discord.com/hc/en-us/articles/4421269296535-AutoMod-FAQ
- Discord Auto Moderation: https://discord.com/safety/auto-moderation-in-discord
- Supabase Secure Data: https://supabase.com/docs/guides/database/secure-data
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Edge Function Auth: https://supabase.com/docs/guides/functions/auth
- LiveKit Tokens and Grants: https://docs.livekit.io/frontends/reference/tokens-grants/
- LiveKit Room Service API: https://docs.livekit.io/reference/other/roomservice-api/

## Regla de estado

Este documento es una hoja de ruta basada en la lectura del código de la rama y documentación oficial. No afirma que los controles pendientes estén implementados, que CI haya pasado en este SHA, ni que se hayan aplicado migraciones o desplegado cambios.


## Realtime residuals added — 2026-12-04
- Presence keys are client-selected and therefore display-only; latest source explicitly forbids using them as identity or authorization.
- Live Presence read/write policies require global `view_channels` and are applied.
- Three upstream Supabase Realtime advisories were reviewed. Upstream `v2.186.0` source contains positive checks/fixes, but the active managed tenant binary version is not exposed by connected project metadata/logs; provider confirmation remains open.
- The project JWT expiry was observed at 3,600 seconds. Realtime socket authorization caching means client cleanup is not a hard server revocation. A database `auth.sessions`/JWT `session_id` guard for sensitive operations is planned but not yet implemented.
- The dashboard setting `Realtime → Settings → Allow public access` remains unverified; do not toggle it without a whole-app Realtime topic inventory.
- See `docs/PEAKSCORE-SENTINEL-SECURITY-AUDIT-2026-12-04.md` for the full advisory analysis and scope conditions.


## Live database reconciliation — 2026-12-04
- The connected production ledger includes the 17:59 Broadcast authorization, 18:03 self-only access event streams, 18:05 Presence and PreICFES revocation, 18:25 private Postgres Change topics, 18:31 server-owned delete Broadcasts, and 18:31 restricted Realtime send executor migrations.
- Live RLS checks confirm Presence read/write are private and require global `view_channels`; typing read/write require channel-view/private-channel authorization, with write also requiring `send_messages` and a writable channel.
- Both access-event tables are in Realtime publication, RLS-protected, and self-readable only.
- **Applied and verified:** global role-change access event migration `20261204184359_community_global_role_access_events.sql`; `change_type` and its check constraint exist, the trigger is installed, and the event table remains self-only.
- A client reacting to this event closes its own Community chat/Presence subscriptions and reloads. This is not forced server-side revocation of a hostile socket that ignores the event; Realtime authorization is cached per established connection.
- Rafael timeout notice policy uses `(select auth.uid())`; the Supabase `auth_rls_initplan` warning is no longer present. Recheck the newest GitHub run before merge; Vercel remains blocked by the account-level deployment page.


## Realtime function ACL qualification — 2026-12-04
- Live catalog: `realtime.send(jsonb,text,text,boolean)` is owned by `supabase_realtime_admin`, uses invoker security, and still has PUBLIC EXECUTE. The migration ledger entry `20261204183146` does not mean the provider-owned function ACL is now executor-only.
- Current effective application boundary: `realtime.messages` has RLS; no anon INSERT policy exists; authenticated Broadcast INSERT is limited to exact self-typing payloads and authorized writable Community channels. This blocks browser-forged `message_deleted` events.
- Project Data API exposed schemas could not be queried through the connector. Supabase documents defaults as `public`, `storage`, `graphql_public`; verify that this project has not added `realtime` to its exposed schemas.
- Treat provider-level function ACL tightening as defense-in-depth pending; retain strict RLS as the enforced client boundary.


- Applied and verified migration `20261204184347_rafael_timeout_rls_initplan.sql`; it preserves the existing Rafael notice authorization while clearing the row-by-row auth RLS initplan warning.
- Supabase's leaked-password protection setting remains disabled. The current Supabase docs say HaveIBeenPwned-backed protection is Pro+; no plan upgrade or Auth setting change was made.
- Catalog audit: 175 public SECURITY DEFINER functions; zero executable by `anon` or PostgreSQL `PUBLIC`; 56 intentionally executable by `authenticated`. All have explicit `search_path`; sensitive Founder/KÉRUV/MIGUEL and Community business RPCs were checked for actor/permission guards.
- Eight multiple-permissive-policy warnings remain for additive Founder/guardian exceptions. They were inspected and retained rather than removed blindly.


## Attachments and Auth identity verification — 2026-12-04
- Production `community-attachments` bucket is private (5 MiB; PNG/JPEG/WebP only). Storage RLS is enabled; member SELECT is limited to exact message-referenced objects in visible, active channels; no client INSERT/UPDATE/DELETE policy exists.
- The upload route checks same-origin, user identity, space/global sanctions, channel permission, an 8-per-hour DB quota, KÉRUV moderation and raster sanitization; it uses a server-side storage client, random non-overwriting paths and cleanup if message insertion fails.
- Current Auth table: 24 users, 0 anonymous. No Supabase advisor issue for anonymous sign-ins was present; the Dashboard toggle itself is not exposed by the connected tools.


## Client database privilege minimization — applied 2026-12-04
- Applied `20261204185404_revoke_excess_client_table_privileges.sql`.
- Live effective grants on all public base tables now show zero `TRUNCATE`, `REFERENCES`, `TRIGGER`, or `MAINTAIN` for both `anon` and `authenticated`.
- The default ACL for future public tables created by `postgres` also no longer grants those privileges to client roles.
- Normal DML grants were preserved and remain subject to each table's RLS; the single intentional anonymous lesson-media SELECT remains.
- The migration path in the branch matches the production migration ledger; the old duplicate timestamp path was deleted.

## Attachment ownership — applied 2026-12-04
- Applied `20261204185007_community_attachment_author_path_guard.sql`.
- Storage SELECT policy binds the object path to the author ID on the referencing message and a server-generated UUIDv4 filename.
- A restrictive INSERT RLS guard prevents direct clients from attaching an object path owned by a different user.


Supabase session reference: https://supabase.com/docs/guides/auth/sessions


## Priority account hardening — Founder MFA enrollment
- Live Auth query found zero MFA factors across all 24 users, including Founder. The immutable Founder singleton matches the only legacy profile admin.
- Supabase Auth supports TOTP enrollment, challenge and verification and provides the JWT `aal` claim.
- No AAL2 restriction has been applied. Requiring AAL2 while Founder has no factor and before a tested recovery flow exists would lock the only administrative account.
- Next step: add Founder-only TOTP enrollment, challenge on subsequent logins, factor management/recovery, and then require `aal2` for role/lifecycle and other high-risk administrative RPCs.
- Official reference: https://supabase.com/docs/guides/auth/auth-mfa
