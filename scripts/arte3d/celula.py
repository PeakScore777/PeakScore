"""Células en corte: un cuenco de membrana abierto por arriba, con los orgánulos esculpidos asomando del citoplasma."""
from taller import *
def luces(L, f=1.0):
    L.cielo((.86, .90, .96), .62); L.luz("AREA", (-7, 9, 11), (0, 0, 0), 2300 * f, (1, .95, .88), 5); L.luz("AREA", (9, 1, 9), (0, 0, 0), 420 * f, (.84, .91, 1), 7); L.luz("AREA", (4, 9, -2), (0, 0, 0), 700 * f, (1, .95, .9), 3)
def paleta(L):
    m = L.mat; m("membrana", None, rug=.42, capa=.30, bump=.10, bf=22, bd=3); m("gel", "#a8d2cd", rug=.35, capa=.35, var=.10, varf=.6, bump=.10, bf=2.2); m("gelv", "#c3dca0", rug=.35, capa=.3, var=.10, varf=.6, bump=.10, bf=2.2); m("nucleo", None, rug=.45, capa=.25, bump=.08, bf=30); m("rer", "#5b79c9", rug=.45, capa=.2, var=.12, varf=3); m("rel", "#e7a765", rug=.42, capa=.25, var=.12, varf=3); m("ribo", "#243a7a", rug=.5); m("golgi", None, rug=.40, capa=.3); m("mito", None, rug=.42, capa=.3, bump=.06, bf=30); m("liso", "#8d5bb0", rug=.3, capa=.5, var=.2, varf=5, bump=.15, bf=16); m("centro", "#d8a531", rug=.45, capa=.2); m("fibra", "#e6efe9", rug=.6); m("ves", "#79b77c", rug=.35, capa=.4); m("pared", None, rug=.7, bump=.25, bf=18); m("vacuola", "#7fb9df", rug=.10, capa=1.0, var=.06, varf=.4); m("cloro", None, rug=.42, capa=.3, bump=.05, bf=30); m("adn", "#b03f52", rug=.4, capa=.3)
def tono(V, c, k=.10, f=6): return np.tile(rgb(c), (len(V), 1)) * (1 + k * fbm(V, f))[:, None]
S = lambda a, b: a if not BORRADOR else b
def nucleo(L, c, R, capa, tajo=True):
    c = v(*c); rn = np.random.default_rng(3)
    corte = lambda p: np.minimum(np.minimum(p[:, 0] - c[0] + .16 * R, p[:, 1] - c[1] + .30 * R), p[:, 2] - c[2] + .10 * R)
    n = 240; i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i; PO = c + R * np.stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph)], -1).astype(F); PO = PO[PO[:, 2] > c[2] - .2 * R]
    from scipy.spatial import cKDTree; kd = cKDTree(PO)
    def f(p): r = np.linalg.norm(p - c, axis=1); d = np.abs(r - R + .055) - .055; d = np.minimum(d, np.abs(r - R + .19) - .030); d = np.maximum(d, -9); q = kd.query(p)[0]; d = smin(d, np.maximum(np.abs(q - .062) - .022, np.abs(r - R) - .035), .02); d = np.maximum(d, np.where(r > R - .13, -(q - .040), -9)); return smax(d, corte(p), .02) + .006 * noise(p, 6)
    V, T, N = mesh(f, c - R - .1, c + R + .1, S(.026, .045)); r = np.linalg.norm(V - c, axis=1); C = np.where((r > R - .125)[:, None], tono(V, "#7f5fb0"), tono(V, "#b79ad6")); q = kd.query(V)[0]; C = np.where(((q < .095) & (r > R - .05))[:, None], rgb("#55388a"), C); L.malla("nucleo", V, T, L.mats["nucleo"], "nucleo", capa, C)
    V, T, N = mesh(lambda p: smax(smax(np.linalg.norm(p - c, axis=1) - R + .23, corte(p) + .10, .03), -9 * np.ones(len(p), F), .01) + .02 * fbm(p, 5), c - R, c + R, S(.035, .05)); L.malla("nucleoplasma", V, T, L.mats["nucleo"], "nucleo", capa, tono(V, "#d9c6ec", .16, 5))
    # cromatina: hebras enrolladas que asoman en el corte
    pts = []; 
    for k in range(13):
        a = c + v(*(rn.uniform((.02, -.12, .0), (.72, .62, .62)) * R)); q = [a]; d = rn.normal(0, 1, 3)
        for _ in range(16): d = d * .72 + rn.normal(0, .62, 3); d /= np.linalg.norm(d); b = q[-1] + v(*(d * .085)); o = b - c; b = c + o * min(1, (R * .80) / np.linalg.norm(o)); q.append(b)
        pts.append(q)
    def cr(p): return np.minimum.reduce([tube(p, q, [.027] * len(q), .02) for q in pts])
    V, T, N = mesh(lambda p: smax(cr(p), corte(p) * 0 + np.linalg.norm(p - c, axis=1) - R + .16, .01), c - v(.4, .5, .2) * R, c + R, S(.018, .03)); L.malla("cromatina", V, T, L.mats["adn"], "nucleo", capa)
    k = c + v(.34, .10, .22) * R; V, T, N = mesh(lambda p: ball(p, k, .34 * R) + .035 * fbm(p, 5), k - .45 * R, k + .45 * R, S(.024, .04)); L.malla("nucleolo", V, T, L.mats["nucleo"], "nucleolo", capa, tono(V, "#5e2f78", .30, 8))
