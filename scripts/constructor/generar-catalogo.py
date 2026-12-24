#!/usr/bin/env python3
"""Genera el catálogo del constructor a partir de las piezas reales de CastleKingdom y de la aldea medieval.
Mide cada PNG (no se inventan dimensiones), copia a public/ solo lo que el catálogo usa y escribe catalogo.json.
Ejecutar desde la raíz del repo: python3 scripts/constructor/generar-catalogo.py
"""
import json, os, shutil
from PIL import Image

CK = "assets-source/clanes/medieval/CastleKingdom/"
VP = "public/game/el-dorado/clanes/medieval/assets/"
DEST = "public/game/el-dorado/clanes/castillo/"
CELDA = 16

# (id, nombre, categoria, estilo, origen, tipo, huella (celdas w,h), honor, stats, nota)
# tipo: autotile = muro/camino/foso que se conecta solo (hoja de 47 piezas); pieza = sprite único; lineal = sprite que se repite en línea
P = []
def add(*a): P.append(a)

# ---- Caminos y foso (autotile con suelo transparente; el foso va "invertido": la pieza colocada es el agua)
add("camino_adoquin", "Camino de adoquín", "decoracion", "piedra irregular", CK + "01_Castle_Exterior/Courtyard/cobble_over_grass_47.png", "autotile", (1, 1), 25, dict(), "Camino que se une solo con los vecinos y con los accesos.")
add("camino_losas", "Camino de losas", "decoracion", "piedra tallada", CK + "01_Castle_Exterior/Courtyard/flagstone_over_grass_47.png", "autotile", (1, 1), 35, dict(), "Camino de losas regulares.")
add("camino_ladrillo", "Camino de ladrillo", "decoracion", "ladrillo", CK + "01_Castle_Exterior/Courtyard/herringbone_brick_over_grass_47.png", "autotile", (1, 1), 45, dict(), "Camino de ladrillo en espiga.")
add("foso", "Foso de agua", "fortificaciones", "agua", CK + "03_Moat_Water_Animated/moat_water_full_6f.png", "lineal", (1, 1), 60, dict(defensa=30), "Agua animada, una celda por tramo. Impide el paso a pie; el pack no trae orillas que casen con el césped del mapa, así que no se dibujan.")
# ---- Escaleras
add("escalera_muro", "Escalera al adarve", "decoracion", "piedra tallada", CK + "01_Castle_Exterior/Stairs/wall_stairs_light_16x32.png", "pieza", (1, 1), 80, dict(), "Sube al camino de ronda de la muralla.")
add("escalera_patio", "Escalinata de patio", "decoracion", "piedra tallada", CK + "01_Castle_Exterior/Stairs/courtyard_steps_32_32x32.png", "pieza", (2, 1), 120, dict(), "Escalinata de dos celdas de ancho.")
# ---- FORTIFICACIONES: muros que se auto-conectan (hoja 47 con "overlay": suelo transparente, se ve el césped del mundo)
add("muro_piedra_clara", "Muralla de piedra clara", "fortificaciones", "piedra tallada", CK + "01_Castle_Exterior/Curtain_Walls/castle_wall_light_overlay_47.png", "autotile", (1, 1), 350, dict(resistencia=60, defensa=40), "Almenas y camino de ronda. Se conecta sola con las vecinas.")
add("muro_piedra_oscura", "Muralla de piedra oscura", "fortificaciones", "piedra noble", CK + "01_Castle_Exterior/Curtain_Walls/castle_wall_dark_overlay_47.png", "autotile", (1, 1), 420, dict(resistencia=75, defensa=50), "Piedra más densa, mayor resistencia.")
add("muro_empalizada", "Empalizada de madera", "fortificaciones", "madera sencilla", CK + "09_Siege/Camp/palisade_wall_16x32.png", "lineal", (1, 1), 100, dict(resistencia=20, defensa=10), "Tramo de estacas. Solo en línea recta (sin esquinas propias).")
add("poste_empalizada", "Poste de empalizada", "fortificaciones", "madera sencilla", CK + "09_Siege/Camp/palisade_post_16x32.png", "pieza", (1, 1), 70, dict(resistencia=20, defensa=8), "Esquina o remate de empalizada.")
add("porton_empalizada", "Portón de empalizada", "fortificaciones", "madera sencilla", CK + "09_Siege/Camp/palisade_gate_32x32.png", "pieza", (2, 1), 400, dict(resistencia=25, defensa=15), "Entrada de madera de dos celdas.")
add("casa_guardia", "Casa de guardia", "fortificaciones", "piedra tallada", CK + "02_Towers_Gatehouse/Gatehouse/gatehouse_light_80x64.png", "pieza", (5, 3), 1500, dict(resistencia=90, defensa=70, vigilancia=6), "Portón fortificado con arco central transitable.")
add("casa_guardia_oscura", "Casa de guardia oscura", "fortificaciones", "piedra noble", CK + "02_Towers_Gatehouse/Gatehouse/recolors/gatehouse_dark_80x64.png", "pieza", (5, 3), 1800, dict(resistencia=100, defensa=80, vigilancia=6), "Variante de piedra oscura.")
add("puente_levadizo", "Puente levadizo", "fortificaciones", "madera reforzada", CK + "02_Towers_Gatehouse/Drawbridge/drawbridge_lowering_32x80_8f.png", "pieza", (2, 5), 1200, dict(resistencia=40, defensa=20), "Cruza un foso hacia el portón.")
# ---- TORRES (prearmadas, distinto diseño y altura; no hay arte de torre de madera)
for forma, nf in (("round", "redonda"), ("square", "cuadrada")):
    add(f"torre_{forma}_baja", f"Torre {nf} baja", "torres", "piedra tallada", CK + f"02_Towers_Gatehouse/Prebuilt_Towers/{forma}_tower_small_48x80.png", "pieza", (3, 3), 900, dict(resistencia=70, defensa=55, vigilancia=8), "Torre de vigilancia pequeña.")
    add(f"torre_{forma}_media", f"Torre {nf} media", "torres", "piedra tallada", CK + f"02_Towers_Gatehouse/Prebuilt_Towers/{forma}_tower_medium_48x96.png", "pieza", (3, 3), 1300, dict(resistencia=85, defensa=70, vigilancia=10), "Torre con almenas.")
    add(f"torre_{forma}_media_tejado", f"Torre {nf} con tejado", "torres", "piedra con tejas", CK + f"02_Towers_Gatehouse/Prebuilt_Towers/{forma}_tower_medium_roofed_48x96.png", "pieza", (3, 3), 1500, dict(resistencia=85, defensa=65, vigilancia=10), "Torre cubierta de tejas rojas.")
    add(f"torre_{forma}_alta", f"Torre {nf} alta", "torres", "piedra noble", CK + f"02_Towers_Gatehouse/Prebuilt_Towers/{forma}_tower_tall_48x112.png", "pieza", (3, 3), 2000, dict(resistencia=100, defensa=85, vigilancia=14), "Gran alcance de vigilancia.")
    add(f"torre_{forma}_alta_tejado", f"Torre {nf} alta con tejado", "torres", "piedra imperial", CK + f"02_Towers_Gatehouse/Prebuilt_Towers/{forma}_tower_tall_roofed_48x112.png", "pieza", (3, 3), 2400, dict(resistencia=100, defensa=80, vigilancia=14), "La torre más alta del catálogo.")
