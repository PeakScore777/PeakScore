"""Después de noviembre de 1918: un campo que vuelve a crecer, cruces sin nombre, una iglesia en ruinas y una familia de regreso. Reconstrucción."""
from ciudad import *
L = Lamina("armistice-1918", 1500, 900, 1500, spp=26, exposicion=.55); K = Kit(L); materiales(L, "#b9ad97"); r = np.random.default_rng(1918)
L.cielo((.72, .78, .88), .8); L.luz("SUN", (-7, 3.6, -3), (0, 0, 0), 3.6, (1, .84, .62), .03); L.luz("AREA", (4, 9, 10), (0, 0, 0), 700, (.9, .95, 1), 8)
g = L.mat("prado", None, rug=1, bump=.8, bf=5, bd=8, var=.25, varf=1.5); n = 260; X, Z = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, n)); X = np.sign(X) * np.abs(X) ** 1.4 * 120; Z = 9 - Z ** 1.9 * 190; Q = np.stack([X, X * 0, Z], -1).reshape(-1, 3).astype(F); cam = lambda z: 1.4 + 1.8 * np.sin((z + 4) * .055)
alt = lambda Q: .6 * fbm(Q * v(1, 0, 1), .06, 3) + .10 * fbm(Q * v(1, 0, 1), .6, 3) - .10 * np.exp(-((Q[:, 0] - cam(Q[:, 2])) / 1.2) ** 2); Y = alt(Q)
CR = [(-9, -9, 2.4), (9.5, -14, 2.8), (-15, -24, 3.4), (14, -34, 3.6), (-7, -44, 3.0), (24, -20, 3)]
def crater(Q): return sum(.30 * R * .4 * (np.exp(-((np.hypot(Q[:, 0] - a, Q[:, 2] - b) / R - 1) / .3) ** 2) - 1.7 * np.exp(-(np.hypot(Q[:, 0] - a, Q[:, 2] - b) / R / .62) ** 2)) for a, b, R in CR)
Y = Y + crater(Q); Q[:, 1] = Y; q = Q * v(1, 0, 1); C = mixc(np.tile(rgb("#7f8447"), (len(Q), 1)), np.tile(rgb("#a89a5c"), (len(Q), 1)), np.clip(.5 + .8 * fbm(q, .22, 4), 0, 1)); C = mixc(C, np.tile(rgb("#7a6243"), (len(Q), 1)), np.clip(np.exp(-((Q[:, 0] - cam(Q[:, 2])) / .95) ** 4) + sst(.12, -.35, crater(Q)) * .6, 0, 1)); L.malla("campo", Q, [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)], g, "campo", 0, C)
h_ = lambda x, z: float((alt(np.array([[x, 0, z]], F)) + crater(np.array([[x, 0, z]], F)))[0])
# hierba y amapolas
def mata(sem, flor):
    q = np.random.default_rng(sem); V, T, Co, o = [], [], [], 0
    for _ in range(16): a = q.uniform(0, 6.28); b = np.array([q.normal(0, .10), 0, q.normal(0, .10)]); h = q.uniform(.12, .34); d = np.array([math.cos(a), 0, math.sin(a)]); w = np.array([-d[2], 0, d[0]]) * .008; t = b + d * h * .35 + np.array([0, h, 0]); m_ = b + d * h * .10 + np.array([0, h * .55, 0]); V += [b - w, b + w, m_ + w * .8, m_ - w * .8, t]; T += [(o, o + 1, o + 2, o + 3), (o + 3, o + 2, o + 4)]; Co += [rgb("#6d7a38") * q.uniform(.7, 1.3)] * 5; o += 5
    if flor:
        for _ in range(4):
            c = np.array([q.normal(0, .11), q.uniform(.26, .42), q.normal(0, .11)])
            for k in range(5): a = k * 1.257 + q.uniform(0, 1); d = np.array([math.cos(a), .35, math.sin(a)]) * .060; e = np.array([math.cos(a + .7), .30, math.sin(a + .7)]) * .064; V += [c, c + d, c + (d + e) * .62, c + e]; T += [(o, o + 1, o + 2, o + 3)]; Co += [rgb("#3a0f0f"), rgb("#c5281e"), rgb("#d43a28"), rgb("#c5281e")]; o += 4
    return np.array(V), T, np.array(Co)
ho = L.mat("hoja", None, rug=.8); MA = []
for i in range(9): V, T, C = mata(i, i > 4); o = L.malla(f"mata{i}", V, T, ho, "amapolas" if i > 4 else "campo", 0, C); o.location = B((0, -30, 0)); MA.append(o)
for _ in range(9000):
    z = 8 - r.random() ** 1.7 * 46; x = r.uniform(-1, 1) * (5 + (8 - z) * .85)
    if abs(x - float(cam(z))) < .95: continue
    fl = noise(np.array([[x * .25, 0, z * .25]], F), 1.0)[0] > -.12; L.copia(MA[r.integers(5, 9) if fl and r.random() < .75 else r.integers(0, 5)], (x, h_(x, z), z), r.uniform(0, 6), r.uniform(.8, 1.5))
# cruces en filas
K.parte, K.capa = "cruces", 1; L.mat("cruz", "#cfc4ac", rug=.95, var=.25, varf=4, onda=("Z", 4, .25), bump=.3, bf=24)
for f in range(13):
    for sx in (-1, 1):
        for i in range(12): z = 1.5 - f * 3.0; x = float(cam(z)) + sx * (2.4 + i * 1.75) + r.normal(0, .06); K.en(x, h_(x, z), z + r.normal(0, .08), r.normal(.0, .06)); t = r.normal(0, .045); K.caja("cruz", (0, .52, 0), (.11, 1.12, .06), t); K.caja("cruz", (-.78 * t, .78, 0), (.62, .11, .055), t)
