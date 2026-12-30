"""Ciudad de época: fachadas con vanos de verdad (tienen fondo, marco y balcón), calles, tranvía, autos, cerros, humo, fuego y acabado."""
from taller import *
from gente import figura

class Kit:
    """Junta piezas por material y parte, para que una calle entera sean pocas mallas."""
    def __init__(s, L): s.L = L; s.g = {}; s.o = np.zeros(3); s.a = 0.0; s.parte = ""; s.capa = 0; s.e = 1.0
    def en(s, x, y, z, a=0.0, esc=1.0): s.o = np.array([x, y, z], float); s.a = a; s.e = esc; return s
    def w(s, P): P = np.asarray(P, float) * s.e; c, k = math.cos(s.a), math.sin(s.a); return np.stack([P[:, 0] * c + P[:, 2] * k, P[:, 1], -P[:, 0] * k + P[:, 2] * c], -1) + s.o
    def cara(s, mat, P, F_): g = s.g.setdefault((mat, s.parte, s.capa), [[], [], 0]); g[0].append(s.w(P)); g[1] += [[i + g[2] for i in f] for f in F_]; g[2] += len(P)
    def caja(s, mat, c, t, inc=0.0):
        x, y, z = c; a, b, d = t[0] / 2, t[1] / 2, t[2] / 2; P = [(i * a, j * b, k * d) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
        if inc: ca, sa = math.cos(inc), math.sin(inc); P = [(p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca, p[2]) for p in P]
        s.cara(mat, [(p[0] + x, p[1] + y, p[2] + z) for p in P], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    def cil(s, mat, a, b, r0, r1=None, n=12):
        r1 = r0 if r1 is None else r1; a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); th = np.arange(n) / n * 2 * np.pi; ring = lambda c, r: [c + r * (math.cos(t) * u + math.sin(t) * w) for t in th]; P = ring(a, r0) + ring(b, r1); s.cara(mat, P, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))])
    def torno(s, mat, c, perfil, n=20):  # sólido de revolución: cúpulas, columnas, balaustres
        th = np.arange(n) / n * 2 * np.pi; P = [(c[0] + r * math.cos(t), c[1] + y, c[2] + r * math.sin(t)) for r, y in perfil for t in th]; m = len(perfil); s.cara(mat, P, [(i * n + (k + 1) % n, i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n) for i in range(m - 1) for k in range(n)])
    def fin(s, bisel=0.0):
        import re
        for (m, p, c), (V, F_, _) in s.g.items():
            o = s.L.malla(f"{m}|{p}|{c}", np.concatenate(V), F_, s.L.mats[m], p, c, liso=False)
            if bisel: b = o.modifiers.new("b", "BEVEL"); b.width = bisel; b.segments = 2; b.limit_method = "ANGLE"
            o.data.update()
        s.g = {}

def materiales(L, piedra="#cfc6b4"):
    L.mat("vidrio", "#1b2026", rug=.12, brillo=.6); L.mat("hierro", "#1a1a1d", rug=.55, metal=.4); L.mat("madera", "#4a3220", rug=.7, var=.25, varf=9, onda=("Y", 3.0, .28)); L.mat("teja", "#8a4a32", rug=.9, var=.3, varf=5, bump=.4, bf=12); L.mat("piedra", piedra, rug=.9, var=.14, varf=.9, bump=.25, bf=18, mancha=("#7d725f", .28, .55)); L.mat("dintel", "#e4dccb", rug=.85, var=.10, varf=2, bump=.12, bf=30, mancha=("#8b7f6a", .22, .9)); L.mat("oscuro", "#0e0d0f", rug=1); L.mat("andén", "#8d8578", rug=.95, var=.16, varf=2, bump=.3, bf=9)
    for n, c in (("crema", "#e2d3ae"), ("hueso", "#ded8c9"), ("ocre", "#c9a36a"), ("rosa", "#cfa08a"), ("gris", "#a9aaa6"), ("verdoso", "#a9b59a"), ("ladrillo", "#96543c"), ("azulado", "#9fb0b8")): L.mat(n, c, rug=.93, var=.12, varf=1.1, bump=.18, bf=22, mancha=("#6e6250", .30, .45))
    L.mat("tizne", "#2b2522", rug=1, var=.4, varf=2, bump=.4, bf=8, mancha=("#8f8168", .22, .8))

def vano(K, x, y, w, h, arco, hondo=.34, marco="dintel", hoja="madera", reja=False, roto=False, n=10):
    """Hueco con jambas: el muro se dibuja alrededor (ver fachada). Aquí van el fondo, el marco y la carpintería."""
    top = h + (w / 2 if arco else 0); K.cara("oscuro" if roto else "vidrio", [(x - w / 2, y, -hondo), (x + w / 2, y, -hondo), (x + w / 2, y + top, -hondo), (x - w / 2, y + top, -hondo)], [(0, 1, 2, 3)])
    if not roto:
        for dx in (-w / 2 + .05, 0, w / 2 - .05): K.caja(hoja, (x + dx, y + h / 2, -hondo + .05), (.08, h, .07))
        for k in (.02, .36, .70, .98): K.caja(hoja, (x, y + h * k, -hondo + .05), (w, .06, .06))
    b = .13
    for sx in (-1, 1): K.caja(marco, (x + sx * (w / 2 + b / 2), y + h / 2, .035), (b, h, .10))
    if arco:
        for i in range(n): a0, a1 = math.pi * i / n, math.pi * (i + 1) / n; r0, r1 = w / 2, w / 2 + b + .04; P = [(x + r * math.cos(a), y + h + r * math.sin(a), z) for z in (-.02, .09) for a, r in ((a0, r0), (a0, r1), (a1, r1), (a1, r0))]; K.cara(marco, P, [(4, 5, 6, 7), (1, 0, 4, 5)[::-1], (2, 1, 5, 6)[::-1], (3, 2, 6, 7), (0, 3, 7, 4)])
        K.caja(marco, (x, y + h + w / 2 + .10, .07), (.17, .30, .15))
    else: K.caja(marco, (x, y + h + .10, .06), (w + .50, .20, .20)); K.caja(marco, (x, y + h + .24, .09), (w + .66, .08, .28))
