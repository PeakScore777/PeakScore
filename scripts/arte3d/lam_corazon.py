"""El corazón abierto por delante. La derecha del paciente queda a la izquierda. Azul: poco oxígeno; rojo: mucho (es una convención)."""
from taller import *
L = Lamina("heart", 1000, 880, 1500, spp=72); L.cielo((.80, .86, .95), .55)
L.luz("AREA", (-3.2, 3.6, 4.2), (0, 0, 0), 330, (1, .95, .88), 2.2); L.luz("AREA", (3.6, .4, 3.4), (0, 0, 0), 80, (.82, .9, 1), 3); L.luz("AREA", (2.2, 3.4, -2.8), (0, .2, 0), 260, (1, .94, .9), 1.5)
CZ = .13
def seg(p, a, b): a, b = v(*a), v(*b); return np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
ext = lambda p: smin(smin(smin(cap(p, (.02, .0, -.02), (.34, -.70, .04), .60, .33), ball(p, (.30, -.20, -.02), .55), .15), ell(p, (-.17, -.18, .06), (.40, .50, .44)), .16), smin(ell(p, (-.45, .33, -.02), (.335, .335, .34)), ell(p, (.40, .40, -.10), (.36, .28, .32)), .10), .13)
RA = lambda p: ell(p, (-.45, .33, .02), (.255, .26, .32))
RV = lambda p: smin(cap(p, (-.36, -.06, .06), (.10, -.72, .08), .245, .075), cap(p, (-.12, -.12, .14), (-.05, .46, .17), .13, .118), .12)
LV = lambda p: cap(p, (.32, -.03, .03), (.42, -.62, .06), .225, .105)
LA = lambda p: ell(p, (.39, .40, -.02), (.255, .175, .25))
BOCAS_D = [((-.52, .80, -.12), (-.46, .42, -.08), .098), ((-.44, .05, -.24), (-.45, -.30, -.26), .094)]; BOCAS_I = [((.50, .47, -.20), (.95, .60, -.22), .058), ((.50, .35, -.20), (.95, .31, -.22), .058), ((.20, -.02, -.10), (.04, .38, -.06), .100)]
tubos = lambda p, L: np.minimum.reduce([cap(p, a, b, r) for a, b, r in L])
DER = lambda p: smin(smin(RA(p), RV(p), .05), tubos(p, BOCAS_D), .02); IZQ = lambda p: smin(smin(smin(LA(p), LV(p), .05), cap(p, (.350, .34, .03), (.338, .12, .04), .150, .155), .05), tubos(p, BOCAS_I), .02)
def trab(p):  # trabéculas: cordones de músculo dentro de los ventrículos
    q = p * v(9, 3.4, 9) + .5 * np.stack([noise(p, 6), noise(p + 3, 6), noise(p + 7, 6)], -1); r = 1 - np.abs(noise(q, 1.0)); q2 = p * v(6, 5, 15) @ np.array([[.8, .6, 0], [-.6, .8, 0], [0, 0, 1]], F); return .045 * np.maximum(r - .55, 0) + .030 * np.maximum(1 - np.abs(noise(q2, 1.1)) - .6, 0)
PAP = [((-.02, -.60, -.04), (-.18, -.36, .04), .055, .032), ((.05, -.52, -.06), (-.05, -.27, .02), .05, .03), ((.30, -.56, -.03), (.27, -.33, .03), .052, .034), ((.50, -.48, -.03), (.44, -.27, .03), .055, .034)]
def carne(p):
    fib = .0045 * np.sin((p[:, 0] * .55 + p[:, 1] * .83 + .25 * p[:, 2]) * 62 + 3 * noise(p, 2.2)) + .010 * fbm(p, 3.2); d = ext(p) + fib * sst(.15, -.1, p[:, 1]) - .012 * np.maximum(noise(p, 12), 0) * sst(.05, .2, p[:, 1])
    d = smin(d, np.abs(ell(p, (0, .12, 0), (.72, .10, .60))) * 0 + 9, .02) if False else d
    t = sst(.10, -.15, p[:, 1]); cav = np.minimum(DER(p), IZQ(p)) + trab(p) * t + .006 * fbm(p, 9)
    for a, b, r0, r1 in PAP: cav = smax(cav, -cap(p, a, b, r0, r1), .035)
    d = smax(d, p[:, 2] - CZ - .010 * fbm(p, 4), .022); d = cut(d, cav, .020)
    for a, b, r in SURCO: d = cut(d, tube(p, a, [r * .6] * len(a), .01), .01) if False else d
    return d
