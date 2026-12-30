"""Célula animal abierta por arriba. Tamaños relativos ajustados para que cada orgánulo se reconozca; no está a escala."""
from celula import *
L = Lamina("animal-cell", 1100, 790, 1400, spp=48, exposicion=.12); luces(L); paleta(L); rn = np.random.default_rng(2)
def borde(p): a = np.arctan2(p[:, 1] / .72, p[:, 0]); w = 1 + .035 * np.sin(a * 3 + .6) + .022 * np.sin(a * 5 + 2) + .012 * np.sin(a * 9); return np.sqrt(p[:, 0] ** 2 + (p[:, 1] / .715) ** 2) / w
R0 = 5.0
def cuenco(p, off=0): r = borde(p); z = np.maximum(-p[:, 2], 0); return (np.sqrt(r * r + (z * 2.3) ** 2) - R0 - off) * .80
def memb(p): d = cuenco(p); s = np.abs(d + .13) - .13 + .010 * noise(p, 5); s = cut(s, np.maximum(np.abs(d + .13) - .022, -.055 - p[:, 2]), .02); return smax(s, np.maximum(p[:, 2] - .02 - .03 * noise(p * v(1, 1, 0), .8), -2.0 - p[:, 2]), .045)
V, T, N = mesh(memb, (-5.6, -4.1, -1.9), (5.6, 4.1, .2), S(.036, .06)); d = cuenco(V); C = np.where((d < -.13)[:, None], tono(V, "#f0a27f", .08), tono(V, "#dd6f55", .08)); C = np.where((np.abs(d + .13) < .030)[:, None], rgb("#f8d9b8"), C); L.malla("membrana", V, T, L.mats["membrana"], "membrana", 0, C)
P = v(*np.zeros(3)) + rn.normal(size=(0, 3)); Q = V[(d > -.02) & (N[:, 2] < .6)]; Q = Q[rn.permutation(len(Q))][:70]; [bola(L, q, rn.uniform(.05, .085), "liso" if i % 3 == 0 else "ves", "membrana", 0) for i, q in enumerate(Q)]
V, T, N = mesh(lambda p: smax(cuenco(p, -.25), p[:, 2] + .34 - .05 * fbm(p * v(1, 1, 0), .7), .03), (-5.2, -3.8, -1.7), (5.2, 3.8, 0), S(.06, .09)); L.malla("citoplasma", V, T, L.mats["gel"], "citoplasma", 1)
nucleo(L, (-.95, .10, .12), 1.36, 2); rugoso(L, (-.95, .10, .0), 1.36, 3, 1.95, 4.95, 5); liso(L, (-.35, -2.55, -.10), (1.55, .52), 3)
for c, l, w, g in (((2.35, -1.95, -.02), 1.75, .40, .35), ((3.55, .10, -.02), 1.55, .37, 1.25), ((-3.35, 1.95, -.02), 1.55, .36, .55), ((.75, 2.72, -.02), 1.5, .35, -.12)): mitocondria(L, c, l, w, g, 4)
golgi(L, (1.95, .95, .04), -.55, 5, esc=.92)
for c, r in (((-4.05, .35, .0), .25), ((4.25, -1.25, .0), .24), ((-2.6, -2.55, .0), .22), ((3.0, 2.05, .0), .23)): bola(L, c, r, "liso", "lisosoma", 6, .03)
for c, ax in (((-2.05, 2.62, .10), 0), ((-1.52, 2.50, .10), 1)):
    seg = []
    for k in range(9):
        for j in range(3): a = k * .698 + j * .17; r = .165 + j * .030; o = np.array([r * math.cos(a), r * math.sin(a)]); seg.append([v(c[0] + o[0], c[1] - .24, c[2] + o[1]), v(c[0] + o[0], c[1], c[2] + o[1]), v(c[0] + o[0], c[1] + .24, c[2] + o[1])] if ax == 0 else [v(c[0] - .24, c[1] + o[0], c[2] + o[1]), v(c[0], c[1] + o[0], c[2] + o[1]), v(c[0] + .24, c[1] + o[0], c[2] + o[1])])
    fibras(L, seg, .021, "centro", "centrosoma", 6)
seg = []
for _ in range(46):
    a = rn.uniform(0, 6.283); e = v(4.55 * math.cos(a), 3.22 * math.sin(a), -.30); b = v(-1.8 + rn.normal(0, .3), 2.5 + rn.normal(0, .2), -.28) if rn.random() < .5 else v(3.9 * math.cos(a + rn.uniform(.5, 1.3)), 2.7 * math.sin(a + rn.uniform(.5, 1.3)), -.30); m = (e + b) / 2 + v(rn.normal(0, .25), rn.normal(0, .25), .0); seg.append([e * (1 - t) ** 2 + 2 * m * t * (1 - t) + b * t * t for t in np.linspace(0, 1, 14)])
fibras(L, seg, .017, "fibra", "citoesqueleto", 6)
P = []
for _ in range(60): a = rn.uniform(0, 6.283); r = rn.uniform(.45, .92); c = v(4.7 * r * math.cos(a), 3.3 * r * math.sin(a), -.27); P += [c + v(*rn.normal(0, .11, 2), 0) for _ in range(6)]
P = np.array([p for p in P if np.hypot(p[0] + .95, p[1] - .1) > 2.7]); granos(L, P, .042, "ribo", "ribosomas", 6)
L.camara((0, -3.4, 15), (0, -.08, -.35), orto=11.25); vv = lambda k: (lambda c: c <= k); pasos = [L.pinta(str(k), vv(k)) for k in range(7)]; L.guias(vv(6)); L.guarda(pasos)
