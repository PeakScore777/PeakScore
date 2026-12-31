"""Pasa las piezas a Blender: mallas con pesos, músculos (Shape Keys), armazón, materiales y luces."""
import bpy, mathutils, math, os, pickle, json, sys
import numpy as np
B = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
LISO = {"piel": (.50, 0, .35), "tela": (.92, 0, .2), "pelo": (.46, 0, .4), "ojo": (.10, 0, .5), "diente": (.25, 0, .45), "metal": (.27, .85, .5), "objeto": (.42, 0, .45), "brillo": (1, 0, 0)}
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, 1) ** (1 / 2.4) - .055)
def material(q, k, p):
    m = bpy.data.materials.new(q + "-" + (k if p["tex"] is not None else p["mat"])); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; r, me, sp = LISO[p["mat"]]; b.inputs["Roughness"].default_value = r; b.inputs["Metallic"].default_value = me; b.inputs["Specular IOR Level"].default_value = sp; vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Color"
    if p["mat"] == "piel": b.inputs["Subsurface Weight"].default_value = .22; b.inputs["Subsurface Radius"].default_value = (1, .35, .18); b.inputs["Subsurface Scale"].default_value = .03
    if p["mat"] == "brillo": b.inputs["Emission Color"].default_value = (1, 1, 1, 1); b.inputs["Emission Strength"].default_value = 1
    if p["tex"] is not None:
        t = (srgb(p["tex"]) * 255).round().astype(np.uint8); h, w = t.shape[:2]; im = bpy.data.images.new(q + "-" + k, w, h); im.pixels.foreach_set((np.dstack([t[::-1], np.full((h, w, 1), 255, np.uint8)]) / 255).astype(np.float32).ravel()); im.pack(); n = nt.nodes.new("ShaderNodeTexImage"); n.image = im; mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1; nt.links.new(n.outputs[0], mx.inputs[6]); nt.links.new(vc.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs["Base Color"])
    else: nt.links.new(vc.outputs[0], b.inputs["Base Color"])
    return m
def montar(q, bones, ids, P):
    sc = bpy.context.scene; a = bpy.data.armatures.new(q + "-armazon"); arm = bpy.data.objects.new(q, a); sc.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT"); kids = {}
    for n, pa, c in bones: kids.setdefault(pa, []).append((n, c))
    for n, pa, c in bones:
        e = a.edit_bones.new(n); h = mathutils.Vector(B(np.asarray([c]))[0]); e.head = h; ch = [k for k in kids.get(n, []) if not k[0].startswith("ojo") and n != "base"]
        t = mathutils.Vector(B(np.asarray([ch[min(2, len(ch) - 1)][1]]))[0]) if ch else (h + (mathutils.Vector((0, 0, .5)) if n in ("base", "cabeza") else mathutils.Vector((0, -.15, 0)) if n.startswith("ojo") else (h - a.edit_bones[pa].head) * .8)); e.tail = t
        if pa: e.parent = a.edit_bones[pa]
    bpy.ops.object.mode_set(mode="OBJECT"); mats, obs = {}, {}
    for k, p in P.items():
        me = bpy.data.meshes.new(q + "-" + k); me.from_pydata(B(p["V"]).tolist(), [], p["T"].tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(p["T"]), bool)); n = len(p["V"]); at = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); sh = p.get("A"); C = p["C"] if sh is None else p["C"] * sh; at.data.foreach_set("color", np.c_[C, np.ones(n) if sh is None else sh[:, -1] ** .8].astype(np.float32).ravel())
        if p["tex"] is not None: uv = me.uv_layers.new(name="UV"); l = np.empty(len(me.loops), "i"); me.loops.foreach_get("vertex_index", l); uv.data.foreach_set("uv", p["uv"][l].astype(np.float32).ravel())
        me.normals_split_custom_set_from_vertices(B(p["N"]).tolist()); key = k if p["tex"] is not None else p["mat"]
        if key not in mats: mats[key] = material(q, k, p)
        me.materials.append(mats[key]); o = bpy.data.objects.new(q + "-" + k, me); sc.collection.objects.link(o); obs[k] = o; x, y, w = p["B"]; g = {}; w = np.asarray(w, float); names = [b[0] for b in bones]
        for bi in np.unique(np.r_[x, y]):
            g = o.vertex_groups.new(name=names[bi]); W = (x == bi) * (1 - w) + (y == bi) * w
            for lv in np.unique(np.round(W[W > .004], 2)): g.add(np.nonzero(np.round(W, 2) == lv)[0].tolist(), float(lv), "REPLACE")
        if p["M"]:
            o.shape_key_add(name="Basis")
            for m, D in p["M"].items():
                if np.abs(D).max() < 1e-4: continue
                sk = o.shape_key_add(name=m, from_mix=False); sk.data.foreach_set("co", B(p["V"] + D).astype(np.float32).ravel())
        o.parent = arm; md = o.modifiers.new("Armature", "ARMATURE"); md.object = arm
    return arm, obs
CONV = mathutils.Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # y arriba → z arriba
def posar(arm, obs, joints, mus):
    for b in arm.pose.bones: b.rotation_mode = "QUATERNION"; b.rotation_quaternion = (1, 0, 0, 0)
    for n, q in joints.items():
        if n not in arm.pose.bones: continue
        R = arm.data.bones[n].matrix_local.to_3x3(); Q = CONV @ mathutils.Quaternion((q[3], q[0], q[1], q[2])).to_matrix() @ CONV.transposed(); arm.pose.bones[n].rotation_quaternion = (R.transposed() @ Q @ R).to_quaternion()
    for o in obs.values():
        if o.data.shape_keys:
            for k in o.data.shape_keys.key_blocks[1:]: k.value = 0; k.slider_min = -1; k.slider_max = 2; k.value = mus.get(k.name, 0)
def estudio(exp=1.0):
    sc = bpy.context.scene
    def light(loc, e, s, c): l = bpy.data.lights.new("luz", "AREA"); l.energy = e * exp; l.size = s; l.color = c; o = bpy.data.objects.new("luz", l); o.location = loc; sc.collection.objects.link(o); o.rotation_euler = (mathutils.Vector((0, 0, -.4)) - o.location).to_track_quat("-Z", "Y").to_euler()
    light((-1.9, -3.0, 2.0), 105, 1.6, (1, .95, .88)); light((2.6, -2.4, .4), 38, 2.2, (.90, .95, 1)); light((1.6, 2.4, 2.0), 110, 1.4, (1, .95, .9)); light((-2.2, 2.0, 1.2), 55, 1.4, (.95, .97, 1)); w = bpy.data.worlds.new("mundo"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, .985, .96, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    c = bpy.data.cameras.new("camara"); o = bpy.data.objects.new("camara", c); sc.collection.objects.link(o); sc.camera = o; sc.render.engine = "CYCLES"; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"
def foto(path, ang=0.0, y=-.55, alto=2.8, w=640, h=760, spp=24, x=0.0, alza=.12):
    sc = bpy.context.scene; o = sc.camera; D = 12; o.data.sensor_fit = "VERTICAL"; o.data.sensor_height = 24; o.data.lens = 24 * D / alto; t = mathutils.Vector((x, 0, y)); o.location = t + mathutils.Vector((D * math.sin(ang), -D * math.cos(ang), alza)); o.rotation_euler = (t - o.location).to_track_quat("-Z", "Y").to_euler(); sc.cycles.samples = spp; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
