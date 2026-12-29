"""
Builds the NEMESIS character (run: python3 build-character.py <mpfb.glb> <out.glb> [preview_dir], with MPFB_DATA pointing at mpfb2/src/mpfb/data).

Source: mpfb.glb from met4citizen/TalkingHead, made with MPFB / MakeHuman, CC0.
Kept: the head with its 66 facial morphs, hands, eyes, teeth, hair, skeleton.
Replaced: the casual clothes, by an original sealed suit modelled here over the full anatomy (anatomy.py).

The suit stores in COLOR_0 what the hologram shader needs:
  R  signed distance to the closest plate outline (0.5 = outline, >0.5 inside, 1 unit = 8 cm)
  G  plate id / 8       B  1 = suit, 0 = skin
"""
import bpy, bmesh, sys, math, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import anatomy

SRC, OUT = sys.argv[1], sys.argv[2]
MH = os.environ["MPFB_DATA"]  # git clone https://github.com/makehumancommunity/mpfb2 (assets CC0)
PREV = sys.argv[3] if len(sys.argv) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
D = bpy.data.objects
for o in list(D):
    if o.name.startswith("Icosphere"): D.remove(o)
arm = next(o for o in D if o.type == "ARMATURE")
human = D["Human"]; clothes = D["Human.female_casualsuit01"]
print("scale", arm.scale[:], human.matrix_world.translation[:])
B = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}
for n in ("Head","Neck","LeftArm","LeftForeArm","LeftHand","LeftLeg","LeftFoot","Hips","Spine2"): print(n, [round(v,3) for v in B[n]])

def activate(o):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o

def dup(o, name):
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.scene.collection.objects.link(c)
    c.animation_data_clear()
    if c.data.shape_keys: c.shape_key_clear()
    return c

# ---- 1. the body: real anatomy (see anatomy.py) --------------------------------------
weights_src = [dup(clothes, "w_clothes"), dup(human, "w_body")]
def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    objs[0].name = name; return objs[0]
wsrc = join(weights_src, "w_src")
def side_bone(n, x): return B[("Left" if x > 0 else "Right") + n]
def arm_t(p, a="ForeArm", b="Hand"):
    A, C = side_bone(a, p.x), side_bone(b, p.x); d = C - A
    return (p - A).dot(d) / d.length_squared
def mod(o, t, **k):
    m = o.modifiers.new(t, t)
    for a, v in k.items(): setattr(m, a, v)
    activate(o); bpy.ops.object.modifier_apply(modifier=m.name)
hv = np.array([(human.matrix_world @ v.co)[:] for v in human.data.vertices]); huv = np.zeros((len(hv), 2))
for lp in human.data.loops: huv[lp.vertex_index] = human.data.uv_layers[0].data[lp.index].uv
verts, quads, report = anatomy.build(MH, hv, huv); print("anatomy", report, "neck", [(round(z0, 2), round(float(np.abs(verts[(np.abs(verts[:, 2] - z0) < .008) & (np.abs(verts[:, 0]) < .2), 0]).max()), 3)) for z0 in (1.42, 1.44, 1.46, 1.48, 1.5, 1.52)])
me = bpy.data.meshes.new("Suit"); me.from_pydata(verts.tolist(), [], quads); suit = bpy.data.objects.new("Suit", me); bpy.context.scene.collection.objects.link(suit)
bm = bmesh.new(); bm.from_mesh(me)
# hands and head stay out: the originals keep their fingers and their expressions
bmesh.ops.delete(bm, geom=[v for v in bm.verts if (abs(v.co.x) > .33 and arm_t(v.co) > 1.03) or (v.co.z > 1.57 and abs(v.co.x) < .2)], context="VERTS")
def relax(where, n):
    """a second skin: what a suit would hide is smoothed, with a soft edge"""
    vs = [(v, where(v.co)) for v in bm.verts]; vs = [(v, k) for v, k in vs if k > 0 and not v.is_boundary]
    for _ in range(n):
        new = [(v, v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), .5 * k)) for v, k in vs]
        for v, c in new: v.co = c
