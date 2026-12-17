# El Dorado — auditoría de seguridad y blindaje

Estado al 16-17 de diciembre de 2026, rama `feat/founder-intro`. **Ninguna de estas migraciones está aplicada en producción.** Este documento no es una certificación legal ni una auditoría externa. Es la revisión técnica del equipo, con pruebas que se pueden reproducir.

## 1. Qué se corrigió

| # | Hallazgo | Impacto | Solución | Prueba |
|---|---|---|---|---|
| 1 | La pluma se registraba en `after()`, cuando la respuesta ya había salido. | Carrera: se podía pedir la pista y responder antes de que quedara registrada, y cobrar igual. | `/api/juego/pista` espera a `juego_marcar_pista` (mismo candado por usuario que las respuestas) y entrega **las opciones guardadas**. Si no se puede registrar, responde 503 y no entrega la pista. El frontend no deja responder mientras la pluma está en camino. | `concurrencia: pista y respuesta en paralelo nunca pagan`; `economía académica` (idempotencia) |
| 2 | La pista aceptaba cualquier arreglo de opciones. | Con opciones inventadas se podía deducir la respuesta. | `validOptions`: exactamente 4, sin repetir, todas de la carta, incluida la correcta; si no, 400. | Manual contra el servidor de desarrollo: repetidas, 3 opciones y opción inventada → 400 |
| 3 | El tope de evidencias era COUNT y luego INSERT, fuera de transacción. | En paralelo se pasaba el tope y quedaban lotes a medias. | `juego_registrar_evidencias` (SQL, atómica): valida el lote (1-5 conceptos únicos con formato), toma el candado y aplica 1.500 por día de Bogotá. Entra el lote completo o nada. | `evidencias: tope atómico…`: 40 lotes en paralelo, entra exactamente 1 |
| 4 | Evidencia respondida con pista contaba igual que sin ayuda. | Dominio inflado. | Columna `con_pista`. `/api/juego/dominio` la trata como `autoeval` (práctica), sin competencia. | `evidencia con pista se marca…` |
| 5 | Al agotarse el tiempo, el juego manda una opción cualquiera, y esa respuesta pagaba si caía en la correcta. | Monedas por azar (25 %). | Sin `contexto` (tiempo agotado) no hay recompensa ni evidencia. | Revisión de código en la ruta |
| 6 | Oro, materiales, forja, equipo, jefes, cofres y misiones vivían solo en localStorage. | Se podía editar la partida y "comprar" o forjar cualquier cosa. | Partida autoritativa en el servidor (`private.juego_partidas`) con combates registrados (sección 3). | `combates…`, `jefes…`, `forja…`, `oro…`, `partida…` |
| 7 | Rate limit solo en memoria o inexistente en las rutas del juego. | Abuso entre instancias de Vercel. | `juego_consumir_limite`: límite en Postgres por usuario (`u:<uuid>`) o por IP con hash (`ip:<sha256>`), por minuto y por ruta. Si la base falla, se bloquea (falla cerrado). | `rate limit distribuido…` |
| 8 | 7 tablas de `private` sin RLS. | Defensa en profundidad: hoy solo `postgres` tiene permisos, pero un `grant` futuro las expondría. | `20261217060000_private_tables_rls.sql`: activa RLS sin políticas, que es lo correcto porque solo acceden funciones `SECURITY DEFINER` del dueño, y revoca las tablas de respaldo a anon/authenticated. | `RLS: un estudiante no lee…` comprueba RLS en todo `private` |

## 2. Pruebas

* `npm run test:juego`: lógica, mundo, dominio, RPG y coherencia de la economía (misiones, precios y jefes del servidor = los del juego; ningún `addOro` positivo sin proteger en modo nube). 50 pruebas.
* `npm run test:juego-seguridad`: 14 pruebas de abuso contra **Postgres 16 real**.
  * Usa los roles `anon`, `authenticated` y `service_role` (con BYPASSRLS), `auth.uid()` leído de la sesión, y los **privilegios por defecto de Supabase** en `public` (así se comprueba que los `revoke` funcionan).
  * Incluye una réplica del trigger de `profiles` y conexiones concurrentes reales.
  * Requiere `JUEGO_TEST_DATABASE_URL` (un Postgres desechable). **Si falta, falla; no se salta.**
  * En CI, el job `juego-seguridad` levanta `postgres:16.6-alpine` como servicio.
