"""
Builds the NEMESIS character (run: python3 build-character.py <mpfb.glb> <out.glb> [preview_dir]).

Source: mpfb.glb from met4citizen/TalkingHead, made with MPFB / MakeHuman, CC0.
Kept: the head with its 66 facial morphs, hands, eyes, teeth, hair, skeleton.
Replaced: the casual clothes, by an original sealed suit modelled here.

The suit stores in COLOR_0 what the hologram shader needs:
  R  signed distance to the closest plate outline (0.5 = outline, >0.5 inside, 1 unit = 8 cm)
  G  plate id / 8       B  1 = suit, 0 = skin
"""
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SRC, OUT = sys.argv[1], sys.argv[2]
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

# ---- 1. closed volume from clothes + limbs + neck ------------------------------------
src = [dup(clothes, "v_clothes"), dup(human, "v_body")]
for o in src:
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if o.name == "v_body":  # drop the head: only neck, arms and feet feed the suit
        cut = B["Head"].z - 0.012
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > cut and abs(v.co.x) < .2], context="VERTS")
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(o.data); bm.free()
weights_src = [dup(clothes, "w_clothes"), dup(human, "w_body")]
def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    objs[0].name = name; return objs[0]
wsrc = join(weights_src, "w_src")
suit = join(src, "Suit")
for m in list(suit.modifiers): suit.modifiers.remove(m)
# hands stay out: the original hands (as gloves) are better than remeshed fingers
bm = bmesh.new(); bm.from_mesh(suit.data)
def side_bone(n, x): return B[("Left" if x > 0 else "Right") + n]
def arm_t(p, a="ForeArm", b="Hand"):
    A, C = side_bone(a, p.x), side_bone(b, p.x); d = C - A
    return (p - A).dot(d) / d.length_squared
bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .33 and arm_t(v.co) > 1.02], context="VERTS")
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
bm.to_mesh(suit.data); bm.free()
activate(suit)
suit.data.materials.clear()
def mod(o, t, **k):
    m = o.modifiers.new(t, t)
    for a, v in k.items(): setattr(m, a, v)
    activate(o); bpy.ops.object.modifier_apply(modifier=m.name)
mod(suit, "REMESH", mode="VOXEL", voxel_size=.0062, adaptivity=0)
# melt hems, pockets, toes: strong volume-preserving smoothing, stronger on the shirt hem and the feet
vg = suit.vertex_groups.new(name="melt")
for v in suit.data.vertices:
    z = v.co.z; w = .55
    if .84 < z < 1.12 and abs(v.co.x) < .25: w = 1
    if z < .16: w = 1
    if z > 1.36 and abs(v.co.x) < .12: w = .4
    vg.add([v.index], w, "REPLACE")
mod(suit, "LAPLACIANSMOOTH", iterations=14, lambda_factor=1.6, lambda_border=0, vertex_group="melt", use_volume_preserve=True)
mod(suit, "SMOOTH", factor=.5, iterations=10, vertex_group="melt")
mod(suit, "REMESH", mode="VOXEL", voxel_size=.0088, adaptivity=0)
mod(suit, "SMOOTH", factor=.5, iterations=5)
me = suit.data
print("suit verts", len(me.vertices))
def reshape(v):
    """athletic proportions: narrower waist, slimmer limbs, longer boots"""
    g = lambda c, w: math.exp(-((v.z - c) / w) ** 2)
    out = Vector(v)
    if abs(v.x) < .22 or v.z < .95:
        if v.z > .8:
            k = 1 - .13 * g(1.04, .085) - .07 * g(.92, .08)
            out.x *= k; out.y = -.02 + (v.y + .02) * (1 - .10 * g(1.02, .10) - .06 * g(.9, .09))
        elif v.z > .09:
            A, C = (side_bone("UpLeg", v.x), side_bone("Leg", v.x)) if v.z > B["LeftLeg"].z else (side_bone("Leg", v.x), side_bone("Foot", v.x))
            t = (v.z - A.z) / (C.z - A.z); q = A.lerp(C, t); f = .88 * min(1, 1) + .09 * max(0, (v.z - .70) / .10)
            out.x = q.x + (v.x - q.x) * f; out.y = q.y + (v.y - q.y) * f
    elif abs(v.x) > .23:
        t = arm_t(v, "Arm", "ForeArm")
        A, C = (side_bone("Arm", v.x), side_bone("ForeArm", v.x)) if t < 1 else (side_bone("ForeArm", v.x), side_bone("Hand", v.x))
        if t >= 1: t = arm_t(v)
        q = A.lerp(C, t); out = q + (v - q) * (1 - .17 * min(1, max(0, (abs(v.x) - .20) / .06)))
    # shoulders: a slimmer deltoid that falls instead of a pad
    J = B[("Left" if v.x > 0 else "Right") + "Arm"]; w = min(1, max(0, (abs(v.x) - .095) / .07)) * min(1, max(0, (v.z - 1.27) / .06))
    if w > 0: out = out.lerp(J + (out - J) * .80 + Vector((0, 0, -.006)), w * w * (3 - 2 * w))
    return out
