"""Una trinchera del frente occidental hacia 1916, vista desde dentro. Reconstrucción: cansancio y barro, sin combate."""
from ciudad import *
L = Lamina("trench-1916", 1500, 900, 1600, spp=28, exposicion=.70); K = Kit(L); materiales(L); r = np.random.default_rng(1916)
L.cielo((.74, .76, .78), 1.05); L.luz("SUN", (-5, 7, -2), (0, 0, 0), 2.0, (1, .92, .80), .10); L.luz("AREA", (0, 5, 5), (0, 1, -4), 620, (1, .96, .9), 4)
L.mat("barro", "#5d4630", rug=.72, var=.42, varf=1.1, bump=.9, bf=7, bd=9, mancha=("#3b2c1f", .42, .8), brillo=.35); L.mat("saco", "#a08d66", rug=.96, var=.22, varf=2.6, bump=.6, bf=46, mancha=("#5d4a31", .36, 1.4)); L.mat("tabla", "#75624b", rug=.88, var=.40, varf=1.6, onda=("Y", 15, .30), bump=.6, bf=34, mancha=("#3f3122", .42, 1.3)); L.mat("tablaz", "#6b5842", rug=.88, var=.50, varf=1.3, onda=("Z", 15, .30), bump=.6, bf=34, mancha=("#3a2c1e", .46, 1.1)); L.mat("tablah", "#6e5c47", rug=.80, var=.35, varf=2.5, onda=("Y", 17, .28), bump=.6, bf=34, mancha=("#33271b", .52, 1.0)); L.mat("agua", "#4a4236", rug=.04, brillo=.8); L.mat("acero", "#5c5f58", rug=.45, metal=.8); L.mat("alambre", "#4a4440", rug=.6, metal=.7)
eje = lambda z: .55 * np.sin((z - 3) * .16) + np.where(z < -14, (z + 14) * -.10, 0)
def suelo_y(p):
    x, z = p[:, 0] - eje(p[:, 2]), p[:, 2]; w = 1.34 + .10 * noise(np.stack([z * .5, z * 0, x * 0], -1).astype(F), 1.0); t = sst(w - .22, w + .24, np.abs(x)); y = -.02 + t * 2.12 + .22 * sst(1.3, 2.6, np.abs(x)) * sst(5, 2.4, np.abs(x)) + .05 * fbm(p, 1.6) + .55 * t * fbm(p * v(1, 0, 1), .33, 4) * sst(1.4, 5, np.abs(x)); y += np.where((x < -.52) & (z < 1.5) & (z > -30), .34 * sst(-.54, -.64, x) * (1 - t), 0); return y - .50 * np.exp(-(((x - 5.5) ** 2 + (z + 11) ** 2) / 3.0)) - .6 * np.exp(-(((x + 6) ** 2 + (z + 17) ** 2) / 4.5))