def rugoso(L, c, R, capa, a0, a1, n=5, sep=.215, parte="reticulo-rugoso", sem=0):
    c = v(*c); A = lambda p: np.mod(np.arctan2(p[:, 1] - c[1], p[:, 0] - c[0]) - a0, 2 * np.pi); esp = a1 - a0; rn = np.random.default_rng(5 + sem)
    ri = lambda i, a: R + .26 + sep * i + .055 * np.sin(a * 6 + i * 1.7 + sem) + .03 * np.sin(a * 13 + i)
    def f(p):
        r = np.hypot(p[:, 0] - c[0], p[:, 1] - c[1]); a = A(p); d = np.full(len(p), 9., F)
        for i in range(n): m = .10 * i + .12 * np.sin(i * 2.1 + sem); ext = np.maximum(m - a, a - esp + m * .8) * R; z0 = c[2] - .15; al = .46 - .050 * i + .05 * np.sin(a * 5 + i); q = np.hypot(np.maximum(ext, 0), r - ri(i, a)); e = smax(q - .058, np.abs(p[:, 2] - z0) - al, .05); d = np.minimum(d, e)
        for k in range(7): ak = esp * (k + .6) / 7.4; d = smin(d, np.maximum(np.maximum(np.abs(a - ak) * R - .055, np.abs(p[:, 2] - c[2]) - .10), np.maximum(R + .28 - r, r - R - .26 - sep * (1 + k % (n - 1)))), .05)
        return d
    H = R + .26 + sep * n + .15; V, T, N = mesh(f, (c[0] - H, c[1] - H, c[2] - .7), (c[0] + H, c[1] + H, c[2] + .5), S(.030, .05)); L.malla("rer" + str(sem), V, T, L.mats["rer"], parte, capa)
    P = V[(N[:, 2] > .35) | (rn.random(len(V)) < .06)]; P = P[rn.permutation(len(P))][:S(1500, 700)]; granos(L, P + v(0, 0, .012), .030, "ribo", parte, capa)
def granos(L, P, r, mat, parte, capa):
    import mathutils; a = [(0, 0, 1), (.894, 0, .447), (.276, .851, .447), (-.724, .526, .447), (-.724, -.526, .447), (.276, -.851, .447), (.724, .526, -.447), (-.276, .851, -.447), (-.894, 0, -.447), (-.276, -.851, -.447), (.724, -.526, -.447), (0, 0, -1)]; t = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5), (0, 5, 1), (1, 6, 2), (2, 7, 3), (3, 8, 4), (4, 9, 5), (5, 10, 1), (6, 7, 2), (7, 8, 3), (8, 9, 4), (9, 10, 5), (10, 6, 1), (6, 11, 7), (7, 11, 8), (8, 11, 9), (9, 11, 10), (10, 11, 6)]; B0 = np.array(a) * r; V = (P[:, None] + B0[None]).reshape(-1, 3); T = (np.arange(len(P))[:, None, None] * 12 + np.array(t)[None]).reshape(-1, 3); L.malla("granos" + parte, V, T, L.mats[mat], parte, capa)