# ---- EDIFICIOS (aldea medieval CC0 ya publicada)
add("casa_aldea_a", "Casa de aldea", "edificios", "madera y tejas", VP + "buildings/village-cottage-a.png", "pieza", (0, 0), 200, dict(poblacion=4), "Vivienda pequeña.")
add("casa_aldea_b", "Casa de aldea grande", "edificios", "madera y tejas", VP + "buildings/village-cottage-b.png", "pieza", (0, 0), 450, dict(poblacion=8), "Vivienda grande.")
add("posada", "Posada", "edificios", "madera y tejas", VP + "buildings/village-tavern.png", "pieza", (0, 0), 900, dict(poblacion=10), "Aloja viajeros.")
add("herreria", "Herrería", "edificios", "piedra y madera", VP + "buildings/village-blacksmith.png", "pieza", (0, 0), 2000, dict(produccion=5), "Forja del clan.")
add("establo", "Establo", "edificios", "madera", VP + "buildings/village-stable.png", "pieza", (0, 0), 1100, dict(almacenamiento=20), "Monturas y carretas.")
add("tienda", "Tienda", "edificios", "madera y tejas", VP + "buildings/village-shop.png", "pieza", (0, 0), 700, dict(produccion=3), "Comercio de barrio.")
add("puesto_mercado", "Puesto de mercado", "edificios", "madera", VP + "buildings/village-market-stall.png", "pieza", (0, 0), 150, dict(produccion=1), "Puesto abierto.")
add("molino", "Molino de viento", "edificios", "madera", VP + "buildings/village-windmill.png", "pieza", (0, 0), 1600, dict(produccion=8), "Muele el grano del distrito agrícola.")
add("iglesia", "Iglesia", "edificios", "piedra tallada", VP + "buildings/village-church.png", "pieza", (0, 0), 3000, dict(poblacion=20), "Edificio de culto.")
# ---- DECORACIÓN
add("estatua_caballero", "Estatua de caballero", "decoracion", "piedra tallada", CK + "01_Castle_Exterior/Courtyard_Props/statue_knight_32x48.png", "pieza", (2, 1), 250, dict(), "Escultura de plaza.")
add("estatua_reina", "Estatua de la reina", "decoracion", "piedra noble", CK + "01_Castle_Exterior/Courtyard_Props/statue_queen_32x48.png", "pieza", (2, 1), 300, dict(), "Escultura de plaza.")
add("estatua_leon", "Estatua de león", "decoracion", "piedra noble", CK + "01_Castle_Exterior/Courtyard_Props/statue_lion_32x48.png", "pieza", (2, 1), 300, dict(), "Escultura de plaza.")
add("fuente_castillo", "Fuente del castillo", "decoracion", "piedra tallada", CK + "01_Castle_Exterior/Courtyard_Props/castle_fountain_48x48_6f.png", "pieza", (3, 3), 600, dict(), "Fuente animada.")
add("pozo_real", "Pozo real", "decoracion", "piedra tallada", CK + "01_Castle_Exterior/Courtyard_Props/royal_well_32x32.png", "pieza", (2, 2), 200, dict(), "Pozo de patio.")
add("jardinera_flores", "Jardinera de flores", "decoracion", "madera", CK + "01_Castle_Exterior/Courtyard_Props/planter_flowers_16x16.png", "pieza", (1, 1), 40, dict(), "Jardinera pequeña.")
add("jardinera_topiario", "Topiario", "decoracion", "vegetal", CK + "01_Castle_Exterior/Courtyard_Props/planter_topiary_16x16.png", "pieza", (1, 1), 60, dict(), "Arbusto recortado.")
add("barandal_caballos", "Barra para caballos", "decoracion", "madera", CK + "01_Castle_Exterior/Courtyard_Props/hitching_rail_32x16.png", "pieza", (2, 1), 50, dict(), "Amarre de monturas.")
add("barril", "Barril", "decoracion", "madera", VP + "items/village-barrel.png", "pieza", (0, 0), 45, dict(almacenamiento=1), "Barril de almacenaje.")
add("caja", "Caja", "decoracion", "madera", VP + "items/village-crate-32.png", "pieza", (0, 0), 40, dict(almacenamiento=1), "Caja de madera.")
add("carreta", "Carreta", "decoracion", "madera", VP + "items/village-cart.png", "pieza", (0, 0), 120, dict(), "Carreta de carga.")
add("farola", "Farola", "decoracion", "hierro", VP + "environment/village-lamppost-32.png", "pieza", (0, 0), 60, dict(), "Poste de luz.")
add("banco", "Banco", "decoracion", "madera", VP + "furniture/village-bench.png", "pieza", (0, 0), 35, dict(), "Banco de plaza.")

