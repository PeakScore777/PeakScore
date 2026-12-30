"""Taller de escultura de criaturas.

Se esculpe con volúmenes que siguen huesos y músculos (`Clay`), se extrae la malla,
se reduce, se despliega y se hornean sobre ella escamas, placas, plumón o pelo:
cada pieza de la piel es distinta y sigue la dirección natural del cuerpo.
Ejes del motor: x = lado derecho de la criatura, y = arriba, z = adelante.
"""
import ctypes
import json
import math
import pathlib
import subprocess
import tempfile

import bpy
import bmesh
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / "public/creatures"
V = lambda *a: np.array(a, float)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)
to_blender = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], axis=1)
from_blender = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1)
flip = lambda p: np.asarray(p, float) * [-1, 1, 1]


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def spline(points, n, closed=False):
    """Catmull-Rom centrípeta suavizada: pasa por todos los puntos dados."""
    p = np.asarray(points, float)
    m = len(p)
    if m == 2:
        t = np.linspace(0, 1, n)[:, None]
        return p[0] + (p[1] - p[0]) * t
    ext = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for t in np.linspace(0, m - 1, n):
        i = min(int(t), m - 2)
        f = t - i
        a, b, c, d = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(out)


NATIVE = r"""
#include <math.h>
void tube(const double*p,int n,const double*c,const double*r,int m,const double*up,double*D,double*Tt,double*Tan){
 #pragma omp parallel for schedule(static,2048)
 for(int q=0;q<n;q++){double best=1e9,bt=0,bx=0,by=0,bz=0;const double*P=p+q*3;
  for(int i=0;i<m-1;i++){const double*a=c+i*3,*b=a+3;double ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],L=ax*ax+ay*ay+az*az;if(L<1e-12)L=1e-12;
   double x=P[0]-a[0],y=P[1]-a[1],z=P[2]-a[2],t=(x*ax+y*ay+z*az)/L;t=t<0?0:t>1?1:t;x-=t*ax;y-=t*ay;z-=t*az;
   double rs=r[i*2]+(r[i*2+2]-r[i*2])*t,ru=r[i*2+1]+(r[i*2+3]-r[i*2+1])*t,l=sqrt(L),tx=ax/l,ty=ay/l,tz=az/l;
   double sx=up[1]*tz-up[2]*ty,sy=up[2]*tx-up[0]*tz,sz=up[0]*ty-up[1]*tx,sn=sqrt(sx*sx+sy*sy+sz*sz);if(sn>1e-4){sx/=sn;sy/=sn;sz/=sn;}else{sx=1;sy=0;sz=0;}
   double u=x*sx+y*sy+z*sz,w=x*x+y*y+z*z-u*u;w=w>0?sqrt(w):0;double e=sqrt(u*u/(rs*rs)+w*w/(ru*ru)),g=sqrt(u*u/(rs*rs*rs*rs)+w*w/(ru*ru*ru*ru));
   double d=e<1e-5?-(rs<ru?rs:ru):e*(e-1)/(g>1e-9?g:1e-9);if(d<best){best=d;bt=(i+t)/(m-1);bx=tx;by=ty;bz=tz;}}
  D[q]=best;Tt[q]=bt;Tan[q*3]=bx;Tan[q*3+1]=by;Tan[q*3+2]=bz;}}
void raster(const float* uv,int n,int S,int* id,float* bary){
 for(int t=0;t<n;t++){const float*a=uv+t*6;float ax=a[0]*S,ay=a[1]*S,bx=a[2]*S,by=a[3]*S,cx=a[4]*S,cy=a[5]*S;
  float D=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(D==0)continue;
  float lx=ax<bx?(ax<cx?ax:cx):(bx<cx?bx:cx),hx=ax>bx?(ax>cx?ax:cx):(bx>cx?bx:cx),ly=ay<by?(ay<cy?ay:cy):(by<cy?by:cy),hy=ay>by?(ay>cy?ay:cy):(by>cy?by:cy);
  int x0=(int)lx-1,x1=(int)hx+1,y0=(int)ly-1,y1=(int)hy+1;if(x0<0)x0=0;if(y0<0)y0=0;if(x1>S-1)x1=S-1;if(y1>S-1)y1=S-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;
   float w1=((px-ax)*(cy-ay)-(cx-ax)*(py-ay))/D,w2=((bx-ax)*(py-ay)-(px-ax)*(by-ay))/D,w0=1-w1-w2;
   if(w0<-.001f||w1<-.001f||w2<-.001f)continue;id[y*S+x]=t;bary[(y*S+x)*2]=w1;bary[(y*S+x)*2+1]=w2;}}}
"""
_dir = pathlib.Path(tempfile.mkdtemp())
(_dir / "n.c").write_text(NATIVE)
subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-fopenmp", "-shared", "-fPIC", str(_dir / "n.c"), "-o", str(_dir / "n.so"), "-lm"], check=True)
_lib = ctypes.CDLL(str(_dir / "n.so"))
_ptr = lambda a, t: a.ctypes.data_as(ctypes.POINTER(t))


