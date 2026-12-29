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
            t = (v.z - A.z) / (C.z - A.z); q = A.lerp(C, t); f = .91 * min(1, 1) + .09 * max(0, (v.z - .70) / .10)
            out.x = q.x + (v.x - q.x) * f; out.y = q.y + (v.y - q.y) * f
    elif abs(v.x) > .23:
        t = arm_t(v, "Arm", "ForeArm")
        A, C = (side_bone("Arm", v.x), side_bone("ForeArm", v.x)) if t < 1 else (side_bone("ForeArm", v.x), side_bone("Hand", v.x))
        if t >= 1: t = arm_t(v)
        q = A.lerp(C, t); out = q + (v - q) * (1 - .10 * min(1, max(0, (abs(v.x) - .23) / .05)))
    return out
for v in me.vertices:
    v.co = reshape(v.co)
    if 1.13 < v.co.z < 1.40 and abs(v.co.x) < .19:   # rigid, flat breastplate
        lim = -.068 - .020 * math.exp(-((v.co.z - 1.30) / .09) ** 2) + .9 * max(0, abs(v.co.x) - .06) ** 1.6
        k = min(1, (v.co.z - 1.13) / .03) * min(1, (1.40 - v.co.z) / .10)
        if v.co.y < lim: v.co.y += (lim - v.co.y) * .68 * k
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
    t = np.clip((d + .005) / .012, 0, 1); push = np.maximum(push, h * t * t * (3 - 2 * t))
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
        rise = .066 + .052 * bk ** .8
        base = 1.392 + .036 * bk
        r = .071 + .020 * (1-t) ** 2 + .017 * t ** 2 * (.35 + bk)
        rp.append((cx + sa * r * .98, cy + .006 - ca * r * 1.04, base + rise * t))
        rs.append(min(min(q, 1-q) * 300/57.3 * r, (1-t) * rise, t * rise + .012))
    pts.append(rp); sds.append(rs)
collar = grid_mesh("collar", pts, False, 7, sds); extra.append(collar)
# pauldrons: a layered shell over each shoulder, in the arm's frame
for sgn, sd_name in ((1, "Left"), (-1, "Right")):
    A, C = B[sd_name + "Arm"], B[sd_name + "ForeArm"]
    ax_ = (C - A).normalized(); up = Vector((0, 0, 1)); up = (up - ax_ * up.dot(ax_)).normalized(); fw = ax_.cross(up) * sgn
    for layer in range(2):
        pts, sds = [], []
        L0, L1, R0, R1 = ((-.030, .078, .066, .071), (.055, .128, .060, .062))[layer]
        for j in range(12):
            t = j/11; rp, rs = [], []
            for i in range(29):
                s = i/28; a = math.radians(-98 + 196*s)
                bulge = math.sin(min(1, t*1.25 + .28) * math.pi/2) if layer == 0 else 1
                r = (R0 + (R1-R0)*t) * bulge
                l = L0 + (L1-L0)*t - (.022 * abs(2*s-1)**2) * t
                p = A + ax_*l + up*(math.cos(a)*r*1.0) + fw*(math.sin(a)*r*.98)
                rp.append(tuple(p))
                w = (R0)*math.radians(196)
                rs.append(min(min(s, 1-s)*w, t*(L1-L0)+(.0 if layer==0 else -.0), (1-t)*(L1-L0)))
            pts.append(rp); sds.append(rs)
        extra.append(grid_mesh(f"pauldron_{sd_name}_{layer}", pts, False, 1 if layer == 0 else 3, sds))
for o in extra:
    mod(o, "SOLIDIFY", thickness=.005, offset=0, use_rim=True)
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
for o in extra[1:]:
    s_ = "Left" if "Left" in o.name else "Right"
    rigid(o, [(s_ + "Shoulder", .5), (s_ + "Arm", .5)] if o.name.endswith("0") else [(s_ + "Shoulder", .2), (s_ + "Arm", .8)])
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
# ---- hair: sculpted locks swept back into the ponytail, and two sets that frame the face
hair = D["Hair"]
import random
random.seed(7)
tmp = bmesh.new()
for o in (human, hair):
    n0 = len(tmp.verts); tmp.from_mesh(o.data)
bvh = BVHTree.FromBMesh(tmp); tmp.free()
CEN = Vector((0, .008, 1.655)); pony = (B["PonytailRoot"] + Vector((0, .012, .004)) - CEN).normalized()
def skull(d):
    best = None; org = CEN + d * .3
    h = bvh.ray_cast(org, -d); return h[0] if h[0] else CEN + d * .1
def slerp(a, b, t):
    w = math.acos(max(-1, min(1, a.dot(b)))); return (a * math.sin((1-t)*w) + b * math.sin(t*w)) / math.sin(w)