def overlay(src, dest, tile_ref):
    """Hoja de autotile con el suelo (césped/agua base) transparente: la pieza se asienta sobre el terreno real del mundo, sin parches de otro verde.
    Se toman los colores de la pieza de suelo liso (tile_ref) y se vuelven transparentes en toda la hoja."""
    im = Image.open(src).convert("RGBA")
    c, r = tile_ref % 8, tile_ref // 8
    ref = im.crop((c * 16, r * 16, c * 16 + 16, r * 16 + 16))
    suelo = {px for px in ref.getdata() if px[3] > 0}
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y] in suelo: px[x, y] = (0, 0, 0, 0)
    im.save(dest)

out = []
os.makedirs(DEST, exist_ok=True)
for (id_, nombre, cat, estilo, src, tipo, huella, honor, stats, nota) in P:
    im = Image.open(src)
    w, h = im.size
    # fotogramas: nombres "..._Nf.png" son hojas horizontales/verticales de N cuadros
    frames = 1
    base = os.path.basename(src)
    if "_6f" in base or "_8f" in base:
        frames = int(base.split("f.png")[0].split("_")[-1])
    # Las hojas animadas de este pack son tiras horizontales de N cuadros iguales.
    fw, fh = (w // frames, h)
    if tipo != "autotile": assert w % frames == 0, id_
    if tipo == "autotile":
        frames = 6 if "_6f" in base else 1
        fw, fh = CELDA, CELDA
    # huella (0,0) = pieza de aldea: se deduce de su sprite (celdas completas hacia arriba, mínimo 1)
    hw, hh = huella
    if hw == 0: hw, hh = max(1, -(-fw // CELDA)), max(1, -(-(-(-fh // CELDA)) // 2))
    nombre_png = id_ + ".png"
    if tipo == "autotile" and ("over_grass" in base or "moat_grass_bank" in base):
        overlay(src, DEST + nombre_png, 46 if "moat" in base else 47)
    else:
        shutil.copyfile(src, DEST + nombre_png)
    out.append(dict(id=id_, nombre=nombre, categoria=cat, estilo=estilo, sprite="/game/el-dorado/clanes/castillo/" + nombre_png,
                    tipo=tipo, inverso=("moat_grass_bank" in base), pxW=w, pxH=h, frameW=fw, frameH=fh, frames=frames, huella=[hw, hh], honor=honor, stats=stats, nota=nota,
                    fuente=src.replace(CK, "CastleKingdom/").replace(VP, "aldea/")))
json.dump(out, open("lib/game/clanes/constructor/catalogo.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "piezas")
