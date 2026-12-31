"""python exportar.py simon|abril → fuente/<q>.blend (editable, con clips), fuente/<q>-animado.glb y /tmp/<q>-clase.glb (sin clips; la clase mueve los huesos en vivo)."""
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from escena import *
q = sys.argv[1]; F = os.path.join(AQUI, "fuente"); os.makedirs(F, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); bones, ids, P = pickle.load(open(f"/tmp/{q}.pkl", "rb")); arm, obs = montar(q, bones, ids, P); J = json.load(open(f"/tmp/{q}-poses.json"))
sc = bpy.context.scene; sc.render.fps = 24
def glb(path, anim): bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_skins=True, export_morph=True, export_morph_normal=True, export_try_sparse_sk=True, export_animations=anim, export_animation_mode="NLA_TRACKS", export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_tangents=False, export_image_format="AUTO", export_def_bones=False, export_rest_position_armature=True, export_optimize_animation_size=True, export_extras=False)
posar(arm, obs, {}, {}); glb(f"/tmp/{q}-clase.glb", False)
arm.animation_data_create(); sk = [o for o in obs.values() if o.data.shape_keys]
for clip, cu in J["clips"].items():
    a = bpy.data.actions.new(f"{q}-{clip}"); a.use_fake_user = True; arm.animation_data.action = a
    for o in sk: o.data.shape_keys.animation_data_create(); b = bpy.data.actions.new(f"{o.name}-{clip}"); o.data.shape_keys.animation_data.action = b
    for i, c in enumerate(cu):
        posar(arm, obs, c["j"], c["m"])
        for n in c["j"]:
            if n in arm.pose.bones: arm.pose.bones[n].keyframe_insert("rotation_quaternion", frame=1 + i * 2)
        for o in sk:
            for k in o.data.shape_keys.key_blocks[1:]: k.keyframe_insert("value", frame=1 + i * 2)
    for ad, x in [(arm.animation_data, a)] + [(o.data.shape_keys.animation_data, o.data.shape_keys.animation_data.action) for o in sk]: t = ad.nla_tracks.new(); t.name = clip; s = t.strips.new(clip, 1, x); t.mute = clip != "reposo"; ad.action = None
glb(os.path.join(F, f"{q}-animado.glb"), True); posar(arm, obs, {}, J["neutral"]); estudio(); foto_ = bpy.context.scene.camera; foto_.data.sensor_fit = "VERTICAL"; foto_.data.sensor_height = 24; foto_.data.lens = 24 * 12 / 2.8; foto_.location = (0, -12, -.45); foto_.rotation_euler = (math.pi / 2, 0, 0); sc.frame_end = 97
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(F, f"{q}.blend"), compress=True)
