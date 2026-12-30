"""Construye las cinco etapas en Blender: malla, reducción, UV, esqueleto, pesos y llamas.

Uso: python build_fireling.py   (requiere el módulo `bpy`)
Salida: art/creatures/fireling.blend y public/creatures/<id>_v02.glb
"""
import math
import pathlib
import sys


import bpy
import bmesh
import numpy as np
from mathutils import Vector
from skimage.measure import marching_cubes

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from anatomy import DATA, ROOT, Stage, ss  # noqa: E402

OUT = ROOT / "public/creatures"
FACE = DATA["face"]
to_blender = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], axis=1)
from_blender = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1)


def field_mesh(field, lo, hi, cell):
    axes = [np.arange(a, b + cell, cell) for a, b in zip(lo, hi)]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), axis=-1)
    values = field(grid.reshape(-1, 3)).reshape(grid.shape[:3])
    edge = min(values[0].min(), values[-1].min(), values[:, 0].min(), values[:, -1].min(), values[:, :, 0].min(), values[:, :, -1].min())
    if edge <= 0:
        raise ValueError("el volumen toca el borde de la rejilla")
    v, f, _, _ = marching_cubes(values, 0.0, spacing=(cell,) * 3)
    # El remallado por vóxeles de Blender 5.3 espera las caras hacia dentro y las corrige al reconstruir.
    return v + np.array(lo), f[:, ::-1]


def gradient(field, p, e=0.004):
    g = np.stack([field(p + d) - field(p - d) for d in np.eye(3) * e], axis=1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def make_object(name, verts, faces, collection):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in to_blender(verts)], [], [tuple(map(int, f)) for f in faces])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    return obj


def positions(obj):
    co = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", co)
    return from_blender(co.reshape(-1, 3))


def write_positions(obj, p):
    obj.data.vertices.foreach_set("co", to_blender(p).ravel())
    obj.data.update()


