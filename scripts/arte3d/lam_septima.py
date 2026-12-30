"""La carrera Séptima la tarde del 9 de abril de 1948. Reconstrucción: la calle es representativa, no una esquina exacta."""
from ciudad import *
L = Lamina("septima-1948", 1500, 900, 1800, spp=56, transparente=True, exposicion=.62); K = Kit(L); materiales(L); L.mat("riel", "#8a8f94", rug=.25, metal=.9); adoquin(L)
L.cielo((.62, .66, .74), .62); L.luz("SUN", (-6, 9, 5), (0, 0, 0), 3.6, (1, .86, .66), .02)
r = np.random.default_rng(48); col = ["crema", "hueso", "ocre", "verdoso", "rosa", "gris", "azulado", "ladrillo"]
suelo(L, "adoquin", -5.2, 5.2, 14, -170, 0, "calle", 0, .10); K.parte, K.capa = "calle", 0
for sx in (-1, 1): K.en(0, 0, 0); K.caja("andén", (sx * 6.5, .09, -78), (2.7, .18, 184)); K.caja("dintel", (sx * 5.16, .08, -78), (.16, .20, 184))
rieles(K, -1.9, 14, -170); rieles(K, 1.9, 14, -170); K.parte = "edificios"
for sx in (-1, 1):
    z = 10.5; i = 0
    while z > -150:
        w = r.uniform(8.5, 13.5); al = [r.uniform(4.3, 5.0)] + [r.uniform(3.7, 4.3) for _ in range(int(r.choice([1, 2, 2, 3])))]; K.en(sx * 7.85, .15, z - w / 2, math.pi / 2 if sx < 0 else -math.pi / 2); fachada(K, w, al, col[(i * 3 + (sx > 0) * 2) % 8], sem=int(100 + i * 7 + sx), roto=.0, paso=2.45 if z > -60 else 3.4); z -= w + .02; i += 1
K.en(0, 0, 0)
for z in np.arange(6, -120, -22): [K.cil("hierro", (sx * 5.5, 0, z), (sx * 5.5, 6.4, z), .07, .05, 8) for sx in (-1, 1)]; K.cil("hierro", (-5.5, 6.3, z), (5.5, 6.3, z), .012, n=5)
for x in (-1.9, 1.9): K.cil("hierro", (x, 6.1, 14), (x, 6.1, -170), .014, n=5)
K.parte, K.capa = "tranvia", 1; K.en(-1.9, .1, -13.5, .03); tranvia(K, L); K.en(1.9, .1, -44, -.02); tranvia(K, L); K.fin(.0)
sedan(L, parte="tranvia", capa=1, en=(3.35, .05, -8.5), giro=-.06); sedan(L, "#39433f", "auto2", "tranvia", 1, (-4.2, .05, -30), 2.9)
# resplandor del fuego en la calle
FU = [((-1.9, 2.6, -13.5), 900), ((-7.0, 7.5, -34), 2600), ((7.0, 9.5, -52), 3000), ((1.9, 2.6, -44), 700)]
for p, e in FU: L.luz("POINT", p, (0, 0, 0), e, (1, .42, .12), .9, capa=2)
sac = ["#2e2c33", "#4a3d30", "#6b5a45", "#3b4048", "#57524a", "#2a2422", "#705c48"]; G = []
def alguien(x, z, g, cerca=False):
    k = int(r.integers(0, 14)); t = r.random(); muj = t > .80; tipo = "vestido40" if muj else "ruana" if t < .16 else "camisa" if t < .26 else "abrigo" if t < .40 else "traje"; pose = r.choice(["camina", "corre", "pie", "brazo", "brazos", "charla", "corre", "camina"]); G.append((x, z, g, dict(tipo=tipo, pose=str(pose), semilla=k % 6, mujer=muj, sombrero="" if muj else str(r.choice(["fieltro", "fieltro", "gorra", "paja", ""])), col=dict(saco=sac[k % 7], pantalon=sac[(k + 3) % 7], falda=["#6d2f35", "#3a4a5c", "#7a6a4a"][k % 3], sombrero=["#33291f", "#4a4034", "#1f1d20"][k % 3]), paso=.0125 if cerca else .019, tris=11000 if cerca else 4200)))
