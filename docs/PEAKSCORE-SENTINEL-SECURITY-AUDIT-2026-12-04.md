# PeakScore Sentinel — Auditoría y hardening de Community

Fecha: 4 de diciembre de 2026  
Base revisada: `feat/founder-intro`  
Rama de trabajo: `feat/community-sentinel-hardening-2026-12-04`

## Alcance y límites

Se revisaron las rutas de comunidad, roles, moderación, reuniones, utilidades de seguridad, migraciones y pruebas contractuales disponibles en el repositorio.

Esta revisión fue estática sobre el código del repositorio. No se conectó a producción ni a Vercel, Supabase o LiveKit; tampoco se ejecutó un pentest externo. Por tanto, no afirma que el entorno desplegado esté libre de vulnerabilidades.

## Controles existentes que se confirmaron en el código

- Identidad Founder basada en un singleton privado separado de los roles delegados de Community.
- Asignación de roles mediante función de base de datos, con comprobación del Founder.
- Moderación global y por espacios revalidada dentro de funciones PostgreSQL.
- RLS aplicado a las tablas centrales de comunidad y a datos privados.
- Límites de mensajes, comentarios, reacciones y chat de reuniones aplicados en PostgreSQL.
- Miguel detecta ráfagas de altas y cambios administrativos sospechosos sin ejecutar baneos automáticos.
- Rafael y KÉRUV separan moderación de conducta y revisión de contenido.
- Emisión de tokens LiveKit solo tras autenticación y lectura RLS de un canal activo de voz/escenario.
- Permisos LiveKit firmados en servidor y con TTL de 10 minutos.
- Moderación remota de micrófono/cámara con verificación de rol dentro de la comunidad o espacio.
- Límites de tamaño de body y sanitización de imágenes para subida de adjuntos.

## Hallazgo corregido en esta rama

### MEDIUM — faltaba presupuesto de peticiones por usuario en operaciones contra LiveKit

La ruta de tokens de reunión verificaba autenticación, visibilidad del canal, configuración y credenciales, pero ejecutaba operaciones del proveedor (incluida la consulta de salas y creación de salas) sin consumir un presupuesto por usuario.

La ruta de moderación remota de micrófono/cámara también llegaba a LiveKit sin límite de frecuencia por usuario.

**Impacto:** una cuenta autenticada abusiva o comprometida podía repetir peticiones y aumentar innecesariamente las llamadas al proveedor y la presión sobre los recursos de reuniones.

**Mitigación aplicada:**

- `community-meeting-token`: máximo de 8 solicitudes por usuario cada 60 segundos.
- `community-meeting-media`: máximo de 30 cambios remotos por usuario cada 60 segundos.
- Los límites los decide PostgreSQL; el cliente no puede elegirlos.
- Si el limitador no está disponible, las rutas fallan cerradas con HTTP 503.
- Si se agota el cupo, las rutas responden HTTP 429.
- Se reutiliza el limitador de base de datos existente; no se añade ninguna dependencia o servicio de pago.

## Comprobaciones pendientes de despliegue

1. Aplicar `20261204090000_community_meeting_endpoint_rate_limits.sql` en el proyecto Supabase antes de desplegar el código. Hasta entonces, los nuevos buckets no existirán y las rutas nuevas responderán 503 de forma segura.
2. Configurar límites de abuso en el edge/WAF para ataques distribuidos desde múltiples cuentas. Los límites por usuario no detienen por sí solos una botnet.
3. Confirmar en el panel de LiveKit los límites y cuotas del proyecto. El límite suave de participantes de la aplicación no sustituye los controles del proveedor.
4. Probar la revocación inmediata de conexiones Realtime y participantes LiveKit cuando se expulsa o banea a alguien.
5. Revisar cada ruta que utiliza service role, porque sus consultas evitan RLS y requieren autorización explícita sobre cada objeto.
6. Verificar las políticas de Storage directamente en el entorno Supabase.
7. Exigir MFA y reautenticación para acciones privilegiadas de Founder/administrador; esta rama no cambia la configuración del proveedor de identidad.

## Validación

Se añadió una prueba contractual que verifica que ambos límites se consumen antes de las operaciones costosas de LiveKit y que los buckets están definidos en la migración.

