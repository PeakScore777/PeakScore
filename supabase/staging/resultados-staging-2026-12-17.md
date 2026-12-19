# Pruebas en el proyecto temporal de Supabase (PeakScore-Staging-Temporal)

- Proyecto: `dthnenfibjnikgvxaowm`, us-east-1, plan Free (US$0). Producción (`avmywztnsrnyjhvbaiio`) no se tocó.
- Esquema base: parcial y solo estructura (`00_esquema_base_dependencias.sql`), sacado del catálogo de producción con consultas de lectura. El respaldo `backup_produccion.sql` estaba vacío (0 bytes).
- Datos: 6 usuarios ficticios (`prueba1..6@ejemplo.test`), insignias, cosméticos y ofertas de prueba. Ningún dato real.
- Cómo se probó: SQL vía MCP con `set local role authenticated|anon|service_role` y `request.jwt.claim.sub`, sobre Postgres 17 real de Supabase con sus roles, RLS y permisos.
- No se pudo desde este entorno: rutas HTTP de Next.js, Auth REST y Realtime (el entorno no llega a *.supabase.co) ni concurrencia real (una sola conexión). Esas partes están cubiertas en local (Postgres 16) y en CI.

## Hallazgos durante la prueba

1. **Trigger revertido en staging.** La compra legítima de un cosmético falló con "No tienes permiso para modificar campos protegidos del perfil". El historial muestra la migración `20261217070000` aplicada con la versión correcta del trigger, pero la función viva era la vieja (sin `purchase_profile_cosmetic`). Se volvió a aplicar la función tal como está en esa migración y la compra pasó. Antes de producción hay que verificar, justo después de aplicar `20261217070000`, que la función viva incluye `'purchase_profile_cosmetic'`.
2. **Dos migraciones extra en el historial del staging**: `simulation_rewards_test_fixture` y `simulation_rewards_antifarm` (la propuesta de `finish_simulation_atomic`). Están solo en este proyecto temporal, no en producción ni en `supabase/migrations`. Crearon un 7.º perfil sintético y las tablas sin RLS que marca el asesor (`questions`, `characters`, `levels`, `antifarm_parallel_cases`). La corrección de `finish_simulation_atomic` sigue sin autorizar para producción.
3. **Tres casos del ranking en rojo por una expectativa mía mal escrita** (suponía 6 perfiles y eran 7). Se añadió el caso "recalculado", que compara el orden del ranking con el orden calculado aparte desde `profiles`, y pasa. Los tres rojos se dejan como están en la tabla.

## Asesor de seguridad (staging)

- ERROR `rls_disabled_in_public`: 4 tablas del fixture de simulacros (solo staging).
- WARN: `pruebas.chk` / `pruebas.como` sin search_path (arnés de pruebas, solo staging); funciones SECURITY DEFINER ejecutables por `authenticated` (ranking: es intencional y está probado arriba; `finish_simulation_atomic`: ya existe así en producción); protección de contraseñas filtradas apagada (configuración de Auth del proyecto temporal).
- INFO: tablas privadas con RLS y sin políticas (intencional: solo las leen funciones del servidor).

## Resultados
Total: 120 de 123 casos en verde.


### identidad (9/9)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 4 | funciones del juego no ejecutables por anon/authenticated | pasa | 0 expuestas |
| 5 | ranking ejecutable por authenticated y no por anon | pasa | 3/3 |
| 6 | definer con search_path fijo | pasa | 0 sin search_path |
| 7 | juego_partida_obtener denegada a authenticated | pasa |  |
| 8 | juego_oro denegada a authenticated | pasa |  |
| 9 | juego_registrar_respuesta denegada a authenticated | pasa |  |
| 10 | juego_combate_responder denegada a authenticated | pasa |  |
| 11 | get_community_ranking denegada a anon | pasa |  |
| 12 | set_my_badge_showcase denegada a anon | pasa |  |

### rls (12/12)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 13 | private.juego_partidas ilegible para el estudiante | pasa |  |
| 14 | private.juego_combates ilegible para el estudiante | pasa |  |
| 15 | private.juego_combate_preguntas ilegible para el estudiante | pasa |  |
| 16 | private.juego_intentos ilegible para el estudiante | pasa |  |
| 17 | private.juego_aciertos ilegible para el estudiante | pasa |  |
| 18 | private.juego_jefes ilegible para el estudiante | pasa |  |
| 19 | private.juego_limites ilegible para el estudiante | pasa |  |
| 20 | private.xp_eventos ilegible para el estudiante | pasa |  |
| 21 | private.peakcoin_cosmetic_ledger ilegible para el estudiante | pasa |  |
| 22 | private.community_security_audit ilegible para el estudiante | pasa |  |
| 23 | private.blocked_signup_email_domains ilegible para el estudiante | pasa |  |
| 24 | private.backup_20261214_characters ilegible para el estudiante | pasa |  |

