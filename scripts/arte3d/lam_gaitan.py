"""Gaitán ante la multitud, desde detrás del balcón. Se le ve de espaldas: no se inventa su rostro. Reconstrucción."""
from ciudad import *
L = Lamina("gaitan-1948", 1500, 900, 1500, spp=26, exposicion=.5); K = Kit(L); materiales(L); adoquin(L); L.mat("cromo", "#c9ccd0", rug=.2, metal=1); L.mat("negro", "#17171a", rug=.4)
L.cielo((.64, .70, .80), .7); L.luz("SUN", (6, 8, 3), (0, 0, 0), 3.4, (1, .88, .70), .02); r = np.random.default_rng(46)
suelo(L, "adoquin", -60, 60, 10, -120, 0, "calle", 0); cerros(L, -150, 620, 74, 5, "#3c5040", "cerros", 0); K.parte = "calle"
col = ["crema", "hueso", "ocre", "verdoso", "rosa", "gris", "azulado", "ladrillo"]
for sx in (-1, 1):
    z = 4; i = 0
    while z > -78: w = r.uniform(9, 14); al = [r.uniform(4.3, 5.0)] + [r.uniform(3.7, 4.3) for _ in range(int(r.choice([1, 2, 2, 3])))]; K.en(sx * (15 + .05 * -z), 0, z - w / 2, math.pi / 2 if sx < 0 else -math.pi / 2); fachada(K, w, al, col[(i * 3 + (sx > 0) * 2) % 8], sem=700 + i * 7 + sx, paso=2.6); z -= w + .02; i += 1
for i, x in enumerate((-13, -1, 11)): K.en(x, 0, -80, 0); fachada(K, 11.8, [5, 4.2, 4, 3.8][: 3 + i % 2], col[(i * 2 + 1) % 8], sem=760 + i, paso=2.6)
K.fin(); G = []
for i in range(900):
    x, z = r.uniform(-14, 14), -r.uniform(1.5, 72)
    G.append((x, z, r.normal(0, .22), vecino(r, z > -15, ("pie", "pie", "brazo", "brazos", "charla"))))
gente(L, G, "multitud", 1, medias=34, lejanas=30)
K.parte, K.capa = "pancartas", 1; L.mat("tela", "#efe6d2", rug=.95, var=.08); L.mat("rojo", "#a32b28", rug=.95, var=.1)
for x, z, a, m in ((-7, -14, .1, "tela"), (5, -19, -.1, "rojo"), (-3, -30, .05, "rojo"), (8.5, -34, -.05, "tela"), (0, -44, 0, "tela")): K.en(x, 0, z, a); [K.cil("madera", (q, 1.2, 0), (q, 3.6, 0), .035, n=6) for q in (-1.5, 1.5)]; K.caja(m, (0, 3.1, 0), (3.2, .9, .04))
# el balcón, el orador y el micrófono
K.parte, K.capa = "balcon", 2; B0 = 5.2; K.en(0, B0, 6.2, 0); K.caja("dintel", (0, -.12, .8), (9, .24, 3.2)); K.caja("madera", (0, 1.06, -.72), (9, .12, .20))
for q in np.arange(-4.4, 4.5, .24): K.torno("dintel", (q, .06, -.72), [(.045, 0), (.085, .14), (.045, .40), (.075, .62), (.045, .92)], 10)
K.caja("dintel", (0, .04, -.72), (9, .10, .28)); K.fin()
V, T, C, J = figura(tipo="traje", pose="discurso", semilla=3, sombrero="", col=dict(saco="#26262e", pantalon="#26262e", pelo="#0f0c0b"), piel="#a56b4a", paso=.0075, tris=60000); ang = math.pi + .22; R = np.array([[math.cos(ang), 0, math.sin(ang)], [0, 1, 0], [-math.sin(ang), 0, math.cos(ang)]]); m = L.mat("orador", None, rug=.85, bump=.25, bf=90); L.malla("gaitan", (V @ R.T + v(-.35, B0, 6.25)), T, m, "gaitan", 2, C)
K.parte = "microfono"; K.en(.42, B0, 5.75); K.cil("cromo", (0, 0, 0), (0, 1.32, 0), .016, n=10); K.cil("negro", (0, 0, 0), (0, .03, 0), .15, n=24); K.cil("negro", (0, 1.32, .02), (0, 1.46, -.0), .055, n=18); [K.cil("cromo", (0, 1.33 + i * .022, .0), (0, 1.337 + i * .022, 0), .060, n=18) for i in range(6)]; K.cil("cromo", (-.09, 1.38, 0), (.09, 1.38, 0), .008, n=6); K.fin()
L.camara((-1.35, 7.55, 9.9), (.35, 4.9, -14), lente=31); W, H = L.px, round(L.px * L.h / L.w)
sky = cielo_pintado(W, H, (116, 142, 172), (236, 224, 200), [(.25, .14, .36, 60), (.70, .17, .40, 70), (.95, .10, .26, 40)], 31)
termina(L, 3, sky, niebla=((.5, .36), .8, .10, 70, (206, 210, 208)), tinta=.32)
