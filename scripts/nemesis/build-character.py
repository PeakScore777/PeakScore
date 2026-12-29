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
    return out
for v in me.vertices:
    v.co = reshape(v.co)
    if 1.13 < v.co.z < 1.40 and abs(v.co.x) < .19:   # rigid, flat breastplate
        lim = -.068 - .020 * math.exp(-((v.co.z - 1.30) / .09) ** 2) + .9 * max(0, abs(v.co.x) - .06) ** 1.6
        k = min(1, (v.co.z - 1.13) / .03) * min(1, (1.40 - v.co.z) / .10)
        if v.co.y < lim: v.co.y += (lim - v.co.y) * .22 * k
me.update()
bm = bmesh.new(); bm.from_mesh(me)   # the neck of the suit ends inside the collar
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 1.488), plane_no=(0, -.25, 1), clear_outer=True)
for v in bm.verts:
    if v.co.z > 1.40 and abs(v.co.x) < .10:
        d = Vector((v.co.x, v.co.y - B["Neck"].y, 0)); v.co += d.normalized() * .0070 * min(1, (v.co.z - 1.40) / .03)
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
# breastplate: angular halves around a glowing channel, notched toward the sternum
P.append((1, .012, np.where(torso, I(ax - .014, line(.010, 1.150, .125, 1.215), line(.125, 1.215, .150, 1.33), 1.418 - z - ax * .42, .165 - ax, .025 - y), -1)))
# abdomen chevrons
for k, (a_, b_) in enumerate([(1.092, 1.136), (1.030, 1.072), (.968, 1.010)]):
    P.append((2, .005, np.where(torso & (y < .02), I(z - a_ + ax * .45, b_ - z - ax * .45, .078 - k * .010 - ax, .02 - y), -1)))
# flanks: a blade that sweeps from the ribs to the hip
P.append((3, .007, np.where((ax < .158) & (z > .9), I(ax - .092 - .10 * (z - 1.0), z - .982, 1.175 - z + (y - .02) * .6, .11 - np.abs(y - .015)), -1)))
# belt, higher at the back
P.append((4, .009, np.where(ax < .24, I(z - .905 + ax * .22, .944 - z + ax * .10), -1)))
# back
P.append((5, .010, np.where(torso & (y > .02), I(ax - .030, 1.40 - z - ax * .35, z - 1.12 - ax * .5, .155 - ax, y - .03), -1)))
P.append((6, .008, np.where(torso & (y > .02), I(.013 - ax, z - .965, 1.40 - z, y - .02), -1)))
isarm = (ax > .225) & (z > .75) & (arm_p[:, 0] < .97)
# gauntlet: pointed over the elbow
fw_ = np.clip((z - np.interp(arm_p[:, 1], [0, 1], [B["LeftForeArm"].z, B["LeftHand"].z])) / .035, -1, 1)
P.append((3, .006, np.where(isarm, I((arm_p[:, 0] - .60) * UA, (.84 - arm_p[:, 0]) * UA - .0), -1)))
P.append((1, .011, np.where((ax > .3) & (arm_p[:, 0] > 1.0), I((arm_p[:, 1] - .28 + .14 * fw_) * FA, (.94 - arm_p[:, 1]) * FA), -1)))
knee, foot, hip = B["LeftLeg"], B["LeftFoot"], B["LeftUpLeg"]
leg = (z < .88) & (ax < .3)
tk = np.clip((z - knee.z) / (hip.z - knee.z), 0, 1); th = np.abs(np.arctan2(ax - (knee.x + (hip.x - knee.x) * tk) - .0, -(y - (knee.y + (hip.y - knee.y) * tk))))
ts = np.clip((z - foot.z) / (knee.z - foot.z), 0, 1); sh = np.abs(np.arctan2(ax - (foot.x + (knee.x - foot.x) * ts), -(y - (foot.y + (knee.y - foot.y) * ts))))
outer = np.where(leg, ax - (knee.x + (hip.x - knee.x) * tk), 0)
# thigh: outer-front blade cut on the diagonal
P.append((2, .010, np.where(leg, I(.80 - z + outer * .9, z - knee.z - .115 + outer * .35, (1.75 - np.abs(np.arctan2(ax - (knee.x + (hip.x - knee.x) * tk) - .02, -(y - (knee.y + (hip.y - knee.y) * tk))) - .55)) * .065), -1)))
# knee
P.append((4, .011, np.where(leg, I(z - knee.z + .058 - .02 * np.cos(sh), knee.z + .062 - z - .02 * th, (1.25 - th) * .06), -1)))
# greave: pointed at the top, open at the calf
P.append((1, .012, np.where(leg, I(knee.z - .070 - z - .030 * sh, z - foot.z - .085, (2.45 - sh) * .05), -1)))
# boot
P.append((5, .012, np.where(leg, I(foot.z + .050 - z + (y + .02) * .15), -1)))
sd = np.full(len(co), -1.0); pid = np.zeros(len(co)); push = np.zeros(len(co))
for i, h, d in P:
    take = d > sd; sd[take] = d[take]; pid[take] = i
    t = np.clip((d + .005) / .012, 0, 1); push = np.maximum(push, .34 * h * t * t * (3 - 2 * t))   # a second skin, not armour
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
# collar: open at the throat, rising at the back and sides
nk = B["Neck"]; hd = B["Head"]
cx, cy = 0, (nk.y + hd.y) / 2
NU, NV = 72, 12
pts, sds = [], []
for j in range(NV):
    t = j / (NV-1); rp, rs = [], []
    for i in range(NU):
        q = i / (NU-1); a = math.radians(30 + 300 * q)               # 0 = front
        ca, sa = math.cos(a), math.sin(a); bk = (1 - ca) / 2
        rise = .036 + .046 * bk ** .8
        base = 1.392 + .036 * bk
        r = .071 + .020 * (1-t) ** 2 + .017 * t ** 2 * (.35 + bk)
        rp.append((cx + sa * r * .98, cy + .006 - ca * r * 1.04, base + rise * t))
        rs.append(min(min(q, 1-q) * 300/57.3 * r, (1-t) * rise, t * rise + .012))
    pts.append(rp); sds.append(rs)