ball = lambda c, x0, y0, z0, r: max(0, min(1, 1.6 * (1 - Vector((abs(c.x) - x0, c.y - y0, c.z - z0)).length / r)))
tip = min((v for v in bm.verts if 1.15 < v.co.z < 1.35 and .04 < v.co.x < .14), key=lambda v: v.co.y).co.copy(); print("tip", tip[:])
relax(lambda c: 1.0, 1)
relax(lambda c: ball(c, tip.x, tip.y, tip.z, .040), 160)                        # chest
relax(lambda c: ball(c, 0, -.12, 1.03, .050), 90)                              # navel
relax(lambda c: max(0, min(1, 1.5 * (1 - math.hypot(c.x / .075, (c.z - .845) / .085)))), 34)   # groin and the fold behind
relax(lambda c: max(0, min(1, 1.5 * (1 - math.hypot((abs(c.x) - .150) / .06, (c.z - .955) / .09)))), 22)   # the step of the hip bone
for sgn in (1, -1):                                                            # toes into a boot: the skin goes to the hull of the foot
    fv = [v for v in bm.verts if v.co.z < .11 and v.co.x * sgn > 0 and v.co.y < -.02]
    hull = bmesh.new()
    for v in fv: hull.verts.new(v.co)
    bmesh.ops.convex_hull(hull, input=hull.verts[:]); tree = BVHTree.FromBMesh(hull)
    for v in fv:
        k = max(0, min(1, (-.03 - v.co.y) / .05)) * max(0, min(1, (.10 - v.co.z) / .03)); hit, n_, _i, _d = tree.find_nearest(v.co)
        if hit: v.co = v.co.lerp(hit, k)
    hull.free()
relax(lambda c: max(0, min(1, (.10 - c.z) / .03)) * max(0, min(1, (-.04 - c.y) / .04)), 14)
for v in bm.verts:
    if v.co.z < .022: v.co.z = .002 + v.co.z * .25                              # a flat sole
    k = max(0, 1 - abs(v.co.z - 1.055) / .11); k = k * k * (3 - 2 * k)
    if abs(v.co.x) < .2: v.co.x *= 1 - .075 * k                                 # a waist, not a corset
bm.to_mesh(me); bm.free()
mod(suit, "SUBSURF", levels=1, subdivision_type="CATMULL_CLARK")
bm = bmesh.new(); bm.from_mesh(suit.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.to_mesh(suit.data); bm.free()
mod(suit, "REMESH", mode="VOXEL", voxel_size=.0070, adaptivity=0)                # an even skin: every plate line gets the same detail
me = suit.data
bm = bmesh.new(); bm.from_mesh(me)
relax(lambda c: 1.0, 3)
relax(lambda c: ball(c, tip.x, tip.y, tip.z, .034), 40)
relax(lambda c: ball(c, 0, -.12, 1.03, .040), 40)
relax(lambda c: max(0, min(1, (.09 - c.z) / .03)) * max(0, min(1, (-.05 - c.y) / .04)), 40)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .33 and arm_t(v.co) > 1.02], context="VERTS")
# the neck of the suit ends under the jaw
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 1.524), plane_no=(0, -.25, 1), clear_outer=True)
for v in bm.verts:
    if v.co.z > 1.47 and abs(v.co.x) < .10:
        d = Vector((v.co.x, v.co.y - B["Neck"].y, 0)); v.co += d.normalized() * .0032 * min(1, (v.co.z - 1.47) / .03)
bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(me); bm.free(); me.update(); print("suit verts", len(me.vertices), "top", max(v.co.z for v in me.vertices))

# ---- 2. plates: a signed distance per vertex, then relief ------------------------------
co = np.array([v.co[:] for v in me.vertices]); no = np.array([v.normal[:] for v in me.vertices])
x, y, z = co.T; ax = np.abs(x)
def line(px, pz, qx, qz):
    """signed distance (front view, mirrored) to the line p->q; positive on its left."""
    dx, dz = qx - px, qz - pz; L = math.hypot(dx, dz)
    return ((ax - px) * -dz + (z - pz) * dx) / L
I = lambda *a: np.minimum.reduce(a)
front = no[:, 1] < .25
P = []
neckz, shz = B["Neck"].z, B["LeftArm"].z
arm_p = np.array([[arm_t(Vector(c), "Arm", "ForeArm"), arm_t(Vector(c))] for c in co])
UA = (B["LeftForeArm"] - B["LeftArm"]).length; FA = (B["LeftHand"] - B["LeftForeArm"]).length
torso = ax < .19
def ang(cx_, cy_): return np.abs(np.arctan2(x - cx_, -(y - cy_)))          # 0 = front, pi = back
ta = np.abs(np.arctan2(ax, -(y + .01)))
sm = lambda d: np.clip(d, 0, 1) ** 2 * (3 - 2 * np.clip(d, 0, 1))
# SHELL (positive) and CORE (negative): one skin of translucent shell that opens along the muscles and lets the core be seen
fr = y < .02
width = np.where(fr, .014 + .050 * sm((z - 1.27) / .15) + .020 * sm((1.08 - z) / .14), .010 + .006 * np.abs(np.sin(z * 62)) + .03 * sm((z - 1.36) / .08))
S = ax - width
for k in range(3):                                                   # three gill-like cuts under the ribs
    zc = 1.176 - .036 * k - .50 * (ax - .02) + 1.6 * np.maximum(0, ax - .02) ** 2
    h = .0085 * np.sin(np.clip((ax - .035) / (.120 - .012 * k), 0, 1) * math.pi)
    S = np.where(fr & (z > .95), np.minimum(S, np.abs(z - zc) * .9 - h), S)
