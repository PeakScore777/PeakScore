# CastleKingdom: inventario real (Royal Kingdom 5.0)

Generado por `scripts/auditar-castlekingdom.mjs` (solo lectura). Fuente: `assets-source/clanes/medieval/CastleKingdom`. Licencia: ver `public/game/el-dorado/CREDITOS.md` y los LICENSE del paquete (uso en juegos permitido como parte de una obra mayor; prohibido redistribuirlo como biblioteca independiente, usarlo como NFT o como datos de entrenamiento de IA).

- PNG físicos en el paquete: **1425**. Filas en la base de datos (piezas lógicas, sin contar derivadas masivas): **1374**.
- Un sprite exportado a varias resoluciones o una hoja de N cuadros cuenta como **una** pieza; los cuadros se cuentan aparte.
- "Visible en el juego" = el archivo público exportado aparece en la escena generada para ese nivel (L1, 10, 20, 30, 40 y 40 con seis parcelas). Cargar un PNG en memoria no cuenta.
- Los estados "Integrado en el renderizador" y "Referenciado en código" se distinguen así: el primero exige que la pieza tenga dibujo en `reino-escena.ts`; esta herramienta solo puede comprobar el segundo, por eso las piezas integradas pero sin aparecer en escena salen como "Referenciado en código".

## Matriz por categoría

| Categoría | PNG físicos | Filas BD | Originales | Recolores | Derivadas | Ejemplos | Texto UI | Cuadros (suma) | Solo fuente | Exportado | Referenciado en código | Integrado en el renderizador | Visible en el juego | Excluido con justificación |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 01_Castle_Exterior | 35 | 35 | 30 | 3 | 2 | 0 | 0 | 48 | 14 | 5 | 0 | 0 | 16 | 0 |
| 02_Towers_Gatehouse | 56 | 56 | 19 | 27 | 10 | 0 | 0 | 143 | 16 | 13 | 0 | 0 | 27 | 0 |
| 03_Moat_Water_Animated | 4 | 4 | 4 | 0 | 0 | 0 | 0 | 4 | 0 | 1 | 0 | 0 | 3 | 0 |
| 04_Castle_Interiors | 27 | 27 | 26 | 1 | 0 | 0 | 0 | 42 | 0 | 0 | 0 | 0 | 0 | 27 |
| 05_Furniture_Decor | 92 | 92 | 84 | 8 | 0 | 0 | 0 | 154 | 79 | 7 | 0 | 0 | 6 | 0 |
| 06_Royal_Court_Characters | 67 | 67 | 67 | 0 | 0 | 0 | 0 | 72 | 37 | 1 | 0 | 0 | 29 | 0 |
| 07_Portraits | 36 | 36 | 36 | 0 | 0 | 0 | 0 | 72 | 36 | 0 | 0 | 0 | 0 | 0 |
| 08_Heraldry | 334 | 334 | 74 | 173 | 70 | 17 | 0 | 359 | 277 | 33 | 0 | 0 | 24 | 0 |
| 09_Siege | 35 | 35 | 34 | 1 | 0 | 0 | 0 | 103 | 20 | 0 | 0 | 0 | 15 | 0 |
| 10_Tournament_Horses | 35 | 35 | 21 | 14 | 0 | 0 | 0 | 108 | 20 | 4 | 0 | 0 | 11 | 0 |
| 11_Pack11_Kingdom_Layers | 502 | 502 | 23 | 8 | 451 | 20 | 0 | 2008 | 502 | 0 | 0 | 0 | 0 | 0 |
| 12_Light_Atmosphere | 15 | 15 | 14 | 1 | 0 | 0 | 0 | 54 | 9 | 1 | 0 | 0 | 5 | 0 |
| 13_Items_Regalia | 68 | 68 | 63 | 5 | 0 | 0 | 0 | 68 | 68 | 0 | 0 | 0 | 0 | 0 |
| 14_Kingdom_UI | 68 | 68 | 29 | 10 | 3 | 0 | 26 | 85 | 68 | 0 | 0 | 0 | 0 | 0 |

## Piezas visibles hoy, por categoría

