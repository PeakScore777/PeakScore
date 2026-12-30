"""La Plaza de Bolívar de Bogotá, 9 de abril de 1948: catedral a la izquierda, Capitolio al fondo a la derecha, cerros orientales detrás. Reconstrucción."""
from ciudad import *
L = Lamina("bogota-1948", 1500, 900, 1500, spp=26, exposicion=.45); K = Kit(L); materiales(L); L.mat("riel", "#8a8f94", rug=.25, metal=.9); adoquin(L, "losa", "#9c9280", "#5a5245", 2.6, .6); L.mat("bronce", "#4d5a4c", rug=.5, metal=.6)
L.cielo((.62, .68, .78), .65); L.luz("SUN", (4, 8, 9), (0, 0, 0), 3.4, (1, .88, .70), .02); r = np.random.default_rng(9)
suelo(L, "losa", -90, 90, 40, -70, 0, "plaza", 1); L.mat("suelo0", "#a39a86", rug=1, var=.2, varf=.3); suelo(L, "suelo0", -400, 400, 60, -300, -.05, "ciudad", 0)
alt = cerros(L, -190, 760, 175, 21, "#3c5040", "cerros", 0); K.parte, K.capa = "cerros", 0
xm = 38; K.caja("dintel", (xm, alt(xm) + 1.2, -412), (9, 6, 5)); K.torno("dintel", (xm - 2.5, alt(xm) + 3.6, -412), [(1.4, 0), (1.4, 5), (0, 8)], 8)
K.parte = "ciudad"
for i in range(80): x = r.uniform(-190, 190); z = -r.uniform(92, 165); K.en(x, 0, z, r.uniform(-.2, .2)); h = r.uniform(6, 13) + (-z - 92) * .10; K.caja(str(r.choice(["crema", "hueso", "ocre", "rosa", "gris"])), (0, h / 2, 0), (r.uniform(9, 16), h, 9)); K.cara("teja", [(-8, h, 5), (8, h, 5), (8, h + 2.4, 0), (-8, h + 2.4, 0), (-8, h, -5), (8, h, -5)], [(0, 1, 2, 3), (3, 2, 5, 4)]); [K.caja("oscuro", (q, h * .62, 4.6), (1.0, 1.7, .1)) for q in (-3.2, 0, 3.2)]
# ── Catedral Primada: dos torres, cuerpo de tres calles con pilastras, frontón y cúpulas ──
K.parte, K.capa = "catedral", 1; K.en(-27, 0, -44, .50)
hu = [(-8.2, .6, 2.6, 4.8, True), (0, .6, 3.6, 5.8, True), (8.2, .6, 2.6, 4.8, True)]; [vano(K, *h[:5]) for h in hu]; pano(K, "piedra", -14, 14, 0, 11.2, hu)
h2 = [(-8.2, 12.8, 1.7, 2.6, True), (0, 12.7, 2.4, 3.0, True), (8.2, 12.8, 1.7, 2.6, True)]; [vano(K, *h[:5]) for h in h2]; pano(K, "piedra", -14, 14, 11.2, 18.4, h2); cornisa(K, -14, 14, 10.8, g=1.5); cornisa(K, -14, 14, 18.0, g=1.6)
for x in (-13.2, -11.6, -5.2, -3.4, 3.4, 5.2, 11.6, 13.2):
    for y0, h in ((.8, 9.7), (12.2, 5.6)): K.torno("dintel", (x, y0, .25), [(.62, 0), (.62, .35), (.48, .5), (.46, h * .5), (.40, h - .5), (.60, h - .35), (.62, h)], 16)
