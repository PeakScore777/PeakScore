"""Cuerpo, ropa y manos: el patrón de persona.py con las proporciones de las hojas de referencia, antebrazos a la vista y sin lápiz."""
from cara import *
from persona import Persona, Pieza, surf, simplify, mixc, tubemesh, join, poly, FINGERS
from sdf import mesh
rgb = lambda h: np.array([(c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]).astype(F)
class Cuerpo(Persona):
    def __init__(s, quien):
        s.q = quien; s.male = quien == "simon"; s.cara = Cara() if s.male else CaraAbril(); s.sw = 1.0 if s.male else .84; s.skin = rgb(s.cara.skin)
        k = s.sw; s.d = v(.62, -.785, 0); s.d = s.d / np.linalg.norm(s.d); s.ax = (v(0, 0, 1), s.d, v(.785, .62, 0) / np.linalg.norm(v(.785, .62, 0))); s.sh = v(.555 * k, -1.02, -.10); s.el = s.sh + s.d * (.66 if s.male else .60); s.wr = s.el + s.d * (.62 if s.male else .56); s.hs = 1.24 if s.male else 1.08
        s.bones = [("base", None, v(0, -2.0, 0)), ("cabeza", "base", v(0, -.58, -.07))]
        for L, sg in (("I", -1), ("D", 1)): s.bones.append(("ojo" + L, "cabeza", s.cara.E * v(sg, 1, 1) * HS + v(0, -s.lift, 0)))
        for L, sg in (("I", -1), ("D", 1)):
            m = v(sg, 1, 1); s.bones += [("brazo" + L, "base", s.sh * m), ("codo" + L, "brazo" + L, s.el * m), ("mano" + L, "codo" + L, s.wr * m)]
            for name, pts, _ in s.fingers():
                for j in range(3): s.bones.append((f"{name}{j}{L}", ("mano" + L) if j == 0 else f"{name}{j-1}{L}", s.hw(np.array(pts[j])) * m))
        s.id = {b[0]: i for i, b in enumerate(s.bones)}; s._p = s.prof()
    @property
    def lift(s): return .195 if s.male else .205
    def folds(s, p, r=1.0):
        m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); a = (m - s.sh) @ s.d; L = np.linalg.norm(s.el - s.sh); lat = np.linalg.norm(np.cross(m - s.sh, s.d), axis=1); near = sst(.34, .20, lat); ang = np.arctan2((m - s.sh) @ s.ax[2], m[:, 2] - s.sh[2]); w = noise(p, 3.1) * 1.4
        o = .011 * np.sin((a - L) * 46 + 1.3 * np.sin(ang) + w) * np.exp(-((a - L * 1.06) / .17) ** 2) * near + .010 * np.sin(a * 38 + 2.0 * np.cos(ang) + w * 1.5) * np.exp(-((a - L * 1.62) / .15) ** 2) * near
        o += .0060 * np.sin((m[:, 1] * .8 + m[:, 0]) * 24 + w * 1.6) * np.exp(-((m[:, 0] - .50 * s.sw) / .13) ** 2 - ((m[:, 1] + 1.24) / .20) ** 2) + .0045 * np.sin(p[:, 1] * 21 + p[:, 0] * 6 + w * 2) * sst(-1.5, -1.95, p[:, 1]) * sst(.72, .5, np.abs(p[:, 0])); return (o + .006 * fbm(p, 2.6)) * r
    def hand(s, p):
        d = super().hand(p); L = np.linalg.norm(s.wr - s.el); a = s.wr - s.d * .10; r = 1.0 if s.male else .84
        arm = tube(p, [s.el + s.d * .06, s.el + s.d * L * .34, s.el + s.d * L * .72, s.wr + s.d * .02], [.098 * r, .102 * r, .074 * r, .062 * r], .02)
        q = s.hl(p); arm = arm + .0 * q[:, 0]; return smin(d, arm, .05)
    # la manga de Simón va remangada debajo del codo; la de Abril llega casi a la muñeca
    def ropa(s, out, tr): (s.simon3 if s.male else s.abril3)(out, tr)
    def cuffroll(s, m, at, r, w, th, n=2):
        cu = s.el + (s.wr - s.el) * at; q = m - cu; t = q @ s.d; rad = np.linalg.norm(q - t[:, None] * s.d, axis=1); d = 9
        for i in range(n): d = np.minimum(d, np.maximum(np.abs(rad - r - .006 * i) - th, np.abs(t - (i - .5 * (n - 1)) * w * .9) - w * .55) - .012)
        return d + .0018 * np.sin(np.arctan2(q @ s.ax[2], q[:, 2]) * 9)
    def simon3(s, out, tr):
        M = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); op = spline([-.75, -.95, -1.25, -1.6, -2.4], [.165, .165, .150, .165, .205])
        tee = lambda p: smax(smax(s.torso(p) + s.folds(p, .6), -cap(p, (0, -.60, -.08), (0, -.80, -.05), .30, .205), .02), -(p[:, 1] + 2.30), .01)
        neckband = lambda p: np.hypot(np.hypot(p[:, 0], (p[:, 2] + .065) * 1.02) - .205, (p[:, 1] + .815 + .30 * (p[:, 2] + .05))) - .022
        def tc(V, N): y = V[:, 1] + .05 * V[:, 0] ** 2; st = sst(.315, .335, np.abs(((y + 1.02) / .150) % 1 - .5)); return mixc(np.tile(rgb("#f4efe6"), (len(V), 1)), np.tile(rgb("#20365e"), (len(V), 1)), st * (y < -.90))
        s.cloth(out, "camiseta", lambda p: smin(tee(p), neckband(p), .012), (-.62, -2.32, -.5), (.62, -.70, .4), .0135, tr(6000), tc); s.paint(out["camiseta"], tc, (-.62, -2.32), (.62, -.70), 512)
        end = .36; pk = [(.215, -1.37), (.430, -1.355), (.425, -1.62), (.322, -1.665), (.220, -1.64)]; fl = [(.205, -1.345), (.440, -1.33), (.435, -1.425), (.322, -1.465), (.210, -1.445)]
        def jac(p):
            m = M(p); FO = s.folds(p, 1.35); body = s.torso(p, .044); sl = s.sleeve(m, .160, .140, .134, end); d = smin(body, sl, .09) + FO
            inner = np.minimum(s.torso(p, .004) + FO, cap(m, s.el + s.d * .08, s.wr + s.d * .2, .108, .100)); d = cut(d, inner, .012); o = np.maximum(m[:, 0] - op(p[:, 1]), -(p[:, 2] + .02)); d = cut(d, o, .02); d = cut(d, cap(p, (0, -.55, -.13), (0, -.845, -.11), .30, .200), .02)
            d = smin(d, s.cuffroll(m, end + .02, .132, .052, .016), .010)
            ed = np.abs(m[:, 0] - op(p[:, 1]) - .050); d = d + .0045 * np.exp(-(ed / .006) ** 2) * (p[:, 2] > 0) * (p[:, 1] < -1.2); d = d + .004 * np.exp(-((p[:, 1] + 2.21) / .006) ** 2)
            yoke = np.abs(p[:, 1] + 1.10 + .04 * m[:, 0]); d = d + .0045 * np.exp(-(yoke / .006) ** 2) * (p[:, 2] < -.12) * (m[:, 0] < .52)
            t = (m - s.sh) @ s.d; d = d + .004 * np.exp(-((t - .035) / .007) ** 2) * (np.linalg.norm(np.cross(m - s.sh, s.d), axis=1) < .24) * sst(.40, .50, m[:, 0])  # costura del hombro
            la = s.torso(p, .066); w = poly(m[:, 0], p[:, 1], [(.095, -.76), (.235, -.785), (.385, -.965), (.345, -1.105), (.215, -1.155), (.150, -1.02)]); co = smax(smax(np.abs(la - .014 + FO * .5) - .015, w + .010, .016), -p[:, 2] - .02, .02); d = smin(d, co - .008, .014)
            ring = np.hypot((np.hypot(p[:, 0], p[:, 2] + .13) - .222) * 1.4, (p[:, 1] + .785) * .52) - .052; d = smin(d, smax(ring, p[:, 2] - .01, .03), .05); T0 = s.torso(p, .044) + FO
            for sx in (1, -1): k = p[:, 0] * sx; b, f2 = poly(k, p[:, 1], pk), poly(k, p[:, 1], fl); d = smin(d, smax(np.maximum(T0 - .010, -p[:, 2]), b + .008, .016) - .006, .006); d = smin(d, smax(np.maximum(T0 - .024, -p[:, 2]), f2 + .008, .016) - .006, .006); d = d + .003 * np.exp(-((b + .024) / .0045) ** 2) * (p[:, 2] > 0) * (f2 > .012)
            return smax(d, -(p[:, 1] + 2.30), .01)
        s.cloth(out, "chaqueta", jac, (-1.45, -2.32, -.52), (1.45, -.68, .42), .0125, tr(30000), lambda V, N: np.tile(rgb("#d98f16"), (len(V), 1)))
        L = [s.button(v(.322 * sx, -1.420, 0), .020, "#5b3a1e", .084) for sx in (-1, 1)] + [s.button(v(-op(np.array([y]))[0] - .034, y, 0), .023, "#5b3a1e", .058) for y in (-1.17, -1.45, -1.74, -2.03)]
        V, T, N, C = join(L); out["botones"] = Pieza(V, T, N, C, "objeto", s.bind(V, "tela"), ao=False)
    def dorso(s, p, fn, lo, hi, px):
        """Frente y espalda con su propio dibujo: los triángulos de atrás usan la otra mitad de la textura."""
        T = p.T.copy(); at = p.V[T].mean(1)[:, 2] < -.02; idx, inv = np.unique(T[at], return_inverse=True); n = len(p.V); T[at] = inv.reshape(-1, 3) + n
        p.V, p.N, p.C = (np.concatenate([a, a[idx]]) for a in (p.V, p.N, p.C)); p.B = tuple(np.concatenate([a, a[idx]]) for a in p.B); p.T = T; w, h = hi[0] - lo[0], hi[1] - lo[1]; H = int(px * h / w); x, y = np.meshgrid(lo[0] + (np.arange(px) + .5) / px * w, hi[1] - (np.arange(H) + .5) / H * h)
        p.tex = np.concatenate([np.clip(fn(np.stack([x, y, np.full_like(x, z)], -1).reshape(-1, 3).astype(F), None), 0, 1).reshape(H, px, 3) for z in (.3, -.3)], 1); u = (p.V[:, 0] - lo[0]) / w / 2; u[n:] += .5; p.uv = np.stack([u, (p.V[:, 1] - lo[1]) / h], -1).astype(F); p.C[:] = 1
    def neckw(s, P): return s.cara.f((P - v(0, s.lift * -1, 0)) / HS, ears=False) * HS
    def abril3(s, out, tr):
        M = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); end = .74
        def tee(p):
            m = M(p); d = smin(s.torso(p, .010), s.sleeve(m, .136, .124, .112, end), .075) + s.folds(p, 1.25); d = cut(d, cap(m, s.el + s.d * .30, s.wr + s.d * .2, .078, .074), .012); d = cut(d, cap(p, (0, -.55, -.10), (0, -.895, -.02), .30, .212), .02)
            d = smin(d, s.cuffroll(m, end - .02, .100, .062, .015, 1), .012); d = smin(d, np.hypot(np.hypot(p[:, 0], p[:, 2] + .025) - .212, p[:, 1] + .905 + .32 * (p[:, 2] + .03)) - .018, .010); return smax(d, -(p[:, 1] + 2.30), .01)
        s.cloth(out, "camiseta", tee, (-1.35, -2.32, -.5), (1.35, -.72, .42), .0130, tr(16000), lambda V, N: np.tile(rgb("#e87458"), (len(V), 1)))
        T0 = lambda p: s.torso(p, .010) + s.folds(p, .8); cx = spline([-.70, -.86, -1.0, -1.25], [.262, .258, .236, .205])
        def peto(p):
            m = M(p); y = p[:, 1]; t = T0(p); lay = lambda a, b: smax(t - b + .006, a - t, .01)
            bib = np.maximum(poly(m[:, 0], y, [(-.3, -1.205), (.235, -1.190), (.262, -1.42), (.33, -1.62), (.60, -1.76), (.70, -2.45), (-.3, -2.45)]), -p[:, 2] - .02); d = smax(lay(-.010, .032), bib + .006, .016) - .004
            # atrás sube hasta los tirantes, como en la hoja
            bb = np.maximum(poly(m[:, 0], y, [(-.3, -1.30), (.20, -1.30), (.235, -1.50), (.30, -1.66), (.60, -1.78), (.70, -2.45), (-.3, -2.45)]), p[:, 2] + .10); d = smin(d, smax(lay(-.010, .030), bb + .006, .016) - .004, .01); low = np.maximum(lay(-.010, .028), y + 1.78 + .1 * sst(.1, -.2, p[:, 2])); d = smin(d, low, .01)
            st = smax(lay(-.010, .030), np.abs(m[:, 0] - cx(y)) - .046, .014) - .003; st = np.maximum(st, -(y + np.where(p[:, 2] < -.10, 1.43, 1.255))); d = smin(d, st, .006)
            pk = np.maximum(poly(p[:, 0], y, [(-.150, -1.38), (.150, -1.38), (.140, -1.615), (0, -1.660), (-.140, -1.615)]), -p[:, 2]); d = smin(d, smax(np.maximum(t - .040, -t), pk + .006, .014) - .005, .006); d = np.minimum(d, np.maximum(np.maximum(t - .048, np.maximum(np.abs(p[:, 0]) - .152, np.abs(y + 1.392) - .014)), -p[:, 2]) - .002)
            d = np.minimum(d, np.maximum(np.maximum(t - .037, np.abs(y + 1.208 - .05 * m[:, 0]) - .018), np.maximum(m[:, 0] - .235, -p[:, 2])) - .003); wb = np.maximum(t - .040, np.abs(y + 1.82) - .046); d = np.minimum(d, wb - .003); return smax(d, -(y + 2.30), .01)
        def pcol(V, N):
            C = np.tile(rgb("#12807c"), (len(V), 1)); y = V[:, 1]; ax = np.abs(V[:, 0]); atras = V[:, 2] < 0; bol = np.abs(poly(V[:, 0], y, [(-.134, -1.425), (.134, -1.425), (.125, -1.602), (0, -1.643), (-.125, -1.602)])); e = np.minimum(np.where(atras, np.where(ax < .19, np.abs(y + 1.325), 9), bol), np.abs(np.abs(y + 1.82) - .033)); e = np.minimum(e, np.where(y > np.where(atras, -1.30, -1.22), np.abs(np.abs(ax - cx(y)) - .034), 9)); e = np.minimum(e, np.where((ax < .235) & ~atras, np.abs(y + 1.232 - .05 * ax), 9)); ds = np.sin((V[:, 0] * .8 + y) * 165) > -.35; return mixc(C, np.tile(rgb("#e6c468"), (len(V), 1)), sst(.0048, .0026, e) * ds)
        s.cloth(out, "peto", peto, (-.66, -2.32, -.50), (.66, -.72, .46), .0098, tr(20000), pcol); s.dorso(out["peto"], pcol, (-.66, -2.32), (.66, -.72), 768)
        L = [s.button(v(.212 * sx, -1.262, 0), .038, "#e2a52a", .066) for sx in (-1, 1)] + [s.button(v(.212 * sx, -1.262, 0), .024, "#f0bd48", .078) for sx in (-1, 1)]
        for sx in (-1, 1):  # la hebilla
            c = v(.212 * sx, -1.225, .5)
            for _ in range(60): c[2] -= float(s.torso(c[None], .070)[0]) * .7
            pts = [c + v(a, b, 0) for a, b in ((-.050, .045), (-.050, .005), (-.026, -.030), (.026, -.030), (.050, .005), (.050, .045), (-.050, .045))]; V, T, N = tubemesh(pts, [.0075] * 7, 8, 1, (0, 0, 1)); L.append((V, T, N, np.tile(rgb("#e2a52a"), (len(V), 1))))
        V, T, N, C = join(L); out["botones"] = Pieza(V, T, N, C, "metal", s.bind(V, "tela"), ao=False)
        # dos cadenas y un dije
        L = []; surfz = lambda p: np.minimum(tee(p), s.neckw(p))
        for drop, r in ((.060, .0095), (.155, .0055)):
            pts = []
            for a in np.linspace(-1.32, 1.32, 30):
                P = v(.158 * np.sin(a), -.800 - drop * np.cos(a), .5)
                for _ in range(60): P[2] = max(-.08, P[2] - float(surfz(P[None])[0]) * .7)
                pts.append(P + v(0, 0, r))
            V, T, N = tubemesh(pts, [r] * 30, 7); L.append((V, T, N, np.tile(rgb("#e2a52a"), (len(V), 1)))); mid = pts[15]
        c = mid + v(0, -.036, .010); V, T, N = mesh(lambda p: ell(p, c, (.030, .032, .013)), c - .05, c + .05, .008); L.append((V, T, N, np.tile(rgb("#e2a52a"), (len(V), 1)))); V, T, N, C = join(L); out["collar"] = Pieza(V, T, N, C, "metal", s.bind(V, "tela"), ao=False)