def terreno(p): return (p[:, 1] - suelo_y(p)) * .62 - .030 * fbm(p, 4.5, 3) - .012 * noise(p, 17)
V, T, N = mesh(terreno, (-4.2, -.4, -13), (4.2, 3.4, 5.4), .052); L.malla("zanja", V, T, L.mats["barro"], "pared", 1)
V, T, N = mesh(terreno, (-6, -.5, -46), (6, 3.6, -12.9), .115); L.malla("zanja2", V, T, L.mats["barro"], "pared", 1)
# tierra de nadie, hasta el horizonte, con cráteres y troncos
n = 220; X, Z = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, n)); X = np.sign(X) * np.abs(X) ** 1.5 * 110; Z = 6 - Z ** 1.8 * 190; Q = np.stack([X, X * 0, Z], -1).reshape(-1, 3).astype(F); Y = 2.0 + .55 * fbm(Q, .10, 5) + .30 * fbm(Q, .5, 4); cr = r.uniform((-60, -120), (60, -8), (70, 2))
for cx, cz in cr: R = r.uniform(1.4, 4.2); d = np.hypot(Q[:, 0] - cx, Q[:, 2] - cz) / R; Y += .30 * R * .5 * (np.exp(-((d - 1) / .28) ** 2) * .6 - np.exp(-(d / .62) ** 2) * 1.1)
xx = np.abs(Q[:, 0] - eje(Q[:, 2])); Y = np.where(xx < 3.4, Y - 4 * sst(3.4, 2.6, xx) * (Q[:, 2] > -46), Y); Q[:, 1] = Y; L.malla("campo", Q, [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)], L.mats["barro"], "tierra-de-nadie", 0)
def tronco(x, z, h): b = v(x, 1.7, z); q = [b, b + v(r.normal(0, .12), h * .5, 0), b + v(r.normal(0, .3), h, 0)]; f = lambda p: np.minimum(tube(p, q, [.17, .12, .05], .05), np.minimum(cap(p, q[1], q[1] + v(r1, h * .28, .1), .05, .015), cap(p, (q[1] + q[2]) / 2, (q[1] + q[2]) / 2 + v(-r2, h * .16, 0), .035, .01))) + .02 * noise(p, 9); r1, r2 = r.uniform(.3, .9), r.uniform(.2, .7); V, T, _ = mesh(f, (x - 1.3, 1.6, z - .5), (x + 1.3, 2.2 + h, z + .5), .055); L.malla("tronco", V, T, L.mats["tabla"], "tierra-de-nadie", 0)
for x, z, h in ((-9, -30, 4.2), (-15, -48, 5.5), (10, -36, 4.8), (17, -60, 6), (5.5, -55, 4), (-4.6, -62, 4.6), (26, -52, 5.2), (-27, -58, 5)): tronco(x, z, h)
# revestimiento: puntales y tablones irregulares
K.parte, K.capa = "pared", 1
for z in np.arange(4.4, -34, -1.05):
    for sx in (-1, 1):
        if sx > 0 and -6.4 < z < -3.4: continue
        x = float(eje(np.float64(z))) + sx * 1.10; K.en(x, 0, z + r.uniform(-.1, .1), r.uniform(-.1, .1)); K.caja("tabla", (sx * .06, 1.05, 0), (.11, r.uniform(2.3, 2.95), .13), sx * -r.uniform(.05, .13))
    for sx in (-1, 1):
        if sx > 0 and -6.4 < z < -3.4: continue
        for k, y in enumerate(np.arange(.30, 1.75, .25)):
            if r.random() < .12: continue
            x0, x1 = float(eje(np.float64(z))), float(eje(np.float64(z - 1.05))); K.en((x0 + x1) / 2 + sx * (1.13 + .055 * y), y + r.normal(0, .015), z - .52, math.atan2(x1 - x0, -1.05) + math.pi); K.caja("tablaz", (0, 0, 0), (.045, .21, 1.12), r.normal(0, .02))
# sacos de arena
def saco(sem):
    q = np.random.default_rng(sem); s1, s2 = q.uniform(-.03, .03, 2); f = lambda p: smax((np.abs(p[:, 0] / .31) ** 2.8 + np.abs((p[:, 1] - .10 - .02 * np.cos(p[:, 0] * 9)) / .115) ** 2.4 + np.abs(p[:, 2] / .185) ** 2.6 - 1) * .095, -(p[:, 1]), .02) + .010 * fbm(p + sem, 6) + .007 * np.sin(p[:, 0] * 38 + 9 * p[:, 2] + 3 * noise(p, 7)) * sst(.16, .30, np.abs(p[:, 0]))
    return mesh(f, (-.38, -.03, -.25), (.38, .28, .25), .018)
SA = []
for i in range(5): V, T, _ = saco(i); o = L.malla(f"saco{i}", V, T, L.mats["saco"], "sacos", 2); o.location = B((0, -20, 0)); SA.append(o)
for sx in (-1, 1):
    for z in np.arange(4.6, -30, -.56):
        for f in range(3 if sx < 0 else 2 + (z < -7)):
            for q in range(2 if f < 2 else 1):
                if r.random() < .05: continue
                x = float(eje(np.float64(z))) + sx * (1.52 + q * .40 + f * .06); L.copia(SA[r.integers(5)], (x + r.normal(0, .03), 1.94 + f * .185 + r.normal(0, .012), z + (f % 2) * .26 + r.normal(0, .03)), math.pi / 2 + r.normal(0, .12), r.uniform(.94, 1.10))