collar = grid_mesh("collar", pts, False, 7, sds); extra.append(collar)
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
rigid(collar, [("Spine2", .62), ("Neck", .38)])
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
# ---- hair: long, parted on one side. Every lock is combed from the parting and falls by gravity on her own body.
import random
random.seed(7)
old = D["Hair"]; bpy.data.objects.remove(old)
tmp = bmesh.new()
for o in (human, suit): tmp.from_mesh(o.data)
bmesh.ops.triangulate(tmp, faces=tmp.faces); bvh = BVHTree.FromBMesh(tmp); tmp.free()
CEN = Vector((0, .008, 1.655)); PART = .022
def skull(d):
    h = bvh.ray_cast(CEN + d * .3, -d); return h[0] if h[0] else CEN + d * .1
def scalp(az, el): return Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
def hairline(a):
    r = min(1.6, abs(a) / 90); z_ = 1.7175 - .008 * r - .050 * r ** 2.4
    lo, hi = -.4, 1.4
    for _ in range(22):
        m_ = (lo + hi) / 2
        if skull(scalp(math.radians(a), m_)).z < z_: lo = m_
        else: hi = m_
    return hi
def clear(p, lift):
    """keeps a point outside the head, the neck and the suit, and off the face"""
    for _ in range(2):
        q, n, _i, dist = bvh.find_nearest(p)
        if q is None: break
        sd_ = (p - q).dot(n)
        if abs(sd_) < .06 and sd_ < lift: p = p + n * (lift - sd_)
        elif sd_ < 0 and dist < .09: p = q + n * lift
    if p.y < -.040 and 1.535 < p.z < 1.712:
        edge_ = .066 + .010 * min(1, max(0, (1.70 - p.z) / .06)) - .014 * min(1, max(0, (1.60 - p.z) / .06))
        if abs(p.x) < edge_: p.x = math.copysign(edge_, p.x if abs(p.x) > .02 else p.x - PART)
    return p
