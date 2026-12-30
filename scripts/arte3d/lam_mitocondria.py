"""La mitocondria abierta a lo largo."""
from celula import *
L = Lamina("mitochondria", 1100, 620, 1400, spp=28, exposicion=.12); luces(L); paleta(L); rn = np.random.default_rng(4)
P = {k: k for k in ("membrana-externa", "espacio-intermembranoso", "membrana-interna", "matriz")}; I = mitocondria(L, (0, 0, 0), 9.6, 1.95, .0, 0, P, S(.040, .07), 13, .10)
z = I["zc"] - 1.95 * .30 + .06; q = []; a = np.linspace(0, 6.283, 90)
for cx, cy, r in ((-1.35, .05, .30), (2.35, .12, .26)): fibras(L, [[v(cx + (r + .05 * math.sin(6 * t + s_)) * math.cos(t) * 1.4, cy + (r + .05 * math.cos(5 * t + s_)) * math.sin(t), z + .06 + .035 * math.sin(11 * t + s_ * 3.14)) for t in a] for s_ in (0, 1)], .030, "adn", "adn-mitocondrial", 4)
R = np.array([(rn.uniform(-4, 4), rn.uniform(-1.3, 1.3), z + .03) for _ in range(150)], F); granos(L, R[(np.abs(R[:, 1]) < 1.35 * np.sqrt(np.clip(1 - (R[:, 0] / 4.4) ** 4, 0, 1)))], .055, "ribo", "ribosomas", 4)
L.camara((0, -3.2, 15), (0, -.05, -.2), orto=11.0); vv = lambda k: (lambda c: c <= k); pasos = [L.pinta(str(k), vv(k)) for k in range(5)]; L.guias(vv(4)); L.guarda(pasos)