hv, hf, huv = [], [], []
def lock(path, width, thick, shift):
    """tapered lens-section strand along a path; UVs run along an opaque strand of the hair map"""
    n = len(path); base = len(hv); K = 6
    for k, p in enumerate(path):
        t = k / (n-1); T = (path[min(n-1, k+1)] - path[max(0, k-1)]).normalized(); O = (p - CEN).normalized(); S = T.cross(O).normalized(); O = S.cross(T).normalized()
        w = width * min(1, .12 + t * 3.2) * (1 - .82 * max(0, (t - .45) / .55) ** 1.4)
        for q in range(K):
            a = 2 * math.pi * q / K; hv.append(tuple(p + S * math.cos(a) * w + O * math.sin(a) * thick * (w / width)))
            huv.append((.478 + .028 * ((q / K + shift) % 1), 1 - (.60 + .30 * t)))
    for k in range(n-1):
        for q in range(K): hf.append((base+k*K+q, base+k*K+(q+1)%K, base+(k+1)*K+(q+1)%K, base+(k+1)*K+q))
def hairline(a):
    r = abs(a) / 90
    z_ = 1.7225 - .012 * r - .050 * r ** 2.6
    lo, hi = -.2, 1.4                                      # elevation whose skull point has that height
    for _ in range(24):
        m_ = (lo + hi) / 2; d = Vector((math.sin(math.radians(a)) * math.cos(m_), -math.cos(math.radians(a)) * math.cos(m_), math.sin(m_)))
        if skull(d).z < z_: lo = m_
        else: hi = m_
    return d
for layer, (count, start, lift, wd) in enumerate(((120, -.010, .0030, .0040), (96, .05, .0075, .0046), (64, .13, .0115, .0052))):
    for i in range(count):
        a = -104 + 208 * (i + .5) / count + random.uniform(-1.5, 1.5); d0 = hairline(a); path = []
        jl, ph = random.uniform(.8, 1.25), random.uniform(-.05, .05)
        for k in range(12):
            u_ = k / 11; t = start + (1 - start) * u_; d = slerp(d0, pony, t); side = d0.cross(pony).normalized()
            d = (d + side * ph * math.sin(math.pi * t)).normalized()
            up = max(0, d.z) * .55 + .45
            path.append(skull(d) + d * (lift * jl * math.sin(math.pi * min(1, .02 + u_ * .96)) ** .75 * up - .0010))
        lock(path, wd * random.uniform(.75, 1.3), .0021, random.random())
for sgn in (1, -1):
    for i, (dx, dy, ln, w_) in enumerate(((0, 0, 1.0, .0070), (.002, .006, .90, .0060), (-.002, -.005, .70, .0044), (.003, .011, 1.10, .0050), (.001, .003, .55, .0046))):
        P0 = [(.046, -.100, 1.722), (.066, -.099, 1.703), (.0775, -.092, 1.668), (.0785, -.090, 1.628), (.0735, -.098, 1.588), (.0640, -.108, 1.553)]
        P_ = [Vector((sgn * (x_ + dx), y_ + dy, 1.717 - (1.717 - z_) * ln)) for x_, y_, z_ in P0]; path = []
        for k in range(15):
            u = k / 14 * (len(P_) - 1); q = min(int(u), len(P_) - 2); f = u - q
            a_, b_, c_, d_ = P_[max(0, q-1)], P_[q], P_[q+1], P_[min(len(P_)-1, q+2)]
            path.append(.5 * ((2*b_) + (c_-a_)*f + (2*a_-5*b_+4*c_-d_)*f*f + (3*b_-a_-3*c_+d_)*f**3))
        lock(path, w_, .0026, random.random())
hm = bpy.data.meshes.new("locks"); hm.from_pydata(hv, [], hf); lo_ = bpy.data.objects.new("locks", hm); bpy.context.scene.collection.objects.link(lo_)
uvl = hm.uv_layers.new(name=hair.data.uv_layers[0].name)
for l in hm.loops: uvl.data[l.index].uv = huv[l.vertex_index]
bm = bmesh.new(); bm.from_mesh(hm); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(hm); bm.free()
rigid(lo_, [("Head", 1)])
hair = join([hair, lo_], "Hair")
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
            elif o.name == "Hair": b.inputs["Base Color"].default_value = (.08, .06, .05, 1)
            elif o.name in ("Head",): b.inputs["Base Color"].default_value = (.8, .6, .5, 1)
    c = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", c); s.collection.objects.link(cam); s.camera = cam
    for loc, e in (((1.4, -2.2, 2.6), 160), ((-2, 1.5, 2.2), 130)):
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = .8; lo = bpy.data.objects.new("l", l); s.collection.objects.link(lo); lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    for n, az, h, d, lens in (("a", 0, .92, 4.2, 60), ("b", 40, .92, 4.2, 60), ("c", 180, .92, 4.2, 60), ("d", 22, 1.42, 1.9, 75)):
        r = math.radians(az); cam.location = (math.sin(r)*d, -math.cos(r)*d, h); cam.rotation_euler = (math.radians(90), 0, r); c.lens = lens
        s.render.filepath = f"{PREV}/{n}.png"; bpy.ops.render.render(write_still=True)
