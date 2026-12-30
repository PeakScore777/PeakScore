"""Construye a los dos profes, les hornea la oclusión ambiental con Cycles y los guarda para el navegador (public/omegax/profes)."""
import sys, os, json, gzip, struct
sys.path.insert(0, os.path.dirname(__file__))
import bpy, numpy as np
from persona import *
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "omegax", "profes"); os.makedirs(OUT, exist_ok=True)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, 1) ** (1 / 2.4) - .055)
def bake(P):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 48; s.render.bake.target = "VERTEX_COLORS"; w = bpy.data.worlds.new("w"); s.world = w; w.light_settings.distance = .55; O = {}
    for k, p in P.items():
        B = np.stack([p.V[:, 0], -p.V[:, 2], p.V[:, 1]], -1); me = bpy.data.meshes.new(k); me.from_pydata(B.tolist(), [], p.T.tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(p.T), bool)); me.color_attributes.new("ao", "FLOAT_COLOR", "POINT"); m = bpy.data.materials.new(k); m.use_nodes = True; me.materials.append(m); o = bpy.data.objects.new(k, me); s.collection.objects.link(o); O[k] = o
    for k, o in O.items():
        if not P[k].ao: P[k].A = np.ones(len(P[k].V), F); continue
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.color_attributes.active_color_index = 0; bpy.ops.object.bake(type="AO")
        a = np.empty(len(P[k].V) * 4, "f"); o.data.color_attributes["ao"].data.foreach_get("color", a); P[k].A = a.reshape(-1, 4)[:, 0]
def save(q):
    per = Persona(q); P = per.build(); bake(P); buf = bytearray(); info = {"huesos": [{"n": n, "p": -1 if a is None else per.id[a], "c": [round(float(x), 5) for x in c]} for n, a, c in per.bones], "piezas": []}
    def put(a): off = len(buf); buf.extend(a.tobytes()); buf.extend(b"\0" * (-len(buf) % 4)); return [off, len(a.ravel())]
    for k, p in P.items():
        lo, hi = p.V.min(0), p.V.max(0); sc = float((hi - lo).max()) / 65535; ao = np.clip(p.A, 0, 1) ** .9; sh = (.22 + .78 * ao)[:, None] ** (np.array([.72, 1.04, 1.16]) if p.mat == 'piel' else np.ones(3)); col = p.C * sh
        d = {"n": k, "mat": p.mat, "org": lo.tolist(), "esc": sc, "pos": put(np.round((p.V - lo) / sc).astype("<u2")), "nor": put(np.round(np.clip(p.N, -1, 1) * 127).astype("i1")), "col": put(np.round(np.concatenate([np.sqrt(np.clip(col, 0, 1)), ao[:, None]], 1) * 255).astype("u1")), "idx": put(p.T.astype("<u4") if len(p.V) > 65535 else p.T.astype("<u2")), "idx32": len(p.V) > 65535}
        if p.B is not None: a, b, w = p.B; d["hue"] = put(np.stack([a, b, np.round(np.clip(w, 0, 1) * 255).astype(int)], -1).astype("u1"))
        else: d["centro"] = p.centro.tolist()
        if p.tex is not None:
            d["uv"] = put(np.round(np.clip(p.uv, 0, 1) * 65535).astype("<u2")); f = f"{q}-{k}.webp"; Image.fromarray((srgb(p.tex) * 255).round().astype("u1")).save(os.path.join(OUT, f), quality=88, method=6); d["tex"] = f
        mo = []
        for m, D in p.M.items():
            i = np.nonzero(np.abs(D).max(1) > 4e-4)[0]
            if not len(i): continue
            W = p.V + D; nn = normals(W, p.T) - normals(p.V, p.T); s = float(np.abs(D).max()) / 32767
            mo.append({"n": m, "e": s, "i": put(i.astype("<u4" if d["idx32"] else "<u2")), "d": put(np.round(D[i] / s).astype("<i2")), "m": put(np.round(np.clip(nn[i], -1.99, 1.99) * 63).astype("i1"))})
        if mo: d["mus"] = mo
        info["piezas"].append(d)
    h = json.dumps(info, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); raw = struct.pack("<I", len(h)) + h + bytes(buf); open(os.path.join(OUT, q + ".bin"), "wb").write(gzip.compress(raw, 9)); print(q, "triángulos", sum(len(p.T) for p in P.values()), "KB", round(os.path.getsize(os.path.join(OUT, q + ".bin")) / 1024))
def normals(V, T):
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for i in range(3): np.add.at(n, T[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
for q in sys.argv[1:] or ("simon", "abril"): save(q)