El conector de GitHub permite escribir commits, pero no ejecutar el proyecto Next.js. Build, lint, pruebas completas, aplicación real de la migración y pruebas de ataque en staging quedan pendientes de ejecución local/CI.


## Follow-up hardening — immediate access revocation

The next hardening pass adds:
- A self-only Realtime event row for a member whose moderation restriction changes.
- Client handling that reloads the member's own access status and removes active Realtime channels when a global kick/ban is detected.
- Server-side removal of a kicked/banned identity from active global PeakScore Community LiveKit rooms; PreICFES rooms are deliberately excluded.
- A final RLS channel-access check immediately before a new LiveKit token is signed.
- LiveKit token TTL reduced from 15 to 10 minutes to narrow the stale-token window.

Supabase Realtime authorization is cached per connection and refreshed when a new JWT is sent. The private self-only access event avoids periodic polling and lets the client promptly refresh its state when its own restriction changes. This client cleanup improves immediate containment, while RLS and server-side LiveKit removal remain the actual enforcement controls.

LiveKit removal is attempted after the database restriction commits. The moderation response reports whether provider-side revocation completed, is pending, or was not configured. On LiveKit Cloud, a successful `removeParticipant` disconnects the participant and revokes the participant's current access token, preventing immediate reconnection with that token. If the provider call is unavailable or returns an error, the database ban/kick remains authoritative, new tokens are denied by the server-side RLS check, and the 10-minute TTL bounds any residual previously issued token.

These changes still require CI, migration application, and staging tests before production deployment.


## Operational note

A successful database kick/ban remains authoritative even if the LiveKit provider is unavailable. The moderation endpoint returns `livekit_revocation` as `completed`, `pending`, or `not_configured`. A pending status is also written to server logs without logging the target user's PII. Do not treat a pending status as proof that an active media connection has already been closed.


## Dependency finding from automated CI — DOMPurify

The first CI security scan found a high-severity production dependency advisory affecting the locked transitive dependency `dompurify@3.4.17`, pulled through `posthog-js`.

- `GHSA-qm7q-q8h9-jg8q` affects versions before 3.4.18.
- `GHSA-hrxw-jjj6-2g2j` affects versions before 3.5.0 and is marked high by GitHub's advisory database.
- The issue involves `SAFE_FOR_TEMPLATES` output being reparsed and template expressions reassembled. The scan proves the vulnerable package was present; it does not by itself prove that PeakScore executes the affected option/path.
- `package.json` now overrides the transitive package to `3.5.1`.
- The committed `package-lock.json` was regenerated by the repository's lockfile-sync job and checked to resolve `node_modules/dompurify` to `3.5.1`.

The 3.5.1 package release is signed by the upstream maintainer and is the current latest release reported by npm at the time of this audit. CI must rerun the production dependency audit against the committed lockfile before this fix is considered validated.

## Follow-up hardening — immutable Founder checks in PeakStyle admin routes

Two Community catalogue endpoints previously derived `isAdmin` from `profiles.role = 'admin'`: nameplate collection administration and poster collection administration. They now call the authenticated `is_current_platform_admin()` RPC, which checks the private Founder singleton rather than trusting the mutable public profile projection.

The service-role-only `admin_remove_community_nameplate` RPC also now checks that its explicit actor ID equals the `founder_user_id` in `private.community_founder_control`. It still requires the service-role JWT and retains the existing nameplate ID validation, transactional row lock, purchase-ledger tombstone behavior, and service-role-only grant.

This narrows the authority boundary: the browser cannot turn a profile role field into the platform-admin identity, and the database function rechecks the immutable owner identity even if invoked by another server route.

Automated contract coverage asserts that both API routes use `is_current_platform_admin()` and that the SQL RPC compares the actor to the immutable singleton.

## Rebase / integration baseline

The Sentinel working branch was updated with the latest `feat/founder-intro` commit that changed the community page. The current branch includes the latest page plus the self-only Sentinel Realtime revocation listener; the PR is no longer behind its base branch.

The client-side cleanup is scoped to Realtime topics beginning with `community-`. This avoids disconnecting unrelated Supabase subscriptions owned by other features of the app while removing Community feeds, presence and typing channels for the restricted user.


