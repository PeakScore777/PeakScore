# El Dorado online: mundo vivo, clanes, guerras, PvP y mundo compartido

Estado: implementado en la rama `feat/founder-intro`, sin commit y **sin aplicar a producción**.
La migración `supabase/migrations/20261221185946_el_dorado_clanes_guerras_pvp.sql`
se creó con `supabase migration new` (CLI 3.7.0) y se probó contra Postgres 16 local.

## Arquitectura

```
Navegador (Canvas)                       Next (rutas /api/el-dorado/*)            Postgres (Supabase)
─────────────────                        ─────────────────────────────            ───────────────────
engine.ts  ← fauna.ts (animales)         guardedJson: mismo origen, tamaño,        funciones SECURITY DEFINER
           ← remotos (otros jugadores)   sesión, límite por usuario                (solo service_role)
ClanesApp  → /clanes /preguntas /pvp     bank.ts elige la pregunta Saber 11        private.el_preguntas guarda
           → /clasificacion /memoria     y manda la correcta SOLO a la base        la correcta; paga una vez
mundo-compartido.ts → /mundo (cupo)      online.ts: errores → mensajes claros      el_honor: libro mayor
           ↔ Realtime canal privado                                               realtime.messages: RLS
             eldorado:<n> (Presence +                                              por canal (instancia, clan,
             Broadcast, sin autoridad)                                             partida PvP)
```

- El motor Canvas sigue siendo el único motor. Los animales son actores `kind: "animal"`
  con su propia capa de dibujo (hojas no LPC) que usa la cámara, colisiones, orden por
  profundidad y bucle del mundo.
- Toda escritura sensible pasa por una función de Postgres llamada con `service_role`
  y el usuario de la sesión. El navegador no puede ejecutar esas funciones ni leer las
  tablas (probado).
- Realtime nunca da recompensas: solo presencia, movimiento y avisos efímeros.

## Recursos gráficos

`node scripts/el-dorado/build-runtime-assets.mjs` copia a `public/game/el-dorado/` solo lo
usado y escribe `manifest.json` con datos leídos de los metadatos de cada paquete.

| Paquete | Usado | Para qué | Licencia |
|---|---|---|---|
| Top-Down Animals | 12 hojas + datos de `sheet.json` | Fauna del mundo | Pixelwright Studio; no redistribuir suelto |
| StarterVillage 32x32 | 21 edificios, vaca/oveja/cerdo/pato | Fortalezas de clan, comparación de casas, granja | TheTogi; no redistribuir suelto |
| Pipoya 16x16 | `BaseChip` (piedra, arcos, rastrillo) | Murallas y portones de fortaleza | Pipoya; no redistribuir suelto |
| Serene Village | no | Sus casas vienen en un tileset sin metadatos de recorte; queda pendiente | CC BY 4.0, LimeZu |

Créditos en `public/game/el-dorado/CREDITOS.md`. **Aviso de licencia:** los paquetes
originales están en `assets-source/` dentro del repositorio; si el repositorio es
público, eso puede contar como redistribución de los archivos sueltos, que las tres
licencias prohíben. Conviene mantener el repositorio privado o sacar `assets-source/`
del control de versiones.

Casas: `/aprender/el-dorado/comparar` muestra las casas actuales junto a las de
StarterVillage a la misma escala. Las casas de paja de la aldea muisca se conservan;
ninguna casa del mundo se reemplazó todavía (decisión pendiente con la escena a la vista).

## Fauna

`lib/game/world/fauna.ts`: 16 especies, población por región con semilla (máximo 12 por
zona), estados descansar/pastar/caminar/nadar/huir/volver/advertir. Piensa cada
350–800 ms, se congela fuera de ~1,5 pantallas y carga cada hoja solo cuando la especie
aparece. Rapidez = `speed_px_per_frame × fps` de la hoja (las patas no patinan).
Domésticos se acarician (E); asustadizos huyen del jugador y de criaturas; lobo, oso y
jabalí gruñen y no persiguen: no son enemigos.

## NPCs

- Oficios con animación propia, saludo al acercarse, fogata de noche, destinos que nunca
  caen en agua o rocas.
- Horario: al mediodía y al atardecer los que no pelean van a la fogata más cercana y
  conversan entre ellos (turnos de frases).
- Memoria persistente: `private.el_npc_memoria` + `/api/el-dorado/memoria`; se une con la
  del dispositivo (`mergeMemory`) sin perder recuerdos. Diálogos y voces de Sabio,
  Cacique y Yuma no se tocaron.

## Clanes, honor y fortalezas

- Roles líder / colíder / oficial / miembro; un solo clan activo por jugador (PK);
  exactamente un líder (índice único parcial); transferencia ordenada.
- Honor = libro mayor `private.el_honor` con `ref` única (idempotencia). Histórico y
  disponible separados; gastar no reduce el histórico. Aporte por miembro.
