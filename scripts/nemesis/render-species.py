"""
Specimens of the food web: python3 render-species.py <out dir> [samples]
Leaf litter, a mayfly nymph (Ephemeroptera) and a trout, modelled part by part and lit like museum plates.
Needs: pip install bpy numpy.
"""
import bpy, bmesh, math, sys
import numpy as np
from mathutils import Vector, Matrix
OUT = sys.argv[1]; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 128
rng = np.random.default_rng(3)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.010, .016, .020, 1); return s
def mat(name, stops, scale=6, rough=.4, coat=.0, bump=.2, kind="noise", trans=0, stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; g = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; l.new(g.outputs["Object"], mp.inputs[0])
    t = n.new("ShaderNodeTexNoise" if kind == "noise" else "ShaderNodeTexVoronoi"); t.inputs["Scale"].default_value = scale
    if kind == "noise": t.inputs["Detail"].default_value = 9
    l.new(mp.outputs[0], t.inputs["Vector"]); r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for k, (p, c) in zip(e, stops): k.position = p; k.color = (*c, 1)
    l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Transmission Weight"].default_value = trans
    u = n.new("ShaderNodeBump"); u.inputs["Strength"].default_value = bump; u.inputs["Distance"].default_value = .02; l.new(t.outputs[0], u.inputs["Height"]); l.new(u.outputs[0], b.inputs["Normal"]); return m
def add(name, verts, faces, m, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    if sub: q = o.modifiers.new("s", "SUBSURF"); q.levels = q.render_levels = sub
    return o
def loft(name, sections, m, seg=28, sub=1):
    """sections: (centre, half width, half height up, half height down) along x"""
    V, F = [], []
    for (c, w, u, d) in sections:
        for k in range(seg):
            a = 2 * math.pi * k / seg; s = math.sin(a); V.append((c[0], c[1] + w * math.cos(a), c[2] + (u if s > 0 else d) * s))
    N = len(sections)
    for i in range(N - 1): F += [(i*seg+k, i*seg+(k+1) % seg, (i+1)*seg+(k+1) % seg, (i+1)*seg+k) for k in range(seg)]
    F += [tuple(range(seg))[::-1], tuple((N-1)*seg + k for k in range(seg))]; return add(name, V, F, m, sub)
def tube(name, pts, radii, m, seg=10):
    V, F = [], []; P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        d = (P[min(i+1, len(P)-1)] - P[max(i-1, 0)]).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
        V += [p + (u * math.cos(2*math.pi*k/seg) + v * math.sin(2*math.pi*k/seg)) * radii[i] for k in range(seg)]
    for i in range(len(P) - 1): F += [(i*seg+k, i*seg+(k+1) % seg, (i+1)*seg+(k+1) % seg, (i+1)*seg+k) for k in range(seg)]
    return add(name, V, F, m, 1)
def fin(name, base, tip, m, waves=18, rows=8, notch=0):
    """a rayed membrane between two curves"""
    B, T = np.array(base, float), np.array(tip, float); n = waves * 2 + 1; V, F = [], []
    def f(C, t):
        k = np.linspace(0, 1, len(C)); return np.array([np.polyval(np.polyfit(k, C[:, j], len(C) - 1), t) for j in range(3)])
    for i in range(n):
        t = i / (n - 1); a, b = f(B, t), f(T, t); b = a + (b - a) * (1 - notch * math.sin(math.pi * t)) * (1 - .30 * (2 * abs(t - .5)) ** 5) * (1 + .012 * (i % 2))
        for j in range(rows + 1): s = j / rows; p = a + (b - a) * s; V.append((p[0], p[1] + (.012 if i % 2 else -.012) * s * (1.2 - s) * 1.4, p[2]))
    for i in range(n - 1): F += [(i*(rows+1)+j, (i+1)*(rows+1)+j, (i+1)*(rows+1)+j+1, i*(rows+1)+j+1) for j in range(rows)]
    o = add(name, V, F, m); q = o.modifiers.new("t", "SOLIDIFY"); q.thickness = .006; return o
def shoot(s, name, loc, to, lens, lights, res=(900, 600)):
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); c.lens = lens; s.camera = o; c.dof.use_dof = True; c.dof.focus_distance = (Vector(to) - Vector(loc)).length - .1; c.dof.aperture_fstop = 5.6
    for p, e, size, col in lights:
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = size; l.color = col; q = bpy.data.objects.new("l", l); s.collection.objects.link(q); q.location = p; q.rotation_euler = (Vector(to) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    s.render.engine = "CYCLES"; s.cycles.samples = SPP; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = res; s.view_settings.view_transform = "AgX"; s.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
COOL, WARM = (.72, .90, 1), (1, .88, .72)

# ---- trout ----------------------------------------------------------------------------------
s = reset()
skin = bpy.data.materials.new("trout"); skin.use_nodes = True; n = skin.node_tree.nodes; l = skin.node_tree.links; b = n["Principled BSDF"]; g = n.new("ShaderNodeTexCoord"); sx = n.new("ShaderNodeSeparateXYZ"); l.new(g.outputs["Object"], sx.inputs[0])
mr = n.new("ShaderNodeMapRange"); mr.inputs[1].default_value = -.42; mr.inputs[2].default_value = .46; l.new(sx.outputs["Z"], mr.inputs[0]); r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
while len(e) < 6: e.new(.5)
for k, (p, c) in zip(e, ((0, (.72, .70, .62)), (.30, (.66, .60, .42)), (.47, (.62, .22, .16)), (.56, (.46, .40, .18)), (.76, (.14, .17, .07)), (1, (.045, .062, .035)))): k.position = p; k.color = (*c, 1)
l.new(mr.outputs[0], r.inputs[0]); vo = n.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 11; l.new(g.outputs["Object"], vo.inputs["Vector"]); dots = n.new("ShaderNodeValToRGB"); dots.color_ramp.elements[0].position = .23; dots.color_ramp.elements[1].position = .30; l.new(vo.outputs["Distance"], dots.inputs[0]); up = n.new("ShaderNodeMath"); up.operation = "GREATER_THAN"; up.inputs[1].default_value = -.06; l.new(sx.outputs["Z"], up.inputs[0]); inv = n.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1; l.new(dots.outputs[0], inv.inputs[1]); an = n.new("ShaderNodeMath"); an.operation = "MULTIPLY"; l.new(inv.outputs[0], an.inputs[0]); l.new(up.outputs[0], an.inputs[1])
mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; l.new(an.outputs[0], mx.inputs[0]); l.new(r.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.018, .016, .014, 1); l.new(mx.outputs[2], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .28; b.inputs["Metallic"].default_value = .22; b.inputs["Coat Weight"].default_value = .5
sc = n.new("ShaderNodeTexVoronoi"); sc.inputs["Scale"].default_value = 46; l.new(g.outputs["Object"], sc.inputs["Vector"]); bu = n.new("ShaderNodeBump"); bu.inputs["Strength"].default_value = .22; bu.inputs["Distance"].default_value = .01; l.new(sc.outputs["Distance"], bu.inputs["Height"]); l.new(bu.outputs[0], b.inputs["Normal"])
prof = [(-1.86, .02, .03, .03), (-1.82, .055, .09, .08), (-1.70, .10, .155, .14), (-1.50, .155, .235, .22), (-1.22, .20, .315, .30), (-.85, .235, .385, .37), (-.40, .245, .425, .41), (.05, .23, .41, .39), (.50, .19, .345, .32), (.90, .135, .255, .23), (1.22, .085, .175, .16), (1.45, .055, .145, .14), (1.60, .032, .155, .155), (1.66, .012, .165, .165)]
loft("body", [((x, 0, .02 * math.sin(x)), w, u, d) for x, w, u, d in prof], skin, 36, 2)
fm = mat("fin", [(.30, (.055, .055, .030)), (.50, (.20, .165, .080)), (.75, (.36, .27, .14))], 7, .35, .3, .5, trans=.35)
fin("tail", [(1.60, 0, .15), (1.63, 0, 0), (1.60, 0, -.15)], [(2.22, 0, .46), (2.16, 0, 0), (2.22, 0, -.46)], fm, 16, 8, .10)
fin("dorsal", [(-.30, 0, .40), (.0, 0, .40), (.34, 0, .35)], [(-.06, 0, .74), (.24, 0, .69), (.50, 0, .52)], fm, 12); fin("adipose", [(1.06, 0, .20), (1.16, 0, .18)], [(1.20, 0, .32), (1.28, 0, .27)], skin, 3)
fin("anal", [(.78, 0, -.24), (1.10, 0, -.17)], [(.98, 0, -.50), (1.24, 0, -.34)], fm, 9)
for y in (-1, 1):
    fin("pelvic", [(.02, .10 * y, -.37), (.20, .09 * y, -.35)], [(.22, .22 * y, -.62), (.40, .18 * y, -.54)], fm, 7); fin("pectoral", [(-1.10, .18 * y, -.20), (-1.02, .19 * y, -.28)], [(-.62, .38 * y, -.34), (-.70, .33 * y, -.50)], fm, 8)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=.062, matrix=Matrix.Translation((-1.60, .105 * y, .075))); me = bpy.data.meshes.new("eye"); bm.to_mesh(me); bm.free(); me.materials.append(mat("iris", [(0, (.55, .40, .10)), (1, (.70, .55, .18))], 3, .08, 1, 0)); eo = bpy.data.objects.new("eye", me); s.collection.objects.link(eo)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=.034, matrix=Matrix.Translation((-1.603, .142 * y, .075))); me = bpy.data.meshes.new("pupil"); bm.to_mesh(me); bm.free(); me.materials.append(mat("pupil", [(0, (.002, .002, .002)), (1, (.004, .004, .004))], 1, .03, 1, 0)); eo = bpy.data.objects.new("pupil", me); s.collection.objects.link(eo)
    tube("gill", [(-1.22 + .06 * math.cos(t), (.205 - .035 * abs(t)) * y, .22 * math.sin(t) - .02) for t in np.linspace(-1.25, 1.25, 12)], [.010] * 12, mat("gill", [(0, (.10, .07, .04)), (1, (.16, .10, .06))], 4, .5)); tube("mouth", [(-1.84, .03 * y, -.03), (-1.74, .085 * y, -.055), (-1.60, .125 * y, -.095)], [.008] * 3, mat("lip", [(0, (.05, .04, .03)), (1, (.08, .05, .04))], 4, .5))
shoot(s, "trucha", (.55, -5.6, .55), (.18, 0, .0), 48, [((-2, -3.2, 3.4), 330, 2.2, WARM), ((3, 2.6, 2.2), 300, 1.6, COOL), ((0, -3, -2.6), 60, 3, COOL)])

# ---- mayfly nymph ------------------------------------------------------------------------------
s = reset()
sh = mat("shell", [(.25, (.085, .050, .020)), (.55, (.25, .155, .060)), (.80, (.42, .30, .13))], 5, .34, .5, .35, stretch=(1.4, 1, 1)); leg = mat("leg", [(.3, (.24, .15, .06)), (.7, (.46, .33, .15))], 8, .38, .3)
sec = [((-1.62, 0, .02), .10, .07, .05), ((-1.55, 0, .03), .27, .15, .11), ((-1.38, 0, .04), .33, .19, .13), ((-1.20, 0, .04), .30, .18, .12), ((-1.13, 0, .03), .22, .14, .10), ((-1.06, 0, .05), .34, .20, .13), ((-.88, 0, .06), .38, .23, .15), ((-.72, 0, .06), .36, .22, .15), ((-.66, 0, .05), .33, .20, .14), ((-.55, 0, .07), .37, .25, .15), ((-.30, 0, .07), .35, .25, .15), ((-.12, 0, .05), .27, .19, .13)]
for i in range(10):
    x = -.08 + i * .165; w = .255 * (1 - i / 10) ** .55 + .045; sec += [((x, 0, .04), w * .90, w * .62, w * .42), ((x + .11, 0, .04), w * 1.06, w * .74, w * .47), ((x + .155, 0, .04), w * .95, w * .64, w * .42)]
loft("body", sec, sh, 26, 2)
pad = mat("pad", [(.3, (.05, .030, .014)), (.7, (.12, .075, .032))], 6, .4, .4, .4)
for y in (-1, 1):
    add("wingpad", [(-.60, .08*y, .305), (-.55, .26*y, .245), (-.20, .33*y, .20), (.10, .27*y, .175), (.02, .13*y, .235), (-.28, .07*y, .315)], [(0, 1, 2, 3, 4, 5) if y < 0 else (5, 4, 3, 2, 1, 0)], pad, 2).modifiers.new("t", "SOLIDIFY").thickness = .03
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=.085, matrix=Matrix.Translation((-1.40, .22 * y, .14))); me = bpy.data.meshes.new("eye"); bm.to_mesh(me); bm.free(); me.materials.append(mat("eye", [(0, (.006, .004, .004)), (1, (.03, .015, .010))], 30, .12, 1, .4, "vor")); eo = bpy.data.objects.new("eye", me); s.collection.objects.link(eo)
    tube("antenna", [(-1.58, .10*y, .08), (-1.85, .22*y, .20), (-2.20, .40*y, .26)], [.018, .011, .004], leg)
    for x0, dx, reach in ((-.92, -.52, .86), (-.60, -.02, 1.02), (-.30, .46, 1.05)):      # coxa, femur, tibia, tarsus, claw
        a = Vector((x0, .30*y, -.02)); k = Vector((x0 + dx*.55, (.30 + reach*.52)*y, .26)); f = Vector((x0 + dx*1.05, (.30 + reach*.86)*y, -.18)); t = Vector((x0 + dx*1.30, (.30 + reach*1.02)*y, -.27))
        tube("femur", [a, a.lerp(k, .35), a.lerp(k, .75), k], [.05, .085, .075, .040], leg); tube("tibia", [k, k.lerp(f, .5), f], [.040, .034, .024], leg); tube("tarsus", [f, f.lerp(t, .6), t, t + Vector((dx*.06, .03*y, -.05))], [.024, .020, .013, .003], leg)
    for i in range(7):                                                                    # abdominal gills, the mark of the order
        x = .02 + i * .165; w = .255 * (1 - i / 10) ** .55 + .04; q = .26 - i * .012; add("gill", [(x, w*y, .05), (x+.05, (w+q*.55)*y, .13), (x+.17, (w+q)*y, .10), (x+.24, (w+q*.8)*y, .06), (x+.15, (w+q*.3)*y, .04)], [(0, 1, 2, 3, 4) if y < 0 else (4, 3, 2, 1, 0)], mat("gill", [(.3, (.42, .36, .24)), (.7, (.62, .56, .40))], 14, .35, .2, .2, "noise", .35), 2)