hv, hf, hc, huv, hn = [], [], [], [], []
SEG = 13
def strand(root_d, lift, width, thick, length, glow, curl):
    p = skull(root_d) + root_d * .0030; side = 1 if p.x > PART else -1
    n = root_d; back = min(1, max(0, (root_d.y + .15) / .75)); comb = Vector((side * (1 - .82 * back) * min(1, .55 + abs(p.x - PART) * 9), .22 + 1.1 * back, .06 if p.y < -.03 else -.05 - .3 * back))
    dirv = (comb - n * comb.dot(n)).normalized(); path = [p.copy()]; step = length / SEG; ph = random.uniform(0, 6.28)
    vel = dirv
    for k in range(SEG):
        g = min(1, .36 + k * .17)
        vel = (vel * (1 - g * .52) + Vector((side * .015 * (1 - back), .06 if p.z > 1.60 else 0, -1)) * g * .52).normalized()
        q = p + vel * step
        w = k / SEG
        q += Vector((math.sin(ph + w * 9) * curl, math.cos(ph * 1.7 + w * 8) * curl, 0)) * w
        q = clear(q, max(.0035, lift * min(1, .5 + k * .25))); vel = (q - p).normalized() if (q - p).length > 1e-5 else vel; p = q; path.append(p.copy())
    for _ in range(2): path = [path[0]] + [(path[i-1] + path[i] * 2 + path[i+1]) / 4 for i in range(1, len(path)-1)] + [path[-1]]
    m = len(path); base = len(hv); rid = random.random()
    for k, q in enumerate(path):
        t = k / (m-1); T = (path[min(m-1, k+1)] - path[max(0, k-1)]).normalized()
        nq, nn, _i, _d = bvh.find_nearest(q); O = nn if nn and k < 6 else (Vector((q.x, q.y - .005, .03))).normalized(); S = T.cross(O)
        S = S.normalized() if S.length > 1e-4 else Vector((0, 1, 0)); O = S.cross(T).normalized()
        if O.dot(q - Vector((0, 0, q.z))) < 0: O = -O
        w = width * min(1, .8 + t * 3) * (1 - .72 * max(0, (t - .5) / .5) ** 1.4)
        for e_ in (-1, 1): hv.append(tuple(q + S * e_ * w - O * thick * .6)); hn.append(tuple((O + S * e_ * .55).normalized())); hc.append((t, rid, 1.0 if glow else 0.0, 1)); huv.append((.5 + .5 * e_, t))
    for k in range(m-1): hf.append((base+k*2, base+k*2+1, base+k*2+3, base+k*2+2))
def roots(n):
    """points spread over the scalp, denser along the hairline and the parting where the skin could show"""
    out = []
    for i in range(n):
        az = -180 + 360 * ((i * .6180339887) % 1); u_ = (i + .5) / n
        lo_e = hairline(az) if abs(az) < 118 else -.18
        out.append(scalp(math.radians(az), lo_e + (1.50 - lo_e) * u_ ** 1.25))
    return out
def parting(n):
    """the two rows of roots that close the parting, and the seam at the back of the head"""
    out = []
    for i in range(n):
        el_ = hairline(12) + (2.35 - hairline(12)) * i / (n-1)
        for sx in (random.uniform(-.007, 0), random.uniform(0, .007)):
            d = Vector((PART / .1 * .92, -math.cos(el_), math.sin(el_))).normalized(); q = skull(d); d2 = (q + Vector((sx, 0, 0)) - CEN).normalized(); out.append(d2)
    return out
for d in parting(150): strand(d, .0062 * random.uniform(.7, 1.4), .0048 * random.uniform(.7, 1.3), .0016, .42 * random.uniform(.85, 1.1), False, .003)
for count, lift, wd, th, L in ((420, .0035, .0130, .0012, .41), (360, .0070, .0110, .0012, .43), (260, .0105, .0085, .0012, .45), (240, .0135, .0045, .0010, .46), (160, .0160, .0018, .0008, .47)):
    for d in roots(count): strand(d, lift * random.uniform(.8, 1.25), wd * random.uniform(.75, 1.2), th, L * random.uniform(.82, 1.12) * (1 if d.y > -.2 else .92), False, .004)
for i in range(260):   # short fine hair along the hairline: no edge
    a = -112 + 224 * (i + .5) / 260 + random.uniform(-1, 1); strand(scalp(math.radians(a), hairline(a) - random.uniform(0, .035)), .0032, .0030, .0004, .40 * random.uniform(.7, 1.1), False, .002)
for d in roots(56): strand(d, .0165, .0009, .0004, .47 * random.uniform(.8, 1.1), True, .007)
hm = bpy.data.meshes.new("Hair"); hm.from_pydata(hv, [], hf); hair = bpy.data.objects.new("Hair", hm); bpy.context.scene.collection.objects.link(hair)
uvl = hm.uv_layers.new(name="UVMap")
for l in hm.loops: uvl.data[l.index].uv = huv[l.vertex_index]
ca_ = hm.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); ca_.data.foreach_set("color", np.array(hc).ravel()); hm.color_attributes.active_color = ca_
# the top moves with the head, the ends stay on the shoulders
gH, gN, gS = (hair.vertex_groups.new(name=n) for n in ("Head", "Neck", "Spine2"))
for i, v in enumerate(hv):
    k = min(1, max(0, (1.60 - v[2]) / .20)); k = k * k * (3 - 2 * k)
    gH.add([i], 1 - k, "REPLACE"); gN.add([i], k * .35, "REPLACE"); gS.add([i], k * .65, "REPLACE")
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
MATS = {k: mat("nemesis_" + k.lower()) for k in ("Head", "Suit", "Hands", "Eyes", "Brows", "Lashes", "Hair", "Teeth", "Tongue")}
for k, m in MATS.items():
    o = D[k]; o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True; p.material_index = 0
    if k == "Hair": o.data.normals_split_custom_set_from_vertices(hn)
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
