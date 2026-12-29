"""Taller de mascotas: volúmenes blandos, cabezas grandes y piezas limpias.

Cada especie esculpe sus propios volúmenes con `Clay` y guarda en los vértices qué
zona es cada punto (vientre, calcetines, lomo, brillo, boca, cuerno). El motor pinta
esas zonas con la paleta de cada variante: no hacen falta texturas.
Ejes: x = lado derecho de la criatura, y = arriba, z = adelante.
"""
import math

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter

from sculpt import OUT, Clay, Rig, V, extract, gradient, material, mix, new_object, positions, reduce_mesh, smin, spline, ss, to_blender, unit

__all__ = ["Pet", "Clay", "V", "mix", "ss", "unit", "spline", "swap", "np", "math", "blob_at", "smin", "ramp"]

# Zonas por vértice. Son rampas: 0.5 es el borde y el motor lo afila.
ZONES = ("ao", "light", "accent", "deep", "glow", "mouth")


def swap(name):
    return name[:-1] + {"R": "L", "L": "R"}.get(name[-1], name[-1])


def ramp(d, width=0.05):
    """Distancia con signo (negativa dentro) convertida en rampa con el borde en 0.5."""
    return np.clip(0.5 - np.asarray(d) / width, 0, 1)


def blob_at(p, c, r):
    """Distancia aproximada a un elipsoide: sirve para pintar manchas."""
    q = (p - np.asarray(c, float)) / np.asarray(r, float)
    return (np.linalg.norm(q, axis=1) - 1) * float(np.min(r))


