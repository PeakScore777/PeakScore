# Revisión de funciones SECURITY DEFINER expuestas a `authenticated`

**Proyecto:** Supabase producción `avmywztnsrnyjhvbaiio`
**Fecha:** 2026-12-17
**Alcance:** todas las funciones del esquema `public` con `prosecdef = true`, `prokind = 'f'` y `has_function_privilege('authenticated', oid, 'execute') = true`.

## Método

Revisión **solo lectura** vía `execute_sql` con consultas `SELECT` sobre catálogos:

1. Lista: `pg_proc` + `pg_namespace` con el filtro anterior → **65 funciones** (conteo del catálogo).
2. Cuerpo completo de cada una con `pg_get_functiondef(oid)`, en lotes de 6–10, sin omitir ninguna.
3. `has_function_privilege('anon', …)` y `proconfig` (search_path) de cada función.
4. Dependencias leídas: `private.is_platform_admin`, `is_community_founder`, `is_community_admin`, `can_manage_community`, `can_access_community_space`, `can_write_community_channel`, `is_space_collaborator`, `is_community_kicked`, `is_community_timed_out`, `is_community_enabled`, `is_community_member_blocked`, `public.grant_simulation_rewards`; el trigger `prevent_profile_privilege_changes` de `profiles` y la lista de triggers de las tablas modificadas.
5. RLS (`pg_class.relrowsecurity`, `pg_policies`), constraints UNIQUE/PK/FK relevantes y privilegios de esquema (`has_schema_privilege`).
6. Contraste puntual con el repo (`app/api/simulations/route.ts`, `app/api/simulations/[id]/finish/route.ts`, migración `20261217070000`).

No se ejecutó ninguna de las funciones, ni DML/DDL, ni se leyeron filas de tablas de aplicación.

**Conteo revisado: 65 de 65** (coincide con el catálogo).

## Hechos comunes (aplican a las 65)

- **anon:** ninguna es ejecutable por `anon` (`has_function_privilege('anon', …) = false` en las 65).
- **authenticated:** todas ejecutables (criterio de selección).
- **search_path:** 64 tienen `search_path=""`. `ensure_current_user_season()` tiene `search_path=public, pg_catalog`; `authenticated`/`anon` **no** tienen `CREATE` en `public`, así que no es explotable (se recomienda igualmente `''`).
- **Identificación:** todas las que actúan sobre "mi" dato usan `auth.uid()`; ninguna acepta un `p_user_id` del propio usuario como sustituto de `auth.uid()`.
- **Helpers de rol:** `private.is_community_founder()` = `private.is_platform_admin()` = `auth.uid()` es `private.community_founder_control.founder_user_id` (singleton). `private.can_manage_community()` = platform admin **o** rol global `administrador`.
- **Trigger de `profiles`:** `prevent_profile_privilege_changes` bloquea cambios del propio dueño en `role, email, created_at, average_score, streak, simulations, target_score, xp, coins, level, selected_character` salvo que `peakscore.internal_operation` ∈ {`update_user_streak`, `grant_gamification_reward`, `purchase_character`, `equip_character`, `purchase_avatar_offer`}.
- **RLS de tablas modificadas (resumen):** todas con RLS activo. `profiles`: solo SELECT propio (sin UPDATE/INSERT directo). `simulations`: SELECT/DELETE propio (sin INSERT: la crea la API con service role). `simulation_attempts`: INSERT/SELECT propio. `simulation_answers`, `simulation_questions`, `gamification_events`, `user_avatar_unlocks`, `user_characters`, `user_profile_cosmetics`, `user_seasons`: solo SELECT propio. `user_profile_cosmetic_equipment`: SELECT para todos los autenticados. `game_round_sessions`, `game_round_answers`, `game_chest_*`, `api_rate_limits`: RLS sin políticas (solo vía funciones). `game_progress`: **INSERT/UPDATE/SELECT propio directo** (ver hallazgo relacionado). Tablas `community_*`: solo SELECT (más INSERT/DELETE propios en mensajes/reacciones/comentarios con guards). Tablas `private.*` usadas: RLS activo sin políticas o sin grants a `authenticated`.

## Resumen por clasificación