Provider reference: LiveKit's [RoomServiceClient v2.20.1](https://docs.livekit.io/reference/server-sdk-js/classes/RoomServiceClient.html) documents `removeParticipant`; the [Room Service API](https://docs.livekit.io/reference/other/roomservice-api/) states LiveKit Cloud also revokes the participant's current access token when that API succeeds. This behavior is provider-specific; do not assume it for self-hosted LiveKit without validating its configuration and version.

 
## Follow-up hardening — voice timeout enforcement

The meeting-chat route already checked active timeouts, but the LiveKit token route did not consult the canonical `get_my_community_access_status()` RPC. A timed-out member could therefore receive microphone/camera publishing permission in an active voice room.

Mitigation added:
- Token issuance reads the caller's own restriction state with the member JWT. RPC errors fail closed with HTTP 503.
- An active timeout receives a listen-only grant: microphone, camera and screen-share sources are omitted, soundboard data publishing is disabled, and remote participant moderation is disabled. Subscription remains enabled so the member can listen.
- Kick and ban are explicitly denied at token issuance, independently of channel RLS.
- The participant-media moderation route rejects a timed-out actor.
- Applying a timeout now invokes the same global-only LiveKit participant revocation as kick/ban. The member can reconnect with listen-only access until expiry; after the timeout expires, a fresh token restores role-based permissions.

This is enforced in the signed server-side LiveKit grant, not by hiding browser controls.


## Follow-up hardening — public poster thumbnail cache poisoning

The on-demand thumbnail endpoint accepted a sanitized JPEG from any authenticated member who currently equipped the relevant catalogue video, then stored it in the shared public poster catalogue. Sanitization prevents active content and malformed image payloads; it does not establish that the picture actually came from the selected video. A member could therefore race to populate a missing shared preview with an unrelated image.

The endpoint now preserves read access to an existing thumbnail for any authenticated member, but requires the immutable `is_current_platform_admin()` check before creating a missing shared preview. It still requires the poster to be equipped by the caller, sanitizes and dimension-limits the JPEG, uses a random non-overwriting storage path, performs a null-only compare-and-set update, and removes duplicate/orphaned uploads. Non-Founder profile videos continue rendering normally; only global preview creation is restricted.

## Follow-up hardening — AI moderation cost/rate budget

Chat text, image attachments, and meeting chat now consume a database-owned per-user budget before any KÉRUV/Gemini review call. The bucket `community-message-ai-review` allows 12 attempts per minute across the three paths. If the limiter is unavailable, the request fails closed with 503; when exhausted it returns 429 with Retry-After. The independent transactional message insert/slowmode limits remain the source of truth for actual publication. Attachments retain their separate 8-per-hour database limit, now consumed before AI review and image processing.

This separates the AI/provider spend budget from the publication budget: rejected content and messages that later fail insert constraints still cannot cause unlimited external moderation calls.

## Follow-up hardening — role-change trigger correctness

The PreICFES access-event trigger for `community_space_member_roles` now handles INSERT, UPDATE, and DELETE in distinct PL/pgSQL branches. In particular it never reads `OLD` during INSERT, while moves between spaces invalidate both the old and new member/space pairs. This preserves role changes and emits private Realtime invalidation events without relying on an unassigned trigger record.

## Follow-up hardening — scoped timeout presentation

The community UI now derives the timeout banner/write hold from the active space: a global timeout is shown only in Global Community, and a PreICFES timeout only in the matching PreICFES space. Switching spaces can no longer make a timeout from one scope appear as if it applies to another.
## Follow-up hardening — RLS-preserving aggregate message metrics

The message metrics RPC now returns reaction totals by emoji, only the caller's own selected reactions, and reply/comment totals. It is `SECURITY INVOKER`, retains `search_path = ''`, requires `auth.uid()`, and rejects batches larger than 60 message IDs. Aggregates are computed only from RLS-visible messages/reactions/comments; no other users' reaction identifiers are returned.

The old table-return signature could not be widened with `CREATE OR REPLACE`, so the new migration drops and recreates the same function signature with the expanded return schema, then revokes public/anon/authenticated defaults and grants execute only to authenticated users.

## Follow-up hardening — typing Broadcast read authorization

