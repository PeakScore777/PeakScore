#!/usr/bin/env python3
"""Separa el mapa de demostración de la fortaleza (Tiled_map) en capas reutilizables.

Entrada (originales, no se modifican):
  assets-source/clanes/medieval/Tiled/Tiled_map.tmx
  assets-source/clanes/medieval/Tiled/Tiled_map.png   (render de Tiled, 720x480, celdas de 16 px)
Salida (public/game/el-dorado/clanes/fortress/capas/):
  estructura.png  murallas, torres, suelos de piedra, escaleras y objetos interiores, sin suelo exterior
  mapa.json       rejilla 45x30 (tipo de celda), patio interior, sectores, y posición de portón, antorchas y cofre

El PNG del tileset original (tiled.png, 400x400) no viene en el paquete, así que los píxeles salen del render:
el suelo de cada celda (capas Earth + Grass) se conoce por su gid y se descarta píxel a píxel. Lo que queda en
celdas de Buildings / Buildings 2 es estructura real. Césped, caminos, árboles y rocas exteriores no se exportan:
el terreno pertenece al mapa principal de Clanes. Portón, antorchas y cofre son objetos animados: se retiran de la
capa estática y el motor los dibuja animados en la posición que se publica en mapa.json.
"""
import collections, json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
TMX = RAIZ / "assets-source/clanes/medieval/Tiled/Tiled_map.tmx"
PNG = RAIZ / "assets-source/clanes/medieval/Tiled/Tiled_map.png"
SALIDA = RAIZ / "public/game/el-dorado/clanes/fortress/capas"
C, COLS, FILAS = 16, 45, 30
MASCARA = 0x1FFFFFFF  # los 3 bits altos de un gid de Tiled son banderas de volteo
PORTON, COFRE, ANTORCHA = (626, 631), (632, 635), (636, 639)

# Sectores (celdas, inclusivos) para la progresión visual. El orden importa: gana el primero que contenga la celda.
SECTORES = [
    ("torreNE", (35, 0, 44, 16)),
    ("torreO", (15, 6, 21, 14)),
    ("norte", (15, 0, 34, 9)),
    ("sur", (15, 10, 44, 26)),
]
# Objetos del mapa de demostración que quedan fuera de la estructura (celda x, y).
EXTERIOR_SUELTO = [(15, 18)]
# Escalera central (patio -> plataforma norte). Sus tiles son piedra clara pero se ven escalonados: se declara a mano.
ESCALERAS = (27, 6, 29, 9)

def leer_capas():
    texto = TMX.read_text()
    capas = {}
    for nombre, datos in re.findall(r'<layer id="\d+" name="([^"]+)"[^>]*>\s*<data encoding="csv">(.*?)</data>', texto, re.S):
        g = [int(x) for x in datos.replace("\n", "").split(",") if x.strip()]
        assert len(g) == COLS * FILAS, nombre
        capas[nombre] = g
    return capas

