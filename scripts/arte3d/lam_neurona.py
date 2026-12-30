"""La neurona: soma abierto, dendritas con espinas, axón con vaina de mielina y terminales."""
from celula import *
L = Lamina("neuron", 1280, 600, 1500, spp=30, exposicion=.12); luces(L); paleta(L); rn = np.random.default_rng(12); L.mat("soma", None, rug=.42, capa=.3, bump=.10, bf=16); L.mat("mielina", None, rug=.40, capa=.35, bump=.06, bf=20)
SC = v(-3.95, .15, 0); seg = []
def rama(p, d, r, n, l, nivel):
    q = [p]; 
    for _ in range(n): d = d + v(*rn.normal(0, .26, 3)) * v(1, 1, .45); d = d / np.linalg.norm(d); q.append(q[-1] + d * l)
    rr = np.linspace(r, r * .52, len(q)); seg.append((np.array(q), rr))
    if nivel:
        for s_ in (-1, 1): a = s_ * rn.uniform(.35, .75); c, k = math.cos(a), math.sin(a); rama(q[-1], v(d[0] * c - d[1] * k, d[0] * k + d[1] * c, d[2] + rn.normal(0, .2)), rr[-1] * .92, max(2, n - 1), l * .86, nivel - 1)
        if rn.random() < .75 and n > 2: a = rn.choice([-1, 1]) * rn.uniform(.6, 1.1); c, k = math.cos(a), math.sin(a); rama(q[len(q) // 2], v(d[0] * c - d[1] * k, d[0] * k + d[1] * c, d[2]), rr[len(q) // 2] * .7, 2, l * .8, nivel - 1)
for a in (1.05, 1.85, 2.65, 3.35, 4.05, 4.85): u = v(math.cos(a), math.sin(a), rn.normal(0, .1)); rama(SC + u * .72, u, .215, 3, .36, 2)
AX = np.array([(-3.2, .02, 0), (-2.6, -.12, 0), (-1.2, -.30, 0), (.4, -.10, 0), (2.0, .16, 0), (3.5, .05, 0), (4.35, -.05, 0)], F); from scipy.interpolate import CubicSpline; AXs = CubicSpline(np.linspace(0, 1, 7), AX)(np.linspace(0, 1, 90)).astype(F); rax = np.interp(np.linspace(0, 1, 90), [0, .10, .16, 1], [.34, .155, .125, .11])
sm = lambda p: ell(p, SC, (.98, .88, .80)) + .03 * fbm(p, 1.6)
def den(p, only=None):
    d = np.full(len(p), 9., F)
    for q, r in seg: lo, hi = q.min(0) - .35, q.max(0) + .35; k = np.all((p > lo) & (p < hi), 1); e = np.full(len(p), 9., F); e[k] = tube(p[k], q, r, .04) if k.any() else 0; d = smin(d, e, .05)
    return d
tajo = lambda p: np.minimum(np.linalg.norm((p - SC - v(.0, .02, .0)) / v(.80, .70, 9), axis=1) - 1, 9) * .7
def cuerpo(p): d = smin(sm(p), tube(p, AXs[:14], rax[:14], .05), .18); return d
# soma con ventana
V, T, N = mesh(lambda p: cut(smin(cuerpo(p), den(p), .16), np.maximum(tajo(p), .06 - p[:, 2]), .03), (-5.1, -1.0, -.95), (-2.35, 1.3, 1.0), S(.030, .05)); C = np.where((sm(V) < -.03)[:, None] & (V[:, 2] > -.2)[:, None], tono(V, "#f3c9a0", .1), tono(V, "#d98a55", .14, 4)); L.malla("soma", V, T, L.mats["soma"], "soma", 0, C)
V, T, N = mesh(lambda p: smax(sm(p) + .12, p[:, 2] - .05 + .04 * fbm(p, 1.5), .03), SC - 1.1, SC + 1.1, S(.05, .08)); L.malla("somagel", V, T, L.mat("gelso", "#f6dcb8", rug=.35, capa=.3, var=.08), "soma", 0)
nucleo(L, SC + v(-.05, .06, .10), .40, 1); mitocondria(L, SC + v(.42, -.36, .10), .46, .105, .5, 1, paso=S(.011, .018)); mitocondria(L, SC + v(-.48, -.32, .10), .42, .10, -.6, 1, paso=S(.011, .018)); golgi(L, SC + v(.48, .34, .10), -1.0, 1, 4, .26)
P = v(*SC) + np.stack([rn.uniform(-.7, .7, 220), rn.uniform(-.62, .62, 220), np.full(220, .09)], -1).astype(F); P = P[(np.hypot(P[:, 0] - SC[0] + .05, P[:, 1] - SC[1] - .06) > .48) & (sm(P) < -.2)]; granos(L, P, .020, "ribo", "reticulo-rugoso", 1)
# dendritas con espinas
V, T, N = mesh(lambda p: np.maximum(smin(den(p), cuerpo(p), .16), -(np.linalg.norm(p - SC, axis=1) - .93)), (-6.45, -3.05, -1.1), (-1.6, 3.1, 1.1), S(.032, .055)); L.malla("dendritas", V, T, L.mats["soma"], "dendritas", 2, tono(V, "#d98a55", .14, 4)); es = V[rn.permutation(len(V))[:420]]; no = N[rn.permutation(len(V))[:1]]; kd = grad(den, es, .02); es, kd = es[den(es) < .03], kd[den(es) < .03]
from persona import tubemesh, join
Ve, Te, Ne, Ce = join([(*tubemesh([p - u * .01, p + u * .05, p + u * .075, p + u * .10], [.010, .009, .022, .004], 6), np.tile(rgb("#e3a06c"), (24, 1))) for p, u in zip(es, kd)]); L.malla("espinas", Ve, Te, L.mats["soma"], "dendritas", 2, Ce)
# axón, mielina y nodos
V, T, N = mesh(lambda p: np.maximum(tube(p, AXs[4:], rax[4:], .04) + .006 * fbm(p, 5), -(p[:, 0] + 3.02)), (-3.1, -.75, -.4), (4.6, .6, .4), S(.026, .045)); co = V[:, 0] < -2.35; C = tono(V, "#d98a55", .1); L.malla("axon", V, T[~co[T].all(1)], L.mats["soma"], "axon", 3, C); L.malla("cono", V, T[co[T].all(1)], L.mats["soma"], "cono-axonico", 3, C)
t = np.linspace(0, 1, 90); vain = [(.215, .345), (.375, .505), (.535, .665), (.695, .825)]
for k, (a, b) in enumerate(vain):
    q = AXs[(t >= a) & (t <= b)]; u = np.linspace(0, 1, len(q)); r = .30 * np.sin(np.pi * np.clip(u * .92 + .04, 0, 1)) ** .28; x0, x1 = q[0, 0], q[-1, 0]
    def fn(p):
        d = tube(p, q, r, .03) + .006 * np.sin(p[:, 0] * 30 + 3 * noise(p, 2)); 
        if k == 1: d = cut(d, np.maximum(np.maximum(x0 + .62 * (x1 - x0) - p[:, 0], .0 - p[:, 2]), -(tube(p, q, [.118] * len(q)))), .01); rr = tube(p, q, [0] * len(q)); d = np.maximum(d, np.where((p[:, 0] > x0 + .60 * (x1 - x0)) & (p[:, 2] < .03), -9, d))
        return d
    V, T, N = mesh(fn, q.min(0) - .36, q.max(0) + .36, S(.024, .04)); C = tono(V, "#8fb7dd", .10, 4)
    if k == 1: rr = tube(V, q, [0] * len(q)); cu_ = (V[:, 0] > x0 + .62 * (x1 - x0)) & (N[:, 2] > .8) & (V[:, 2] < .05); C = np.where((cu_ & (np.sin(rr * 160) > 0))[:, None], rgb("#4f7fb5"), C)
    L.malla(f"mielina{k}", V, T, L.mats["mielina"], "mielina", 3, C); g = q[len(q) // 2] + v(.05, .30, .06); V, T, N = mesh(lambda p: smin(ell(p, g, (.20, .085, .10)), tube(p, q, r * .98, .03) , .06), g - v(.32, .06, .2), g + v(.32, .16, .2), .02); L.malla(f"glia{k}", V, T, L.mats["mielina"], "glia", 3, tono(V, "#6f9ccb", .1))
for k in range(3): c = AXs[int((vain[k][1] + vain[k + 1][0]) / 2 * 89)]; V, T, N = mesh(lambda p: smax(np.abs(np.hypot(p[:, 1] - c[1], p[:, 2] - c[2]) - .125) - .020, np.abs(p[:, 0] - c[0]) - .055, .02), c - .2, c + .2, .016); L.malla(f"nodo{k}", V, T, L.mats["centro"], "nodo-ranvier", 4)
fin_ = []; e = AXs[-1]
for a, l in ((.85, 1.0), (.42, 1.25), (.05, 1.4), (-.36, 1.3), (-.80, 1.05)): d = v(math.cos(a), math.sin(a), rn.normal(0, .1)); m = e + d * l * .5 + v(0, .08 * np.sign(a), 0); f_ = e + d * l; fin_.append((np.array([e - v(.1, 0, 0), m, f_]), f_))
def term(p):
    d = np.full(len(p), 9., F)
    for q, b in fin_: d = smin(d, smin(tube(p, q, [.085, .055, .045], .04), ell(p, b, (.17, .135, .13)), .07), .05)
    return d
V, T, N = mesh(term, (4.1, -1.35, -.4), (6.25, 1.3, .4), S(.022, .04)); C = tono(V, "#d98a55", .12); b_ = np.min([np.linalg.norm(V - b, axis=1) for _, b in fin_], 0); C = mixc(C, np.tile(rgb("#c9573f"), (len(V), 1)), sst(.24, .13, b_)); L.malla("terminales", V, T, L.mats["soma"], "terminales", 4, C)
L.camara((0, -1.6, 15), (0, 0, 0), orto=13.05); vv = lambda k: (lambda c: c <= k); pasos = [L.pinta(str(k), vv(k)) for k in range(5)]; L.guias(vv(4))
fl = [[(-3.0, -.62, 0), (-1.9, -.82, 0), (-.7, -.86, 0)], [(-.2, -.84, 0), (.9, -.62, 0), (2.0, -.46, 0)], [(2.5, -.42, 0), (3.2, -.42, 0), (3.9, -.55, 0)]]
L.guarda(pasos + [None], {"flujo": {"parte": "impulso", "azul": [], "rojo": [L.punto(q) for q in fl]}})