K.cara("piedra", [(-8, 19, .3), (8, 19, .3), (0, 22.4, .3)], [(0, 1, 2)]); K.caja("dintel", (-4, 20.8, .4), (8.8, .5, .7), .40); K.caja("dintel", (4, 20.8, .4), (8.8, .5, .7), -.40); K.caja("piedra", (0, 9.4, -17.6), (28, 18.8, 34)); K.cil("dintel", (0, 22.4, .2), (0, 25.4, .2), .12, n=6); K.caja("dintel", (0, 24.6, .2), (1.2, .2, .2))
for sx in (-1, 1):
    x = sx * 11; K.caja("piedra", (x, 21.4, -3), (6.2, 5.4, 6.2)); cornisa(K, x - 3.1, x + 3.1, 23.6, g=1.0); K.caja("piedra", (x, 26.6, -3), (5.0, 5.2, 5.0)); K.caja("oscuro", (x, 26.4, -.46), (1.5, 3.0, .1)); K.caja("oscuro", (x + 2.54, 26.4, -3), (.1, 3.0, 1.5)); K.caja("dintel", (x, 29.4, -3), (5.8, .5, 5.8))
    for a in (-2.2, 2.2): K.torno("dintel", (x + a, 24.4, -.3), [(.3, 0), (.26, 4.2), (.38, 4.5)], 10)
    K.torno("dintel", (x, 29.6, -3), [(2.5, 0), (2.5, 1.2), (2.6, 1.3), (2.35, 2.6), (1.7, 3.9), (.7, 4.7), (.6, 5.6), (.75, 5.7), (.35, 6.6), (.06, 7.4), (.06, 9)], 24)
# ── casas y edificios de los lados ──
K.parte, K.capa = "edificios", 1
for i, (x, z, a, w, al, c) in enumerate(((-47, -20, 1.25, 17, [5, 4.2, 4], "ocre"), (-52, -2, 1.45, 17, [5, 4.2], "crema"), (-4.5, -58, .06, 12, [5, 4.2, 4, 3.9], "crema"), (6.8, -58, .02, 10, [5.4, 4.2, 4], "rosa"))): K.en(x, 0, z, a); fachada(K, w, al, c, sem=40 + i, paso=2.7)
# ── Capitolio Nacional: piedra, columnata y ático ──
K.parte = "capitolio"; K.en(41, 0, -40, -.46); K.caja("piedra", (0, 1.0, -9), (60, 2.0, 20))
for i in range(9): K.caja("dintel", (0, .11 + i * .22, 3.6 - i * .36), (22, .22, 3.6))
for sx in (-1, 1): hu = [(sx * 20 + q, 2.6, 2.0, 5.2, False) for q in (-6.6, -2.2, 2.2, 6.6)]; [vano(K, *h[:5]) for h in hu]; pano(K, "piedra", sx * 20 - 9.4, sx * 20 + 9.4, 2, 12.2, hu); [K.caja("dintel", (sx * 20 + q, 7.0, .12), (.9, 10, .3)) for q in (-9, -4.4, 0, 4.4, 9)]
K.caja("oscuro", (0, 7, -7), (21, 10.2, .3)); [K.caja("piedra", (q, 7, -6.6), (1.3, 10, .8)) for q in (-9.5, -5.2, -1.7, 1.7, 5.2, 9.5)]
for x in np.linspace(-9.8, 9.8, 8): [K.torno("dintel", (x, 2, z), [(.78, 0), (.78, .4), (.60, .6), (.58, 5), (.50, 9.2), (.66, 9.4), (.82, 9.8), (.82, 10.1)], 18) for z in (-.6, -3.4)]
K.caja("piedra", (0, 13.0, -9), (60, 1.8, 18)); cornisa(K, -30, 30, 13.4, g=1.9); K.caja("piedra", (0, 15.9, -8.6), (58, 2.2, 16)); K.caja("dintel", (0, 17.1, -8.6), (59, .35, 17)); K.caja("piedra", (0, 7, -14.6), (58, 10, 9))
K.cil("hierro", (0, 17, -2), (0, 26, -2), .08, n=6); L.mat("amarillo", "#e2b62f", rug=.9); L.mat("azulb", "#28448c", rug=.9); L.mat("rojob", "#b02a2a", rug=.9)
for y, h, m in ((25.0, 1.4, "amarillo"), (24.0, .7, "azulb"), (23.3, .7, "rojob")): K.caja(m, (1.9, y, -2), (3.6, h, .05), .05)
# ── estatua del Libertador en el centro, sin rasgos inventados ──
K.parte = "estatua"; K.en(6, 0, -17); [K.caja("dintel", (0, .2 + i * .4, 0), (5.2 - i * 1.0, .4, 5.2 - i * 1.0)) for i in range(4)]; K.caja("dintel", (0, 3.0, 0), (1.5, 3.0, 1.5)); K.caja("dintel", (0, 4.55, 0), (1.9, .3, 1.9)); K.parte = "estatua"
K.fin(); V, T, C, _ = figura(tipo="abrigo", pose="pie", semilla=3, sombrero="", cara=False, tris=9000); L.malla("libertador", V * 1.55 + v(6, 4.7, -17), T, L.mats["bronce"], "estatua", 1)
K.parte, K.capa = "tranvia", 2; K.en(-9.5, .05, -9, 1.12); tranvia(K, L); K.en(-9.5, .02, -9, 1.12); rieles(K, 0, 44, -40); K.en(21, .05, -27, 1.30); tranvia(K, L); K.fin()
for p, e in (((-9, 4, -9), 500), ((-3, 9, -52), 5200), ((22, 4, -26), 700)): L.luz("POINT", p, (0, 0, 0), e, (1, .42, .12), 1.0, capa=4)
G = []
for x, z, g, k in ((-6.2, 11.5, 2.7, dict(tipo="ruana", pose="pie", semilla=1, sombrero="fieltro", col=dict(saco="#5e3b2c", sombrero="#46392a"))), (-4.9, 11.0, 3.3, dict(tipo="abrigo", pose="pie", semilla=2, sombrero="fieltro", col=dict(saco="#24232a"))), (5.4, 10.5, 2.9, dict(tipo="traje", pose="brazo", semilla=5, sombrero="fieltro", col=dict(saco="#6b5a45", pantalon="#463b30"))), (6.8, 11.2, 3.5, dict(tipo="vestido40", mujer=True, pose="pie", semilla=4, sombrero="", col=dict(falda="#6d2f35"))), (1.2, 7.0, 3.0, dict(tipo="traje", pose="corre", semilla=0, sombrero="gorra", col=dict(saco="#3b4048")))): G.append((x, z, g, {**k, "paso": .0085, "tris": 24000}))
for i in range(520):
    x, z = r.normal(6, 17), -r.uniform(-4, 34)
    if (abs(x + 9.5) < 4.5 and abs(z + 9) < 4) or (abs(x - 21) < 5 and abs(z + 27) < 3) or (abs(x - 6) < 3 and abs(z + 17) < 3) or x < -26 + z * -.2 and z < -24: continue
    G.append((x, z, r.choice([2.6, 3.1, 3.6, r.uniform(-3, 3)]), vecino(r, z > -3, ("pie", "camina", "brazo", "brazos", "corre"))))