A read-only policy flaw was confirmed in the production database's existing `community_chat_typing_broadcast_read` policy. It checked that a channel UUID existed and was not archived, but did not check whether the subscribing member had permission to view the channel's space or the private channel itself. A member who learned a channel UUID could therefore attempt to subscribe to its typing indicator even without normal channel visibility.

The new forward migration `20261204140000_community_typing_read_access_scope.sql` replaces only the read policy. It requires `private.has_space_permission(..., 'view_channels')` and, for private channels, `private.can_view_private_community_channel(...)`. Legacy channels whose `space_id` is NULL are resolved to the immutable Global Community space ID before those checks.

Read authorization deliberately does not require `send_messages` or `is_read_only = false`; read-only members must still be able to see typing activity in channels they are allowed to read. The existing send policy remains unchanged. A regression test verifies the read policy's visibility checks and that it does not accidentally require write permission.

The migration is staged in GitHub only. It has not been applied to the production Supabase database. Supabase Realtime's dashboard-level `Allow public access` setting also needs operator verification: private-channel RLS is not enforced for public-channel joins when that setting remains enabled.


## Realtime security advisory review — 2026-12-04

### Presence identity is display-only
The global `community-presence` client uses the signed-in user's UUID as its Presence key, but Supabase allows the subscribing client to choose that key. A hostile client can publish a different key and falsify an online/voice-roster entry. This is an integrity-of-display issue, not a role escalation or a grant of channel permissions.

The source now marks Presence key and payload as display-only and explicitly forbids using them as identity or authorization proof. Both Presence read and write policies deliberately use the same authorization predicate: authenticated caller, enabled community, no global kick/ban, and effective `view_channels` permission. No action, role check, moderation decision, or server authorization may trust the Presence key. A future server-authoritative roster would need to derive identity from an authenticated database write or another trusted server path.

### Upstream Supabase Realtime advisories
The upstream repository was reviewed separately from the connected hosted tenant. Its latest release page at the time of this audit reports Realtime `v2.186.0` on 2026-12-04. The connected Supabase project metadata and available Realtime logs do **not** expose the active managed tenant binary version, so upstream source inspection is not proof of the exact build currently serving PeakScore.

- **GHSA-rcr8-2525-4r7p — Presence read authorization (Moderate).** The advisory lists versions `<=2.111.1` as affected and `>=2.111.2` as patched. The precondition is differential access: a client may write Presence but is explicitly denied Presence read. PeakScore's staged read/write Presence policies deliberately use the same authorization predicate, so this differential is not present in the policies being prepared. Confirm the hosted service version with Supabase before treating provider-side exposure as closed.
- **GHSA-2rcv-vpjw-5g6c — private-channel tenant namespace collision (High).** The advisory lists `>=2.29.7 and <2.146.0` as affected, with `>=2.146.0` patched. Its precondition involves creating a second Realtime tenant with a crafted `external_id` that collides with another tenant's private namespace. PeakScore uses a Supabase-managed project whose tenant identifier is provider-assigned; the community client has no tenant-management interface or permission. This makes the stated tenant-creation precondition unavailable to an ordinary PeakScore member. The hosted tenant's actual binary version is still unverified.
- **GHSA-9vjf-j9f7-j42c — binary Broadcast frame injection (High).** The published advisory describes unvalidated client bytes being inserted into JSON frames for V1 subscribers. The advisory page currently has no patched-version field. The current upstream `v2.186.0` source calls `Jason.decode` to validate a JSON user payload before emitting it as a `Jason.Fragment`; the current upstream `mix.exs` also documents that its custom MessageDispatcher does not send binary UserBroadcasts to V1 clients and contains encode errors per subscriber. These are positive upstream source checks, not evidence of the managed PeakScore tenant's deployed build. Ask Supabase to confirm its deployed Realtime version and relevant fixes.

Advisory references:
- https://github.com/supabase/realtime/security/advisories/GHSA-rcr8-2525-4r7p
- https://github.com/supabase/realtime/security/advisories/GHSA-2rcv-vpjw-5g6c
- https://github.com/supabase/realtime/security/advisories/GHSA-9vjf-j9f7-j42c
- https://github.com/supabase/realtime/releases/tag/v2.186.0