def tube_distance(p, c, r, up):
    p, c, r, up = (np.ascontiguousarray(x, np.float64) for x in (p, c, r, up))
    d, t, tan = np.empty(len(p)), np.empty(len(p)), np.empty((len(p), 3))
    D = ctypes.c_double
    _lib.tube(_ptr(p, D), len(p), _ptr(c, D), _ptr(r, D), len(c), _ptr(up, D), _ptr(d, D), _ptr(t, D), _ptr(tan, D))
    return d, t, tan


class Frame:
    """Sistema local (cabeza, pie…): gira, escala y traslada lo que se modela dentro."""

    def __init__(self, origin, scale=1.0, pitch=0.0, yaw=0.0):
        cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
        self.R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
        self.o, self.s = np.asarray(origin, float), scale

    def __call__(self, p):
        return self.o + (np.atleast_2d(np.asarray(p, float)) * self.s) @ self.R.T if np.ndim(p) > 1 else self.o + self.R @ (np.asarray(p, float) * self.s)

    def dir(self, d):
        return self.R @ np.asarray(d, float)

    def local(self, p):
        return ((p - self.o) @ self.R) / self.s


class Clay:
    """Unión suave de volúmenes anatómicos. Cada uno sabe qué huesos lo mueven y de qué región es."""

    def __init__(self):
        self.prims = []

    def _add(self, kind, data, lo, hi, k, bones, region, sub):
        self.prims.append(dict(kind=kind, data=data, lo=lo, hi=hi, k=k, bones=bones, region=region, sub=sub))

    def tube(self, points, radii, bones, region, k=0.05, up=(0, 1, 0), n=None, sub=False):
        """`radii`: número o par (lado, alto) por punto. `bones`: nombre o lista (t, nombre)."""
        points = np.asarray(points, float)
        r = np.array([(x, x) if np.isscalar(x) else x for x in radii], float)
        n = n or max(8, (len(points) - 1) * 7 + 1)
        c = spline(points, n) if len(points) > 2 else spline(points, 7)
        rr = np.maximum(spline(np.pad(r, ((0, 0), (0, 1))), len(c))[:, :2], 1e-3)
        m = rr.max() + 0.02
        self._add("tube", (c, rr, np.asarray(up, float)), c.min(0) - m, c.max(0) + m, k, bones, region, sub)
        return self

    def blob(self, center, radii, bones, region, k=0.06, R=None, sub=False):
        radii = np.asarray(radii if np.ndim(radii) else (radii,) * 3, float)
        c = np.asarray(center, float)
        m = radii.max()
        self._add("blob", (c, radii, np.eye(3) if R is None else R), c - m, c + m, k, bones, region, sub)
        return self

    def mirror(self, start, swap):
        """Refleja al otro lado lo añadido desde `start`."""
        for q in list(self.prims[start:]):
            b = q["bones"]
            b = swap(b) if isinstance(b, str) else [(t, swap(x)) for t, x in b]
            if q["kind"] == "tube":
                c, r, up = q["data"]
                data, pts = (flip(c), r, flip(up)), flip(c)
            else:
                c, r, R = q["data"]
                data = (flip(c), r, np.diag([-1, 1, 1]) @ R @ np.diag([-1, 1, 1]))
            lo, hi = flip(q["lo"]), flip(q["hi"])
            self._add(q["kind"], data, np.minimum(lo, hi), np.maximum(lo, hi), q["k"], b, q["region"], q["sub"])

    @staticmethod
    def _dist(q, p, want=False):
        if q["kind"] == "blob":
            c, r, R = q["data"]
            u = ((p - c) @ R) / r
            k0 = np.linalg.norm(u, axis=1)
            k1 = np.linalg.norm(u / r, axis=1)
            d = np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
            return (d, np.zeros(len(p)), np.tile(R[:, 2], (len(p), 1))) if want else d
        c, r, up = q["data"]
        d, t, tan = tube_distance(p, c, r, up)
        return (d, t, tan) if want else d

    def __call__(self, p):
        d = np.full(len(p), 0.4)
        for q in self.prims:
            m = q["k"] + 0.05
            w = np.nonzero(((p > q["lo"] - m) & (p < q["hi"] + m)).all(1))[0]
            if len(w) == 0:
                continue
            e = self._dist(q, p[w])
            d[w] = -smin(-d[w], e, q["k"]) if q["sub"] else smin(d[w], e, q["k"])
        return d

    def info(self, p, names, heat=0.035):
        """Pesos por hueso, región dominante y dirección del cuerpo en cada punto."""
        W = np.zeros((len(p), len(names)))
        best, reg, flow = np.full(len(p), 1e9), np.empty(len(p), dtype=object), np.zeros((len(p), 3))
        idx = {n: i for i, n in enumerate(names)}
        solid = [q for q in self.prims if not q["sub"]]
        D, Ts, Tn = [], [], []
        for q in solid:
            m = 0.25
            w = ((p > q["lo"] - m) & (p < q["hi"] + m)).all(1)
            d, t, tan = np.full(len(p), 9.0), np.zeros(len(p)), np.zeros((len(p), 3))
            if w.any():
                d[w], t[w], tan[w] = self._dist(q, p[w], True)
            D.append(d)
            Ts.append(t)
            Tn.append(tan)
        near = np.min(D, axis=0)
        for q, d, t, tan in zip(solid, D, Ts, Tn):
            a = np.exp(-np.clip((d - near) / heat, 0, 30)) * (d < 8)
            if isinstance(q["bones"], str):
                W[:, idx[q["bones"]]] += a
            else:
                stops, bn = zip(*q["bones"])
                x = np.clip(np.interp(t, stops, range(len(stops))), 0, len(stops) - 1)
                i0 = np.minimum(x.astype(int), len(stops) - 1)
                i1 = np.minimum(i0 + 1, len(stops) - 1)
                f = ss(0.0, 1.0, x - i0)
                ids = np.array([idx[b] for b in bn])
                np.add.at(W, (np.arange(len(p)), ids[i0]), a * (1 - f))
                np.add.at(W, (np.arange(len(p)), ids[i1]), a * f)
            w = d < best
            best[w], reg[w], flow[w] = d[w], q["region"], tan[w]
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        return W, reg.astype(str), flow