### economia (8/8)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 25 | respuesta incorrecta no paga | pasa | 0 |
| 26 | fallar y luego acertar la misma carta no paga | pasa | 0 |
| 27 | primer acierto reconocer paga 2 | pasa | 2 |
| 28 | repetir la misma carta no paga | pasa | 0 |
| 29 | aplicar paga 5 | pasa | 5 |
| 35 | tope diario de 60 PeakCoins | pasa | saldo 560 |
| 36 | id de carta invalido se rechaza | pasa |  |
| 37 | usuario nulo se rechaza | pasa |  |

### pluma (5/5)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 30 | la pista devuelve las dos opciones guardadas | pasa | opcion-a,opcion-b |
| 31 | pedir la pista otra vez devuelve las mismas | pasa | opcion-a,opcion-b |
| 32 | acertar con pista no paga | pasa | 0 |
| 33 | pista con dos opciones iguales se rechaza | pasa |  |
| 34 | pista con una sola opcion se rechaza | pasa |  |

### evidencias (8/8)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 38 | lote de 2 conceptos entra completo | pasa | 2 |
| 39 | reenviar el mismo intento no duplica | pasa | 0 |
| 40 | solo quedaron 2 filas | pasa | 2 |
| 41 | conceptos repetidos se rechazan | pasa |  |
| 42 | concepto con formato invalido se rechaza | pasa |  |
| 43 | lote de mas de 5 conceptos se rechaza | pasa |  |
| 44 | modo invalido se rechaza | pasa |  |
| 45 | evidencia respondida con pista queda marcada | pasa | 1 |

### limites (3/3)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 46 | pista: 15 por minuto | pasa | 15 aceptadas de 20 |
| 47 | clave con formato invalido se rechaza | pasa |  |
| 48 | bucket inexistente se rechaza | pasa |  |

### partida (3/3)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 62 | el oro local se reconoce con tope de 300 | pasa | 300 |
| 63 | la experiencia local se reconoce con tope de nivel 8 | pasa | 3220 / nivel 8 |
| 64 | pedirla otra vez no vuelve a sumar | pasa | 300 |

### combate (27/27)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 65 | 1-2: tiempo agotado no suma acierto | pasa | {"estado": "agotado", "aciertos": 0} |
| 66 | tras el tiempo agotado, la correcta ya no suma | pasa | {"estado": "repetido", "aciertos": 0} |
| 67 | 3-6: pregunta de otro combate se rechaza | pasa | {"estado": "rechazado", "motivo": "pregunta"} |
| 68 | 4: pregunta no asignada se rechaza | pasa | {"estado": "rechazado", "motivo": "pregunta"} |
| 69 | 5: pregunta inventada se rechaza | pasa | {"estado": "rechazado", "motivo": "pregunta"} |
| 70 | opcion no asignada se rechaza | pasa | {"estado": "rechazado", "motivo": "opcion"} |
| 71 | fallar marca la pregunta | pasa | {"estado": "fallo", "aciertos": 0} |
| 72 | fallar y luego acertar no suma | pasa | {"estado": "repetido", "aciertos": 0} |
| 73 | 11: sin aciertos no hay premio | pasa | {"estado": "sin-premio"} |
| 74 | acierto legitimo suma | pasa | {"estado": "acierto", "aciertos": 1} |
| 75 | 7: 100 reenvios del mismo acierto cuentan 1 | pasa | 1 |
| 76 | 9: acierto en combate ajeno se rechaza | pasa | {"estado": "rechazado", "motivo": "combate"} |
| 77 | 12: cierre inmediato no paga | pasa | {"estado": "sin-premio"} |
| 78 | 14: otra cuenta no puede cobrar el combate | pasa | {"estado": "cerrado"} |
| 79 | cierre valido entrega el premio | pasa | 320 |
| 80 | el botin entra al inventario | pasa | {"colmillo": 2} |
| 81 | el bestiario cuenta la criatura | pasa | {"lobo": 1} |
| 82 | 10: combate cerrado no recibe aciertos | pasa | {"estado": "rechazado", "motivo": "cerrado"} |
| 83 | un combate solo se cobra una vez | pasa | {"estado": "cerrado"} |
| 84 | 13: nivel acotado al del jugador + 2 | pasa | nivel 10 |
| 85 | combate vencido no recibe aciertos | pasa | {"estado": "rechazado", "motivo": "cerrado"} |
| 86 | iniciar sin preguntas se rechaza | pasa |  |
| 87 | opciones repetidas se rechazan | pasa |  |
| 88 | correcta fuera de las opciones se rechaza | pasa |  |
| 89 | tres opciones se rechazan | pasa |  |
| 90 | sin partida no se puede iniciar un combate | pasa |  |
| 91 | solo existen las 4 funciones de combate previstas | pasa | 4 |

