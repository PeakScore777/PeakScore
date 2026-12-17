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

Revisión individual del SQL completo de las 65 (solo lectura, 17-12-2026) en `docs/el-dorado-funciones-definer.md`. Resultado: 59 seguras y justificadas, 5 requieren corrección, 1 riesgo confirmado, 0 requieren reducción de permisos. Ninguna es ejecutable por `anon`. No se revocó ninguna.

* **Riesgo confirmado: `finish_simulation_atomic`.** Lo verifiqué leyendo el cuerpo. Llamada repetidamente con `p_attempt_id = null`, crea un intento nuevo y lo cierra en la misma llamada, y `grant_simulation_rewards` solo deduplica por intento. Resultado: XP (y monedas en `icfes_simulation`) sin límite. Afecta también al ranking por XP.
  * La corrección está preparada como propuesta en `supabase/propuestas/20261217090000_simulation_rewards_antifarm.sql`, fuera de `migrations/` a propósito. Cambia el módulo de simulacros: hay que revisarla y autorizarla.
  * **NO VERIFICADO** con pruebas.
* **Requieren corrección:**
  * `purchase_profile_cosmetic`: corregida en `20261217070000` (sección 10).
  * `moderate_community_member` y `moderate_community_space_member`: un moderador puede rebajar un baneo o una expulsión a un timeout corto.
  * `save_simulation_progress_atomic`: no acepta las respuestas E–G y toma los candados en orden inverso a `finish`, con riesgo de deadlock.
  * `update_my_creator_profile`: nombre de hasta 60 caracteres sin el filtro de PeakStyle.
  * Estas cuatro son de otros módulos: quedan documentadas con su propuesta y sin tocar.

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


## 10. Cierre del 17-12-2026

### Aciertos de combate autoritativos

**Defecto reproducido en `fe35af19e`.** `juego_combate_acierto` sumaba un acierto con cualquier carta del banco, aunque no fuera del combate. Con el tiempo agotado, el juego mandaba `opciones[0]`, y si era la correcta, sumaba.

**Ahora:**
* **Preguntas asignadas.** `combate iniciar` asigna las preguntas. Parte del plan de repaso del jugador, y el servidor completa como mínimo 4 y mezcla cartas elegidas por él. Las guarda en `private.juego_combate_preguntas` con sus 4 opciones y la respuesta.
* **Revisión atómica.** `juego_combate_responder` revisa y suma en la misma transacción, con el candado del usuario. Solo cuentan preguntas de ese combate, del dueño, con el combate abierto y sin vencer.
* **Solo la primera respuesta decide.** Fallar o agotar el tiempo y después mandar la correcta ya no suma.
* **Tiempo agotado.** El juego manda `opcion: null`. Con sesión, la pregunta queda respondida en el combate y como intento fallido del día. No hay acierto, ni PeakCoins, ni evidencia.
* **Contexto obligatorio.** Una respuesta elegida sin `contexto` se rechaza (400).
* **Jefe e intento.** El jefe lo decide la especie. El tipo debe ser válido para la especie, y el nivel se acota a nivel del jugador + 2.
* **Combate vencido.** Si el combate vence o se cierra (409), el juego sigue sin botín en vez de reintentar para siempre.

### Pluma

Las opciones de `definir` son deterministas por carta y por día de Bogotá; se acepta el conjunto de hoy y el de ayer. El servidor puede demostrar que las 4 opciones son las que entregó. Reconocer y aplicar ya usaban el conjunto fijo del banco.

### Recompensas y evidencias

* Se guardan antes de responder. La respuesta indica `registro: ok | ninguno | error`, ya no en `after()`.
* La evidencia lleva un `intento` (uuid por pregunta mostrada): reenviar la misma petición no duplica.

### Cosméticos

Migración aditiva `20261217070000`:
* El trigger reconoce **un** valor más: `purchase_profile_cosmetic`. Lo demás queda idéntico a producción.
* La función pone la marca solo durante el UPDATE y la limpia después.
* Se probó con la réplica fiel del trigger:
  * El fallo existía antes de la migración.
  * Compra correcta, con ledger y auditoría.
  * Saldo insuficiente, cosmético inexistente o retirado, y sin sesión: se rechazan sin cobrar.
  * Doble compra y 30 compras concurrentes: se cobra una sola vez.
  * La marca no sirve para nada más.

### Ranking (/comunidad/ranking)

Migración `20261217080000`:
* `private.xp_eventos`, alimentada por un trigger AFTER sobre `profiles.xp`. Sirve para el ranking semanal y mensual desde que se aplique la migración.
* `user_badge_showcase` y `set_my_badge_showcase`: vitrina de insignias, solo con insignias desbloqueadas.
* `get_community_ranking` y `get_my_community_rank`: requieren sesión y acceso a la comunidad.
  * No exponen el correo.
  * Muestran el top 150; más allá, solo la ventana de ±25 puestos alrededor del propio puesto.
  * El top 150 **no** es una frontera de privacidad: los ids, nombres y niveles ya son legibles por otras vías dentro de la comunidad.
* `user_avatars` se agrega a Realtime.

**Corrección incorporada en `feat/founder-intro`:** `supabase/migrations/20261217100000_simulation_rewards_antifarm.sql` reemplaza `finish_simulation_atomic` con controles de elegibilidad, una recompensa por simulacro/usuario y tope diario. **Producción sigue sin modificar** hasta que se autorice y aplique esa migración.

### Avatares

* Cuerpo, ropa y arma usan siempre la misma hoja al caminar, correr y en reposo.
  * Si una pieza no tiene "correr", todo el personaje camina, al ritmo de correr.
  * Si no tiene "reposo" (todas las armas grandes), queda de pie.
