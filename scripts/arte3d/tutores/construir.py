"""Arma a Simón y a Abril: piezas, oclusión, esqueleto, músculos → .blend editable y .glb para la clase.
python construir.py [simon|abril] [--solo-ver]"""
import sys, os, json
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import bpy, pickle, time
from cuerpo import *
import pelo
LISO = {"piel": (.52, 0, .3), "tela": (.92, 0, .2), "pelo": (.50, 0, .35), "ojo": (.12, 0, .5), "diente": (.28, 0, .4), "metal": (.28, .85, .5), "objeto": (.45, 0, .4), "brillo": (1, 0, 0)}
def cabeza(b, out, tr):
    c = b.cara; t0 = time.time(); V, T, N = surf(lambda p: c.f(p), (-1.25, -2.08, -1.10), (1.25, 1.30, 1.56), .0165, tr(27000)); print("cabeza", len(T), round(time.time() - t0)); M = c.musculos(V)
    V, N = alisar(V, T, N, sst(-1.40, -1.20, V[:, 1]) * sst(-.55, -.72, V[:, 1]) * sst(1.02, .86, V[:, 2])); C = 1 - c.dentro(V)[:, None] * (1 - rgb(c.mouthin) / rgb(c.skin)); a = np.full(len(V), b.id["cabeza"]); w = sst(-1.02, -1.80, V[:, 1]) * sst(1.0, .55, V[:, 2] + .0 * V[:, 1]); out["cabeza"] = Pieza(V * HS, T, N, C, "piel", (a, np.full(len(V), b.id["base"]), w), {k: d * HS for k, d in M.items()})
    g = lambda q: c.f(q, ears=False, neck=False)
    tex(out['cabeza'], c)
    def on(P):
        P = np.asarray(P, F).copy()
        for _ in range(60): P[:, 2] -= np.clip(g(P), -.1, .1) * .8
        return P
    # cejas: un volumen con pelitos, pegado a la frente
    L = []; br = rgb("#231610") if b.male else rgb("#1c100c")
    for sg in (-1, 1):
        u = np.linspace(0, 1, 18)
        if b.male: bx, by, w = .125 + .50 * u, c.brow + .015 + .045 * np.sin(np.clip(u * 1.25, 0, 1) * np.pi * .62) - .30 * np.clip(u - .55, 0, 1) ** 1.5, .052 * np.clip(u / .06 + .55, 0, 1) * (1 - np.clip((u - .45) / .55, 0, 1) ** 1.6 * .86)
        else: bx, by, w = .150 + .47 * u, c.brow + .030 + .052 * np.sin(np.clip(u, 0, 1) * np.pi * .82) - .12 * np.clip(u - .6, 0, 1) ** 1.4, .040 * np.clip(u / .08 + .5, 0, 1) * (1 - np.clip((u - .40) / .60, 0, 1) ** 1.5 * .88)
        P = on(np.stack([bx * sg, by, np.full(18, 1.45)], -1)); P[:, 2] += .004
        f = lambda p: tube(p * v(1, 1, 1), P, w * .62, .03) * 1.0 + .008 * np.sin((p[:, 0] * sg * .9 + p[:, 1] * 1.3) * 120)
        fl = lambda p: tube(np.stack([p[:, 0], p[:, 1], P[:, 2].mean() + (p[:, 2] - P[:, 2].mean())], -1), P, w * .62, .03)
        f2 = lambda p: smax(f(p), np.abs(g(p) - .004) - .030, .012); V, T, N = surf(lambda p: smax(tube(np.stack([p[:, 0], P[:, 1].mean() + (p[:, 1] - P[:, 1].mean()), p[:, 2]], -1), P, w, .03) + .0022 * np.sin((p[:, 0] * sg * .9 + p[:, 1] * 1.3) * 90), g(p) - .034, .02), P.min(0) - .09, P.max(0) + .09, .0125, tr(900)); L.append((V, T, N, np.tile(br, (len(V), 1)) * (1 + .25 * np.sin((V[:, :1] * sg * .9 + V[:, 1:2] * 1.3) * 90))))
    V, T, N, C = join(L); out["cejas"] = Pieza(V * HS, T, N, C, "pelo", b.bind(V, "cabeza"), {k: d * HS for k, d in c.musculos(V, ("cejaI", "cejaD", "penaI", "penaD", "cenoI", "cenoD")).items()}, ao=False)
    # pestañas
    L = []; ink = rgb("#130b09")
    for sg in (-1, 1):
        u = np.linspace(-c.ea * .96, c.ea * .98, 26); y = c.almond(u, 1); r = c.lid + .003; z = np.sqrt(np.maximum(r ** 2 - u ** 2 - y ** 2, 0)); P = (np.stack([u, y, z], -1) + c.E) * v(sg, 1, 1); k = np.clip(1 - ((u - .04) / (c.ea * 1.02)) ** 4, .1, 1) * (.0125 if b.male else .0175) + .001; V, T, N = tubemesh(P, k, 8); L.append((V, T, N))
        if not b.male:
            for q0, ln in ((.985, .125), (.90, .125), (.80, .110), (.70, .095), (.58, .080), (.44, .066), (.30, .052)): o = P[int(q0 * 25)]; dr = v(sg * (.25 + .75 * q0 ** 2), .55, .50); dr /= np.linalg.norm(dr); V, T, N = tubemesh([o - dr * .01, o + dr * ln * .5 + v(0, .002, 0), o + dr * ln + v(0, .022, 0)], [.0125, .0085, .0015], 6); L.append((V, T, N))
    V, T, N, C = join([(*q, np.tile(ink, (len(q[0]), 1))) for q in L]); D = c.musculos(V, ("parpadoI", "parpadoD", "asombroI", "asombroD")); out["pestanas"] = Pieza(V * HS, T, N, C, "pelo", b.bind(V, "cabeza"), {k: d * HS for k, d in D.items()}, ao=False)
    # dientes (arriba quietos, abajo con la mandíbula) y lengua
    def arco(up):
        y0 = c.my + (.052 if up else -.075); h = .058 if up else .040; w = .118 if b.male else .108
        def f(p): ax = np.abs(p[:, 0]); z = 1.090 - (0 if b.male else .02) - 1.35 * p[:, 0] ** 2 - (0 if up else .035); k = ax / w; g_ = .009 * np.exp(-((np.abs((k % 1) - .5) - .5) * w / .0085) ** 2); return smax(smax(np.abs(p[:, 2] - z) * .8 - .030, np.abs(p[:, 1] - y0) - h, .03), ax - .315, .03) + g_
        return f
    L = [surf(arco(k), (-.36, c.my - .16, .78), (.36, c.my + .15, 1.16), .0125, tr(1500 if k else 800)) for k in (1, 0)]; n = len(L[0][0]); V, T, N, C = join([(V, T, N, np.tile(rgb("#f7f1e6"), (len(V), 1)) * (.45 + .55 * sst(.33, .16, np.abs(V[:, 0])))[:, None]) for V, T, N in L]); J = np.zeros_like(V); J[n:, 1:] = giro(V[n:], .30); out["dientes"] = Pieza(V * HS, T, N, C, "diente", b.bind(V, "cabeza"), {"abre": J * HS}, ao=False)
    V, T, N = surf(lambda p: smin(ell(p, (0, c.my - .100, .885), (.215, .060, .20)), ell(p, (0, c.my - .13, .70), (.22, .08, .2)), .05) + .008 * np.exp(-(p[:, 0] / .02) ** 2), (-.3, c.my - .3, .4), (.3, c.my, 1.12), .02, tr(700)); J = np.zeros_like(V); J[:, 1:] = giro(V, .24); U = np.zeros_like(V); k = sst(.72, 1.02, V[:, 2]); U[:, 1] = .125 * k; U[:, 2] = -.02 * k; out["lengua"] = Pieza(V * HS, T, N, np.tile(rgb("#c25a55"), (len(V), 1)), "piel", b.bind(V, "cabeza"), {"abre": J * HS, "lengua": U * HS}, ao=False)
    for sg, L in ((-1, "I"), (1, "D")): out["ojo" + L], out["brillo" + L] = ojo(b, sg, L)