| Clasificación | Cantidad |
|---|---|
| Segura y justificada | 59 |
| Requiere corrección | 5 |
| Requiere reducción de permisos | 0 |
| Riesgo confirmado | 1 |
| **Total** | **65** |

### Ítems no "Segura y justificada"

| Función | Clasificación | Motivo |
|---|---|---|
| `finish_simulation_atomic(uuid,uuid,jsonb)` | **Riesgo confirmado** | Recompensa por intento sin límite: llamar repetidamente con `p_attempt_id = null` crea y cierra un intento nuevo cada vez y `grant_simulation_rewards` premia cada uno (XP/nivel; +100 monedas si la simulación es `icfes_simulation`), incluso con todas las respuestas `null`. |
| `moderate_community_member(uuid,text,text,integer)` | Requiere corrección | Un `administrador` puede sobrescribir (upsert por PK `user_id`) un **ban** del platform admin con un `timeout` de 1 minuto, levantando el ban de facto. |
| `moderate_community_space_member(uuid,uuid,text,text,integer)` | Requiere corrección | Un `colaborador` puede sobrescribir un **kick** emitido por el fundador con un `timeout` corto (upsert por PK `space_id,user_id`), aunque `restore` está reservado al fundador. |
| `purchase_profile_cosmetic(text)` | Requiere corrección (corrección preparada en 20261217070000) | Descuenta `profiles.coins` sin `peakscore.internal_operation`; el trigger lanza excepción y la compra siempre falla (no hay pérdida de monedas). |
| `save_simulation_progress_atomic(uuid,integer,integer,jsonb)` | Requiere corrección | Bug funcional: rechaza respuestas E–G (inglés parte 1) que `finish_simulation_atomic` sí acepta; orden de locks inverso al de `finish_simulation_atomic` → posible deadlock (40P01). |
| `update_my_creator_profile(text,text)` | Requiere corrección | Escribe `profiles.full_name` (el nombre público que sirve `get_peakstyle_public_profile`) con hasta 60 caracteres y sin el filtro `[<>]`, saltándose las reglas de `update_my_peakstyle_profile` (2–32, sin HTML). |

## Detalle por función

Leyenda de columnas: **Autz** = identificación/autorización y manejo de IDs ajenos; **Efectos** = tablas modificadas y cambios económicos/privilegio; **Atom.** = mecanismos de atomicidad; **Devuelve** = posible fuga. Todas: anon = no, authenticated = sí, search_path = `''` salvo indicación.

