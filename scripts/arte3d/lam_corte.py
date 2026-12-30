"""Un sistema de trincheras, en corte: la tierra abierta deja ver primera línea, refugio subterráneo, comunicación y segunda línea. Reconstrucción."""
from ciudad import *
L = Lamina("trench-section", 1500, 900, 1500, spp=26, exposicion=.45); K = Kit(L); materiales(L); r = np.random.default_rng(77)
L.cielo((.72, .76, .82), .9); L.luz("SUN", (-5, 8, 5), (0, 0, 0), 2.9, (1, .92, .80), .04); L.mat("tabla", "#7a664e", rug=.88, var=.35, varf=2.5, onda=("Y", 5, .35), bump=.5, bf=24); L.mat("tablah", "#7a664e", rug=.85, var=.35, varf=2.5, onda=("X", 5, .35), bump=.5, bf=24); L.mat("saco", "#ab9870", rug=.96, var=.22, varf=2.6, bump=.6, bf=46, mancha=("#6b5637", .3, 1.4)); L.mat("alambre", "#4a4440", rug=.6, metal=.7); L.mat("manta", "#6b6a58", rug=1, var=.2); L.mat("luzl", "#ffd890", emite=("#ffc870", 18)); L.mat("cascajo", "#8f7f66", rug=.95, var=.3, varf=2, bump=.4, bf=10); tm = L.mat("tierra", None, rug=.96, bump=.7, bf=8, bd=8, var=.22, varf=2.2)
X1, X2, X3 = -3.4, 5.6, 8.4  # primera línea, comunicación, segunda línea
def zanja(x, z, cx, w, h, qz=0): q = cx + .55 * np.sign(np.sin((z + 1.2) * .9)) * sst(-.5, -.9, z) * sst(0, .35, np.abs(np.sin((z + 1.2) * .9))); return np.maximum(np.abs(x - q) - w, 0), q
def f(p):
    x, y, z = p.T; S = .05 + .10 * fbm(p * v(1, 0, 1), .8, 4) + .42 * np.exp(-((x - X1 + 1.45) / .55) ** 2) + .26 * np.exp(-((x - X3 + 1.4) / .5) ** 2)
    for cx, cz, R in ((-9.4, -2.2, 1.5), (-11.6, -6.0, 1.9), (-7.4, -7.5, 1.3), (1.2, -6.5, 1.2)): d = np.hypot(x - cx, z - cz) / R; S = S + .22 * np.exp(-((d - 1) / .3) ** 2) - .75 * np.exp(-(d / .62) ** 2)
    d = (y - S) * .8; col = lambda cx, w, hh, bank: np.maximum(np.abs(x - cx - .05 * noise(p, 1.5)) - w - .10 * (y + hh), np.maximum(-(y + hh), -8.9 - z))
    d = cut(d, col(X1, .78, 2.15, 0), .05); d = cut(d, np.maximum(np.abs(x - X1 + .95) - .32, -(y + 1.62)), .04); d = cut(d, col(X3, .60, 2.05, 0), .05)
    qz = -3.1 + .9 * np.sin(x * 1.15); com = np.maximum(np.maximum(np.abs(z - qz) - .52 - .08 * (y + 1.8), -(y + 1.8)), np.maximum(X1 - x, x - X3)); d = cut(d, com, .05)
    ref = box(p, (1.55, -4.15, -1.0), (2.15, 1.02, 1.6), .06); d = cut(d, ref, .05); es = np.maximum(np.abs((y + 2.15 + (x - X1 - .55) * .98) - 1.0) - 1.0 * .92, np.maximum(np.abs(z + .45) - .62, np.maximum(X1 + .30 - x, x + .35))); d = cut(d, es, .05); return np.maximum(d, np.maximum(z - .02 * noise(p, 6), np.maximum(-9.5 - z, np.maximum(np.abs(x) - 13.2, -7.4 - y))))