for x, z, g, k in ((-3.9, 1.2, .35, dict(tipo="abrigo", pose="camina", semilla=1, sombrero="fieltro", col=dict(saco="#1d1c21", pantalon="#26242a"))), (3.3, .4, -.5, dict(tipo="traje", pose="brazo", semilla=2, sombrero="fieltro", col=dict(saco="#5b4a37", pantalon="#3b3027"))), (1.5, -1.6, 2.9, dict(tipo="ruana", pose="camina", semilla=3, sombrero="fieltro", col=dict(saco="#6b3f30", sombrero="#4a3d2c"))), (4.4, -1.8, 2.6, dict(tipo="vestido40", mujer=True, pose="corre", semilla=4, sombrero="", col=dict(falda="#7a3136"))), (-5.6, -2.5, .9, dict(tipo="traje", pose="charla", semilla=5, sombrero="gorra", col=dict(saco="#4b5058", pantalon="#33302e"))), (-.2, -4.2, .2, dict(tipo="camisa", pose="corre", semilla=6, sombrero="", col=dict(pantalon="#4a3d30")))): G.append((x, z, g, {**k, "paso": .0085, "tris": 26000}))
for _ in range(38): alguien(r.uniform(-4.6, 4.6), r.uniform(-22, -6), r.uniform(-3.1, 3.1), True)
for _ in range(130): z = -r.uniform(18, 95); alguien(r.uniform(-6.8, 6.8), z, r.uniform(-3.1, 3.1))
G = [g for g in G if not (abs(g[0] + 1.9) < 1.5 and -19 < g[1] < -8.4) and not (abs(g[0] - 1.9) < 1.5 and -49.5 < g[1] < -38.5) and not (abs(g[0] - 3.4) < 1.5 and -11.5 < g[1] < -5.4) and not (abs(g[0] + 4.2) < 1.5 and -33 < g[1] < -27)]; gente(L, G, "protesta", 3)
L.camara((.35, 2.45, 9.4), (-.05, 3.35, -20), lente=27)
W, H = L.px, round(L.px * L.h / L.w); f1, f2, f3, f4 = (zona(L, q) for q in ((-1.9, 3.3, -13.5), (-7.6, 8.5, -34), (7.4, 11, -52), (1.9, 3.2, -44)))
sky = cielo_pintado(W, H, (120, 134, 148), (226, 212, 184), [(.40, .18, .34, 60), (.62, .30, .26, 50), (.52, .42, .22, 40)], 5)
h1 = humo(W, H, [f3, (f3[0] - .02, .22), (f3[0] - .03, .04), (f3[0] - .02, -.14)], [.018, .055, .10, .16], 90, 7, (182, 164, 148), (62, 54, 54)); h2 = humo(W, H, [f2, (f2[0] + .015, .28), (f2[0] + .03, .10), (f2[0] + .06, -.12)], [.02, .06, .10, .16], 90, 8, (196, 174, 152), (66, 56, 54))
h3 = humo(W, H, [f1, (f1[0] + .01, f1[1] - .13), (f1[0] + .05, f1[1] - .30), (f1[0] + .12, f1[1] - .52)], [.03, .06, .09, .12], 60, 9, (196, 170, 146), (60, 51, 50), dens=.5)
fue = fuego(W, H, [(f1[0], f1[1] + .035, .046, .17), (f1[0] - .03, f1[1] + .05, .030, .11), (f1[0] + .03, f1[1] + .045, .030, .12), (f2[0], f2[1] + .03, .026, .12), (f2[0] - .02, f2[1] + .06, .020, .09), (f3[0], f3[1] + .02, .022, .10), (f3[0] + .02, f3[1] + .05, .018, .08), (f4[0], f4[1] + .01, .018, .07)], 4)
termina(L, 4, sky, [(2, h1), (2, h2)], [(2, h3)], [(2, fue)], niebla=(zona(L, (0, 1.5, -120)), .10, .10, 140, (214, 205, 190)))