for v in me.vertices:
    v.co = reshape(v.co)
    if 1.13 < v.co.z < 1.40 and abs(v.co.x) < .19:   # rigid, flat breastplate
        lim = -.068 - .020 * math.exp(-((v.co.z - 1.30) / .09) ** 2) + .9 * max(0, abs(v.co.x) - .06) ** 1.6
        k = min(1, (v.co.z - 1.13) / .03) * min(1, (1.40 - v.co.z) / .10)
        if v.co.y < lim: v.co.y += (lim - v.co.y) * .0 * k
me.update()
bm = bmesh.new(); bm.from_mesh(me)   # the neck of the suit ends inside the collar
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 1.488), plane_no=(0, -.25, 1), clear_outer=True)
for v in bm.verts:
    if v.co.z > 1.40 and abs(v.co.x) < .10:
        d = Vector((v.co.x, v.co.y - B["Neck"].y, 0)); v.co += d.normalized() * .0042 * min(1, (v.co.z - 1.40) / .03)
bm.to_mesh(me); bm.free(); me.update()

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
S = np.where(ax < .12, np.minimum(S, 1.418 - z + .30 * np.maximum(0, ax - .045)), S)            # the neck is core
hipline = .905 + .42 * ax + .9 * np.maximum(0, ax - .08) ** 2
S = np.where((z < 1.0) & (ax < .2), np.minimum(S, np.abs(z - hipline) - .0042), S)
P.append((2, 0, np.where((z > .86) & (ax < .225), S, -1)))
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
isarm = (ax > .20) & (z > .75)
t1 = np.clip(arm_p[:, 0], 0, 1); t2 = np.clip(arm_p[:, 1], 0, 1); low = arm_p[:, 0] > 1
strip = np.where(low, wrap(aF - (.9 - 1.9 * t2)), wrap(aU - (2.2 - 1.3 * t1)))
P.append((1, 0, np.where(isarm, np.minimum((strip - .48 - .30 * np.sin(np.where(low, t2, t1) * math.pi)) * .040, np.abs(arm_p[:, 1] - .955) * FA - .006), -1)))
knee, foot, hip = B["LeftLeg"], B["LeftFoot"], B["LeftUpLeg"]
leg = (z < .90) & (ax < .3); aT, aS = around("UpLeg", "Leg", sd_), around("Leg", "Foot", sd_)
tk = np.clip((hip.z - z) / (hip.z - knee.z), 0, 1); ts = np.clip((knee.z - z) / (knee.z - foot.z), 0, 1); shin = z < knee.z
strip = np.where(shin, wrap(aS - (.9 + 1.5 * ts)), wrap(aT - (2.1 - 1.2 * tk)))
P.append((3, 0, np.where(leg & (z < hipline), np.minimum(np.minimum((strip - .52 - .36 * np.sin(np.where(shin, ts, tk) * math.pi)) * .062, np.abs(z - foot.z - .045 - .10 * y) - .004), np.abs(z - hipline) - .0042), -1)))
sd = np.full(len(co), -1.0); pid = np.zeros(len(co)); push = np.zeros(len(co))
for i, h, d in P:
    take = d > sd; sd[take] = d[take]; pid[take] = i
    t = np.clip((d + .005) / .012, 0, 1); push = np.maximum(push, .0011 * t * t * (3 - 2 * t))   # a millimetre: a second skin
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
    y_ = y_ + soft((z_ - 1.585) / .075) * .030 * soft((y_ + .07) / .10) + crown * .004; z_ = z_ - .007 * soft((z_ - 1.70) / .07) * soft((y_ + .13) / .08); ax_ = ax_ * (1 + .045 * crown)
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
