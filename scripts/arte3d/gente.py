"""Personas para las escenas: proporciones humanas (metros), articulaciones, ropa de época con caída y pliegues, y cara de verdad."""
from sdf import *
from rostro import Rostro
import fast_simplification
def rgb(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)
PIEL = ["#b98262", "#a56b4a", "#8a5638", "#c99a78", "#9c6243"]
def rotv(ax, a): c, s = np.cos(a), np.sin(a); return {"x": np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), "y": np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), "z": np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
def figura(tipo="traje", pose="pie", semilla=0, sombrero="fieltro", col=None, paso=.0135, tris=9000, piel=None, mujer=False, barro=0.0, cara=True, arma=False, giro_cabeza=0.0):
    r = np.random.default_rng(semilla); j = lambda a: r.normal(0, a); c = dict(saco="#2e2c33", pantalon="#26242a", camisa="#e6ddcc", falda="#5a2f34", zapato="#1c1512", sombrero="#33291f", cinta="#15110e", pelo="#1a120d", correa="#8a7450"); c.update(col or {}); C = {k: rgb(x) for k, x in c.items()}; sk = rgb(piel or PIEL[semilla % 5])
    # articulaciones (derecha +x). y=0 el suelo
    ca = v(0, .93, 0); pe = v(0, 1.30, -.01); cu = v(0, 1.47, -.005); he = v(0, 1.625, .02); sh = [v(-.185, 1.40, 0), v(.185, 1.40, 0)]; hi = [v(-.095, .90, 0), v(.095, .90, 0)]; kn = [v(-.105 + j(.01), .49, .02), v(.105 + j(.01), .49, .02)]; an = [v(-.115 + j(.02), .09, -.02), v(.115 + j(.02), .09, -.02)]; el = [v(-.265, 1.13, -.03), v(.265, 1.13, -.03)]; wr = [v(-.275, .89, .06), v(.275, .89, .06)]; toe = [v(-.02, -.045, .15), v(.02, -.045, .15)]
    if mujer: sh = [s * v(.88, 1, 1) for s in sh]
    if pose == "camina": k = r.choice([-1, 1]); kn = [v(-.10, .50, .16 * k), v(.10, .50, -.04 * k)]; an = [v(-.10, .11, .27 * k), v(.10, .13 if k > 0 else .10, -.27 * k)]; el = [v(-.26, 1.14, -.16 * k), v(.26, 1.14, .12 * k)]; wr = [v(-.24, .93, -.10 * k + .05), v(.24, .95, .26 * k + .05)]
    if pose == "corre": k = r.choice([-1, 1]); kn = [v(-.10, .60, .34 * k), v(.10, .50, -.10 * k)]; an = [v(-.10, .30, .16 * k), v(.10, .22, -.46 * k)]; el = [v(-.27, 1.17, -.24 * k), v(.27, 1.17, .16 * k)]; wr = [v(-.20, 1.14, -.02 * k), v(.20, 1.28, .34 * k)]; pe = pe + v(0, -.02, .06); 
    if pose == "brazo": el[1] = v(.34, 1.58, .06); wr[1] = v(.33 + j(.05), 1.83, .10)
    if pose == "brazos": el = [v(-.35, 1.55, .05), v(.35, 1.57, .05)]; wr = [v(-.38, 1.81, .10), v(.36, 1.83, .08)]
    if pose == "charla": el[1] = v(.27, 1.15, .02); wr[1] = v(.17, 1.22, .24)
    if pose == "cruzados": el = [v(-.27, 1.14, .05), v(.27, 1.14, .05)]; wr = [v(.10, 1.17, .19), v(-.10, 1.20, .17)]
    if pose == "discurso": el = [v(-.33, 1.20, .06), v(.36, 1.56, .10)]; wr = [v(-.30, 1.18, .30), v(.42, 1.80, .20)]
    if pose == "sentado": ca = v(0, .47, 0); d = ca - v(0, .93, 0); pe, cu, he = pe + d + v(0, 0, .03), cu + d + v(0, 0, .05), he + d + v(0, 0, .08); sh = [s + d + v(0, 0, .04) for s in sh]; hi = [h + d for h in hi]; kn = [v(-.17, .50, .43), v(.15, .52, .42)]; an = [v(-.19, .09, .42), v(.19, .09, .50)]; el = [v(-.29, .74, .16), v(.29, .74, .16)]; wr = [v(-.10, .66, .36), v(.12, .72, .38)]
    if pose == "fusil": el = [v(-.27, 1.14, .02), v(.29, 1.17, .10)]; wr = [v(-.13, 1.10, .22), v(.20, 1.24, .37)]
    if pose == "vigia": ca = v(0, .90, -.02); pe = v(0, 1.25, .10); cu = v(0, 1.41, .15); he = v(0, 1.55, .20); sh = [v(-.185, 1.35, .13), v(.185, 1.35, .13)]; el = [v(-.27, 1.16, .33), v(.27, 1.16, .33)]; wr = [v(-.10, 1.28, .46), v(.10, 1.30, .56)]; kn = [v(-.12, .48, .14), v(.12, .47, -.02)]; an = [v(-.13, .09, .02), v(.15, .09, -.22)]
    ab = tipo in ("abrigo", "guerrera", "guerrera2"); sol = tipo.startswith("guerrera"); vest = mujer
    K = .19 if mujer else .186  # tamaño de la cabeza
    ro = Rostro(jaw=.29 + r.uniform(0, .04), chin=.08 + r.uniform(0, .025), nose=r.uniform(.85, 1.35), nosew=r.uniform(.9, 1.15), lip=r.uniform(.7, 1.0), neckr=.15, up=.052, lo=.036); ro.er *= .86; ro.lid *= .875; ro.ea *= .84
    Rh = rotv("y", giro_cabeza) @ rotv("z", j(.05)) @ rotv("x", (.12 if pose == "sentado" else 0) + j(.05)); hq = lambda p: ((p - he) @ Rh / K).astype(F)
    armr = (.062, .050, .043) if not mujer else (.050, .042, .036); hem = {"abrigo": .47, "guerrera": .66, "guerrera2": .66, "ruana": .80}.get(tipo, .80)
    tr = lambda p, q: np.stack([p[:, 0], p[:, 1], p[:, 2]], -1)
    def brazo(p, i, k=1.0): return smin(cap(p, sh[i], el[i], armr[0] * k, armr[1] * k), cap(p, el[i], wr[i], armr[1] * k, armr[2] * k), .03)
    def cuerpo(p):  # saco, abrigo o guerrera
        t = np.clip((p[:, 1] - ca[1]) / (cu[1] - ca[1]), 0, 1); cz = ca[2] + (cu[2] - ca[2]) * t; w = np.interp(t, [0, .28, .62, .86, 1], [.170, .152, .180, .185, .10] if not mujer else [.165, .125, .152, .150, .075]); dd = np.interp(t, [0, .3, .65, .9, 1], [.120, .105, .125, .105, .07]); x = p[:, 0] - (ca[0] + (cu[0] - ca[0]) * t); d = (np.hypot(x / w, (p[:, 2] - cz) / dd) - 1) * np.minimum(w, dd) * .9; return smax(d, np.maximum(p[:, 1] - cu[1] - .015, ca[1] - .02 - p[:, 1]), .04)
    def faldon(p):
        if pose == "sentado": return np.minimum(cap(p, ca + v(-.08, 0, 0), kn[0] + v(0, .02, -.08), .135, .105), cap(p, ca + v(.08, 0, 0), kn[1] + v(0, .02, -.08), .135, .105))
        t = np.clip((ca[1] + .05 - p[:, 1]) / (ca[1] + .05 - hem), 0, 1.02); an_ = np.arctan2(p[:, 2], p[:, 0]); w = .165 + .055 * t + .010 * t * np.sin(an_ * 7 + semilla); dd = .118 + .07 * t + .010 * t * np.sin(an_ * 7 + semilla); d = (np.hypot(p[:, 0] / w, (p[:, 2] - ca[2]) / dd) - 1) * dd * .9; d = smax(d, np.maximum(hem - p[:, 1], p[:, 1] - ca[1] - .06), .012); return cut(d, np.maximum(np.maximum(np.abs(p[:, 0] - .0) - .014 * t, -p[:, 2]), p[:, 1] - ca[1] + .10), .01) if ab else d
    def falda(p): L0 = .30 if tipo == "vestido40" else .06; t = np.clip((1.06 - p[:, 1]) / (1.06 - L0 - (.12 if tipo == "vestido40" else 0)), 0, 1.02); an_ = np.arctan2(p[:, 2], p[:, 0]); ex = (.13 if tipo == "vestido40" else .20) * t ** 1.1; fr = .016 * t * np.sin(an_ * 9 + semilla + 1.3 * np.sin(an_ * 2)); w = .125 + ex + fr; dd = .098 + ex + fr; d = (np.hypot(p[:, 0] / w, p[:, 2] / dd) - 1) * dd * .9; return smax(d, np.maximum((.42 if tipo == "vestido40" else .06) - p[:, 1], p[:, 1] - 1.08), .012)
    def ruana(p): t = np.clip((1.47 - p[:, 1]) / .62, 0, 1); an_ = np.arctan2(p[:, 2], p[:, 0]); w = .10 + .27 * t ** .55; dd = .085 + .15 * t ** .6 + .012 * t * np.sin(an_ * 8 + semilla); d = (np.hypot(p[:, 0] / w, p[:, 2] / dd) - 1) * dd * .85; return smax(d, np.maximum(.86 + .05 * np.abs(p[:, 0]) / .3 - p[:, 1], p[:, 1] - 1.50), .02)
    def pierna(p, i, k=1.0): a = .083 if sol else .078; b = .052 if sol else .060; low = cap(p, kn[i], an[i], b, .046 if sol else .058); return smin(cap(p, hi[i], kn[i], a * k, b * k + (.012 if sol else 0)), low, .03)
    def zap(p, i): f = an[i] + toe[i]; f = f + (an[i] - kn[i]) * 0; return smin(cap(p, an[i] + v(0, -.035, -.02), f, .042, .034), cap(p, an[i] + v(0, .05, 0), an[i] + v(0, -.03, 0), .044, .042), .03)
    def mano(p, i):
        u = (wr[i] - el[i]) / np.linalg.norm(wr[i] - el[i]); a = np.cross(u, v(0, 0, 1)); a = a / max(np.linalg.norm(a), 1e-6); n = np.cross(a, u); d = cap(p, wr[i], wr[i] + u * .05, .026, .031); c0 = wr[i] + u * .075; bend = n * (.030 if pose in ("fusil", "sentado", "discurso", "brazo") else .012)
        for k in (-1.5, -.5, .5, 1.5): b = c0 + a * k * .0165; d = smin(d, tube(p, [b, b + u * .034 + bend * .5, b + u * .052 + bend * 1.8], [.0115, .0105, .009], .004), .006)
        return smin(d, tube(p, [wr[i] + u * .02 + a * .022 * (1 if i else -1), wr[i] + u * .058 + a * .046 * (1 if i else -1) + bend * .5], [.013, .010]), .010)
    H = {"fieltro": 1, "copa": 1, "gorra": 1, "brodie": 1, "adrian": 1, "pamela": 1, "campana": 1, "paja": 1}
    def somb(q):
        x, y, z = q[:, 0], q[:, 1], q[:, 2] + .04; rr = np.hypot(x, z * .92)
        if sombrero in ("fieltro", "paja"): cr = smax(ell(q, (0, .42, -.04), (.415, .36, .46)), .30 - y, .02); cr = cut(cr, ell(q, (0, .84, .0), (.10, .12, .40)), .06); br = np.maximum(rr - .70, np.abs(y - .30 - .07 * (np.abs(x) / .6) ** 2 + .05 * z) - .012) - .012; return smin(cr, br, .05)
        if sombrero == "copa": return smin(smax(np.hypot(x, z * .9) - .40, np.abs(y - .62) - .34, .03), np.maximum(rr - .60, np.abs(y - .29 - .06 * (x / .6) ** 2) - .012) - .01, .04)
        if sombrero == "gorra": return smin(smax(ell(q, (0, .36, -.05), (.50, .19, .56)), .25 - y, .03), np.maximum(ell(q, (0, .25, .34), (.30, .05, .27)), -z), .03)
        if sombrero == "brodie": return smin(smax(ell(q, (0, .30, -.04), (.47, .33, .52)), .27 - y, .02), np.maximum(rr - .80, np.abs(y - .265 + .06 * rr ** 2) - .010) - .010, .05)
        if sombrero == "adrian": return smin(smin(smax(ell(q, (0, .27, -.05), (.455, .40, .50)), .20 - y, .02), np.maximum(rr - .60, np.abs(y - .20 + .12 * np.abs(z) * .4) - .010) - .010, .05), cap(q, (0, .69, .12), (0, .52, -.48), .03), .03)
        if sombrero == "pamela": return smin(smin(smax(ell(q, (0, .40, -.06), (.44, .26, .46)), .28 - y, .03), np.maximum(rr - .92, np.abs(y - .33 - .10 * np.sin(np.arctan2(z, x) * 2 + 1) * (rr / .9) ** 2) - .014) - .014, .06), ball(q, (.36, .50, .20), .17) + .05 * noise(q, 7), .05)
        if sombrero == "campana": return smin(smax(ell(q, (0, .24, -.07), (.47, .47, .51)), .10 - y - .10 * z, .03), np.maximum(rr - .58, np.abs(y - .12 - .05 * z) - .02) - .014, .05)
        return np.full(len(q), 9., F)
    def pelo(q): L0 = -.42 if mujer else -.14; d = smin(ell(q, (0, .18, -.075), (.425, .455, .475)), ell(q, (0, .0 if mujer else .06, -.18), (.42, .46 if mujer else .30, .36)), .08) + .012 * np.sin(q[:, 0] * 40 + 3 * noise(q, 3)) + .01 * noise(q, 7); fz = np.minimum(np.minimum(.36 - np.abs(q[:, 0]), q[:, 2] - .02), .33 - q[:, 1]); return smax(np.maximum(d, L0 - q[:, 1]), fz, .04)
    parts = []; pl = lambda p, a=.006, f=9: a * fbm(p, f, 2)
    arr = lambda p: .007 * np.sin(((p - el[0]) @ v(.2, 1, 0)) * 75 + 4 * noise(p, 6)) * (np.exp(-((np.linalg.norm(p - el[0], axis=1)) / .09) ** 2) + np.exp(-((np.linalg.norm(p - el[1], axis=1)) / .09) ** 2)) + .008 * np.sin(p[:, 1] * 70 + 4 * noise(p, 5)) * (np.exp(-(np.linalg.norm(p - kn[0], axis=1) / .10) ** 2) + np.exp(-(np.linalg.norm(p - kn[1], axis=1) / .10) ** 2) + .6 * np.exp(-(np.linalg.norm(p - an[0], axis=1) / .08) ** 2) + .6 * np.exp(-(np.linalg.norm(p - an[1], axis=1) / .08) ** 2))
    if vest:
        if tipo in ("vestido", "vestido40"): parts += [(lambda p: smin(smin(cuerpo(p), falda(p), .03), np.minimum(brazo(p, 0), brazo(p, 1)), .03) + pl(p) + arr(p), C["falda"])]
        else: parts += [(lambda p: smin(cuerpo(p) - .008, np.minimum(brazo(p, 0), brazo(p, 1)), .03) + pl(p) + arr(p), C["saco"]), (lambda p: falda(p) + pl(p), C["falda"])]
    else:
        up = lambda p: smin(smin(cuerpo(p), np.minimum(brazo(p, 0), brazo(p, 1)), .035), faldon(p), .03)
        if tipo == "camisa": parts += [(lambda p: smin(cuerpo(p) - .004, np.minimum(brazo(p, 0), brazo(p, 1)), .035) + pl(p) + arr(p), C["camisa"])]
        elif tipo == "ruana": parts += [(lambda p: ruana(p) + pl(p, .008, 6), C["saco"]), (lambda p: np.minimum(brazo(p, 0), brazo(p, 1)) + arr(p), C["camisa"])]
        else:
            ab_ = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - .055 * np.clip((p[:, 1] - pe[1] + .10) / .22, 0, 1), -(p[:, 2] - cu[2])), pe[1] - .10 - p[:, 1])
            parts += [((lambda p: up(p) + pl(p) + arr(p)) if sol else (lambda p: cut(up(p) + pl(p) + arr(p), ab_(p), .008)), C["saco"])]
            if not sol: parts += [(lambda p: cuerpo(p) + .012, C["camisa"]), (lambda p: np.maximum(cap(p, cu + v(0, -.02, .085), pe + v(0, -.08, .12), .014, .020), -p[:, 2]), C["cinta"])]
        parts += [(lambda p: np.minimum(pierna(p, 0), pierna(p, 1)) + pl(p) + arr(p) + (.0035 * np.abs(np.sin(p[:, 1] * 105 + p[:, 0] * 30)) * (p[:, 1] < kn[0][1] - .05) if sol and pose != "sentado" else 0), C["pantalon"])]
    if tipo == "vestido40": parts += [(lambda p: np.minimum(*(smin(cap(p, kn[i], an[i] + v(0, .12, -.012), .046, .050), cap(p, an[i] + v(0, .16, -.01), an[i], .044, .032), .03) for i in (0, 1))), sk * .9)]
    parts += [(lambda p: np.minimum(zap(p, 0), zap(p, 1)), C["zapato"]), (lambda p: np.minimum(mano(p, 0), mano(p, 1)), sk)]
    if sol:  # correaje, cinturón y cartucheras
        def corr(p): b = cuerpo(p); s1 = np.abs((p[:, 0] - .0) * .8 + (p[:, 1] - pe[1]) * .6) - .020; s2 = np.abs((p[:, 0] - .0) * .8 - (p[:, 1] - pe[1]) * .6) - .020; w = np.abs(p[:, 1] - ca[1] - .10) - .024; d = np.maximum(np.abs(b - .010) - .008, np.minimum(np.maximum(np.minimum(s1, s2), ca[1] + .10 - p[:, 1]), w)); ax = np.abs(np.abs(p[:, 0]) - .085); return np.minimum(d, box(np.stack([ax, p[:, 1], p[:, 2]], -1), (0, ca[1] + .09, ca[2] + .118), (.045, .038, .022), .01))
        parts += [(corr, C["correa"])]
    hd = [(lambda p: ro.f(hq(p)) * K, None)] if cara else [(lambda p: ell(hq(p), (0, 0, 0), (.38, .52, .46)) * K, sk)]
    if sombrero not in ("brodie", "adrian"): hd += [(lambda p: pelo(hq(p)) * K, C["pelo"])]
    else: hd += [(lambda p: np.maximum(pelo(hq(p)) + .02, hq(p)[:, 1] - .3) * K, C["pelo"]), (lambda p: tube(hq(p), [(-.39, .22, .02), (-.33, -.22, .12), (0, -.55, .24), (.33, -.22, .12), (.39, .22, .02)], [.022] * 5) * K, C["correa"] * .5)]
    if sombrero in H: hd += [(lambda p: somb(hq(p)) * K, C["sombrero"])]
    if sombrero in ("fieltro", "copa", "paja", "pamela", "campana"): hd += [(lambda p: np.maximum(np.abs(somb(hq(p))) - .015, np.abs(hq(p)[:, 1] - .37) - .05) * K, C["cinta"])]
    V, T, N, Co, o = [], [], [], [], 0; pts = np.array([ca, he + v(0, .1, 0)] + sh + hi + kn + an + el + wr); lo = pts.min(0) - .26; hi_ = pts.max(0) + .26; lo[1] = -.02
    for k, (fn, colr) in enumerate(parts + hd):
        head = k >= len(parts); st = paso * (.62 if head and cara else 1); a, b = (he - .27, he + .27) if head else (lo, hi_)
        if fn is parts[-1 if not sol else -2][0]: w0 = np.minimum(*wr) - .19; w1 = np.maximum(*wr) + .19; a, b, st = w0, w1, paso * .62
        try: v_, t_, n_ = mesh(fn, a, b, st)
        except (ValueError, RuntimeError): continue
        if colr is None:
            q = hq(v_); y = q[:, 1]; ax = np.abs(q[:, 0]); c_ = np.tile(sk, (len(v_), 1)); my = ro.mouth_y(q[:, 0]); li = np.exp(-((y - my) / .045) ** 2) * (ax < ro.lipw) * sst(.34, .42, q[:, 2]); c_ = c_ * (1 - li[:, None] * np.array([.18, .48, .45])); br = np.exp(-(((y - .165) / .026) ** 2)) * (ax > .055) * (ax < .28) * (q[:, 2] > .1); c_ = c_ * (1 - .82 * br)[:, None]
            ey = np.linalg.norm(np.stack([ax, y, q[:, 2]], -1) - ro.eye, axis=1); eb = (ey < ro.er + .012) & (q[:, 2] > ro.eye[2] + .02); ir = np.hypot(ax - ro.eye[0], y - ro.eye[1]); c_[eb] = np.where((ir < .046)[:, None], rgb("#1d120c"), rgb("#d8cdbf"))[eb]
            if not mujer: c_ = c_ * (1 - r.uniform(.05, .34) * (sst(-.17, -.27, y) * sst(.0, .15, q[:, 2]) * sst(-.6, -.48, y))[:, None])
            c_ = c_ * (1 - .22 * np.exp(-((ey - ro.lid) / .03) ** 2))[:, None]
        else: c_ = np.tile(colr, (len(v_), 1)) * (1 + .16 * fbm(v_, 11))[:, None]
        if barro: m = np.clip(sst(.95, .05, v_[:, 1]) * .75 + .35 * fbm(v_, 5), 0, 1) * barro; c_ = c_ * (1 - m[:, None]) + rgb("#5b452c") * m[:, None] * (1 + .3 * fbm(v_, 13))[:, None]
        V.append(v_); T.append(t_ + o); Co.append(np.clip(c_, 0, 1)); o += len(v_)
    # ojos cerrados dentro de la cuenca: el globo
    if cara:
        for sg in (-1, 1):
            e = ro.eye * v(sg, 1, 1); v_, t_, _ = mesh(lambda p: ball(p, e, ro.er), e - .13, e + .13, .02); q = v_ - e; ir = np.hypot(q[:, 0], q[:, 1]); c_ = np.where((ir < .047)[:, None], rgb("#1d120c"), rgb("#d9cec0")); V.append((v_ * K) @ Rh.T + he); T.append(t_ + o); Co.append(c_); o += len(v_)
    V, T, Co = np.concatenate(V).astype(F), np.concatenate(T).astype(np.int32), np.concatenate(Co)
    if len(T) > tris:
        from scipy.spatial import cKDTree
        for ag in (1, 2, 3, 5, 7):
            a, b = fast_simplification.simplify(V, T, target_count=tris, agg=ag)
            if len(b) <= tris * 1.1: break
        Co = Co[cKDTree(V).query(a)[1]]; V, T = a, b
    return V, T, Co, dict(wr=wr, el=el, he=he, ca=ca, sh=sh)
