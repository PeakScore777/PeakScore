"""El centro de Bogotá después del 9 de abril: muros sin techo, vanos vacíos, escombros y rieles torcidos. No se muestran víctimas."""
from ciudad import *
L = Lamina("bogota-after-1948", 1500, 900, 1600, spp=40, exposicion=.55); K = Kit(L); materiales(L); L.mat("riel", "#8a7f74", rug=.5, metal=.8); adoquin(L, color="#6f685c"); L.mat("cascote", "#94826c", rug=1, var=.45, varf=1.3, bump=.5, bf=14, mancha=("#4a3f36", .35, 1.2))
L.cielo((.70, .72, .76), .95); L.luz("SUN", (-6, 7, 4), (0, 0, 0), 2.2, (1, .90, .78), .06); r = np.random.default_rng(12); K.parte = "calle"
suelo(L, "adoquin", -5.4, 5.4, 14, -170, 0, "calle", 0, .10); [K.caja("andén", (sx * 7.2, .09, -78), (3.8, .18, 184)) for sx in (-1, 1)]; suelo(L, "cascote", -60, 60, 14, -170, -.04, "ruinas", 0)
def ruina(K, w, al, color, sem):
    """Muro quemado: la fachada en pie con el borde roto, sin techo ni pisos; se ve el cielo por las ventanas altas."""
    q = np.random.default_rng(sem); n = max(2, round(w / 2.6)); bw = w / n; y = 0; H = sum(al); perfil = np.clip(np.cumsum(q.normal(0, .13, 60)) + q.uniform(.55, .95), .30, 1.0) * H
    alto = lambda x: float(np.interp(x, np.linspace(-w / 2, w / 2, 60), perfil))
    for f, h in enumerate(al):
        for i in range(n):
            x = -w / 2 + bw * (i + .5); a, b = x - bw / 2, x + bw / 2; ww = bw * (.54 if f == 0 else .42); vh = h - 1.5; tope = min(y + h, alto(x))
            if tope < y + .8: continue
            m = "tizne" if q.random() < .42 else color; x0, x1 = x - ww / 2, x + ww / 2; ab = min(y + .35 + vh, tope); K.en_piso = 0
            for z, fl in ((0, 1), (-.45, -1)):
                F_ = lambda P: K.cara(m if fl > 0 else "tizne", [(p[0], p[1], z) for p in P], [tuple(range(len(P)))[::fl]]); F_([(a, y, 0), (x0, y, 0), (x0, tope, 0), (a, min(y + h, alto(a)), 0)]); F_([(x1, y, 0), (b, y, 0), (b, min(y + h, alto(b)), 0), (x1, tope, 0)])
                if y + .35 + vh < tope: F_([(x0, y + .35 + vh, 0), (x1, y + .35 + vh, 0), (x1, min(y + h, alto(x1)), 0), (x0, min(y + h, alto(x0)), 0)])
                if f: F_([(x0, y, 0), (x1, y, 0), (x1, y + .35, 0), (x0, y + .35, 0)])
            for xx in (x0, x1): K.cara("tizne", [(xx, y, 0), (xx, y, -.45), (xx, ab, -.45), (xx, ab, 0)], [(0, 1, 2, 3), (3, 2, 1, 0)])
            if y + .35 + vh < tope: K.caja("dintel", (x, y + .45 + vh, .04), (ww + .5, .2, .24))
            if f and tope >= y + h - .1: K.caja("dintel", (x, y + h - .1, .10), (bw, .24, .34))
            if f and q.random() < .35: balcon(K, x, y + .3, ww + .6, .6)
            if q.random() < .30: K.caja("oscuro", (x + q.uniform(-.3, .3), y + q.uniform(1, 3), -q.uniform(.6, 2)), (.16, q.uniform(2, 4), .16), q.uniform(-.7, .7))
        y += h
K.parte = "ruinas"; col = ["crema", "ocre", "hueso", "ladrillo", "rosa", "gris"]
for sx in (-1, 1):
    z = 10.5; i = 0
    while z > -150: w = r.uniform(9, 14); al = [r.uniform(4.3, 5)] + [r.uniform(3.7, 4.2) for _ in range(int(r.choice([1, 2, 2, 3])))]; K.en(sx * 9.1, .1, z - w / 2, math.pi / 2 if sx < 0 else -math.pi / 2); ruina(K, w, al, col[(i * 2 + (sx > 0)) % 6], 300 + i * 5 + sx); z -= w + r.uniform(0, .6); i += 1