def alisar(V, T, N, w, n=14):
    V = V.copy(); k = np.zeros(len(V)); [np.add.at(k, T[:, i], 1) for i in range(3)]
    for _ in range(n): A = np.zeros_like(V); [np.add.at(A, T[:, i], V[T[:, (i + 1) % 3]]) for i in range(3)]; V = V + (w * .6)[:, None] * (A / k[:, None] - V)
    M = pelo.normales(V, T); k = np.clip(w * 3, 0, 1)[:, None]; N = N * (1 - k) + M * k; return V.astype(F), (N / np.linalg.norm(N, axis=1)[:, None]).astype(F)
def tex(p, c, px=1024):
    """La piel (rubor, pecas, labios) pintada de frente como textura: nítida aunque la malla sea ligera."""
    lo, hi = v(-1.12, -1.35), v(1.12, .89); x, y = np.meshgrid(lo[0] + (np.arange(px) + .5) / px * 2.24, hi[1] - (np.arange(px) + .5) / px * 2.24); Q = np.stack([x.ravel(), y.ravel(), np.full(px * px, 1.5)], -1).astype(F); h = 256; X = Q.reshape(px, px, 3)[::4, ::4].reshape(-1, 3).copy(); f = lambda q: c.f(q, solid=True, ears=False)
    for _ in range(40): X[:, 2] = np.maximum(X[:, 2] - f(X) * .8, -.2)
    from scipy.ndimage import zoom; Q[:, 2] = zoom(X[:, 2].reshape(h, h), 4, order=1).ravel(); p.tex = np.clip(c.color(Q), 0, 1).reshape(px, px, 3); p.uv = np.clip(np.stack([(p.V[:, 0] / HS - lo[0]) / 2.24, (p.V[:, 1] / HS - lo[1]) / 2.24], -1), .002, .998).astype(F)
