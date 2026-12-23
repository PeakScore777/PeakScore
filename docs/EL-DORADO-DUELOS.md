# El Dorado: Arena de Duelos

Ruta: `/aprender/el-dorado/duelos`. Plaza multijugador en Canvas 2D (vista desde arriba, cámara que sigue al jugador) con cinco portales 1v1 a 5v5, grupos, chat, emotes, ranking e historial.

## Qué se reutiliza (sin migraciones nuevas)
- Backend PvP existente: tablas `el_pvp_*` y RPCs `el_pvp_cola_entrar`, `el_pvp_cola_salir`, `el_pvp_grupo`, `el_pvp_estado`, etc. El servidor decide emparejamientos, equipos, rating y resultados.
- Ruta `app/api/el-dorado/pvp` para cola, grupo, respuestas y estado de la partida.
- Mundo compartido `/api/el-dorado/mundo` y canal Realtime `eldorado:N` (la política RLS solo admite `eldorado:N`, `pvp:<uuid>` y `clan:<uuid>`). El lobby usa eventos propios (`lobby-pos`, `lobby`) en ese canal.
- Render LPC de El Dorado, tiles y sprites existentes. No hay motor nuevo.

## Qué agrega
- `app/api/el-dorado/duelos`: perfil, colas, ranking, historial, grupo; acciones `invitar`, `unir`, `expulsar`, `modo`. Valida todo en el servidor.
- Invitaciones: el líder pide un token firmado (HMAC, 3 min) atado al invitado y al líder. Solo quien tiene ese id de sesión puede usarlo; el servidor vuelve a comprobar que el grupo sigue existiendo con el mismo líder.
- Tras una partida el servidor borra a los miembros del grupo. El líder lo recrea y reenvía invitaciones a quienes jugaron con él; si alguno ya no está en la plaza, queda fuera.

## Límites (honestos)
- El chat y los emotes son difusión del cliente: se filtran y limitan en cada cliente, sin autoridad del servidor.
- Capacidad del mundo compartido: 8 jugadores por instancia y 4 instancias (límites del plan Free de Realtime). El contador "Jugadores en lobby" muestra a los de tu instancia.
- Recompensas de temporada: aún no existen; el panel lo dice.
- Rating, victorias, derrotas, equipos y estado de cola nunca los fija el cliente.


## Salas de portal y pase (diciembre 2026, etapa 3)

- Los 5 portales de la plaza son **salas del servidor en el que estás** (presencia Realtime, campo `portal`). Al entrar, el botón JUGAR pasa a SALIR y la placa azul del portal muestra la cabeza de cada jugador que entró.
- Cuando la sala llega a `2*modo` jugadores, los primeros `2*modo` (orden por clave) entran juntos a la cola del servidor. Los botones 1v1-5v5 de arriba de JUGAR siguen buscando en **todos** los servidores.
- Límite honesto: la cola de la base es global (no hay columna de sala, haría falta una migración). La sala es de presencia y la declara el cliente: si hay más gente en cola global, la partida puede mezclar jugadores de fuera de la sala. El servidor sigue decidiendo equipos, rating y resultado.
- El mini pase del riel es el **Pase Estelar real** (`/api/battle-pass`): reclama la vía gratis con `/api/battle-pass/claim`. Los duelos todavía no dan estrellas (vienen de misiones y simulacros).
- Tema claro/oscuro: lo controla el navbar global (`html[data-theme]`). El chat es oscuro translúcido en ambos temas, como en Roblox.


## Plataformas y Pase PvP (etapa 4)

- Cada portal tiene dos plataformas en el suelo (izquierda verde, derecha roja). Pararse en una te une y salir caminando te saca; el tablero muestra `n/modo` por lado y la cabeza de cada jugador. Con ambos lados llenos, los primeros de cada lado entran juntos a la búsqueda del servidor (que arma equipos y rating). Con grupo o buscando, las plataformas no cuentan.
- Pase PvP (`lib/game/duelos/pase-pvp.ts`): 20 niveles, propio de Duelos y con recompensas distintas al Pase Estelar. Progreso: victoria 3, empate 2, derrota 1. Las recompensas se desbloquean pero **no se entregan** todavía: falta un endpoint/migración de reclamo (requiere autorización).
- La moneda de PvP y Clanes usa la imagen de PeakCoin del mercado, sin el nombre.


## Ajustes de plataformas y chat (22 dic, etapa 5)

- Las plataformas ahora se confirman tras ~140 ms quieto encima (antes eran instantáneas): si solo pasabas cerca de otra plataforma camino a la tuya, ya no aparece brevemente tu cabeza en la plataforma equivocada antes de asentarse en la correcta.
- El tablero de cada modo (n/cupos con las cabezas) tiene tamaño fijo: ya no crece ni se encoge cuando alguien entra o sale.
- Cada lado del tablero es rojo mientras no esté completo (0/2, 1/2…) y verde solo al llenarse (2/2).
- Chat: al enviar un mensaje, el campo suelta el foco (así W A S D vuelven a mover el personaje de inmediato); para escribir otra vez hay que volver a hacer clic o pulsar `/`. Límite de 90 caracteres. El bocadillo sobre la cabeza ya no se ensancha con una palabra sin espacios: la corta por caracteres y crece hacia arriba (hasta 5 líneas). Se quitó el halo azul de foco del campo de chat.
- Límite honesto: estos cuatro ajustes se verificaron por código y con mis propios tests (`npm run test:juego`); en este sandbox no hay Realtime, así que no pude probar en vivo el envío de chat entre varios jugadores ni ver la burbuja larga renderizada con la conexión real.
