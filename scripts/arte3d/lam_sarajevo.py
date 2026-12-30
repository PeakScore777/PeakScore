"""Sarajevo, 28 de junio de 1914: la esquina junto al Puente Latino, segundos antes. No se muestra el disparo. Reconstrucción."""
from ciudad import *
L = Lamina("sarajevo-1914", 1500, 900, 1500, spp=26, exposicion=.5); K = Kit(L); materiales(L); adoquin(L, "adoquin", "#8f8571", "#4d463b", 1.0, .7); r = np.random.default_rng(28)
L.cielo((.62, .72, .86), .7); L.luz("SUN", (-5, 8, 6), (0, 0, 0), 3.6, (1, .91, .76), .02); L.mat("rio", "#4e6a66", rug=.08, brillo=.7, bump=.35, bf=3); L.mat("toldo", "#e9dcc0", rug=.95); L.mat("tolror", "#a13a32", rug=.95); L.mat("goma", "#1b1a1a", rug=.9); L.mat("laton", "#c79a45", rug=.25, metal=1); L.mat("cuero", "#5a2a22", rug=.45, capa=.3, var=.15); L.mat("verdecoche", "#24372f", rug=.25, capa=.8, var=.05); L.mat("letrero", "#2c3f38", rug=.6)
suelo(L, "adoquin", -40, 13.5, 14, -46, 0, "calle", 1); L.mat("ribera", "#76795c", rug=1, var=.3, varf=.3, bump=.4); suelo(L, "ribera", -400, 400, 40, -300, -5.2, "ciudad", 0); suelo(L, "rio", 13.6, 38, 40, -260, -3.6, "ciudad", 0)
cerros(L, -120, 640, 100, 33, "#567048", "colinas", 0, base=-6); K.parte = "ciudad"; bpy.context.view_layer.update(); loma = [o for o in L.s.objects if o.name.startswith("cerro")][0]
def piso(x, z): ok, p, _, _ = loma.ray_cast(Vector((x, -z, 900)), Vector((0, 0, -1))); return max(-5.2, p.z) if ok else -5.2
for i in range(170):
    x = r.uniform(-90, 130); z = -r.uniform(48, 215); 
    if 8 < x < 42 and z > -200: continue
    K.en(x, piso(x, z) - 1.2, z, r.uniform(-.4, .4)); h = r.uniform(5, 9.5); w = r.uniform(6, 11); K.caja(str(r.choice(["crema", "hueso", "hueso", "ocre", "rosa"])), (0, h / 2, 0), (w, h, 8)); K.cara("teja", [(-w / 2 - .5, h, 4.6), (w / 2 + .5, h, 4.6), (w * .22, h + 2.7, 0), (-w * .22, h + 2.7, 0), (-w / 2 - .5, h, -4.6), (w / 2 + .5, h, -4.6)], [(0, 1, 2, 3), (3, 2, 5, 4), (1, 5, 2), (4, 0, 3)]); [K.caja("oscuro", (q * w, h * f_, 4.03), (.8, 1.3, .08)) for q in (-.3, 0, .3) for f_ in (.3, .72)]
for x, z, y in ((26, -170, 26), (62, -120, 6), (-6, -150, 18)): K.en(x, piso(x, z) - 1.5, z); K.caja("hueso", (4, 3, 0), (9, 7, 9)); K.torno("gris", (4, 6.5, 0), [(4.6, 0), (4.5, 1.4), (3.4, 3.2), (1.4, 4.4), (0, 4.8)], 20); K.torno("dintel", (0, 0, 0), [(1.0, 0), (.95, 15), (1.5, 15.4), (1.5, 16.4), (.8, 16.5), (.75, 19), (0, 25)], 14)
# puente latino: cuatro arcos de piedra
K.parte, K.capa = "puente", 1; K.en(25.5, 0, -20, 0); n = 48; f = lambda q: .55 * (1 - (q / 13) ** 2)
hu = [(-9, -5, 4.2, 1.7, True), (-3, -5, 4.6, 1.9, True), (3, -5, 4.6, 1.9, True), (9, -5, 4.2, 1.7, True)]
for z0, s_ in ((3.0, 0),): K.en(25.5, 0, -20 + z0); pano(K, "piedra", -13, 13, -5, .2, hu, hondo=6); cornisa(K, -13, 13, .1, g=.6); K.caja("piedra", (0, .95, -.1), (26, .9, .35)); K.caja("dintel", (0, 1.45, -.1), (26, .14, .5))
K.caja("andén", (0, .2, -3), (26, .3, 6)); K.caja("piedra", (0, .95, -5.8), (26, .9, .35))
for z in np.arange(12, -46, -.01 * 5800): K.en(13.5, 0, z - 14, 0); K.caja("piedra", (0, -1.9, -14 + 14), (.6, 5.6, 40)); K.caja("piedra", (0, .55, 0), (.45, 1.0, 58)); K.caja("dintel", (0, 1.1, 0), (.6, .14, 58))
# el edificio de la esquina, con toldo
K.parte = "edificio"; al = [4.6, 4.0, 3.9]; K.en(-13.2, 0, -10.4, .0); fachada(K, 15, al, "crema", sem=5, paso=2.5, arcos=(True, False)); K.en(-5.7, 0, -17.9, math.pi / 2); fachada(K, 15, al, "crema", sem=5, paso=2.5, arcos=(True, False)); K.en(-5.7, .0, -10.4, math.pi / 4); K.caja("dintel", (0, 6.6, 0), (1.3, 13.2, 1.3)); K.torno("teja", (0, 13.4, -.6), [(1.9, 0), (1.7, 1.2), (.9, 2.6), (.15, 3.6), (0, 4.6)], 16)
for (x, z, a) in ((-13.2, -10.3, 0), (-5.6, -17.9, math.pi / 2)):
    K.en(x, 0, z, a); nb = 16
    for i in range(nb): q0, q1 = -6 + 12 * i / nb, -6 + 12 * (i + 1) / nb; K.cara("toldo" if i % 2 else "tolror", [(q0, 3.15, 1.9), (q1, 3.15, 1.9), (q1, 3.95, .15), (q0, 3.95, .15), (q0, 2.85, 1.9), (q1, 2.85, 1.9)], [(0, 1, 2, 3), (4, 5, 1, 0), (3, 2, 1, 0)])
    K.caja("letrero", (0, 4.35, .22), (9, .55, .12))