* La prueba anterior con PGlite (que se saltaba si faltaba) se eliminó. Sus casos están incluidos en la nueva.

Casos de abuso cubiertos:

* Identidad: ninguna función del juego es ejecutable por anon ni authenticated. Las definer tienen `search_path`.
* Leer o escribir tablas privadas o evidencias ajenas. Subirse las monedas con un UPDATE directo.
* Fallar y luego acertar; repetir; pista + respuesta en paralelo; la misma respuesta correcta 24 veces en paralelo (paga 1).
* Lotes de evidencia en paralelo sobre el tope, lotes vacíos, repetidos, de más de 5 o con conceptos inválidos.
* Jefe académico reclamado 12 veces en paralelo (1). Bono de jefe del mundo cobrado dos veces (1).
* Progreso local exagerado (tope 300 de oro y nivel 8, una sola vez).
* Cerrar un combate sin aciertos, al instante, o 10 veces en paralelo (paga 1). Aciertos o cobro en un combate ajeno. Premios fuera de rango. Nivel de criatura inflado.
* Forjar sin materiales, sin nivel o sin el jefe requerido; 10 forjas en paralelo (1). Equipar algo no forjado.
* Gastar más de lo que se tiene; cobrar un cofre 12 veces en paralelo (1); 30 gastos en paralelo nunca dejan saldo negativo.
* Rate limit: 20 llamadas en paralelo con cupo 15 (pasan 15); clave o bucket inventados.

## 3. Partida autoritativa (cómo funciona)

* **Se activa solo** si hay sesión **y** la migración está aplicada. Sin eso, el juego sigue en modo local sin cambios: esas monedas no tienen valor real y las PeakCoins siguen protegidas en el servidor.
* **Primer ingreso:** `juego_partida_obtener` crea la partida reconociendo, una sola vez, oro ≤ 300 y XP ≤ 3.220 (nivel 8). Materiales, forja, jefes y bestiario empiezan vacíos en el servidor, porque lo local no es verificable. Es la política de reconciliación del progreso anterior. La partida local no se borra.
* **Combate:**
  1. `combate iniciar`: especie real, nivel acotado al del jugador + 4, aciertos requeridos (1, o 2 si es jefe), máximo 3 abiertos y 600 por día.
  2. Cada respuesta correcta con ese `combate` suma un acierto, **antes** de responder.
  3. `cerrar`: el servidor calcula oro, XP y botín con su propio azar. Exige los aciertos y una duración mínima. Paga el bono de jefe solo la primera vez y cierra el combate una sola vez.
* **Forja, equipo y oro:** el navegador solo dice la receta o el motivo (`gasto:posada`, `cofre:<id>`, `mision:<id>`, `derrota`). Precios, recetas y premios salen del servidor.
  * Un cofre solo vale si existe en los mapas.
  * Una misión exige el bestiario validado.
  * Cofres, misiones y portal se cobran una vez.
* **Sigue siendo local, sin valor económico (documentado):** nivel y XP para el combate, banderas de historia y misiones, memoria de NPCs, pociones y plumas compradas (el oro sí se descuenta en el servidor), y el oro que dan los acertijos de Chía y la bruja (en modo nube no se suma).
* **Limitación:** una misión revisa el bestiario total, no las criaturas derrotadas desde que se aceptó. Se cobra una sola vez, así que no permite farmeo.

## 4. APIs del juego

| Ruta | Sesión | Origen | Tamaño | Límite/min | Notas |
|---|---|---|---|---|---|
| `cartas` | opcional | mismo | 8 KB | 30 | ids validados, máximo 80 |
| `responder` | opcional | mismo | 1 KB | 45 | el usuario sale de la sesión; combate en uuid |
| `pista` | opcional | mismo | 2 KB | 15 | registro síncrono; 503 si no se registra |
| `partida` | obligatoria | mismo | 256 B | 30 | |
| `combate` | obligatoria | mismo | 512 B | 40 | |
| `forja` / `equipo` | obligatoria | mismo | 256 B | 20 | |
| `oro` | obligatoria | mismo | 256 B | 30 | |