# alambre de púas
K.parte, K.capa = "alambre", 3
for sx, d in ((-1, 4.6), (1, 5.0), (-1, 8.2), (1, 9.0)):
    for z in np.arange(1, -44, -3.4):
        x = sx * d + r.normal(0, .3); K.en(x, 2.1, z, r.uniform(0, 3)); K.cil("tabla", (-.5, -.2, 0), (.45, 1.15, 0), .045, n=6); K.cil("tabla", (.5, -.2, 0), (-.45, 1.15, 0), .045, n=6)
        for _ in range(5):
            y0, y1 = r.uniform(.1, 1.1, 2); a = np.array([r.uniform(-.4, .4), y0, 0]); b = np.array([r.uniform(-.4, .4), y1, -3.4]); m_ = (a + b) / 2 - (0, r.uniform(.05, .3), 0); K.en(x, 2.1, z); [K.cil("alambre", p_, q_, .010, n=4) for p_, q_ in ((a, m_), (m_, b))]
            for t in np.linspace(.08, .92, 9): c = (a * (1 - t) + b * t) - (0, .22 * 4 * t * (1 - t) * .5, 0); K.cil("alambre", c + (-.045, -.045, 0), c + (.045, .045, 0), .006, n=3); K.cil("alambre", c + (.045, -.045, 0), c + (-.045, .045, 0), .006, n=3)
# piso de tablas, refugio, escalón y escalera
K.parte, K.capa = "tablas", 4
for z in np.arange(4.6, -30, -.17):
    if r.random() < .07: continue
    K.en(float(eje(np.float64(z))) + .14, .075 + r.normal(0, .010), z, r.normal(0, .05)); K.caja("tablah", (0, 0, 0), (.92 + r.normal(0, .05), .035, .125), r.normal(0, .02))
for sx in (-.3, .3): [(K.en(float(eje(np.float64(z))) + .14 + sx, .03, z), K.caja("tabla", (0, 0, 0), (.07, .06, 1.05))) for z in np.arange(4, -30, -1.0)]
K.parte = "refugio"; xr = float(eje(np.float64(-4.9))) + 1.12; K.en(xr, 0, -4.9, -math.pi / 2); K.caja("oscuro", (0, .95, -.75), (1.5, 1.9, .1)); [K.caja("tabla", (q, .95, 0), (.17, 1.95, .2)) for q in (-.83, .83)]; K.caja("tablah", (0, 1.90, .02), (2.1, .20, .26)); [K.caja("tablah", (0, 1.99 + i * .05, -.3 - i * .1), (2.2, .06, .22)) for i in range(3)]; [K.caja("tabla", (q, .95, -.38), (.05, 1.9, .72)) for q in (-.74, .74)]
K.parte = "escalera"; K.en(float(eje(np.float64(-1.3))) + .95, 0, -1.3, -math.pi / 2); [K.cil("tabla", (q, .05, .42), (q, 2.65, -.18), .034, n=8) for q in (-.24, .24)]; [K.cil("tablah", (-.26, y, .42 - (y - .05) * .231), (.26, y, .42 - (y - .05) * .231), .022, n=7) for y in np.arange(.35, 2.6, .30)]
K.parte = "escalon"; [(K.en(float(eje(np.float64(z))) - .84, .36, z, 0), K.caja("tabla", (r.normal(0, .02), 0, 0), (.50, .05, 1.2))) for z in np.arange(1, -28, -1.25)]
K.fin(.004)
suelo(L, "agua", -1.0, 1.0, 5, -30, .028, "barro", 1)
# fusiles, palas y objetos del día a día
def fusil(p, q, cap_=5, parte="fusiles"):
    p, q = np.array(p, float), np.array(q, float); u = (q - p) / np.linalg.norm(q - p); K.parte, K.capa = parte, cap_; K.en(0, 0, 0); pt = lambda t, dy=0: p + u * t + np.array([0, dy, 0]); K.cil("madera", pt(0, -.035), pt(.36, -.01), .042, .026, 8); K.cil("madera", pt(.34), pt(.98), .026, .021, 8); K.cil("acero", pt(.36, .018), pt(1.14, .018), .012, n=8); K.cil("acero", pt(.36, .03), pt(.52, .03), .018, n=8); K.cil("acero", pt(.44, .03), pt(.44, .03) + np.array([.06, -.03, .03]), .007, n=6)
