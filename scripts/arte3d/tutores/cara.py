"""La cara de cada tutor: una sola superficie (piel, párpados, labios y boca por dentro) y los músculos que la mueven.
Unidades de la hoja de referencia: x a la derecha de la pantalla, y arriba (0 = línea de los ojos), z hacia quien mira. HS la pasa al cuerpo."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from sdf import *
from scipy.interpolate import PchipInterpolator
HS = 0.40; TOP = 1.30
def tabla(*kv):
    x, y = zip(*sorted(kv)); X = np.linspace(x[0], x[-1], 700); Y = PchipInterpolator(x, y)(X).astype(F); return lambda q: np.interp(q, X, Y).astype(F)
class Cara:
    # Simón: medido en su hoja
    W = ((-1.05, .34), (-.98, .41), (-.88, .495), (-.72, .60), (-.52, .67), (-.28, .70), (0, .72), (.4, .715), (.7, .66), (.95, .53), (1.12, .36), (1.24, .08))
    ZF = ((-1.05, 1.08), (-.95, 1.18), (-.8, 1.205), (-.6, 1.22), (-.45, 1.19), (-.2, 1.12), (.1, 1.10), (.35, 1.165), (.6, 1.15), (.85, .98), (1.05, .70), (1.2, .3), (1.24, .1))
    ZB = ((-1.05, .46), (-.9, .30), (-.75, .08), (-.5, -.42), (-.1, -.9), (.3, -1.0), (.7, -.88), (1.0, -.55), (1.24, -.1)); ZM = ((-1.05, .62), (-.9, .45), (-.6, .18), (0, .05), (1.24, 0))
    chin = ((.12, -.92, .93), .185, .17); eye = (.368, .035, .845); er = .228; lid = .250; ea = .208; up = .140; lo = .096; slant = .10
    cheek = (.41, -.33, .80, .235); my = -.605; hw0 = .285; hw1 = .385; corner = .105; lipu = .015; lipl = .030; lw = 1.0; fold = 1.0
    nose = ((0, -.300, 1.305), (.128, .120, .148)); wing = ((.115, -.332, 1.200), (.070, .076, .096)); bridge = (.052, .082); nostril = (.070, -.408, 1.265)
    ear = (.690, -.265, -.14, 2.85); neckr = (.41, .44); male = True; brow = .36
    skin = "#d79262"; blush = ("#d9705a", .50); lipc = ("#c9655a", .42); iris = ("#3a1a0c", "#96532a"); freckles = 64; frc = "#ad6540"; mouthin = "#7c2b2b"
    def __init__(s): s.w, s.zf, s.zb, s.zm = (tabla(*q) for q in (s.W, s.ZF, s.ZB, s.ZM)); s.E = v(*s.eye); s.ylo = min(k for k, _ in s.W)
    def _b(s, ax, y, z):
        yy = np.clip(y, s.ylo, 1.24); w, zf, zb, zm = s.w(yy), s.zf(yy), s.zb(yy), s.zm(yy); dz = z - zm; dep = np.where(dz > 0, zf - zm, zm - zb); p = np.where(dz > 0, 2.35, 2.1)
        r = ((ax / w) ** p + (np.abs(dz) / np.maximum(dep, .05)) ** p) ** (1 / p); return ((r - 1) * np.minimum(w, dep) + np.abs(y - yy)).astype(F)
    def base(s, ax, y, z):
        d = s._b(ax, y, z); e = .012; g = np.sqrt((s._b(np.abs(ax + e), y, z) - d) ** 2 + (s._b(ax, y + e, z) - d) ** 2 + (s._b(ax, y, z + e) - d) ** 2) / e; return np.clip(d / np.clip(g, .6, 4), -1, 1)
    def hw(s, S): return s.hw0 + (s.hw1 - s.hw0) * S
    def mouth(s, x, S=0.0): t = np.abs(x) / s.hw(S); return s.my + (.006 + s.corner * S) * np.minimum(t, 1.6) ** 2 - .006 * S
    def almond(s, w, k):
        t = np.clip(np.abs(w + (.015 if k > 0 else -.01)) / s.ea, 0, 1); return k * (s.up if k > 0 else s.lo) * np.maximum(1 - t ** 2.2, 0) ** .72 + s.slant * w
    def f(s, p, S=0.0, solid=False, ears=True, neck=True):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x); m = np.stack([ax, y, z], -1); E = s.E; HW = s.hw(S)
        d = s.base(ax, y, z); c, r0, r1 = s.chin; d = smax(d, s.ylo + .04 - y, .20); d = smin(d, cap(m, (0, c[1] - .02, c[2] + .07), c, r0, r1), .24)
        d = smin(d, cap(m, (.10, .33, 1.09 - (0 if s.male else .02)), (.46, .36, .88), .05, .05), .16)
        c = s.cheek; d = smin(d, ball(m, (c[0], c[1] + .05 * S, c[2] + .01 * S), c[3] + .020 * S), .17)
        d = smax(d, -ell(m, (E[0] - .008, .03, E[2] + .355), (.22, .15, .15)), .15); d = smin(d, ell(m, (E[0] + .10, .03, E[2] - .145), (.215, .25, .235)), .17)
        q = m - E; r = np.linalg.norm(q, axis=-1); d = smin(d, smax(r - s.lid, -(q[..., 2] - .02), .03), .055)
        a = np.arctan2(q[..., 1], q[..., 2]); d = d + .010 * np.exp(-((a - .92) / .06) ** 2) * sst(.31 * s.lid / .25, .255 * s.lid / .25, r) * sst(.19, .05, np.abs(q[..., 0]))
        N, NR = s.nose; d = smin(d, cap(m, (0, .12, 1.05), (0, N[1] + .08, N[2] - .08), *s.bridge), .12); d = smin(d, ell(m, N, NR), .075); d = smin(d, ell(m, *s.wing), .05); d = cut(d, ell(m, s.nostril, (.042, .030, .058)), .03)
        front = sst(.55, .85, z); t = ax / HW; Y = s.mouth(x, S); d = smin(d, ell(m, (0, s.my + .005, 1.03), (.33, .18, .185)), .16)
        bow = .35 * np.exp(-(ax / .030) ** 2); d = d - s.lipu * (1 - bow) * np.exp(-((y - Y - .046 * s.lw) / (.032 * s.lw)) ** 2) * sst(1.0, .1, t) * front - s.lipl * np.exp(-((y - Y + .062 * s.lw) / (.044 * s.lw)) ** 2) * sst(.88, .0, t) * front
        d = d + .012 * np.exp(-(ax / .035) ** 2 - ((y - s.my - .12) / .05) ** 2) * front + .022 * np.exp(-(ax / .22) ** 2 - ((y - s.my + .17) / .045) ** 2) * front
        d = d + (.012 + .010 * S) * np.exp(-((ax - HW - .025) ** 2 + (y - s.mouth(HW, S) - .005) ** 2) / .0040) * front
        if S > 0: nx = N[1]; lx = .20 + (HW + .055 - .20) * np.clip((nx - .06 - y) / .26, 0, 1.1); d = d + .011 * S * s.fold * np.exp(-((ax - lx) / .055) ** 2) * sst(nx - .04, nx - .12, y) * sst(s.my - .075, s.my + .025, y) * front
        if solid: return d
        sl = np.abs(y - Y) - .019 * np.clip(1 - t ** 3, 0, 1) - .001; cave = ell(m, (0, s.my - .02, .82), (.36, .21, .30)); d = cut(d, np.minimum(np.maximum(np.maximum(sl, .74 - z), ax - HW * .985), cave), .014)
        d = cut(d, r - s.er - .003, .004); w = q[..., 0]; op = np.maximum(np.maximum(q[..., 1] - s.almond(w, 1), s.almond(w, -1) - q[..., 1]), -q[..., 2]); d = cut(d, np.maximum(op, np.abs(w) - s.ea), .010)
        if ears:
            k = s.ear[3]; c = (m - v(*s.ear[:3])) / k; ex, ey, ez = c[..., 0], c[..., 1], c[..., 2]; u = ex * .62 - ez * .78; w2 = ex * .78 + ez * .62; o = np.stack([w2, ey, u], -1)
            sh = smax(ell(o, (0, .01, .048), (.032, .118, .080)), -ell(o, (.040, .016, .052), (.036, .090, .056)), .012); sh = smin(sh, tube(o, [(.006, -.030, .022), (.012, .030, .034), (.012, .070, .058), (.010, .055, .085)], [.008, .010, .009, .006]), .014)
            sh = smin(sh, cap(o, (.012, -.040, .012), (.016, -.012, .012), .015, .012), .014); sh = smin(sh, ell(o, (.002, -.092, .024), (.020, .034, .028)), .02); d = smin(d, sh * k, .05)
        if neck: d = smin(d, s.neckf(m), .11); d = smax(d, -2.05 - y, .02)
        return d
    def neckf(s, m):
        n = cap(m, (0, -.70, .10), (0, -2.05, -.20), *s.neckr); return smin(n, cap(m, (.36, -.80, -.12), (.10, -1.98, .16), .07, .06), .16)
    # ── músculos ──
    def musculos(s, P, quiere=None):
        x, y, z = P.T; ax = np.abs(x); sg = np.sign(x); O = np.zeros_like(P); M = {}; c = s.hw0; my = s.mouth(x); face = sst(-.10, .28, z); fr = sst(.66, .88, z); ok = lambda *n: quiere is None or any(k in quiere for k in n)
        lipz = lambda h: np.exp(-(((y - my) / h) ** 2)) * fr
        wid = .007 + .19 * sst(c * .6, c * 1.2, ax) + np.maximum(ax - c, 0) * .9 + np.maximum(.72 - z, 0) * .15; low = sst(wid, -wid, y - my) * sst(-.30, .22, z + .55 * sst(-.55, -1.0, y)) * sst(-1.50, -1.22, y)
        if ok("abre"):
            low = low * (1 - .92 * np.exp(-((y - my) / .13) ** 2) * fr * np.clip(ax / (c * 1.02), 0, 1) ** 2.4 * sst(c * 1.9, c * 1.02, ax)) * sst(-.02, .30, s.neckf(np.stack([ax, y, z], 1)) + .5 * sst(-.62, -.40, y)); D = O.copy(); D[:, 1:] = giro(P, .30 * low); D[:, 0] = -x * .10 * low * np.exp(-((y - my) / .25) ** 2); D[:, 1] += .045 * np.exp(-((y - my) / .10) ** 2) * fr * (y > my) * np.clip(1 - (ax / c) ** 2, 0, 1); M["abre"] = D
        if ok("sonrisaI"):
            S = 1.0; k = s.hw(S) / c; near = np.exp(-((y - my) / .20) ** 2) * sst(.45, .85, z) * np.where(ax > c, np.exp(-((ax - c) / .16) ** 2), 1)
            Q = P.copy(); Q[:, 0] = x * (1 + (k - 1) * near); Q[:, 1] = y + (s.mouth(Q[:, 0], S) - my) * near; Q[:, 2] = z - .05 * near * np.clip(ax / c, 0, 1.2) ** 2
            out = (s.f(P, 0, solid=True) > -.035) & (z > .25) & (y < .10) & (y > -1.15)
            G = lambda q: s.f(q, S)
            for _ in range(5): n = grad(G, Q[out], .008); Q[out] -= n * np.clip(G(Q[out]), -.05, .05)[:, None]
            D = Q - P; D[~out] = 0; ins = (~out) & (z > .45) & (ax < .45) & (y < -.35) & (y > -.95); D[ins] = np.stack([x * (k - 1) * near, (s.mouth(x * k, S) - my) * near, -.03 * near], -1)[ins]
            # lejos de la boca se apaga, para que el cuello y el ojo no respiren con la sonrisa
            D *= (sst(.10, -.08, y) * sst(-1.12, -.95, y) * sst(.15, .45, z))[:, None]; h = sst(-.07, .07, x)[:, None]; M["sonrisaD"] = D * h; M["sonrisaI"] = D * (1 - h)
        g = np.exp(-((ax - c) ** 2 + (y - my) ** 2 * 1.1 + ((z - .95) * .6) ** 2) / .042)
        if ok("mejillas"): b = np.exp(-((ax - .42) ** 2 / .030 + (y + .22) ** 2 / .022)) * face; D = O.copy(); D[:, 1] = .055 * b; D[:, 2] = .035 * b; D[:, 0] = sg * .012 * b; M["mejillas"] = D
        if ok("triste"): D = O.copy(); D[:, 0] = sg * .03 * g; D[:, 1] = -.105 * g + .012 * lipz(.12) * (1 - np.clip(ax / c, 0, 1)); M["triste"] = D
        reg = np.exp(-(((y - my) / .20) ** 2)) * sst(.52, .85, z) * sst(c * 1.9, c * .9, ax)
        if ok("redonda"): D = O.copy(); D[:, 0] = -x * .40 * reg; D[:, 2] = .095 * reg * (1 - .3 * np.clip(ax / c, 0, 1)); D[:, 1] = (y - my) * .14 * reg; M["redonda"] = D
        if ok("ancha"): D = O.copy(); D[:, 0] = sg * (.060 * g + np.clip(ax / c, 0, 1) * .045 * reg); D[:, 2] = -.030 * reg; D[:, 1] = .012 * g; M["ancha"] = D
        a = np.exp(-(((y - my) / .085) ** 2)) * fr * sst(c * 1.12, c * .9, ax); sd = np.where(y > my, -1, 1)
        if ok("cierra"): D = O.copy(); D[:, 1] = sd * .0205 * a * np.clip(1 - (ax / c) ** 3, 0, 1); M["cierra"] = D
        if ok("dientes"): D = O.copy(); D[:, 1] = np.where(y > my, .062, -.030) * np.exp(-(((y - my) / .13) ** 2)) * fr * np.clip(1 - (ax / (c * 1.02)) ** 2.6, 0, 1); D[:, 2] = -.012 * a; M["dientes"] = D
        if ok("muerde"): b = np.exp(-(((y - my) / .10) ** 2)) * fr * np.clip(1 - (ax / c) ** 2, 0, 1); D = O.copy(); D[:, 1] = np.where(y < my, .050, .040) * b; D[:, 2] = np.where(y < my, -.075, .0) * b; M["muerde"] = D
        for L, sgn in (("I", -1), ("D", 1)):
            if not ok("parpado" + L, "ceja" + L): continue
            u0 = s.lid / .137; q = P - s.E * v(sgn, 1, 1); qx = q[:, 0] * sgn; r = np.linalg.norm(q, axis=1); ar = np.hypot(q[:, 1], q[:, 2]); th = np.arctan2(q[:, 1], q[:, 2]); side = sst(-.150 * u0, -.108 * u0, qx) * sst(.158 * u0, .114 * u0, qx)
            rr = np.sqrt(np.maximum(s.lid ** 2 - qx ** 2, .055 ** 2)); tu = np.arcsin(np.clip(s.almond(qx, 1) / rr, -1, 1)); tl = np.arcsin(np.clip(s.almond(qx, -1) / rr, -1, 1)); tc = tl * .80; top = 1.25; bot = -1.05
            near = sst(.185 * u0, .142 * u0, r) * side * (q[:, 2] > -.04)
            def turn(new, w): D = O.copy(); t = th + (new - th) * w; D[:, 1] = ar * np.sin(t) - q[:, 1]; D[:, 2] = ar * np.cos(t) - q[:, 2]; return D
            u = np.where(th >= tu - .12, top - (top - np.maximum(th, tu - .12)) * (top - tc) / (top - tu), th); u = np.where(th > top, th, u); upm = (th > (tu + tl) / 2).astype(F); M["parpado" + L] = turn(u, near * upm)
            wd = np.where((th >= tu - .12) & (th < top), th + .15 * sst(top, tu, th), th); M["asombro" + L] = turn(wd, near * upm)
            tq = tl + .46 * (tu - tl); lw = np.where((th <= tl + .12) & (th > bot), th + (tq - tl) * sst(bot, tl, th), th); D = turn(lw, near * (1 - upm)); ck = np.exp(-((x * sgn - .39) ** 2 + (y + .26) ** 2) / .045) * face; D[:, 1] += .026 * ck; M["guino" + L] = D
            b = np.exp(-(((x * sgn - .37) / .36) ** 2 + ((y - s.brow - .02) / .18) ** 2)) * face * sst(.20, .32, y); D = O.copy(); D[:, 1] = .115 * b; D[:, 2] = .006 * b; M["ceja" + L] = D
            i = np.exp(-(((x * sgn - .16) / .15) ** 2 + ((y - s.brow) / .16) ** 2)) * face * sst(.19, .31, y); o = np.exp(-(((x * sgn - .58) / .16) ** 2 + ((y - s.brow) / .16) ** 2)) * face * sst(.19, .31, y); D = O.copy(); D[:, 1] = .085 * i - .045 * o; D[:, 0] = -sgn * .012 * i; M["pena" + L] = D
            D = O.copy(); D[:, 1] = -.070 * i + .022 * o; D[:, 0] = -sgn * .028 * i; D[:, 2] = .016 * i; M["ceno" + L] = D
        return M if quiere is None else {k: d for k, d in M.items() if k in quiere}
    # ── piel ──
    def color(s, V):
        lin = lambda h: np.array([(c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]); mix = lambda C, h, t: C * (1 - t[:, None]) + lin(h) * t[:, None]
        x, y, z = V.T; ax = np.abs(x); fr = sst(.4, .8, z); C = np.tile(lin(s.skin), (len(V), 1)); bl, k = s.blush; N = s.nose[0]
        C = mix(C, bl, k * np.exp(-((ax - .44) ** 2 / .032 + (y - N[1] + .02) ** 2 / .022)) * fr); C = mix(C, bl, k * .8 * np.exp(-(ax ** 2 / .022 + (y - N[1] + .02) ** 2 / .014)) * fr); C = mix(C, bl, k * .7 * sst(.74, .92, ax) * sst(-1, -.7, y))
        m = np.stack([ax, y, z], 1); C = mix(C, s.lidc, (.24 if s.male else .42) * np.exp(-((np.linalg.norm(m - s.E, axis=1) - s.lid) / .04) ** 2) * sst(-.10, .08, y) * fr)
        t = ax / s.hw0; Y = s.mouth(x); lc, k = s.lipc; full = s.lw ** 2; lip = (np.exp(-((y - Y + .050 * full ** .5) / (.050 * full ** .5)) ** 4) + .75 * np.exp(-((y - Y - .032 * full ** .5) / (.034 * full ** .5)) ** 4)) * k * sst(1.03, .60, t) * fr; C = mix(C, lc, np.clip(lip, 0, 1))
        rng = np.random.default_rng(7)
        for i in range(s.freckles):
            g = rng.choice([-1, 1]); cx, cy = (g * rng.normal(.36, .13), rng.normal(-.22, .065)) if i > s.freckles // 4 else (rng.normal(0, .10), rng.normal(-.16, .06)); near = np.where((x - cx) ** 2 + (y - cy) ** 2 < .0009, z, -9); c3 = V[np.argmax(near)]; C = mix(C, s.frc, rng.uniform(.30, .55) * np.exp(-((V - c3) ** 2).sum(1) / rng.uniform(.0105, .0155) ** 2))
        return np.clip(C, 0, 1)
    def dentro(s, V): x, y, z = V.T; return sst(-.020, -.045, s.f(V, 0, solid=True)) * (z > .45) * (y < s.my + .24) * (y > s.my - .30) * (np.abs(x) < s.hw0 + .08)
    lidc = "#b9694f"
def giro(P, a, py=-.20, pz=-.05): dy, dz = P[:, 1] - py, P[:, 2] - pz; return np.stack([dy * np.cos(a) - dz * np.sin(a) - dy, dy * np.sin(a) + dz * np.cos(a) - dz], -1)
class CaraAbril(Cara):
    W = ((-1.12, .28), (-1.04, .40), (-.92, .525), (-.76, .650), (-.55, .745), (-.28, .79), (0, .79), (.4, .765), (.7, .70), (.95, .56), (1.12, .38), (1.24, .08))
    ZF = ((-1.12, 1.02), (-1.0, 1.13), (-.84, 1.165), (-.66, 1.20), (-.5, 1.18), (-.2, 1.13), (.1, 1.10), (.35, 1.19), (.6, 1.18), (.85, 1.01), (1.05, .72), (1.2, .3), (1.24, .1))
    ZB = ((-1.12, .50), (-.95, .32), (-.78, .05), (-.5, -.45), (-.1, -.9), (.3, -1.0), (.7, -.88), (1.0, -.55), (1.24, -.1)); ZM = ((-1.12, .62), (-.9, .42), (-.6, .15), (0, .05), (1.24, 0))
    chin = ((.075, -1.015, .93), .165, .155); eye = (.405, .02, .835); er = .262; lid = .285; ea = .240; up = .150; lo = .122; slant = .14
    cheek = (.44, -.34, .79, .255); my = -.690; hw0 = .285; hw1 = .395; corner = .105; lipu = .034; lipl = .052; lw = 1.42; fold = .5
    nose = ((0, -.375, 1.255), (.130, .108, .128)); wing = ((.118, -.400, 1.170), (.074, .070, .088)); bridge = (.052, .088); nostril = (.066, -.468, 1.235)
    ear = (.745, -.30, -.14, 2.70); neckr = (.355, .375); male = False; brow = .41
    skin = "#a55a38"; blush = ("#b34a34", .26); lipc = ("#b04a40", .85); iris = ("#2e1408", "#7d451c"); freckles = 40; frc = "#7a3a22"; mouthin = "#6d2426"; lidc = "#7c3c26"