SURCO = []
V, T, N = mesh(carne, (-.92, -1.14, -.62), (1.0, .82, .30), .0098 if not BORRADOR else .016); print("músculo", len(T), flush=True)
def color(V, N, der, izq):
    x, y, z = V.T; C = np.tile(rgb("#a8322c"), (len(V), 1)); f = noise(V @ np.array([[.55, .83, 0], [.83, -.55, 0], [0, 0, 1]], F) * v(1, 7, 1), 5); C = C * (1 + .28 * f)[:, None]
    gr = np.exp(-((y - .10 - .10 * x) / .075) ** 2) * sst(-.35, .25, fbm(V, 4.5)) + .8 * np.exp(-((x - .06 - .35 * (y + .1)) / .05) ** 2) * sst(.0, .5, fbm(V, 6)) * (y < .1); C = mixc(C, np.tile(rgb("#efc46b"), (len(V), 1)), np.clip(gr, 0, .92))
    cara = sst(CZ - .030, CZ - .012, z) * sst(.62, .86, N[:, 2]); rr = np.hypot(x - .08, y + .12); th = np.arctan2(y + .12, x - .08); a = .75 * noise(np.stack([th * 2.2, rr * 17, z], -1), 2.4) + .35 * fbm(V, 8); pk = mixc(np.tile(rgb("#e9a08c"), (len(V), 1)), np.tile(rgb("#c96a5c"), (len(V), 1)), np.clip(.36 + .75 * a, 0, 1)); C = mixc(C, pk, cara)
    en = np.minimum(DER(V), IZQ(V)); inn = sst(.050, .018, en) * (1 - cara); hondo = sst(CZ, CZ - .36, z); dc = DER(V) < IZQ(V); base = np.where(dc[:, None], rgb("#4a4a86") if der else rgb("#a4564e"), rgb("#a8221f") if izq else rgb("#a4564e")); k = base * (1.15 - .62 * hondo)[:, None] * (1 + .35 * noise(V * v(3, 1, 3), 7))[:, None]; C = mixc(C, np.clip(k, 0, 1), inn); return np.clip(C, 0, 1)
carnem = L.mat("carne", None, rug=.42, capa=.35, sss=.06, bump=.22, bf=26)
PARTE = "miocardio"
for i, (d, z) in enumerate(((0, 0), (1, 0), (1, 1))):
    c_ = color(V, N, d, z)
    if i < 2: L.malla(f"musculo{i}", V, T, carnem, PARTE, 10 + i, c_); continue
    M = V[T].mean(1); ha = np.minimum(DER(M), IZQ(M)) < .035; R_ = DER(M) < IZQ(M); ad, vd, ai, vi = ha & R_ & (RA(M) < RV(M)), ha & R_ & (RA(M) >= RV(M)), ha & ~R_ & (LA(M) < LV(M)), ha & ~R_ & (LA(M) >= LV(M)); tb = ~ha & (M[:, 2] > CZ - .06) & (DER(M) < .24) & (IZQ(M) < .24) & (M[:, 1] < .0) & (M[:, 1] > -.55); resto = ~(ad | vd | ai | vi | tb)
    for nom, k in (("miocardio", resto), ("auricula-derecha", ad), ("ventriculo-derecho", vd), ("auricula-izquierda", ai), ("ventriculo-izquierdo", vi), ("tabique", tb)): L.malla("mus" + nom, V, T[k], carnem, nom, 10 + i, c_)
# ── vasos ──
AZ, RO = "#3d5aa6", "#c02a26"
def vaso(nombre, parte, capa, pts, r, tono, corte=(1, 1), sub=(), dentro=True):
    P = np.array(pts, F); from scipy.interpolate import CubicSpline; n = 40; u = np.linspace(0, 1, len(P)); q = CubicSpline(u, P)(np.linspace(0, 1, n)).astype(F); rr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r)
    def f(p):
        d = tube(p, q, rr, .01); hole = tube(p, q, rr * .74)
        for a, b, ra, rb in sub: d = smin(d, cap(p, a, b, ra, rb), .05)
        for a, b, ra, rb in sub: hole = np.minimum(hole, cap(p, a, b, ra * .62, rb * .62)); dr = v(*b) - v(*a); dr /= np.linalg.norm(dr); d = np.where(np.linalg.norm(p - v(*b), axis=1) < rb * 1.8, smax(d, (p - v(*b)) @ dr, .010), d)
        d = d + .0028 * fbm(p, 9) 
        for e, on in zip((0, -1), corte):
            if on: t = q[e] - q[2 if e == 0 else -3]; t /= np.linalg.norm(t); near = np.linalg.norm(p - q[e], axis=1) < rr[e] * 1.9; d = np.where(near, smax(d, (p - q[e]) @ t, .012), d)
        return smax(cut(d, hole, .012), -ext(p) - .02, .015) if dentro else cut(d, hole, .012)
    lo = q.min(0) - rr.max() * 1.15; hi = q.max(0) + rr.max() * 1.15
    for a, b, ra, rb in sub: lo = np.minimum(lo, np.minimum(a, b) - v(ra, ra, ra) * 1.1); hi = np.maximum(hi, np.maximum(a, b) + v(ra, ra, ra) * 1.1)
    V, T, N = mesh(f, lo, hi, .0088 if not BORRADOR else .018); h = tube(V, q, rr * .74) ; C = np.tile(rgb(tono), (len(V), 1)) * (1 + .16 * noise(V * v(2, 9, 2), 5))[:, None]
    for a, b, ra, rb in sub: h = np.minimum(h, cap(V, a, b, ra * .62, rb * .62))
    C = mixc(C, C * .32, sst(.018, .004, h)); L.malla(nombre, V, T, vasom, parte, capa, np.clip(C, 0, 1))
