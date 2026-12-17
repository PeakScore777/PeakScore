# El Dorado → MMORPG 2D · Auditoría (fase 0) y primer bloque

Rama: `feat/founder-intro`. Este documento separa lo que funciona, lo que está a medias y lo que no existe. No marca nada como terminado si solo está preparado.

## Fase 0 · Diagnóstico

### Existe y funciona (verificado jugando con un bot en el navegador)
- Mundo abierto de pixel art con dos mapas: **Selva** (136×104 tiles) e **Inframundo** (96×80). Se pasa de uno a otro por el portal (nivel 20 o 1.500 de oro).
- Renderer en canvas propio (`lib/game/world/engine.ts`) con cámara entera, luces, ciclo día/noche, lluvia, partículas y minimapa. Se conserva.
- Personajes LPC con estas animaciones reales: `idle`, `walk`, `run`, `combat_idle`, `slash`, `thrust`, `spellcast`, `shoot`, `halfslash`, `hurt`, `jump`, `emote`. No hay animaciones de esquiva, bloqueo ni ataque pesado.
- Combate por turnos en escena lateral: cada acierto es un golpe, con críticos, rachas, Destello, amuletos, pociones y plumas.
- Jefes en mazmorras por salas: Rey de Huesos, Guerrero Jaguar, Caudillo Orco, Cerbero, Reina Lich, Zarkhul, Nigromante y Vorgrim.
- Más de 30 NPC con diálogos escritos, temas que enseñan y misiones secundarias de cacería. Los guerreros pelean contra criaturas cercanas.
- Misión principal lineal de 11 etapas (`QUESTS`).
- Motor de aprendizaje: currículo Saber 11, dominio por evidencias, diagnóstico del Sabio y perfil académico.
- PeakCoins validadas en el servidor y accesorios del Mercado por jefes (migración pendiente de aplicar).

### Existe pero incompleto
- **Persistencia**: la partida del mundo vive en `localStorage`. Solo el dominio académico tiene sincronización con la cuenta, y su migración aún no está aplicada.
- **Inventario**: antes de este bloque solo existían pociones, plumas y amuletos.
- **IA de enemigos**: antes era "si estás a menos de 150 px, te persigue", sin vista ni oído.
- **NPC**: deambulan cerca de casa, duermen de noche y pelean, pero no tenían memoria ni reputación.
- **Audio**: solo efectos sintetizados con WebAudio. No hay música, ambientes ni voces.

### No implementado
- Multijugador (presencia, sincronización, grupos, gremios, chat, coliseo, intercambio).
- Combate de acción en tiempo real (hitboxes, esquiva, bloqueo). El combate actual es por preguntas.
- Motor de misiones por datos con ramas y consecuencias, y diálogos ramificados con decisiones.
- Rutinas horarias de NPC (más allá de dormir de noche), economía dinámica, eventos mundiales programados y actividades secundarias (pesca, minería…).
- Mundos planeados que no existen: Nivaria, Islas Celestes, Reino Sumergido, Ciudad de los Engranajes, Civilización Perdida, Archivo de los Mundos, Bosque Primordial y Dominio de los Elementos.

### Necesita assets nuevos
- **Música**: 13 pistas que están en el computador del equipo y no en el repositorio (ver `lib/game/audio/manifest.mjs`).
- **Ambientes**: 13 bucles (selva, cementerio, inframundo, lluvia, viento, fuego…).
- **Voces**: 6 personajes con su interpretación descrita. Por ahora no hay ninguna línea grabada.
- **Combate de acción**: animaciones de esquiva y bloqueo, y un sprite de arco para el héroe, si se quiere ese estilo.
- **Fauna pasiva** (animales que no atacan): no hay sprites de animales neutrales en el catálogo.

### Necesita migración (sin aplicar; requieren aprobación)
- `20261214150000_avatar_outfits`, `20261214160000_battle_pass`, `20261215060000_juego_recompensas` y `20261216040000_juego_dominio`.
- Para validar la forja, el inventario y el comercio en el servidor hará falta una migración nueva de inventario autoritativo (no está escrita todavía).

### Riesgos técnicos
- `JuegoApp.tsx` pasa de 2.500 líneas. Conviene seguir sacando sistemas a módulos puros, como en este bloque.
- Toda la partida del mundo es local: hoy un jugador puede editar su `localStorage`. Las PeakCoins y los accesorios no se ven afectados porque se validan en el servidor.
- El build de producción no se puede correr en este entorno porque bloquea las fuentes de Google. Vercel sí puede.

## Primer bloque construido (fases 1–3, parcial)