- **01_Castle_Exterior**: castle_wall_light_overlay_47.png (nivel 10, 10+parcelas, 20, 20+parcelas); castle_wall_dark_overlay_47.png (nivel 30, 30+parcelas, 40, 40+parcelas); arrow_slit_16x16.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); shuttered_window_16x16.png (nivel 30, 30+parcelas, 40, 40+parcelas); wall_torch_16x16_6f.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); drain_spout_16x16_4f.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas)
- **02_Towers_Gatehouse**: round_tower_light_base_32x32.png (nivel 10, 10+parcelas, 20, 20+parcelas); round_tower_light_base_door_32x32.png (nivel 10, 10+parcelas, 20, 20+parcelas); round_tower_light_mid_32x16.png (nivel 10, 10+parcelas, 20, 20+parcelas); round_tower_light_top_battlements_32x32.png (nivel 10, 10+parcelas, 20, 20+parcelas); round_tower_dark_base_32x32.png (nivel 30, 30+parcelas, 40, 40+parcelas); round_tower_dark_base_door_32x32.png (nivel 30, 30+parcelas, 40, 40+parcelas)
- **03_Moat_Water_Animated**: moat_grass_bank_over_water_47_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas); castle_wall_light_in_moat_47_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas); castle_wall_dark_in_moat_47_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas)
- **04_Castle_Interiors**: ninguna visible todavía
- **05_Furniture_Decor**: pillar_marble_16x48.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); wall_banner_royal_16x32_4f.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); bookshelf_1_32x32.png (nivel 1, 1+parcelas, 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); bookshelf_2_32x32.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); war_map_table_32x32.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); globe_spin_16x32_4f.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas)
- **06_Royal_Court_Characters**: king_walk_idle_sheet_16x32.png (nivel 30, 30+parcelas, 40, 40+parcelas); queen_walk_idle_sheet_16x32.png (nivel 30, 30+parcelas, 40, 40+parcelas); prince_walk_idle_sheet_16x32.png (nivel 30, 30+parcelas, 40, 40+parcelas); princess_walk_idle_sheet_16x32.png (nivel 30, 30+parcelas, 40, 40+parcelas); royal_advisor_walk_idle_sheet_16x32.png (nivel 40, 40+parcelas); court_wizard_walk_idle_sheet_16x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas)
- **07_Portraits**: ninguna visible todavía
- **08_Heraldry**: shield_heater_frame_32x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); field_heater_per_pale_vert_or_32x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); field_heater_per_pale_purpure_argent_32x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); field_heater_per_pale_gules_argent_32x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); field_heater_quarterly_sable_or_32x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); field_heater_quarterly_azure_or_32x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas)
- **09_Siege**: catapult_fire_48x32_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas); trebuchet_fire_48x64_8f.png (nivel 40, 40+parcelas); ballista_fire_32x32_4f.png (nivel 30, 30+parcelas, 40, 40+parcelas); battering_ram_swing_48x32_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas); siege_tower_roll_32x64_4f.png (nivel 40, 40+parcelas); siege_ladder_16x48.png (nivel 30, 30+parcelas, 40, 40+parcelas)
- **10_Tournament_Horses**: tilt_barrier_16x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); tilt_end_post_16x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); pavilion_red_white_48x48_4f.png (nivel 30, 30+parcelas, 40, 40+parcelas); archery_target_16x32.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); quintain_spin_32x32_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas); trophy_cup_32_32x32.png (nivel 40, 40+parcelas)
- **11_Pack11_Kingdom_Layers**: ninguna visible todavía
- **12_Light_Atmosphere**: brazier_iron_bowl_32x32_6f.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); brazier_stone_pillar_16x32_6f.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); brazier_gold_royal_32x48_6f.png (nivel 30, 30+parcelas, 40, 40+parcelas); courtyard_lantern_post_16x48_4f.png (nivel 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas); torch_halo_r28_57x57.png (nivel 10, 10+parcelas, 20, 20+parcelas, 30, 30+parcelas, 40, 40+parcelas)
- **13_Items_Regalia**: ninguna visible todavía
- **14_Kingdom_UI**: ninguna visible todavía

## Exportadas que todavía no aparecen en la escena

- Exportado: public/game/el-dorado/clanes/castillo/escalera_muro.png
- Exportado: public/game/el-dorado/clanes/castillo/escalera_patio.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/ivy_overlay_2.png
- Exportado: public/game/el-dorado/clanes/castillo/estatua_caballero.png, public/game/el-dorado/clanes/kingdom/assets/statue_knight.png
- Exportado: public/game/el-dorado/clanes/castillo/estatua_leon.png, public/game/el-dorado/clanes/kingdom/assets/statue_lion.png
- Exportado: public/game/el-dorado/clanes/muralla/round_tower_roof_slate_32x48.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_round_baja.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_round_media.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_round_alta.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_round_media_tejado.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_round_alta_tejado.png
- Exportado: public/game/el-dorado/clanes/muralla/square_tower_roof_red_32x48.png
- Exportado: public/game/el-dorado/clanes/muralla/square_tower_roof_blue_32x48.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_square_baja.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_square_media.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_square_alta.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_square_media_tejado.png
- Exportado: public/game/el-dorado/clanes/castillo/torre_square_alta_tejado.png
- Exportado: public/game/el-dorado/clanes/castillo/foso.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/throne_royal.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/throne_dais.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/chandelier_ring.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/chandelier_tiered.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/long_table.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/great_hall_bench.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/great_fireplace.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/floor_candelabra_16x48_6f.png
- Exportado: public/game/el-dorado/clanes/corte/prisoner.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_plain_gules_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_plain_azure_argent_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_plain_vert_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_plain_purpure_argent_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_plain_sable_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_per_pale_gules_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_per_pale_azure_argent_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_per_pale_sable_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_per_pale_azure_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_quarterly_gules_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_quarterly_azure_argent_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_quarterly_vert_or_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/field_heater_quarterly_purpure_argent_32x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_lion_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_eagle_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_stag_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_tower_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_crown_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_sword_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_key_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_moon_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_wolf_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_anchor_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_tree_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/emblem_star_sable_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/hanging_banner_eagle_azure_16x32.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_gules_or_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_azure_argent_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_vert_or_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_purpure_argent_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_sable_or_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_azure_or_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tabard_icon_gules_argent_16x16.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tournament_bunting.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/tournament_podium.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/trophy_shield.png
- Exportado: public/game/el-dorado/clanes/kingdom/assets/horse_walk_4dir_4f.png

## Exclusiones justificadas

- **04_Castle_Interiors**: son interiores; el Reino es una vista urbana exterior y los interiores quedan fuera del render urbano (spec 5.0 §1).
- **Example_Screens / Previews**: referencia de composición; nunca se usan como fondo ni como imagen aplanada.
- **07_Portraits, 14_Kingdom_UI**: pertenecen a la interfaz/diálogos, no a la escena urbana.
