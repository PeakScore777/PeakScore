#!/usr/bin/env python3
"""Dibuja los fondos de la temporada El Dorado en pixel art (480x192).

Se guardan pequeños a propósito: el navegador los agranda con
image-rendering: pixelated, así pesan poco y combinan con los sprites LPC.
La proporción (2.5:1) es la del hero del pase, para que no se recorte nada.

Uso: python3 scripts/battle-pass/build-backgrounds.py
"""
import math, os, random
import numpy as np
from PIL import Image

W, H = 480, 192
OUT = os.path.join(os.path.dirname(__file__), "../../public/images/battle-pass")
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - 0.5
YY, XX = np.mgrid[0:H, 0:W]

def sky(top, horizon, y_horizon):
    img = np.zeros((H, W, 3), np.float64)
    t = np.clip(YY / y_horizon, 0, 1)[:, :, None] ** 0.9
    img += np.array(top) + (np.array(horizon) - np.array(top)) * t
    img += np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W, None] * 6
    return img

def put(img, mask, color, alpha=1.0):
    m = (np.clip(mask, 0, 1) * alpha)[:, :, None]
    img *= 1 - m
    img += m * np.array(color, np.float64)

def disc(cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    return ((((XX - cx) / max(rx, .1)) ** 2 + ((YY - cy) / max(ry, .1)) ** 2) <= 1).astype(float)

def rect(x0, y0, x1, y1):
    return ((XX >= x0) & (XX < x1) & (YY >= y0) & (YY < y1)).astype(float)

def stars(img, rng, n, y_max):
    for _ in range(n):
        x, y = rng.randrange(W), rng.randrange(int(y_max))
        v = rng.uniform(.45, 1)
        img[y, x] = np.array([228, 236, 255]) * v
        if rng.random() < .09:
            put(img, disc(x, y, 1.6), (210, 224, 255), .35)

def crown(img, rng, cx, cy, r, dark, light, lobes=5):
    """Copa de árbol: varios círculos con borde claro arriba a la izquierda."""
    parts = [(cx, cy, r)] + [(cx + rng.uniform(-r, r), cy + rng.uniform(-r * .5, r * .35), r * rng.uniform(.5, .8)) for _ in range(lobes)]
    for px, py, pr in parts:
        put(img, disc(px, py, pr, pr * .78), dark)
    for px, py, pr in parts:
        put(img, disc(px - pr * .16, py - pr * .22, pr * .82, pr * .6) - disc(px - pr * .3, py - pr * .42, pr * .66, pr * .48), light, .75)

def trunk(img, x, y0, y1, w, dark, light, lean=0.0):
    for y in range(int(y0), int(y1)):
        t = (y - y0) / max(1, y1 - y0)
        cx = x + lean * t * 14
        ww = w * (0.75 + 0.45 * t)
        put(img, rect(cx - ww / 2, y, cx + ww / 2, y + 1), dark)
        put(img, rect(cx - ww / 2, y, cx - ww / 2 + max(1, ww * .28), y + 1), light, .8)

def treeline(img, rng, y, r, step, dark, light, trunks=None, bottom=None, gap=None):
    """Hilera de copas con sus troncos; el suelo se tapa con bottom."""
    xs = [x for x in range(-14, W + 24, step) if gap is None or not (gap[0] < x < gap[1])]
    for x in xs:
        if trunks is not None and rng.random() < .6:
            trunk(img, x + rng.uniform(-4, 4), y, trunks, max(2, r * .22), dark, light, rng.uniform(-.4, .4))
    for x in xs:
        crown(img, rng, x + rng.uniform(-3, 3), y + rng.uniform(-r * .3, r * .3), r * rng.uniform(.85, 1.15), dark, light)
    if bottom is not None:
        put(img, rect(0, bottom, W, H), dark)

def hills(img, rng, y, n, color, light, w=120, h=26):
    """Cerros lejanos: dan profundidad sin tapar el centro."""
    for i in range(n):
        cx = -40 + i * (W + 80) / max(1, n - 1) + rng.uniform(-18, 18)
        put(img, disc(cx, y + rng.uniform(-4, 4), w * rng.uniform(.7, 1.2), h * rng.uniform(.8, 1.25)), color)
    for i in range(n):
        cx = -40 + i * (W + 80) / max(1, n - 1)
        put(img, disc(cx - 6, y - 4, w * .5, h * .5), light, .25)

def monstera(img, cx, cy, length, angle, dark, light):
    """Hoja grande de primer plano, con nervadura y recortes."""
    pts = [(cx + math.cos(angle) * length * t, cy + math.sin(angle) * length * t,
            math.sin(math.pi * min(1, t * 1.02)) * length * .36) for t in np.linspace(0, 1, int(length * 2))]
    for x, y, wid in pts:
        put(img, disc(x, y, wid * .46, wid), dark)
    for i in range(6):
        t = .18 + .68 * i / 5
        x = cx + math.cos(angle) * length * t
        y = cy + math.sin(angle) * length * t
        wid = math.sin(math.pi * min(1, t * 1.02)) * length * .34
        for s in (-1, 1):
            for k in np.linspace(.15, 1, 12):
                put(img, disc(x + math.cos(angle + s * 1.25) * wid * k, y + math.sin(angle + s * 1.25) * wid * k, 1), light, .55)
    for x, y, wid in pts[::6]:
        put(img, disc(x, y, 1, 1), light, .5)

def fog(img, rng, y, h, color, alpha, n=22):
    for _ in range(n):
        put(img, disc(rng.uniform(-40, W + 40), y + rng.uniform(-h * .4, h * .4),
                      rng.uniform(30, 80), rng.uniform(3, h * .5)), color, alpha * rng.uniform(.5, 1))

def fireflies(img, rng, n, y0, y1):
    for _ in range(n):
        x, y = rng.uniform(0, W), rng.uniform(y0, y1)
        put(img, disc(x, y, 2.4), (255, 228, 140), .16)
        put(img, disc(x, y, .9), (255, 240, 180), .95)

def torch(img, x, y, h=12):
    put(img, rect(x, y, x + 2, y + h), (62, 44, 30))
    put(img, disc(x + 1, y - 2, 10, 11), (255, 160, 50), .16)
    put(img, disc(x + 1, y - 2, 4.2, 5), (255, 176, 60), .5)
    put(img, disc(x + 1, y - 3, 2.1, 3), (255, 226, 140))

def glow(img, x, y, r, strength=.35, color=(255, 198, 92), squash=.8):
    """Resplandor suave, sin borde duro."""
    d = np.sqrt(((XX - x) / r) ** 2 + ((YY - y) / (r * squash)) ** 2)
    put(img, np.exp(-(d ** 2) * 1.6), color, strength)

def finish(img, vignette=.5, floor=.22, floor_at=.84):
    d = np.sqrt(((XX - W / 2) / (W / 2)) ** 2 + ((YY - H / 2) / (H / 2)) ** 2)
    img *= (1 - np.clip(d - .62, 0, 1) * vignette)[:, :, None]
    t = np.clip((YY - H * floor_at) / (H * (1 - floor_at)), 0, 1)[:, :, None]
    img = img * (1 - t * floor) + np.array([10, 13, 31]) * t * floor
    return np.clip(img, 0, 255).astype(np.uint8)

def save(img, name, colors=30):
    im = Image.fromarray(img).quantize(colors=colors, dither=Image.FLOYDSTEINBERG).convert("RGB")
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    im.save(path, "WEBP", quality=90, method=6)
    print(f"{name}  {os.path.getsize(path) / 1024:.0f} KB")

NIGHT = ((16, 20, 48), (58, 72, 96))
FAR, FAR_L = (52, 78, 92), (76, 106, 112)
MID, MID_L = (28, 54, 64), (46, 82, 86)
NEAR, NEAR_L = (16, 34, 42), (28, 58, 62)
FRONT, FRONT_L = (9, 22, 28), (22, 48, 50)

# ---------------------------------------------------------------- 1. La selva
def selva():
    rng = random.Random(5)
    img = sky((15, 19, 46), (64, 84, 104), H * .72)
    stars(img, rng, 130, H * .58)
    put(img, disc(386, 28, 13), (250, 248, 232), .12)
    put(img, disc(386, 28, 9), (252, 250, 238))
    put(img, disc(381, 24, 7.5), (26, 32, 58))
    for i in range(5):                                   # rayos de luna
        a = -.42 + i * .2
        for t in np.linspace(0, 1, 60):
            put(img, disc(386 + math.sin(a) * 230 * t, 28 + math.cos(a) * 230 * t, 1.5 + 6 * t, 1.5 + 6 * t),
                (170, 200, 228), .033 * (1 - t * .85))
    hills(img, rng, 94, 5, (30, 42, 62), (52, 68, 88), 150, 28)
    fog(img, rng, 104, 16, (186, 206, 218), .34)         # la neblina aclara el fondo
    hills(img, rng, 118, 4, (22, 34, 50), (40, 56, 72), 130, 22)
    fog(img, rng, 128, 14, (176, 198, 212), .3)
    # cabeza de piedra tragada por el monte
    hx, hy = 352, 142
    put(img, disc(hx, hy, 42, 44), (74, 80, 72))
    put(img, disc(hx - 8, hy - 8, 34, 35), (96, 102, 90), .8)
    put(img, rect(hx - 44, hy + 30, hx + 44, hy + 52), (58, 64, 60))
    for ex in (-15, 15):                                 # ojos y boca
        put(img, disc(hx + ex, hy - 8, 8, 7), (24, 28, 28))
        put(img, disc(hx + ex, hy - 10, 3.2, 2.6), (158, 168, 158), .55)
    put(img, rect(hx - 18, hy + 14, hx + 18, hy + 24), (24, 28, 28))
    put(img, rect(hx - 18, hy + 14, hx + 18, hy + 16), (104, 110, 100), .6)
    for _ in range(26):                                  # musgo encima
        put(img, disc(hx + rng.uniform(-42, 42), hy - 34 + rng.uniform(0, 14), rng.uniform(4, 10), rng.uniform(2, 5)), (26, 62, 46), .9)
    treeline(img, rng, 136, 17, 28, MID, MID_L, trunks=170, gap=(298, 406))
    for x, lean in ((34, -.3), (158, .2), (272, -.2), (446, .3)):
        trunk(img, x, 92, H, 7, (12, 24, 30), (28, 52, 54), lean)
    fog(img, rng, 150, 14, (132, 164, 180), .14)
    treeline(img, rng, 162, 22, 36, NEAR, NEAR_L, bottom=180)
    treeline(img, rng, 184, 20, 40, FRONT, FRONT_L, bottom=190)
    monstera(img, -6, 54, 50, .95, FRONT, FRONT_L)
    monstera(img, 26, 18, 40, 1.3, FRONT, FRONT_L)
    monstera(img, 486, 58, 52, 2.2, FRONT, FRONT_L)
    monstera(img, 454, 16, 42, 1.85, FRONT, FRONT_L)
    fireflies(img, rng, 26, 100, 172)
    return finish(img)

# ------------------------------------------------------------- 2. El río dorado
def rio():
    rng = random.Random(17)
    img = sky((20, 20, 48), (164, 112, 70), H * .58)
    stars(img, rng, 70, H * .34)
    glow(img, 240, 104, 130, .3, squash=.42)
    hills(img, rng, 86, 5, (46, 52, 66), (70, 76, 86), 150, 26)
    # acantilados oscuros a los lados y la cascada en medio
    for y in range(60, 120):
        t = (y - 60) / 60
        lx, rx = 186 - 96 * t, 294 + 96 * t
        put(img, rect(0, y, lx, y + 1), (26, 32, 40))
        put(img, rect(rx, y, W, y + 1), (26, 32, 40))
        put(img, rect(lx - 3, y, lx, y + 1), (44, 52, 58))
        put(img, rect(rx, y, rx + 3, y + 1), (44, 52, 58))
    for x0, x1, a in ((206, 230, .55), (232, 250, .7), (252, 274, .55)):
        put(img, rect(x0, 62, x1, 118), (176, 196, 206), a)
        for _ in range(70):
            x = rng.uniform(x0, x1)
            put(img, rect(x, rng.uniform(62, 104), x + 1, rng.uniform(86, 120)), (234, 242, 246), .45)
    put(img, rect(230, 58, 252, 64), (34, 40, 48))
    glow(img, 240, 118, 44, .3, (226, 238, 242), .3)
    fog(img, rng, 116, 12, (206, 220, 224), .32, 14)
    treeline(img, rng, 74, 11, 24, (30, 44, 54), (46, 64, 68))
    # el río, que baja dorado por el atardecer
    for y in range(114, H):
        t = (y - 114) / (H - 114)
        half = 34 + 250 * t
        c = np.array([44, 62, 72]) + (np.array([112, 90, 64]) - np.array([44, 62, 72])) * t
        put(img, rect(240 - half, y, 240 + half, y + 1), c)
        put(img, rect(0, y, 240 - half, y + 1), (18, 32, 38))
        put(img, rect(240 + half, y, W, y + 1), (18, 32, 38))
        put(img, rect(240 - half, y, 240 - half + 4, y + 1), (12, 24, 30))
        put(img, rect(240 + half - 4, y, 240 + half, y + 1), (12, 24, 30))
    for _ in range(260):
        y = rng.uniform(116, H - 2)
        t = (y - 114) / (H - 114)
        x = 240 + rng.gauss(0, 24 + 130 * t)
        put(img, rect(x, y, x + rng.uniform(3, 16) * (.4 + t), y + 1), (252, 214, 126), rng.uniform(.2, .8) * (1 - t * .25))
    fog(img, rng, 120, 14, (190, 200, 200), .2)
    for side in (-1, 1):                                  # orillas con árboles
        for i in range(4):
            x = 240 + side * (120 + i * 82)
            y = 126 + i * 18
            put(img, disc(x, y, 30 - i * 2, 7), (14, 28, 34))
            crown(img, rng, x, y - 14, 15 - i, NEAR, NEAR_L)
            trunk(img, x, y - 13, y, 4, NEAR, NEAR_L)
    treeline(img, rng, 96, 15, 30, MID, MID_L, trunks=120, gap=(150, 330))
    treeline(img, rng, 136, 18, 30, NEAR, NEAR_L, gap=(96, 384))
    treeline(img, rng, 170, 22, 40, FRONT, FRONT_L, bottom=188)
    monstera(img, 2, 58, 54, 1.0, FRONT, FRONT_L)
    monstera(img, 478, 62, 54, 2.15, FRONT, FRONT_L)
    fireflies(img, rng, 16, 104, 156)
    return finish(img)

# ------------------------------------------------------------- 3. Las ruinas
def ruinas():
    rng = random.Random(29)
    img = sky(*NIGHT, H * .8)
    stars(img, rng, 120, H * .6)
    put(img, disc(92, 34, 10), (248, 246, 236))
    put(img, disc(88, 31, 8), (24, 30, 56))
    treeline(img, rng, 66, 12, 22, FAR, FAR_L)
    fog(img, rng, 80, 16, (150, 178, 190), .16)
    # pirámide escalonada
    face, top, side, moss = (84, 78, 66), (118, 110, 92), (48, 44, 38), (34, 76, 54)
    steps = 8
    for i in range(steps):
        half = 50 + i * 26
        y0 = 74 + i * 13
        put(img, rect(240 - half, y0, 240 + half, y0 + 14), face)
        put(img, rect(240 - half, y0, 240 + half, y0 + 2), top)
        put(img, rect(240 - half, y0 + 12, 240 + half, y0 + 14), side)
        for _ in range(int(half / 7)):                      # juntas de piedra
            jx = rng.uniform(240 - half, 240 + half)
            put(img, rect(jx, y0 + 2, jx + 1, y0 + 12), side, .5)
        for _ in range(int(half / 9)):                      # monte encima
            mx = rng.uniform(240 - half, 240 + half)
            put(img, disc(mx, y0 + 1, rng.uniform(2, 6), rng.uniform(1.2, 2.6)), moss, .85)
    for i in range(steps):                                  # escalera central
        y0 = 74 + i * 13
        put(img, rect(222, y0, 258, y0 + 14), (98, 92, 78))
        put(img, rect(222, y0, 258, y0 + 2), (132, 124, 104))
        put(img, rect(222, y0 + 11, 258, y0 + 14), (56, 52, 44))
    put(img, rect(214, 56, 266, 82), (96, 90, 76))          # templo de la cima
    put(img, rect(214, 52, 266, 58), (132, 124, 104))
    put(img, rect(210, 50, 270, 54), (74, 70, 60))
    put(img, rect(228, 62, 252, 82), (14, 16, 22))
    glow(img, 240, 74, 20, .4)
    put(img, disc(240, 72, 4, 6), (252, 212, 120))
    torch(img, 218, 64, 9)
    torch(img, 260, 64, 9)
    for x in (214, 266):                                    # lianas colgando
        for y in range(58, 150, 7):
            put(img, disc(x + math.sin(y * .5) * 3, y, 2.6, 2), (26, 64, 46), .9)
    fog(img, rng, 150, 20, (146, 176, 184), .15)
    for x, lean in ((22, -.3), (120, .25), (364, -.25), (462, .3)):
        trunk(img, x, 62, H, 7, (13, 26, 32), (30, 54, 56), lean)
    treeline(img, rng, 86, 16, 120, MID, MID_L)
    treeline(img, rng, 180, 22, 42, FRONT, FRONT_L, bottom=190)
    monstera(img, 2, 60, 52, 1.0, FRONT, FRONT_L)
    monstera(img, 478, 64, 52, 2.15, FRONT, FRONT_L)
    fireflies(img, rng, 22, 90, 160)
    return finish(img)

# ------------------------------------------------------------- 4. La laguna
def laguna():
    rng = random.Random(41)
    img = sky((18, 16, 44), (150, 108, 70), H * .58)
    stars(img, rng, 80, H * .36)
    glow(img, 240, 100, 150, .34, squash=.4)
    treeline(img, rng, 64, 12, 22, FAR, FAR_L)
    treeline(img, rng, 82, 15, 28, MID, MID_L, trunks=102)
    for x in range(0, W, 8):                                # orilla del fondo, irregular
        put(img, rect(x, 100 + (x // 8 % 3), W if x > W - 10 else x + 8, 110), (22, 40, 46))
    # agua
    for y in range(108, H):
        t = (y - 108) / (H - 108)
        c = np.array([30, 50, 62]) + (np.array([84, 74, 60]) - np.array([30, 50, 62])) * t
        img[y, :] = c
    for _ in range(220):
        y = rng.uniform(110, H - 1)
        t = (y - 108) / (H - 108)
        x = 240 + rng.gauss(0, 30 + 150 * t)
        put(img, rect(x, y, x + rng.uniform(3, 15) * (.4 + t), y + 1), (252, 216, 132), rng.uniform(.18, .7) * (1 - t * .35))
    # la balsa muisca con el cacique dorado
    glow(img, 240, 112, 42, .45)
    put(img, rect(196, 124, 284, 132), (104, 76, 46))
    put(img, rect(196, 123, 284, 126), (150, 112, 66))
    put(img, rect(190, 130, 290, 135), (62, 46, 30))
    for x in (206, 220, 260, 274):                          # su gente remando
        put(img, rect(x, 108, x + 4, 125), (46, 34, 24))
        put(img, disc(x + 2, 105, 3, 3.4), (198, 154, 84))
        put(img, rect(x - 7, 112, x - 4, 130), (74, 56, 36))
    put(img, rect(235, 96, 245, 125), (250, 206, 108))      # el cacique, cubierto de oro
    put(img, rect(227, 102, 253, 107), (244, 196, 98))
    put(img, disc(240, 92, 5.4, 6), (255, 228, 150))
    for i, dx in enumerate((-9, -4, 4, 9)):                 # su corona
        put(img, rect(240 + dx - 1, 83 + abs(dx) * .3, 240 + dx + 1, 89), (252, 214, 120))
    for y in range(136, 184, 4):                            # su reflejo
        put(img, rect(232 + (y % 10) * .6, y, 250 - (y % 10) * .6, y + 1), (252, 212, 126), .4 * (1 - (y - 136) / 60))
    for x in (54, 128, 352, 426):                           # antorchas de la orilla
        torch(img, x, 98, 10)
        glow(img, x + 1, 118, 16, .18, (250, 190, 90), .9)
    fog(img, rng, 110, 16, (196, 202, 194), .22)
    fog(img, rng, 98, 14, (180, 192, 192), .14)
    put(img, rect(0, 150, 60, H), FRONT)
    put(img, rect(420, 150, W, H), FRONT)
    treeline(img, rng, 178, 22, 44, FRONT, FRONT_L, bottom=190)
    monstera(img, 2, 56, 54, 1.0, FRONT, FRONT_L)
    monstera(img, 478, 60, 54, 2.15, FRONT, FRONT_L)
    fireflies(img, rng, 20, 84, 140)
    return finish(img, vignette=.55)

# -------------------------------------------------------- 5. La cámara del oro
def camara():
    rng = random.Random(61)
    img = sky((22, 17, 24), (62, 44, 30), H)
    for i, y in enumerate(range(-8, H, 16)):                # muro de piedra
        for x in range(-((i % 2) * 32), W + 40, 64):
            put(img, rect(x, y, x + 60, y + 15), (56, 42, 32))
            put(img, rect(x, y, x + 60, y + 2), (78, 60, 42))
            put(img, rect(x, y + 13, x + 60, y + 15), (34, 26, 22))
    put(img, rect(0, 0, W, 26), (20, 15, 20), .75)          # techo en sombra
    for cx in (72, 408):                                    # columnas
        put(img, rect(cx - 21, 8, cx + 21, H), (48, 36, 28))
        put(img, rect(cx - 21, 8, cx - 14, H), (76, 58, 40), .85)
        put(img, rect(cx + 15, 8, cx + 21, H), (30, 23, 20), .8)
        for y in range(14, H, 26):
            put(img, rect(cx - 26, y, cx + 26, y + 5), (90, 68, 46))
            put(img, rect(cx - 26, y, cx + 26, y + 1), (126, 96, 62))
    # portal del tesoro
    put(img, rect(188, 18, 292, 150), (26, 20, 20))
    put(img, rect(182, 14, 298, 22), (104, 80, 52))
    put(img, rect(182, 14, 298, 16), (140, 108, 68))
    for y in range(26, 148, 26):                            # muro labrado en oro
        put(img, rect(198, y, 282, y + 11), (176, 134, 58), .45)
        put(img, rect(202, y + 1, 278, y + 3), (228, 186, 96), .4)
        for dx in (0, 22, 44, 66):
            put(img, rect(202 + dx, y + 4, 208 + dx, y + 9), (30, 24, 22), .45)
    glow(img, 240, 92, 70, .42)
    put(img, rect(220, 104, 260, 112), (176, 134, 56))      # el trono
    put(img, rect(220, 104, 260, 106), (226, 180, 82))
    put(img, rect(228, 72, 252, 106), (226, 178, 78))       # el ídolo sentado
    put(img, rect(228, 72, 233, 106), (255, 220, 128), .75)
    put(img, rect(214, 78, 228, 84), (214, 168, 70))        # sus brazos
    put(img, rect(252, 78, 266, 84), (214, 168, 70))
    put(img, disc(240, 64, 7.5, 8), (236, 190, 88))         # su cara
    put(img, disc(238, 62, 5, 5.4), (255, 228, 146))
    for i, dx in enumerate((-16, -10, 0, 10, 16)):          # su corona de plumas
        h = 10 - abs(dx) * .3
        put(img, rect(240 + dx - 1.5, 52 - h, 240 + dx + 1.5, 58), (250, 206, 108))
    put(img, rect(222, 54, 258, 58), (252, 214, 120))
    torch(img, 136, 56, 11)
    torch(img, 344, 56, 11)
    put(img, rect(0, 150, W, H), (42, 32, 24))              # piso
    for y in range(150, H, 11):
        for x in range(-20, W + 20, 44):
            put(img, rect(x + (y % 22), y, x + 40 + (y % 22), y + 10), (50, 38, 28))
            put(img, rect(x + (y % 22), y, x + 40 + (y % 22), y + 1), (70, 54, 38))
    for cx, cy, r in ((118, 170, 30), (364, 174, 32), (240, 182, 44)):   # montones de oro
        put(img, disc(cx, cy, r * 1.5, r * .8), (255, 198, 90), .10)
        for _ in range(110):
            a, t = rng.uniform(0, math.pi), rng.uniform(0, 1) ** .5
            x = cx + math.cos(a) * r * t
            y = cy - math.sin(a) * r * t * .4
            put(img, disc(x, y, rng.uniform(1.3, 3), rng.uniform(1.1, 2.2)), (206, 160, 64))
            put(img, disc(x - .6, y - .7, 1.1, .9), (252, 214, 120), .9)
    return finish(img, vignette=.45, floor=.15)

for fn, name in ((selva, "el-dorado-selva.webp"), (rio, "el-dorado-rio.webp"), (ruinas, "el-dorado-ruinas.webp"),
                 (laguna, "el-dorado-laguna.webp"), (camara, "el-dorado-camara.webp")):
    save(fn(), name)