### JWT and existing Realtime sockets
The connected project's JWT expiry setting was read as `3600` seconds (one hour). Supabase documents that Realtime channel authorization is cached for the connection and refreshed when a new JWT is sent; otherwise the socket closes when that JWT expires. A browser-side unsubscribe is not a hard revocation boundary against a hostile client.

Do not arbitrarily lower the JWT lifetime to a few minutes: Supabase documents clock-skew and refresh-load tradeoffs for very short expiry. For strict protection on sensitive database operations, implement and test an `auth.sessions` lookup against the JWT `session_id`, so a deleted/revoked session is rejected even while an earlier JWT remains cryptographically unexpired. This audit did not add that guard or change global JWT settings. Staging must also test an old hostile WebSocket that ignores client cleanup.

### Unverified provider setting
The Supabase Dashboard setting `Realtime → Settings → Allow public access` could not be read through the connected project tools. Keep the setting explicitly unverified; inventory every public Realtime topic across the full application before disabling it globally. The community's private-channel and RLS changes are staged in the repository and have not been applied to production.


### LiveKit token revocation window
The meeting-token route signs LiveKit credentials with `ttl: "10m"`. LiveKit's current token documentation states that LiveKit Cloud retains participant token revocations for 10 minutes, so the configured maximum token lifetime matches (and does not exceed) the revocation-retention window. This is intentional: increasing the meeting token TTL beyond 10 minutes would weaken the guarantee unless the provider's revocation retention were increased.

The scoped revocation helper supplies a Unix-second `revokeTokenTs` cutoff and uses `Promise.allSettled` across every room identified for the target space. It returns `pending` rather than `completed` when the provider is unavailable, the room cannot be found, or any removal/revocation request fails. Moderation UI and audit records must preserve this distinction; do not report an unverified revocation as successful.

For custom/self-hosted deployments, stock LiveKit `RemoveParticipant` does not invalidate old participant tokens. The environment opt-in is only appropriate for a separately tested server-side revocation implementation. The token endpoint blocks issuance when that capability is not confirmed. Never enable this override for a stock self-hosted server.

Official references:
- LiveKit token grants and revocation window: https://docs.livekit.io/frontends/reference/tokens-grants/
- LiveKit participant removal and `revoke_token_ts`: https://docs.livekit.io/intro/basics/rooms-participants-tracks/participants/


## Live Supabase verification — 2026-12-04 18:35 UTC

Unlike the initial static pass above, this follow-up also inspected the connected Supabase project's live schema, RLS catalog, publication membership, triggers and migration ledger. This pass initially used read-only checks. Two reviewed, non-destructive migrations were subsequently applied from this session, and their live ledger/schema state was verified below.

### Confirmed in the connected production database
- `community_presence_read_global_members` and `community_presence_write_global_members` exist on `realtime.messages`. Both require the private `community-presence` topic, enabled Community, and effective global `view_channels` permission.
- The active typing Broadcast read policy requires `view_channels` and private-channel visibility. The send policy additionally requires `send_messages`, a non-archived, writable channel, and the same private-channel check.
- `community_access_status_events` and `community_space_access_events` are in `supabase_realtime`, have RLS enabled, and grant authenticated users only self-row SELECT. The global event table now has `change_type` constrained to `restriction` or `role`.
- Server-owned message-delete Broadcasts are applied, and the authenticated Broadcast INSERT policy permits only strict self-typing payloads. The provider-owned `realtime.send` ACL still has `PUBLIC EXECUTE`; the ledger entry does not mean this provider-level privilege was removed.
- `community_global_role_access_event` now exists on `public.community_member_roles`, alongside the guard that rejects a PreICFES-only role in the global role table. It emits a self-only `change_type='role'` event for global role INSERT/UPDATE/DELETE.

### Global role change notification — applied and verified
Migration `20261204184359_community_global_role_access_events.sql` adds a constrained `change_type` column and a security-definer trigger on `public.community_member_roles`. The browser listener recognizes only the affected user's own `role` event, closes its local Community chat and Presence channels, and reloads with fresh permissions.

The connected ledger contains version `20261204184359` (`community_global_role_access_events`); the `change_type` column and check constraint exist; the trigger is installed; and the event table remains self-readable only. A rollback-only transaction test inserted a temporary non-privileged role assignment, verified that exactly one role event was emitted, and rolled back. Production retained zero test role assignments and zero persisted test role events.