def ojo(b, sg, L):
    c = b.cara; n = 56; I = .49 if b.male else .50; pu = .235; an = [0, .12, pu - .008, pu + .008, pu + .05, .33, .40, I - .05, I - .012, I + .012, I + .05, .75, 1.0, 1.35, 1.8]; a, k = rgb(c.iris[0]), rgb(c.iris[1]); n0 = rgb("#040202"); bl = rgb("#f4efe8"); K = [n0, n0, n0, a * .8, a * 1.2, k * .85, k * 1.05, k * .8, a * .5, rgb("#cdbfb4"), bl, bl, bl * .97, rgb("#e4d2ca"), rgb("#d5b5ab")]; V, C = [], []
    for t, q in zip(an, K):
        th = np.arange(n) / n * 2 * np.pi; r = c.er * (1 + .055 * np.exp(-(t / .44) ** 6)); V.append(np.stack([r * np.sin(t) * np.cos(th), r * np.sin(t) * np.sin(th), np.full(n, r * np.cos(t))], -1)); iris = pu + .01 < t < I; g = (1 - .42 * np.sin(th) + .20 * np.sin(th * 14 + 2 * np.sin(th * 3))) if iris else np.ones(n) * (1 - .16 * np.maximum(np.sin(th), 0) * (t >= I)); C.append(np.clip(np.asarray(q)[None] * g[:, None], 0, 1))
    T = [(i * n + j, (i + 1) * n + j, i * n + (j + 1) % n) for i in range(len(an) - 1) for j in range(n)] + [(i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n) for i in range(len(an) - 1) for j in range(n)]
    V = np.concatenate(V).astype(F); N = V / np.linalg.norm(V, axis=1)[:, None]; o = c.E * v(sg, 1, 1); bo = np.full(len(V), b.id["ojo" + L]); e = Pieza((V + o) * HS, np.array(T, np.int32), N, np.concatenate(C), "ojo", (bo, bo, np.zeros(len(V), F)), ao=False)
    VV, TT = [], []; R = c.er * 1.055 + .013  # la luz del cuarto en el ojo no gira con él
    for x, y, r in ((-.050, .062, .028), (.048, -.048, .0125)):
        z = np.sqrt(R * R - x * x - y * y); d = np.array([x, y, z]) / R; e1 = np.cross((0, 1, 0), d); e1 /= np.linalg.norm(e1); e2 = np.cross(d, e1); th = np.arange(20) / 20 * 2 * np.pi; i = sum(map(len, VV)); VV.append(np.concatenate([[d * R], d * R + r * (np.cos(th)[:, None] * e1 + np.sin(th)[:, None] * e2) - d * r * r / R / 2])); TT += [(i, i + 1 + j, i + 1 + (j + 1) % 20) for j in range(20)]
    VV = np.concatenate(VV).astype(F); h = np.full(len(VV), b.id["cabeza"]); return e, Pieza((VV + o) * HS, np.array(TT, np.int32), VV / np.linalg.norm(VV, axis=1)[:, None], np.ones((len(VV), 3), F), "brillo", (h, h, np.zeros(len(VV), F)), {"parpado" + L: -VV * np.where(VV[:, 1:2] > 0, .34, .08) * HS}, ao=False)