def liso(L, c, rad, capa, sem=4, n=44):
    rn = np.random.default_rng(sem); c = v(*c); P = [c]; E = []
    while len(P) < n:
        b = c + v(rn.uniform(-1, 1) * rad[0], rn.uniform(-1, 1) * rad[1], rn.uniform(-.05, .30)); 
        if ((b[0] - c[0]) / rad[0]) ** 2 + ((b[1] - c[1]) / rad[1]) ** 2 > 1: continue
        d = [np.linalg.norm(b - q) for q in P]
        if min(d) < .20: continue
        o = np.argsort(d)[:2 if rn.random() < .7 else 1]; E += [(len(P), k) for k in o if d[k] < .75]; P.append(b)
    seg = [tube_c(P[a], P[b], rn) for a, b in E]; V, T, N = mesh(lambda p: red(p, seg, .070), c - v(rad[0] + .25, rad[1] + .25, .35), c + v(rad[0] + .25, rad[1] + .25, .55), S(.028, .045)); L.malla("liso", V, T, L.mats["rel"], "reticulo-liso", capa)
def tube_c(a, b, rn): m = (a + b) / 2 + v(*rn.normal(0, .07, 3)); return [a, m, b]
def red(p, seg, r): 
    d = None
    for q in seg: e = tube(p, q, [r] * 3, .03); d = e if d is None else smin(d, e, .06)
    return d
def golgi(L, c, giro, capa, n=6, esc=1.0):
    c = v(*c); ca, sa = math.cos(giro), math.sin(giro); Rt = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]], F)
    def f(p):
        q = (p - c) @ Rt.T / esc; r = np.hypot(q[:, 0], q[:, 1] + 1.55); a = np.arctan2(q[:, 0], q[:, 1] + 1.55); d = np.full(len(p), 9., F)
        for i in range(n): w = .62 - .045 * abs(i - 2.2) + .03 * math.sin(i * 3); ri = 1.02 + .165 * i + .02 * np.sin(a * 9 + i * 2); e = np.maximum(np.abs(a) - w, 0) * r; bul = .046 + .045 * sst(w - .14, w, np.abs(a)); z = np.abs(q[:, 2]) - (.42 - .03 * abs(i - 2) + .04 * np.sin(a * 7 + i)); d = np.minimum(d, smax(np.hypot(e, r - ri) - bul, z, .06))
        return d * esc
    H = 1.35 * esc; V, T, N = mesh(f, c - H, c + H, S(.026, .045)); q = (V - c) @ Rt.T / esc; t = np.clip((np.hypot(q[:, 0], q[:, 1] + 1.55) - 1.0) / (.165 * n), 0, 1); C = mixc(np.tile(rgb("#2f8f77"), (len(V), 1)), np.tile(rgb("#8fce7f"), (len(V), 1)), t); L.malla("golgi", V, T, L.mats["golgi"], "golgi", capa, C); rn = np.random.default_rng(8)
    for _ in range(17): a = rn.uniform(-1.05, 1.05); r = 1.02 + rn.choice([-.22, .165 * n + .12, .165 * n * .5 + (0)]) + rn.normal(0, .06); a = a if abs(r - 1.5) > .5 else np.sign(a) * rn.uniform(.78, .95); q = np.array([r * math.sin(a), r * math.cos(a) - 1.55, rn.uniform(-.1, .22)]) * esc; o = c + v(*(Rt.T @ q)); s_ = rn.uniform(.055, .115) * esc; V, T, _ = mesh(lambda p: ball(p, o, s_), o - s_ * 1.3, o + s_ * 1.3, s_ * .22); L.malla("ves", V, T, L.mats["ves"], "golgi", capa)
