"""
Models the NEMESIS laboratory from layout.json and bakes its global illumination.
python3 build-room.py <layout.json> <out dir> [quality: draft|final]
Outputs room.glb (geometry, UV0 in metres, UV1 lightmap), lightmap.png, env.png, preview.png
Everything is original geometry generated here.
"""
import bpy, bmesh, sys, json, math, random
import numpy as np
from mathutils import Vector, Matrix
L = json.load(open(sys.argv[1])); OUT = sys.argv[2]; FINAL = len(sys.argv) > 3 and sys.argv[3] == "final"
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(4)
W, DP, H = L["ROOM"]["width"], L["ROOM"]["depth"], L["ROOM"]["height"]; hx, hz = W/2, DP/2
# material: base colour, metallic, roughness, emission colour, strength for the bake
MATS = {
  "hull":   ((.090,.101,.108), .55, .52, None, 0), "panel": ((.175,.192,.200), .35, .55, None, 0),
  "dark":   ((.034,.038,.042), .60, .45, None, 0), "steel": ((.260,.280,.290), .90, .34, None, 0),
  "paint":  ((.24,.25,.245), .10, .60, None, 0), "amberp": ((.420,.205,.035), .10, .55, None, 0),
  "rubber": ((.012,.013,.014), .00, .75, None, 0), "floor": ((.118,.128,.133), .55, .42, None, 0),
  "glass":  ((.006,.009,.011), .10, .08, None, 0), "board": ((.007,.010,.012), .20, .22, None, 0),
  "lampw":  ((.9,.95,1), 0, .5, (.74,.90,1.0), 60), "lampc": ((.4,.9,1), 0, .5, (.20,.74,.95), 20), "lampa": ((1,.6,.2), 0, .5, (1.0,.46,.10), 24),
}
mats = {}
for n, (c, m_, r, e, s) in MATS.items():
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Metallic"].default_value = m_; b.inputs["Roughness"].default_value = r
    if e: b.inputs["Emission Color"].default_value = (*e, 1); b.inputs["Emission Strength"].default_value = s
    mats[n] = m
BM = {n: bmesh.new() for n in MATS}
# three (x, y up, z) -> blender (x, -z, y)
def P(x, y, z): return Vector((x, -z, y))
class Frame:
    """local frame of a prop: origin on the floor, rotated in quarter turns like three's rotation.y"""
    def __init__(s, x=0, z=0, rot=0, y=0): s.o = (x, y, z); a = rot * math.pi/2; s.c, s.s = math.cos(a), math.sin(a)
    def __call__(s, x, y, z): return P(s.o[0] + x*s.c + z*s.s, s.o[1] + y, s.o[2] - x*s.s + z*s.c)
G = Frame()
def box(mat, f, x, y, z, w, h, d, bev=.012, tilt=0, taper=1):
    """centre x,y,z; size w,h,d; tilt about local x"""
    bm = bmesh.new(); vs = []
    ct, st = math.cos(tilt), math.sin(tilt)
    r = bmesh.ops.create_cube(bm, size=1)
    if bev > 0:
        for v in r["verts"]: v.co = Vector((v.co.x*w, v.co.y*h, v.co.z*d))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, .3*min(w, h, d)), segments=1, affect="EDGES")
    else:
        for v in r["verts"]: v.co = Vector((v.co.x*w, v.co.y*h, v.co.z*d))
    for v in bm.verts:
        a, b, c = v.co; k = taper if b > 0 else 1; a *= k; c *= k
        b, c = b*ct - c*st, b*st + c*ct
        v.co = f(x + a, y + b, z + c)
    merge(mat, bm)