flank = np.sqrt(((ax - .150) / .054) ** 2 + ((z - 1.055) / .125) ** 2 + (y / .075) ** 2 * .6)
S = np.where((z > .9) & (ax < .2), np.minimum(S, (flank - 1) * .036), S)                       # the waist
S = np.minimum(S, 1.462 - z + .30 * np.maximum(0, ax - .045) + 1.7 * np.maximum(0, ax - .080))            # the neck is core
hipline = .905 + .42 * ax + .9 * np.maximum(0, ax - .08) ** 2
S = np.where((z < 1.0) & (ax < .2), np.minimum(S, np.abs(z - hipline) - .0042), S)
P.append((2, 0, np.where((z > .86) & (ax < .24), S, -1)))
def around(a, b, side):
    """angle around a limb: 0 = front, positive to the outside"""
    out = np.zeros(len(co))
    for sgn in (1, -1):
        m_ = np.sign(x) == sgn; A, C = B[side(sgn) + a], B[side(sgn) + b]; d_ = np.array((C - A).normalized()); q_ = co[m_] - np.array(A); q_ = q_ - (q_ @ d_)[:, None] * d_
        f_ = np.array((0, -1, 0.)); f_ = f_ - d_ * (f_ @ d_); f_ /= np.linalg.norm(f_); o_ = np.cross(d_, f_) * (-sgn); out[m_] = np.arctan2(q_ @ o_, q_ @ f_)
    return out
sd_ = lambda sg_: "Left" if sg_ > 0 else "Right"
wrap = lambda a: np.abs((a + math.pi) % (2 * math.pi) - math.pi)
aU, aF = around("Arm", "ForeArm", sd_), around("ForeArm", "Hand", sd_)
def off(a, b):
    """distance to the axis of a bone"""
    out = np.zeros(len(co))
    for sgn in (1, -1):
        m_ = np.sign(x) == sgn; A, C = np.array(B[("Left" if sgn > 0 else "Right") + a]), np.array(B[("Left" if sgn > 0 else "Right") + b]); u = (C - A) / np.linalg.norm(C - A); q_ = co[m_] - A; out[m_] = np.linalg.norm(q_ - np.clip(q_ @ u, 0, np.linalg.norm(C - A))[:, None] * u, axis=1)
    return out
def near(a): return np.minimum(np.linalg.norm(co - np.array(B["Left" + a]), axis=1), np.linalg.norm(co - np.array(B["Right" + a]), axis=1))
isarm = (ax > .20) & (z > .75) & (np.minimum(off("Arm", "ForeArm"), off("ForeArm", "Hand")) < .085)
t1 = np.clip(arm_p[:, 0], 0, 1); t2 = np.clip(arm_p[:, 1], 0, 1); low = arm_p[:, 0] > 1
strip = np.where(low, wrap(aF - (.9 - 1.9 * t2)), wrap(aU - (2.2 - 1.3 * t1)))
P.append((1, 0, np.where(isarm, np.minimum((strip - .48 - .30 * np.sin(np.where(low, t2, t1) * math.pi)) * .040, np.abs(arm_p[:, 1] - .955) * FA - .006), -1)))
knee, foot, hip = B["LeftLeg"], B["LeftFoot"], B["LeftUpLeg"]
leg = (z < .90) & (ax < .3); aT, aS = around("UpLeg", "Leg", sd_), around("Leg", "Foot", sd_)
tk = np.clip((hip.z - z) / (hip.z - knee.z), 0, 1); ts = np.clip((knee.z - z) / (knee.z - foot.z), 0, 1); shin = z < knee.z
strip = np.where(shin, wrap(aS - (.9 + 1.5 * ts)), wrap(aT - (2.1 - 1.2 * tk)))
P.append((3, 0, np.where(leg & (z < hipline), np.minimum(np.minimum((strip - .52 - .36 * np.sin(np.where(shin, ts, tk) * math.pi)) * .062, np.abs(z - foot.z - .045 - .10 * y) - .004), np.abs(z - hipline) - .0042), -1)))
seam = np.minimum.reduce([np.abs(near("Arm") - .092) - .0030, np.abs(near("ForeArm") - .056) - .0026, np.abs(near("Leg") - .074) - .0030])   # shoulder, elbow and knee turn on their own rings
sd = np.full(len(co), -1.0); pid = np.zeros(len(co)); push = np.zeros(len(co))
for i, h, d in P:
    take = d > sd; sd[take] = d[take]; pid[take] = i
    t = np.clip((d + .005) / .012, 0, 1); push = np.maximum(push, .0011 * t * t * (3 - 2 * t))   # a millimetre: a second skin
