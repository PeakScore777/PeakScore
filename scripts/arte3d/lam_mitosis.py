"""La mitosis como UNA célula que cambia: 49 momentos esculpidos con la misma geometría del tablero (ver mitosis-datos.mjs)."""
import sys
from celula import *
from persona import tubemesh, join
from scipy.ndimage import map_coordinates
import re
VEG = "vegetal" in sys.argv; D = json.load(open("/tmp/mitosis.json"))["vegetal" if VEG else "animal"]; solo = [int(a[2:]) for a in sys.argv if a.startswith("n=")]; W0, H0 = 1100, 600; CX, CY = 550, 300; U = lambda P: np.stack([(np.asarray(P, float)[:, 0] - CX) / 100, (CY - np.asarray(P, float)[:, 1]) / 100], -1)
from persona import poly
CLAVE = "mitosis-vegetal" if VEG else "mitosis"; NUCB = rgb("#8e74c4")
def cuadro(i):
    L = Lamina(CLAVE, W0, H0, 900, spp=20, exposicion=.12); luces(L, .85); paleta(L); f = D[i]; t = f["t"]; o = f["o"]; rn = np.random.default_rng(2)
    ring = U(o["pared" if VEG else "membrana"]["h"]); gx = np.linspace(-5.6, 5.6, 300); gy = np.linspace(-3.4, 3.4, 190); X, Y = np.meshgrid(gx, gy, indexing="ij"); G2 = poly(X.astype(F).ravel(), Y.astype(F).ravel(), ring).reshape(X.shape); G2 = cv2.GaussianBlur(G2.astype("f"), (0, 0), 1.2)
    d2 = lambda p: map_coordinates(G2, [(p[:, 0] + 5.6) / 11.2 * 299, (p[:, 1] + 3.4) / 6.8 * 189], order=1, mode="nearest").astype(F); cu = lambda p: d2(p) + .30 * np.minimum(p[:, 2], 0) ** 2
    if VEG:
        V, T, N = mesh(lambda p: smax(np.abs(cu(p) + .10) - .10 + .02 * fbm(p, 3), np.maximum(p[:, 2] - .10, -1.2 - p[:, 2]), .04), (-5.2, -3.2, -1.2), (5.2, 3.2, .2), S(.05, .08)); L.malla("pared", V, T, L.mats["pared"], "pared", 0, tono(V, "#7da544", .2, 3))
    m0 = .22 if VEG else 0.0; mb = lambda p: smax(cut(np.abs(cu(p) + m0 + .075) - .075 + .008 * noise(p, 5), np.maximum(np.abs(cu(p) + m0 + .075) - .014, -.04 - p[:, 2]), .012), np.maximum(p[:, 2] - .03, -1.3 - p[:, 2]), .035)
    V, T, N = mesh(mb, (-5.8, -3.3, -1.3), (5.8, 3.3, .2), S(.038, .07)); d = cu(V) + m0; C = np.where((d < -.075)[:, None], tono(V, "#f0a27f", .08), tono(V, "#dd6f55", .08)); C = np.where((np.abs(d + .075) < .02)[:, None], rgb("#f8d9b8"), C); L.malla("membrana", V, T, L.mats["membrana"], "membrana", 0, C)
    V, T, N = mesh(lambda p: smax(cu(p) + m0 + .13, p[:, 2] + .38 - .04 * fbm(p * v(1, 1, 0), .8), .03), (-5.7, -3.3, -1.3), (5.7, 3.3, 0), S(.07, .1)); L.malla("citoplasma", V, T, L.mats["gelv" if VEG else "gel"], "citoplasma", 0)
    for k in range(1, 5):
        h = U(o[f"mitocondria-{k}"]["h"]); c = h.mean(0); q = h - c; w, e = np.linalg.eigh(q.T @ q); a = math.atan2(e[1, 1], e[0, 1]); mitocondria(L, (c[0], c[1], -.14), .74, .17, a, 0, crestas=6, paso=S(.014, .022))
    ramp = lambda a, b: float(np.clip((t - a) / (b - a), 0, 1)); old, reb = 1 - ramp(1.05, 2.6), ramp(4.35, 5.6)
    def envoltura(c, rx, ry, k, nm):
        if k < .04: return
        rz = min(rx, ry) * .75; e = lambda p: ell(p, (c[0], c[1], -.10), (rx, ry, rz)); um = (1 - min(1, k * 1.15)) * 1.15 - .62
        def fn(p): s_ = np.minimum(np.abs(e(p) + .02) - .030, np.abs(e(p) + .115) - .020); s_ = smax(s_, np.maximum(p[:, 2] - .16, -.62 - p[:, 2]), .03); return smax(s_, (um - fbm(p + 3, 3.0, 2)) * .5, .03) if k < .97 else s_
        try: V, T, N = mesh(fn, (c[0] - rx - .15, c[1] - ry - .15, -.65), (c[0] + rx + .15, c[1] + ry + .15, .25), S(.028, .045))
        except (ValueError, RuntimeError): return
        L.malla(nm, V, T, L.mats["nucleo"], "nucleo", 1, tono(V, "#7f5fb0", .1))
        if k > .6: n2 = L.mat("carioplasma", "#cdb9e8", rug=.5, var=.1); V, T, N = mesh(lambda p: smax(e(p) + .13, p[:, 2] + .30, .02), (c[0] - rx, c[1] - ry, -.7), (c[0] + rx, c[1] + ry, 0), .05); L.malla(nm + "p", V, T, n2, "nucleo", 1)
    envoltura((0, 0), 1.68, 1.50, old, "nucleo")
    for s_ in ("a", "b"): h = U(o["nucleo-hijo-" + s_]["h"]); c = h.mean(0); envoltura(c, (h[:, 0].max() - h[:, 0].min()) / 2, (h[:, 1].max() - h[:, 1].min()) / 2, reb, "hijo" + s_); n = ramp(5.4, 6); (n > .1) and bola2(L, (c[0] + .24, c[1] + .20, -.05), .17 * n)
    k = 1 - ramp(.1, .95); (k > .08) and bola2(L, (.36, .14, -.02), .29 * k)
    # cromosomas: las mismas doce cromátidas siempre
    for q in range(1, 7):
        for s_ in ("a", "b"):
            O = o[f"cromosoma-{q}-{s_}"]; h = U(O["h"]); w = O["k"][1][1] / 200; par = 0 if q in (1, 3, 4) else 1; z = -.02 + .10 * np.sin(np.arange(13) * .9 + q) * (1 if w < .04 else .35) + w * .5; P = np.concatenate([h, z[:, None]], 1).astype(F); from scipy.interpolate import CubicSpline; P = CubicSpline(np.arange(13), P)(np.linspace(0, 12, 40)).astype(F); u = np.linspace(-1, 1, 40); r = w * (1 - .30 * np.exp(-(u / .10) ** 2) * (w > .04)); hel = .10 * w
            V, T, N = mesh(lambda p: tube(p, P, r, .01) + hel * np.sin((p[:, 0] + p[:, 1] * 1.3) * 46) * (w > .04), P.min(0) - w * 1.6 - .03, P.max(0) + w * 1.6 + .03, max(.011, w / S(5.5, 3.5))); C = tono(V, "#c8402f" if par == 0 else "#2f68b8", .12, 9); L.malla(f"cr{q}{s_}", V, T, L.mats["mito"], "cromosomas", 2, C)
            K = o[f"cinetocoro-{q}-{s_}"]; op = K["k"][0][2]; c = U(K["h"]).mean(0); (op > .15) and bola(L, (c[0], c[1], w * 1.1), .062 * op ** .5, "centro", "cinetocoros", 4)
    # huso
    seg = []
    for nm in ("huso-polar", "huso-cinetocoros"):
        for kk in o[nm]["k"]:
            if kk[2] < .12 or not kk[3]: continue
            nums = [float(x) for x in re.findall(r"-?\d+\.?\d*", kk[3])]; P = np.array(nums).reshape(-1, 2); cmd = re.findall(r"[MCQL]", kk[3])
            if len(P) < 2: continue
            if "C" in cmd: B_ = [P[0]]; [B_ .extend([P[j] * (1 - a) ** 3 + 3 * P[j + 1] * a * (1 - a) ** 2 + 3 * P[j + 2] * a * a * (1 - a) + P[j + 3] * a ** 3 for a in np.linspace(.2, 1, 5)]) for j in range(0, len(P) - 3, 3)]; P = np.array(B_)
            q = U(P); n = len(q); zz = .10 * np.sin(np.linspace(0, np.pi, n)) - .02; L0 = np.linalg.norm(q[-1] - q[0]); (L0 > .06) and seg.append(np.concatenate([q, zz[:, None]], 1))
    if seg: L.mat("hebra", "#4fa08c", rug=.5); fibras(L, seg, .0125, "hebra", "huso", 4)
    if not VEG:
        for s_ in "ab":
            c = U(o["centrosoma-" + s_]["h"]).mean(0); g = []
            for ax in (0, 1):
                for j in range(9): a = j * .698; oo = (.055 * math.cos(a), .055 * math.sin(a)); g.append([v(c[0] - .02 + oo[0], c[1] - .07 - .09, .06 + oo[1]), v(c[0] - .02 + oo[0], c[1] - .07 + .09, .06 + oo[1])] if ax == 0 else [v(c[0] + .03 - .09, c[1] + .09 + oo[0], .06 + oo[1]), v(c[0] + .03 + .09, c[1] + .09 + oo[0], .06 + oo[1])])
            fibras(L, g, .018, "centro", "centrosomas", 3); ast = ramp(.3, 1) * (1 - ramp(5.2, 6) * .7); (ast > .1) and fibras(L, [[v(c[0] + .13 * math.cos(a), c[1] + .13 * math.sin(a), .03), v(c[0] + (.34 + .11 * (j % 3)) * ast * math.cos(a), c[1] + (.34 + .11 * (j % 3)) * ast * math.sin(a), -.05)] for j, a in enumerate(np.arange(13) / 13 * 6.283)], .011, "fibra", "centrosomas", 3)
    else:
        g = ramp(4.8, 6)
        if g > .03: R = 2.62 * g; V, T, N = mesh(lambda p: smax(np.abs(p[:, 0] + .02 * np.sin(p[:, 1] * 5)) - .055, np.maximum(np.abs(p[:, 1]) - R, np.maximum(p[:, 2] - .08, -.6 - p[:, 2])), .03) + .012 * noise(p, 6), (-.15, -R - .1, -.7), (.15, R + .1, .2), S(.025, .04)); L.malla("placa", V, T, L.mats["pared"], "placa", 5, tono(V, "#a9c46a", .15))
    L.camara((0, -.9, 14), (0, 0, -.02), orto=11.0); im = L.pinta(f"{i:02d}", lambda c: True); from PIL import Image; Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA)).save(os.path.join(SALIDA, f"{CLAVE}-t{i:02d}.webp"), quality=80, method=5, alpha_quality=85)
def bola2(L, c, r): c = v(*c); V, T, _ = mesh(lambda p: ball(p, c, r) + .04 * fbm(p, 6), c - r * 1.4 - .02, c + r * 1.4 + .02, max(.016, r / 9)); L.malla("nucleolo", V, T, L.mats["nucleo"], "nucleolo", 1, tono(V, "#5e2f78", .3, 9))
for i in solo or range(len(D)): cuadro(i)
