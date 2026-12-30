"""Simón y Abril: cuerpo, ropa, pelo y manos con huesos. Diseño propio de OmegaX."""
from sdf import *
from rostro import Rostro
import fast_simplification

def poly(x, y, pts):
    """Distancia con signo a un polígono (patrones de solapas, petos y bolsillos)."""
    P = np.array(pts, F); d = np.full(x.shape, 1e9, F); s = np.ones(x.shape, F); n = len(P); j = n - 1
    for i in range(n):
        ex, ey = P[j] - P[i]; wx, wy = x - P[i, 0], y - P[i, 1]; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        a, b, c = y >= P[i, 1], y < P[j, 1], ex * wy > ey * wx; flip = (a & b & c) | (~a & ~b & ~c); s = np.where(flip, -s, s); j = i
    return s * np.sqrt(d)
class Pieza:
    def __init__(s, V, T, N, C, mat, bones=None, morphs=None, ao=True): s.V, s.T, s.N, s.C, s.mat, s.B, s.M, s.ao = V.astype(F), T, N.astype(F), C.astype(F), mat, bones, morphs or {}, ao; s.tex = None
def simplify(V, T, n):
    if len(T) <= n: return V, T
    for agg in (1, 2, 3, 4, 5, 7):  # la más cuidadosa que llegue al tamaño pedido
        a, b = fast_simplification.simplify(V.astype(F), T.astype(np.int32), target_count=n, agg=agg)
        if len(b) <= n * 1.06: break
    return a.astype(F), b.astype(np.int32)
def surf(f, lo, hi, step, tris):
    V, T, _ = mesh(f, lo, hi, step); V, T = simplify(V, T, tris); N = grad(f, V); V = V - N * np.clip(f(V), -step, step)[:, None]; return V, T, grad(f, V, max(.004, step * .7))