for i, z in enumerate((-1.9, -2.15, -7.4, -7.7)): e = float(eje(np.float64(z))); fusil((e + .82, .10, z + .1), (e + 1.08, 1.25, z))
K.parte = "fusiles"; K.fin(.003); K.parte, K.capa = "tablas", 4
for x, z, a in ((-.62, 1.6, .28), (.90, 1.0, -.22)): K.en(x, 0, z); K.cil("madera", (0, .12, 0), (a * 2.2, 1.15, -.25), .020, n=8); K.caja("acero", (0, .10, .02), (.21, .28, .03), -a)
K.en(.55, .10, 2.1); K.cil("acero", (0, 0, 0), (0, .10, 0), .05, .055, 16); K.en(-.55, .42, -.4, .4); K.caja("tablah", (0, .12, 0), (.46, .24, .30)); K.fin(.004)
# soldados: uniforme caqui, casco Brodie, polainas
U = dict(saco="#665d3f", pantalon="#5f5639", sombrero="#55533a", zapato="#3a2718", correa="#8a7647"); GU = dict(saco="#5b6455", pantalon="#555c4c", sombrero="#4b4f43", zapato="#33241a", correa="#6b5b3e"); G = []
S = [(-.66, 2.15, 1.05, .0, dict(pose="sentado", semilla=6)), (.50, .35, -.75, .06, dict(pose="fusil", semilla=2)), (-.70, -1.7, -1.75, .38, dict(pose="vigia", semilla=1)), (.34, -3.3, .5, .05, dict(pose="pie", semilla=8)), (-.62, -5.6, 1.2, .0, dict(pose="sentado", semilla=4)), (.35, -8.2, .1, .05, dict(pose="fusil", semilla=9)), (-.1, -12, .2, .05, dict(pose="camina", semilla=3))]
for i, (x, z, g, y, k) in enumerate(S): e = float(eje(np.float64(z))); G.append((e + x, z, g, dict(tipo="guerrera", sombrero="brodie", barro=1.0, y=y, col=U if i % 3 else GU, paso=.0075 if i < 4 else .012, tris=70000 if i < 4 else 14000, **k)))
gente(L, G, "soldados", 5)
e = float(eje(np.float64(2.15))); fusil((e - .62, .62, 2.52), (e + .30, 1.05, 2.72)); e = float(eje(np.float64(.35))); fusil((e + .30, 1.10, .62), (e - .28, 1.38, 1.15)); K.parte, K.capa = "periscopio", 5; e = float(eje(np.float64(-1.7))); K.en(e - .98, 0, -1.72); K.caja("tabla", (0, 2.05, 0), (.12, 1.15, .12)); K.caja("oscuro", (.0, 2.55, .065), (.08, .09, .01)); K.fin(.003)
L.camara((.16, 2.62, 5.2), (-.02, 1.42, -4.6), lente=25); W, H = L.px, round(L.px * L.h / L.w)
sky = cielo_pintado(W, H, (168, 170, 170), (226, 218, 200), [(.2, .12, .5, 60), (.7, .10, .5, 70), (.45, .20, .5, 50)], 41, claro=(236, 230, 218), oscuro=(178, 174, 170)); a, b = zona(L, (-12, 2, -110)), zona(L, (22, 2, -120))
h1 = humo(W, H, [a, (a[0] + .02, a[1] - .12), (a[0] + .10, a[1] - .32)], [.01, .035, .08], 50, 42, (190, 184, 174), (118, 112, 108), dens=.5); h2 = humo(W, H, [b, (b[0] + .02, b[1] - .10), (b[0] + .08, b[1] - .28)], [.01, .03, .06], 50, 43, (190, 184, 174), (118, 112, 108), dens=.5)
termina(L, 6, sky, [(0, h1), (0, h2)], niebla=(zona(L, (0, 2.0, -60)), .8, .055, 150, (214, 208, 194), ('tierra-de-nadie', 'alambre')), tono=((46, 42, 40), (244, 232, 206)), tinta=.42)