def simplify(obj, field, triangles):
    """Reduce la malla y devuelve cada vértice a la superficie esculpida: las puntas de fuego quedan enteras."""
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new("d", "DECIMATE")
    mod.ratio = min(1, triangles / len(obj.data.polygons))
    bpy.ops.object.modifier_apply(modifier="d")
    p = positions(obj)
    for _ in range(3):
        p -= gradient(field, p) * np.clip(field(p), -0.02, 0.02)[:, None]
    write_positions(obj, p)
    outward(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True


def outward(obj):
    """La extracción puede devolver la malla del revés: el volumen con signo lo delata."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
    bm.free()


def vertex_uv(obj, name, uv):
    layer = obj.data.uv_layers.new(name=name)
    idx = np.empty(len(obj.data.loops), dtype=np.int32)
    obj.data.loops.foreach_get("vertex_index", idx)
    layer.data.foreach_set("uv", uv[idx].ravel())


def material(name, color):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = 0.35
    return m


def bind(obj, stage, rig, weights):
    for i, bone in enumerate(stage.BONES):
        group = obj.vertex_groups.new(name=bone)
        for v in np.nonzero(weights[:, i] > 0.004)[0]:
            group.add([int(v)], float(weights[v, i]), "REPLACE")
    obj.parent = rig
    obj.modifiers.new("Armature", "ARMATURE").object = rig


def build_rig(stage, collection):
    arm = bpy.data.armatures.new(stage.id + "_rig")
    rig = bpy.data.objects.new(stage.id + "_rig", arm)
    collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    rest = stage.rest()
    for name in stage.BONES:
        b = arm.edit_bones.new(name)
        head = to_blender(rest[name][None])[0]
        b.head = Vector(head)
        # Todos los huesos apuntan igual: en el motor las rotaciones quedan en ejes del mundo.
        b.tail = Vector(head) + Vector((0, 0, 0.07))
        parent = stage.PARENT[name]
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def face_patch(stage, field, cols=76, rows=60):
    """Malla que sigue la curvatura frontal: ahí el motor dibuja ojos, párpados, cejas y boca."""
    rx, ry, rz = stage.r
    verts, uv = [], []
    for j in range(rows + 1):
        for i in range(cols + 1):
            u, v = i / cols, j / rows
            x = (u * 2 - 1) * FACE["half"] * rx
            y = (FACE["bottom"] + (FACE["top"] - FACE["bottom"]) * v) * ry
            z = rz * 1.6
            p = stage.center + np.array([x, y, z])
            for _ in range(60):
                d = float(field(p[None])[0])
                if d < 0.0004:
                    break
                p = p - np.array([0, 0, d * 0.8])
            verts.append(p + gradient(field, p[None])[0] * 0.0035)
            uv.append((u, v))
    n = cols + 1
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(rows) for i in range(cols)]
    return np.array(verts), faces, np.array(uv)


def pose_actions(rig):
    """Acciones de control para comprobar deformaciones al abrir el archivo en Blender."""
    poses = {
        "check_wave": {"armR": (0, 0, 1.2), "foreR": (0, 0, 0.6), "head": (0, 0, -0.12)},
        "check_reach": {"armR": (-1.1, 0, 0), "armL": (-1.1, 0, 0), "gripR": (-0.9, 0, 0), "gripL": (-0.9, 0, 0)},
        "check_step": {"legR": (-0.7, 0, 0), "legL": (0.5, 0, 0), "footR": (0.4, 0, 0), "hips": (0, 0, 0.08)},
    }
    rig.animation_data_create()
    for name, pose in poses.items():
        action = bpy.data.actions.new(f"{rig.name}_{name}")
        action.use_fake_user = True
        rig.animation_data.action = action
        for frame, k in ((1, 0), (12, 1), (30, 1), (42, 0)):
            for bone, (rx, ry, rz) in pose.items():
                b = rig.pose.bones[bone]
                b.rotation_mode = "XYZ"
                # Ejes del motor (y arriba) a ejes de Blender (z arriba).
                b.rotation_euler = (rx * k, -rz * k, ry * k)
                b.keyframe_insert("rotation_euler", frame=frame)
    for b in rig.pose.bones:
        b.rotation_euler = (0, 0, 0)
    rig.animation_data.action = None


def export(stage, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    path = OUT / f"{stage.id}_v02.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_animations=False,
        export_materials="NONE", export_skins=True, export_def_bones=False, export_influence_nb=4, export_attributes=False,
        export_extras=True, export_draco_mesh_compression_enable=False,
    )
    return path


def build(index):
    stage = Stage(index)
    collection = bpy.data.collections.new(stage.id)
    bpy.context.scene.collection.children.link(collection)
    rig = build_rig(stage, collection)
    reach = max(stage.hand[0] + stage.arm["hand"] * 1.7, stage.r[0] * 1.9)
    top = stage.center[1] + max(stage.r[1] * 0.42 + stage.data["tip"]["height"] * 1.1, *(l[1] * stage.r[1] + l[2] for l in stage.data["licks"])) + 0.08
    objects = [rig]
    skin_mat, face_mat = material("M_fire_skin", (1, 0.55, 0.05)), material("M_face", (0.12, 0.05, 0.03))
    report = []
    for name, with_tip, quads in (("skin", True, 20000), ("skin_covered", False, 11000)):
        field = lambda p, w=with_tip: stage.body(p, w)
        v, f = field_mesh(field, [-reach, -0.05, -stage.r[2] - 0.5], [reach, top + 0.1 if with_tip else stage.center[1] + stage.r[1] + 0.09, stage.r[2] + 0.22], 0.0115)
        obj = make_object(f"{stage.id}_{name}", v, f, collection)
        simplify(obj, field, quads)
        p = positions(obj)
        normal = gradient(field, p)
        ao = np.clip(field(p + normal * 0.07) / 0.07, 0, 1)
        # Calor por mechón: 0 en el cuerpo y 1 en cada punta, no solo en la más alta.
        level = ss(stage.center[1] + stage.r[1] * 0.62, top - 0.05, p[:, 1])
        if with_tip:
            level = np.maximum(level, stage.licks(p)[1] * 0.95)
        vertex_uv(obj, "heat", np.stack([ao, 1 - level], axis=1))
        obj.data.materials.append(skin_mat)
        bind(obj, stage, rig, stage.weights(p))
        objects.append(obj)
        report.append(f"{name}: {len(obj.data.polygons)} triángulos")
    v, f, t = face_patch(stage, stage.skull)
    obj = make_object(f"{stage.id}_face", v, f, collection)
    vertex_uv(obj, "face", np.stack([t[:, 0], 1 - t[:, 1]], axis=1))
    obj.data.materials.append(face_mat)
    bind(obj, stage, rig, stage.weights(positions(obj)))
    objects.append(obj)
    for o in objects[1:]:
        for poly in o.data.polygons:
            poly.use_smooth = True
    pose_actions(rig)
    path = export(stage, objects)
    print(f"{stage.id}: {'; '.join(report)}; {path.stat().st_size // 1024} KB", flush=True)
    return collection


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    only = [int(a) for a in sys.argv[1:]] or range(len(DATA["stages"]))
    for i in only:
        build(i)
    for n, c in enumerate(bpy.context.scene.collection.children):
        for o in c.objects:
            if o.type == "ARMATURE":
                o.location.x = n * 1.9
    if not sys.argv[1:]:
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "art/creatures/fireling.blend"), compress=True)