def mitocondria(L, c, largo, ancho, giro, capa, partes=None, paso=None, crestas=None, altura=.12):
    """Cortada a lo largo: membrana externa, espacio, membrana interna plegada en crestas y matriz."""
    c = v(*c); ca, sa = math.cos(giro), math.sin(giro); Rt = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]], F); H = largo / 2 - ancho; loc = lambda p: (p - c) @ Rt.T; pr = partes or {}; g = ancho * .085; paso = paso or S(ancho / 21, ancho / 13); n = crestas or max(5, int(largo / ancho * 4.2)); caps = lambda q, r: np.hypot(np.hypot(np.maximum(np.abs(q[:, 0] - .04 * np.sin(q[:, 0] * 2)) - H, 0), q[:, 1] - ancho * .10 * np.sin(q[:, 0] / largo * 5)), q[:, 2]) - r; zc = ancho * altura
    out = lambda q: smax(np.abs(caps(q, ancho)) - g * .55, q[:, 2] - zc, g * .5)
    xs = np.linspace(-largo / 2 + ancho * .42, largo / 2 - ancho * .42, n); ri = ancho - g * 2.6
    def inn(q):
        d = np.abs(caps(q, ri)) - g * .42; w = q[:, 0] + ancho * .07 * np.sin(q[:, 1] / ancho * 5) 
        for i, x in enumerate(xs): lado = 1 if i % 2 else -1; y = q[:, 1] * lado; lim = ancho * (.42 + .16 * math.sin(i * 2.3)); e = np.hypot(w - x, np.maximum(y - lim, 0)) ; d = smin(d, np.maximum(np.abs(e - g * .62) - g * .40, np.maximum(caps(q, ri), -9)), g * .5) 
        for i, x in enumerate(xs): lado = 1 if i % 2 else -1; y = q[:, 1] * lado; lim = ancho * (.42 + .16 * math.sin(i * 2.3)); boca = np.maximum(np.maximum(np.hypot(w - x, np.maximum(y - lim, 0)) - g * .24, -caps(q, ri + g * .45) * 0 + caps(q, ri + g * .6)), -9); d = np.maximum(d, -boca)
        return smax(d, q[:, 2] - zc + g * .1, g * .3)
    mat_ = lambda q: smax(caps(q, ri - g * .2), q[:, 2] - zc + ancho * .30 + .02 * ancho * np.sin(q[:, 0] * 9), .01); b = v(largo / 2 + .1, ancho * 1.25, ancho * 1.2); m = max(b[0], b[1]); lo, hi = c - v(m, m, b[2]), c + v(m, m, b[2])
    for nom, fn, col, pk in (("ext", out, "#e2703a", "membrana-externa"), ("esp", lambda q: smax(smax(np.abs(caps(q, ancho - g * 1.5)) - g * .95, q[:, 2] - zc + ancho * .16, .01), -9 * np.ones(len(q), F), .01), "#f6cf9c", "espacio-intermembranoso"), ("int", inn, "#d9483b", "membrana-interna"), ("mat", mat_, "#f4b071", "matriz")):
        V, T, N = mesh(lambda p: fn(loc(p)), lo, hi, paso); C = tono(V, col, .10, 5 / ancho)
        if nom == "int" and partes: q = loc(V); cre = (caps(q, ri) < -g * 1.6); L.malla("mint", V, T[~cre[T].all(1)], L.mats["mito"], pr.get(pk, "mitocondria"), capa + 2, C); L.malla("mcre", V, T[cre[T].all(1)], L.mats["mito"], "crestas", capa + 2, C); continue
        L.malla("m" + nom, V, T, L.mats["mito"], pr.get(pk, "mitocondria"), capa + ({"ext": 0, "esp": 1, "int": 2, "mat": 3}[nom] if partes else 0), C)
    return dict(loc=loc, Rt=Rt, c=c, ri=ri, zc=zc, xs=xs, g=g)
def bola(L, c, r, mat, parte, capa, ruido=0): c = v(*c); V, T, _ = mesh(lambda p: ball(p, c, r) + ruido * fbm(p, 6), c - r * 1.25, c + r * 1.25, r / S(12, 8)); L.malla("bola", V, T, L.mats[mat], parte, capa)
def fibras(L, segs, r, mat, parte, capa):
    from persona import tubemesh, join; V, T, N, C = join([(*tubemesh(q, [r] * len(q), 6), np.ones((len(q) * 6, 3))) for q in segs]); L.malla("fibras" + parte, V, T, L.mats[mat], parte, capa)