This client refresh is containment for a cooperative PeakScore client, not hard remote socket revocation. A hostile client can ignore the event, and Supabase Realtime caches channel authorization for an established connection. Do not claim immediate forced revocation for an already-open hostile socket. Database RLS remains authoritative for Postgres operations; existing Broadcast/Presence socket authorization still needs a provider-supported invalidation path or expiry/reconnect boundary.

### Latest repository CI state
The current branch contains the updated contract that checks expired poll deletion through server-owned private `message_deleted` Broadcasts rather than browser-side Postgres DELETE subscriptions. The latest CI run was still in progress at the time of this note; report no green result until its final job conclusions are available. The Vercel status check also remained blocked by an account-level deployment page, separately from GitHub Actions.

### Current state summary
- **Applied and live:** private typing authorization, private Presence authorization, self-only access event streams for restrictions, PreICFES access and global role changes, private Postgres Change topics, server-owned message deletion Broadcasts, and RLS that permits authenticated Broadcast inserts only for strict self-typing payloads. The `realtime.send` function's catalog ACL still grants PUBLIC EXECUTE; do not claim provider-level executor-only ACL was achieved.
- **In branch and live:** the global Community role-change event column and trigger.
- **Still unverified / residual:** managed Realtime binary version, Dashboard `Allow public access`, hard server-side termination of hostile existing sockets, session-id validation against `auth.sessions`.


### Realtime `send` function ACL — provider-owned residual
A live catalog query found that `realtime.send(jsonb,text,text,boolean)` is owned by `supabase_realtime_admin`, is **not** `SECURITY DEFINER`, and its ACL still contains `=X` (EXECUTE for PostgreSQL `PUBLIC`). `has_function_privilege` therefore reports EXECUTE for `anon`, `authenticated` and `service_role`, even though the repository's `20261204183146_realtime_send_private_executor_only.sql` migration attempts to revoke those grants. Do not describe that global function privilege as successfully removed. The managed function's owner is not the project `postgres` role, and this connector cannot change Supabase's provider-owned ownership/default ACL.

The current application protection is the `realtime.messages` RLS boundary:
- RLS is enabled on `realtime.messages`.
- There is no INSERT policy for `anon`.
- The only authenticated Broadcast INSERT policy requires `event = 'typing'`, JSON object payload, `payload.user_id = auth.uid()`, a boolean `typing` field, no extra payload fields, a valid Community message topic, enabled Community, and current view/send/private-channel permissions.
- Presence has its own separate authenticated policy and topic.
- The SQL `realtime.send` function is invoker-security, so it does not bypass these message-table RLS checks.

This prevents the browser from using that function to forge `message_deleted` under the current policies. However, the project-specific Data API exposed-schema setting was not available through the connector. Supabase's documented default API schema list is `public`, `storage`, and `graphql_public`; the `realtime` schema is not in that default list. Confirm that this project's Data API does not expose `realtime` before considering the direct RPC path closed. Keep the strict RLS policy regardless. Provider-owned ACL hardening remains a defense-in-depth residual.


### Rafael timeout notice RLS performance
Migration `20261204184347_rafael_timeout_rls_initplan.sql` was applied and verified. It changes the self-only recipient predicate from row-by-row `auth.uid()` evaluation to `(select auth.uid())`, preserving the bot key, automatic-timeout command, recipient ownership, Community lifecycle, kick and channel-view/private-channel checks. Supabase's performance issue `auth_rls_initplan` no longer appears; the remaining performance warning group is the eight reviewed additive Founder/guardian policy pairs.

### Supabase Auth password warning
Supabase's security advisor still reports **Leaked Password Protection Disabled**. Current Supabase documentation says the HaveIBeenPwned-backed feature is available on Pro and above. It was not enabled or upgraded from this session; do not upgrade the project just to clear this warning without explicitly reviewing the recurring plan cost. Keep this as an operator-level setting to revisit if the project plan already supports it.


### Community attachment bucket and endpoint — live verification
The connected production bucket `community-attachments` is private, has a 5 MiB limit, and accepts only `image/png`, `image/jpeg`, and `image/webp`. RLS is enabled on `storage.objects`. The only client SELECT policy for this bucket requires an active Community member with `view_channels`, a non-archived message referencing the exact object path, and explicit private-channel visibility where applicable. There are no client INSERT, UPDATE, or DELETE policies for this bucket; the upload path uses the server-side service client.