def gradient(f, p, e=0.004):
    g = np.stack([f(p + d) - f(p - d) for d in np.eye(3) * e], axis=1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def extract(clay, cell):
    lo = np.min([q["lo"] for q in clay.prims if not q["sub"]], axis=0) - 0.09
    hi = np.max([q["hi"] for q in clay.prims if not q["sub"]], axis=0) + 0.09
    axes = [np.arange(a, b + cell, cell) for a, b in zip(lo, hi)]
    shape = [len(a) for a in axes]
    vals = np.full(shape, 0.4, np.float32)
    for q in clay.prims:
        m = q["k"] + 0.05
        sl = [slice(max(0, int((q["lo"][i] - m - lo[i]) / cell)), min(shape[i], int((q["hi"][i] + m - lo[i]) / cell) + 2)) for i in range(3)]
        g = np.stack(np.meshgrid(*[a[s] for a, s in zip(axes, sl)], indexing="ij"), -1)
        if g.size == 0:
            continue
        e = Clay._dist(q, g.reshape(-1, 3)).reshape(g.shape[:3])
        cur = vals[tuple(sl)]
        vals[tuple(sl)] = -smin(-cur, e, q["k"]) if q["sub"] else smin(cur, e, q["k"])
    v, f, _, _ = marching_cubes(vals, 0.0, spacing=(cell,) * 3)
    return v + lo, f[:, ::-1]


def new_object(name, verts, faces, collection):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in to_blender(np.asarray(verts))], [], [tuple(map(int, f)) for f in faces])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    for poly in mesh.polygons:
        poly.use_smooth = True
    return obj