| Sistema | Qué hace de verdad | Archivo |
|---|---|---|
| Materiales y botín | 10 materiales. Cada especie suelta los suyos; los élites con el doble de probabilidad y los jefes siempre. Se guardan en la partida con tope de 99. | `lib/game/rpg/items.mjs` |
| Forja | 11 recetas con Gaspar (selva) y Vulkan (inframundo). Consume materiales y oro, exige nivel, no duplica, y una receta exige haber liberado la forja de Vorgrim. | `items.mjs` + `forge()` en `JuegoApp.tsx` |
| Equipo | Arma, armadura y accesorio cambian el combate: daño por acierto, daño recibido, ventana de crítico y curación al ganar. La daga, el hacha y el mandoble se sienten distintos (velocidad contra fuerza). | `gearStats`, `mitigate` |
| Bestiario | Cuenta las criaturas derrotadas por especie. | `save.bestiario` |
| Memoria de NPC | Visitas, reputación (−100 a 100) y recuerdos con peso y tope (olvida primero lo menos importante). | `lib/game/npc/memoria.mjs` |
| Noticias por rumor | Un jefe derrotado es un evento único: los testigos lo saben al instante, su región a los 2 minutos y las regiones lejanas a los 30. | `worldEvent`, `knows` |
| Diálogos por datos | Saludos según primera vez, recuerdos, reputación, eventos, noche o ausencia. Cada línea tiene un id estable para su voz. Los saludos originales se conservan como respaldo. | `lib/game/npc/dialogos.mjs` |
| Percepción de criaturas | Ven en un cono, los árboles tapan la vista y oyen pasos (más si corres). Si te pierden van a tu última posición, la buscan ("?") y se rinden. Las manadas avisan a las cercanas. Piensan menos seguido si están lejos. | `lib/game/ai/percepcion.mjs` + `engine.ts` |
| Testigos | Si el jugador vence a una criatura que peleaba con un NPC, o cerca de uno, ese NPC lo recuerda ("ayudó") y sube su reputación. | `battleWild` |
| Mezclador y música | Cinco canales (música, efectos, ambiente, voces e interfaz) que se guardan en los ajustes. El motor de música toca una sola pista con fundido y no suena nada pendiente. | `lib/game/audio/*`, `lib/game/sfx.ts` |

Pruebas: `tests/juego-rpg.test.mjs` (20 casos: forja, equipo, guardado viejo, memoria, rumores, diálogos con NPC reales, manifiesto de audio y percepción) más las existentes. En total pasan 45.

## Multijugador: evaluación (sin implementar)

- **Supabase Realtime (Presence + Broadcast)**: ya está en el stack y en el plan actual. Sirve para presencia y movimiento de grupos pequeños (sincronizar posiciones unas 10 veces por segundo, sin tocar la base de datos). No es autoritativo: el combate y el comercio deberían validarse en funciones del servidor.
- **Colyseus o Nakama**: autoritativos de verdad, pero necesitan un servidor propio siempre encendido. Eso es infraestructura nueva y puede costar; no se añade sin autorización.
- **Recomendación para la fase 6**: empezar con Supabase Realtime para presencia, avatares visibles y chat con filtro en zonas compartidas pequeñas. Decidir después si vale la pena un servidor autoritativo para mazmorras cooperativas y PvP.

## Próximo bloque propuesto
1. Inventario y forja autoritativos en el servidor (migración nueva y RPC con transacción).
2. Motor de misiones por datos (etapas, objetivos, decisiones y consecuencias) y migrar las misiones secundarias a él.
3. Rutinas horarias para Vulkan, Gaspar, Doña Pacha y los guardias.
4. Jefes con fases que cambien de comportamiento al perder vida.
5. Presencia multijugador con Supabase Realtime en la aldea.

## Blindaje (revisión de seguridad del 16 de diciembre)

Huecos encontrados en el juego y cerrados:
- **Pista que revelaba la respuesta**: la pluma elegía al azar dos opciones incorrectas, así que pedirla varias veces mostraba las tres incorrectas. Ahora siempre descarta las mismas dos para cada carta (verificado: seis pistas seguidas dan solo dos opciones distintas).
- **Farmeo de PeakCoins**: `/api/juego/responder` devuelve la respuesta correcta al fallar, y antes se pagaba el primer acierto. Bastaba con fallar a propósito y luego acertar. Ahora solo paga el **primer intento del día** en cada carta, nunca si se usó la pluma en ella, con tope de 60 PeakCoins por día y 800 cartas por día.
- **Evidencias sin límite**: un bot podía llenar `juego_evidencias`. Ahora hay un tope de 1.500 por día.

Comprobado en Postgres en memoria (`tests/juego-sql.test.mjs`, necesita PGlite):
- Las funciones de recompensa solo las ejecuta `service_role`.
- `authenticated` no puede insertar evidencias ni leer `private.*`.
- Cada estudiante solo ve sus propias evidencias.
- El jefe paga una sola vez.

Revisión de RLS del proyecto:
- `profiles` solo tiene política de lectura de la propia fila y un trigger que impide cambiar privilegios. Nadie puede subirse monedas ni rol desde el navegador.
- Las 48 tablas con "RLS sin políticas" son de servidor y deniegan todo: es lo esperado.
- Las 65 funciones `SECURITY DEFINER` ejecutables por usuarios son de otros módulos (comunidad, creadores, simulacros). Las revisadas validan `auth.uid()` y sus parámetros. No se tocaron, por la regla de no modificar políticas ajenas.
- Pendiente en el panel de Supabase (no es código): activar la **protección contra contraseñas filtradas** en Auth.

Lo que sigue siendo local y no da valor real: la partida del mundo (nivel, oro del juego, materiales, equipo). Editarla no da PeakCoins ni accesorios, porque esos se validan en el servidor.