def main():
    capas = leer_capas()
    img = np.array(Image.open(PNG).convert("RGBA"))
    assert img.shape == (FILAS * C, COLS * C, 4)
    rgb = img[..., :3]
    celda = lambda a, cx, cy: a[cy * C:(cy + 1) * C, cx * C:(cx + 1) * C]
    gid = lambda capa, i: capas[capa][i] & MASCARA
    en = lambda v, rango: rango[0] <= v <= rango[1]
    objeto = lambda i: any(en(gid(c, i), r) for c in ("Buildings", "Buildings 2", "Other", "Other2") for r in (PORTON, COFRE, ANTORCHA))
    ocupado = lambda i: bool(capas["Buildings"][i] or capas["Buildings 2"][i])
    decor = lambda i: bool(capas["Other"][i] or capas["Other2"][i])

    # 1) Referencia de suelo por gid de la capa Grass: variante más repetida en celdas sin nada encima.
    votos = collections.defaultdict(collections.Counter)
    for cy in range(FILAS):
        for cx in range(COLS):
            i = cy * COLS + cx
            if not (ocupado(i) or decor(i)):
                votos[capas["Grass"][i]][celda(rgb, cx, cy).tobytes()] += 1
    suelo = {g: np.frombuffer(c.most_common(1)[0][0], np.uint8).reshape(C, C, 3) for g, c in votos.items()}
    llano = suelo[188]

    # 2) Celdas sólidas y patios (celdas libres encerradas por estructura, sin camino al borde del mapa).
    solido = [ocupado(i) and not en(gid("Buildings", i), PORTON) for i in range(COLS * FILAS)]
    fuera = set()
    pila = [(x, y) for x in range(COLS) for y in range(FILAS) if x in (0, COLS - 1) or y in (0, FILAS - 1)]
    while pila:
        x, y = pila.pop()
        if (x, y) in fuera or not (0 <= x < COLS and 0 <= y < FILAS) or solido[y * COLS + x]:
            continue
        fuera.add((x, y))
        pila += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    interior = {(x, y) for y in range(FILAS) for x in range(COLS) if not solido[y * COLS + x] and (x, y) not in fuera}

    # 3) Estructura: píxeles que no son suelo, en celdas sólidas o de patio interior.
    salida = np.zeros_like(img)
    for cy in range(FILAS):
        for cx in range(COLS):
            i = cy * COLS + cx
            if not (solido[i] or (cx, cy) in interior):
                continue
            if (cx, cy) in interior and not decor(i):
                continue  # suelo del patio sin objetos: lo pone el motor con la tierra del mapa de Clanes
            ref = suelo.get(capas["Grass"][i], llano)
            real = celda(rgb, cx, cy)
            es_suelo = (real == ref).all(axis=2)
            celda(salida, cx, cy)[~es_suelo] = celda(img, cx, cy)[~es_suelo]

    def donante(cx, cy):
        """Celda con la misma pila de tiles (suelo, Buildings, Buildings 2) y nada encima: sirve para borrar un objeto."""
        i = cy * COLS + cx
        pila = (capas["Grass"][i], capas["Buildings"][i], capas["Buildings 2"][i])
        for y in range(FILAS):
            for x in range(COLS):
                j = y * COLS + x
                if (capas["Grass"][j], capas["Buildings"][j], capas["Buildings 2"][j]) == pila and not decor(j):
                    return x, y
        return None

    retiradas = []
    verde = lambda px: (px[:, 1] > px[:, 0] + 10) & (px[:, 1] > px[:, 2] + 10)
    def limpiar(cx, cy, motivo):
        d = donante(cx, cy) if solido[cy * COLS + cx] else None
        if d:
            celda(salida, cx, cy)[...] = celda(salida, *d)
            retiradas.append((cx, cy, motivo, "donante", d))
        else:
            celda(salida, cx, cy)[...] = 0
            retiradas.append((cx, cy, motivo, "vacia", None))

    # 3b) Vegetación apoyada sobre la piedra (arbustos, copas): no es parte de la estructura.
    for cy in range(FILAS):
        for cx in range(COLS):
            i = cy * COLS + cx
            if not decor(i) or objeto(i):
                continue
            destino = celda(salida, cx, cy)
            vivos = destino[..., 3] > 0
            if vivos.any() and int(verde(destino[vivos][:, :3].astype(int)).sum()) >= 3:
                limpiar(cx, cy, "vegetacion")

    # 3b2) Basura exterior que el mapa de demostración deja apoyada contra una torre (un barril fuera del muro).
    for cx, cy in EXTERIOR_SUELTO:
        limpiar(cx, cy, "exterior")

    # 3c) Objetos animados: se vacía su huella en la capa estática.
    objetos = {"porton": None, "cofres": [], "antorchas": []}
    for capa in ("Buildings", "Buildings 2", "Other", "Other2"):
        for i, v in enumerate(capas[capa]):
            g, cx, cy = v & MASCARA, i % COLS, i // COLS
            if en(g, PORTON):
                x0, y0, w = cx * C, (cy + 1) * C - 80, 80
                objetos["porton"] = [x0, y0]
            elif en(g, COFRE):
                x0, y0, w = cx * C, (cy + 1) * C - 32, 32
                objetos["cofres"].append([x0, y0])
            elif en(g, ANTORCHA):
                x0, y0, w = cx * C, cy * C, 16
                objetos["antorchas"].append([x0, y0])
            else:
                continue
            for y in range(y0 // C, (y0 + w - 1) // C + 1):
                for x in range(x0 // C, (x0 + w - 1) // C + 1):
                    if 0 <= x < COLS and 0 <= y < FILAS:
                        # el gid del propio objeto no cuenta como pila: la celda se limpia con lo que tenga debajo
                        limpiar(x, y, "objeto")

    # 3d) Rendijas de 1 a 4 px dentro de la piedra (el mapa de demostración deja ver el césped entre dos tiles): se cierran.
    cerradas = 0
    alfa = salida[..., 3] > 0
    for y in range(FILAS * C):
        for x in range(COLS * C):
            if alfa[y, x] or not solido[(y // C) * COLS + (x // C)]:
                continue
            for dx, dy in ((1, 0), (0, 1)):
                hecho = False
                for ancho in range(1, 5):
                    ax, ay, bx, by = x - dx, y - dy, x + dx * ancho, y + dy * ancho
                    if 0 <= ax and 0 <= ay and bx < COLS * C and by < FILAS * C and alfa[ay, ax] and alfa[by, bx] \
                       and all(not alfa[y + dy * k, x + dx * k] for k in range(ancho)):
                        salida[y, x] = salida[ay, ax]
                        cerradas += 1
                        hecho = True
                        break
                if hecho:
                    break
    SALIDA.mkdir(parents=True, exist_ok=True)
    Image.fromarray(salida).save(SALIDA / "estructura.png", optimize=False)

    # 4) Sectores y rejilla de navegación.
    def sector(cx, cy):
        for nombre, (x0, y0, x1, y1) in SECTORES:
            if x0 <= cx <= x1 and y0 <= cy <= y1:
                return nombre
        return None
    tipo, sectores = [], {n: [] for n, _ in SECTORES}
    for cy in range(FILAS):
        fila = ""
        for cx in range(COLS):
            i = cy * COLS + cx
            a = celda(salida, cx, cy)
            opaco = int((a[..., 3] > 0).sum())
            if (cx, cy) in interior:
                fila += "o" if opaco else "p"
            elif solido[i]:
                lum = np.median(a[a[..., 3] > 0][:, :3].astype(float) @ [.299, .587, .114]) if opaco else 0
                suelo_piedra = opaco == C * C and lum >= 150 and not decor(i) and not objeto(i)
                fila += "F" if suelo_piedra else "S"
                s = sector(cx, cy)
                if s:
                    sectores[s].append([cx, cy])
            else:
                fila += "."
        tipo.append(fila)
    x0, y0, x1, y1 = ESCALERAS
    for y in range(y0, y1 + 1):
        tipo[y] = tipo[y][:x0] + "F" * (x1 - x0 + 1) + tipo[y][x1 + 1:]
    # Un suelo de piedra pegado al exterior es el parapeto del borde, no un paso: no se puede bajar al césped por ahí.
    base = [list(f) for f in tipo]
    for y in range(FILAS):
        for x in range(COLS):
            if tipo[y][x] == "F" and any(0 <= x + dx < COLS and 0 <= y + dy < FILAS and tipo[y + dy][x + dx] == "."
                                          for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                base[y][x] = "S"
    tipo = ["".join(f) for f in base]
    # hueco del portón: celdas libres bajo el arco
    px, py = objetos["porton"]
    hueco = [[x, y] for y in range(py // C, (py + 80) // C) for x in range(px // C, (px + 80) // C)
             if tipo[y][x] == "." and (x, y) not in interior and 22 < y <= 25 and 26 <= x <= 30]
    borde = []
    for cy in range(FILAS):
        for cx in range(COLS):
            if (cx, cy) in interior or not solido[cy * COLS + cx]:
                continue
            if any((cx + dx, cy + dy) in interior for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                if int((celda(salida, cx, cy)[..., 3] > 0).sum()) < C * C:
                    borde.append([cx, cy])
    # Cada patio (celdas interiores conectadas) solo existe cuando se han construido todos los sectores que lo rodean.
    patios, pendientes = [], set(interior)
    while pendientes:
        inicio = min(pendientes, key=lambda p: (p[1], p[0]))
        comp, pila = set(), [inicio]
        while pila:
            x, y = pila.pop()
            if (x, y) in comp or (x, y) not in interior:
                continue
            comp.add((x, y))
            pila += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        pendientes -= comp
        vecinos = {sector(x + dx, y + dy) for x, y in comp for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                   if (x + dx, y + dy) not in interior and solido[(y + dy) * COLS + (x + dx)] if 0 <= x + dx < COLS and 0 <= y + dy < FILAS}
        vecinos.discard(None)
        patios.append({"celdas": sorted([list(c) for c in comp]),
                       "borde": [b for b in borde if any((b[0] + dx, b[1] + dy) in comp for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))],
                       "requiere": sorted(vecinos)})
    json.dump({"c": C, "cols": COLS, "filas": FILAS, "tipo": tipo, "patio": sorted([list(p) for p in interior]),
               "sectores": sectores, "porton": objetos["porton"], "hueco": hueco, "cofres": objetos["cofres"],
               "antorchas": objetos["antorchas"], "escaleras": list(ESCALERAS), "patioBorde": borde, "patios": patios}, open(SALIDA / "mapa.json", "w"), separators=(",", ":"))
    print("solidas", sum(solido), "patio", len(interior), "retiradas", retiradas, "rendijas", cerradas, "hueco", len(hueco))

if __name__ == "__main__":
    sys.exit(main())