def rgb(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)  # lineal
def mixc(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
def tubemesh(pts, rad, sides=6, flat=1.0, up=None, cap_end=True):
    """Mechones, rizos, pestañas: un tubo afinado por una línea."""
    P = np.array(pts, F); n = len(P); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; u = np.array(up if up is not None else (0.3, 0.9, 0.2), F); V = []; N = []
    for i in range(n):
        a = np.cross(t[i], u); a /= np.linalg.norm(a) + 1e-9; b = np.cross(a, t[i]); u = b
        th = np.arange(sides) / sides * 2 * np.pi; V.append(P[i] + rad[i] * (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b * flat)); N.append(np.cos(th)[:, None] * a * flat + np.sin(th)[:, None] * b)
    V = np.concatenate(V); N = np.concatenate(N); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; T = []
    for i in range(n - 1):
        for k in range(sides): a, b, c, d = i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + k, (i + 1) * sides + (k + 1) % sides; T += [(a, b, c), (b, d, c)]
    T = np.array(T, np.int32); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[:, ::-1].copy() if np.einsum('ij,ij->', f, N[T[:, 0]]) < 0 else T
    return V, T, N
def join(L):
    V, T, N, C, o = [], [], [], [], 0
    for a, b, c, d in L: V.append(a); T.append(b + o); N.append(c); C.append(d); o += len(a)
    return np.concatenate(V), np.concatenate(T), np.concatenate(N), np.concatenate(C)

# ── esqueleto ──
FINGERS = ("pulgar", "indice", "medio", "anular", "menique")
class Persona:
    def __init__(s, quien):
        s.q = quien; s.male = quien == "simon"
        if s.male: s.face = Rostro(jaw=.322, chin=.103, chiny=-.458, nose=1.12, nosew=1.05, neckr=.178, lip=.82, up=.062); s.sw = 1.0; s.skin = rgb("#c98a62")
        else: s.face = Rostro(jaw=.288, chin=.078, chiny=-.440, nose=.78, nosew=1.08, lip=.94, neckr=.136, slant=.15, up=.071, lipw=.128); s.sw = .87; s.skin = rgb("#8a5236")
        k = s.sw; s.d = v(.62, -.785, 0); s.sh = v(.555 * k, -.985, -.10); s.el = s.sh + s.d * .60 * (.5 + .5 * k); s.wr = s.el + s.d * .56 * (.5 + .5 * k); s.hs = 1.10 if s.male else .97
        s.ax = (v(0, 0, 1), s.d, v(.785, .62, 0))  # pulgar, dedos, dorso
        s.bones = [("base", None, v(0, -2.0, 0)), ("cabeza", "base", v(0, -.44, -.09))]
        for L, sg in (("I", -1), ("D", 1)):
            m = v(sg, 1, 1); s.bones += [("brazo" + L, "base", s.sh * m), ("codo" + L, "brazo" + L, s.el * m), ("mano" + L, "codo" + L, s.wr * m)]
            for name, pts, _ in s.fingers():
                for j in range(3): s.bones.append((f"{name}{j}{L}", ("mano" + L) if j == 0 else f"{name}{j-1}{L}", s.hw(np.array(pts[j]))* m))
        s.id = {b[0]: i for i, b in enumerate(s.bones)}
    def hw(s, q): q = np.asarray(q, F) * s.hs; return s.wr + q[..., :1] * s.ax[0] + q[..., 1:2] * s.ax[1] + q[..., 2:3] * s.ax[2] if q.ndim > 1 else s.wr + q[0] * s.ax[0] + q[1] * s.ax[1] + q[2] * s.ax[2]
    def hl(s, p): q = (p - s.wr) / s.hs; return np.stack([q @ s.ax[0], q @ s.ax[1], q @ s.ax[2]], -1)
    def fingers(s):
        out = []
        for name, x, y, ln, r, sp in (("indice", .076, .205, .172, .0232, .15), ("medio", .025, .217, .190, .0236, .035), ("anular", -.026, .208, .176, .0225, -.08), ("menique", -.074, .186, .138, .0200, -.23)):
            p = v(x, y, 0); pts = [p]; a = .10
            for j, f in enumerate((.46, .30, .24)): a += (.10, .20, .16)[j]; p = p + ln * f * v(np.sin(sp) * np.cos(a), np.cos(sp) * np.cos(a), -np.sin(a)); pts.append(p)
            out.append((name, pts, [r, r * .97, r * .92, r * .80]))
        a = v(.058, .045, -.012); out.insert(0, ("pulgar", [a, a + v(.062, .058, -.022), a + v(.097, .122, -.034), a + v(.112, .182, -.036)], [.034, .029, .0262, .021])); return out
    def hand(s, p):
        q = s.hl(p); d = ell(q, (0, .115, .0), (.102, .125, .038)); d = smin(d, box(q, (0, .13, -.002), (.090, .085, .028), .026), .03)
        d = smin(d, cap(q, (0, -.36, 0), (0, .03, 0), .060, .050), .05)  # muñeca
        d = smin(d, ell(q, (.048, .075, -.020), (.036, .066, .032)), .03); d = smin(d, ell(q, (-.058, .085, -.018), (.030, .070, .026)), .025)  # base del pulgar y del meñique
        fs = None
        for name, P, R in s.fingers():
            f = tube(q, P, R, .010)
            for j in (1, 2): f = smin(f, ball(q, P[j] + v(0, 0, .002), R[j] * .97), .012)
            if name != "pulgar": f = smin(f, ball(q, P[0] + v(0, -.004, .010), R[0] * 1.02), .02)  # nudillo
            fs = f if fs is None else smin(fs, f, .006)
        d = smin(d, fs, .024)
        for name, P, R in s.fingers():
            if name == "pulgar": continue
        d = d + .0025 * np.exp(-((q[:, 2] + .037) / .012) ** 2) * (np.exp(-((q[:, 1] - .13 - q[:, 0] * .4) / .006) ** 2) + np.exp(-((q[:, 1] - .165 + q[:, 0] * .25) / .006) ** 2))  # líneas de la palma
        return d * s.hs
    # ── torso ──
    def prof(s):
        k = s.sw; Y = [-.70, -.80, -.88, -.97, -1.12, -1.40, -1.72, -2.05, -2.45]
        W = [.17, .22, .36, .50, .575, .565, .52, .515, .55] if s.male else [.15, .20, .345, .49, .555, .53, .455, .48, .57]
        D = [.15, .17, .20, .235, .275, .30, .275, .27, .29] if s.male else [.13, .15, .19, .225, .265, .285, .245, .26, .30]
        return spline(Y, [w * k for w in W]), spline(Y, D), spline(Y, [-.15, -.145, -.13, -.11, -.09, -.06, -.05, -.05, -.05])
    def torso(s, p, off=0.0):
        W, D, Z = s._p; y = p[..., 1]; w, d, z = W(y) + off, D(y) + off, Z(y); q = np.hypot(p[..., 0] / w, (p[..., 2] - z) / d); r = (q - 1) * np.minimum(w, d) * .92
        if not s.male: r = smin(r, ell(np.stack([np.abs(p[..., 0]), y, p[..., 2]], -1), (.185, -1.33, .115), (.165 + off, .175 + off, .150 + off)), .13)
        return np.maximum(r, y + .74)
    def folds(s, p, r=1.0):
        """Tensión de la tela: arrugas que salen de la axila y del codo, y peso en la cintura."""
        m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); a = (m - s.sh) @ s.d; e = np.linalg.norm(m - s.el, axis=-1); L = np.linalg.norm(s.el - s.sh); o = np.zeros(len(m), F)
        ang = np.arctan2((m - s.sh) @ s.ax[2], m[:, 2] - s.sh[2]); w = noise(p, 3.1) * 1.4
        o += .013 * np.sin((a - L) * 52 + 1.6 * np.sin(ang) + w) * np.exp(-((a - L) / .15) ** 2) * sst(.34, .20, np.linalg.norm(np.cross(m - s.sh, s.d), axis=1))
        o += .008 * np.sin(a * 40 + 2.2 * np.cos(ang) + w * 1.5) * np.exp(-((a - L * 1.75) / .14) ** 2) * sst(.34, .20, np.linalg.norm(np.cross(m - s.sh, s.d), axis=1))
        ax = m - v(.43 * s.sw, -1.10, .05); ra = np.hypot(ax[:, 0], ax[:, 1]); o += .012 * np.sin(np.arctan2(ax[:, 1], -ax[:, 0]) * 7 + w) * np.exp(-((ra - .20) / .12) ** 2) * sst(-.2, .05, m[:, 2])
        o += .0045 * np.sin(p[:, 1] * 21 + p[:, 0] * 6 + w * 2) * sst(-1.5, -1.95, p[:, 1]) * sst(.72, .5, np.abs(p[:, 0]))
        return (o + .006 * fbm(p, 2.6)) * r
    def sleeve(s, m, r0, r1, r2, end): return smin(cap(m, s.sh + s.d * .02, s.el, r0, r1), cap(m, s.el, s.el + (s.wr - s.el) * end, r1, r2), .05)
    # ── pesos ──
    def bind(s, V, kind):
        """Dos huesos por vértice y su mezcla: el codo y la muñeca se doblan como tela, no como bisagra."""
        n = len(V); a = np.zeros(n, int); b = np.zeros(n, int); w = np.zeros(n, F); I = s.id
        if kind == "cabeza": a[:] = I["cabeza"]; b[:] = I["cabeza"]; return a, b, w
        if kind == "cuello": a[:] = I["cabeza"]; b[:] = I["base"]; return a, b, sst(-.46, -.80, V[:, 1]) * 1.0
        sg = np.where(V[:, 0] < 0, 0, 1); m = np.stack([np.abs(V[:, 0]), V[:, 1], V[:, 2]], -1); t = (m - s.sh) @ s.d; L1 = np.linalg.norm(s.el - s.sh); L2 = np.linalg.norm(s.wr - s.sh)
        name = lambda k: np.where(sg == 0, I[k + "I"], I[k + "D"])
        if kind == "tela":
            arm = cap(m, s.sh - s.d * .02, s.wr, .135); out = sst(-.075, .085, s.torso(m, .02) - arm) * sst(-.14, .08, t)
            a[:] = I["base"]; b[:] = name("brazo"); w[:] = out; k = t > L1 - .13; k &= out > .98; a[k] = name("brazo")[k]; b[k] = name("codo")[k]; w[k] = sst(L1 - .12, L1 + .12, t[k]); return a, b, w
        if kind == "mano":
            q = s.hl(m); a[:] = name("codo"); b[:] = name("mano"); w[:] = sst(-.075, .012, q[:, 1]); best = np.full(n, 1e9, F); fi = np.zeros(n, int); seg = np.zeros(n, F)
            for f, (nm, P, R) in enumerate(s.fingers()):
                for j in range(3):
                    A, B = P[j], P[j + 1]; u = (q - A) @ (B - A) / np.dot(B - A, B - A); d = np.linalg.norm(q - A - np.clip(u, 0, 1)[:, None] * (B - A), axis=1) - R[j]; k = d < best; best[k] = d[k]; fi[k] = f; seg[k] = j + np.clip(u[k], 0, 1)
            nm = [f[0] for f in s.fingers()]; base = np.array([(q - P[0]) @ (P[1] - P[0]) / np.linalg.norm(P[1] - P[0]) for _, P, _ in s.fingers()])
            for f in range(5):
                k = (fi == f) & (base[f] > -.026) & (best < .02); g = base[f]
                ids = np.array([[I[f"{nm[f]}{j}{L}"] for j in range(3)] for L in "ID"]); hand = name("mano"); pal = k & (g < .030); w0 = sst(-.026, .030, g); a[pal] = hand[pal]; b[pal] = ids[sg[pal], 0]; w[pal] = w0[pal]
                rest = k & ~pal; sj = seg; j = np.clip(np.round(sj).astype(int), 1, 2); lo = j - 1; ww = sst(-.17, .17, sj - j); a[rest] = ids[sg[rest], lo[rest]]; b[rest] = ids[sg[rest], j[rest]]; w[rest] = ww[rest]
            return a, b, w
    # ── construcción ──
    def build(s, q=1.0):
        s._p = s.prof(); R = s.face; out = {}; tr = lambda n: int(n * q); st = lambda x: x / min(1.0, q ** .5) if q < 1 else x
        # cabeza
        V, T, N = surf(R.f, (-.60, -.95, -.60), (.60, .66, .62), .0088, tr(23000)); out["cabeza"] = Pieza(V, T, N, s.skinc(V), "piel", s.bind(V, "cuello"), R.musculos(V))
        # cejas
        L = []
        for sg in (-1, 1):
            xs = np.linspace(.062, .285, 16); th = np.linspace(0, 1, 16); ys = .176 + .036 * np.sin(np.clip(th * 1.25, 0, 1.6) * 1.35) - .040 * th ** 3 + (0 if s.male else .008); r = (.0195 if s.male else .0145) * np.clip(np.sin(np.pi * np.clip(th * .82 + .16, 0, 1)), .12, 1); pts = s.onface(np.stack([xs * sg, ys], -1), .001)
            f = lambda p: tube(p, pts, r, .02) + .0032 * np.sin((p[:, 0] * sg * 1.0 + p[:, 1] * 1.25) * 330)
            V, T, N = surf(f, pts.min(0) - .05, pts.max(0) + .05, .0055, tr(700)); L.append((V, T, N, np.tile(s.browc, (len(V), 1)) * (1 + .25 * np.sin((V[:, :1] * sg + V[:, 1:2] * 1.25) * 330))))
        V, T, N, C = join(L); out["cejas"] = Pieza(V, T, N, C, "pelo", s.bind(V, "cabeza"), R.musculos(V))
        # pestañas: siguen el borde del párpado
        L = []
        for sg in (-1, 1):
            xs = np.linspace(-R.ea * .97, R.ea * (1.0), 18); r = R.lid + .001; rr = np.sqrt(r * r - xs ** 2); y = R.almond(xs, 1); z = np.sqrt(np.maximum(rr ** 2 - y ** 2, 0)); pts = np.stack([xs, y, z], -1) + R.eye; pts = pts[2:-1] * v(sg, 1, 1) * 1.0; t = np.linspace(0, 1, len(pts)); rad = (.0042 if s.male else .0066) * (.35 + .65 * np.sin(np.pi * np.clip(t * .75 + .15, 0, 1)))
            if not s.male:
                for q0, ln in ((.98, .050), (.86, .046), (.73, .040), (.60, .034)):
                    b = pts[int(q0 * (len(pts) - 1))]; dr = v(sg * (.75 if q0 > .8 else .5), .62, .45); dr /= np.linalg.norm(dr); c = [b, b + dr * ln * .5, b + dr * ln + v(0, .009, 0)]; V, T, N = tubemesh(c, [.0052, .0036, .0008], 5); L.append((V, T, N, np.tile(rgb("#17100e"), (len(V), 1))))
            V, T, N = tubemesh(pts, rad, 6); L.append((V, T, N, np.tile(rgb("#17100e"), (len(V), 1))))
        V, T, N, C = join(L); out["pestanas"] = Pieza(V, T, N, C, "pelo", s.bind(V, "cabeza"), {k: m for k, m in R.musculos(V).items() if k.startswith(("parpado", "asombro"))}, ao=False)
        # dientes y lengua
        def arch(up):
            y0 = R.my + (.022 if up else -.030); h = .021 if up else .017
            def f(p):
                ax = np.abs(p[:, 0]); z = .412 - 3.1 * p[:, 0] ** 2 - (0 if up else .012); a = np.abs(p[:, 2] - z) * .8 - .013; b = np.abs(p[:, 1] - y0) - h; c = ax - .122; g = .0022 * np.exp(-((np.abs((p[:, 0] / .030) % 1 - .5) - .5) * .030 / .0028) ** 2); return smax(smax(a, b, .012), c, .012) + g
            return f
        L = []
        for up in (1, 0): V, T, N = surf(arch(up), (-.145, R.my - .08, .31), (.145, R.my + .07, .45), .0065, tr(900)); L.append((V, T, N, np.tile(rgb("#f6efe2"), (len(V), 1)) * (.35 + .65 * sst(.135, .07, np.abs(V[:, 0])))[:, None]))
        a = len(L[0][0]); V, T, N, C = join(L); Mu = R.musculos(V); jaw = np.zeros_like(V); py, pz = -.06, -.02; dy, dz = V[a:, 1] - py, V[a:, 2] - pz; jaw[a:, 1] = dy * np.cos(.30) - dz * np.sin(.30) - dy; jaw[a:, 2] = dy * np.sin(.30) + dz * np.cos(.30) - dz; out["dientes"] = Pieza(V, T, N, C, "diente", s.bind(V, "cabeza"), {"abre": jaw}, ao=False)
        V, T, N = surf(lambda p: ell(p, (0, R.my - .052, .315), (.075, .024, .085)) + .004 * np.exp(-(p[:, 0] / .008) ** 2), (-.1, R.my - .1, .2), (.1, R.my, .43), .009, tr(300)); dy, dz = V[:, 1] - py, V[:, 2] - pz; jaw = np.zeros_like(V); jaw[:, 1] = dy * np.cos(.27) - dz * np.sin(.27) - dy; jaw[:, 2] = dy * np.sin(.27) + dz * np.cos(.27) - dz; out["lengua"] = Pieza(V, T, N, np.tile(rgb("#b5524f"), (len(V), 1)), "piel", s.bind(V, "cabeza"), {"abre": jaw}, ao=False)
        # ojos: globo con iris por anillos (nítido a cualquier tamaño)
        for sg, L in ((-1, "I"), (1, "D")): out["ojo" + L] = s.eyeball(sg)
        (s.simon if s.male else s.abril)(out, tr)
        # manos
        f = lambda p: s.hand(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1)); lo = s.hw(np.array([[-.12, -.40, -.10], [.2, .43, .08], [-.12, .43, -.12], [.2, -.40, .08]])); V, T, N = surf(f, lo.min(0) - .06, lo.max(0) + .06, .0072, tr(8000)); C = s.handc(V)
        V2 = V * v(-1, 1, 1); V, T, N, C = join([(V, T, N, C), (V2, T[:, ::-1], N * v(-1, 1, 1), C)]); out["manos"] = Pieza(V, T, N, C, "piel", s.bind(V, "mano"))
        up = v(0, s.lift, 0)
        for k, p in out.items():
            if k in ("camiseta", "chaqueta", "peto", "botones", "collar", "manos"): p.V = p.V + up
        s._p = None; s.bones = [(n, a, c if n == "cabeza" else c + up) for n, a, c in s.bones]
        return out
    @property
    def lift(s): return .165 if s.male else .20
    def onface(s, xy, off):
        z = np.full(len(xy), .6, F); P = np.stack([xy[:, 0], xy[:, 1], z], -1).astype(F)
        for _ in range(60): P[:, 2] -= s.face.f(P, ears=False, neck=False) * .8
        N = grad(lambda p: s.face.f(p, ears=False, neck=False), P); return P + N * off
    def eyeball(s, sg):
        R = s.face; c = R.eye * v(sg, 1, 1); a = [0, .10, .205, .206, .30, .42, .475, .476, .54, .60, .80, 1.1, 1.5, 2.0]; iris = rgb("#5a3216" if s.male else "#6b3d17"); col = [rgb("#050303")] * 3 + [iris * .55, iris * 1.3, iris * 1.0, iris * .30, rgb("#2a1a12"), rgb("#b8a79c"), rgb("#efe9e2"), rgb("#f1ece6"), rgb("#ece4de"), rgb("#dfcfc8"), rgb("#cfb5ae")]; n = 40; V, C = [], []
        for t, k in zip(a, col):
            for i in range(n):
                th = i / n * 2 * np.pi; d = v(np.sin(t) * np.cos(th), np.sin(t) * np.sin(th), np.cos(t)); r = R.er * (1 + .035 * max(0, 1 - (t / .5) ** 2)); V.append(d * r); g = 1.0 if t < .206 or t > .475 else 1 - .45 * np.sin(th) + .10 * np.sin(th * 17); C.append(np.clip(k * g, 0, 1))
        T = []
        for i in range(len(a) - 1):
            for k in range(n): p, q, u, w = i * n + k, i * n + (k + 1) % n, (i + 1) * n + k, (i + 1) * n + (k + 1) % n; T += [(p, u, q), (q, u, w)]
        V = np.array(V, F); p = Pieza(V + c, np.array(T, np.int32), V / np.linalg.norm(V, axis=1, keepdims=True), np.array(C), "ojo", None, ao=False); p.centro = c; return p
    def skinc(s, V):
        R = s.face; x, y, z = V.T; ax = np.abs(x); C = np.tile(s.skin, (len(V), 1)); fr = sst(.0, .15, z)
        red = np.array([1.12, .80, .74], F) if s.male else np.array([1.22, .82, .76], F); bl = np.exp(-(((ax - .20) / .085) ** 2 + ((y + .115) / .065) ** 2)) * fr * .75 + np.exp(-(((ax) / .055) ** 2 + ((y + .085) / .045) ** 2)) * fr * .55 + sst(.40, .46, ax) * .6 * sst(-.2, -.1, y)
        C = C * (1 + (red - 1) * bl[:, None]); C *= (1 + .05 * fbm(V, 5))[:, None]
        e = np.exp(-(((ax - .172) / .125) ** 2 + ((y - .055) / .065) ** 2)) * fr; C = C * (1 - (.16 if s.male else .22) * e)[:, None]
        t = np.clip(ax / R.lipw, 0, 1.2); my = R.mouth_y(x); hu = R.lip * .055 * np.clip(1 - t ** 2.2, 0, 1) ** .7 * (1 - .22 * np.exp(-(ax / .012) ** 2)); hl = R.lip * .068 * np.clip(1 - t ** 2.0, 0, 1) ** .7
        li = np.where(y > my, sst(hu + .006, hu - .008, y - my), sst(hl + .006, hl - .010, my - y)) * sst(.30, .34, z) * sst(1.04, .97, t); lc = rgb("#a9584a") if s.male else rgb("#94423f"); C = mixc(C, np.tile(lc, (len(V), 1)), li * (.62 if s.male else .85))
        ins = (np.abs(y - my + .005) < .10) * sst(.425 - .9 * x * x * 4, .385 - .9 * x * x * 4, z) * (np.linalg.norm((V - v(0, R.my - .005, .30)) / v(.136, .092, .125), axis=1) < 1.06); C = mixc(C, np.tile(rgb("#4a1512"), (len(V), 1)), ins.astype(F))
        if s.male: b = sst(-.16, -.28, y) * sst(.02, .16, z + .3 * sst(-.3, -.45, y)) * sst(-.60, -.48, y) * (1 - li); C = C * (1 - .13 * b[:, None] * np.array([1, .85, .7], F))
        else:
            r = np.random.default_rng(4)
            for _ in range(26): a, b = r.normal(.17, .055) * r.choice([-1, 1]), r.normal(-.085, .028); d = np.hypot(x - a, y - b); C = C * (1 - .38 * np.exp(-(d / .0065) ** 2) * fr)[:, None]
        return np.clip(C, 0, 1)
    def handc(s, V):
        q = s.hl(np.stack([np.abs(V[:, 0]), V[:, 1], V[:, 2]], -1)); C = np.tile(s.skin, (len(V), 1)); C *= (1 + .05 * fbm(V, 6))[:, None]; pal = sst(.0, -.03, q[:, 2]); C = mixc(C, np.tile(s.skin * (1.12 if s.male else 1.55) * np.array([1.05, .95, .9]), (len(V), 1)), pal * .8)
        for name, P, R in s.fingers():
            for j in (0, 1, 2): d = np.linalg.norm(q - P[j] - v(0, 0, R[j] * .8), axis=1); C = C * (1 - .16 * np.exp(-(d / .017) ** 2) * np.array([.4, 1, 1])[:, None] if False else 1 - .15 * np.exp(-(d / .017) ** 2))[:, None] if False else C * (1 - .14 * np.exp(-(d / .016) ** 2))[:, None]
            t = P[3] - P[2]; t = t / np.linalg.norm(t); nrm = np.cross(np.cross(t, v(0, 0, 1)), t) if name != "pulgar" else v(.55, -.25, .8); nrm = nrm / np.linalg.norm(nrm); c = P[3] + nrm * R[3] * .75 - t * R[3] * .25; k = q - c; u, w, h = k @ np.cross(t, nrm), k @ t, k @ nrm; na = sst(1.10, .92, np.hypot(u / (R[3] * .72), w / (R[3] * .95))) * (h > -R[3] * .55); C = mixc(C, np.tile(rgb("#e9b9a2") if s.male else rgb("#c98d78"), (len(V), 1)), na)
        return np.clip(C, 0, 1)
    def paint(s, piece, fn, lo, hi, px=1024):
        """Estampado como textura de frente (rayas, pespuntes, lunares): nítido aunque la malla sea ligera."""
        w, h = hi[0] - lo[0], hi[1] - lo[1]; W, H = px, int(px * h / w); x, y = np.meshgrid(lo[0] + (np.arange(W) + .5) / W * w, hi[1] - (np.arange(H) + .5) / H * h); piece.tex = np.clip(fn(np.stack([x, y, np.full_like(x, .3)], -1).reshape(-1, 3).astype(F), None), 0, 1).reshape(H, W, 3); piece.uv = np.stack([(piece.V[:, 0] - lo[0]) / w, (piece.V[:, 1] - lo[1]) / h], -1).astype(F); piece.C[:] = 1
    def cloth(s, out, key, f, lo, hi, step, tris, color, bind="tela", mat="tela"):
        V, T, N = surf(f, lo, hi, step, tris); C = color(V, N) if callable(color) else np.tile(rgb(color), (len(V), 1)); C = C * (1 + .06 * fbm(V, 9))[:, None]; out[key] = Pieza(V, T, N, np.clip(C, 0, 1), mat, s.bind(V, bind))
    @property
    def browc(s): return rgb("#22160f") if s.male else rgb("#1d110c")
    # ── Simón: chaqueta mostaza, camiseta de rayas, lápiz en la oreja ──
    def simon(s, out, tr):
        M = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); op = spline([-.75, -.95, -1.25, -1.6, -2.4], [.17, .185, .155, .165, .20])
        tee = lambda p: smax(smax(s.torso(p) + s.folds(p, .6), -cap(p, (0, -.60, -.10), (0, -.82, -.06), .30, .215), .02), -(p[:, 1] + 2.30), .01)
        neckband = lambda p: np.hypot(np.hypot(p[:, 0], (p[:, 2] + .075) * 1.02) - .216, (p[:, 1] + .835 + .30 * (p[:, 2] + .06) * 1.0)) - .021
        def tc(V, N):
            y = V[:, 1] + .05 * V[:, 0] ** 2 + .012 * fbm(V, 3); st = sst(.33, .38, np.abs(((y + 1.02) / .118) % 1 - .5) + .0); C = mixc(np.tile(rgb("#f3ead8"), (len(V), 1)), np.tile(rgb("#22406e"), (len(V), 1)), st * (y < -.93)); return C
        s.cloth(out, "camiseta", lambda p: smin(tee(p), neckband(p), .012), (-.62, -2.32, -.5), (.62, -.70, .4), .0135, tr(6000), tc); s.paint(out['camiseta'], tc, (-.62, -2.32), (.62, -.70))
        def jac(p):
            m = M(p); body = s.torso(p, .042); sl = s.sleeve(m, .158, .134, .118, .86); d = smin(body, sl, .09) + s.folds(p, 1.25)
            FO = s.folds(p, 1.25); inner = np.minimum(s.torso(p, .004) + FO, cap(m, s.el + s.d * .20, s.wr + s.d * .2, .092, .088)); d = cut(d, inner, .012)
            o = np.maximum(m[:, 0] - op(p[:, 1]), -(p[:, 2] + .02)); d = cut(d, o, .02); d = cut(d, cap(p, (0, -.55, -.13), (0, -.845, -.11), .30, .205), .02)
            cu = s.el + (s.wr - s.el) * .84; q = m - cu; t = q @ s.d; rad = np.linalg.norm(q - t[:, None] * s.d, axis=1); d = smin(d, np.maximum(np.abs(rad - .117) - .017, np.abs(t) - .036) - .014 + .002 * np.sin(t * 160), .008)  # puño doblado
            ed = np.abs(m[:, 0] - op(p[:, 1]) - .045); d = d + .004 * np.exp(-(ed / .006) ** 2) * (p[:, 2] > 0) * (p[:, 1] < -1.2)  # costura
            la = s.torso(p, .060); w = poly(m[:, 0], p[:, 1], [(.10, -.78), (.235, -.80), (.365, -.985), (.335, -1.10), (.150, -1.225), (.145, -1.0)]); co = smax(smax(np.abs(la - .012 + FO * .6) - .014, w + .010, .016), -p[:, 2] - .02, .02); d = smin(d, co - .008, .008)
            ring = np.hypot((np.hypot(p[:, 0], p[:, 2] + .13) - .225) * 1.4, (p[:, 1] + .795) * .55) - .050; d = smin(d, smax(ring, p[:, 2] - .01, .03), .05)
            for sx in (1, -1):
                k = p[:, 0] * sx; b = poly(k, p[:, 1], [(.235, -1.36), (.445, -1.345), (.44, -1.62), (.34, -1.66), (.24, -1.63)]); fl = poly(k, p[:, 1], [(.225, -1.335), (.455, -1.32), (.45, -1.425), (.342, -1.455), (.23, -1.44)]); T0 = s.torso(p, .042) + s.folds(p, 1.25)
                d = smin(d, smax(np.maximum(T0 - .010, -p[:, 2]), b + .008, .016) - .006, .006); d = smin(d, smax(np.maximum(T0 - .022, -p[:, 2]), fl + .008, .016) - .006, .006)
            return smax(d, -(p[:, 1] + 2.30), .01)
        jc = rgb("#d08a1c")
        def jcol(V, N): m = M(V); lt = sst(.052, .062, s.torso(V, 0)) * 0; C = np.tile(jc, (len(V), 1)); cu = s.el + (s.wr - s.el) * .84; t = (m - cu) @ s.d; C = mixc(C, np.tile(rgb("#e3a944"), (len(V), 1)), ((np.abs(t) < .055) & (np.linalg.norm(np.cross(m - cu, s.d), axis=1) < .16)).astype(F)); return C
        s.cloth(out, "chaqueta", jac, (-1.42, -2.32, -.52), (1.42, -.70, .40), .0140, tr(30000), jcol)
        # botones
        L = []
        for y in (-1.40,): 
            for sx in (-1, 1): c = v(.342 * sx, y - .03, 0); L.append(s.button(c, .021, "#6b4a1c", .080))
        for y in (-1.42, -1.72, -2.02): L.append(s.button(v(-op(np.array([y]))[0] - .035, y, 0), .024, "#6b4a1c", .056))
        V, T, N, C = join(L); out["botones"] = Pieza(V, T, N, C, "metal", s.bind(V, "tela"), ao=False)
        # pelo: masa peinada con volumen y mechones que caen hacia un lado
        r = np.random.default_rng(11); dark = rgb("#1f130d")
        hl = lambda p: .335 + .05 * p[:, 0] - .70 * sst(.30, .02, p[:, 2]) * sst(.12, .36, np.abs(p[:, 0])) - .30 * sst(.05, -.35, p[:, 2])
        capf = lambda p: smax(smin(ell(M(p), (0, .17, -.06), (.395 + .012, .43 + .020, .455 + .010)), ell(M(p), (0, .02, -.13), (.385, .40, .39)), .08) + .006 * np.sin(p[:, 0] * 60 + p[:, 2] * 22 + 3 * noise(p, 4)), hl(p) - p[:, 1], .035)
        s.cloth(out, "peloBase", capf, (-.5, -.5, -.6), (.5, .72, .5), .011, tr(3000), lambda V, N: np.tile(dark * .9, (len(V), 1)), "cabeza", "pelo")
        L = []
        for i in range(330):
            u = r.uniform(-.93, .86); w = r.uniform(0, 1) if i < 230 else r.uniform(-.02, .10); x = u * .345; z = .335 - w * .74 - .16 * u * u; P = v(x, .75, z)
            for _ in range(30): P = P - v(0, 1, 0) * float(ell(P[None], (0, .17, -.06), (.40, .435, .455))[0]) * .7
            if not -.2 < P[1] < .8: continue
            n = v(P[0] / .16, (P[1] - .17) / .185, (P[2] + .06) / .207); n /= np.linalg.norm(n); front = sst(-.15, .30, z); ln = r.uniform(.17, .25) + .10 * front; swe = v(.46 * (1 - .95 * max(u, 0)) - .12 * max(-u - .5, 0) + r.normal(0, .13), .05, .30 * front - .40 * (1 - front) + r.normal(0, .13)); h = .50 + .78 * front * (1 - .35 * abs(u)) + r.normal(0, .08); b = P - n * .02; c1 = b + n * ln * .46 * h + swe * ln * .16; c2 = c1 + swe * ln * .50 + n * ln * .13 * h; c3 = c2 + swe * ln * .30 - n * ln * .26 - v(0, .02, 0)
            t = np.linspace(0, 1, 7)[:, None]; pts = (1 - t) ** 3 * b + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t * t * c2 + t ** 3 * c3; rr = r.uniform(.030, .043) * np.array([.75, 1, 1, .92, .74, .46, .04]); V, T, N = tubemesh(pts, rr, 7, .55, n); k = r.uniform(.75, 1.7); L.append((V, T, N, np.tile(dark, (len(V), 1)) * k * (.75 + .75 * np.repeat(np.linspace(0, 1, 7), 7) ** 1.5)[:, None] * np.array([1.08, 1, .92])))
        V, T, N, C = join(L); out["mechones"] = Pieza(V, T, N, np.clip(C, 0, 1), "pelo", s.bind(V, "cabeza"))
        # lápiz detrás de la oreja
        a, b = v(.425, .115, .20), v(.445, .015, -.33); d = (b - a) / np.linalg.norm(b - a); L = []
        for p0, p1, r0, r1, c in ((a, b, .0165, .0165, "#2f7d4f"), (a - d * .055, a, .0035, .0165, "#e6c08e"), (a - d * .066, a - d * .050, .0010, .0052, "#22242a"), (b, b + d * .028, .0172, .0172, "#b9bdc4"), (b + d * .028, b + d * .062, .0165, .0150, "#d9727b")): V, T, N = tubemesh([p0, (p0 + p1) / 2, p1], [r0, (r0 + r1) / 2, r1], 6 if c == "#2f7d4f" else 10); L.append((V, T, N, np.tile(rgb(c), (len(V), 1))))
        V, T, N, C = join(L); out["lapiz"] = Pieza(V, T, N, C, "objeto", s.bind(V, "cabeza"), ao=False)
    def button(s, c, r, col, off):
        P = v(c[0], c[1], .6)
        for _ in range(60): P[2] -= float(s.torso(P[None], off)[0]) * .7
        n = grad(lambda p: s.torso(p, off), P[None])[0]; V, T, N = tubemesh([P - n * .004, P + n * .006, P + n * .0105, P + n * .0110], [r, r, r * .82, .0005], 14, up=(0, 1, 0)); N[14:] = N[14:] * .35 + n * .8; return V, T, N, np.tile(rgb(col), (len(V), 1))
    # ── Abril: peto verde azulado sobre camiseta coral, pañuelo amarillo, aretes de aro ──
    def abril(s, out, tr):
        M = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1)
        def tee(p):
            m = M(p); d = smin(s.torso(p, .010), s.sleeve(m, .132, .108, .098, .62), .075) + s.folds(p, 1.0); d = cut(d, cap(m, s.el + s.d * .12, s.wr + s.d * .2, .078, .074), .012); d = cut(d, cap(p, (0, -.55, -.10), (0, -.83, -.03), .28, .20), .02)
            cu = s.el + (s.wr - s.el) * .60; q = m - cu; t = q @ s.d; rad = np.linalg.norm(q - t[:, None] * s.d, axis=1); d = smin(d, np.maximum(np.abs(rad - .097) - .014, np.abs(t) - .030) - .014, .012)
            d = smin(d, np.hypot(np.hypot(p[:, 0], p[:, 2] + .035) - .202, p[:, 1] + .845 + .32 * (p[:, 2] + .03)) - .017, .010); return smax(d, -(p[:, 1] + 2.30), .01)
        s.cloth(out, "camiseta", tee, (-1.3, -2.32, -.5), (1.3, -.72, .42), .0132, tr(18000), lambda V, N: np.tile(rgb("#df6a54"), (len(V), 1)))
        T0 = lambda p: s.torso(p, .010) + s.folds(p, .8)
        def peto(p):
            m = M(p); y = p[:, 1]; t = T0(p); lay = lambda a, b: smax(t - b + .006, a - t, .01)
            bib = np.maximum(poly(m[:, 0], y, [(-.3, -1.165), (.215, -1.150), (.245, -1.40), (.33, -1.62), (.62, -1.76), (.70, -2.45), (-.3, -2.45)]), -p[:, 2] - .02); d = smax(lay(-.010, .030), bib + .006, .016) - .004; low = np.maximum(lay(-.010, .026), y + 1.78 + .1 * sst(.1, -.2, p[:, 2])); d = smin(d, low, .01)
            st = smax(lay(-.010, .028), np.abs(m[:, 0] - spline([-.70, -.86, -1.0, -1.25], [.265, .262, .240, .205])(y)) - .040, .014) - .003; st = np.maximum(st, -(y + 1.235)); d = smin(d, np.where(p[:, 2] > -.35, st, 9), .006)
            pk = np.maximum(poly(p[:, 0], y, [(-.135, -1.36), (.135, -1.36), (.125, -1.585), (0, -1.625), (-.125, -1.585)]), -p[:, 2]); d = smin(d, smax(np.maximum(t - .036, -t), pk + .006, .014) - .005, .006); d = np.minimum(d, np.maximum(np.maximum(t - .045, np.maximum(np.abs(p[:, 0]) - .137, np.abs(y + 1.372) - .013)), -p[:, 2]) - .002)
            hem = np.maximum(np.maximum(t - .034, np.abs(y + 1.168 - .05 * m[:, 0]) - .016), np.maximum(m[:, 0] - .215, -p[:, 2])); d = np.minimum(d, hem - .003)
            wb = np.maximum(t - .038, np.abs(y + 1.80) - .038); d = np.minimum(d, wb - .003); return smax(d, -(y + 2.30), .01)
        def pcol(V, N):
            C = np.tile(rgb("#1f7a78"), (len(V), 1)); y = V[:, 1]; ax = np.abs(V[:, 0]); e = np.minimum(np.abs(poly(V[:, 0], y, [(-.119, -1.40), (.119, -1.40), (.110, -1.574), (0, -1.610), (-.110, -1.574)])), np.abs(np.abs(y + 1.80) - .027)) ; ds = (np.sin((V[:, 0] + y) * 190) > -.2); return mixc(C, np.tile(rgb("#d9b569"), (len(V), 1)), (sst(.0055, .003, e) * ds * (V[:, 2] > 0)))
        s.cloth(out, "peto", peto, (-.66, -2.32, -.50), (.66, -.72, .46), .0098, tr(24000), pcol); s.paint(out['peto'], pcol, (-.66, -2.32), (.66, -.72))
        L = [s.button(v(.205 * sx, -1.205, 0), .031, "#d9a83a", .058) for sx in (-1, 1)]; V, T, N, C = join(L); out["botones"] = Pieza(V, T, N, C, "metal", s.bind(V, "tela"), ao=False)
        # aretes y collar
        L = []
        for sg in (-1, 1): th = np.linspace(0, 2 * np.pi, 25); c = v(sg * .452, -.235, -.045); V, T, N = tubemesh([c + v(.012 * sg * np.sin(a), .072 * np.cos(a), .072 * np.sin(a)) @ np.array([[.55, 0, -.83 * sg], [0, 1, 0], [.83 * sg, 0, .55]], F) for a in th], [.0085] * 25, 7); L.append((V, T, N, np.tile(rgb("#e0ab35"), (len(V), 1))))
        V, T, N, C = join(L); out["aretes"] = Pieza(V, T, N, C, "metal", s.bind(V, "cabeza"), ao=False)
        th = np.linspace(-1.25, 1.25, 26); pts = []
        for a in th:
            P = v(.175 * np.sin(a), -.80 - .20 * np.cos(a) ** 1.0, .6)
            for _ in range(60): P[2] -= min(float(tee(P[None])[0]), float(s.face.neckf(np.abs(P[None]) * v(1, 0, 0) + P[None] * v(0, 1, 1))[0])) * .7
            pts.append(P + v(0, 0, .010))
        V, T, N = tubemesh(pts, [.0062] * 26, 6); c = pts[13] + v(0, -.028, .008); Vb, Tb, Nb = mesh(lambda p: ell(p, c, (.021, .025, .012)), c - .04, c + .04, .008); L = [(V, T, N, np.tile(rgb("#e0ab35"), (len(V), 1))), (Vb, Tb, Nb, np.tile(rgb("#e0ab35"), (len(Vb), 1)))]; V, T, N, C = join(L); out["collar"] = Pieza(V, T, N, C, "metal", s.bind(V, "tela"), ao=False)
        # pañuelo con nudo
        bn = v(0, .905, -.425); bn /= np.linalg.norm(bn)
        def scarf(p):
            m = M(p); h = ell(m, (0, .17, -.06), (.395 + .055, .43 + .055, .455 + .045)); t = (p - v(0, .215, .15)) @ v(0, -.50, .866) ; w = .060 + .015 * sst(.35, 0, m[:, 0]); d = np.maximum(np.abs(h) - .020, np.abs(t) - w) - .012 + .007 * np.sin(t * 95 + 2.5 * noise(p, 5)); d = smax(d, -(p[:, 1] + .10), .02)
            k = v(.13, .605, .285); kn = ell(p, k, (.062, .055, .052)); q = p - k
            for a, L0 in (((.13, .13, .03), 1), ((.17, -.01, .05), 1)):
                tip = k + v(*a) * 1.15; e = cap(p, k, tip, .022, .052); fl = np.abs((p - k) @ (np.cross(v(*a), v(0, 0, 1)) / np.linalg.norm(np.cross(v(*a), v(0, 0, 1))))) ; d1 = np.maximum(e, np.abs(p[:, 2] - k[2] - .25 * (p[:, 0] - k[0]) - .018 * np.sin((p[:, 0] + p[:, 1]) * 34)) - .013); kn = smin(kn, d1, .03)
            return smin(d, kn + .006 * np.sin(q[:, 0] * 90 + q[:, 1] * 50), .02)
        def sc(V, N):
            C = np.tile(rgb("#eeb21d"), (len(V), 1)); g = V[:, :2] / .072; g = np.stack([g[:, 0] + .5 * (np.floor(g[:, 1]) % 2), g[:, 1]], -1); d = np.linalg.norm((g % 1) - .5, axis=1) * .072; return mixc(C, np.tile(rgb("#c4402f"), (len(V), 1)), sst(.0135, .0115, d))
        s.cloth(out, "panuelo", scarf, (-.56, -.08, -.62), (.56, .86, .62), .0105, tr(8000), sc, "cabeza"); s.paint(out['panuelo'], sc, (-.56, -.08), (.56, .86))
        # rizos
        r = np.random.default_rng(21); dark = rgb("#23130d")
        base = lambda p: smax(smin(ell(p, (0, .23, -.13), (.545, .50, .50)), ell(p, (0, -.10, -.17), (.52, .36, .39)), .12) + .035 * fbm(p, 7), -(p[:, 1] + .46), .05)
        fr = lambda p: -np.minimum(np.minimum(.40 - np.abs(p[:, 0]) - .10 * sst(.0, .3, p[:, 1]), p[:, 2] - .02), .235 - p[:, 1])  # lo que deja libre la cara
        bs = lambda p: smax(base(p) + .045, -np.maximum(fr(p), -1), .03) if False else np.maximum(base(p) + .028, -fr(p))
        s.cloth(out, "peloBase", bs, (-.66, -.52, -.72), (.66, .80, .50), .018, tr(2500), lambda V, N: np.tile(dark * .45, (len(V), 1)), "cabeza", "pelo")
        L = []; c = v(0, .12, -.13); D = r.normal(size=(9000, 3)).astype(F); D /= np.linalg.norm(D, axis=1, keepdims=True); Q = c + D * .95
        for _ in range(26): Q = Q - D * base(Q)[:, None] * .7
        plane = (Q - v(0, .215, .15)) @ v(0, -.50, .866); ok = ((fr(Q) > .012) | ((np.abs(Q[:, 0]) > .37) & (Q[:, 1] < .16))) & (Q[:, 2] > -.45) & (Q[:, 1] > -.40) & ((scarf(Q) > .030) | (Q[:, 1] < .13)) & ~((plane > 0) & (np.abs(Q[:, 0]) < .40) & (Q[:, 1] > .02) & (Q[:, 2] > .0)); Q = Q[ok]; pts = []
        for P in Q:
            if len(pts) < 380 and (not pts or np.min(np.linalg.norm(np.array(pts) - P, axis=1)) > .064): pts.append(P)
        for P in pts:
            c = v(0, .12, -.13); n = (P - c) / np.linalg.norm(P - c); g = v(0, -1, 0); ax = n * .55 + g * .85 * sst(.75, .0, n[1]) + r.normal(0, .22, 3).astype(F); ax /= np.linalg.norm(ax); a = np.cross(ax, v(.3, .5, .81)); a /= np.linalg.norm(a); b = np.cross(ax, a); tu = r.uniform(1.6, 2.3); R0 = r.uniform(.034, .047); ln = r.uniform(.085, .125); ph = r.uniform(0, 6.28); t = np.linspace(0, 1, 14); sd = r.choice([-1, 1])
            th = ph + t * tu * 2 * np.pi * sd; q = P - n * .035 + ax * (t[:, None] - .25) * ln + R0 * (1 - .35 * t[:, None]) * (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b); rr = .0165 * np.array([.5, .9] + [1] * 8 + [.95, .8, .55, .1]); V, T, N = tubemesh(q, rr, 5, 1, ax); k = r.uniform(.7, 1.75); L.append((V, T, N, np.tile(dark, (len(V), 1)) * k * np.array([1.12, 1, .9])))
        V, T, N, C = join(L); out["mechones"] = Pieza(V, T, N, np.clip(C, 0, 1), "pelo", s.bind(V, "cabeza"))

# ── pose en Python (para los retratos y para comprobar lo mismo que hará el navegador) ──
def rot(ax, a):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def posed(per, parts, R=None, morph=None):
    """R: giro propio de cada hueso {nombre: 3×3} en ejes del mundo de reposo."""
    R = R or {}; morph = morph or {}; W = []
    for i, (n, pa, pos) in enumerate(per.bones):
        L = np.eye(4); r = R.get(n, np.eye(3)); L[:3, :3] = r; L[:3, 3] = pos - r @ pos; W.append(L if pa is None else W[per.id[pa]] @ L)
    W = np.array(W); out = {}
    for k, p in parts.items():
        V = p.V.copy()
        for m, a in morph.items():
            if m in p.M and a: V = V + p.M[m] * a
        if p.B is None: a = b = np.full(len(V), per.id["cabeza"]); w = np.zeros(len(V))
        else: a, b, w = p.B
        H = np.concatenate([V, np.ones((len(V), 1))], 1); X = np.einsum("nij,nj->ni", W[a], H) * (1 - w)[:, None] + np.einsum("nij,nj->ni", W[b], H) * w[:, None]; out[k] = X[:, :3]
    return out