Todas responden `Cache-Control: private, no-store`. Los errores de base no exponen detalles. Nunca se acepta un `user_id` del navegador. El CSRF se cubre con la comprobación de mismo origen y el JSON obligatorio.

## 5. Funciones SECURITY DEFINER ejecutables por `authenticated` (65)

Método: lectura en producción, solo lectura, el 17-12-2026.
* Todas tienen `search_path` fijo y ninguna es ejecutable por `anon`.
* Para cada una se revisó si usa `auth.uid()`, un helper de autorización (`private.is_platform_admin`, permisos de comunidad o fundador) y escrituras atómicas (FOR UPDATE, ON CONFLICT o advisory lock).
* Las marcadas como *revisión manual* tienen ese resultado automático correcto, pero no se leyó su cuerpo completo en esta pasada. **No se revocó ninguna**: todas las usa la app con la sesión del estudiante, y revocarlas rompería módulos ajenos.

| Clasificación | Funciones |
|---|---|
| **Segura y justificada** (cuerpo revisado) | `consume_api_rate_limit`, `update_user_streak`, `ensure_current_user_season`, `get_subject_performance_for_attempts`, `get_peakstyle_member_cosmetics`, `purchase_avatar_offer`, `purchase_character`, `claim_archivo_oculto_reward`, `claim_que_es_esa_vaina_chest`, `get_rafael_review_queue`, `update_my_creator_profile` y `update_my_peakstyle_profile` (solo nombre, bio y pronombres; no tocan monedas ni rol) |
| **Requiere corrección (otro módulo, no se tocó)** | `purchase_profile_cosmetic`: actualiza `profiles.coins` **sin** `peakscore.internal_operation`. El trigger `prevent_profile_privilege_changes` lo bloquea y la compra siempre falla. No es explotable: falla cerrado. Se corrige poniendo `set_config('peakscore.internal_operation','purchase_profile_cosmetic',true)` y añadiendo ese valor a la lista del trigger. Pide autorización porque toca un trigger de seguridad compartido. |
| **Segura con permisos mejorables** | `get_keruv_security_status`, `get_miguel_security_status` y `can_attach_community_files()` sin argumentos: no usan `auth.uid()` directo pero sí helpers de administrador. Se podrían limitar a un rol de staff. `get_peakstyle_public_profile` y `get_creator_drive_file_view_counts` devuelven datos de otros usuarios a propósito (perfil público y conteos). Conviene confirmar que no devuelven campos privados. |
| **Revisión manual** (uid + autorización detectados) | El resto (≈48): funciones de comunidad (`manage_*`, `moderate_*`, `restore_*`, `resolve_*`, `review_*`, `set_*`, `update_community_*`, `join_*`, `request_*`, `create_*_poll`, `vote_*`, `edit_*`, `keruv_clean_*`, `get_my_*`), simulacros (`finish_simulation_atomic`, `save_simulation_progress_atomic`, `delete_user_simulation`), creadores (`record_*`, `get_creator_explorer_*`, `get_my_creator_dashboard_stats`), cosméticos (`equip/unequip_profile_cosmetic`, `equip_character`, `get_my_avatar_unlocked_items`), archivo (`complete_archivo_oculto_session`) y límites (`consume_*_rate_limit`) |
| **Vulnerable** | Ninguna encontrada |

Las funciones del juego (`juego_*`) no aparecen en esta lista porque solo las ejecuta `service_role` (probado).

## 6. Advisors (17-12-2026, solo lectura)