def positions(obj):
    co = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", co)
    return from_blender(co.reshape(-1, 3))


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def reduce_mesh(v, f, clay, tris, collection):
    """Reduce a la cantidad pedida y devuelve los vértices a la superficie esculpida."""
    obj = new_object("tmp", v, f, collection)
    activate(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    # Fuera las islas sueltas diminutas que deja el corte.
    bm.verts.ensure_lookup_table()
    seen, groups = set(), []
    for s in bm.verts:
        if s in seen:
            continue
        stack, g = [s], []
        seen.add(s)
        while stack:
            x = stack.pop()
            g.append(x)
            for e in x.link_edges:
                o = e.other_vert(x)
                if o not in seen:
                    seen.add(o)
                    stack.append(o)
        groups.append(g)
    big = max(len(g) for g in groups)
    drop = [x for g in groups if len(g) < big * 0.02 for x in g]
    if drop:
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    mod = obj.modifiers.new("d", "DECIMATE")
    mod.ratio = min(1, tris / max(1, len(obj.data.polygons)))
    bpy.ops.object.modifier_apply(modifier="d")
    p = positions(obj)
    for _ in range(3):
        d = clay(p)
        p -= gradient(clay, p) * np.clip(d, -0.02, 0.02)[:, None]
    faces = np.array([tuple(q.vertices) for q in obj.data.polygons])
    bpy.data.objects.remove(obj)
    # Orientación: la normal de cada cara debe mirar hacia fuera del volumen.
    n = np.cross(p[faces[:, 1]] - p[faces[:, 0]], p[faces[:, 2]] - p[faces[:, 0]])
    if (n * gradient(clay, p[faces].mean(1))).sum(1).mean() < 0:
        faces = faces[:, ::-1]
    return p, faces


# ---------------------------------------------------------------- horneado

def raster(uv, size):
    uv = np.ascontiguousarray(uv, np.float32)
    ids, bary = np.full(size * size, -1, np.int32), np.zeros((size * size, 2), np.float32)
    _lib.raster(_ptr(uv, ctypes.c_float), len(uv), size, _ptr(ids, ctypes.c_int), _ptr(bary, ctypes.c_float))
    return ids, bary


def unwrap(v, f, collection):
    obj = new_object("uv", v, f, collection)
    activate(obj)
    obj.data.uv_layers.new(name="uv")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.004, area_weight=0.4)
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.empty(len(obj.data.loops) * 2)
    obj.data.uv_layers["uv"].data.foreach_get("uv", uv)
    bpy.data.objects.remove(obj)
    return uv.reshape(-1, 3, 2)


def noise3(p, seed=0):
    """Ruido de valor suave, vectorizado."""
    p = p + seed * 17.3
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)

    def h(x, y, z):
        n = (x * 374761393 + y * 668265263 + z * 2147483647) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0

    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2])
                out = out + w * h(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c)
    return out


fbm = lambda p, s=0: noise3(p, s) * 0.55 + noise3(p * 2.03, s + 1) * 0.28 + noise3(p * 4.1, s + 2) * 0.17


