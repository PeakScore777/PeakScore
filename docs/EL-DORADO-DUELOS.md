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