def merge(mat, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("t"); bm.to_mesh(me); bm.free(); BM[mat].from_mesh(me); bpy.data.meshes.remove(me)
def prism(mat, f, pts, z0, z1, axis="z", bev=.012):
    """extrudes a 2D outline. axis z: outline in xy; axis x: outline in zy"""
    bm = bmesh.new()
    mk = (lambda a, b, t: (a, b, t)) if axis == "z" else (lambda a, b, t: (t, b, a))
    A = [bm.verts.new(mk(a, b, z0)) for a, b in pts]; B = [bm.verts.new(mk(a, b, z1)) for a, b in pts]; n = len(pts)
    bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(n): bm.faces.new((A[i], B[i], B[(i+1) % n], A[(i+1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1, affect="EDGES")
    for v in bm.verts: v.co = f(*v.co)
    merge(mat, bm)
def cyl(mat, f, a, b, r, seg=12, cap=True, r2=None):
    A, B = f(*a), f(*b); d = B - A; bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    M = Matrix.Translation((A+B)/2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts); merge(mat, bm)
def tube(mat, f, pts, r, seg=6, sub=7):
    ps = [Vector(f(*p)) for p in pts]; path = []
    for i in range(len(ps)-1):
        a, b, c, d = ps[max(0, i-1)], ps[i], ps[i+1], ps[min(len(ps)-1, i+2)]
        for k in range(sub):
            t = k/sub; path.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    path.append(ps[-1]); bm = bmesh.new(); rings = []; up = Vector((.13, .21, .97))
    for i, p in enumerate(path):
        T = (path[min(len(path)-1, i+1)] - path[max(0, i-1)]).normalized(); S = T.cross(up).normalized(); U = S.cross(T)
        rings.append([bm.verts.new(p + (S*math.cos(2*math.pi*q/seg) + U*math.sin(2*math.pi*q/seg))*r) for q in range(seg)])
    for i in range(len(rings)-1):
        for q in range(seg): bm.faces.new((rings[i][q], rings[i][(q+1) % seg], rings[i+1][(q+1) % seg], rings[i+1][q]))
    merge(mat, bm)
def bolts(f, pts, r=.014):
    for (x, y, z, ax) in pts: cyl("steel", f, (x, y, z), (x + (ax == "x")*.012, y + (ax == "y")*.012, z + (ax == "z")*.012), r, 6)

# ------------------------------------------------------------------ floor: plates, central service channel
S = 1.5
for i in range(int(W/S)):
    for k in range(int(math.ceil(DP/S))):
        x0 = -hx + i*S; z0 = -hz + k*S; z1 = min(hz, z0+S)
        c_, w_ = x0+S/2, S
        if abs(c_) < 1: c_, w_ = math.copysign(1.125, c_), .75
        box("floor", G, c_, -.02, (z0+z1)/2, w_-.014, .04, z1-z0-.014, .006)
box("rubber", G, 0, -.06, 0, W, .03, DP, 0)
# channel under the grating (x -0.75..0.75 stays walkable: bars flush with the floor)
box("floor", G, -.62, -.02, 0, .25, .04, DP, .004); box("floor", G, .62, -.02, 0, .25, .04, DP, .004)
for k in range(int(DP/.075)):
    z = -hz + .04 + k*.075
    if abs(z - L["TABLE"]["centerZ"]) < L["TABLE"]["depth"]/2 + .02: continue
    box("steel", G, 0, -.012, z, .98, .022, .022, 0)
for x in (-.32, -.12, .1, .3): tube("rubber", G, [(x, -.055, -hz+.2), (x+.05, -.05, -3), (x-.04, -.05, 1), (x+.02, -.055, hz-.2)], .028, 6, 5)
box("lampc", G, -.475, -.030, 0, .02, .012, DP-.4, 0); box("lampc", G, .475, -.030, 0, .02, .012, DP-.4, 0)

# ------------------------------------------------------------------ walls
def wall(f, length, skip=(), h=H):
    """a run of wall along local x, facing +z. Plinth, armoured panels, service band, slanted crown."""
    box("hull", f, 0, h/2, -.06, length, h, .10, 0)
    n = max(1, round(length/1.5)); w = length/n
    for i in range(n):
        x = -length/2 + (i+.5)*w
        if any(a < x < b for a, b in skip): continue
        box("dark", f, x, .16, .03, w-.02, .32, .16, .02)
        prism("panel", f, [(x-w/2+.05, .40), (x+w/2-.05, .40), (x+w/2-.05, 2.22), (x+w/2-.18, 2.36), (x-w/2+.18, 2.36), (x-w/2+.05, 2.22)], -.01, .055, bev=.014)
        if i % 2: box("hull", f, x, 1.25, .062, w-.42, 1.1, .03, .012)
        else:
            for q in range(7): box("dark", f, x, .78+q*.13, .062, w-.5, .05, .03, .01, tilt=.5)
        box("dark", f, x, 2.52, .02, w, .20, .07, .01)
        bolts(f, [(x-w/2+.12, .50, .055, "z"), (x+w/2-.12, .50, .055, "z"), (x-w/2+.12, 2.12, .055, "z"), (x+w/2-.12, 2.12, .055, "z")])
        prism("hull", f, [(-.02, 2.70), (.10, 2.70), (.10, 2.78), (.38, 4.35), (.38, 4.60), (-.02, 4.60)], x-w/2+.03, x+w/2-.03, axis="x", bev=.012)
        box("panel", f, x, 3.52, .262, w*.62, .92, .03, .012, tilt=.1765)
    for i in range(n+1):
        x = -length/2 + i*w
        if any(a < x < b for a, b in skip): continue
        prism("dark", f, [(-.02, 0), (.13, 0), (.13, 2.62), (.46, 4.45), (.46, h), (-.02, h)], x-.07, x+.07, axis="x", bev=.012)
    tube("steel", f, [(-length/2+.3, 2.50, .10), (0, 2.50, .10), (length/2-.3, 2.50, .10)], .026, 6, 6)
    tube("rubber", f, [(-length/2+.3, 2.57, .09), (0, 2.565, .09), (length/2-.3, 2.57, .09)], .018, 6, 6)
fN, fS, fW, fE = Frame(0, -hz, 0), Frame(0, hz, 2), Frame(-hx, 0, 1), Frame(hx, 0, 3)
wall(fW, DP); wall(fE, DP, skip=((3.0, 4.8),)); wall(fS, W, skip=((-1.5, 1.5),)); wall(fN, W, skip=((-4.2, 4.2),))

# ------------------------------------------------------------------ the board: a heavy frame, dark glass, a lit hood
b = L["BOARD"]; bw, bh, cy = b["width"], b["height"], b["centerY"]
box("hull", fN, 0, 2.6, .0, 8.4, 5.2, .06, 0)
box("board", fN, 0, cy, .115, bw+.06, bh+.06, .05, 0)
T = .20
for sx in (-1, 1):
    prism("dark", fN, [(sx*(bw/2+.02), cy-bh/2-.02), (sx*(bw/2+T), cy-bh/2-.16), (sx*(bw/2+T+.10), cy-.5), (sx*(bw/2+T+.10), cy+.5), (sx*(bw/2+T), cy+bh/2+.16), (sx*(bw/2+.02), cy+bh/2+.02)], .02, .26, bev=.016)
    box("steel", fN, sx*(bw/2+.06), cy, .262, .03, bh-.3, .02, .006)
    for dy in (-1, 1): bolts(fN, [(sx*(bw/2+.17), cy+dy*1.05, .26, "z"), (sx*(bw/2+.17), cy+dy*.55, .26, "z")], .022)
    box("lampc", fN, sx*(bw/2+.205), cy, .262, .016, .84, .014, 0)
    tube("rubber", fN, [(sx*3.9, 1.0, .16), (sx*4.05, .7, .24), (sx*4.0, .3, .22), (sx*3.95, .02, .26)], .035)
    tube("rubber", fN, [(sx*3.8, 1.0, .16), (sx*3.88, .6, .28), (sx*3.8, .25, .24), (sx*3.82, .02, .3)], .024)
prism("dark", fN, [(-bw/2-.18, cy-bh/2-.02), (bw/2+.18, cy-bh/2-.02), (bw/2+.05, cy-bh/2-.24), (-bw/2-.05, cy-bh/2-.24)], .02, .30, bev=.014)
prism("dark", fN, [(.02, cy+bh/2+.02), (.24, cy+bh/2+.02), (.52, cy+bh/2+.30), (.52, cy+bh/2+.40), (.02, cy+bh/2+.46)], -bw/2-.18, bw/2+.18, axis="x", bev=.014)
for x in (-2.4, 0, 2.4): box("lampw", fN, x, cy+bh/2+.215, .405, 1.5, .012, .05, 0, tilt=.78)
box("panel", fN, 0, .55, .08, 7.6, .7, .12, .02)
for x in np.arange(-3.4, 3.5, .34): box("dark", fN, x, .55, .15, .05, .5, .03, .008)

# ------------------------------------------------------------------ blast door (south) and sealed service door (east)
def door(f, w, h, warn=True):
    for sx in (-1, 1):
        prism("dark", f, [(sx*(w/2), 0), (sx*(w/2+.34), 0), (sx*(w/2+.34), h-.1), (sx*(w/2+.05), h+.34), (sx*(w/2-.18), h+.34), (sx*(w/2), h-.02)], -.02, .30, bev=.018)
        prism("panel", f, [(sx*.012, .02), (sx*(w/2), .02), (sx*(w/2), h), (sx*.012, h)], .00, .10, bev=.02)
        prism("hull", f, [(sx*.16, .25), (sx*(w/2-.14), .25), (sx*(w/2-.14), h*.42), (sx*.34, h*.42)], .09, .135, bev=.014)
        prism("hull", f, [(sx*.34, h*.52), (sx*(w/2-.14), h*.52), (sx*(w/2-.14), h-.22), (sx*.16, h-.22)], .09, .135, bev=.014)
        box("steel", f, sx*.075, h*.47, .13, .05, .5, .05, .012)
        box("lampa" if warn else "lampc", f, sx*(w/2+.20), h*.62, .305, .03, .55, .014, 0)
    box("dark", f, 0, h+.24, .14, w+.1, .34, .30, .02)
    box("lampa" if warn else "lampw", f, 0, h+.10, .295, w*.55, .03, .012, 0)
    if warn:
        for i in range(9): box("amberp", f, -w/2+.12+i*(w-.24)/8, .006, .24, .10, .008, .28, 0)
door(Frame(L["DOORS"]["main"]["x"], hz-.02, 2), L["DOORS"]["main"]["width"], L["DOORS"]["main"]["height"], True)
door(Frame(hx-.02, L["DOORS"]["service"]["z"], 3), L["DOORS"]["service"]["width"], L["DOORS"]["service"]["height"], False)

# ------------------------------------------------------------------ ceiling
box("hull", G, 0, H+.05, 0, W, .1, DP, 0)
for z in (-5.2, -2.6, 0, 2.6, 5.2):
    prism("dark", G, [(-hx, H), (-hx, H-.95), (-hx+1.3, H-.55), (hx-1.3, H-.55), (hx, H-.95), (hx, H)], z-.14, z+.14, bev=.016)
    box("panel", G, 0, H-.57, z, W-3.2, .05, .40, .012)
for x in (-4.3, 4.3):
    cyl("panel", G, (x, H-.86, -hz), (x, H-.86, hz), .27, 18, False)
    for z in np.arange(-hz+.4, hz, 1.3): cyl("steel", G, (x, H-.86, z-.03), (x, H-.86, z+.03), .295, 18)
for x in (-2.5, 2.5):
    for dx in (-.24, .24): box("steel", G, x+dx, H-.70, 0, .03, .09, DP, .005)
    for z in np.arange(-hz+.2, hz, .42): box("steel", G, x, H-.735, z, .48, .02, .04, 0)
    for j, dx in enumerate((-.16, -.09, -.01, .06, .15)):
        tube("rubber", G, [(x+dx, H-.70, -hz+.1), (x+dx+.03, H-.69, -3), (x+dx-.02, H-.70, 0), (x+dx+.02, H-.69, 3), (x+dx, H-.70, hz-.1)], .022+.008*(j % 2), 6, 5)
LAMPS = [(-1.35, -3.9, 2.0), (1.35, -3.9, 2.0), (-1.35, 1.3, 2.0), (1.35, 1.3, 2.0), (-5.6, 1.3, 1.7), (5.6, 1.3, 1.7), (-5.6, -3.9, 1.7), (5.6, -3.9, 1.7)]
for (x, z, l) in LAMPS:
    box("dark", G, x, H-.76, z, .34, .12, l+.2, .02); box("lampw", G, x, H-.826, z, .16, .014, l, 0)
    for dz in (-l/2+.1, l/2-.1): cyl("steel", G, (x, H-.70, z+dz), (x, H-.45, z+dz), .012, 6)
# rig over the table: the projector that feeds the emitter
tz, tx = L["TABLE"]["centerZ"], L["TABLE"]["centerX"]
cyl("dark", G, (tx, H-.55, tz), (tx, H-.95, tz), .62, 24); cyl("panel", G, (tx, H-.95, tz), (tx, H-1.10, tz), .50, 24, True, .34)
cyl("steel", G, (tx, H-.93, tz), (tx, H-.99, tz), .66, 24); cyl("lampc", G, (tx, H-1.10, tz), (tx, H-1.115, tz), .20, 24)
for i in range(6):
    a = i*math.pi/3; box("steel", G, tx+math.cos(a)*.6, H-.80, tz+math.sin(a)*.6, .07, .30, .07, .012)

# ------------------------------------------------------------------ props
def rack(f, v):
    w, h, d = .9, 2.7, .95
    for sx in (-1, 1): box("dark", f, sx*(w/2-.03), h/2, 0, .06, h, d, .012)
    box("dark", f, 0, h-.06, 0, w, .12, d, .02); box("dark", f, 0, .09, 0, w, .18, d, .02); box("rubber", f, 0, h/2, -.05, w-.1, h-.2, d-.16, 0)
    y = .24; i = 0
    while y < h-.28:
        u = [.10, .19, .10, .28, .10, .19][(i+v) % 6]
        box("panel" if (i+v) % 3 else "hull", f, 0, y+u/2, d/2-.045, w-.14, u-.014, .05, .008)
        if u > .15:
            for q in range(int(u/.034)-1): box("rubber", f, -.10, y+.034+q*.034, d/2-.019, .42, .014, .006, 0)
            for sx in (-1, 1): tube("steel", f, [(sx*.34, y+.05, d/2-.02), (sx*.34, y+.05, d/2+.02), (sx*.34, y+u-.05, d/2+.02), (sx*.34, y+u-.05, d/2-.02)], .007, 5, 3)
        else: box("rubber", f, -.12, y+u/2, d/2-.018, .36, .045, .006, 0)
        LEDS.extend([(f(.16+q*.035, y+u/2, d/2-.014), random.random()) for q in range(4)])
        y += u + .012; i += 1
    for sx in (-1, 1): box("steel", f, sx*(w/2-.03), h/2, d/2+.004, .022, h-.3, .012, 0)
    for dx in (-.2, 0, .18): tube("rubber", f, [(dx, h-.05, -.1), (dx+.03, h+.5, -.18), (dx*1.4, h+1.1, .1), (dx*1.2+.05, H-.95, .55)], .024, 6, 6)
def cooler(f, v):
    r, h = .46, 3.1
    cyl("dark", f, (0, 0, 0), (0, .30, 0), r+.07, 24); cyl("steel", f, (0, .30, 0), (0, .36, 0), r+.09, 24)
    cyl("panel", f, (0, .36, 0), (0, h-.4, 0), r-.03, 24); cyl("steel", f, (0, h-.46, 0), (0, h-.40, 0), r+.08, 24); cyl("dark", f, (0, h-.4, 0), (0, h, 0), r+.03, 24, True, r-.18)
    for i in range(16):
        a = i*math.pi/8; box("dark", Frame(f.o[0], f.o[2], 0), math.cos(a)*(r+.0), (h-.1)/2, math.sin(a)*(r+.0), .045, h-.95, .045, .008)
    for yy in (1.0, 1.72): cyl("steel", f, (0, yy, 0), (0, yy+.05, 0), r+.045, 24)
    cyl("lampc", f, (0, 1.38, 0), (0, 1.405, 0), r-.005, 24)
    for dx in (-.16, .14): cyl("steel", f, (dx, h-.05, 0), (dx, H-.5, 0), .055, 12); cyl("dark", f, (dx, h+.6, 0), (dx, h+.72, 0), .08, 12)
def console(f, w, d, v):
    prism("dark", f, [(-d/2+.05, 0), (d/2-.12, 0), (d/2-.16, .70), (d/2, .84), (d/2, .90), (-d/2+.16, 1.05), (-d/2+.02, 1.05)], -w/2, w/2, axis="x", bev=.016)
    a = math.atan2(.15, d-.16)
    def desk(mat, x, t, w_, l_, th, lift=0): box(mat, f, x, .975 - (t)*math.sin(a) + lift, t*math.cos(a)+.05, w_, th, l_, .006, tilt=a)
    desk("glass", -w*.18, -.05, w*.52, d*.50, .014, .012)
    for i in range(3):
        for k in range(3): desk("steel" if (i+k) % 4 else "amberp", w*.20+i*.085, -.16+k*.11, .058, .07, .02, .016)
    for sx in (-1, 1): box("steel", f, sx*(w/2-.02), .52, .0, .03, .9, d-.3, .008)
    box("panel", f, 0, .36, d/2-.115, w-.3, .5, .03, .012)
    box("lampc", f, 0, .775, d/2-.10, w-.24, .012, .012, 0)
    LEDS.extend([(f(w*.36, 1.005-.1*i*.2, -.05+i*.05), random.random()) for i in range(3)])
def column(f, w, h):
    box("hull", f, 0, h/2, 0, w, h, w, .06); box("dark", f, 0, .3, 0, w+.10, .6, w+.10, .03)
    for y in (1.6, 3.0): box("steel", f, 0, y, 0, w+.04, .07, w+.04, .01)
    for dx in (-.14, .14): cyl("steel", f, (dx, .6, w/2+.05), (dx, h-.6, w/2+.05), .035, 10)
def table(f, w, d, h):
    # slab with a chamfered deck, dark glass, a recessed emitter: physical detail only, no graphics
    th = L["TABLE"]["thickness"]; c = .34
    oct_ = lambda k: [(-w/2+c-k*.4, -d/2+k), (w/2-c+k*.4, -d/2+k), (w/2-k, -d/2+c-k*.4), (w/2-k, d/2-c+k*.4), (w/2-c+k*.4, d/2-k), (-w/2+c-k*.4, d/2-k), (-w/2+k, d/2-c+k*.4), (-w/2+k, -d/2+c-k*.4)]
    def slab(mat, k, y0, y1, bev):
        bm = bmesh.new(); A = [bm.verts.new((a, y0, b_)) for a, b_ in oct_(k)]; B_ = [bm.verts.new((a, y1, b_)) for a, b_ in oct_(k)]; n = 8
        bm.faces.new(A); bm.faces.new(B_[::-1])
        for i in range(n): bm.faces.new((A[i], B_[i], B_[(i+1) % n], A[(i+1) % n]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect="EDGES")
        for v in bm.verts: v.co = f(*v.co)
        merge(mat, bm)
    slab("dark", 0, h-th, h-.012, .018); slab("steel", .085, h-.02, h-.006, .004); slab("glass", .105, h-.014, h-.001, 0)
    slab("lampc", .035, h-th-.014, h-th+.004, 0); slab("panel", .10, h-th-.16, h-th-.012, .02); slab("dark", .34, .12, h-th-.15, .03); slab("dark", .16, 0, .13, .02)
    cyl("steel", f, (0, h-.004, 0), (0, h+.004, 0), .62, 48, True, .60); cyl("rubber", f, (0, h-.002, 0), (0, h+.0055, 0), .565, 48); cyl("steel", f, (0, h, 0), (0, h+.0075, 0), .50, 48, True, .485); cyl("glass", f, (0, h, 0), (0, h+.009, 0), .455, 48)
    for sx in (-1, 1):
        for sz in (-1, 1):
            prism("panel", Frame(f.o[0]+sx*(w/2-.52), f.o[2]+sz*(d/2-.36), 0), [(-.13, .10), (.13, .10), (.17, h-th-.13), (-.17, h-th-.13)], -.11, .11, bev=.02)
            box("steel", f, sx*(w/2-.52), .62, sz*(d/2-.245), .10, .5, .03, .01)
        for q in range(8): box("rubber", f, sx*(w/2-.335), .45+q*.075, 0, .02, .035, .7, 0)
    for sz in (-1, 1):
        for q in range(12): box("rubber", f, -.55+q*.1, .62, sz*(d/2-.335), .045, .48, .02, 0)
        box("amberp", f, 0, .94, sz*(d/2-.330), 1.3, .035, .02, .004)
    for dx in (-.35, -.12, .15, .36): tube("rubber", f, [(dx, .28, -d/2+.32), (dx*1.1, .16, -d/2+.05), (dx*.9, .03, -d/2-.12), (dx*.7, -.03, -d/2-.45)], .034)
def crate(f, w, d, h):
    box("paint", f, 0, h/2, 0, w, h, d, .03)
    for sx in (-1, 1):
        for sz in (-1, 1): box("dark", f, sx*(w/2-.04), h/2, sz*(d/2-.04), .10, h+.02, .10, .012)
    box("dark", f, 0, h*.62, 0, w+.012, .05, d+.012, .004); box("steel", f, 0, h*.62, d/2+.012, .16, .10, .03, .008); box("amberp", f, -w*.25, h*.3, d/2+.004, .2, .06, .006, 0)
def terminal(f, w, d, h):
    prism("dark", f, [(-d/2, 0), (d/2, 0), (d/2-.12, .5), (d/2-.16, .95), (-d/2+.1, h), (-d/2, h)], -w/2, w/2, axis="x", bev=.016)
    a = math.atan2(h-.95, d-.26); box("glass", f, 0, (h+.95)/2+.012, -.03, w-.16, .012, .34, .004, tilt=a); box("lampa", f, 0, .56, d/2-.115, w-.3, .012, .012, 0)
LEDS = []
for p in L["PROPS"]:
    f = Frame(p["x"], p["z"], 0); k = p["kind"]
    if k == "table": table(f, p["w"], p["d"], p["h"])
    elif k == "rack": rack(Frame(p["x"], p["z"], 1), p["variant"])
    elif k == "cooler": cooler(f, p["variant"])
    elif k == "console":
        if p["w"] > p["d"]: console(f, p["w"], p["d"], p["variant"])
        else: console(Frame(p["x"], p["z"], 3), p["d"], p["w"], p["variant"])
    elif k == "column": column(Frame(p["x"], p["z"], 1 if p["x"] < 0 else 3), p["w"] - .1, p["h"])
    elif k == "crate": crate(f, p["w"], p["d"], p["h"])
    elif k == "terminal": terminal(Frame(p["x"], p["z"], 2), p["w"], p["d"], p["h"])
# floor cables from the racks to the table: they explain why the table is alive
for z0 in (-3.9, -.5, 1.4): tube("rubber", G, [(-6.45, .05, z0), (-5.4, .024, z0+.2), (-4.0, .024, z0*.4-.3), (-2.9, .024, -.7+z0*.05), (-1.7, .024, -.75+z0*.06)], .026, 6, 8)
for z0 in (-4.6, -2.8): tube("steel", G, [(6.25, .07, z0+.4), (5.6, .05, z0+.9), (4.2, .045, -1.1), (3.0, .045, -1.0), (1.7, .045, -.95+z0*.03)], .036, 8, 8)

# ------------------------------------------------------------------ objects, UVs
objs = []
for n, bm in BM.items():
    if not bm.verts: continue
    uv = bm.loops.layers.uv.new("UVMap")
    for fc in bm.faces:                                   # UV0: box projection, 1 unit = 2 m
        a = max(range(3), key=lambda i: abs(fc.normal[i]))
        for l in fc.loops: c = l.vert.co; l[uv].uv = ((c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)); l[uv].uv = l[uv].uv / 2
    me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(n, me); me.materials.append(mats[n]); bpy.context.scene.collection.objects.link(o); objs.append(o)
    print(n, len(me.polygons))
lamps = [o for o in objs if o.name.startswith("lamp")]; solid = [o for o in objs if o not in lamps]
def join(os_, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.join(); os_[0].name = name; return os_[0]
room = join(solid, "room"); lights = join(lamps, "lights")
bpy.ops.object.select_all(action="DESELECT"); room.select_set(True); bpy.context.view_layer.objects.active = room
room.data.uv_layers.new(name="Light"); room.data.uv_layers.active_index = 1
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
RES = 4096 if FINAL else 2048
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin_method="FRACTION", margin=1.6/RES, rotate=True, shape_method="AABB")
bpy.ops.object.mode_set(mode="OBJECT")
uvl = room.data.uv_layers["Light"]; tot = len(uvl.data); buf = np.empty(tot*2); uvl.data.foreach_get("uv", buf); print("uv range", buf.min(), buf.max(), "tris", sum(len(p.vertices)-2 for p in room.data.polygons))

# ------------------------------------------------------------------ light and bake
s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = 220 if FINAL else 110; s.cycles.max_bounces = 6; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
s.cycles.sample_clamp_indirect = 4
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.010, .016, .020, 1)
def area(loc, tgt, e, col, sx, sy):
    l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y, l.energy, l.color = sx, sy, e, col; o = bpy.data.objects.new("a", l); s.collection.objects.link(o)
    o.location = P(*loc); o.rotation_euler = (P(*tgt) - P(*loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; return o
area((0, H-1.2, tz), (0, 0, tz), 150, (.45, .86, 1.0), .5, .5)            # projector pool on the table
area((-2.6, H-.9, 4.6), (-1.0, 0, 1.6), 190, (.78, .90, 1.0), .5, 1.4)    # path from the door
area((0, H-1.0, 4.2), (0, 1.4, hz), 150, (.80, .90, 1.0), 1.4, .4)          # the way out reads from anywhere
area((-3.6, H-1.0, -1.6), (-hx, 1.2, -1.6), 150, (.72, .88, 1.0), 4.5, .4)   # wash on the racks
area((3.8, H-1.0, .8), (hx, 1.1, 1.0), 120, (.72, .88, 1.0), 4.5, .4)        # wash on the consoles
for x in (-2.4, 0, 2.4): area((x, cy+bh/2+.2, -hz+.62), (x, cy-.4, -hz+.12), 34, (.74, .90, 1.0), 1.4, .08)
img = bpy.data.images.new("lm", RES, RES, float_buffer=True, alpha=False)
for m in room.data.materials:
    nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; nt.nodes.active = t
    b_ = nt.nodes["Principled BSDF"]; m["metal"] = b_.inputs["Metallic"].default_value; b_.inputs["Metallic"].default_value = 0    # metals also need irradiance
bpy.ops.object.select_all(action="DESELECT"); room.select_set(True); bpy.context.view_layer.objects.active = room
s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = True; s.render.bake.use_pass_color = False; s.render.bake.margin = 6; s.render.bake.margin_type = "EXTEND"
room.data.uv_layers["Light"].active = True
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
px = np.empty(RES*RES*4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(RES, RES, 4)[::-1, :, :3]
np.save(OUT + "/lightmap.npy", px.astype(np.float16))
for m in room.data.materials: m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = m["metal"]

# reflections, seen from the middle of the room
def cam(loc, tgt=None, lens=20, pano=False):
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); s.collection.objects.link(o); s.camera = o; o.location = P(*loc); c.lens = lens
    if pano: c.type = "PANO"; c.panorama_type = "EQUIRECTANGULAR"; o.rotation_euler = (math.pi/2, 0, 0)
    else: o.rotation_euler = (P(*tgt) - P(*loc)).to_track_quat("-Z", "Y").to_euler()
s.cycles.use_denoising = True
try: s.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception as e: print("denoiser", e); s.cycles.use_denoising = False
s.view_settings.view_transform = "Standard"
s.cycles.samples = 48; s.render.resolution_x, s.render.resolution_y = 1024, 512; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "16"
cam((0, 1.9, 1.6), pano=True); s.render.filepath = OUT + "/env.exr"; bpy.ops.render.render(write_still=True)
s.view_settings.view_transform = "AgX"; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "8"; s.render.resolution_x, s.render.resolution_y = 960, 540
cam((.6, 1.62, 5.4), (0, 1.7, -3), 21); s.render.filepath = OUT + "/preview1.png"; bpy.ops.render.render(write_still=True)

json.dump([[round(v[0], 3), round(v[2], 3), round(-v[1], 3), round(r, 3)] for v, r in LEDS], open(OUT + "/leds.json", "w"))
bpy.ops.object.select_all(action="DESELECT"); room.select_set(True); lights.select_set(True)
for o in (room, lights):
    for p in o.data.polygons: p.use_smooth = False
bpy.ops.export_scene.gltf(filepath=OUT + "/room.glb", use_selection=True, export_format="GLB", export_image_format="NONE", export_yup=True, export_animations=False)
