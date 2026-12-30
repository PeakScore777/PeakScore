"""Célula vegetal abierta: pared rígida, vacuola central y cloroplastos con sus granas. No está a escala."""
from celula import *
L = Lamina("plant-cell", 1100, 790, 1400, spp=28, exposicion=.12); luces(L); paleta(L); rn = np.random.default_rng(6)
def caja2(p, h, w, r): q = np.stack([np.abs(p[:, 0]) - h + r + .10 * np.sin(p[:, 1] * .9), np.abs(p[:, 1]) - w + r + .08 * np.sin(p[:, 0] * .8)], -1); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
HX, HY = 5.05, 3.5
def capa_(p, a, b, techo, ruido=.01): d = caja2(p, HX, HY, .85); s = np.abs(d + (a + b) / 2) - (b - a) / 2 + ruido * fbm(p, 4); return smax(s, np.maximum(p[:, 2] - techo, -1.5 - p[:, 2]), .05)
V, T, N = mesh(lambda p: capa_(p, 0, .42, .06, .035), (-5.4, -3.9, -1.5), (5.4, 3.9, .2), S(.036, .06)); d = caja2(V, HX, HY, .85); C = tono(V, "#7da544", .20, 3); C = C * (1 - .22 * np.exp(-((d + .21) / .03) ** 2))[:, None]; L.malla("pared", V, T, L.mats["pared"], "pared", 0, C)
V, T, N = mesh(lambda p: capa_(p, .46, .62, -.02), (-5, -3.4, -1.4), (5, 3.4, .1), S(.034, .06)); L.malla("membrana", V, T, L.mats["membrana"], "membrana", 1, tono(V, "#e8a05f", .08)); V, T, N = mesh(lambda p: smax(caja2(p, HX - .60, HY - .60, .6), np.maximum(p[:, 2] + .34 - .04 * fbm(p * v(1, 1, 0), .7), -1.4 - p[:, 2]), .03), (-4.8, -3.2, -1.4), (4.8, 3.2, 0), S(.06, .09)); L.malla("citoplasma", V, T, L.mats["gelv"], "citoplasma", 1)
nucleo(L, (-3.05, 1.28, .05), 1.02, 2)
vac = lambda p: smin(ell(p, (1.35, -.05, -.25), (2.45, 1.45, .75)), ell(p, (-.4, -.55, -.30), (1.35, 1.10, .62)), .6) + .05 * fbm(p, 1.1); V, T, N = mesh(vac, (-2.2, -2.0, -1.2), (4.2, 1.8, .7), S(.045, .07)); L.malla("vacuola", V, T, L.mats["vacuola"], "vacuola", 3)
def cloro(c, l, w, g, capa):
    c = v(*c); ca, sa = math.cos(g), math.sin(g); Rt = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]], F); loc = lambda p: (p - c) @ Rt.T; e = lambda q, k: ell(q, (0, 0, 0), (l / 2 - k, w / 2 - k, w * .42 - k)); zc = .10
    for nom, fn, col in (("ext", lambda q: smax(np.abs(e(q, .025)) - .022, q[:, 2] - zc, .02), "#4f8f33"), ("int", lambda q: smax(np.abs(e(q, .095)) - .020, q[:, 2] - zc, .02), "#6fae45"), ("est", lambda q: smax(e(q, .11), q[:, 2] - zc + .22, .02), "#b5d77a")): V, T, N = mesh(lambda p: fn(loc(p)), c - l * .56, c + l * .56, S(.026, .045)); L.malla("cl" + nom, V, T, L.mats["cloro"], "cloroplasto", capa, tono(V, col, .10))
    G = [(x, y) for x in np.linspace(-l * .33, l * .33, 5) for y in ((-w * .13, w * .15) if abs(x) < l * .25 else (0,))]
    def gr(q):
        d = np.full(len(q), 9., F)
        for i, (x, y) in enumerate(G):
            h = np.clip(np.round((q[:, 1] - y) / .052), -2, 2); d = np.minimum(d, np.hypot(np.maximum(np.hypot(q[:, 0] - x, q[:, 2] + .06) - l * .058, 0), (q[:, 1] - y - h * .052)) - .021)
            if i: a, b = G[i - 1]; d = np.minimum(d, cap(q, (a, b, -.05), (x, y, -.05), .015))
        return d
    V, T, N = mesh(lambda p: gr(loc(p)), c - l * .5, c + l * .5, S(.016, .028)); L.malla("clg", V, T, L.mats["cloro"], "cloroplasto", capa, tono(V, "#2c6b24", .10))
for c, l, w, g in (((.2, 2.28, .0), 1.75, .92, .05), ((2.6, 2.20, .0), 1.7, .9, -.10), ((3.95, -1.95, .0), 1.55, .88, .85), ((-.9, -2.35, .0), 1.75, .9, .06), ((1.5, -2.32, .0), 1.65, .88, -.08)): cloro(c, l, w, g, 4)
for c, l, w, g in (((-3.75, -.75, -.02), 1.2, .29, 1.35), ((4.05, .95, -.02), 1.2, .28, 1.5)): mitocondria(L, c, l, w, g, 5)
rugoso(L, (-3.05, 1.28, .0), 1.02, 5, 4.35, 6.35, 4, .175); golgi(L, (-2.75, -1.75, .04), .3, 6, 5, .70)
P = np.array([(rn.uniform(-4.2, 4.2), rn.uniform(-2.7, 2.7), -.28) for _ in range(420)], F); P = P[(vac(P) > .15) & (np.hypot(P[:, 0] + 3.05, P[:, 1] - 1.28) > 1.9)]; granos(L, P, .035, "ribo", "", 6)
L.camara((0, -3.4, 15), (0, -.05, -.35), orto=11.25); vv = lambda k: (lambda c: c <= k); pasos = [L.pinta(str(k), vv(k)) for k in range(7)]; L.guias(vv(6)); L.guarda(pasos)