def scatter(v, f, size, rng, count=160000):
    """Semillas repartidas por la superficie con separación variable: nunca forman una cuadrícula."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    r = size((a + b + c) / 3)
    p = area / np.maximum(r, 1e-3) ** 2
    t = rng.choice(len(f), count, p=p / p.sum())
    u, w = rng.random(count), rng.random(count)
    s = u + w > 1
    u[s], w[s] = 1 - u[s], 1 - w[s]
    q = a[t] + (b[t] - a[t]) * u[:, None] + (c[t] - a[t]) * w[:, None]
    R = size(q)
    tree = cKDTree(q)
    alive = np.ones(count, bool)
    keep = []
    for i in range(count):
        if not alive[i]:
            continue
        keep.append(i)
        alive[tree.query_ball_point(q[i], R[i])] = False
    return q[keep]


def shingles(p, n, seeds, frame, size, style, rnd, neighbors=14):
    """Piezas solapadas como tejas. Devuelve relieve, borde (0 = grieta), pieza y posición dentro de ella.

    style = (ancho, largo, punta, inclinación, abombado)
    """
    tree = cKDTree(seeds)
    _, near = tree.query(p, neighbors, workers=-1)
    H = np.full(len(p), -1.0)
    E, U, Vv, I = np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p), int)
    fw, bi = frame
    wide, long_, point, tilt, dome = style if np.ndim(style[0]) else [np.full(len(seeds), s) for s in style]
    for k in range(neighbors):
        j = near[:, k]
        o = p - seeds[j]
        r = size[j]
        u, w = (o * fw[j]).sum(1) / (r * long_[j]), (o * bi[j]).sum(1) / (r * wide[j])
        # Contorno: recto en la base y cada vez más estrecho hacia la punta.
        taper = 1 - point[j] * np.clip(u, 0, 1) ** 1.6
        m = 1 - np.sqrt((w / np.maximum(taper, 0.05)) ** 2 + np.clip(u, 0, None) ** 2 * 1.0 + (np.clip(-u, 0, None) * 0.55) ** 2)
        h = tilt[j] * (0.5 + 0.5 * np.clip(u, -1, 1)) + dome[j] * (1 - w * w) + rnd[j] * 0.12
        ok = (m > 0) & (h * r > H)
        H[ok], E[ok], U[ok], Vv[ok], I[ok] = (h * r)[ok], m[ok], u[ok], w[ok], j[ok]
    bare = H < 0
    H[bare] = 0
    return H, E, I, U, Vv


class Skin:
    """Piezas esculpidas que comparten un atlas. `parts` = [(clay, triángulos, celda)]."""

    def __init__(self, parts, names, collection):
        self.names, self.parts = names, parts
        vs, fs, own, off = [], [], [], 0
        for i, (clay, tris, cell) in enumerate(parts):
            v, f = extract(clay, cell)
            v, f = reduce_mesh(v, f, clay, tris, collection)
            vs.append(v)
            fs.append(f + off)
            own.append(np.full(len(f), i))
            off += len(v)
        self.v, self.f, self.own = np.concatenate(vs), np.concatenate(fs), np.concatenate(own)
        vo = np.empty(len(self.v), int)
        vo[self.f.ravel()] = np.repeat(self.own, 3)
        self.n = np.zeros_like(self.v)
        self.W = np.zeros((len(self.v), len(names)))
        for i, (clay, *_) in enumerate(parts):
            w = vo == i
            self.n[w] = gradient(clay, self.v[w], 0.006)
            self.W[w] = clay.info(self.v[w], names)[0]
        self.uv = unwrap(self.v, self.f, collection)

    def bake(self, size, paint, detail=1.0):
        """`paint(p, n, region, flow, part)` devuelve relieve, sombra, claro, brillo y acento por punto."""
        ids, bary = raster(self.uv.reshape(-1, 6), size)
        px = np.nonzero(ids >= 0)[0]
        t, b = ids[px], bary[px]
        w = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1)
        tri = self.f[t]
        p = (self.v[tri] * w[:, :, None]).sum(1)
        N = (self.n[tri] * w[:, :, None]).sum(1)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        # Tangentes del despliegue, como las reconstruye el motor.
        e1, e2 = self.v[self.f[:, 1]] - self.v[self.f[:, 0]], self.v[self.f[:, 2]] - self.v[self.f[:, 0]]
        d1, d2 = self.uv[:, 1] - self.uv[:, 0], self.uv[:, 2] - self.uv[:, 0]
        det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
        det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        T = ((e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det[:, None])[t]
        B = ((e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det[:, None])[t]
        T = T - N * (T * N).sum(1, keepdims=True)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        s = np.sign((np.cross(N, T) * B).sum(1, keepdims=True))
        B = np.cross(N, T) * np.where(s == 0, 1, s)
        part = self.own[t]
        G, region, flow, ao = np.zeros_like(p), np.empty(len(p), dtype=object), np.zeros_like(p), np.ones(len(p))
        for i, (clay, *_) in enumerate(self.parts):
            q = part == i
            if not q.any():
                continue
            G[q] = gradient(clay, p[q], 0.005)
            _, region[q], flow[q] = clay.info(p[q], self.names)
            ao[q] = np.clip(clay(p[q] + G[q] * 0.09) / 0.09, 0, 1) * 0.5 + np.clip(clay(p[q] + G[q] * 0.035) / 0.035, 0, 1) * 0.5
        region = region.astype(str)
        e = 0.0022
        base = paint(p, G, region, flow, part)
        # Dos direcciones tangentes para derivar el relieve.
        X = np.cross(G, np.where(np.abs(G[:, 1:2]) < 0.9, [[0, 1, 0]], [[1, 0, 0]]))
        X /= np.linalg.norm(X, axis=1, keepdims=True)
        Y = np.cross(G, X)
        hx = (paint(p + X * e, G, region, flow, part)[0] - base[0]) / e
        hy = (paint(p + Y * e, G, region, flow, part)[0] - base[0]) / e
        lim = lambda h: np.clip(h, -1.4, 1.4) * detail
        M = G - X * lim(hx)[:, None] - Y * lim(hy)[:, None]
        M /= np.linalg.norm(M, axis=1, keepdims=True)
        nm = np.stack([(M * T).sum(1), (M * B).sum(1)], 1) * 0.5 + 0.5
        A, C = np.zeros((size * size, 3)), np.zeros((size * size, 3))
        _, shade, light, glow, accent = base
        A[px] = np.stack([np.clip(shade * (0.35 + 0.65 * ao), 0, 1), np.clip(light, 0, 1), np.clip(glow, 0, 1)], 1)
        C[px] = np.concatenate([nm, np.clip(accent, 0, 1)[:, None]], 1)
        # Se extiende el color fuera de las islas para que no aparezcan costuras al alejarse.
        empty = np.ones(size * size, bool)
        empty[px] = False
        _, (iy, ix) = distance_transform_edt(empty.reshape(size, size), return_indices=True)
        out = []
        for img in (A, C):
            img = img.reshape(size, size, 3)[iy, ix]
            out.append(Image.fromarray((img[::-1] * 255 + 0.5).astype(np.uint8)))
        return out


# ---------------------------------------------------------------- piezas sueltas

class Pieces:
    """Cuernos, garras, plumas, mechones y membranas. uv = (contorno, largo); aux = (tono, azar)."""

    def __init__(self, names):
        self.names = names
        self.groups = {}

    def add(self, group, v, f, uv, tone, weights, seed=None):
        g = self.groups.setdefault(group, dict(v=[], f=[], uv=[], aux=[], w=[], n=0))
        v = np.asarray(v, float)
        W = np.zeros((len(v), len(self.names)))
        if isinstance(weights, str):
            weights = {weights: 1.0}
        for b, x in weights.items():
            W[:, self.names.index(b)] = x
        tone = np.broadcast_to(tone, (len(v),))
        g["v"].append(v)
        g["f"] += [tuple(int(i) + g["n"] for i in q) for q in f]
        g["uv"].append(uv)
        g["aux"].append(np.stack([tone, np.full(len(v), 0.5 if seed is None else seed)], 1))
        g["w"].append(W)
        g["n"] += len(v)

    def horn(self, group, path, radius, weights, tone=0.0, seg=22, around=12, flat=1.0, ridges=0.0, twist=0.0, up=(0, 1, 0), sharp=0.6, seed=None, keel=0.0):
        """Tubo que nace ancho en el cráneo, se curva y se afila. `ridges` talla anillos de crecimiento."""
        c = spline(path, seg + 1)
        rad = radius if callable(radius) else (lambda t: radius * (1 - t ** (1 / max(sharp, 0.05)) if False else (1 - t) ** sharp) * (1 + 0.35 * np.exp(-t * 14)))
        v, uv = [], []
        prev = None
        for i, q in enumerate(c):
            t = i / seg
            T = unit(c[min(i + 1, seg)] - c[max(i - 1, 0)])
            ref = np.asarray(up, float) if prev is None else prev
            s = np.cross(ref, T)
            s = unit(s) if np.linalg.norm(s) > 1e-5 else unit(np.cross([1, 0, 0], T))
            nrm = np.cross(T, s)
            prev = nrm
            r = rad(t) * (1 + ridges * (0.5 + 0.5 * math.cos(t * seg * 2.2)) * (1 - t))
            for k in range(around + 1):
                a = k / around * math.tau + twist * t
                e = 1 + keel * max(0, math.cos(a)) ** 6
                v.append(q + (s * math.sin(a) * flat + nrm * math.cos(a) * e) * max(r, 0.0006))
                uv.append((k / around, t))
        n = around + 1
        f = [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for i in range(seg) for k in range(around)]
        W = weights(np.array(v)) if callable(weights) else weights
        self.add(group, v, f, np.array(uv), tone, W, seed)

    def feather(self, group, root, direction, normal, length, width, weights, tone=0.0, curve=0.0, side=0.0, tip=0.35, seg=9, across=4, camber=0.16, seed=None, asym=0.0, point=0.0):
        """Pluma con raquis, vano combado y punta redonda. `curve` la arquea hacia su cara inferior."""
        d = unit(direction)
        n = np.asarray(normal, float)
        n = unit(n - d * (n @ d))
        s = np.cross(d, n)
        rng = 0.5 if seed is None else seed
        v, uv = [], []
        for i in range(seg + 1):
            t = 1 - (1 - i / seg) ** 1.55
            c = np.asarray(root, float) + d * length * t - n * curve * length * t * t + s * side * length * t * t
            body = min(1, (t / 0.16)) ** 0.6 * (1 - max(0, (t - (1 - tip)) / tip) ** (2.2 - point)) ** (0.5 + point * 0.6)
            w = width * (0.16 + 0.84 * body) if t < 1 else width * 0.02
            for k in range(across + 1):
                x = k / across * 2 - 1
                x2 = x * (1 + asym * (1 if x > 0 else -1))
                v.append(c + s * x2 * w - n * camber * w * x * x + n * 0.012 * length * (1 - abs(x)) * (1 - t))
                uv.append((k / across, t))
        m = across + 1
        f = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(seg) for k in range(across)]
        self.add(group, v, f, np.array(uv), tone, weights, rng)

    def lock(self, group, path, width, weights, tone=0.0, thick=0.45, seg=10, around=7, up=(0, 1, 0), seed=None, belly=0.35):
        """Mechón de pelo: lente gruesa que engorda, se curva y termina en punta."""
        peak = lambda t: (t / belly) ** 0.55 if t < belly else (1 - ((t - belly) / (1 - belly)) ** 1.7) ** 0.9
        self.horn(group, path, lambda t: width * max(0.02, 0.25 * (1 - t) + 0.75 * peak(min(t, 0.999))), weights, tone, seg, around, 1.0 / max(thick, 0.05) * 0.62, 0, 0, up, seed=seed)

    def sheet(self, group, a, b, rows, cols, weights, sag=0.0, scallop=0.0, normal=(0, 0, 1), tone=0.0, seed=None):
        """Membrana entre dos curvas paramétricas, con borde festoneado y vientre."""
        v, uv, W = [], [], []
        root = np.asarray(a(0), float)
        for i in range(rows + 1):
            t = i / rows
            p, q = np.asarray(a(t), float), np.asarray(b(t), float)
            for k in range(cols + 1):
                u = k / cols
                hump = math.sin(u * math.pi)
                x = p + (q - p) * u
                x = x + ((a(0) + (b(0) - a(0)) * u) - x) * scallop * hump * t ** 3 - np.asarray(normal, float) * sag * hump * math.sin(t * math.pi * 0.85)
                v.append(x)
                uv.append((u, t))
                W.append(weights(u, t))
        m = cols + 1
        f = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(rows) for k in range(cols)]
        w = {n: np.array([x.get(n, 0) for x in W]) for n in {n for x in W for n in x}}
        self.add(group, v, f, np.array(uv), tone, w, seed)


def eyeball(center, radius, axis, seg=18):
    """Esfera con uv polar alrededor del eje de la mirada: el motor dibuja iris y pupila."""
    z = unit(axis)
    x = unit(np.cross([0, 1, 0], z))
    y = np.cross(z, x)
    v, uv, f = [], [], []
    for i in range(seg + 1):
        a = i / seg * math.pi * 0.62
        for k in range(seg * 2 + 1):
            b = k / (seg * 2) * math.tau
            d = z * math.cos(a) + (x * math.cos(b) + y * math.sin(b)) * math.sin(a)
            v.append(np.asarray(center) + d * radius)
            r = math.sin(a) if a < math.pi / 2 else 2 - math.sin(a)
            uv.append((0.5 + 0.25 * math.cos(b) * r, 0.5 + 0.25 * math.sin(b) * r))
    m = seg * 2 + 1
    f = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(seg) for k in range(seg * 2)]
    return np.array(v), [q[::-1] for q in f], np.array(uv)


def eyelid(center, radius, axis, upper, seg=14):
    """Media cáscara que gira sobre el eje del ojo para abrir, cerrar o entornar."""
    z = unit(axis)
    x = unit(np.cross([0, 1, 0], z))
    y = np.cross(z, x) * (1 if upper else -1)
    v, uv = [], []
    for i in range(seg + 1):
        a = i / seg * math.pi
        for k in range(8):
            b = k / 7 * math.pi * 0.62
            d = x * math.cos(a) + (y * math.sin(b) + z * math.cos(b)) * math.sin(a)
            v.append(np.asarray(center) + d * radius * (1.0 + 0.05 * (k == 0)))
            uv.append((i / seg, k / 7))
    f = [(i * 8 + k, i * 8 + k + 1, (i + 1) * 8 + k + 1, (i + 1) * 8 + k) for i in range(seg) for k in range(7)]
    return np.array(v), f, np.array(uv)


# ---------------------------------------------------------------- salida

class Rig:
    def __init__(self):
        self.names, self.parent, self.at = [], {}, {}

    def bone(self, name, parent, at):
        self.names.append(name)
        self.parent[name], self.at[name] = parent, np.asarray(at, float)

    def build(self, asset, collection):
        arm = bpy.data.armatures.new(asset + "_rig")
        rig = bpy.data.objects.new(asset + "_rig", arm)
        collection.objects.link(rig)
        activate(rig)
        bpy.ops.object.mode_set(mode="EDIT")
        for n in self.names:
            b = arm.edit_bones.new(n)
            b.head = Vector(to_blender(self.at[n][None])[0])
            b.tail = b.head + Vector((0, 0, 0.05))
            if self.parent[n]:
                b.parent = arm.edit_bones[self.parent[n]]
        bpy.ops.object.mode_set(mode="OBJECT")
        return rig


def material(name, color):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = 0.6
    return m


def assemble(asset, rig, skin, pieces, textures, collection, info):
    """Crea los objetos con su esqueleto, exporta el GLB y guarda texturas y ficha."""
    armature = rig.build(asset, collection)
    objects = [armature]

    def bind(obj, W):
        W = W.copy()
        cut = np.sort(W, axis=1)[:, -4][:, None] if W.shape[1] > 4 else 0
        W[W < np.maximum(cut, 0.01)] = 0
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        for i, b in enumerate(rig.names):
            on = np.nonzero(W[:, i] > 0)[0]
            if len(on) == 0:
                continue
            g = obj.vertex_groups.new(name=b)
            for j in on:
                g.add([int(j)], float(W[j, i]), "REPLACE")
        obj.parent = armature
        obj.modifiers.new("Armature", "ARMATURE").object = armature
        objects.append(obj)

    body = new_object(asset + "_hide", skin.v, skin.f, collection)
    layer = body.data.uv_layers.new(name="atlas")
    layer.data.foreach_set("uv", skin.uv.reshape(-1))
    body.data.normals_split_custom_set_from_vertices([tuple(x) for x in to_blender(skin.n)])
    m = material(asset + "_hide", (0.3, 0.12, 0.1))
    if textures:
        for key, img in zip(("mask", "normal"), textures):
            path = ROOT / "art/creatures/textures" / f"{asset}_{key}.png"
            path.parent.mkdir(parents=True, exist_ok=True)
            img.save(path)
            img.save(OUT / f"{asset}_{key}.webp", quality=84 if key == "mask" else 88, method=6)
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(ROOT / "art/creatures/textures" / f"{asset}_mask.png"))
        m.node_tree.links.new(node.outputs["Color"], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    body.data.materials.append(m)
    bind(body, skin.W)
    for name, g in pieces.groups.items():
        obj = new_object(f"{asset}_{name}", np.concatenate(g["v"]), g["f"], collection)
        idx = np.empty(len(obj.data.loops), np.int32)
        obj.data.loops.foreach_get("vertex_index", idx)
        for key, arr in (("shape", np.concatenate(g["uv"])), ("aux", np.concatenate(g["aux"]))):
            uv = obj.data.uv_layers.new(name=key)
            uv.data.foreach_set("uv", np.stack([arr[:, 0], 1 - arr[:, 1]], 1)[idx].ravel())
        obj.data.materials.append(material("M_" + name.split("-")[0], (0.5, 0.3, 0.15)))
        bind(obj, np.concatenate(g["w"]))
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    path = OUT / f"{asset}_v02.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_materials="NONE", export_skins=True, export_influence_nb=4, export_attributes=False, export_draco_mesh_compression_enable=False)
    tris = {o.name.replace(asset + "_", ""): sum(len(q.vertices) - 2 for q in o.data.polygons) for o in objects[1:]}
    print(asset, "triángulos", sum(tris.values()), tris, f"{path.stat().st_size // 1024} KB", flush=True)
    return objects
