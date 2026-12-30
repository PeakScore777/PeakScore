"""La cara de cada profe: una sola superficie con párpados, labios y boca por dentro, y los músculos que la mueven."""
from sdf import *

class Rostro:
    def __init__(s, **k):
        s.eye = v(0.172, 0.015, 0.285); s.er = 0.118; s.lid = 0.137; s.ea = 0.112; s.up = 0.066; s.lo = 0.044; s.slant = 0.10
        s.jaw = 0.30; s.chin = 0.088; s.chiny = -0.455; s.cheek = 0.15; s.nose = 1.0; s.nosew = 1.0; s.lip = 1.0; s.lipw = 0.135; s.my = -0.255; s.brow = 0.0; s.ear = 1.0; s.skullw = 0.395; s.dimple = 0
        s.__dict__.update(k)
    def mouth_y(s, x): return s.my + 0.055 * (np.abs(x) / s.lipw) ** 2 * 0.55
    def almond(s, x, k):  # x desde el centro del ojo, positivo hacia afuera
        t = np.clip(np.abs(x + (0.012 if k > 0 else -0.01)) / s.ea, 0, 1); h = (s.up if k > 0 else s.lo) * np.maximum(1 - t ** 2.3, 0) ** 0.8
        return k * h + s.slant * x
    def f(s, p, ears=True, neck=True):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; m = np.stack([np.abs(x), y, z], -1); ax = m[..., 0]
        d = ell(m, (0, 0.17, -0.06), (s.skullw, 0.43, 0.455))
        d = smin(d, ell(m, (0, -0.13, 0.07), (s.jaw + 0.015, 0.36, 0.345)), 0.13)
        d = smin(d, cap(m, (0.0, s.chiny, 0.25), (0.045, s.chiny, 0.24), s.chin), 0.13)
        d = smin(d, cap(m, (s.jaw * 0.93, -0.12, -0.02), (0.13, s.chiny + 0.03, 0.20), 0.075, 0.06), 0.13)  # rama de la mandíbula
        d = smin(d, ball(m, (0.185, -0.125, 0.255), s.cheek * 0.86), 0.11)
        d = smin(d, cap(m, (0.05, 0.115, 0.385), (0.25, 0.135, 0.29), 0.036, 0.03), 0.09)  # arco de la ceja
        # cuenca del ojo, y dentro el párpado como cáscara del globo
        d = smax(d, -ell(m, (0.175, 0.005, 0.445), (0.115, 0.075, 0.075)), 0.09)
        e = s.eye; q = m - e; r = np.linalg.norm(q, axis=-1)
        d = smin(d, smax(r - s.lid, -(q[..., 2] + 0.03), 0.02), 0.04)
        crease = np.abs(r - s.lid - 0.004) + 0.0  # pliegue del párpado superior
        w = q[..., 0]; a = np.arctan2(q[..., 1], q[..., 2]); d = d + 0.010 * np.exp(-((a - 0.80 - 0.15 * w / 0.1) / 0.085) ** 2) * sst(0.17, 0.13, r) * sst(-0.13, -0.05, w) * sst(0.15, 0.08, w)
        # nariz
        n = s.nose; b = cap(m, (0, 0.075, 0.395), (0, -0.065, 0.455 + 0.03 * n), 0.030, 0.034 * n); d = smin(d, b, 0.075)
        d = smin(d, ell(m, (0, -0.088, 0.470 + 0.03 * n), (0.050 * s.nosew, 0.040, 0.044)), 0.035)
        d = smin(d, ell(m, (0.052 * s.nosew, -0.102, 0.440 + 0.02 * n), (0.030, 0.030, 0.036)), 0.022)
        d = cut(d, ell(m, (0.030 * s.nosew, -0.134, 0.468 + 0.02 * n), (0.017, 0.013, 0.024)), 0.012)
        d = smax(d, -cap(m, (0, -0.15, 0.462), (0, -0.195, 0.462), 0.008), 0.03)  # surco bajo la nariz
        # labios: dos rodetes con su arco, y la boca por dentro
        d = smin(d, ell(m, (0, s.my, 0.35), (0.16, 0.10, 0.095)), 0.07)
        t = np.clip(ax / s.lipw, 0, 1.2); my = s.mouth_y(x); zc = 0.452 - 0.095 * t ** 2
        ru = s.lip * (0.0275 * np.clip(1 - t ** 2.4, 0, 1) ** 0.65 + 0.003); bow = 0.006 * np.exp(-((ax - 0.032) / 0.02) ** 2)
        rl = s.lip * (0.0345 * np.clip(1 - t ** 2.2, 0, 1) ** 0.65 + 0.003)
        up = np.hypot((y - my - ru * 0.92 - 0.004 - bow) * 1.05, (z - zc) * 0.95) - ru; dn = np.hypot((y - my + rl * 0.92 + 0.004) * 1.0, (z - zc + 0.006) * 0.95) - rl
        over = np.maximum(ax - s.lipw, 0); d = smin(d, up + over, 0.020); d = smin(d, dn + over, 0.020)
        slit = np.abs(y - my) - 0.0085 * np.clip(1 - t ** 3, 0, 1) - 0.0005; mouth = np.maximum(np.maximum(slit, 0.33 - z), ax - s.lipw * 0.985)
        cave = ell(m, (0, s.my - 0.005, 0.30), (0.125, 0.082, 0.115))
        d = cut(d, np.minimum(mouth, cave), 0.007)
        d = smax(d, -cap(m, (0, -0.352, 0.425), (0.045, -0.350, 0.415), 0.010), 0.045)  # hoyo bajo el labio
        # globo ocular: el hueco y la abertura
        d = cut(d, r - s.er - 0.002, 0.003); qx = q[..., 0]
        op = np.maximum(np.maximum(q[..., 1] - s.almond(qx, 1), s.almond(qx, -1) - q[..., 1]), -q[..., 2]); d = cut(d, np.maximum(op, np.abs(qx) - s.ea), 0.006)
        if ears:
            c = m - v(s.skullw - 0.005, -0.015, -0.055); ex, ey, ez = c[..., 0], c[..., 1], c[..., 2]; k = s.ear
            u = ex * 0.75 - ez * 0.62; w2 = ex * 0.62 + ez * 0.75 - 0.0  # la oreja abre hacia atrás
            o = np.hypot(u / 0.62, (ey - 0.01) * 0.80) / k; o2 = np.stack([w2, ey, u], -1)
            sh = smax(ell(o2, (0.0, 0.01, 0.045), (0.030, 0.118 * k, 0.078 * k)), -ell(o2, (0.030, 0.018, 0.048), (0.030, 0.080 * k, 0.050 * k)), 0.012)
            sh = smin(sh, cap(o2, (0.012, -0.05, 0.028), (0.016, 0.045, 0.045), 0.010), 0.014); sh = smin(sh, ell(o2, (0.002, -0.095 * k, 0.022), (0.018, 0.032, 0.026)), 0.02)
            d = smin(d, sh, 0.02)
        if neck: d = smin(d, s.neckf(m), 0.055)
        return d
    neckr = 0.165
    def neckf(s, m):
        n = cap(m, (0, -0.30, -0.10), (0, -0.86, -0.15), s.neckr, s.neckr * 1.06)
        n = smin(n, cap(m, (0.165, -0.30, -0.10), (0.035, -0.84, 0.02), 0.035, 0.03), 0.09)  # esternocleidomastoideo
        return smin(n, cap(m, (0.0, -0.78, -0.17), (0.20, -0.86, -0.17), 0.09, 0.05), 0.10)
    # ── músculos: cada uno es un desplazamiento de la superficie ──
    def musculos(s, P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); sg = np.sign(x); O = np.zeros_like(P); M = {}
        face = sst(-0.05, 0.12, z)
        my = s.mouth_y(x); c = s.lipw
        # la línea que separa lo que baja con la mandíbula; pasada la comisura se vuelve una transición ancha
        wid = 0.003 + 0.085 * sst(c * 0.55, c * 1.15, ax) + np.maximum(ax - c, 0) * 0.9 + np.maximum(0.33 - z, 0) * 0.15; low = sst(wid, -wid, y - my) * sst(-0.16, 0.08, z + 0.25 * sst(-0.25, -0.45, y)) * sst(-0.62, -0.50, y)
        ang = 0.30 * low; py, pz = -0.06, -0.02; dy, dz = y - py, z - pz
        D = O.copy(); D[:, 1] = dy * np.cos(ang) - dz * np.sin(ang) - dy; D[:, 2] = dy * np.sin(ang) + dz * np.cos(ang) - dz; M["abre"] = D
        g = np.exp(-((ax - c) ** 2 + (y - my + 0.0) ** 2 * 1.1 + ((z - 0.38) * 0.7) ** 2) / 0.0085)
        lipz = np.exp(-(((y - my) / 0.055) ** 2)) * sst(0.30, 0.40, z) * sst(c * 1.25, c * 0.8, ax)
        ch = np.exp(-((ax - 0.20) ** 2 + (y + 0.10) ** 2 + (z - 0.33) ** 2) / 0.014)
        D = O.copy(); D[:, 0] = sg * (0.052 * g + 0.028 * lipz * ax / c + 0.012 * ch); D[:, 1] = 0.058 * g + 0.030 * ch + 0.014 * lipz * (ax / c) ** 2 - 0.006 * lipz * (1 - ax / c); D[:, 2] = -0.026 * g + 0.020 * ch - 0.008 * lipz; M["sonrisa"] = D
        D = O.copy(); D[:, 0] = sg * (0.030 * g + 0.020 * lipz * ax / c); D[:, 1] = -0.052 * g - 0.006 * lipz * (ax / c) ** 2; M["triste"] = D
        reg = np.exp(-(((y - my) / 0.095) ** 2)) * sst(0.24, 0.38, z) * sst(c * 1.9, c * 0.9, ax)
        D = O.copy(); D[:, 0] = -x * 0.42 * reg; D[:, 2] = 0.050 * reg; D[:, 1] = (y - my) * 0.12 * reg; M["redonda"] = D
        D = O.copy(); D[:, 0] = sg * (0.034 * g + ax / c * 0.026 * reg); D[:, 2] = -0.014 * reg; M["ancha"] = D
        # labios juntos (m, p, b y en reposo); separados enseñando dientes (s, i)
        a = np.exp(-(((y - my) / 0.045) ** 2)) * sst(0.31, 0.37, z) * sst(c * 1.12, c * 0.9, ax); sd = np.where(y > my, -1, 1); D = O.copy(); D[:, 1] = sd * 0.0125 * a; M["cierra"] = D
        D = O.copy(); D[:, 1] = -sd * 0.017 * np.exp(-(((y - my) / 0.05) ** 2)) * sst(0.31, 0.40, z) * sst(c * 1.05, c * 0.3, ax); M["dientes"] = D
        # ojos y cejas, cada lado por separado
        for L, sgn in (("I", -1), ("D", 1)):
            q = P - s.eye * v(sgn, 1, 1); qx = q[:, 0] * sgn; r = np.linalg.norm(q, axis=1); ar = np.hypot(q[:, 1], q[:, 2]); th = np.arctan2(q[:, 1], q[:, 2]); side = sst(-0.150, -0.105, qx) * sst(0.160, 0.112, qx)
            rr = np.sqrt(np.maximum(s.lid ** 2 - qx ** 2, 0.03 ** 2)); tu = np.arcsin(np.clip(s.almond(qx, 1) / rr, -1, 1)); tl = np.arcsin(np.clip(s.almond(qx, -1) / rr, -1, 1)); tc = tl * 0.80 + tu * 0.0 + 0.0; top = 1.25; bot = -1.05
            near = sst(0.185, 0.142, r) * side * (q[:, 2] > -0.02); near_l = near
            def turn(new, w):
                D = O.copy(); t = th + (new - th) * w; D[:, 1] = ar * np.sin(t) - q[:, 1]; D[:, 2] = ar * np.cos(t) - q[:, 2]; return D
            u = np.where(th >= tu - 0.12, top - (top - np.maximum(th, tu - 0.12)) * (top - tc) / (top - tu), th); u = np.where(th > top, th, u); upm = (th > (tu + tl) / 2).astype(F)
            M["parpado" + L] = turn(u, near * upm)
            wd = np.where((th >= tu - 0.12) & (th < top), th + 0.17 * sst(top, tu, th), th); M["asombro" + L] = turn(wd, near * upm)
            tq = tl + 0.20 * (tu - tl) + 0.10 * (tu - tl); lw = np.where((th <= tl + 0.12) & (th > bot), th + (tq - tl) * sst(bot, tl, th), th); D = turn(lw, near_l * (1 - upm)); ck = np.exp(-((x * sgn - 0.18) ** 2 + (y + 0.13) ** 2) / 0.010) * face; D[:, 1] += 0.012 * ck; M["guino" + L] = D
            b = np.exp(-(((x * sgn - 0.17) / 0.17) ** 2 + ((y - 0.185) / 0.085) ** 2)) * face * (y > 0.07); b = b * sst(0.095, 0.15, y); D = O.copy(); D[:, 1] = 0.058 * b; D[:, 2] = 0.004 * b; M["ceja" + L] = D
            i = np.exp(-(((x * sgn - 0.075) / 0.075) ** 2 + ((y - 0.175) / 0.075) ** 2)) * face * sst(0.085, 0.14, y); o = np.exp(-(((x * sgn - 0.27) / 0.075) ** 2 + ((y - 0.175) / 0.075) ** 2)) * face * sst(0.085, 0.14, y); D = O.copy(); D[:, 1] = 0.040 * i - 0.020 * o; D[:, 0] = -sgn * 0.006 * i; M["pena" + L] = D
            D = O.copy(); D[:, 1] = -0.036 * i + 0.012 * o; D[:, 0] = -sgn * 0.014 * i; D[:, 2] = 0.008 * i; M["ceno" + L] = D
        return M