sd = np.minimum(sd, seam); push = np.minimum(push, .0011 * sm((seam + .005) / .012))
new = co + no * push[:, None]
me.vertices.foreach_set("co", new.ravel()); me.update()

# ---- 3. modelled pieces: high collar and shoulder guards --------------------------------
extra = []
def grid_mesh(name, pts, close_u, ids, sds):
    """pts[v][u] -> surface with thickness; sds[v][u] -> plate distance."""
    nv, nu = len(pts), len(pts[0]); verts = [p for r in pts for p in r]
    faces = [(v*nu+u, v*nu+(u+1) % nu, (v+1)*nu+(u+1) % nu, (v+1)*nu+u) for v in range(nv-1) for u in range(nu if close_u else nu-1)]
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    a = m.attributes.new("sd", "FLOAT", "POINT"); a.data.foreach_set("value", [s for r in sds for s in r])
    a = m.attributes.new("pid", "FLOAT", "POINT"); a.data.foreach_set("value", [float(ids)] * len(verts))
    return o
cy = (B["Neck"].y + B["Head"].y) / 2
for o in extra:
    mod(o, "SOLIDIFY", thickness=.0035, offset=0, use_rim=True)
    # consistent outward normals
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()

a = me.attributes.new("sd", "FLOAT", "POINT"); a.data.foreach_set("value", sd)
a = me.attributes.new("pid", "FLOAT", "POINT"); a.data.foreach_set("value", pid)

# ---- 4. weights --------------------------------------------------------------------------
suit.vertex_groups.clear()
for m in list(wsrc.modifiers): wsrc.modifiers.remove(m)
def rigid(o, w):
    o.vertex_groups.clear()
    for n, k in w: o.vertex_groups.new(name=n).add(list(range(len(o.data.vertices))), k, "REPLACE")
for vg_ in wsrc.vertex_groups: suit.vertex_groups.new(name=vg_.name)
m = suit.modifiers.new("dt", "DATA_TRANSFER"); m.object = wsrc; m.use_vert_data = True; m.data_types_verts = {"VGROUP_WEIGHTS"}
m.vert_mapping = "POLYINTERP_NEAREST"; m.layers_vgroup_select_src = "ALL"; m.layers_vgroup_select_dst = "NAME"
activate(suit); bpy.ops.object.modifier_apply(modifier="dt")
activate(suit); bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
bpy.ops.object.vertex_group_smooth(group_select_mode="ALL", factor=.5, repeat=4)
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode="OBJECT")
suit = join([suit] + extra, "Suit")

# ---- 5. head / hands split: only the head keeps morphs ---------------------------------------
def keep(o, pred):
    activate(o); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not pred(v.co)], context="VERTS"); bm.to_mesh(o.data); bm.free()
hands = dup(human, "Hands")
keep(hands, lambda p: abs(p.x) > .33 and arm_t(p) > .84)
keep(human, lambda p: abs(p.x) < .2 and p.z > 1.445 and not (p.z < 1.50 and math.hypot(p.x, p.y - cy) > .075))
human.name = "Head"
bpy.data.objects.remove(wsrc); bpy.data.objects.remove(clothes)
for o, n in (("Human.high-poly","Eyes"),("Human.mindfront_eyebrows_02","Brows"),("Human.mindfront_eyelashes_02","Lashes"),("Human.ponytail01","Hair"),("Human.teeth_base","Teeth"),("Human.tongue01","Tongue")): D[o].name = n
# ---- her own face: the same soft field moves skin, eyes, brows, lashes, teeth and every expression
def soft(d): d = np.clip(d, 0, 1); return d * d * (3 - 2 * d)
def fuller(co):
    """fuller lips, as a fixed offset of the closed mouth: evaluated on an open one it would split the upper lip"""
    x_, y_, z_ = co.T; lip = soft((.027 - np.abs(x_)) / .014) * np.exp(-((z_ - 1.583) / .0085) ** 2) * soft((-.140 - y_) / .008)
    return np.stack([0 * x_, -.0017 * lip, (z_ - 1.5830) * .30 * lip], 1)