K.fin(.008)
# iglesia en ruinas
K.parte, K.capa = "iglesia", 1; K.en(-19, h_(-19, -52) - .3, -52, .42); hu = [(0, 0, 2.8, 4.0, True)]; pano(K, "piedra", -6, 6, 0, 9, hu, .8); K.cara("piedra", [(-6, 9, 0), (-1.2, 9, 0), (-1.8, 11.2, 0), (-3.2, 10.1, 0), (-4.4, 10.8, 0)], [(0, 1, 2, 3, 4)]); K.cara("piedra", [(1.5, 9, 0), (6, 9, 0), (4.6, 10.6, 0), (2.4, 12.2, 0)], [(0, 1, 2, 3)]); [K.cil("dintel", (1.6 * math.cos(a), 7.3 + 1.6 * math.sin(a), .1), (1.6 * math.cos(a + .32), 7.3 + 1.6 * math.sin(a + .32), .1), .16, n=6) for a in np.arange(20) * .314]; K.caja("oscuro", (0, 7.3, .02), (2.3, 2.3, .05))
for z, h in ((-4, 7.5), (-8, 5.2), (-12, 6.4), (-16, 3.0)): [K.caja("piedra", (sx * 5.7, h * (1 if sx < 0 else .62) / 2, z), (.8, h * (1 if sx < 0 else .62), 2.6)) for sx in (-1, 1)]
K.caja("piedra", (-9, 8, -2), (5.4, 16, 5.4)); K.caja("oscuro", (-9, 12.5, .72), (1.3, 3, .1)); K.caja("oscuro", (-6.28, 12.5, -2), (.1, 3, 1.3)); K.cara("teja", [(-11.9, 16, .9), (-6.1, 16, .9), (-8.2, 20.5, -1.6), (-11.9, 16, -4.9), (-6.1, 16, -4.9)], [(0, 1, 2), (3, 0, 2)])
for _ in range(120): s_ = r.uniform(.2, .8); K.caja("piedra", (r.normal(1, 6), s_ * .3, r.normal(2, 4)), (s_ * 1.5, s_, s_), r.uniform(-.6, .6))
K.fin(.01); K.parte = "campo"; K.capa = 0
def tronco(x, z, h): b = v(x, h_(x, z) - .2, z); q = [b, b + v(r.normal(0, .12), h * .5, 0), b + v(r.normal(0, .3), h, 0)]; a1, a2 = r.uniform(.5, 1.1), r.uniform(.4, .9); fn = lambda p: np.minimum(np.minimum(tube(p, q, [.20, .14, .06], .05), cap(p, q[1], q[1] + v(a1, h * .28, .1), .06, .015)), cap(p, (q[1] + q[2]) / 2, (q[1] + q[2]) / 2 + v(-a2, h * .2, 0), .045, .012)) + .02 * noise(p, 9); V, T, _ = mesh(fn, (x - 1.5, b[1] - .1, z - .5), (x + 1.5, b[1] + .4 + h, z + .5), .06); L.malla("tronco", V, T, L.mats["madera"], "campo", 0)
for x, z, h in ((13, -30, 6), (18, -44, 7), (-30, -40, 6.5), (7, -62, 6), (30, -58, 7), (-9, -70, 6), (22, -75, 6)): tronco(x, z, h)
z0 = -1.6; x0 = float(cam(z0)); G = []
for x, z, g_, k in ((x0 - .40, z0, 3.25, dict(tipo="guerrera", pose="camina", semilla=1, sombrero="", barro=.35, col=dict(saco="#6b6242", pantalon="#645b3e", zapato="#3a2718", correa="#7a6847"))), (x0 + .36, z0 - .05, 3.0, dict(tipo="vestido", mujer=True, pose="pie", semilla=4, sombrero="campana", col=dict(falda="#3d4652", sombrero="#2b2f38")))): G.append((x, z, g_, {**k, "y": h_(x, z), "paso": .0085, "tris": 30000}))
gente(L, G, "regreso", 2); gente(L, [(x0 - .02, z0 + .10, 3.1, dict(tipo="vestido40", mujer=True, pose="pie", semilla=2, sombrero="", col=dict(falda="#a8483c"), y=h_(x0, z0), paso=.011, tris=16000))], "regreso", 2, escala=.62)
gente(L, [(float(cam(-24)) + .2, -24, 3.1, dict(tipo="abrigo", pose="camina", semilla=6, sombrero="fieltro", y=h_(float(cam(-24)), -24), paso=.012, tris=11000))], "regreso", 2)
L.camara((-.1, 1.75, 7.2), (.9, 1.55, -10), lente=29); W, H = L.px, round(L.px * L.h / L.w)
sky = cielo_pintado(W, H, (120, 146, 176), (246, 222, 180), [(.22, .16, .40, 70), (.62, .10, .44, 80), (.92, .22, .26, 40)], 71, horizonte=.5, claro=(255, 236, 206), oscuro=(158, 146, 156), luz=(-.7, -.2, .5))
termina(L, 3, sky, niebla=(zona(L, (0, 2.5, -90)), .8, .07, 150, (244, 224, 190)), tono=((52, 48, 66), (255, 234, 198)), tinta=.26)