vasom = L.mat("vaso", None, rug=.36, capa=.45, sss=.05, bump=.10, bf=40)
vaso("cavas", "vena-cava", 0, [(-.53, 1.22, -.14), (-.52, .98, -.13), (-.49, .72, -.11), (-.46, .44, -.08)], [.118, .122, .13, .14], AZ, (1, 0)); vaso("cavai", "vena-cava", 0, [(-.41, .12, -.20), (-.46, -.35, -.24), (-.49, -.72, -.25), (-.50, -1.03, -.25)], [.13, .13, .125, .125], AZ, (0, 1))
for i, (a, b) in enumerate((((-.42, .42, -.34), (-1.02, .52, -.34)), ((-.42, .22, -.34), (-1.03, .20, -.34)), ((.52, .48, -.20), (1.03, .62, -.22)), ((.52, .34, -.20), (1.05, .30, -.22)))): m = tuple((np.array(a) + np.array(b)) / 2 + (0, .02, 0)); vaso(f"venap{i}", "venas-pulmonares", 0, [a, m, b], [.085, .072, .070], RO, (0, 1))
vaso("aorta", "aorta", 4, [(.17, .02, -.10), (.04, .38, -.06), (-.09, .72, .0), (-.05, 1.02, .0), (.16, 1.15, -.07), (.40, 1.03, -.20), (.48, .74, -.32), (.50, .30, -.42)], [.13, .15, .155, .150, .145, .138, .13, .125], RO, (0, 0), [((-.05, 1.10, -.02), (-.10, 1.45, -.02), .066, .054), ((.12, 1.20, -.06), (.11, 1.50, -.07), .058, .048), ((.27, 1.16, -.12), (.33, 1.46, -.13), .060, .050)])
vaso("pulmonar", "arteria-pulmonar", 4, [(-.06, .40, .16), (-.03, .60, .21), (.08, .78, .19), (.30, .87, .08), (.60, .90, -.02), (.98, .96, -.08)], [.132, .132, .128, .112, .10, .092], AZ, (1, 1)); vaso("pulmonard", "arteria-pulmonar", 4, [(.12, .80, .06), (-.12, .80, -.16), (-.45, .78, -.30), (-1.0, .80, -.30)], [.095, .10, .092, .088], AZ, (0, 1))
# coronarias sobre la pared
def sobre(pts):
    P = np.array(pts, F)
    for _ in range(50): P = P - grad(ext, P, .02) * ext(P)[:, None] * .6
    return P
for i, (pts, c, r) in enumerate((([(.72, .10, .0), (.82, -.18, .02), (.78, -.48, .06), (.62, -.78, .10)], "#c8352c", .017), ([(.75, .02, .05), (.70, -.22, .1), (.75, -.40, .1)], "#c8352c", .011), ([(-.55, .04, .10), (-.50, -.25, .11), (-.32, -.55, .12), (.0, -.85, .12)], "#c8352c", .016), ([(-.58, -.02, .06), (-.55, -.28, .07), (-.36, -.62, .08), (-.02, -.90, .08)], "#3f57a0", .014), ([(.80, -.02, -.02), (.88, -.25, -.02), (.82, -.55, .02)], "#3f57a0", .012))):
    from scipy.interpolate import CubicSpline; q = sobre(CubicSpline(np.linspace(0, 1, len(pts)), np.array(pts))(np.linspace(0, 1, 26))); q = q[q[:, 2] < CZ - .01]
    if len(q) > 3: V, T, N = mesh(lambda p: tube(p, q, np.linspace(r, r * .45, len(q)), .004), q.min(0) - .03, q.max(0) + .03, .007); C = np.tile(rgb(c), (len(V), 1)); [L.malla(f"cor{i}{k}", V, T, vasom, PARTE, 10 + k, C) for k in range(3)]