def pinta_tierra(V, N):
    x, y, z = V.T; w = y + .16 * fbm(V * v(1, 0, 1), .55, 4) + .05 * noise(V, 3); C = np.tile(rgb("#4a3521"), (len(V), 1))
    for y0, c in ((-.42, "#8a6238"), (-1.5, "#a57f4c"), (-2.6, "#b8a077"), (-3.9, "#a49a86"), (-5.0, "#857d70"), (-6.2, "#6d665c")): C = mixc(C, np.tile(rgb(c), (len(V), 1)), sst(y0 + .07, y0 - .07, w))
    C = mixc(C, np.tile(rgb("#6f7046"), (len(V), 1)), sst(.55, .9, N[:, 1]) * sst(-.5, -.2, y) * sst(-.6, .5, fbm(V, 1.6)) * .6); return C * (1 + .20 * fbm(V, 7))[:, None]
V, T, N = mesh(f, (-13.3, -7.5, -9.6), (13.3, 1.2, .1), .062 if not BORRADOR else .10); C = pinta_tierra(V, N); sup = (V[T].mean(1)[:, 1] > -.45) & (N[T[:, 0], 1] > .5); print("tierra", len(T), flush=True)
L.malla("arriba", V, T[sup], tm, "tierra-de-nadie", 0, C); L.malla("abajo", V, T[~sup], tm, "suelo", 1, C)
for _ in range(90):
    x, y = r.uniform(-13, 13), r.uniform(-5.9, -.7); P = v(x, y, .0)
    if f(P[None] - v(0, 0, .12))[0] > -.1: continue
    a, b_, c = r.uniform(.05, .22, 3); V2, T2, _ = mesh(lambda p: ell(p, (x, y, -.01), (a * 1.5, b_, c * .7)) + .02 * noise(p, 9), (x - .4, y - .3, -.25), (x + .4, y + .3, .25), .05); L.malla("piedra_", V2, T2, L.mats["cascajo"], "suelo", 1)
n = 90; X, Z = np.meshgrid(np.linspace(-90, 90, n), np.linspace(-9.1, -150, n)); Q = np.stack([X, X * 0, Z], -1).reshape(-1, 3).astype(F); Q[:, 1] = .0 + .9 * fbm(Q, .08, 4) * sst(-9, -20, Z.ravel()); C = np.tile(rgb("#6d5b3c"), (len(Q), 1)) * (1 + .3 * fbm(Q, .3, 4))[:, None]; L.malla("lejos", Q, [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)], tm, "tierra-de-nadie", 0, C)
def tronco(x, z, h): b = v(x, -.1, z); q = [b, b + v(r.normal(0, .12), h * .5, 0), b + v(r.normal(0, .3), h, 0)]; fn = lambda p: np.minimum(tube(p, q, [.16, .11, .05], .05), cap(p, q[1], q[1] + v(.6, h * .28, .1), .05, .015)) + .02 * noise(p, 9); V, T, _ = mesh(fn, (x - 1.3, -.2, z - .5), (x + 1.3, .3 + h, z + .5), .06); L.malla("tronco", V, T, L.mats["tabla"], "tierra-de-nadie", 0)
for x, z, h in ((-11.8, -8.3, 3.0), (-8.6, -16, 4.0), (-16, -24, 4.6), (4, -22, 4.2), (13, -28, 4.8), (-2, -34, 4.4)): tronco(x, z, h)
def revest(cx, y0, y1, w, parte, capa):
    K.parte, K.capa = parte, capa
    for sx in (-1, 1):
        for z in np.arange(-.12, -8.8, -1.15): K.en(cx + sx * (w + .02), 0, z); K.caja("tabla", (0, (y0 + y1) / 2 + .1, 0), (.11, y1 - y0 + .3, .12), -sx * .09)
        for y in np.arange(y0 + .2, y1, .30): K.en(cx + sx * (w + .07 + (y - y0) * .09), y, -4.45); K.caja("tabla", (0, 0, 0), (.05, .24, 8.7))
    K.en(cx, y0 + .06, 0); [K.caja("tablah", (0, 0, z), (w * 1.7, .045, .15)) for z in np.arange(-.1, -8.8, -.22)]