* La guardia de combate sin hoja cae al reposo normal.
* Contrapartida: esos avatares no "respiran" en reposo.

### Pruebas (17-12-2026)

| Comando | Entorno | Pasan | Fallan | Omitidas |
|---|---|---|---|---|
| `npm run test:juego` | Node | 50 | 0 | 0 |
| `npm run test:juego-seguridad` | Postgres 16 real (local) | 31 | 0 | 0 |
| `npm run test:juego-http` | `next dev` + Postgres 16 real (PostgREST y GoTrue emulados en `tests/helpers/juego-gateway.mjs`) | 12 | 0 | 0 |
| Recorridos Playwright w11–w17 | `next dev` | sin errores de página | — | — |
| `tsc --noEmit` | — | sin errores nuevos (1 preexistente en `app/register`, que no se toca) | — | — |
| `next build` | local | **bloqueado**: Google Fonts no es accesible desde este entorno (`Failed to fetch Zilla Slab`) | — | — |

### Diferencias de entorno y lo que falta verificar

* El Postgres de prueba no es Supabase. PostgREST, GoTrue y Realtime están emulados o ausentes; los roles, la RLS, los grants y las funciones son reales.
* **Staging temporal:** se creó `PeakScore-Staging-Temporal` (`dthnenfibjnikgvxaowm`) en Free, us-east-1. Se aplicaron las migraciones del juego, cosméticos y ranking y se probó la migración anti-farming contra las definiciones exactas de recompensas y trigger de producción. El esquema base reconstruido era parcial; esta prueba no equivale a una copia íntegra ni a una validación end-to-end de todos los módulos. El proyecto quedó pausado al cerrar las pruebas; no se modificó producción.
* Antes de producción hay que:
  1. Crear una rama de staging (autorización).
  2. Aplicar `20261215060000` → `20261216040000` → `20261217050000` → `20261217060000` → `20261217070000` → `20261217080000`.
  3. Correr las tres suites con `JUEGO_TEST_DATABASE_URL` apuntando a la base de staging, solo si es desechable.
  4. Probar en el navegador con una cuenta de prueba: combate, cofre, forja, compra de cosmético y ranking.
  5. Ejecutar los advisors.
* **Reversión** (de la más nueva a la más vieja):
  * Ranking:
    * `drop trigger profiles_xp_eventos on public.profiles`
    * `drop function public.get_community_ranking, public.get_my_community_rank, public.set_my_badge_showcase, private.ranking_*, private.registrar_xp_evento`
    * `drop table public.user_badge_showcase, private.xp_eventos`
    * `alter publication supabase_realtime drop table public.user_avatars`
  * Cosméticos: volver a crear las dos funciones con la definición anterior. Está copiada en `tests/cosmeticos-compra.test.mjs` (constante `ORIGINAL`) y en la sección `prevent_profile_privilege_changes` de `tests/helpers/juego-db.mjs`.
  * Juego: ver la sección 7.
  * **NO VERIFICADO** en staging.

## 11. Anti-farming de recompensas de simulacros

**Defecto confirmado en producción por lectura, 17-12-2026:** `finish_simulation_atomic(p_simulation_id, NULL, answers)` podía crear y cerrar un intento nuevo en la misma llamada. Como `grant_simulation_rewards` deduplica por ID de intento, repetir la llamada podía volver a otorgar XP y, en simulacros ICFES, PeakCoins.

Migración correctiva: `20261217100000_simulation_rewards_antifarm.sql`.

Reglas:
* El intento debe haberse abierto antes del cierre. La compatibilidad que crea y cierra un intento en una sola llamada conserva el resultado, pero no entrega recompensa.
* Debe existir al menos una respuesta.
* El intento debe durar como mínimo 5 segundos por pregunta, con un máximo exigido de 10 minutos.
* Cada usuario cobra una sola vez por simulacro, aunque abra nuevos intentos.
* Máximo 30 simulacros recompensados por usuario y día de Bogotá.
* El límite diario usa un advisory lock por usuario; evita que cierres simultáneos de simulacros distintos superen el tope.
* Founder, Admin y estudiantes tienen exactamente las mismas reglas. No se añade ninguna excepción por rol.
* `finish_simulation_atomic` sigue siendo ejecutable solo por `authenticated`; `anon` y `service_role` no pueden invocarla directamente. `grant_simulation_rewards` permanece no ejecutable directamente por usuarios.

Validación:
* GitHub Actions, job **El Dorado security tests (real Postgres)**: 50/50 pruebas unitarias, 36/36 pruebas de seguridad y 12/12 pruebas HTTP; cero fallos en esas tres suites.
* La suite nueva `tests/simulation-rewards-antifarm.test.mjs` comprueba permiso de ejecución, intento sin respuestas incluso con perfil admin, recompensa legítima, segundo intento sin pago, cierre demasiado rápido y 31 simulacros concurrentes con exactamente 30 recompensas.
* En el proyecto Supabase temporal se validó con la definición exacta de producción de `grant_simulation_rewards` y el trigger `prevent_profile_privilege_changes` (hashes de definición iguales). Se verificó que el cierre sin respuestas no paga, el primer cierre válido paga una vez, un intento posterior del mismo simulacro no vuelve a pagar y 31 simulacros del día terminan con 30 eventos de recompensa y uno bloqueado.
* El esquema de staging era parcial y solo incluía los objetos necesarios para estas pruebas; no equivale a una copia íntegra de producción.

**Estado de despliegue:** la migración está en `feat/founder-intro`; NO se aplicó en producción ni se hizo merge a `main`.

**Reversa:** `supabase/rollback/20261217100000_simulation_rewards_antifarm.rollback.sql` restaura la definición original de producción y elimina el helper privado. Usar solo si se autoriza una reversión.