class Pet:
    def __init__(self, asset, height):
        self.asset, self.height, self.rig = asset, height, Rig()
        self.meshes = []  # (nombre, v, f, n, W, zonas)
        self.collection = bpy.data.collections.new(asset)
        bpy.context.scene.collection.children.link(self.collection)

    def bone(self, name, parent, at, mirror=False):
        self.rig.bone(name, parent, at)
        if mirror:
            other = swap(parent) if parent and parent[-1] in "RL" else parent
            self.rig.bone(swap(name), other, np.asarray(at, float) * [-1, 1, 1])

    def chain(self, prefix, parent, points):
        for i, p in enumerate(points):
            self.rig.bone(f"{prefix}{i}", parent if i == 0 else f"{prefix}{i - 1}", p)

    # ------------------------------------------------------------ volúmenes
    def sculpt(self, name, clay, tris, paint, cell=0.0125, occluders=()):
        """Extrae, reduce y pinta un volumen. `paint(p, n, region)` devuelve un diccionario de zonas."""
        v, f = extract(clay, cell)
        v, f = reduce_mesh(v, f, clay, tris, self.collection)
        n = gradient(clay, v, 0.007)
        W, region, _ = clay.info(v, self.rig.names, heat=0.03)
        z = {k: np.zeros(len(v)) for k in ZONES}
        around = [clay, *occluders]
        near = np.min([c(v + n * 0.07) for c in around], axis=0)
        z["ao"] = np.clip(near / 0.07, 0, 1)
        z.update({k: np.broadcast_to(x, (len(v),)) for k, x in paint(v, n, region).items()})
        self.meshes.append((name, v, f, n, W, z))
        return clay

    # ------------------------------------------------------------ piezas sueltas
    def loft(self, name, path, section, bones, zones=None, around=12, seg=16, up=(0, 1, 0)):
        """Tubo cerrado por una curva. `section(t)` = (ancho, grosor). Sirve para cuernos, plumas y mechones."""
        c = spline(path, seg + 1)
        v, along = [], []
        prev = None
        for i, q in enumerate(c):
            t = i / seg
            T = unit(c[min(i + 1, seg)] - c[max(i - 1, 0)])
            s = np.cross(np.asarray(up, float) if prev is None else prev, T)
            s = unit(s) if np.linalg.norm(s) > 1e-5 else unit(np.cross([1, 0, 0], T))
            n = np.cross(T, s)
            prev = n
            w, h = section(t)
            for k in range(around):
                a = k / around * math.tau
                v.append(q + s * math.cos(a) * max(w, 5e-4) + n * math.sin(a) * max(h, 5e-4))
                along.append((t, math.cos(a), math.sin(a)))
        n0 = len(v)
        v += [c[0], c[-1]]
        along += [(0, 0, 0), (1, 0, 0)]
        f = [(i * around + k, i * around + (k + 1) % around, (i + 1) * around + (k + 1) % around, (i + 1) * around + k) for i in range(seg) for k in range(around)]
        f += [(n0, (k + 1) % around, k) for k in range(around)] + [(n0 + 1, seg * around + k, seg * around + (k + 1) % around) for k in range(around)]
        v, along = np.array(v), np.array(along)
        self.piece(name, v, f, bones(along[:, 0]) if callable(bones) else bones, zones(along) if callable(zones) else zones or {})

    def piece(self, name, v, f, bones, zones):
        """Añade geometría a un grupo. `bones`: nombre o {hueso: peso}. Las normales se calculan al exportar."""
        v = np.asarray(v, float)
        W = np.zeros((len(v), len(self.rig.names)))
        for b, x in ({bones: 1.0} if isinstance(bones, str) else bones).items():
            W[:, self.rig.names.index(b)] = x
        z = {k: np.zeros(len(v)) for k in ZONES}
        z["ao"] = np.ones(len(v))
        z.update({k: np.broadcast_to(x, (len(v),)).astype(float) for k, x in zones.items()})
        self.meshes.append((name, v, [tuple(q) for q in f], None, W, z))

    def eye(self, clay, center, axis, size, bone, side):
        """Parche sobre la cabeza donde el motor abomba y pinta el ojo, el párpado y la ceja."""
        z = unit(axis)
        x = unit(np.cross([0, 1, 0], z))
        y = np.cross(z, x)
        cols, rows, lim = 24, 32, (-1.25, 1.25, -1.2, 1.95)
        v, shape = [], []
        for j in range(rows + 1):
            for i in range(cols + 1):
                a, b = mix(lim[0], lim[1], i / cols), mix(lim[2], lim[3], j / rows)
                v.append(np.asarray(center) + x * a * size[0] + y * b * size[1] + z * 0.25)
                shape.append((i / cols, j / rows))
        v, shape = np.array(v), np.array(shape)
        start = v.copy()
        gone = np.zeros(len(v))
        for _ in range(50):
            gone = np.minimum(gone + np.clip(clay(start - z * gone[:, None]), -0.02, 0.05) * 0.8, 0.42)
        # El párpado no copia los bultos del cráneo: la profundidad se alisa y nunca queda por debajo de la piel.
        raw = gone.reshape(rows + 1, cols + 1)
        soft = np.minimum(gaussian_filter(raw, 4, mode="nearest"), raw)
        soft = np.minimum(gaussian_filter(soft, 2, mode="nearest"), raw)
        v = start - z * soft.reshape(-1, 1)
        n = gradient(clay, v, 0.03)
        m = cols + 1
        f = [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(rows) for i in range(cols)]
        W = np.zeros((len(v), len(self.rig.names)))
        W[:, self.rig.names.index(bone)] = 1
        zones = dict(ao=shape[:, 0], light=shape[:, 1], accent=np.full(len(v), float(side > 0)), deep=np.zeros(len(v)), glow=np.zeros(len(v)), mouth=np.zeros(len(v)))
        self.meshes.append(("eyes", v + n * 0.003, f, n, W, zones))

    # ------------------------------------------------------------ salida
    def chibi(self, head, squash, below, belly=1.0):
        """Proporción de mascota: cabeza `head` veces mayor y todo lo que está bajo `below` acortado a `squash`."""
        lower = lambda v: np.stack([v[:, 0] * mix(1.0, belly, ss(below * 1.1, below * 1.6, v[:, 1])), np.where(v[:, 1] < below, v[:, 1] * squash, v[:, 1] - below * (1 - squash)), v[:, 2]], 1)
        names, parent = self.rig.names, self.rig.parent

        def of_head(n):
            while n:
                if n == "head":
                    return True
                n = parent[n]
            return False

        mask = np.array([of_head(n) for n in names])
        pivot = lower(self.rig.at["head"][None])[0]
        for n, h in zip(names, mask):
            q = lower(self.rig.at[n][None] if not h else self.rig.at[n][None] * [1 / 1.0, 1, 1])[0]
            self.rig.at[n] = pivot + (q - pivot) * head if h else q
        for item in self.meshes:
            v, W = item[1], item[4]
            h = W[:, mask[: W.shape[1]]].sum(1)[:, None]
            straight = np.where(v[:, 1:2] < below, v[:, 1:2] * squash, v[:, 1:2] - below * (1 - squash))
            q = mix(lower(v), np.concatenate([v[:, :1], straight, v[:, 2:]], 1), h)
            item[1][:] = mix(q, pivot + (q - pivot) * head, h)

    def export(self):
        rig = self.rig.build(self.asset, self.collection)
        objects, groups = [rig], {}
        for name, *data in self.meshes:
            groups.setdefault(name, []).append(data)
        report = {}
        for name, items in groups.items():
            off, vs, fs, ns, ws, zs = 0, [], [], [], [], []
            for v, f, n, W, z in items:
                vs.append(v)
                fs += [tuple(int(i) + off for i in q) for q in f]
                ns.append(np.full_like(v, np.nan) if n is None else n)
                # Los huesos añadidos después de esculpir la pieza todavía no tenían columna.
                ws.append(np.pad(W, ((0, 0), (0, len(self.rig.names) - W.shape[1]))))
                zs.append(np.stack([z[k] for k in ZONES], 1))
                off += len(v)
            obj = new_object(f"{self.asset}_{name}", np.concatenate(vs), fs, self.collection)
            normals = np.concatenate(ns)
            if not np.isnan(normals).any():
                obj.data.normals_split_custom_set_from_vertices([tuple(x) for x in to_blender(normals)])
            idx = np.empty(len(obj.data.loops), np.int32)
            obj.data.loops.foreach_get("vertex_index", idx)
            Z = np.clip(np.concatenate(zs), 0, 1)
            for i in range(3):
                uv = obj.data.uv_layers.new(name=f"zone{i}")
                uv.data.foreach_set("uv", np.stack([Z[:, i * 2], 1 - Z[:, i * 2 + 1]], 1)[idx].ravel())
            obj.data.materials.append(material("M_" + name.split("-")[0], (0.95, 0.45, 0.1)))
            W = np.concatenate(ws)
            if W.shape[1] > 4:
                W[W < np.maximum(np.sort(W, axis=1)[:, -4][:, None], 0.01)] = 0
            W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
            for i, b in enumerate(self.rig.names):
                on = np.nonzero(W[:, i] > 0)[0]
                if len(on):
                    g = obj.vertex_groups.new(name=b)
                    for j in on:
                        g.add([int(j)], float(W[j, i]), "REPLACE")
            obj.parent = rig
            obj.modifiers.new("Armature", "ARMATURE").object = rig
            objects.append(obj)
            report[name] = sum(len(q) - 2 for q in fs)
        # Tres archivos con el mismo esqueleto: el cuerpo, las piezas de juventud (etapas 0–2) y las de madurez (3–4). Ninguno pasa del límite de peso.
        staged = [o for o in objects[1:] if "-s" in o.name]
        adult = [o for o in staged if set(o.name.rsplit("-s", 1)[1]) & {"3", "4"}]
        for part, chosen in (("", [o for o in objects[1:] if o not in staged]), ("_joven", [o for o in staged if o not in adult]), ("_adulto", adult)):
            bpy.ops.object.select_all(action="DESELECT")
            for o in (rig, *chosen):
                o.select_set(True)
            self.write(OUT / f"{self.asset}{part}_v04.glb")
        print(self.asset, "triángulos", sum(report.values()), report, flush=True)

    @staticmethod
    def write(path):
        bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_materials="NONE", export_skins=True, export_influence_nb=4, export_attributes=False, export_draco_mesh_compression_enable=False)