gente(L, G, "multitud", 3)
L.camara((0, 8.6, 27), (1.2, 7.6, -30), lente=25); W, H = L.px, round(L.px * L.h / L.w)
a, b, c = zona(L, (-3, 14, -56)), zona(L, (-9.5, 3.4, -9)), zona(L, (21, 3.4, -27)); sky = cielo_pintado(W, H, (112, 130, 150), (232, 216, 188), [(.22, .13, .36, 60), (.72, .10, .40, 70), (.92, .24, .24, 40)], 6)
h1 = humo(W, H, [a, (a[0] + .02, a[1] - .16), (a[0] + .08, .05), (a[0] + .20, -.12)], [.03, .07, .13, .20], 110, 17, (190, 168, 148), (58, 50, 50)); h2 = humo(W, H, [b, (b[0] + .02, b[1] - .14), (b[0] + .07, b[1] - .32)], [.02, .045, .07], 46, 18, (200, 178, 156), (66, 56, 54), dens=.55); h3 = humo(W, H, [c, (c[0] + .02, c[1] - .12), (c[0] + .06, c[1] - .26)], [.015, .035, .055], 40, 19, (200, 178, 156), (66, 56, 54), dens=.55)
fu = fuego(W, H, [(a[0], a[1] + .05, .030, .10), (a[0] - .03, a[1] + .06, .020, .07), (a[0] + .03, a[1] + .06, .022, .08), (b[0], b[1] + .015, .030, .09), (b[0] + .035, b[1] + .02, .020, .06), (c[0], c[1] + .012, .020, .06)], 11)
termina(L, 5, sky, [(4, h1)], [(4, h2), (4, h3)], [(4, fu)], niebla=((.5, .30), .9, .14, 70, (196, 206, 210)), tinta=.30)