K.en(0, 0, 0); K.fin()
# escombros: montones de ladrillo, piedra y vigas
K.parte, K.capa = "rieles", 1; rieles(K, -1.7, 14, -6); K.en(-1.7, 0, -13, .10); rieles(K, 0, 7, -9); K.en(-2.4, .0, -24, -.02); rieles(K, 0, 6, -130)
K.en(0, 0, 0); K.caja("riel", (.4, .55, 3.2), (.09, .07, 5.2), .0); K.parte = "escombros"
def monton(cx, cz, rad, alto, n):
    f = lambda p: p[:, 1] - alto * np.exp(-((p[:, 0] - cx) ** 2 + (p[:, 2] - cz) ** 2) / (rad * rad * .42)) * (1 + .35 * noise(p, 1.3)) - .10 * noise(p, 4) - .03 + .08 * sst(rad * .9, rad * 1.25, np.hypot(p[:, 0] - cx, p[:, 2] - cz)); V, T, N = mesh(f, (cx - rad * 1.3, -.2, cz - rad * 1.3), (cx + rad * 1.3, alto * 1.6 + .2, cz + rad * 1.3), max(.07, rad / 34)); L.malla(f"monton{cx:.1f}{cz:.1f}", V, T, L.mats["cascote"], "escombros", 1)
    for _ in range(n):
        d = rad * abs(r.normal(0, .52)); a = r.uniform(0, 6.28); x, z = cx + d * math.cos(a), cz + d * math.sin(a); y = max(0, alto * math.exp(-d * d / (rad * rad * .42))) + .03; m = str(r.choice(["ladrillo", "ladrillo", "cascote", "dintel", "tizne", "crema"])); s_ = r.uniform(.10, .42) * (1.6 if m == "dintel" else 1); K.en(x, y, z, r.uniform(0, 6)); K.caja(m, (0, 0, 0), (s_ * 1.7, s_ * r.uniform(.5, .9), s_), r.uniform(-.8, .8))
    for _ in range(max(2, n // 26)): a = r.uniform(0, 6.28); K.en(cx + rad * .5 * math.cos(a), alto * .5 + .2, cz + rad * .5 * math.sin(a), r.uniform(0, 6)); K.caja(str(r.choice(["madera", "tizne", "hierro"])), (0, 0, 0), (r.uniform(1.6, 3.6), .15, .18), r.uniform(-.6, .6))
monton(-5.4, -2.0, 2.7, 1.5, 230); monton(5.6, -5.5, 3.2, 1.9, 260)
for i in range(11): z = -14 - i * 9 + r.uniform(-2, 2); [monton(sx * r.uniform(5.2, 7.2), z + r.uniform(-3, 3), r.uniform(2.0, 3.6), r.uniform(1.0, 2.4), 60 if i < 5 else 24) for sx in (-1, 1)]
for _ in range(420): z = r.uniform(-60, 8); K.en(r.normal(0, 3.0), .08, z, r.uniform(0, 6)); s_ = r.uniform(.05, .20); K.caja(str(r.choice(["ladrillo", "cascote", "tizne", "dintel"])), (0, 0, 0), (s_ * 1.8, s_, s_), r.uniform(-.5, .5))
K.fin(.012)
G = [(1.6, -1.2, 2.75, dict(tipo="abrigo", pose="pie", semilla=1, sombrero="fieltro", col=dict(saco="#2b2930"), paso=.0085, tris=26000)), (.9, -1.5, 3.35, dict(tipo="vestido40", mujer=True, pose="pie", semilla=4, sombrero="", col=dict(falda="#4a3438"), paso=.0085, tris=26000)), (-1.6, -8.5, 2.9, dict(tipo="ruana", pose="camina", semilla=2, sombrero="fieltro", col=dict(saco="#5b4033"), paso=.011, tris=14000))]
G += [(r.uniform(-3.5, 3.5), -r.uniform(14, 60), r.uniform(-3, 3), vecino(r, i < 5, ("pie", "camina", "camina"))) for i in range(13)]; gente(L, G, "sobrevivientes", 2)
L.camara((.2, 2.3, 9.4), (0, 3.4, -20), lente=27); W, H = L.px, round(L.px * L.h / L.w); a, b = zona(L, (-11, 6, -48)), zona(L, (12, 6, -75))
sky = cielo_pintado(W, H, (150, 156, 164), (228, 216, 196), [(.36, .16, .40, 70), (.66, .22, .34, 60)], 15); h1 = humo(W, H, [a, (a[0] + .03, .25), (a[0] + .10, .02)], [.012, .035, .07], 60, 27, (206, 196, 184), (112, 104, 100), dens=.45); h2 = humo(W, H, [b, (b[0] - .01, .24), (b[0] + .03, .0)], [.010, .03, .06], 60, 28, (206, 196, 184), (112, 104, 100), dens=.45)
termina(L, 3, sky, [(0, h1), (0, h2)], niebla=(zona(L, (0, 1.5, -120)), .16, .13, 170, (222, 214, 200)), tono=((48, 48, 58), (250, 236, 212)))