def sculpt(co, brows=False):
    c = co.copy(); x_, y_, z_ = c.T; sg = np.sign(x_); ax_ = np.abs(x_); frontal = soft((-.02 - y_) / .06)
    de = np.hypot(ax_ - .0325, (z_ - 1.651) * 1.15); w = soft((.026 - de) / .016) * frontal                        # eyes, a tenth larger
    ax_ = ax_ + (ax_ - .0325) * .10 * w; z_ = z_ + (z_ - 1.651) * .13 * w
    ax_ = ax_ * (1 - .115 * soft((1.612 - z_) / .055) * soft((z_ - 1.505) / .03) * soft((-.005 - y_) / .05))          # jaw
    ax_ = ax_ + .0016 * np.exp(-((z_ - 1.622) / .013) ** 2 - ((ax_ - .050) / .014) ** 2) * frontal                     # cheekbones
    ax_ = ax_ * (1 - .17 * soft((.024 - ax_) / .012) * soft((-.146 - y_) / .008) * np.exp(-((z_ - 1.614) / .014) ** 2)) # nose
    y_ = y_ + .0016 * np.exp(-((z_ - 1.668) / .008) ** 2) * soft((.05 - ax_) / .03) * soft((-.135 - y_) / .01)         # a softer brow ridge
    crown = soft((z_ - 1.655) / .09)                                                                                     # the skull: longer at the back, a clean arc
    y_ = y_ + soft((z_ - 1.585) / .075) * .009 * soft((y_ + .07) / .10) + crown * .004; z_ = z_ + .010 * soft((z_ - 1.69) / .07) * soft((y_ + .06) / .10); ax_ = ax_ * (1 + .045 * crown)
    nk_ = soft((1.545 - z_) / .03); ax_ = ax_ * (1 - .07 * nk_)
    if brows: z_ = 1.6672 + (z_ - 1.6661) * .70 + .0022 * soft((ax_ - .022) / .025)
    return np.stack([sg * ax_, y_, z_], 1)
for n_ in ("Head", "Eyes", "Brows", "Lashes", "Teeth", "Tongue"):
    o = D[n_]
    layers = [k.data for k in o.data.shape_keys.key_blocks] if o.data.shape_keys else [o.data.vertices]
    first = np.empty(len(layers[0]) * 3); layers[0].foreach_get("co", first); extra_ = fuller(first.reshape(-1, 3)) if n_ == "Head" else 0
    for data in layers:
        buf = np.empty(len(data) * 3); data.foreach_get("co", buf); data.foreach_set("co", (sculpt(buf.reshape(-1, 3), n_ == "Brows") + extra_).ravel())
    if o.data.shape_keys: buf = np.empty(len(o.data.vertices) * 3); o.data.shape_keys.key_blocks[0].data.foreach_get("co", buf); o.data.vertices.foreach_set("co", buf)
    o.data.update()
bpy.data.objects.remove(D["Hair"])
# a bare skull shows its polygons: it gets a second level of detail, and only it
def finer(smooth, weld):
    b_ = bmesh.new(); b_.from_mesh(human.data)
    if weld: bmesh.ops.remove_doubles(b_, verts=b_.verts, dist=1e-5)
    bmesh.ops.subdivide_edges(b_, edges=[e for e in b_.edges if min(v.co.z for v in e.verts) > 1.672 and (max(v.co.z for v in e.verts) > 1.70 or e.verts[0].co.y > -.06)], cuts=1, smooth=smooth, use_grid_fill=True)
    b_.verts.ensure_lookup_table(); return b_
