"""El pelo: mechones trazados sobre la hoja de referencia que luego se funden en UNA sola superficie (nada de piezas sueltas)."""
from cara import *
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import math, bpy
H = math.pi
def sweep(P, wid, thk, nrm, sides=36, surco=0.0, seed=0.0, k1=3.0, k2=8):
    P = np.asarray(P, float); n = len(P); tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9; N = np.asarray(nrm, float); N = N - (N * tg).sum(1)[:, None] * tg; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; B = np.cross(tg, N); a = np.linspace(0, 2 * H, sides, endpoint=False)
    g = 1.05 - surco * np.abs(np.sin(a * k1 + seed)) ** .6 - surco * .5 * np.abs(np.sin(a * k2 + seed * 2.1 + 2 * np.sin(np.linspace(0, 3, n))[:, None])); g = np.broadcast_to(g, (n, sides))
    V = P[:, None] + (np.cos(a) * g)[..., None] * B[:, None] * np.asarray(wid)[:, None, None] + (np.sin(a) * g)[..., None] * N[:, None] * np.asarray(thk)[:, None, None]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing="ij"); j2 = (j + 1) % sides; q = np.stack([i * sides + j, i * sides + j2, (i + 1) * sides + j2, (i + 1) * sides + j], -1).reshape(-1, 4); T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); V = V.reshape(-1, 3); c0, c1 = len(V), len(V) + 1
    r = np.arange(sides); r2 = (r + 1) % sides; T = np.concatenate([T, np.stack([np.full(sides, c0), r2, r], 1), np.stack([np.full(sides, c1), (n - 1) * sides + r, (n - 1) * sides + r2], 1)]); return np.concatenate([V, P[:1], P[-1:]]), T
def camino(C, n=44): C = np.asarray(C, float); k = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; return CubicSpline(k / k[-1], C, bc_type="natural")(np.linspace(0, 1, n))
class Pelo:
    def __init__(s, cara, seed): s.c = cara; s.L = []; s.r = np.random.default_rng(seed)
    def R(s, a, b): return float(s.r.uniform(a, b))
    def add(s, V, T, tono, u=None): s.L.append((np.asarray(V, float), T, np.full(len(V), tono) * (1 if u is None else u)))
    def ribbon(s, p, nr, w, seed, flat=.55, taper=1.7, surco=.150):
        n = len(p); u = np.linspace(0, 1, n); ww = w * np.clip(.45 + u / .22 * .55, 0, 1) * np.clip(1 - .86 * np.clip((u - .50) / .50, 0, 1) ** (taper + .7), .12, 1); V, T = sweep(p, ww, ww * flat, nr, 48, surco, seed); s.add(V, T, s.R(.82, 1.2), np.r_[np.repeat(.78 + .5 * u ** 1.3, 48), .8, 1.25])
    def sup(s, az, el):
        o = v(0, .36, .02); dr = np.array([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)]); t = np.linspace(.3, 1.7, 400); Q = (o + t[:, None] * dr).astype(F); h = s.c._b(np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]); return Q[np.argmax(h > 0)].astype(float), dr
    def fundir(s, vox, tris, color, smooth=2):
        """Todos los mechones → un volumen → una piel; el tono y las normales finas se conservan."""
        import fast_simplification as fs
        V, T, K, o = [], [], [], 0
        for a, b, k in s.L: V.append(a); T.append(b + o); K.append(k); o += len(a)
        V, T, K = np.concatenate(V), np.concatenate(T), np.concatenate(K); me = bpy.data.meshes.new("h"); me.from_pydata(V.tolist(), [], T.tolist()); me.validate(); ob = bpy.data.objects.new("h", me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = vox; q = ob.modifiers.new("t", "TRIANGULATE")
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); W = np.empty(len(e.vertices) * 3, "f"); e.vertices.foreach_get("co", W); W = W.reshape(-1, 3); X = np.empty(len(e.polygons) * 3, "i"); e.polygons.foreach_get("vertices", X); X = X.reshape(-1, 3); bpy.data.objects.remove(ob)
        # fuera las islas que quedaron por dentro o sueltas
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        g = coo_matrix((np.ones(len(X) * 2), (np.r_[X[:, 0], X[:, 1]], np.r_[X[:, 1], X[:, 2]])), (len(W), len(W))); _, lb = connected_components(g, False); big = np.argmax(np.bincount(lb)); keep = lb == big; idx = np.cumsum(keep) - 1; X = idx[X[keep[X[:, 0]]]]; W = W[keep]
        for _ in range(smooth):
            A = np.zeros_like(W); n = np.zeros(len(W)); [np.add.at(A, X[:, i], W[X[:, (i + 1) % 3]]) for i in range(3)]; [np.add.at(n, X[:, i], 1) for i in range(3)]; W = W + .45 * (A / n[:, None] - W)
        N0 = normales(W, X); NS = normales(V, T); a, b = fs.simplify(W.astype(F), X.astype(np.int32), target_count=tris, agg=3); k = cKDTree(W); d, i = k.query(a, 6); N = N0[i].mean(1); N /= np.linalg.norm(N, axis=1)[:, None]; _, j = cKDTree(V).query(a, 3); tono = K[j].mean(1); M = NS[j].mean(1); M *= np.sign((M * N).sum(1))[:, None]; h = (np.abs((M * N).sum(1)) > .55)[:, None] * .62; N = N * (1 - h) + M * h; N /= np.linalg.norm(N, axis=1)[:, None]; C = np.asarray(color)[None] * tono[:, None] * np.array([1.05, 1, .95]); print("pelo:", len(s.L), "mechones →", len(W), "→", len(b), "triángulos, islas fuera:", int((~keep).sum())); return a.astype(F), b.astype(np.int32), N.astype(F), np.clip(C, 0, 1)
