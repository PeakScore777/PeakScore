"""El efecto dominó de 1914: siete fichas de marfil sobre una mesa de roble. Misma geometría y misma cámara que nombra el tablero."""
import sys
from taller import *
solo = [int(a[2:]) for a in sys.argv if a.startswith("n=")]; GAP, TH, TALL, DEEP = 1.24, .36, 2.15, 1.12; REST = [0, 24, 42, 52, 57]; COL = ["#8d3b34", "#e0b23c", "#4f8a62", "#4b5260", "#2f62a8", "#c9702f", "#a32f4e"]; DOT = [1, 2, 3, 4, 5, 6, 0]
SP = {0: [(.28, .36), (.72, .36), (.5, .36), (.5, .24), (.28, .12), (.72, .12), (.5, .12)], 1: [(.5, .24)], 2: [(.28, .35), (.72, .13)], 3: [(.26, .37), (.5, .24), (.74, .11)], 4: [(.28, .35), (.72, .35), (.28, .13), (.72, .13)], 5: [(.28, .36), (.72, .36), (.5, .24), (.28, .12), (.72, .12)], 6: [(.28, .38), (.72, .38), (.28, .24), (.72, .24), (.28, .1), (.72, .1)]}
def cae(i, t):
    u = min(max(t - i, 0), 4); k = min(3, int(u)); q = u - k; e = q * q * (3 - 2 * q); return math.radians(86 * min(1, u) ** 2 if i == 6 else REST[k] + (REST[k + 1] - REST[k]) * e)
L = Lamina("dominoes-1914", 1500, 760, 1100, spp=12, transparente=False, exposicion=.55); L.cielo((.42, .34, .28), .5); L.luz("AREA", (6, 7, 5), (-4, 0, 0), 900, (1, .86, .66), 1.6); L.luz("AREA", (-12, 5, 6), (-5, 1, 0), 260, (.75, .85, 1), 4); L.luz("AREA", (-2, 6, -7), (-4, 1, 0), 420, (1, .90, .76), 2)
L.mat("marfil", "#f0e6cf", rug=.28, capa=.5, sss=.12, var=.06, varf=3, mancha=("#c9b48a", .20, 1.6)); L.mat("roble", "#6e3f22", rug=.38, capa=.35, var=.30, varf=1.2, onda=("Y", .55, .30), bump=.25, bf=20); L.mat("laton", "#c9993f", rug=.25, metal=1); L.mat("hueco", "#1a1412", rug=.5); L.luz("AREA", (-10, 16, -16), (-10, 9, -30), 5200, (1, .82, .60), 9); L.mat("muro", "#6b5444", rug=1, var=.25, varf=.25)
for i, c in enumerate(COL): L.mat(f"esmalte{i}", c, rug=.18, capa=1.0, var=.08, varf=4)
V = v((-200, 0, -30), (200, 0, -30), (200, 0, 20), (-200, 0, 20)); L.malla("mesa", V, [(3, 2, 1, 0)], L.mats["roble"], "mesa", 0)
L.malla("muro", v((-400, -5, -30), (400, -5, -30), (400, 200, -30), (-400, 200, -30)), [(0, 1, 2, 3)], L.mats["muro"], "mesa", 0)
from ciudad import Kit
def pieza(i):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = f"ficha{i}"; o.scale = (TH, DEEP, TALL); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(L.mats["marfil"]); b = o.modifiers.new("b", "BEVEL"); b.width = .055; b.segments = 5; o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons)); H = [o]
    def pega(ob, m): ob.data.materials.append(L.mats[m]); ob.parent = o; ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons)); H.append(ob)
    for s_ in (-1, 1):  # las dos caras, para que se lea desde cualquier lado
        bpy.ops.mesh.primitive_cube_add(size=1, location=(s_ * TH / 2, 0, TALL * .245)); q = bpy.context.object; q.scale = (.03, DEEP * .80, TALL * .41); bpy.ops.object.transform_apply(scale=True); b = q.modifiers.new("b", "BEVEL"); b.width = .03; b.segments = 4; b.affect = "EDGES"; pega(q, f"esmalte{i}")
        bpy.ops.mesh.primitive_cube_add(size=1, location=(s_ * TH / 2, 0, -.015 * TALL)); q = bpy.context.object; q.scale = (.022, DEEP * .84, .032); bpy.ops.object.transform_apply(scale=True); pega(q, "laton")
        for z, w in SP[DOT[i]]: bpy.ops.mesh.primitive_uv_sphere_add(radius=.078, segments=20, ring_count=12, location=(s_ * TH / 2, (z - .5) * DEEP, (w - .5) * TALL)); q = bpy.context.object; q.scale = (.30, 1, 1); bpy.ops.object.transform_apply(scale=True); pega(q, "hueco")
    for h in H: L.parte[h.name] = "p"; L.capa[h.name] = 0
    return o
P = [pieza(i) for i in range(7)]
cam = L.camara((2.6, 3.7, 8.4), (-3.95, .72, -.2), lente=1230 / 1500 * 36, corre=((742 - 750) / 1500, (452 - 380) / 1500))
from mathutils import Matrix
def pon(t):
    for i, o in enumerate(P):
        a = cae(i, t); px = i * GAP + TH  # gira sobre su arista inferior derecha; el mundo del tablero está girado 180° respecto de este
        M = Matrix.Translation((-px, 0, 0)) @ Matrix.Rotation(-a, 4, "Y") @ Matrix.Translation((TH / 2, 0, TALL / 2)); o.matrix_world = M
N = 73
for n in solo or range(N):
    pon(n / 8); im = cv2.flip(L.pinta(f"{n:02d}", lambda c: True), 1); y, x = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype("f"); rr = np.random.default_rng(3); from ciudad import papel; _, al = papel(im.shape[1], im.shape[0]); im[..., 3] = (al * 255).astype("u1"); from PIL import Image; Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA)).save(os.path.join(SALIDA, f"dominoes-1914-t{n:02d}.webp"), quality=80, method=5)