for i, (x, z, w, c) in enumerate(((-21, -40, 13, "ocre"), (-8, -44, 12, "rosa"), (4, -45, 11, "hueso"))): K.en(x, 0, z, 0); fachada(K, w, [4.5, 3.9, 3.8], c, sem=60 + i, paso=2.6)
for x, z in ((12.4, 2), (12.4, -12), (-3.6, -7.6)): K.en(x, 0, z); K.torno("hierro", (0, 0, 0), [(.20, 0), (.16, .5), (.07, .8), (.055, 3.3), (.10, 3.4)], 10); K.torno("franja" if False else "dintel", (0, 3.45, 0), [(.10, 0), (.20, .35), (.06, .52), (0, .62)], 8)
K.fin()
# automóvil descubierto (doble faetón de 1910), frente hacia la derecha
A = (2.2, 0, -.6); ga = 1.22
def coche(p):
    x, y, z = p.T; ax = np.abs(x); w = np.interp(z, [-2.1, -1.2, .6, 2.1], [.66, .80, .74, .44]); lado = np.interp(z, [-2.2, -1.9, -.5, .0, .5, .75, 2.15], [1.18, 1.24, 1.10, 1.02, 1.08, 1.16, 1.06]); d = smax(smax(ax - w, np.maximum(z - 2.10, -2.15 - z), .10), np.maximum(y - lado, .50 - y), .07); hue = np.maximum(np.maximum(ax - w + .055, .62 - y), np.maximum(z - .52, -2.05 - z)); d = cut(d, hue, .03); d = np.minimum(d, box(p, (0, .78, -.42), (.70, .24, .07), .03)); d = smin(d, smax(np.hypot(ax, y - .70) - .46, np.maximum(z - 2.12, .72 - z), .06), .06); 
    for zz in (1.72, -1.52): q = np.stack([ax, y, z], -1); a = np.arctan2(y - .46, z - zz); d = np.minimum(d, np.maximum(np.maximum(np.abs(np.hypot(y - .46, z - zz) - .60) - .016, np.abs(ax - .84) - .15), .10 - np.sin(a) * .55 - .0))
    return np.minimum(d, box(np.stack([ax, y, z], -1), (.86, .42, .1), (.14, .022, 1.1), .01))
V, T, N = mesh(coche, (-1.1, .2, -2.4), (1.1, 1.45, 2.5), .026); o = L.malla("coche", V, T, L.mats["verdecoche"], "automovil", 3); o.location = B(A); o.rotation_euler = (0, 0, ga); K.parte, K.capa = "automovil", 3; K.en(*A, ga)
for z in (-1.35, -.10): K.caja("cuero", (0, .78, z), (1.24, .24, .58)); K.caja("cuero", (0, 1.08, z - .32), (1.26, .52, .14))
for zz in (1.72, -1.52):
    for sx in (-1, 1):
        x = sx * .84; n = 28; [K.cil("goma", (x, .46 + .42 * math.sin(a), zz + .42 * math.cos(a)), (x, .46 + .42 * math.sin(a + 2 * math.pi / n), zz + .42 * math.cos(a + 2 * math.pi / n)), .048, n=8) for a in np.arange(n) / n * 2 * math.pi]; [K.cil("crema", (x, .46, zz), (x, .46 + .38 * math.sin(a), zz + .38 * math.cos(a)), .017, n=5) for a in np.arange(12) / 12 * 2 * math.pi]; K.cil("laton", (x - .05 * sx, .46, zz), (x + .10 * sx, .46, zz), .07, .05, 12)