| Advisor | Hallazgo | Impacto | Decisión |
|---|---|---|---|
| Seguridad · `rls_enabled_no_policy` (48) | Tablas de servidor con RLS y sin políticas | Ninguno: es el patrón correcto para tablas que solo usa el servidor (deniega todo a anon y authenticated) | Documentado. No se añaden políticas genéricas. |
| Seguridad · `authenticated_security_definer_function_executable` (65) | Ver sección 5 | Ver sección 5 | Clasificadas; una corrección pendiente en otro módulo |
| Seguridad · `auth_leaked_password_protection` | Desactivada | Se pueden usar contraseñas filtradas | **Paso manual:** Supabase Dashboard → Authentication → Sign In / Providers → Email → *Password security* → activar **Leaked password protection** (puede requerir plan Pro) |
| Rendimiento · `unindexed_foreign_keys` (41) | Llaves foráneas sin índice (comunidad, creadores) | Lentitud en borrados y joins a escala | Otros módulos; no se tocó |
| Rendimiento · `auth_rls_initplan` (1) | `realtime.messages` re-evalúa `auth.*()` por fila | Rendimiento | Otro módulo |
| Rendimiento · `no_primary_key` (3) | Tablas `backup_20261214_*` | Ninguno funcional | Son respaldos; se recomienda borrarlos cuando ya no hagan falta (con autorización) |
| Rendimiento · `unused_index` (94), `multiple_permissive_policies` (11) | Índices sin uso; políticas duplicadas | Rendimiento | Otros módulos; requieren revisión de dependencias |
| Salud | Sin hallazgos | — | — |

Las migraciones del juego indexan sus llaves (`juego_combates (user_id, estado)`, `juego_evidencias (user_id, created_at)`).

## 7. Migraciones: orden, aplicación y reversa

Orden: `20261215060000_juego_recompensas` → `20261216040000_juego_dominio` → `20261217050000_juego_partida_autoritativa` → `20261217060000_private_tables_rls`. Las dos primeras se editaron directamente porque **nunca** se aplicaron en ningún entorno compartido (la última aplicada en producción es `20261215015544`).

**Aplicar (solo con autorización explícita):**
1. Aplicar en una rama o proyecto de staging.
2. Correr `npm run test:juego-seguridad` contra esa base.
3. Probar el juego con una cuenta de prueba: combate, cofre, forja, portal.
4. Solo entonces aplicar en producción, en el orden de arriba.

**Reversa:**
* Las tres primeras solo crean objetos `juego_*` nuevos:
  * `drop function public.juego_*` (todas las versiones);
  * `drop table public.juego_evidencias, public.juego_diagnosticos, private.juego_aciertos, private.juego_jefes, private.juego_intentos, private.juego_limites, private.juego_partidas, private.juego_combates`;
  * `drop function private.juego_nivel, private.juego_partida_json`.
  * El juego vuelve solo al modo local, porque las rutas detectan "no migrado".
* La de RLS se revierte con `alter table private.<tabla> disable row level security` para las 7 tablas. No hace falta, porque no cambia el comportamiento: solo accede el dueño.

## 8. Recursos, procedencia y licencias

* **Música:** las 13 pistas del manifiesto (`lib/game/audio/manifest.mjs`) están **pendientes**. Los archivos están en el equipo del autor y no en el repositorio. No se simula su reproducción. Antes de subir cada pista hay que registrar autor, licencia y fuente en el manifiesto (`validateAudio` lo exige).
* **Voces:** no hay generación en tiempo real (sin ElevenLabs ni otras APIs de pago).
* **Efectos:** se sintetizan en el navegador (Web Audio); no hay archivos de terceros.
* **Gráficos del juego:** generados por código (`lib/game/world/pixel.ts`) y retratos propios.
* **Sprites LPC del Avatar Studio:** `public/avatar-assets/lpc/credits.json` lista autores y licencias (CC-BY-SA 3.0 / GPL 3.0 / OGA-BY, entre otras). **Obligación:** mostrar la atribución y compartir las obras derivadas con la misma licencia cuando aplique. No es "libre de obligaciones".
* **Dependencias directas:** MIT, Apache-2.0, ISC y MPL-2.0 (`mediabunny`, copyleft por archivo: se cumple sin modificar sus archivos). Se añadió `pg@8.23.1` (MIT), solo de desarrollo y fijado.
* **`npm audit --omit=dev`:** 1 moderada (`semver`, ReDoS en el parseo de rangos, transitiva). No se aplicó `--force`. Conviene revisarla en un cambio aparte.

## 9. Multijugador futuro

Las reglas ya están en el servidor: combates con dueño y ventana de tiempo, premios únicos y candado por usuario. Un modo multijugador debe reutilizar estas funciones y **no** abrir escrituras directas a las tablas ni aceptar resultados calculados por un cliente.