### forja (6/6)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 108 | sin materiales no forja | pasa | {"estado": "faltan", "faltan": ["madera"], "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 320, "gear": {}, "jefes": [], "nivel": 8, … |
| 109 | con materiales y oro forja y equipa | pasa | {"arma": "espada-roble"} |
| 110 | descuenta oro y materiales | pasa | 280 {"colmillo": 2} |
| 111 | forjar lo que ya se tiene no cobra de nuevo | pasa | {"estado": "ya-lo-tienes", "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 280, "gear": {"arma": "espada-roble"}, "jefes": [], "nivel… |
| 112 | sin nivel suficiente no forja | pasa | {"estado": "faltan", "faltan": ["nivel"], "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 280, "gear": {"arma": "espada-roble"}, "jef… |
| 113 | sin el jefe requerido no forja | pasa | {"estado": "faltan", "faltan": ["requisito"], "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 280, "gear": {"arma": "espada-roble"}, … |

### equipo (2/2)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 114 | equipar algo no forjado se rechaza | pasa | {"estado": "no-lo-tienes", "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 280, "gear": {"arma": "espada-roble"}, "jefes": [], "nivel… |
| 115 | se puede desequipar | pasa | {} |

### oro (5/5)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 116 | no se paga lo que no alcanza | pasa | {"estado": "no-alcanza", "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 280, "gear": {}, "jefes": [], "nivel": 8, "premios": [], "ve… |
| 117 | un cofre paga la primera vez | pasa | 340 |
| 118 | el mismo cofre no paga dos veces | pasa | {"estado": "ya-reclamado", "partida": {"xp": 3270, "inv": {"colmillo": 2}, "oro": 340, "gear": {}, "jefes": [], "nivel": 8, "premios": ["cof… |
| 119 | 40 gastos seguidos no dejan saldo negativo | pasa | saldo 0 |
| 120 | monto fuera de rango se rechaza | pasa |  |

### jefe (6/6)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 121 | el bono de jefe se paga la primera vez | pasa | 220 |
| 122 | el bono de jefe no se repite | pasa | 0 |
| 123 | sin aciertos del dia no se reclama el jefe academico | pasa | {"saldo": 500, "faltan": 6, "monedas": 0, "offer_id": "piece:neck_amulet_dangle", "otorgado": false} |
| 124 | con 6 aciertos se otorga | pasa | {"saldo": 562, "faltan": 0, "monedas": 50, "offer_id": "piece:neck_amulet_dangle", "otorgado": true} |
| 125 | no se reclama dos veces | pasa | {"saldo": 562, "faltan": 0, "monedas": 0, "offer_id": "piece:neck_amulet_dangle", "otorgado": false} |
| 126 | el accesorio del Mercado queda desbloqueado | pasa | desbloqueos 1 |

### cosmeticos (11/11)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 127 | compra legitima cobra 100 (500 -> 400) | pasa | 400 |
| 128 | segunda compra del mismo no cobra | pasa | 400 |
| 129 | cosmetico inexistente rechazado | pasa | P0002 |
| 130 | id de mas de 64 caracteres rechazado | pasa | 22023 |
| 131 | update directo de coins no cambia el saldo | pasa | 42501 filas 0 saldo 400 |
| 132 | marca interna manual no permite cambiar coins | pasa | 42501 filas 0 saldo 400 |
| 133 | ledger con 1 fila | pasa | 1 |
| 134 | auditoria con 1 fila | pasa | 1 |
| 135 | 1 cosmetico en el inventario | pasa | 1 |
| 136 | saldo insuficiente: P0001 y no cobra | pasa | P0001 Insufficient PeakCoins saldo 30 |
| 137 | sin sesion: 28000 | pasa | 28000 |

### ranking (15/18)

| # | Caso | Resultado | Detalle |
|---|---|---|---|
| 138 | general: 6 aventureros | falla | 7 [expectativa mal escrita: habia 7 perfiles por el fixture de simulacros; ver caso recalculado] |
| 139 | general: primero el de mas XP | falla | 1 [expectativa mal escrita: habia 7 perfiles por el fixture de simulacros; ver caso recalculado] |
| 140 | general: mi fila marcada es_yo en la posicion 2 | falla | 3 [expectativa mal escrita: habia 7 perfiles por el fixture de simulacros; ver caso recalculado] |
| 141 | sin correos en la respuesta | pasa | ok |
| 142 | el trigger registra el evento de XP | pasa | 1 |
| 143 | semanal: el que gano XP esta semana va primero | pasa | 6 |
| 144 | mensual: tambien primero | pasa | 6 |
| 145 | general: suma total (u6 15000 > u1 6000) | pasa | 6 |
| 146 | fuera del top 150 y lejos de mi: 42501 | pasa | 42501 |
| 147 | pagina de 51: 22023 | pasa | 22023 |
| 148 | periodo invalido: 22023 | pasa | 22023 |
| 149 | vitrina: guarda insignias desbloqueadas en orden | pasa | [{"key": "badge:constante-1", "icono": "/images/badges/constante-1.webp", "nombre": "Constante", "descripcion": "5 simulacros"}, {"key": "ba… |
| 150 | vitrina: insignia no desbloqueada rechazada | pasa | 42501 |
| 151 | vitrina: duplicadas rechazadas | pasa | 22023 |
| 152 | vitrina: clave con formato invalido rechazada | pasa | 42501 |
| 153 | expulsado: 42501 | pasa | 42501 |
| 154 | anon: sin permiso | pasa | 42501 |
| 155 | general (recalculado): mismo orden que XP desc calculado aparte, total correcto | pasa | 7 filas, total 7 |