def pano(K, mat, x0, x1, y0, y1, huecos, hondo=.34, n=10):
    """Muro con huecos rectangulares o de arco: caras del frente y de las jambas."""
    xs = sorted({x0, x1, *[h[0] - h[2] / 2 for h in huecos], *[h[0] + h[2] / 2 for h in huecos]})
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-4: continue
        H = [h for h in huecos if h[0] - h[2] / 2 < (a + b) / 2 < h[0] + h[2] / 2]
        if not H: K.cara(mat, [(a, y0, 0), (b, y0, 0), (b, y1, 0), (a, y1, 0)], [(0, 1, 2, 3)]); continue
        x, y, w, h, arco = H[0][:5]
        if y > y0: K.cara(mat, [(a, y0, 0), (b, y0, 0), (b, y, 0), (a, y, 0)], [(0, 1, 2, 3)]); K.cara("dintel", [(a, y, 0), (b, y, 0), (b, y, -hondo), (a, y, -hondo)], [(0, 1, 2, 3)])
        for q in (a, b): f = [(q, y, 0), (q, y, -hondo), (q, y + h, -hondo), (q, y + h, 0)]; K.cara(mat, f, [(0, 1, 2, 3) if q == a else (3, 2, 1, 0)])
        if arco:
            for i in range(n): t0, t1 = math.pi * (1 - i / n), math.pi * (1 - (i + 1) / n); p, q = (x + w / 2 * math.cos(t0), y + h + w / 2 * math.sin(t0)), (x + w / 2 * math.cos(t1), y + h + w / 2 * math.sin(t1)); K.cara(mat, [(p[0], p[1], 0), (q[0], q[1], 0), (q[0], y1, 0), (p[0], y1, 0)], [(0, 1, 2, 3)]); K.cara(mat, [(p[0], p[1], 0), (p[0], p[1], -hondo), (q[0], q[1], -hondo), (q[0], q[1], 0)], [(0, 1, 2, 3)])
        else: K.cara(mat, [(a, y + h, 0), (b, y + h, 0), (b, y1, 0), (a, y1, 0)], [(0, 1, 2, 3)]); K.cara(mat, [(a, y + h, 0), (a, y + h, -hondo), (b, y + h, -hondo), (b, y + h, 0)], [(0, 1, 2, 3)])
def balcon(K, x, y, w, sale=.85, mat="hierro", paso=.13):
    K.caja("dintel" if mat == "hierro" else mat, (x, y - .09, sale / 2), (w + .2, .16, sale + .1))
    for q in np.arange(-w / 2 + .3, w / 2, .95): K.cil(mat, (x + q, y - .16, sale * .75), (x + q, y - .62, .05), .05, .09, 6)
    for z0, L0, along in ((sale, w, True), (0, sale, -1), (0, sale, 1)):
        if along is True:
            for yy, t in ((.08, .035), (.95, .06), (.80, .025)): K.caja(mat, (x, y + yy, sale), (w, t, t))
            for q in np.arange(-w / 2, w / 2 + .01, paso): K.caja(mat, (x + q, y + .5, sale), (.022, .92, .022))
        else:
            for yy, t in ((.08, .035), (.95, .06)): K.caja(mat, (x + along * w / 2, y + yy, sale / 2), (t, t, sale))
            for q in np.arange(.1, sale, paso): K.caja(mat, (x + along * w / 2, y + .5, q), (.022, .92, .022))
def cornisa(K, x0, x1, y, mat="dintel", g=1.0):
    for dy, h, s_ in ((0, .16 * g, .22 * g), (.16 * g, .10 * g, .34 * g), (.26 * g, .20 * g, .52 * g)): K.caja(mat, ((x0 + x1) / 2, y + dy + h / 2, s_ / 2 - .05), (x1 - x0 + s_ * .6, h, s_ + .1))
    for q in np.arange(x0 + .2, x1, .42 * g): K.caja(mat, (q, y + .20 * g, .30 * g), (.14 * g, .14 * g, .26 * g))