def normales(V, T):
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def campo(f, lo, hi, st): V, T, N = mesh(f, lo, hi, st); return V, T
def simon(c, tris, color):
    s = Pelo(c, 7); R = s.R; CEN = np.array([0, .30, .02])
    def casco(p):
        x, y, z = p.T; a = np.abs(x); d = c._b(a, y, z) - .120 - .09 * sst(.75, 1.1, y); l = np.where(z > .62, .80 - 1.3 * np.maximum(a - .44, 0), np.where(z > .10, .40 - .86 * sst(.60, .26, z), .10 - 1.0 * sst(-.22, -.50, z))); return smax(d, l - y, .05)
    s.add(*campo(casco, (-1, -1.1, -1.25), (1, 1.5, 1.35), .035), .62)
    def lock(az, el, daz, del_, w, lift, curl, seed, off=.16, wave=.05, tip=.16):
        n = 44; u = np.linspace(0, 1, n); A = [s.sup(az + daz * t, el + del_ * t) for t in u]; nr = np.array([a[1] for a in A]); pts = np.array([a[0] for a in A]) + nr * (off + lift * np.sin(H * np.minimum(u * 1.1, 1)) + tip * np.maximum(u - .60, 0) ** 1.6 * 4.4)[:, None]
        tg = np.gradient(pts, axis=0); L = np.linalg.norm(tg, axis=1).sum(); tg /= np.linalg.norm(tg, axis=1)[:, None]; sd = np.cross(tg, nr); k = np.clip((u - .45) / .55, 0, 1); th = curl * 2.6 * k ** 1.6; pts = pts + sd * (wave * np.sin(u * 5.6 + seed) + np.sign(curl) * .22 * L * (1 - np.cos(th)))[:, None] + nr * (.09 * L * np.sin(np.abs(th)))[:, None]; s.ribbon(pts, nr, w, seed)
    for el, n, w, dl, lo, of in ((-.62, 7, .13, -.34, 2.42, .11), (-.38, 7, .155, -.46, 2.42, .13), (-.10, 8, .17, -.56, 2.42, .14), (.20, 8, .185, -.58, 2.42, .16), (.52, 8, .20, -.60, 2.42, .19), (.86, 9, .21, -.62, 2.30, .21), (1.22, 10, .22, -.58, 1.75, .24)):
        for i in range(n): g = i / (n - 1) * 2 - 1; az = H + g * (H - lo) + R(-.07, .07); sg = -1 if az < H else 1; lock(az, el + R(-.06, .06), -sg * R(.18, .34) if el < 1 else -sg * R(.0, .2), dl * 1.18 + R(-.05, .05), w * R(1.05, 1.25), R(.05, .10), R(.40, .80) * sg * (-1 if s.r.random() < .85 else 1), i * 1.7 + el * 9, of + R(-.04, .06), R(.05, .09), R(.12, .28))
    for sg in (-1, 1):  # patillas: nacen del casco y mueren en la piel, delante de la oreja
        k = np.linspace(0, 1, 12); V, T = sweep(np.c_[sg * (.690 + .030 * np.sin(k * 2.2)), .34 - .52 * k, .40 - .13 * k], .095 * (1 - k ** 2.2 * .60), .050 * (1 - k ** 1.4 * .80), np.tile([sg, 0, .3], (12, 1)), 36, .07, 2); s.add(V, T, .8)
    sh = lambda X, Y: .05 + 1.30 * math.sqrt(max(.03, 1 - (X / 1.16) ** 2 - ((Y - .42) / 1.20) ** 2))
    def front(px, w, off, seed): C = [((q[0] - 362) / 250, (430 - q[1]) / 250, sh((q[0] - 362) / 250, (430 - q[1]) / 250) + off + (q[2] if len(q) > 2 else 0)) for q in px]; p = camino(C); s.ribbon(p, p - CEN, w, seed)
    for px, w, off, sd in (
        ([(300, 95, -.45), (215, 120, -.2), (120, 190), (70, 270), (52, 330), (18, 352)], .19, -.05, 1.0), ([(200, 190, -.2), (115, 270), (75, 340), (62, 400), (92, 440), (128, 425)], .16, -.02, 2.2), ([(180, 260, -.1), (130, 330), (112, 390), (128, 445)], .12, .02, 3.1), ([(230, 150, -.1), (140, 230, .02), (88, 300, .04), (52, 312, .03), (30, 288)], .14, .02, 1.7),
        ([(470, 110, -.4), (555, 150, -.1), (610, 235), (645, 310), (668, 300)], .19, -.05, 4.4), ([(500, 190, -.2), (560, 270), (590, 340), (600, 400), (560, 440)], .16, .0, 5.0), ([(478, 205, -.05), (520, 260), (545, 330), (548, 400)], .11, .02, 6.1), ([(530, 200, -.1), (600, 270), (640, 350), (640, 395), (608, 412)], .14, -.02, 5.6),
        ([(420, 70, -.7), (520, 70, -.3), (590, 118), (624, 165), (604, 205), (578, 190)], .155, .04, 7.7), ([(420, 60, -.8), (320, 45, -.4), (215, 85, -.1), (140, 140), (92, 135), (88, 100)], .18, .04, 8.2), ([(330, 105, -.3), (220, 130, -.1), (140, 190), (90, 215), (62, 196)], .15, .06, 8.9),
        ([(480, 75, -.8), (400, 42, -.4), (310, 60, -.1), (240, 95), (178, 100), (172, 70)], .17, .10, 9.3), ([(440, 60, -.6), (500, 75, -.1), (520, 140), (512, 205), (530, 262)], .17, .06, 10.4), ([(470, 48, -.7), (390, 22, -.45), (300, 32, -.25), (255, 62, -.1), (238, 48)], .15, .06, 9.9),
        ([(470, 70, -.5), (350, 90, .0), (235, 160, .05), (150, 232, .04), (178, 284, .05), (262, 268, .08), (300, 236, .09)], .19, .10, 11.5), ([(430, 80, -.3), (330, 125, .05), (240, 190, .08), (200, 250, .06), (262, 272, .06)], .15, .16, 12.2),
        ([(500, 100, -.4), (430, 105, .06), (378, 160, .14), (366, 235, .10), (340, 295, .06), (288, 312, .08), (262, 284, .10)], .165, .15, 13.6), ([(505, 110, -.35), (470, 130, .05), (440, 170, .10), (446, 214, .06), (492, 228, .02)], .15, .10, 14.8), ([(400, 100, .0), (330, 150, .12), (290, 215, .12), (300, 268, .09)], .10, .17, 15.5)): front(px, w, off, sd)
    def side(px, w, off, seed, sg):
        C = []
        for q in px: Z, Y = (417 - (q[0] - 720)) / 250, (430 - q[1]) / 250; X = .07 + max(math.sqrt(max(.02, 1 - ((Z - .02) / 1.34) ** 2 - ((Y - .42) / 1.22) ** 2)), float(c.w(np.clip(Y, -1.05, 1.2))) * .55); C.append((sg * (X + off + (q[2] if len(q) > 2 else 0)), Y + (0 if sg < 0 else .03 * math.sin(seed)), Z + (0 if sg < 0 else .05 * math.cos(seed * 2))))
        p = camino(C); s.ribbon(p, p - CEN, w, seed)
    for sg in (-1, 1):
        for px, w, off, sd in (
            ([(1235, 400), (1262, 470), (1252, 560), (1215, 655, .05)], .12, -.10, 1.3), ([(1240, 380), (1300, 470), (1318, 560), (1300, 625, .08), (1322, 640, .1)], .14, -.03, 2.1), ([(1190, 350), (1290, 410), (1365, 490), (1395, 535, .05), (1425, 520, .08)], .15, .0, 3.7), ([(1215, 440), (1262, 520), (1268, 610), (1240, 670, .05), (1258, 690, .07)], .11, -.06, 1.9),
            ([(1050, 318), (1110, 372), (1190, 378), (1262, 392), (1300, 372, .06)], .125, -.03, 4.2), ([(1180, 270), (1290, 310), (1375, 380), (1432, 392, .06), (1452, 362, .1)], .16, .02, 5.5), ([(1005, 270, -.05), (1050, 345), (1125, 368), (1190, 322, .06), (1204, 288, .1)], .15, .03, 6.4),
            ([(1140, 160), (1260, 200), (1370, 262), (1440, 288, .04), (1468, 258, .08)], .17, .05, 7.3), ([(1060, 170), (1160, 235), (1250, 290), (1322, 298, .05), (1342, 268, .09)], .16, .07, 8.8), ([(965, 180), (1010, 255), (1085, 268), (1150, 218, .06), (1166, 182, .1)], .16, .08, 9.1),
            ([(1080, 80), (1200, 85), (1310, 130), (1385, 178, .03), (1406, 160, .08)], .18, .06, 10.7), ([(975, 120), (1060, 120), (1140, 165), (1206, 206, .04), (1232, 188, .08)], .17, .10, 11.9), ([(1020, 220), (1090, 292), (1175, 312), (1240, 262, .05), (1246, 232, .08)], .12, .11, 12.7)): side(px, w, off, sd, sg)
    return s.fundir(.0125, tris, color, 1)