def piezas(q, k=1.0):
    b = Cuerpo(q); out = {}; tr = lambda n: int(n * k); cabeza(b, out, tr); up = v(0, b.lift, 0); body = {}; b.ropa(body, tr)
    f = lambda p: b.hand(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1)); lo = b.hw(np.array([[-.12, -.62, -.12], [.2, .43, .10], [-.12, .43, -.12], [.2, -.62, .12]])); V, T, N = surf(f, np.minimum(lo.min(0), b.el) - .08, np.maximum(lo.max(0), b.el) + .08, .0078, tr(7600)); C = b.handc(V); V2 = V * v(-1, 1, 1); V, T, N, C = join([(V, T, N, C), (V2, T[:, ::-1], N * v(-1, 1, 1), C)]); body["manos"] = Pieza(V, T, N, C, "piel", b.bind(V, "mano"))
    for n, p in body.items(): p.V = p.V + up; out[n] = p
    if b.male: V, T, N, C = pelo.simon(b.cara, tr(46000), rgb("#3b231d")); out["pelo"] = Pieza(V * HS, T, N, C, "pelo", b.bind(V, "cabeza"))
    else:
        V, T, N, C = pelo.abril(b.cara, tr(54000), rgb("#2b1712")); out["pelo"] = Pieza(V * HS, T, N, C, "pelo", b.bind(V, "cabeza"))
        def dots(P): x, y = P[:, 0] * 1.25, P[:, 1]; g = np.stack([x, y], -1) / .165; g[:, 0] += .5 * (np.floor(g[:, 1]) % 2); i = np.floor(g); j = np.stack([np.sin(i[:, 0] * 12.9 + i[:, 1] * 78.2), np.sin(i[:, 0] * 39.3 + i[:, 1] * 11.1)], -1) * .16; d = np.linalg.norm(g - i - .5 - j, axis=1) * .165; r = .020 + .012 * np.abs(np.sin(i[:, 0] * 5.1 + i[:, 1] * 3.3)); w = (np.sin(i[:, 0] * 91.7 + i[:, 1] * 47.3) > -.1); return sst(r + .008, r - .004, d), w
        def col(V): d, w = dots(V); C = np.tile(rgb("#f7b916"), (len(V), 1)); return mixc(C, np.where(w[:, None], rgb("#fff3cf"), rgb("#d9702a")), d)
        V, T, N = surf(pelo.banda, (-1.25, -.45, -1.1), (1.25, 2.0, 1.4), .020, tr(11000)); d = out["diadema"] = Pieza(V * HS, T, N, np.ones_like(V), "tela", b.bind(V, "cabeza"))
        # lunares como textura, en las medidas de la propia cinta (vuelta × ancho)
        ang = np.arctan2(V[:, 0], V[:, 1] * .6 + V[:, 2] * .8); t = (V - pelo.PB) @ pelo.NB; d.uv = np.clip(np.stack([ang / 5 + .5, t / 1.2 + .5], -1), 0, 1).astype(F); x, y = np.meshgrid((np.arange(1536) + .5) / 1536, 1 - (np.arange(384) + .5) / 384); an, tt = (x.ravel() - .5) * 5, (y.ravel() - .5) * 1.2; Q = (pelo.PB[None] * 0 + np.stack([np.sin(an), .6 * np.cos(an), .8 * np.cos(an)], -1)); Q = Q - (Q @ pelo.NB)[:, None] * pelo.NB + pelo.PB + tt[:, None] * pelo.NB; d.tex = np.clip(col(np.stack([an, tt], -1)), 0, 1).reshape(384, 1536, 3)
        L = []
        for sg in (-1, 1): th = np.linspace(0, 2 * np.pi, 41); o = v(sg * .895, -.80, -.02); V, T, N = tubemesh([o + v(.06 * sg * np.sin(a) + .02, .190 * np.cos(a), .175 * np.sin(a)) @ np.array([[.72, 0, -.69 * sg], [0, 1, 0], [.69 * sg, 0, .72]], F) for a in th], .034 * (1 + .25 * np.sin(np.clip(th - np.pi / 2, 0, np.pi)) ** 2) , 12); L.append((V, T, N, np.tile(rgb("#e8a92c"), (len(V), 1))))
        V, T, N, C = join(L); out["aretes"] = Pieza(V * HS, T, N, C, "metal", b.bind(V, "cabeza"), ao=False)
    b.bones = [(n, a, c if n == "cabeza" else c + up) for n, a, c in b.bones]; b.bones[1] = ("cabeza", "base", v(0, -.42, -.06)); return b, out