- Fuentes: preguntas Saber 11 asignadas por el servidor (4/7/11 por dificultad, tope
  160/día y 40 preguntas/día), guerras (400 ganador, 80 participación, 200 empate) y PvP
  (30 victoria / 8 participación si acertó algo). Todo en `private.el_reglas` y
  `private.el_costos`.
- Fortaleza en 5 etapas por honor histórico (1 000 / 4 000 / 12 000 / 30 000). 12
  estructuras con 5 niveles, costo en honor y materiales del inventario de El Dorado,
  tiempo de obra; candado por clan (10 mejoras simultáneas cobran una, probado).

## Exploración y guerras

- Al pisar una región en el juego se registra la exploración y se descubren las
  fortalezas de esa región; solo se ven en el mapa (del juego y del panel) las propias y
  las descubiertas.
- Guerra: declarar (líder/colíder, clan descubierto) → el defensor acepta → dura
  exactamente 12 h (`termina_at = inicia_at + 12 h`, restricción CHECK) con la hora de la
  base. Puntos solo por respuestas correctas asignadas, una vez por pregunta. Cierre
  idempotente con la hora del servidor; resultado inmutable (trigger).
- El cierre se ejecuta en cada lectura o acción. Para cerrar aunque nadie entre, se puede
  programar `select public.el_guerras_cerrar_vencidas()` con pg_cron (no se creó la tarea).

## PvP 1v1–5v5

- Cola por modalidad exacta; un 5v5 necesita 10 personas reales en esa cola (probado con
  9 → sigue buscando). Sin bots. Grupos van juntos al mismo equipo.
- Rondas: el servidor abre la ronda con la pregunta, `inicia_at`/`termina_at` de la base,
  una respuesta por ronda (PK), la correcta no se envía hasta cerrar. Puntos: 100 por
  acierto + hasta 30 por rapidez + racha (tope 40): manda la precisión. Nivel, monedas y
  cosméticos no cuentan. Elo por equipos.
- Reconexión: `GET /api/el-dorado/pvp` devuelve el estado completo. 3 rondas sin responder
  = abandono; un equipo sin nadie pierde. Partidas olvidadas se cierran solas (3 min).

## Mundo compartido y límites reales

Supabase Realtime en plan Free: 200 conexiones simultáneas, 100 mensajes/s por proyecto,
20 mensajes de presencia/s ([límites](https://supabase.com/docs/guides/realtime/limits)).
Configurado en 4 instancias × 8 jugadores = **32 jugadores simultáneos en el mundo**,
posición a 4 Hz máximo y solo si cambia (quieto: un recordatorio cada 5 s). Con 32
jugadores moviéndose sin parar se podría llegar al techo de mensajes; si se necesita más,
las opciones gratuitas son bajar a 2 Hz o compartir instancia por región; más allá de eso
hace falta otro plan o un servidor de juego propio. Lleno → respuesta controlada
("El Dorado está lleno") y se sigue jugando en el mundo propio.

Para que las políticas de canales privados se apliquen hay que **desactivar "Allow
public access"** en Realtime Settings del proyecto (paso manual del dashboard).

## Endpoints

| Ruta | Método | Qué hace |
|---|---|---|
| `/api/el-dorado/clanes` | GET / POST | Panel del clan, fortalezas visibles; crear, invitar, solicitar, resolver, rol, expulsar, transferir, abandonar, disolver, editar, mejorar, explorar, declarar, aceptar/rechazar desafío |
| `/api/el-dorado/clanes/buscar` | GET | Búsqueda pública (sin ubicación) |
| `/api/el-dorado/clasificacion` | GET | Clanes por honor y PvP por rating |
| `/api/el-dorado/preguntas` | POST | Pedir y responder preguntas de honor y de guerra |
| `/api/el-dorado/pvp` | GET / POST | Estado (abre rondas), cola, grupos, responder |
| `/api/el-dorado/mundo` | POST | Entrar (instancia con cupo), latido, salir |
| `/api/el-dorado/memoria` | GET / POST | Memoria de NPC en la cuenta |

## Pruebas

- `tests/el-dorado-online-db.test.mjs` (Postgres real, en `npm run test:juego-seguridad`):
  clanes y permisos, honor, mejoras concurrentes, exploración, guerra de 12 h, PvP
  1v1/2v2/3v3/4v4/5v5, abandono, cupo del mundo, canales privados y bloqueo del navegador.
- `tests/el-dorado-fauna.test.mjs`, `tests/juego-rpg.test.mjs` (mesa de crafteo y memoria).

## Pendiente (no está hecho)

- No se ha probado con varios navegadores reales conectados a Supabase Realtime ni con
  jugadores reales en PvP: el entorno de desarrollo no llega a `*.supabase.co`. La lógica
  del servidor sí está probada contra Postgres.
- Reemplazo de casas en el mundo y nuevos pueblos con los edificios de StarterVillage.
- Serene Village (recorte de su tileset) e interiores de fortaleza (vista de patio e
  interiores).
- Tarea pg_cron para cerrar guerras/partidas sin visitas.
- Invitaciones entre jugadores dentro del mundo (hoy van por el canal del clan en el
  panel de PvP).