revest(X1, -2.15, -.15, .78, "primera-linea", 2); revest(X3, -2.05, -.1, .60, "segunda-linea", 3); K.parte = "primera-linea"; K.capa = 2; K.en(X1 - .92, -1.60, -4.4); K.caja("tabla", (0, 0, 0), (.52, .06, 8.8))
def saco(sem): q = np.random.default_rng(sem); fn = lambda p: smax((np.abs(p[:, 0] / .31) ** 2.8 + np.abs((p[:, 1] - .10) / .115) ** 2.4 + np.abs(p[:, 2] / .185) ** 2.6 - 1) * .095, -(p[:, 1]), .02) + .010 * fbm(p + sem, 6); return mesh(fn, (-.38, -.03, -.25), (.38, .28, .25), .024)
SA = []
for i in range(4): V, T, _ = saco(i); o = L.malla(f"saco{i}", V, T, L.mats["saco"], "parapeto", 2); o.location = B((0, -40, 0)); SA.append(o)
for cx, capa, filas in ((X1 - 1.42, 2, 4), (X3 - 1.36, 3, 3)):
    for z in np.arange(-.2, -8.8, -.56):
        for k in range(filas):
            for q in range(2 if k < filas - 1 else 1): L.copia(SA[r.integers(4)], (cx + q * .40 - .14 + r.normal(0, .02), (.34 if capa == 2 else .20) + k * .185, z + (k % 2) * .26), math.pi / 2 + r.normal(0, .1), r.uniform(.95, 1.08), "parapeto" if capa == 2 else "segunda-linea", capa)
K.parte, K.capa = "alambre", 2
for x0 in (-7.0, -8.7):
    for z in np.arange(-.6, -9, -2.1):
        K.en(x0, .1, z); K.cil("tabla", (-.5, -.2, 0), (.45, 1.15, 0), .045, n=6); K.cil("tabla", (.5, -.2, 0), (-.45, 1.15, 0), .045, n=6)
        for _ in range(6):
            a = np.array([r.uniform(-.45, .45), r.uniform(.1, 1.1), 0]); b = np.array([r.uniform(-.45, .45), r.uniform(.1, 1.1), -2.1]); m_ = (a + b) / 2 - (0, .14, 0); [K.cil("alambre", p_, q_, .012, n=4) for p_, q_ in ((a, m_), (m_, b))]
            for t in np.linspace(.1, .9, 6): c = a * (1 - t) + b * t - (0, .10, 0); K.cil("alambre", c + (-.05, -.05, 0), c + (.05, .05, 0), .008, n=3); K.cil("alambre", c + (.05, -.05, 0), c + (-.05, .05, 0), .008, n=3)