def quadruped(pet, s):
    """Esqueleto común de cuatro patas compactas. `s` lleva las medidas de la especie."""
    b = pet.bone
    b("root", None, (0, 0, 0))
    b("hips", "root", (0, s["hip_y"], s["hip_z"]))
    b("chest", "hips", (0, s["chest_y"], mix(s["hip_z"], s["chest_z"], 0.55)))
    b("neck", "chest", (0, s["chest_y"] + 0.08, s["chest_z"] + 0.02))
    b("head", "neck", s["head"])
    b("jaw", "head", s["jaw"])
    b("frontR", "chest", (s["front_x"], s["leg_y"], s["front_z"]), True)
    b("pawR", "frontR", (s["front_x"], s["leg_y"] * 0.4, s["front_z"]), True)
    b("backR", "hips", (s["back_x"], s["leg_y"], s["back_z"]), True)
    b("footR", "backR", (s["back_x"], s["leg_y"] * 0.4, s["back_z"]), True)


def leg(clay, x, y, z, r, paw, bones, region, lean=0.0, thigh=None, toes=3):
    """Pata corta con almohadilla redonda y dedos insinuados."""
    upper, lower = bones
    if thigh:
        clay.blob((x * 0.94, y + thigh * 0.1, z + 0.01), (thigh * 0.72, thigh, thigh * 0.95), upper, region, k=0.06)
    clay.tube([(x * 0.94, y + 0.02, z), (x, y * 0.5, z + lean), (x, paw * 0.7, z + lean * 0.4)], [r * 1.15, r, r * 0.96], [(0, upper), (0.4, upper), (0.7, lower), (1, lower)], region, k=0.055)
    clay.blob((x, paw * 0.62, z + paw * 0.36 + lean * 0.4), (paw * 1.02, paw * 0.7, paw * 1.24), lower, region + "paw", k=0.035)
    for i in range(toes):
        o = (i - (toes - 1) / 2)
        clay.blob((x + o * paw * 0.62, paw * 0.44, z + paw * (1.24 - abs(o) * 0.16) + lean * 0.4), (paw * 0.37, paw * 0.4, paw * 0.42), lower, region + "paw", k=0.018)