# ── Abril ──
NB = v(0, .61, -.79) / np.linalg.norm(v(0, .61, -.79)); PB = v(0, .72, .32)
def banda(p):
    """Diadema con pliegues y su nudo."""
    m = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); h = ell(m, (0, .16, .02), (1.075, 1.285, 1.20)); t = (p - PB) @ NB; w = .215 - .06 * sst(.55, 1.05, m[:, 0]); d = np.maximum(np.abs(h) - .030, np.abs(t) - w) - .030 + .013 * np.sin(t * 30 + 2.0 * noise(p, 1.6)) + .006 * np.sin(t * 71 + 3 * noise(p, 2.2)); d = smax(d, -(p[:, 1] + .30), .04)
    k = v(.52, 1.36, .78); kn = ell(p, k, (.115, .115, .175))
    for a in ((-.15, .33, -.06), (.38, -.15, .03)):
        a = v(*a); g = p.copy(); g[:, 2] = k[2] + (p[:, 2] - k[2]) * 1.45; q = (g - k) @ np.cross(a / np.linalg.norm(a), v(0, 0, 1)); lobe = tube(g, [k, k + a * .35, k + a * .78, k + a * 1.12], [.040, .125, .185, .120], .04) / 1.2 + .005 * np.cos(q * 30) * sst(.05, .2, np.linalg.norm(g - k, axis=1)); kn = smin(kn, lobe, .012)
    return smin(d, kn, .04)