K.caja("laton", (0, .86, 2.13), (.62, .68, .05)); [K.caja("oscuro", (0, .60 + i * .055, 2.16), (.52, .030, .02)) for i in range(10)]
for sx in (-1, 1): K.cil("laton", (sx * .50, 1.02, 1.98), (sx * .50, 1.02, 2.28), .13, .18, 18); K.cil("vidrio", (sx * .50, 1.02, 2.28), (sx * .50, 1.02, 2.29), .165, n=18); K.cil("laton", (sx * .72, 1.18, .62), (sx * .72, 1.18, .80), .07, .09, 12)
K.cil("laton", (.34, .90, .80), (.34, 1.24, .36), .018, n=6); n = 20; [K.cil("madera", (.34 + .19 * math.cos(a), 1.25 + .19 * math.sin(a) * .75, .35 + .19 * math.sin(a) * .62), (.34 + .19 * math.cos(a + .32), 1.25 + .19 * math.sin(a + .32) * .75, .35 + .19 * math.sin(a + .32) * .62), .014, n=6) for a in np.arange(n) * .314]; K.caja("vidrio", (0, 1.34, .66), (1.2, .02, .02)); [K.cil("laton", (sx * .6, 1.05, .70), (sx * .6, 1.56, .58), .012, n=6) for sx in (-1, 1)]
K.cil("cuero", (-.78, 1.10, -1.95), (.78, 1.10, -1.95), .15, n=14); K.fin(.004)
def en_coche(x, y, z): c, s_ = math.cos(ga), math.sin(ga); return (A[0] + x * c + z * s_, y, A[2] - x * s_ + z * c)
G = []
for (x, z, parte, k) in ((-.33, -1.30, "sofia", dict(tipo="vestido", mujer=True, pose="sentado", semilla=4, sombrero="pamela", col=dict(falda="#efe7da", sombrero="#f2ebdd", cinta="#b9a98a"))), (.33, -1.30, "archiduque", dict(tipo="abrigo", pose="sentado", semilla=0, sombrero="copa", col=dict(saco="#7f9cb8", pantalon="#1f2024", sombrero="#3c6b46", cinta="#c9a23d"))), (.30, -.05, "chofer", dict(tipo="abrigo", pose="sentado", semilla=3, sombrero="gorra", col=dict(saco="#3a3a40", sombrero="#26262b"))), (-.33, -.05, "automovil", dict(tipo="abrigo", pose="sentado", semilla=7, sombrero="gorra", col=dict(saco="#8a97a6", sombrero="#5e6d80")))): q = en_coche(x, .42, z); G.append((q[0], q[2], ga, {**k, "y": q[1], "parte": parte, "capa": 3, "paso": .0085, "tris": 30000}))
def paseante(cerca): t = r.random(); muj = t > .55; return dict(tipo="vestido" if muj else str(r.choice(["traje", "abrigo", "traje"])), mujer=muj, pose=str(r.choice(["pie", "charla", "brazo", "pie"])), semilla=int(r.integers(0, 8)), sombrero="pamela" if muj else str(r.choice(["copa", "paja", "gorra", "fieltro"])), col=dict(falda=str(r.choice(["#e8dfcd", "#c7b7a6", "#8a6f80", "#6f8291", "#b98f78"])), sombrero="#e6d9b8" if muj else "#2a2523", saco=str(r.choice(["#2c2b31", "#5b5145", "#6d6a63", "#7a6248"]))), paso=.0125 if cerca else .018, tris=11500 if cerca else 4800)
for i in range(34): G.append((-13.5 + i * .27 + r.normal(0, .1), -5.6 - (i % 3) * .75 + r.normal(0, .12), .45 + r.normal(0, .3), paseante(True)))
for i in range(24): G.append((11.9 + r.normal(0, .35), 3.5 - i * .75, -1.4 + r.normal(0, .3), paseante(i < 12)))
for i in range(36): G.append((r.uniform(-12, 12), -r.uniform(22, 42), r.uniform(-3, 3), paseante(False)))
G.append((-2.0, 4.9, 2.55, dict(parte="atacante", capa=4, tipo="traje", pose="camina", semilla=3, sombrero="gorra", col=dict(saco="#2a2a2f", pantalon="#33302f", sombrero="#2b2622"), paso=.0085, tris=30000)))
gente(L, G, "publico", 2)
L.camara((-.9, 2.35, 11.2), (1.3, 1.85, -6), lente=33); W, H = L.px, round(L.px * L.h / L.w)
sky = cielo_pintado(W, H, (112, 152, 190), (236, 228, 208), [(.30, .10, .34, 60), (.72, .12, .40, 70), (.96, .18, .2, 30)], 51)
termina(L, 5, sky, niebla=(zona(L, (10, 6, -150)), .7, .10, 95, (214, 220, 218)), tinta=.32)