| # | Firma | Autz | Efectos | Atom. | Devuelve | Clasificación | Justificación |
|---|---|---|---|---|---|---|---|
| 1 | `can_attach_community_files()` | `has_community_permission('attach_files')` y no timeout del propio usuario | Ninguno (STABLE) | n/a | boolean | Segura y justificada | Helper de permisos sobre el propio `auth.uid()`. |
| 2 | `can_attach_community_files(uuid)` | `can_write_community_channel`, permiso de espacio, canal privado visible, fundador o rol admin/mod/profesor | Ninguno | n/a | boolean | Segura y justificada | Solo responde sí/no para el usuario actual. |
| 3 | `can_send_community_meeting_message(uuid)` | `auth.uid()` no nulo, comunidad activa, no kick, permisos de espacio, canal voice/stage | Ninguno | n/a | boolean | Segura y justificada | Booleano de permisos del propio usuario. |
| 4 | `claim_archivo_oculto_reward(uuid)` | Sesión filtrada por `user_id = auth.uid()` y `game_key` | `gamification_events` (+25 XP, +10 monedas), `profiles.xp/season_xp/coins/level` con `internal_operation='grant_gamification_reward'` | `FOR UPDATE` sesión y perfil; `ON CONFLICT (user_id,event_type,reference_id) DO NOTHING` con reference fijo → una vez por usuario | Conteos propios | Segura y justificada | Recompensa única por usuario, exige 70 % de aciertos calculados en servidor (`game_round_answers` sin políticas RLS → no escribible por el cliente). |
| 5 | `claim_que_es_esa_vaina_chest(uuid,integer)` | Sesión propia, cofre 1–3, orden obligatorio, puntaje neto calculado en servidor | `game_chest_reward_state`, `game_chest_cycle_claims`, `gamification_events`, `profiles` (XP/monedas, internal op) | `FOR UPDATE` estado y sesión; `ON CONFLICT` en claims y events; cooldown 1 h tras 3 cofres | Datos propios | Segura y justificada | Recompensa acotada por ciclo/cooldown, sin IDs ajenos. |
| 6 | `complete_archivo_oculto_session(uuid)` | Sesión propia | `game_round_sessions.completed_at`, `game_progress` (upsert) | `FOR UPDATE` sesión; `ON CONFLICT (user_id,game_key)` | Progreso propio | Segura y justificada | Correcta; ver hallazgo relacionado sobre `game_progress` escribible por RLS. |
| 7 | `consume_api_rate_limit(text,integer,integer)` | `auth.uid()`; **ignora** `p_limit`/`p_window_seconds` y usa una lista blanca de buckets | `api_rate_limits` (propio) | `ON CONFLICT (user_id,bucket)` atómico | boolean | Segura y justificada | El cliente no puede ampliar su límite; bucket desconocido → `false`. |
| 8 | `consume_community_attachment_rate_limit()` | `auth.uid()` | `private.community_rate_limits` | `ON CONFLICT` | boolean | Segura y justificada | Límite fijo 8/h propio. |
| 9 | `consume_lesson_tutor_rate_limit()` | `auth.uid()` | `api_rate_limits` | `ON CONFLICT` | boolean | Segura y justificada | Límite fijo 8/h propio. |
| 10 | `consume_peakstyle_asset_rate_limit(text)` | `auth.uid()`, tipo en {avatar, banner} | `private.peakstyle_asset_rate_limits` | `ON CONFLICT` | boolean | Segura y justificada | Límite fijo 10/h propio. |
| 11 | `create_community_message_poll(uuid,text,jsonb,integer,boolean)` | Solo fundador; valida canal accesible, duración en lista, 2–10 opciones únicas ≤80 | `community_messages`, `community_message_polls` (triggers de mensajes aplican) | n/a | ids | Segura y justificada | Restringida al fundador, entradas acotadas. |
| 12 | `delete_user_simulation(uuid)` | Verifica `simulations.created_by = auth.uid()` | Borra respuestas/intentos propios, `simulation_questions` y la simulación (FK CASCADE) | n/a | boolean | Segura y justificada | Solo borra simulaciones propias; las recompensas ya otorgadas se mantienen (no genera monedas). |
| 13 | `edit_community_message(uuid,text)` | `author_id = auth.uid()`, comunidad activa, `can_write_community_channel`, canal accesible | `community_messages.body/edited_at` (guards KÉRUV/MIGUEL en UPDATE OF body) | n/a | timestamp | Segura y justificada | Solo mensajes propios. Observación: no comprueba `is_community_timed_out()` (el guard de timeout es solo de INSERT), así que un usuario en timeout puede editar mensajes antiguos; valorar añadirlo. |
| 14 | `ensure_current_user_season()` | `auth.uid()` | `user_seasons` (insert propio) | `ON CONFLICT (user_id,season_id) DO NOTHING` | fila propia | Segura y justificada | search_path `public, pg_catalog` no explotable (sin CREATE en `public`); recomendado normalizar a `''`. |
| 15 | `equip_character(text)` | Verifica propiedad en `user_characters` | `profiles.selected_character` (internal op `equip_character`) | n/a | id | Segura y justificada | Sin IDs ajenos. |
| 16 | `equip_profile_cosmetic(text,text)` | Slot en lista, categoría = slot, propiedad en `user_profile_cosmetics` | `user_profile_cosmetic_equipment` (propio) | `ON CONFLICT (user_id,slot)` | boolean | Segura y justificada | Correcta. |
| 17 | `finish_simulation_atomic(uuid,uuid,jsonb)` | Simulación con `created_by = auth.uid()`; intento propio | `simulation_attempts`, `simulation_answers`; llama `grant_simulation_rewards` (no ejecutable por authenticated) → `gamification_events`, `profiles.xp/coins/level/simulations/average_score`, `user_badges` | Advisory lock por usuario+simulación, `FOR UPDATE`, `ON CONFLICT` en events por `reference_id = attempt_id` | Resultado propio | **Riesgo confirmado** | Ver exploit abajo. |
| 18 | `get_community_founder_moderation_snapshot(integer)` | Solo platform admin | Ninguno | n/a | Restricciones y auditoría con display_name | Segura y justificada | Límite acotado 1–200; datos sensibles solo para el admin. |
| 19 | `get_creator_drive_file_view_counts(uuid[])` | Solo archivos con `owner_id = auth.uid()` | Ninguno | n/a | Conteos de archivos propios | Segura y justificada | Lote ≤1000; IDs ajenos se filtran. |
| 20 | `get_creator_explorer_card_interactions(uuid[])` | Solo cursos publicados, gratis y públicos; reacción/guardado del propio usuario | Ninguno | n/a | Conteo de comentarios visibles + datos propios | Segura y justificada | Lote ≤48. |
| 21 | `get_creator_explorer_card_metadata(uuid[])` | Solo cursos publicados/gratis/públicos | Ninguno | n/a | Nombre, handle y avatar del creador, vistas, likes | Segura y justificada | Datos públicos del creador del curso; sin email/monedas. Lote ≤48. |
| 22 | `get_keruv_security_status()` | Solo fundador | Ninguno | n/a | Estado de triggers/guards | Segura y justificada | Metadatos de configuración, solo fundador. |
| 23 | `get_miguel_security_status()` | Solo platform admin | Ninguno | n/a | Incidentes, holds, account_name | Segura y justificada | Solo admin; listas con LIMIT 10/25. |
| 24 | `get_my_avatar_unlocked_items()` | `auth.uid()` | Ninguno | n/a | Ítems propios | Segura y justificada | Solo datos propios. |
| 25 | `get_my_community_access_status()` | `auth.uid()` | Ninguno | n/a | Restricción propia y motivo | Segura y justificada | Solo datos propios. |
| 26 | `get_my_community_space_access_status(uuid)` | `auth.uid()`, espacio preicfes | Ninguno | n/a | Restricción propia en el espacio | Segura y justificada | Solo revela si el espacio preicfes existe y el estado propio. |
| 27 | `get_my_creator_dashboard_stats()` | `owner_id = auth.uid()` | Ninguno | n/a | Conteos propios | Segura y justificada | Solo datos propios. |
| 28 | `get_my_miguel_global_hold()` | `auth.uid()` | Ninguno | n/a | Hold propio | Segura y justificada | Solo datos propios. |
| 29 | `get_my_miguel_raid_hold()` | `auth.uid()`; lee `auth.users.created_at` solo del propio | Ninguno | n/a | activo/expira | Segura y justificada | Solo datos propios. |
| 30 | `get_peakstyle_member_cosmetics(uuid[])` | Comunidad activa y usuario sin kick/timeout; acepta IDs ajenos | Ninguno | n/a | Cosméticos equipados (marco, nameplate) | Segura y justificada | Información pública (la tabla ya es legible para todos); lote 1–100. |
| 31 | `get_peakstyle_public_profile(uuid)` | Comunidad activa y usuario sin kick/timeout; acepta cualquier ID | Ninguno | n/a | `full_name` (nombre visible), avatar, banner, bio, pronombres, level, xp, personaje, cosméticos | Segura y justificada | Perfil público intencional; no devuelve email, coins ni rol. Observación: no verifica que el objetivo sea miembro de la comunidad y `full_name` actúa como nombre público (ver #62). |
| 32 | `get_rafael_review_queue(integer)` | Solo platform admin | Ninguno | n/a | Casos de revisión | Segura y justificada | Límite acotado 1–100. |
| 33 | `get_subject_performance_for_attempts(uuid[])` | Todos los intentos deben ser del usuario, si no excepción | Ninguno | n/a | Agregados propios | Segura y justificada | Sin tope de tamaño del array, pero cada ID se valida contra intentos propios (impacto bajo). Recomendado tope ~200. |
| 34 | `join_community_space(uuid)` | Solo espacios preicfes públicos y activos | `community_space_members` (propio) | `ON CONFLICT DO NOTHING` | boolean | Segura y justificada | Un usuario expulsado (`kick` de espacio) puede reinsertar su membresía pero `can_access_community_space` sigue denegando el acceso. |
| 35 | `keruv_clean_community_channel_chat(uuid)` | Solo fundador | Borra `community_messages` y `community_bot_messages` del canal; audita | n/a | rutas de adjuntos | Segura y justificada | Acción destructiva restringida al fundador y auditada. |
| 36 | `manage_community_channel_category(text,uuid,text,integer)` | Solo fundador | `community_channel_categories`, `community_channels.category`; audita | n/a | id | Segura y justificada | Correcta. |
| 37 | `manage_community_channel(text,uuid,…)` | Solo fundador; espacio global fijo; validación de campos | `community_channels`; audita | n/a | id | Segura y justificada | Correcta. |
| 38 | `manage_community_member_role(uuid,text,text)` | Solo fundador; no a sí mismo, no `fundador` | `community_member_roles`; audita | `ON CONFLICT DO NOTHING` | boolean | Segura y justificada | Concede/revoca roles (incluido administrador) solo el fundador. |
| 39 | `manage_community_role_catalog(text,…)` | Solo fundador; claves de sistema protegidas; permisos en lista blanca | `community_role_catalog`; audita | n/a | boolean | Segura y justificada | Roles de sistema no ganan capacidades. |
| 40 | `manage_community_space_channel(uuid,text,uuid,…)` | Solo fundador; espacio preicfes activo | `community_channels`; audita | n/a | id | Segura y justificada | Correcta. |
| 41 | `manage_community_space_member(uuid,uuid,text,text)` | Solo fundador; protege al fundador; roles globales no asignables en espacio | `community_space_members`, `community_space_member_roles`, `private.community_space_restrictions`; audita | `ON CONFLICT` | boolean | Segura y justificada | Correcta. |
| 42 | `manage_community_space(text,uuid,…)` | Solo fundador | `community_spaces`, `community_space_members`; audita | n/a | id | Segura y justificada | Correcta. |
| 43 | `moderate_community_member(uuid,text,text,integer)` | `can_manage_community()` (admin global o platform admin); ban solo platform admin; admin no puede moderar staff | `private.community_member_restrictions` (upsert por PK `user_id`), auditoría | `ON CONFLICT (user_id) DO UPDATE` | expires_at | **Requiere corrección** | Ver bug abajo. |
| 44 | `moderate_community_space_member(uuid,uuid,text,text,integer)` | Fundador o colaborador activo del espacio; colaborador no modera staff; `restore` solo fundador | `private.community_space_restrictions` (upsert por PK), auditoría | `ON CONFLICT (space_id,user_id) DO UPDATE` | expires_at | **Requiere corrección** | Ver bug abajo. |
| 45 | `purchase_avatar_offer(text)` | `auth.uid()`; oferta activa con `unlock_method='coins'` | `profiles.coins` (internal op `purchase_avatar_offer`), `user_avatar_unlocks`, `private.peakcoin_avatar_ledger`, auditoría | `FOR SHARE` oferta, `FOR UPDATE` perfil, PK `(user_id,offer_id)` | saldo propio | Segura y justificada | Cobro serializado; descuento calculado en servidor; fundador paga 0 por diseño (`source='grant'`, auditado). |
| 46 | `purchase_character(text)` | `auth.uid()`; personaje activo | `profiles.coins` (internal op), `user_characters` | `FOR UPDATE` perfil, PK `(user_id,character_id)` | saldo | Segura y justificada | Correcta. |
| 47 | `purchase_profile_cosmetic(text)` | `auth.uid()`; cosmético activo | `profiles.coins`, `user_profile_cosmetics`, ledger, auditoría | `FOR UPDATE` perfil, PK `(user_id,cosmetic_id)` | saldo | **Requiere corrección (corrección preparada en 20261217070000)** | No marca `peakscore.internal_operation`; el trigger revierte toda compra. Fallo funcional, no económico. |
| 48 | `record_creator_drive_file_view(uuid)` | Dueño o acceso a carpeta (`creator_drive_can_access_folder`) | `private.creator_drive_file_views` | `ON CONFLICT`, ventana 30 min | Conteo solo al dueño | Segura y justificada | Estudiantes reciben 0. |
| 49 | `request_community_space_verification(uuid)` | Dueño o miembro del espacio | `community_spaces.verification_*` → `pending`; audita | `FOR UPDATE` | boolean | Segura y justificada | Solo solicita; la decisión es del fundador (#54). |
| 50 | `resolve_miguel_security_incident(uuid,text)` | Solo platform admin | `private.community_miguel_incidents`; audita | `FOR UPDATE` | boolean | Segura y justificada | Correcta. |
| 51 | `resolve_miguel_urgent_hold(uuid,text)` | Solo platform admin; no a sí mismo | `private.community_miguel_global_holds`; audita | n/a | boolean | Segura y justificada | Correcta. |
| 52 | `resolve_rafael_review_case(uuid,text)` | Solo platform admin | `private.community_guardian_review_queue` | n/a | boolean | Segura y justificada | Correcta. |
| 53 | `restore_community_member(uuid,text)` | Solo fundador | `private.community_member_restrictions` (revoca); audita | n/a | boolean | Segura y justificada | Correcta. |
| 54 | `review_community_space_verification(uuid,text,text)` | Solo fundador | `community_spaces.verification_*`; audita | `FOR UPDATE` | boolean | Segura y justificada | Correcta. |
| 55 | `save_simulation_progress_atomic(uuid,integer,integer,jsonb)` | Simulación propia; preguntas deben pertenecer a la simulación, sin duplicados | `simulation_attempts`, `simulation_answers` (con `is_correct=false`) | `FOR UPDATE` simulación **luego** advisory lock | Resumen propio | **Requiere corrección** | Ver bug abajo (funcional, sin impacto económico). |
| 56 | `set_community_channel_slowmode(uuid,integer)` | Solo fundador; 0–21600 s | `community_channels.slowmode_seconds`; audita | `FOR UPDATE` | boolean | Segura y justificada | Correcta. |
| 57 | `set_community_lifecycle(text)` | Solo fundador | `private.community_lifecycle`; audita | n/a | boolean | Segura y justificada | Correcta. |
| 58 | `unequip_profile_cosmetic(text)` | `auth.uid()`; slot en lista | Borra equipamiento propio | n/a | boolean | Segura y justificada | Correcta. |
| 59 | `update_community_global_appearance(text)` | Solo fundador; color validado | `community_spaces.background_color`; audita | n/a | boolean | Segura y justificada | Correcta. |
| 60 | `update_community_global_branding(text,text,text,text)` | Solo fundador; campos validados | `community_spaces`; audita | n/a | boolean | Segura y justificada | Correcta. |
| 61 | `update_community_space_asset(uuid,text,text)` | Solo fundador; ruta validada por regex `spaces/<space_id>/<uuid>.<ext>` | `community_spaces.icon_path/banner_path`; audita | n/a | boolean | Segura y justificada | Correcta. |
| 62 | `update_my_creator_profile(text,text)` | `auth.uid()` | `profiles.full_name`, `profiles.creator_profile_bio`, `creator_contents.creator_name` propios | n/a | boolean | **Requiere corrección** | Ver bug abajo (validación inconsistente del nombre público). |
| 63 | `update_my_peakstyle_profile(text,text,text)` | `auth.uid()`; longitudes y `[<>]` validados | `profiles.full_name/profile_bio/profile_pronouns` propios | n/a | Perfil propio | Segura y justificada | Correcta. |
| 64 | `update_user_streak()` | `auth.uid()` | `profiles.streak/last_login_date` (internal op) | `FOR UPDATE` | racha | Segura y justificada | Máximo +1 por día (zona Bogotá). |
| 65 | `vote_community_message_poll(uuid,integer[])` | Canal accesible y con permisos de ver/enviar; índices validados; votos no cambiables | `community_message_poll_votes`, `community_message_polls.vote_counts/total_voters` | `FOR UPDATE OF poll`, PK `(poll_id,user_id,option_index)` | Conteos agregados | Segura y justificada | Recuentos serializados por encuesta; no expone quién votó qué. |

## Detalle de los hallazgos

### 17. `finish_simulation_atomic` — Riesgo confirmado (farmeo de XP/monedas)

**Lectura del código:**
- Si `p_attempt_id` es `null` y no hay intento abierto, inserta un intento nuevo (`started_at = completed_at = now()`) y lo cierra en la misma llamada.
- Acepta `selected_answer = null` para todas las preguntas (cuenta como "sin responder").
- `grant_simulation_rewards` deduplica por `reference_id = p_attempt_id::text`, así que cada intento nuevo vuelve a premiar. La recompensa **no depende del puntaje**: `custom_simulation` da 25–150 XP según el número de preguntas; `icfes_simulation` da 250 XP + 100 monedas (más el bonus del personaje equipado).
- No hay cooldown, tope diario ni tiempo mínimo. El RPC es invocable directamente por PostgREST con el JWT del usuario. El límite `create-simulation` (20/h) solo limita **crear** simulaciones, no terminarlas.

**Exploit:** el usuario crea una simulación de 5 preguntas (por la app) y luego, en bucle, llama `rpc('finish_simulation_atomic', {p_simulation_id, p_attempt_id: null, p_answers: [{question_id, selected_answer: null} ×5]})`. Los `question_id` los puede leer por la política SELECT de `simulation_questions`. Cada llamada suma +25 XP, sube de nivel, incrementa `profiles.simulations` y puede otorgar insignias (`simulations_completed`). Con una `icfes_simulation` propia serían además +100 monedas por llamada (en `app/` y `lib/` solo encontré creación de `custom_simulation`; no verifiqué cómo se crean las `icfes_simulation`). Esto afecta directamente al ranking si se ordena por XP/nivel.

**Corrección propuesta (sketch):**
```sql
-- En grant_simulation_rewards: una recompensa por simulación, no por intento
insert into public.gamification_events (user_id, event_type, reference_id, …)
values (p_user_id, 'simulation', p_simulation_id::text, …)
on conflict (user_id, event_type, reference_id) do nothing returning id into v_event_id;

-- En finish_simulation_atomic: no premiar intentos creados y cerrados en la misma llamada
-- ni intentos vacíos o demasiado rápidos
if p_attempt_id is null then raise exception 'ATTEMPT_NOT_OPEN'; end if;  -- exigir intento abierto con save_progress
if v_correct + v_incorrect = 0
   or v_completed_at - v_started_at < make_interval(secs => greatest(30, v_total * 10)) then
  v_rewards := jsonb_build_object('xpAwarded',0,'coinsAwarded',0,'alreadyRewarded',true);
else
  v_rewards := public.grant_simulation_rewards(…);
end if;
```
(Opcional: tope diario de eventos `simulation` por usuario.) Si se decide permitir reintentos premiados, como mínimo exigir un tiempo mínimo y aplicar un tope diario.

### 43. `moderate_community_member` — Requiere corrección

`private.community_member_restrictions` tiene PK `(user_id)` y la función hace `ON CONFLICT (user_id) DO UPDATE SET restriction_type = excluded…, revoked_* = null`. Un `administrador` (no platform admin) no puede emitir `ban`, pero **sí** puede llamar `timeout` de 1 minuto sobre un usuario baneado por el platform admin: el ban queda reemplazado por un timeout que expira en 60 s, y `is_community_member_blocked` deja de bloquearlo. Lo mismo pasa con un `kick` → `timeout`. Esto contradice que `restore_community_member` sea solo del fundador.

```sql
if not v_is_platform_admin and exists (
  select 1 from private.community_member_restrictions r
  where r.user_id = p_target_user_id and r.revoked_at is null
    and (r.restriction_type = 'ban'
         or (r.restriction_type = 'kick' and p_action = 'timeout')
         or (r.expires_at is not null and r.expires_at > coalesce(v_expires_at, 'infinity')))
) then
  raise exception 'Only the platform admin can downgrade an active restriction' using errcode = '42501';
end if;
```

### 44. `moderate_community_space_member` — Requiere corrección

Mismo patrón con PK `(space_id,user_id)`: un `colaborador` puede convertir un `kick` del fundador en un `timeout` de 1 minuto (`can_access_community_space` solo bloquea `kick`), aunque `restore` está reservado al fundador. Además, cualquier colaborador puede acortar un timeout más largo.

```sql
if not v_is_founder and exists (
  select 1 from private.community_space_restrictions r
  where r.space_id = p_space_id and r.user_id = p_target_user_id and r.revoked_at is null
    and (r.restriction_type = 'kick'
         or (r.restriction_type = 'timeout' and r.expires_at > coalesce(v_expiry, 'infinity')))
) then
  raise exception 'Only the founder can downgrade an active space restriction' using errcode = '42501';
end if;
```

### 47. `purchase_profile_cosmetic` — Requiere corrección (corrección preparada en 20261217070000)

Hace `update profiles set coins = coins - price` sin `set_config('peakscore.internal_operation', …)`. `prevent_profile_privilege_changes` lanza la excepción y la transacción se revierte. Resultado: la compra nunca funciona (sin pérdida ni duplicación de monedas). La migración `supabase/migrations/20261217070000_purchase_profile_cosmetic_internal_op.sql` añade el valor `'purchase_profile_cosmetic'` al trigger y marca la operación en la función. Al momento de esta revisión **no está aplicada en producción** (el trigger en vivo no incluye ese valor).

### 55. `save_simulation_progress_atomic` — Requiere corrección (funcional)

1. Valida `selected_answer in ('A','B','C','D')`, pero `finish_simulation_atomic` y la API aceptan `E–G` para `english_part = 1`. Guardar progreso de un simulacro de inglés con esas respuestas falla con `invalid_selected_answer`.
2. Orden de locks: esta función toma `simulations … FOR UPDATE` y **después** `pg_advisory_xact_lock(user:sim)`. `finish_simulation_atomic` hace lo contrario (advisory primero). Un guardado y un cierre concurrentes del mismo simulacro pueden provocar un deadlock (40P01): PostgreSQL aborta una de las dos transacciones.

```sql
-- mover el advisory lock antes del SELECT … FOR UPDATE de simulations
perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || p_simulation_id::text, 0));
select * into v_sim from public.simulations where id = p_simulation_id and created_by = v_user_id for update;
-- validar la letra según questions.english_part (misma tabla de validación que finish_simulation_atomic)
```

### 62. `update_my_creator_profile` — Requiere corrección (baja)

`profiles` no tiene política UPDATE, así que solo dos funciones escriben `full_name`: `update_my_peakstyle_profile` (2–32 caracteres, rechaza `<`/`>`) y esta (2–60 caracteres, **sin** filtro HTML). `full_name` es el nombre público que devuelven `get_peakstyle_public_profile` y `get_creator_explorer_card_metadata`. Por esta vía un usuario puede fijar un nombre visible que incumple las reglas del perfil (más largo, con `<…>`). El riesgo depende de que algún render no escape el texto, pero rompe una invariante explícita.

```sql
if v_name ~ '[<>]' or v_bio ~ '[<>]' then
  raise exception 'html_not_allowed' using errcode = '22023';
end if;
-- y alinear la longitud con PeakStyle (2–32) o separar creator_display_name de full_name
```

## Hallazgos relacionados (fuera del alcance estricto, pero con impacto)

- **`public.game_progress` es escribible directamente por el dueño** (políticas INSERT/UPDATE con `auth.uid() = user_id`). Cualquier usuario puede fijar su propio `best_score`, `best_correct` y `games_completed` sin pasar por `complete_archivo_oculto_session`. Si el ranking usa `game_progress`, es manipulable. Recomendación: eliminar las políticas INSERT/UPDATE y dejar solo SELECT propio.
- `private.*`: `authenticated` tiene `USAGE` sobre el esquema y EXECUTE en los helpers `SECURITY DEFINER` leídos. Todos usan `auth.uid()` y no aceptan IDs ajenos salvo `is_community_member_blocked(uuid)`, que solo devuelve un booleano. Las tablas `private.*` sin RLS no tienen grants SELECT/INSERT para `authenticated`. No revisé si PostgREST expone el esquema `private`.
- Timeout de comunidad: `edit_community_message` y `vote_community_message_poll` no comprueban `is_community_timed_out()`; el guard de timeout de `community_messages` es solo `BEFORE INSERT`. Un usuario en timeout puede editar mensajes previos y votar. No lo clasifiqué como fallo porque la intención del producto no está documentada; para alinearlo, añadir `and not private.is_community_timed_out()`.