def fachada(K, ancho, altos, color, sem=0, arcos=(True, False), balcones=True, hondo=9, roto=0.0, paso=None):
    """Una casa del centro: planta baja de portales, pisos con ventana alta, cornisas, balcones y remate con balaustrada o alero."""
    r = np.random.default_rng(sem); n = max(2, round(ancho / (paso or r.uniform(2.3, 2.8)))); bw = ancho / n; y = 0; remate = r.choice(["balaustrada", "alero", "atico"])
    for f, h in enumerate(altos):
        w = bw * (.56 if f == 0 else .42); arco = arcos[min(f, len(arcos) - 1)]; vh = h - (1.05 if f == 0 else 1.25) - (w / 2 if arco else 0); base = 0 if f == 0 else .30; H = []
        for i in range(n):
            x = -ancho / 2 + bw * (i + .5); br = r.random() < roto; H.append((x, y + base + .02, w, vh, arco)); vano(K, x, y + base + .02, w, vh, arco, hoja="madera" if r.random() < .7 else "hierro", roto=br)
        pano(K, color, -ancho / 2, ancho / 2, y, y + h, H)
        for i in range(n + 1): K.caja("dintel" if f == 0 else color, (-ancho / 2 + bw * i, y + h / 2, .03), (.24, h, .14))
        cornisa(K, -ancho / 2, ancho / 2, y + h - .22, g=.75 if f < len(altos) - 1 else 1.25)
        if f and balcones:
            if r.random() < .45: balcon(K, 0, y + base, ancho * .94)
            else:
                for i in range(n): balcon(K, -ancho / 2 + bw * (i + .5), y + base, w + .75, .6)
        y += h
    K.caja("dintel", (0, .22, .06), (ancho, .44, .16)); K.cara(color, [(-ancho / 2, 0, 0), (-ancho / 2, y, 0), (-ancho / 2, y, -hondo), (-ancho / 2, 0, -hondo), (ancho / 2, 0, 0), (ancho / 2, y, 0), (ancho / 2, y, -hondo), (ancho / 2, 0, -hondo)], [(0, 1, 2, 3), (7, 6, 5, 4)])
    y += .32
    if remate == "alero": K.cara("teja", [(-ancho / 2 - .3, y - .1, .75), (ancho / 2 + .3, y - .1, .75), (ancho / 2 + .3, y + 1.9, -hondo / 2), (-ancho / 2 - .3, y + 1.9, -hondo / 2), (-ancho / 2 - .3, y - .1, -hondo), (ancho / 2 + .3, y - .1, -hondo)], [(0, 1, 2, 3), (3, 2, 5, 4)]); [K.cil("teja", (q, y - .07, .8), (q, y + 1.93, -hondo / 2), .07, n=6) for q in np.arange(-ancho / 2 - .2, ancho / 2 + .3, .26)]
    else:
        K.caja(color, (0, y + .1, -.2), (ancho, .2, .5))
        if remate == "balaustrada":
            for q in np.arange(-ancho / 2 + .15, ancho / 2, .30): K.torno("dintel", (q, y + .2, 0), [(.05, 0), (.10, .12), (.05, .34), (.07, .44)], 8)
            K.caja("dintel", (0, y + .70, 0), (ancho, .12, .26))
            for q in np.linspace(-ancho / 2, ancho / 2, n // 2 + 2): K.caja("dintel", (q, y + .42, 0), (.34, .84, .34)); K.torno("dintel", (q, y + .84, 0), [(.10, 0), (.17, .10), (.13, .28), (.04, .40), (0, .44)], 10)
        else: K.caja(color, (0, y + .55, -.05), (ancho, .9, .3)); K.caja("dintel", (0, y + 1.05, 0), (ancho + .2, .14, .5)); K.caja(color, (0, y + 1.35, -.05), (ancho * .4, .6, .3)); K.caja("dintel", (0, y + 1.7, 0), (ancho * .43, .12, .45))
        K.cara("tizne" if roto else "gris", [(-ancho / 2, y, 0), (ancho / 2, y, 0), (ancho / 2, y, -hondo), (-ancho / 2, y, -hondo)], [(0, 1, 2, 3)])
    return y
def adoquin(L, nombre="adoquin", color="#77705f", junta="#38332b", esc=1.0, mojado=.55):
    m = L.mat(nombre, color, rug=mojado, brillo=.4); nt = m.node_tree; N, K = nt.nodes, nt.links; b = N["Principled BSDF"]; co = N.new("ShaderNodeTexCoord"); no = N.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 1.6; ad = N.new("ShaderNodeVectorMath"); ad.operation = "ADD"; sc = N.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; sc.inputs["Scale"].default_value = .10; K.new(co.outputs["Object"], no.inputs["Vector"]); K.new(no.outputs["Color"], sc.inputs[0]); K.new(co.outputs["Object"], ad.inputs[0]); K.new(sc.outputs[0], ad.inputs[1])
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 1.0; br.inputs["Brick Width"].default_value = .30 * esc; br.inputs["Row Height"].default_value = .19 * esc; br.inputs["Mortar Size"].default_value = .022 * esc; br.inputs["Mortar Smooth"].default_value = .7; c = rgb(color); br.inputs["Color1"].default_value = (*(c * 1.25), 1); br.inputs["Color2"].default_value = (*(c * .68), 1); br.inputs["Mortar"].default_value = (*rgb(junta), 1); K.new(ad.outputs[0], br.inputs["Vector"])
    n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = .35; n2.inputs["Detail"].default_value = 6; K.new(co.outputs["Object"], n2.inputs["Vector"]); h = N.new("ShaderNodeHueSaturation"); mr = N.new("ShaderNodeMapRange"); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .7; mr.inputs[3].default_value = .62; mr.inputs[4].default_value = 1.25; K.new(n2.outputs[0], mr.inputs[0]); K.new(mr.outputs[0], h.inputs["Value"]); K.new(br.outputs["Color"], h.inputs["Color"]); K.new(h.outputs[0], b.inputs["Base Color"])
    iv = N.new("ShaderNodeMath"); iv.operation = "SUBTRACT"; iv.inputs[0].default_value = 1; K.new(br.outputs["Fac"], iv.inputs[1]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .9; bp.inputs["Distance"].default_value = .05; K.new(iv.outputs[0], bp.inputs["Height"]); K.new(bp.outputs[0], b.inputs["Normal"]); return m
def suelo(L, mat, x0, x1, z0, z1, y=0, parte="calle", capa=0, lomo=0.0):
    n = 24; xs = np.linspace(x0, x1, n); V = [(x, y + lomo * (1 - ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2), z) for z in (z0, z1) for x in xs]; return L.malla("suelo" + mat, np.array(V), [(i, i + n, i + 1 + n, i + 1) for i in range(n - 1)], L.mats[mat], parte, capa)
def tranvia(K, L, cuerpo="#7a2320", franja="#e8dcbc", quemado=False):
    """Tranvía cerrado de caja de madera, con linternón en el techo. Frente en +z."""
    if "tranvia" not in L.mats: L.mat("tranvia", cuerpo, rug=.45, var=.12, varf=2, capa=.3, mancha=("#2a1512", .18, 1.2)); L.mat("franja", franja, rug=.5, var=.08, mancha=("#8b7a58", .2, 1.4)); L.mat("techo", "#8f8a7c", rug=.8, var=.15, varf=2); L.mat("faro", "#fff2cf", emite=("#ffdf9a", 3))
    a, l = 2.3, 9.4; K.caja("tranvia", (0, 1.28, 0), (a, 1.0, l)); K.caja("franja", (0, 1.82, 0), (a + .05, .10, l + .05)); K.caja("franja", (0, .84, 0), (a + .05, .06, l + .05)); K.caja("tranvia", (0, 2.92, 0), (a, .28, l)); K.caja("techo", (0, 3.14, 0), (a + .28, .16, l + .5)); K.caja("techo", (0, 3.36, 0), (a * .55, .34, l * .84)); K.caja("techo", (0, 3.56, 0), (a * .66, .07, l * .88)); K.caja("oscuro", (0, 2.3, 0), (a - .22, 1.1, l - .22)); K.caja("oscuro", (0, .55, 0), (a * .8, .5, l * .8))
    n = 9
    for i in range(n + 1): z = -l / 2 + .05 + (l - .1) * i / n; [K.caja("tranvia", (sx * (a / 2 - .04), 2.3, z), (.09, .98, .13)) for sx in (-1, 1)]
    for i in range(n): z = -l / 2 + (l - .1) * (i + .5) / n; [K.caja("vidrio" if not quemado else "oscuro", (sx * (a / 2 - .10), 2.3, z), (.03, .94, l / n - .16)) for sx in (-1, 1)]; [K.caja("franja", (sx * (a / 2 + .012), 1.28, z), (.02, .72, .05)) for sx in (-1, 1)]
    for sz in (-1, 1):
        for x in (-1.08, -.38, .38, 1.08): K.caja("tranvia", (x, 2.3, sz * (l / 2 - .03)), (.12, .98, .09))
        for x in (-.73, 0, .73): K.caja("vidrio" if not quemado else "oscuro", (x, 2.3, sz * (l / 2 - .09)), (.60, .94, .03))
        K.cil("hierro", (0, 1.35, sz * l / 2), (0, 1.35, sz * (l / 2 + .16)), .17, .19, 16); K.cil("faro" if not quemado else "oscuro", (0, 1.35, sz * (l / 2 + .16)), (0, 1.35, sz * (l / 2 + .175)), .15, .15, 16); K.caja("hierro", (0, .62, sz * (l / 2 + .12)), (a * .92, .16, .22)); K.caja("franja", (0, 2.76, sz * (l / 2 + .03)), (1.2, .22, .05))
    for sz in (-2.6, 2.6):
        for dz in (-.75, .75): [K.cil("hierro", (sx * .72, .36, sz + dz), (sx * .84, .36, sz + dz), .36, n=18) for sx in (-1, 1)]
        [K.caja("hierro", (sx * .92, .42, sz), (.10, .22, 2.1)) for sx in (-1, 1)]
    K.cil("hierro", (0, 3.6, 0), (0, 5.3, -2.2), .035, n=6)
def rieles(K, x, z0, z1):
    for sx in (-.72, .72): K.caja("riel", (x + sx, .012, (z0 + z1) / 2), (.075, .05, abs(z1 - z0))); K.caja("oscuro", (x + sx + .075, .004, (z0 + z1) / 2), (.045, .035, abs(z1 - z0)))
def sedan(L, color="#15161a", clave="auto", parte="autos", capa=1, en=(0, 0, 0), giro=0.0):
    """Automóvil cerrado de los años cuarenta, esculpido. Frente en +z."""
    def f(p):
        x, y, z = p.T; ax = np.abs(x); m = np.stack([ax, y, z], -1); d = smin(smax(ell(p, (0, .82, -.35), (.80, .86, 1.75)), .42 - y, .05), box(p, (0, .68, .1), (.62, .26, 1.9), .2), .15); d = smin(d, smax(ell(p, (0, 1.02, -.42), (.70, .66, 1.12)), -(y - .6), .1), .10); d = smin(d, ell(p, (0, .78, 1.35), (.42, .40, .98)), .10)
        for zz, rz in ((1.38, .66), (-1.42, .70)): d = smin(d, smax(ell(m, (.74, .55, zz), (.22, .46, rz)), .28 - y, .05), .06); d = cut(d, np.maximum(np.hypot(y - .36, z - zz) - .37, .55 - ax), .02)
        w = np.maximum(np.maximum(np.abs(y - 1.27) - .19, ax * 0 - 1), np.abs(z + .42) - .82); side = np.maximum(np.maximum(np.maximum(np.abs(y - 1.26) - .17, np.abs(np.abs(z + .38) - .38) - .32), .50 - ax), -9); d = cut(d, np.maximum(side, -(ax - .50)), .02); fr = np.maximum(np.maximum(np.abs(y - 1.28) - .16, np.abs(ax - .27) - .22), np.minimum(np.abs(z - .55) - .28, np.abs(z + 1.35) - .25)); d = cut(d, fr, .02); return d
    V, T, N = mesh(f, (-1.05, .1, -2.4), (1.05, 1.8, 2.45), .034); L.mat("pint" + clave, color, rug=.38, capa=.35, var=.05); o = [L.malla(clave, V, T, L.mats["pint" + clave], parte, capa)]; o[0].location = B(en); o[0].rotation_euler = (0, 0, giro)
    K = Kit(L); K.en(*en, giro); K.parte, K.capa = parte, capa; L.mat("cromo", "#c9ccd0", rug=.18, metal=1); L.mat("goma", "#121213", rug=.9); K.caja("vidrio", (0, 1.24, -.42), (1.10, .42, 1.70))
    for zz in (1.38, -1.42):
        for sx in (-1, 1): K.cil("goma", (sx * .62, .35, zz), (sx * .84, .35, zz), .35, n=24); K.cil("cromo", (sx * .84, .35, zz), (sx * .86, .35, zz), .17, .14, 20)
    for i in np.linspace(-.24, .24, 11): K.caja("cromo", (i, .80 - abs(i) * .25, 2.26 - abs(i) * .5), (.018, .50, .05))
    for sz in (2.42, -2.28): K.caja("cromo", (0, .46, sz), (1.75, .11, .07)); [K.caja("cromo", (sx * .42, .50, sz + .04), (.07, .28, .06)) for sx in (-1, 1)]
    for sx in (-1, 1): K.torno("cromo", (sx * .62, .86, 1.98), [(0, -.13), (.10, -.09), (.13, 0), (.10, .09), (0, .13)], 14)
    K.fin(); return o
def cerros(L, z, ancho, alto, sem, color="#4d6146", parte="cerros", capa=0, base=0, n=170, mat=None):
    r = np.random.default_rng(sem); x = np.linspace(-ancho / 2, ancho / 2, n); d = np.linspace(0, 1, 60); X, D = np.meshgrid(x, d); q = np.stack([X / ancho * 6 + sem, np.zeros_like(X), D * 1.5], -1).reshape(-1, 3).astype(F); h = fbm(q, 1.0, 5).reshape(X.shape); peak = .62 + .38 * noise(np.stack([X[0] / ancho * 4 + sem * 3, X[0] * 0, X[0] * 0], -1).astype(F), 1.0); Y = base + alto * (D ** .8) * peak * (1 + .32 * h); V = np.stack([X, Y, z - D * alto * 1.3], -1).reshape(-1, 3); k = n; F_ = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(59) for j in range(k - 1)]; Y += alto * .020 * np.maximum(fbm((q * v(26, 1, 14)), 1.0, 3).reshape(X.shape), -.2) * (D > .03) * (D < .97); V[:, 1] = Y.ravel(); m = mat or L.mat("cerro" + color, color, rug=1, var=.55, varf=.12, bump=1.0, bf=.45, bd=10, mancha=("#7d7850", .34, .035)); L.malla("cerro", V, F_, m, parte, capa); return lambda px: base + alto * float(np.interp(px, x, peak * (1 + .32 * h[-1])))
def _fig(k):
    """Figura con memoria en disco: la misma persona no se esculpe dos veces."""
    import hashlib, pickle; os.makedirs("/tmp/figuras", exist_ok=True); f = "/tmp/figuras/" + hashlib.md5((json.dumps(k, sort_keys=True, default=str) + str(os.path.getmtime(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gente.py")))).encode()).hexdigest() + ".pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    q = figura(**k); pickle.dump(q[:3], open(f, "wb")); return q[:3]
def gente(L, lista, parte="multitud", capa=2, escala=1.0, lejanas=30, medias=26):
    """lista: (x, z, giro, dict). Las figuras lejanas se reparten entre unas pocas esculturas distintas."""
    if RETOQUE:  # las personas ya están pintadas: solo hace falta recordar cómo se llaman
        for x, z, g, k in lista: L.parte["figura:" + k.get("parte", parte)] = k.get("parte", parte)
        return
    m = L.mat("gente", None, rug=.88, bump=.18, bf=70, bd=3); hechas = {}; r = np.random.default_rng(1); clase = lambda k: 0 if k.get("tris", 9e9) < 5000 else 1 if k.get("tris", 9e9) < 12000 else 2; tope = {0: lejanas, 1: medias, 2: 999}; de = {0: [], 1: [], 2: []}; plan = []
    for x, z, g, k in lista:
        k = dict(k); y = k.pop("y", 0); p2 = k.pop("parte", parte); c2 = k.pop("capa", capa); c = clase(k); key = json.dumps(k, sort_keys=True, default=str)
        if key not in de[c]:
            if len(de[c]) < tope[c]: de[c].append(key)
            else: key = de[c][r.integers(len(de[c]))]
        plan.append((x, y, z, g, key, p2, c2))
    llaves = [q for c in (2, 1, 0) for q in de[c]]
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(2) as ex: datos = dict(zip(llaves, ex.map(lambda q: _fig(json.loads(q)), llaves)))
    for x, y, z, g, key, p2, c2 in plan:
        if key not in hechas: V, T, C = datos[key]; o = L.malla(f"fig{len(hechas)}", V, T, m, p2, c2, C); hechas[key] = o; o.location = B((x, y, z)); o.rotation_euler = (0, 0, g); o.scale = (escala,) * 3
        else: L.copia(hechas[key], (x, y, z), g, escala, p2, c2)
    print("figuras", len(hechas), "de", len(lista), round(time.time() - L.t0), "s", flush=True)

# ── aire: nubes, humo y fuego pintados ──
def _bocanada(R, r, luz, frec=2.4):
    y, x = np.mgrid[-1:1:R * 1j, -1:1:R * 1j].astype("f"); d = np.hypot(x, y); o = r.uniform(0, 60, 3); q = np.stack([x + o[0], y + o[1], np.full_like(x, o[2])], -1).reshape(-1, 3).astype(F); n = fbm(q, frec, 4).reshape(x.shape); ns = fbm(q, frec, 2).reshape(x.shape); h = (np.sqrt(np.clip(1 - d * d, 0, 1)) + .42 * ns + .10 * n).astype('f'); a = np.clip((1.02 - d + .42 * n - .22) * 2.6, 0, 1); gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=5); gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=5); k = R / 34; nz = 1 / np.sqrt(1 + (gx * k) ** 2 + (gy * k) ** 2); s = np.clip((-gx * k * luz[0] - gy * k * luz[1] + luz[2]) * nz, 0, 1); return (a * a * (3 - 2 * a)).astype('f'), s.astype('f')
def humo(W, H, camino, ancho, n, sem, claro, oscuro, luz=(-.55, -.62, .55), dens=.75, frec=3.0, fondo=None):
    """Columna de humo: bocanadas que crecen y se aclaran a lo largo de un camino (en fracciones de la imagen). Devuelve BGRA."""
    r = np.random.default_rng(sem); im = np.zeros((H, W, 3), "f"); al = np.zeros((H, W), "f"); P = np.array(camino, float); t = np.linspace(0, 1, len(P)); cl, os_ = np.array(claro[::-1], "f"), np.array(oscuro[::-1], "f"); banco = [_bocanada(192, r, luz, frec) for _ in range(9)]
    for i in range(n):
        u = 1 - (i + r.random()) / n; c = np.array([np.interp(u, t, P[:, k]) for k in (0, 1)]) * (W, H); w = np.interp(u, np.linspace(0, 1, len(ancho)), ancho) * W; R = int(max(10, w * r.uniform(.40, .85))); c = c + r.normal(0, w * .28, 2); a, s = banco[r.integers(9)]; 
        if r.random() < .5: a, s = a[:, ::-1], s
        a = cv2.resize(a, (R * 2, R * 2)); s = cv2.resize(s, (R * 2, R * 2)); x0, y0 = int(c[0] - R), int(c[1] - R); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + 2 * R), min(H, y0 + 2 * R)
        if X1 <= X0 or Y1 <= Y0: continue
        a = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] * dens * (1 - .72 * u ** 1.5); s = s[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; col = os_ + (cl - os_) * np.clip(s * (.55 + .75 * u) + .12 * u, 0, 1)[..., None]; A = a[..., None]; im[Y0:Y1, X0:X1] = im[Y0:Y1, X0:X1] * (1 - A) + col * A; al[Y0:Y1, X0:X1] = al[Y0:Y1, X0:X1] * (1 - a) + a
    rgbp = cv2.GaussianBlur(im, (0, 0), W / 1100) / np.maximum(cv2.GaussianBlur(al, (0, 0), W / 1100), 1e-3)[..., None]; return np.dstack([np.clip(rgbp, 0, 255), cv2.GaussianBlur(al, (0, 0), W / 1300) * 255]).astype("f")
def fuego(W, H, bocas, sem):
    """Llamas: lenguas que suben desde cada boca (x, y, ancho, alto). Devuelve BGR aditivo."""
    r = np.random.default_rng(sem); out = np.zeros((H, W, 3), "f")
    for x, y, w, h in bocas:
        w, h, x, y = w * W, h * H, x * W, y * H; X0, X1, Y0, Y1 = int(max(0, x - w * 1.3)), int(min(W, x + w * 1.3)), int(max(0, y - h * 1.25)), int(min(H, y + h * .12))
        if X1 - X0 < 4 or Y1 - Y0 < 4: continue
        yy, xx = np.mgrid[Y0:Y1, X0:X1].astype("f"); u = (xx - x) / w; t = (y - yy) / h; o = r.uniform(0, 80, 3); q = np.stack([u * 1.3 + o[0], -t * 1.5 + o[1], np.full_like(u, o[2])], -1).reshape(-1, 3).astype(F); n = fbm(q, 1.7, 4).reshape(u.shape); n2 = fbm(q + 9, 4.0, 3).reshape(u.shape); ww = np.clip(1 - np.clip(t, 0, 2) ** 1.1 * .92, 0, 1); f = np.clip((ww * .92 - np.abs(u + n * .95 * (t + .25)) * 1.15 + n * .85 + n2 * .50) * 1.35, 0, 1) * sst(-.16, .26, t + .18 * n2) * sst(1.20, .35, t + .55 * n); c = np.stack([np.clip(f * 2.2 - 1.60, 0, 1) * 150, np.clip(f * 1.55 - .34, 0, 1) * 225, np.clip(f * 2.0, 0, 1) * 252], -1); out[Y0:Y1, X0:X1] = np.maximum(out[Y0:Y1, X0:X1], c * np.clip(f * 2, 0, 1)[..., None])
    return cv2.GaussianBlur(out, (0, 0), W / 900)
def pon_humo(im, h, mask=None):
    a = h[..., 3:] / 255 * (1 if mask is None else mask[..., None]); o = im.astype("f"); o[..., :3] = o[..., :3] * (1 - a) + h[..., :3] * a; o[..., 3:] = np.maximum(o[..., 3:], a * 255); return np.clip(o, 0, 255).astype("u1")
def pon_fuego(im, f, mask=None, halo=.35):
    g = cv2.GaussianBlur(f, (0, 0), im.shape[1] / 55) * halo + cv2.GaussianBlur(f, (0, 0), im.shape[1] / 220) * .25; m = 1 if mask is None else mask[..., None]; o = im.astype("f") / 255; a = np.clip(f.max(-1, keepdims=True) / 255 * 1.15, 0, 1) * m; o[..., :3] = o[..., :3] * (1 - a) + np.clip(f / 255, 0, 1) * a; o[..., :3] = 1 - (1 - o[..., :3]) * (1 - np.clip(g * m / 255, 0, 1)); return np.clip(o * 255, 0, 255).astype("u1")
def cielo_pintado(W, H, arriba, abajo, nubes, sem, nublado=60, horizonte=.55, claro=(250, 240, 220), oscuro=(150, 145, 150), luz=(-.5, -.6, .6)):
    """Cielo con nubes en perspectiva: se aplastan hacia el horizonte y su lado iluminado mira a la luz."""
    y, x = np.mgrid[0:H, 0:W].astype("f"); t = np.clip(y / H / horizonte, 0, 1); g = np.array(arriba[::-1], "f") * (1 - t[..., None]) + np.array(abajo[::-1], "f") * t[..., None]; hz = 1.10 - t; cob = np.clip(sum(n[2] for n in nubes) / 1.5, .35, 1.0)
    def dens(dx=0.0, dy=0.0):
        z = 1 / np.maximum(hz + dy, .08); u = ((x / W - .5) * 1.7 + dx) * z ** .8; q = np.stack([u * 1.5 + sem * 1.7, z * 1.25 + sem, np.full_like(u, sem * .31)], -1).reshape(-1, 3).astype(F); w = fbm(q * v(.8, .8, 1) + 7, 1.0, 3)[:, None] * v(.55, .35, 0); return fbm(q + w, 1.25, 6).reshape(H, W)
    d = dens(); d2 = dens(luz[0] * .10, -luz[1] * .06); a = sst(.20 - .42 * cob, .52 - .42 * cob, d) * np.clip(1.15 - t ** 5 * .75, 0, 1) * sst(1.0, .93, t); s_ = np.clip(.50 + 1.55 * (d - d2) - .35 * sst(.1, .75, d), 0, 1)[..., None]; col = np.array(oscuro[::-1], "f") * (1 - s_) + np.array(claro[::-1], "f") * s_; col = col * (1 - .45 * t[..., None] ** 2) + np.array(abajo[::-1], "f") * .45 * t[..., None] ** 2; a = a[..., None] * .92; o = g * (1 - a) + col * a; return cv2.GaussianBlur(np.dstack([np.clip(o, 0, 255), np.full((H, W), 255, "f")]).astype("u1"), (0, 0), W / 1400)
# ── acabado de ilustración ──
def kuwahara(im, r):
    """Pinceladas planas con bordes limpios: cada punto toma el color del vecindario más uniforme."""
    f = im[..., :3].astype("f"); g = cv2.cvtColor(f / 255, cv2.COLOR_BGR2GRAY); k = r + 1; best = None; out = None; m = cv2.blur(f, (k, k)); mg = cv2.blur(g, (k, k)); v2 = cv2.blur(g * g, (k, k)) - mg * mg; H, W = g.shape; h = r // 2 + r % 2; W0 = np.zeros((H, W), "f"); O = np.zeros_like(f)
    for dx, dy in ((-h, -h), (h, -h), (-h, h), (h, h), (0, -h), (0, h), (-h, 0), (h, 0)): M = np.float32([[1, 0, dx], [0, 1, dy]]); mm = cv2.warpAffine(m, M, (W, H), borderMode=cv2.BORDER_REPLICATE); vv = cv2.warpAffine(v2, M, (W, H), borderMode=cv2.BORDER_REPLICATE); w = 1 / (1e-6 + np.maximum(vv, 0) * 900) ** 4 if False else np.exp(-np.maximum(vv, 0) * 4200) + 1e-5; W0 += w; O += mm * w[..., None]
    o = im.copy(); o[..., :3] = np.clip(O / W0[..., None], 0, 255).astype("u1"); return o
def papel(W, H, sem=3, borde=True):
    r = np.random.default_rng(sem); n = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype("f"), (0, 0), 1.1); n /= n.std(); a = np.ones((H, W), "f")
    if borde:
        y, x = np.mgrid[0:H, 0:W].astype("f"); w = cv2.resize(r.normal(0, 1, (H // 9 + 2, W // 9 + 2)).astype("f"), (W, H), interpolation=cv2.INTER_CUBIC) * W * .0016 + cv2.resize(r.normal(0, 1, (H // 60 + 2, W // 60 + 2)).astype("f"), (W, H), interpolation=cv2.INTER_CUBIC) * W * .0032; d = np.minimum(np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y)) + w - W * .009; a = np.clip(d / 1.6, 0, 1)
    return n, a
def acabado(im, tinta, grano, alfa, tono=None, r=3, viñeta=.16):
    H0 = im.shape[1]; o = oscurece(kuwahara(im, r) if r else im, tinta); f = o[..., :3].astype("f") / 255; g = f @ np.array([.114, .587, .299], "f")
    if tono: s_, l_ = (np.array(c[::-1], "f") / 255 for c in tono); f = f * (1 - .16) + (s_ * (1 - g[..., None]) + l_ * g[..., None]) * .16
    H, W = g.shape; y, x = np.mgrid[-1:1:H * 1j, -1:1:W * 1j].astype("f"); f *= (1 - viñeta * np.clip((x * x + y * y) - .55, 0, 1.4))[..., None]; f += (grano * (.013 if H0 > 1200 else .006))[..., None]; o[..., :3] = np.clip(f * 255, 0, 255); o[..., 3] = (alfa * 255).astype("u1"); return o

def zona(L, p): return np.array([c / d for c, d in zip(L.punto([p])[0], (L.w, L.h))])
def termina(L, n, cielo=None, lejos=(), cerca=(), llamas=(), niebla=None, tono=((38, 44, 62), (255, 236, 205)), r=4, tinta=.42, tras=(), sem=3):
    """Render por capas + cielo, humo detrás y delante, fuego, niebla con la distancia y acabado. lejos/cerca/llamas: (capa desde la que aparece, imagen)."""
    v = lambda k: (lambda c: c <= k); W, H = L.px, round(L.px * L.h / L.w); ims = []; tin = []; labs = []
    for k in range(n): ims.append(L.pinta(str(k), v(k))); L.guias(v(k), k); tin.append(L.tinta(1.0, tinta)); labs.append(L.lab.copy())
    lab = L.lab.copy(); gr, al = papel(W, H, sem); pasos = []; yy, xx = np.mgrid[0:H, 0:W].astype("f")
    for k, im in enumerate(ims):
        im = im.copy(); kk = kuwahara(im, max(2, round(r * W / 1800))); a = im[..., 3:].astype("f") / 255; far = cielo.copy() if cielo is not None else im
        for c, h in lejos: far = pon_humo(far, h) if k >= c else far
        o = far.astype("f"); o[..., :3] = o[..., :3] * (1 - a) + kk[..., :3] * a; o = o.astype("u1"); T = tin[k]
        if niebla: (qx, qy), rx, ry, f, col = niebla[:5]; en = 1.0 if len(niebla) < 6 else cv2.GaussianBlur(np.isin(labs[k], [0] + [L.pal[q] for q in niebla[5] if q in L.pal]).astype('f'), (0, 0), 1.0); h = np.dstack([np.full((H, W), c, "f") for c in col[::-1]] + [np.exp(-(((xx / W - qx) / rx) ** 2 + ((yy / H - qy) / ry) ** 2)) * f * en]); o = pon_humo(o, h); T = T * (1 - h[..., 3] / 255)
        for c, h in cerca:
            if k >= c: o = pon_humo(o, h); T = T * (1 - np.clip(h[..., 3] / 255 * 1.2, 0, 1))
        for c, f in llamas:
            if k >= c: o = pon_fuego(o, f)
        pasos.append(acabado(o, T, gr, al, tono, 0))
    def aire(nombre, m): i = max(L.pal.values()) + 1; L.pal[nombre] = i; L.lab[m] = i
    hs = [h[..., 3] > 140 for _, h in list(lejos)]
    if hs: aire("humo", np.logical_or.reduce(hs) & (lab == 0))
    if llamas: aire("incendio", np.maximum.reduce([f.max(-1) for _, f in llamas]) > 120)
    for nombre, m in tras: aire(nombre, m)
    if (L.lab == 0).any(): aire("cielo", L.lab == 0)
    cv2.imwrite(f"{TMP}/{L.k}-final.png", pasos[-1]); L.guarda(pasos)
SACOS = ["#2e2c33", "#4a3d30", "#6b5a45", "#3b4048", "#57524a", "#2a2422", "#705c48"]
def vecino(r, cerca, poses=("camina", "pie", "brazo", "charla", "corre"), mirando=None):
    """Una persona de Bogotá en 1948: traje, ruana, abrigo, camisa o vestido, con sombrero casi siempre."""
    k = int(r.integers(0, 14)); t = r.random(); muj = t > .82; tipo = "vestido40" if muj else "ruana" if t < .20 else "camisa" if t < .28 else "abrigo" if t < .40 else "traje"
    return dict(tipo=tipo, pose=str(r.choice(poses)), semilla=k % 6, mujer=muj, sombrero="" if muj else str(r.choice(["fieltro", "fieltro", "fieltro", "gorra", "paja", ""])), col=dict(saco=SACOS[k % 7], pantalon=SACOS[(k + 3) % 7], falda=["#6d2f35", "#3a4a5c", "#7a6a4a"][k % 3], sombrero=["#33291f", "#4a4034", "#1f1d20"][k % 3]), paso=.0125 if cerca else .021, tris=11000 if cerca else 3600)