for k in (-1, 0, 1):
    P = [(1.56, .035*k, .05), (1.95, .16*k, .10), (2.40, .36*k, .10), (2.95, .66*k, .02)]; tube("tail", P, [.032, .022, .013, .004], leg)
    for t in np.linspace(.05, .92, 26):
        i = min(2, int(t * 3)); u = t * 3 - i; p = Vector(P[i]).lerp(Vector(P[i+1]), u)
        for q in (-1, 1): tube("hair", [p, p + Vector((.07, .055 * q, .0)) * (1.1 - t * .6)], [.004, .001], leg, 4)
stone = mat("stone", [(.25, (.022, .030, .028)), (.55, (.060, .070, .055)), (.80, (.13, .135, .11))], 3.4, .85, 0, 1.0); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=90, y_segments=90, size=5)
from mathutils import noise
for v in bm.verts: v.co.z = -.36 + noise.fractal(v.co * .8, 1, 2, 6) * .13
me = bpy.data.meshes.new("stone"); bm.to_mesh(me); bm.free(); me.materials.append(stone); s.collection.objects.link(bpy.data.objects.new("stone", me))
for p in me.polygons: p.use_smooth = True
shoot(s, "ninfa", (-1.9, -4.0, 3.5), (.42, 0, -.02), 44, [((-3, -1.5, 3.6), 260, 1.4, WARM), ((3.2, 2.6, 2.4), 260, 1.6, COOL)])