def hornear(P):
    """Oclusión ambiental con Cycles, guardada en los vértices: lo hondo del pelo, los pliegues y las comisuras se oscurecen de verdad."""
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 32; s.render.bake.target = "VERTEX_COLORS"; w = bpy.data.worlds.new("w"); s.world = w; w.light_settings.distance = .30; O = {}
    for k, p in P.items():
        if p.mat == "brillo": continue
        me = bpy.data.meshes.new(k); me.from_pydata(np.stack([p.V[:, 0], -p.V[:, 2], p.V[:, 1]], -1).tolist(), [], p.T.tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(p.T), bool)); me.color_attributes.new("ao", "FLOAT_COLOR", "POINT"); m = bpy.data.materials.new(k); m.use_nodes = True; me.materials.append(m); o = bpy.data.objects.new(k, me); s.collection.objects.link(o); O[k] = o
    for k, o in O.items():
        p = P[k]
        if not p.ao: continue
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.color_attributes.active_color_index = 0; bpy.ops.object.bake(type="AO"); a = np.empty(len(p.V) * 4, "f"); o.data.color_attributes["ao"].data.foreach_get("color", a); a = np.clip(a.reshape(-1, 4)[:, 0], 0, 1); lo = {"pelo": .10, "piel": .30}.get(p.mat, .26); a = lo + (1 - lo) * a ** (1.15 if p.mat == "pelo" else .9)
        if k == 'cabeza': y = p.V[:, 1] / HS; a = np.maximum(a, np.maximum(.86 * sst(-.86, -1.04, y), .78 * (p.C[:, 0] < .97)))
        p.A = a[:, None] ** (np.array([.72, 1.04, 1.16]) if p.mat == "piel" else np.ones(3))
if __name__ == "__main__":
    for q in [a for a in sys.argv[1:] if not a.startswith("-")] or ["simon", "abril"]:
        t = time.time(); b, P = piezas(q); hornear(P); pickle.dump((b.bones, b.id, {k: p.__dict__ for k, p in P.items()}), open(f"/tmp/{q}.pkl", "wb")); print(q, {k: len(p.T) for k, p in P.items()}, "total", sum(len(p.T) for p in P.values()), round(time.time() - t), "s")