# ── válvulas: velos, cuerdas y músculos papilares ──
velo = L.mat("velo", "#f2dfba", rug=.45, sss=.25, capa=.2, var=.08, varf=14)
def embudo(c0, c1, r0, r1, n):
    """Los velos cuelgan del anillo como un embudo de borde ondulado; el mismo corte que abre el corazón deja ver su mitad."""
    c0, c1 = v(*c0), v(*c1); L0 = np.linalg.norm(c1 - c0); u = (c1 - c0) / L0
    def f(p):
        t = (p - c0) @ u / L0; q = p - c0 - (t * L0)[:, None] * u; th = np.arctan2(q[:, 2], q[:, 0]); k = np.clip(t, 0, 1); R = r0 + (r1 - r0) * k ** .8; low = 1.0 + .20 * np.cos(th * n + .6) ; d = np.abs(np.linalg.norm(q, axis=1) - R - .006 * np.sin(th * 9) * k) - (.0135 - .005 * k); return smax(smax(smax(d, -t * L0, .01), (t - low) * L0, .01), p[:, 2] - CZ + .012, .008)
    return mesh(f, np.minimum(c0, c1) - r0 * 1.1, np.maximum(c0, c1) + r0 * 1.1, .0075)
HOJ = []
for i, (c0, c1, r0, r1, n) in enumerate((((-.425, .085, .04), (-.395, -.120, .05), .205, .115, 3), ((.345, .215, .02), (.335, .010, .04), .185, .100, 2))):
    V, T, _ = embudo(c0, c1, r0, r1, n); L.malla(f"velo{i}", V, T, velo, "valvulas", 5); HOJ += [((0, 0), (0, 0), (c1[0] - r1, c1[1], 0), .0), ((0, 0), (0, 0), (c1[0] + r1, c1[1], 0), .0)]
q = []
for h, ps in ((0, (0,)), (1, (0, 1)), (2, (2,)), (3, (3,))):
    b = HOJ[h][2]
    for p0 in ps:
        for dz in (-.07, -.02, .03, .08): q.append(((b[0] + dz * .15, b[1] + .01, HOJ[h][3] + dz), tuple(np.array(PAP[p0][1]) + (dz * .1, .015, dz * .25))))
V, T, _ = mesh(lambda p: np.minimum.reduce([cap(p, a, b, .0062) for a, b in q]), (-.52, -.42, -.12), (.5, .06, .14), .0065); L.malla("cuerdas", V, T, velo, "valvulas", 5)
def semil(c, r, up):  # válvula semilunar: tres bolsillos
    c = v(*c); up = v(*up); up /= np.linalg.norm(up); a = np.cross(up, v(0, 0, 1)); a /= np.linalg.norm(a); b = np.cross(up, a)
    def f(p):
        d = np.full(len(p), 9., F)
        for k in range(3): th = k * 2.094 + .5; o = c + (a * np.cos(th) + b * np.sin(th)) * r * .50; e = np.abs(ball(p, o, r * .47)) - .008; d = np.minimum(d, smax(e, (p - c) @ up - r * .12, .01))
        return d
    return mesh(f, c - r * 1.2, c + r * 1.2, .007)
V, T, _ = semil((-.055, .395, .13), .115, (.08, 1, .1)); L.malla("semi", V, T, velo, "valvulas", 5)
L.camara((3.4, 1.9, 13.4), (.02, .20, 0), orto=3.02)
vis = lambda k: (lambda c: c <= min(k, 5) if c < 10 else c == 10 + {1: 0, 2: 1}.get(k, 2) and k >= 1)
L.guias(vis(5)); fin = lambda im: oscurece(im, L.tinta(1.0, .0)) if False else im
pasos = []
for k in range(6): im = L.pinta(str(k), vis(k)); pasos.append(im)
L.guias(vis(5))
AZF, ROF = [[(-.52, 1.12, 0), (-.50, .75, 0), (-.46, .38, .2)], [(-.50, -.92, 0), (-.47, -.45, 0), (-.50, .15, .1)], [(-.44, .22, .2), (-.36, -.08, .2), (-.18, -.36, .2)], [(-.02, -.45, .2), (-.12, -.10, .2), (-.06, .30, .25)], [(.02, .68, .3), (.25, .86, .25), (.80, .93, .1)], [(-.10, .80, -.1), (-.45, .79, -.2), (-.88, .80, -.2)]], [[(.98, .60, -.1), (.70, .52, 0), (.44, .42, .2)], [(-.95, .52, -.2), (-.80, .47, -.2), (-.66, .42, -.2)], [(.36, .32, .2), (.35, .02, .2), (.40, -.30, .2)], [(.27, -.28, .2), (.20, -.02, .2), (.12, .20, .1)], [(-.10, .72, .2), (-.05, 1.02, .2), (.16, 1.15, .1), (.38, 1.03, 0)]]
L.guarda(pasos + [None], {"flujo": {"azul": [L.punto(q) for q in AZF], "rojo": [L.punto(q) for q in ROF]}})