from mathutils.kdtree import KDTree
flat_, ref_, round_ = finer(0.0, False), finer(0.0, True), finer(0.6, True)      # rounded on a welded copy: the seams of the texture stay closed
for _ in range(5): bmesh.ops.smooth_vert(round_, verts=[v for v in round_.verts if v.co.z > 1.690 and not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
kd_ = KDTree(len(ref_.verts))
for i_, v in enumerate(ref_.verts): kd_.insert(v.co, i_)
kd_.balance()
keys_ = [flat_.verts.layers.shape[k] for k in flat_.verts.layers.shape.keys()]
for a_ in flat_.verts:
    if a_.co.z < 1.66: continue
    _c, i_, _d = kd_.find(a_.co); d_ = round_.verts[i_].co - ref_.verts[i_].co
    if d_.length > 1e-7:                                          # the expressions keep their own offsets over it
        for k_ in keys_: a_[k_] = a_[k_] + d_
        a_.co = a_.co + d_
bmesh.ops.triangulate(flat_, faces=[f_ for f_ in flat_.faces if len(f_.verts) > 4]); activate(human); flat_.to_mesh(human.data)
for b_ in (flat_, ref_, round_): b_.free()
for o in (suit, hands):
    c = o.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    n = len(o.data.vertices); buf = np.ones((n, 4))
    if "sd" in o.data.attributes:
        s = np.zeros(n); o.data.attributes["sd"].data.foreach_get("value", s); p = np.zeros(n); o.data.attributes["pid"].data.foreach_get("value", p)
        buf[:, 0] = np.clip(.5 + s / .08 * .5 * 1.0, 0, 1); buf[:, 1] = p / 8; buf[:, 2] = 1
    else: buf[:, 0] = 0.2; buf[:, 1] = 0; buf[:, 2] = 1
    c.data.foreach_set("color", buf.ravel())
    for a in ("sd", "pid", "melt"):
        if a in o.data.attributes: o.data.attributes.remove(o.data.attributes[a])
    o.data.color_attributes.active_color = c
def mat(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; return m
MATS = {k: mat("nemesis_" + k.lower()) for k in ("Head", "Suit", "Hands", "Eyes", "Brows", "Lashes", "Teeth", "Tongue")}
for k, m in MATS.items():
    o = D[k]; o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True; p.material_index = 0
    if not any(q.type == "ARMATURE" for q in o.modifiers):
        q = o.modifiers.new("arm", "ARMATURE"); q.object = arm
    o.parent = arm
    print(k, "tris", sum(len(p.vertices)-2 for p in o.data.polygons))
for m in (hands,):
    for uv in list(m.data.uv_layers): m.data.uv_layers.remove(uv)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animations=False, export_morph=True, export_morph_normal=True, export_skins=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_image_format="NONE", export_yup=True, export_apply=False, export_tangents=False)

if PREV:
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 14; s.render.resolution_x = 620; s.render.resolution_y = 900
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.25, .25, .28, 1)
    for o in D:
        if o.type == "MESH":
            m = o.data.materials[0]; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = .4
            if o.name == "Suit":
                a = m.node_tree.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Color"; r = m.node_tree.nodes.new("ShaderNodeSeparateColor"); g = m.node_tree.nodes.new("ShaderNodeMath"); g.operation = "GREATER_THAN"; g.inputs[1].default_value = .5
                x_ = m.node_tree.nodes.new("ShaderNodeMix"); x_.data_type = "RGBA"; x_.inputs[6].default_value = (.05, .06, .08, 1); x_.inputs[7].default_value = (.35, .45, .55, 1)
                L = m.node_tree.links; L.new(a.outputs[0], r.inputs[0]); L.new(r.outputs[0], g.inputs[0]); L.new(g.outputs[0], x_.inputs[0]); L.new(x_.outputs[2], b.inputs["Base Color"])
            elif o.name == "Hair": b.inputs["Base Color"].default_value = (.03, .025, .025, 1)
            elif o.name in ("Head",): b.inputs["Base Color"].default_value = (.8, .6, .5, 1)
    c = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", c); s.collection.objects.link(cam); s.camera = cam
    for loc, e in (((1.4, -2.2, 2.6), 160), ((-2, 1.5, 2.2), 130)):
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = .8; lo = bpy.data.objects.new("l", l); s.collection.objects.link(lo); lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    for n, az, h, d, lens in (("a", 0, .92, 4.2, 60), ("b", 40, .92, 4.2, 60), ("c", 205, .92, 4.2, 60), ("d", 22, 1.55, 1.5, 75)):
        r = math.radians(az); cam.location = (math.sin(r)*d, -math.cos(r)*d, h); cam.rotation_euler = (math.radians(90), 0, r); c.lens = lens
        s.render.filepath = f"{PREV}/{n}.png"; bpy.ops.render.render(write_still=True)
