"""
Photographs of the cases: python3 render-cases.py <out dir> <via|cuencas> [samples] [scale]

Everything is modelled here and lit by a physical sky in Cycles: no stock, no image model. The places do not exist, and
the board says so ("Imagen simulada"). Needs: pip install bpy numpy pillow.
"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Vector, Matrix, noise

OUT, SHOT = sys.argv[1], sys.argv[2]
SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 96
SCALE = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
random.seed(7); rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; COL = S.collection
HAZE = (.62, .72, .80); HAZE_D = 1500.0 if SHOT == "via" else 1700.0

def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    return m, n, l, n["Principled BSDF"], n["Material Output"]
def haze(n, l, shader, out):
    """air between the camera and things: without it an aerial view looks like a model"""
    cam = n.new("ShaderNodeCameraData"); d = n.new("ShaderNodeMath"); d.operation = "DIVIDE"; d.inputs[1].default_value = -HAZE_D
    e = n.new("ShaderNodeMath"); e.operation = "EXPONENT"; i = n.new("ShaderNodeMath"); i.operation = "SUBTRACT"; i.inputs[0].default_value = 1
    em = n.new("ShaderNodeEmission"); em.inputs[0].default_value = (*HAZE, 1); em.inputs[1].default_value = .40; mix = n.new("ShaderNodeMixShader")
    l.new(cam.outputs["View Distance"], d.inputs[0]); l.new(d.outputs[0], e.inputs[0]); l.new(e.outputs[0], i.inputs[1]); l.new(i.outputs[0], mix.inputs[0]); l.new(shader, mix.inputs[1]); l.new(em.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
def ramp(n, stops):
    r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for k, (p, c) in zip(e, stops): k.position = p; k.color = (*c, 1)
    return r

def leaf_material(name, dark, light):
    m, n, l, b, o = nodes(name)
    info = n.new("ShaderNodeObjectInfo"); geo = n.new("ShaderNodeNewGeometry"); add = n.new("ShaderNodeMath"); add.operation = "MULTIPLY_ADD"; add.inputs[1].default_value = .55; mul = n.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = .45
    l.new(geo.outputs["Random Per Island"], mul.inputs[0]); l.new(info.outputs["Random"], add.inputs[0]); l.new(mul.outputs[0], add.inputs[2])
    r = ramp(n, [(0, dark), (.7, light), (1, tuple(min(1, c * 1.5) for c in light))]); l.new(add.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = .55; t = n.new("ShaderNodeBsdfTranslucent"); l.new(r.outputs[0], t.inputs[0]); mix = n.new("ShaderNodeMixShader"); mix.inputs[0].default_value = .28
    l.new(b.outputs[0], mix.inputs[1]); l.new(t.outputs[0], mix.inputs[2]); haze(n, l, mix.outputs[0], o); return m
def flat(name, color, rough=.8, metal=0, noise_scale=None, amount=.35):
    m, n, l, b, o = nodes(name); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; b.inputs["Base Color"].default_value = (*color, 1)
    if noise_scale:
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = noise_scale; t.inputs["Detail"].default_value = 8; g = n.new("ShaderNodeNewGeometry"); l.new(g.outputs["Position"], t.inputs["Vector"])
        r = ramp(n, [(.3, tuple(c * (1 - amount) for c in color)), (.7, tuple(min(1, c * (1 + amount)) for c in color))]); l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"])
    haze(n, l, b.outputs[0], o); return m

BARK = flat("bark", (.10, .075, .055), .9)
def tree(seed, height, spread, leaves, mat):
    """a crown made of real leaves on a handful of boughs"""
    r = np.random.default_rng(seed); bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=6, radius1=.20, radius2=.07, depth=height * .72, matrix=Matrix.Translation((0, 0, height * .36))); trunk = len(bm.faces)
    boughs = [(r.normal(0, spread * .42), r.normal(0, spread * .42), height * r.uniform(.42, .98), spread * r.uniform(.40, .66)) for _ in range(14)]
    for _ in range(leaves):
        bx, by, bz, br = boughs[r.integers(len(boughs))]; d = r.normal(size=3); d /= np.linalg.norm(d); d[2] = abs(d[2]) * .8 + d[2] * .2; p = np.array((bx, by, bz)) + d * br * r.uniform(.72, 1.03) * np.array((1, 1, .62))
        n_ = Vector(d + r.normal(0, .45, 3)).normalized(); u = n_.orthogonal().normalized(); v = n_.cross(u); s = r.uniform(.20, .36); a = r.uniform(0, 6.28); u, v = u * math.cos(a) + v * math.sin(a), v * math.cos(a) - u * math.sin(a); P = Vector(p)
        bm.faces.new([bm.verts.new(P + u * s), bm.verts.new(P + v * s * .55), bm.verts.new(P - u * s), bm.verts.new(P - v * s * .55)])
    me = bpy.data.meshes.new("tree"); bm.to_mesh(me); bm.free(); me.materials.append(BARK); me.materials.append(mat)
    for i, f in enumerate(me.polygons): f.material_index = 0 if i < trunk else 1
    return me
def put(me, x, y, z, s=1.0, rot=None, tilt=0):
    o = bpy.data.objects.new("i", me); COL.objects.link(o); o.location = (x, y, z); o.scale = (s, s, s * random.uniform(.88, 1.16)); o.rotation_euler = (random.gauss(0, tilt), random.gauss(0, tilt), random.uniform(0, 6.28) if rot is None else rot); return o
def fbm(x, y, f, o=5): return noise.fractal(Vector((x * f, y * f, 3.1)), 1.0, 2.0, o)
def smooth(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def polyline(points, n=600):
    """a smooth curve through the points, resampled"""
    P = np.array(points, float); t = np.arange(len(P)); q = np.linspace(0, len(P) - 1, n); out = []
    for c in P.T:
        m = np.gradient(c); i = np.clip(q.astype(int), 0, len(P) - 2); u = q - i; out.append((2*u**3-3*u**2+1)*c[i] + (u**3-2*u**2+u)*m[i] + (-2*u**3+3*u**2)*c[i+1] + (u**3-u**2)*m[i+1])
    return np.stack(out, 1)
def dist(xy, line):
    d = np.full(len(xy), 1e9); k = np.zeros(len(xy), int)
    for i in range(0, len(line), 2): e = np.hypot(xy[:, 0] - line[i, 0], xy[:, 1] - line[i, 1]); m = e < d; d[m] = e[m]; k[m] = i
    return d, k
def terrain(x0, x1, y0, y1, step, height, paint):
    nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1; X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)); xy = np.stack([X.ravel(), Y.ravel()], 1); z, mask = height(xy)
    i = np.arange((nx - 1) * ny).reshape(ny - 0, nx - 1) if False else (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    me = bpy.data.meshes.new("ground"); me.from_pydata(np.column_stack([xy, z]).tolist(), [], np.stack([i, i + 1, i + nx + 1, i + nx], 1).tolist()); a = me.color_attributes.new("mask", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.column_stack([mask, np.ones(len(mask))]).ravel()); me.shade_smooth() if hasattr(me, "shade_smooth") else None
    o = bpy.data.objects.new("ground", me); COL.objects.link(o); me.materials.append(paint); return o
def ground_material(soil, grass, asphalt):
    m, n, l, b, o = nodes("ground"); v = n.new("ShaderNodeVertexColor"); v.layer_name = "mask"; sep = n.new("ShaderNodeSeparateColor"); l.new(v.outputs[0], sep.inputs[0]); g = n.new("ShaderNodeNewGeometry")
    def tex(color, scale, k):
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 10; l.new(g.outputs["Position"], t.inputs["Vector"]); r = ramp(n, [(.28, tuple(c * (1 - k) for c in color)), (.72, tuple(c * (1 + k) for c in color))]); l.new(t.outputs[0], r.inputs[0]); return r.outputs[0]
    prev = tex(grass, .35, .55)
    for ch, col in ((0, tex(soil, .5, .45)), (1, tex(asphalt, 2.5, .22))):
        x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; l.new(sep.outputs[ch], x.inputs[0]); l.new(prev, x.inputs[6]); l.new(col, x.inputs[7]); prev = x.outputs[2]
    l.new(prev, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .92; bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .5; t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 1.6; t.inputs["Detail"].default_value = 8; l.new(g.outputs["Position"], t.inputs["Vector"]); l.new(t.outputs[0], bump.inputs["Height"]); l.new(bump.outputs[0], b.inputs["Normal"]); haze(n, l, b.outputs[0], o); return m
def water(name, color, rough, wave=.25):
    m, n, l, b, o = nodes(name); b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["IOR"].default_value = 1.33
    g = n.new("ShaderNodeNewGeometry"); t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = .55; t.inputs["Detail"].default_value = 6; l.new(g.outputs["Position"], t.inputs["Vector"]); u = n.new("ShaderNodeBump"); u.inputs["Strength"].default_value = wave; l.new(t.outputs[0], u.inputs["Height"]); l.new(u.outputs[0], b.inputs["Normal"]); haze(n, l, b.outputs[0], o); return m, n, l, b, g
def ribbon(line, z, width, mat, name="ribbon"):
    d = np.gradient(line, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; nrm = np.stack([-d[:, 1], d[:, 0]], 1); w = width if np.ndim(width) else np.full(len(line), width); z = z if np.ndim(z) else np.full(len(line), z)
    a = np.column_stack([line + nrm * w[:, None] / 2, z]); c = np.column_stack([line - nrm * w[:, None] / 2, z]); N = len(line); me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate([a, c]).tolist(), [], [(i, i + N, i + N + 1, i + 1) for i in range(N - 1)]); o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(mat); return o
def house(x, y, z, rot, w=7, d=5.5, h=2.9, roof=(.36, .16, .10)):
    wall = flat("wall", random.choice([(.72, .68, .60), (.62, .66, .66), (.74, .62, .46), (.58, .60, .52)]), .85, 0, 1.2, .12); top = flat("roof", tuple(c * random.uniform(.75, 1.2) for c in roof), .7, 0, 2.5, .3); dark = flat("open", (.03, .035, .04), .3)
    bm = bmesh.new(); V = [bm.verts.new(p) for p in ((-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0),(-w/2,-d/2,h),(w/2,-d/2,h),(w/2,d/2,h),(-w/2,d/2,h),(-w/2,0,h+1.5),(w/2,0,h+1.5))]
    for f in ((0,1,5,4),(2,3,7,6),(1,2,6,9,5),(3,0,4,8,7)): bm.faces.new([V[i] for i in f])
    e = .5; R = [bm.verts.new(p) for p in ((-w/2-e,-d/2-e,h-.25),(w/2+e,-d/2-e,h-.25),(w/2+e,0,h+1.62),(-w/2-e,0,h+1.62),(w/2+e,d/2+e,h-.25),(-w/2-e,d/2+e,h-.25))]
    for f in ((0,1,2,3),(3,2,4,5)): bm.faces.new([R[i] for i in f]).material_index = 1
    for x0, z0, ww, hh in ((-w*.32, 1, 1.1, 1.1), (0, 0, 1, 2.1), (w*.3, 1, 1.2, 1.1)):
        q = [bm.verts.new((x0 + a, -d/2 - .02, z0 + b)) for a, b in ((-ww/2,0),(ww/2,0),(ww/2,hh),(-ww/2,hh))]; bm.faces.new(q).material_index = 2
    me = bpy.data.meshes.new("house"); bm.to_mesh(me); bm.free()
    for m in (wall, top, dark): me.materials.append(m)
    return put(me, x, y, z, 1, rot)
def truck(x, y, z, rot, color):
    bm = bmesh.new()
    for (cx, cz, l_, h_, w_, k) in ((-1.2, 2.05, 6.2, 2.5, 2.4, 0), (3.1, 1.55, 1.9, 2.1, 2.3, 1), (0, .55, 8.2, .35, 2.1, 2)):
        r = bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((cx, 0, cz)) @ Matrix.Diagonal((l_, w_, h_, 1)))
        for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = k
    me = bpy.data.meshes.new("truck"); bm.to_mesh(me); bm.free()
    for m in (flat("box", (.75, .76, .74), .5), flat("cab", color, .35), flat("frame", (.03, .03, .03), .6)): me.materials.append(m)
    o = put(me, x, y, z, 1.25, rot); return o

GREENS = [leaf_material("l1", (.010, .034, .008), (.045, .115, .022)), leaf_material("l2", (.014, .040, .012), (.075, .135, .030)), leaf_material("l3", (.008, .028, .014), (.030, .085, .034)), leaf_material("l4", (.022, .045, .010), (.120, .150, .035))]
TREES = [tree(i, 9 + i * .9, 3.5 + (i % 3) * .6, 2300, GREENS[[0, 0, 1, 2, 2, 3, 1][i]]) for i in range(7)]
SHRUB = [tree(40 + i, 2.2, 1.5, 420, GREENS[1 + i]) for i in range(2)]

def sky(elevation, azimuth, strength=.18):
    w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; n = w.node_tree.nodes; t = n.new("ShaderNodeTexSky")
    for kind in ("MULTIPLE_SCATTERING", "NISHITA"):
        try: t.sky_type = kind; break
        except TypeError: pass
    t.sun_elevation = math.radians(elevation); t.sun_rotation = math.radians(azimuth); t.sun_size = math.radians(.9); w.node_tree.links.new(t.outputs[0], n["Background"].inputs[0]); n["Background"].inputs[1].default_value = strength
def camera(loc, to, lens):
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); COL.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); c.lens = lens; c.clip_end = 5000; S.camera = o; return o
def in_view(cam, p, m=.08):
    q = cam.matrix_world.inverted() @ Vector(p); return q.z < -1 and abs(q.x / -q.z) < (18 / cam.data.lens) * (1 + m) and abs(q.y / -q.z) < (18 / cam.data.lens) * (626 / 1600) * (1 + m) + 14 / -q.z
def forest(cam, x0, x1, y0, y1, gap, height, allowed):
    n = 0
    for gx in np.arange(x0, x1, gap):
        pts = np.array([(gx + rng.uniform(-.5, .5) * gap, gy + rng.uniform(-.5, .5) * gap) for gy in np.arange(y0, y1, gap)]); z, _ = height(pts); ok = allowed(pts)
        for (x, y), zz, k in zip(pts, z, ok):
            if rng.random() < k and in_view(cam, (x, y, zz + 5)): put(TREES[rng.integers(7)], x, y, zz - .3, rng.uniform(.72, 1.28), None, .05); n += 1
    print("trees", n, flush=True)

if SHOT == "via":
    river = polyline([(-300, 330), (-190, 235), (-70, 190), (10, 150), (52, 78), (30, 8), (52, -58), (90, -120), (120, -210)]); road = polyline([(-320, -30), (-190, 5), (-90, -12), (0, 38), (70, 96), (160, 140), (330, 250)])
    def height(xy):
        z = np.array([fbm(a, b, .0055) * 17 + fbm(a, b, .03, 4) * 1.6 for a, b in xy]); z += smooth(120, 420, xy[:, 1]) * 46 * (1 + np.array([fbm(a, b, .006, 3) for a, b in xy]) * .6)
        dr, k = dist(xy, river); z = z * smooth(6, 60, dr) - 3.0 * (1 - smooth(8, 22, dr)); dv, _ = dist(xy, road); flat_ = z * smooth(8, 34, dv) + (2.2 * (1 - smooth(8, 34, dv))) * smooth(16, 26, dr); z = flat_
        town = np.hypot((xy[:, 0] + 46) / 1.25, xy[:, 1] + 62); z = z * smooth(26, 62, town) + 1.4 * (1 - smooth(26, 62, town))
        soil = np.clip((1 - smooth(5.5, 15, dv)) * 1.0 + (1 - smooth(18, 50, town)) * .45 + (1 - smooth(14, 19, dr)) * .8, 0, 1); return z, np.stack([soil, 0 * soil, 0 * soil], 1)
    camera((-120, -190, 112), (12, 52, -20), 29); bpy.context.view_layer.update(); cam = S.camera
    terrain(-420, 420, -200, 640, 2.4, height, ground_material((.19, .115, .065), (.050, .075, .020), (.05, .05, .052)))
    m = water("river", (.030, .060, .048), .07)[0]; ribbon(river, -.7, 31 + 5 * np.sin(np.linspace(0, 20, len(river))), m)
    ribbon(road, 2.42, 8.4, flat("asphalt", (.060, .060, .063), .85, 0, 1.4, .25))
    paint = flat("line", (.62, .60, .52), .7); seg = np.hypot(*np.gradient(road, axis=0).T).mean(); step = max(2, int(5 / seg))
    for i in range(0, len(road) - step, step * 2): ribbon(road[i:i + step + 1], 2.46, .22, paint)
    d = np.gradient(road, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; nr = np.stack([-d[:, 1], d[:, 0]], 1)
    for s in (1, -1): ribbon(road + nr * 3.85 * s, 2.46, .18, paint)
    a = polyline([(-46, -62), (-52, -38), (-70, -8)], 60); ribbon(a, 1.75, 3.6, flat("dirt", (.24, .15, .09), .95, 0, 1.2, .3))
    for i, (x, y, c, s) in enumerate([(-118, 0, (.55, .10, .06), 1), (28, 63, (.05, .16, .32), -1), (110, 118, (.6, .42, .06), 1)]):
        k = int(np.argmin(np.hypot(road[:, 0] - x, road[:, 1] - y))); p = road[k] + nr[k] * 2.0 * s; truck(p[0], p[1], 2.45, math.atan2(d[k][1], d[k][0]) + (0 if s < 0 else math.pi), c)
    for _ in range(26):
        for _t in range(30):
            x, y = rng.normal(-50, 22), rng.normal(-60, 16)
            if x < 4 and all(math.hypot(x - o.location.x, y - o.location.y) > 11 for o in COL.objects if o.name.startswith("i") and o.data.name.startswith("house")) and np.min(np.hypot(a[:, 0] - x, a[:, 1] - y)) > 6 and dist(np.array([[x, y]]), road)[0][0] > 16: break
        else: continue
        z, _ = height(np.array([[x, y]])); house(x, y, z[0] - .1, rng.choice([0, .3, 1.5, 1.9, -.2]), rng.uniform(6, 9), rng.uniform(5, 6.5))
    def allowed(p): return smooth(12, 24, dist(p, road)[0]) * smooth(22, 28, dist(p, river)[0]) * np.clip(smooth(34, 62, np.hypot((p[:, 0] + 46) / 1.25, p[:, 1] + 62)) + .04, 0, 1) * .97
    forest(cam, -330, 330, -170, 620, 4.7, height, allowed)
    sky(24, 112, .15)
else:
    # two basins meet: a clear river out of the forest, a brown one out of the cleared hills
    left = polyline([(-190, 330), (-140, 220), (-112, 140), (-50, 74), (-12, 20)]); right = polyline([(215, 330), (150, 225), (118, 140), (52, 78), (12, 20)]); down = polyline([(0, 34), (2, -10), (-8, -80), (4, -190)])
    def height(xy):
        z = np.array([fbm(a, b, .006) * 15 + fbm(a, b, .035, 4) * 1.5 for a, b in xy]); z += smooth(50, 380, xy[:, 1]) * 62 * (1 + np.array([fbm(a, b, .007, 3) for a, b in xy]) * .7) + smooth(20, 260, np.abs(xy[:, 0])) * 22
        z += 15 * np.exp(-(xy[:, 0] / 30) ** 2) * smooth(40, 150, xy[:, 1])
        dr = np.minimum(np.minimum(dist(xy, left)[0], dist(xy, right)[0]), dist(xy, down)[0]); z = z * smooth(7, 80, dr) - 3 * (1 - smooth(6, 15, dr)); gully = np.array([abs(fbm(a, b, .035, 3)) for a, b in xy]); cut = smooth(4, 26, xy[:, 0] - 6); z -= cut * np.exp(-(gully / .05) ** 2) * 1.6 * smooth(14, 40, dr)
        soil = np.clip(cut * (.62 + .5 * np.exp(-(gully / .10) ** 2)) + (1 - smooth(8, 12, dr)) * .7, 0, 1); return z, np.stack([soil, 0 * soil, 0 * soil], 1)
    camera((0, -150, 74), (0, 74, 2), 27); bpy.context.view_layer.update(); cam = S.camera
    terrain(-420, 420, -190, 620, 2.4, height, ground_material((.20, .098, .050), (.055, .080, .022), (.05, .05, .05)))
    clear, brown = water("clear", (.012, .060, .062), .05)[0], water("brown", (.235, .125, .055), .16)[0]
    ribbon(left, -.72, 30, clear); ribbon(right, -.70, 30, brown)
    m, n, l, b, g = water("mix", (0, 0, 0), .10); sx = n.new("ShaderNodeSeparateXYZ"); l.new(g.outputs["Position"], sx.inputs[0]); nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = .10; nz.inputs["Detail"].default_value = 9; l.new(g.outputs["Position"], nz.inputs["Vector"]); ma = n.new("ShaderNodeMath"); ma.operation = "MULTIPLY_ADD"; ma.inputs[1].default_value = .055; q = n.new("ShaderNodeMath"); q.operation = "MULTIPLY_ADD"; q.inputs[1].default_value = 1.6; q.inputs[2].default_value = -.32; l.new(nz.outputs[0], q.inputs[0]); l.new(sx.outputs[0], ma.inputs[0]); l.new(q.outputs[0], ma.inputs[2]); r = ramp(n, [(.30, (.014, .060, .060)), (.62, (.225, .122, .055))]); l.new(ma.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"])
    ribbon(down, -.68, 40, m)
    stump = bpy.data.meshes.new("stump"); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=9, radius1=.42, radius2=.34, depth=.9, matrix=Matrix.Translation((0, 0, .4))); bm.to_mesh(stump); bm.free(); stump.materials.append(flat("cut", (.42, .30, .18), .9)); trunk = bpy.data.meshes.new("trunk"); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=.34, radius2=.22, depth=9, matrix=Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Translation((-.3, 0, 0))); bm.to_mesh(trunk); bm.free(); trunk.materials.append(flat("log", (.23, .16, .10), .9))
    alld = lambda p: np.minimum(np.minimum(dist(p, left)[0], dist(p, right)[0]), dist(p, down)[0])
    P = np.column_stack([rng.uniform(10, 300, 2600), rng.uniform(-90, 420, 2600)]); z, _ = height(P); ok = alld(P) > 17
    for (x, y), zz, k in zip(P, z, ok):
        if k and in_view(cam, (x, y, zz)): put(stump if rng.random() < .82 else trunk, x, y, zz, rng.uniform(.8, 1.5), None, .1)
    def allowed(p): return smooth(16, 21, alld(p)) * np.clip(1 - smooth(-6, 10, p[:, 0] + 6 * np.sin(p[:, 1] * .05)) * .955, 0, 1) * .97
    forest(cam, -340, 340, -140, 560, 4.7, height, allowed)
    sky(31, 236, .16)

S.render.engine = "CYCLES"; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.cycles.transparent_max_bounces = 4; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .03
S.render.resolution_x, S.render.resolution_y = int(1920 * SCALE), int(1920 * SCALE * 626 / 1600); S.view_settings.view_transform = "AgX"
try: S.view_settings.look = "AgX - Medium High Contrast"
except TypeError: pass
S.view_settings.exposure = float(os.environ.get("EV", "0")); S.render.filepath = f"{OUT}/{SHOT}.png"; bpy.ops.render.render(write_still=True)