K.parte = "escalera"; K.en(X1 - .55, -2.1, -1.55, 0); [K.cil("tabla", (.50 - y * .36, y, zz), (.50 - (y + .25) * .36, y + .25, zz), .03, n=6) for zz in (-.22, .22) for y in np.arange(0, 2.7, .25)]; [K.cil("tablah", (.50 - y * .36, y, -.24), (.50 - y * .36, y, .24), .024, n=6) for y in np.arange(.3, 2.7, .3)]
# refugio: puntales, literas, mesa, lámpara y escalones
K.parte, K.capa = "refugio", 3; K.en(1.55, -5.15, 0); [K.caja("tabla", (x, 1.0, z), (.16, 2.0, .16)) for x in (-2.0, -.7, .7, 2.0) for z in (-.18, -2.4)]; [K.caja("tablah", (0, 1.98, z), (4.3, .16, .18)) for z in (-.18, -1.2, -2.4)]; [K.caja("tablah", (0, 2.08, -1.3), (4.3, .05, 2.6))]; K.caja("tablah", (0, .03, -1.3), (4.25, .06, 2.6)); [K.caja("tablah", (0, .25 + i * .27, -2.55), (4.2, .24, .05)) for i in range(7)]
for y in (.42, 1.22): K.caja("tabla", (1.15, y, -1.95), (1.75, .08, .85)); K.caja("manta", (1.15, y + .09, -1.95), (1.65, .12, .80)); K.caja("hueso", (1.80, y + .19, -1.95), (.32, .12, .5))
K.caja("tablah", (-.55, .74, -1.5), (1.0, .06, .65)); [K.caja("tabla", (-.55 + a, .37, -1.5 + b), (.07, .74, .07)) for a in (-.43, .43) for b in (-.26, .26)]; K.caja("hueso", (-.7, .785, -1.45), (.30, .01, .22), .0); K.cil("hierro", (-.25, .77, -1.5), (-.25, .85, -1.5), .06, n=10); K.cil("luzl", (-.25, .85, -1.5), (-.25, 1.0, -1.5), .045, .03, 10); L.luz("POINT", (1.30, -4.05, -1.2), (0, 0, 0), 46, (1, .74, .42), .06, capa=3); L.luz("POINT", (2.6, -3.5, -.8), (0, 0, 0), 14, (1, .80, .52), .2, capa=3)
for i in range(11): K.en(X1 + .62 + i * .285, -2.28 - i * .285, -.52); K.caja("tablah", (0, 0, 0), (.30, .06, .95))
K.fin(.004)
U = dict(saco="#6b6242", pantalon="#645b3e", sombrero="#565438", zapato="#3a2718", correa="#8a7647"); G = []
for x, y, z, g, k in ((X1 - .78, -1.57, -.75, -1.45, dict(pose="vigia", semilla=1)), (X1 + .10, -2.08, -.45, 1.9, dict(pose="fusil", semilla=2)), (X1 - .05, -2.08, -3.4, .4, dict(pose="pie", semilla=8)), (.75, -5.1, -1.05, 1.2, dict(pose="sentado", semilla=4)), (1.75, -5.1, -.65, -1.2, dict(pose="charla", semilla=5)), (X3 + .05, -1.98, -.7, -1.2, dict(pose="pie", semilla=3)), (X3 - .05, -1.98, -3.6, -.4, dict(pose="fusil", semilla=6)), (4.2, -1.75, -3.35, 1.5, dict(pose="camina", semilla=9)), (6.1, -1.75, -2.8, 1.6, dict(pose="camina", semilla=7))): G.append((x, z, g, dict(tipo="guerrera", sombrero="brodie", barro=.6, y=y, col=U, paso=.010, tris=22000, **k)))
gente(L, G, "soldados", 4)
K.parte, K.capa = "comunicacion", 3; 
for x in np.arange(X1 + 1.0, X3 - .9, .62): qz = -3.1 + .9 * math.sin(x * 1.15); [(K.en(x, -1.02, qz + s_ * .56, -math.atan(.9 * 1.15 * math.cos(x * 1.15))), K.caja("tablah", (0, 0, 0), (.72, 1.7, .05))) for s_ in (-1, 1)]; K.en(x, -1.74, qz); K.caja("tablah", (0, 0, 0), (.16, .04, .8)); K.en(x + .3, -1.74, qz + .1); K.caja("tablah", (0, 0, 0), (.16, .04, .8))
K.fin(.003)
L.camara((1.6, 5.4, 19.5), (1.2, -2.45, -1.2), lente=38); W, H = L.px, round(L.px * L.h / L.w)
sky = cielo_pintado(W, H, (150, 162, 172), (228, 218, 196), [(.2, .08, .4, 60), (.7, .08, .4, 60)], 61, horizonte=.35)
termina(L, 5, sky, niebla=((.5, .20), .9, .07, 120, (218, 212, 196)), tinta=.42)