def abril(c, tris, color):
    s = Pelo(c, 21); R = s.R; C0 = np.array([0, .24, -.30])
    vol = lambda p: smax(smin(ell(p, (0, .34, -.30), (1.52, 1.34, 1.52)), ell(p, (0, -.42, -.48), (1.36, .72, 1.18)), .3), -(p[:, 1] + 1.16), .15)
    cara = lambda p: np.minimum(np.minimum(np.where(p[:, 1] > .1, .80, .93) - np.abs(p[:, 0]), p[:, 2] + .22), .93 - p[:, 1])   # hueco de la cara: >0 dentro
    delante = lambda p: (p - PB) @ NB < .02
    def nucleo(p): x, y, z = p.T; d = vol(p) + .13 + .07 * noise(p, 3.6); d = np.maximum(d, .10 - (p - PB) @ NB - .0); return smax(d, -np.maximum(ell(p, (0, -.75, .55), (.95, 1.0, .82)), -1) if False else np.minimum(.02 - c._b(np.abs(x), y, z), 9) * 0 - 9, .02) if False else d
    s.add(*campo(nucleo, (-1.6, -1.2, -1.9), (1.6, 1.75, 1.2), .05), .55)
    # casquete bajo la diadema, hasta la línea de nacimiento
    def raiz(p): x, y, z = p.T; a = np.abs(x); return smax(c._b(a, y, z) - .075, np.where(z > .45, 1.02 - .75 * np.maximum(a - .30, 0), .55 - .9 * sst(.45, .05, z)) - y, .05)
    s.add(*campo(raiz, (-1.1, -.5, -1.2), (1.1, 1.5, 1.4), .04), .5)
    def rizo(P, n, eje, L, r0, r1, vueltas, ph, sd, tono, m=46):
        t = np.linspace(0, 1, m); a = np.cross(eje, [.3, .5, .81] if n is None else n); a /= np.linalg.norm(a); b = np.cross(eje, a); th = ph + sd * t * vueltas * 2 * H; rad = r0 * (1 - .30 * t); q = P + eje * ((t - .18) * L)[:, None] + (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b * (.5 if n is not None else 1)) * rad[:, None]; w = r1 * np.interp(t, [0, .10, .8, .93, 1], [.6, 1, .95, .7, .16]); V, T = sweep(q, w, w * .80, q - C0, 24, .13, ph, 2.5, 5); s.add(V, T, tono, np.r_[np.repeat(.82 + .4 * t, 24), .8, 1.2])
    D = s.r.normal(size=(12000, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; Q = (C0 + D * 2.2).astype(F)
    for _ in range(40): Q = Q - (D * vol(Q)[:, None] * .7).astype(F)
    ok = ~delante(Q - NB * .16) & (Q[:, 1] > -1.12) & (banda(Q) > .06); ok &= ~((np.abs(Q[:, 0]) < .84) & (Q[:, 2] > .30) & (Q[:, 1] < 1.0)); Q = Q[ok]; pts = []
    for q in Q:
        if not pts or np.min(np.linalg.norm(np.array(pts) - q, axis=1)) > .235: pts.append(q)
    Z0 = PB + NB * .26; e1 = np.array([1., 0, 0]); e2 = np.cross(NB, e1); G = [Z0 + e1 * r0 * math.cos(t) + e2 * r0 * math.sin(t) for r0 in np.arange(1.0, 1.75, .17) for t in np.arange(0, 6.28, .20 / r0)]; G = [g for g in G if vol(np.array([g], F))[0] < -.03 and banda(np.array([g], F))[0] > .05 and g[1] > -.75]; cara0 = len(pts); pts += G
    for ip, P in enumerate(pts):
        n = P - C0; n /= np.linalg.norm(n)
        if ip >= cara0: n = n * .7 - np.asarray(NB) * .7; n /= np.linalg.norm(n)
        top = n[1] > .72; tt = np.cross(n, s.r.normal(size=3)); tt /= np.linalg.norm(tt); g = np.array([0, -1.0, 0]); g = g - (g @ n) * n; g = g / max(np.linalg.norm(g), .3); g = tt if top else g; lat = np.cross(n, g); eje = g * R(.75, 1.0) + n * (0 if top else R(.0, .20)) + lat * R(-.30, .30); eje /= np.linalg.norm(eje); k = R(0, 1); big = k > .30
        rizo(P - n * R(.05, .13), n, eje, R(.66, .92) if big else R(.44, .60), R(.10, .135) if big else R(.08, .10), R(.105, .132) if big else R(.076, .095), R(1.1, 1.6), R(0, 6.28), s.r.choice([-1, 1]), R(.75, 1.25))
        if s.r.random() < .55: lt = lat * R(-1, 1) + n * (.05 if top else .30) + g * .6; lt /= np.linalg.norm(lt); rizo(P + n * R(-.05, .02) + lat * R(-.12, .12), n, lt, R(.24, .34), R(.075, .100), R(.050, .066), R(1.0, 1.4), R(0, 6.28), s.r.choice([-1, 1]), R(.8, 1.35))
    # rizos sueltos de la frente y las sienes, delante de la diadema (px de la hoja de frente)
    for px, py, L, w, dx, dz in ((300, 112, .30, .050, -.5, .20), (274, 120, .34, .054, -.55, .16), (254, 138, .36, .056, -.35, .10), (240, 166, .40, .056, -.15, .04), (229, 196, .42, .054, .0, .0), (232, 226, .30, .044, .1, .02), (326, 104, .28, .048, .35, .24), (352, 106, .32, .052, .55, .20), (378, 118, .36, .056, .50, .16), (398, 140, .38, .056, .30, .10), (412, 168, .40, .054, .12, .04), (424, 198, .42, .054, .0, .0), (422, 230, .30, .044, -.1, .02), (288, 104, .22, .040, -.2, .24), (364, 100, .22, .040, .2, .24), (264, 112, .40, .050, -.45, .20), (246, 134, .42, .052, -.30, .12), (234, 160, .44, .052, -.1, .05), (390, 118, .40, .050, .45, .18), (410, 146, .42, .052, .28, .10), (420, 176, .44, .052, .1, .04), (312, 98, .30, .046, .1, .26), (338, 96, .28, .046, -.2, .26), (232, 212, .40, .05, .05, .0), (424, 214, .40, .05, -.05, .0), (246, 184, .26, .040, .2, .10), (408, 186, .26, .040, -.2, .10)):
        X, Y = (px - 331) / 100, (210 - py) / 100; zz = np.linspace(1.6, -.4, 400); h = c._b(np.full(400, abs(X), F), np.full(400, Y, F), zz.astype(F)); i = np.argmax(h < .06); z = zz[i] if (h < .06).any() else -.02; P = np.array([X, Y, z + .05]); tb = (P - PB) @ NB; e = np.array([dx, -1, dz * .5]); e /= np.linalg.norm(e); 
        if tb > -.27:
            P = P - np.asarray(NB) * (tb + .27); zz = np.linspace(1.6, -.4, 400); h = c._b(np.full(400, abs(P[0]), F), np.full(400, P[1], F), zz.astype(F)); P[2] = (zz[np.argmax(h < .07)] if (h < .07).any() else P[2]) + .05
        rizo(P, None, e, L * 1.22, w * 1.5, w * 1.42, R(1.0, 1.5), R(0, 6.28), 1 if X < 0 else -1, R(.85, 1.2))
    return s.fundir(.0130, tris, color, 1)