# ---- leaf litter ---------------------------------------------------------------------------------
s = reset(); browns = [mat(f"leaf{i}", [(.2, tuple(c * .45 for c in col)), (.6, col), (.85, tuple(min(1, c * 1.5) for c in col))], 3.2, .75, .0, .6) for i, col in enumerate([(.28, .13, .045), (.40, .22, .07), (.17, .085, .04), (.33, .26, .08), (.22, .20, .07)])]
def leaf(L, W, m, lobes):
    V, F = [], []; nu, nv = 40, 10; curl, bend = rng.uniform(-.5, .9), rng.uniform(.1, .7)
    for i in range(nu + 1):
        t = i / nu; half = W * math.sin(math.pi * t ** .82) ** .9 * (1 + .10 * lobes * math.sin(t * 40))
        for j in range(-nv, nv + 1): k = j / nv; vein = .018 * abs(math.sin((t * 14 - abs(k) * 2.4) * math.pi)) ** 6; V.append((L * (t - .5), half * k, curl * (half * k) ** 2 * 1.6 + bend * (t - .5) ** 2 * L * .5 + (.05 * (1 - min(1, abs(k) * 9))) * -.35 + vein))
    w = 2 * nv + 1; F = [(i*w+j, i*w+j+1, (i+1)*w+j+1, (i+1)*w+j) for i in range(nu) for j in range(w - 1)]; o = add("leaf", V, F, m, 1); q = o.modifiers.new("t", "SOLIDIFY"); q.thickness = .008; tube_ = tube("stem", [(-L*.5, 0, bend * .125 * L), (-L*.62, .02, bend * .2 * L), (-L*.76, .06, bend * .24 * L)], [.022, .016, .012], m); tube_.parent = o; return o
for i in range(120):
    r_, a_ = 2.5 * math.sqrt(rng.random()), rng.uniform(0, 6.28); o = leaf(rng.uniform(1.0, 1.7), rng.uniform(.26, .46), browns[rng.integers(5)], rng.integers(0, 2)); o.location = (r_ * math.cos(a_) * 1.35, r_ * math.sin(a_), -.45 + i * .008 + rng.uniform(0, .05)); o.rotation_euler = (rng.normal(0, .26), rng.normal(0, .26), rng.uniform(0, 6.28))
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60, y_segments=60, size=6); me = bpy.data.meshes.new("mud"); bm.to_mesh(me); bm.free(); me.materials.append(mat("mud", [(.3, (.012, .010, .008)), (.7, (.035, .027, .018))], 3, .8, 0, .8)); o = bpy.data.objects.new("mud", me); o.location.z = -.55; s.collection.objects.link(o)
shoot(s, "hojarasca", (0, -3.9, 4.2), (0, .05, -.1), 50, [((-3, -1, 3.6), 300, 1.2, WARM), ((3, 3, 2.6), 240, 1.8, COOL)])