The current `POST /api/community/attachments` route:
- rejects cross-origin mutations and checks request content length before parsing multipart data;
- validates the authenticated user, channel UUID, and reply UUID;
- checks global or PreICFES access/timeout state and MIGUEL's global hold/raid holds;
- checks `can_attach_community_files(p_channel_id)` and consumes the database-owned 8-per-hour rate limit before KÉRUV review, image processing, and storage upload;
- restricts MIME to PNG/JPEG/WebP, limits the file to 5 MiB, sanitizes the raster bytes, and stores the sanitized result under a user-scoped random UUID path with `upsert: false`;
- inserts the message using the caller's JWT, so message RLS rechecks current channel permission; if insertion fails, it deletes the just-uploaded object.

The DB-backed access check and user-JWT message insert mean a permission change between pre-check and insert causes the insert to fail and the endpoint to attempt object cleanup. Keep the bucket private and do not add client upload or delete policies.

### Anonymous Auth identity check
The connected project currently has 24 Auth users, zero with `auth.users.is_anonymous = true`. Supabase's security advisor did not report `auth_allow_anonymous_sign_ins`. The Auth provider toggle itself was not directly readable through the connected project tools, so this is evidence against current anonymous-user exposure, not a proof of the Dashboard setting. If anonymous sign-ins are enabled in future, add explicit JWT `is_anonymous = false` checks to the Community authorization boundary before relying on `TO authenticated` alone.


### PostgreSQL client table privileges — live revocation
The connected production database originally granted `TRUNCATE`, `REFERENCES`, `TRIGGER`, and `MAINTAIN` to both `anon` and `authenticated` on public tables through the default ACL of owner `postgres`. `TRUNCATE` is not governed by RLS, and none of these four privileges is required by the browser application.

Migration `20261204185404_revoke_excess_client_table_privileges.sql` has been applied and the live catalog verified:
- Effective `anon` excess privileges across all public base tables: **0**.
- Effective `authenticated` excess privileges across all public base tables: **0**.
- The default ACL for future public tables created by `postgres` no longer grants these four privileges to `anon` or `authenticated`.
- Existing legitimate DML grants were preserved: `anon` still has one intentional SELECT surface for lesson media; authenticated SELECT/INSERT/UPDATE/DELETE grants remain governed by RLS (61/26/19/22 tables in the catalog snapshot).

The branch migration filename is aligned to the actual remote ledger version `20261204185404`; the superseded local timestamp file was removed so future migrations will not be attempted twice.

### Attachment object path ownership — live verification
Migration `20261204185007_community_attachment_author_path_guard.sql` is present in the production ledger. The live Storage SELECT policy requires the object path to be under the referencing message author's UUID with a server-generated UUIDv4 filename and sanitized raster extension. A restrictive `community_message_attachment_path_owner_guard` on `public.community_messages` INSERT independently requires any new `attachment_path` to begin with the authenticated author's UUID and match the UUIDv4 plus `.png|.jpg|.webp` pattern. This closes direct-message insertion attempts that try to reference another member's stored object path.


### Founder MFA — critical account-hardening gap
The connected Auth database contains **zero MFA factors**; there are zero verified factors across the 24 current Auth users, including the immutable Founder account. The database confirms a single legacy `profiles.role='admin'` and exactly one matching `private.community_founder_control.founder_user_id`. The Founder singleton is therefore internally consistent, but the privileged account currently relies on its first authentication factor.

Supabase Auth supports TOTP app-authenticator enrollment, challenge and verification APIs, and includes the `aal` claim in access JWTs. No MFA enrollment/challenge UI or server-side `aal2` requirement is currently deployed for Founder operations.

Do **not** add a restrictive `aal2` policy before a tested enrollment, login challenge, recovery and support path exists: with zero enrolled factors this could lock the only Founder account out of all administrative actions. Priority next step is a Founder-only TOTP enrollment and step-up challenge flow; after testing, require `aal2` in the Founder management RPCs and other high-risk privileged actions, with a safe recovery procedure.

Official Supabase reference: https://supabase.com/docs/guides/auth/auth-mfa
