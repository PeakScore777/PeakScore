"""room/ (from build-room.py) -> public/nemesis/room: denoised lightmap and reflections as webp, plus leds.json.
python3 pack-room.py <in> <out>      (room.glb is compressed by pack-room.mjs)"""
import sys, os, shutil
import numpy as np
os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import cv2
import bpy
I, O = sys.argv[1], sys.argv[2]; os.makedirs(O, exist_ok=True)
lm = np.load(I + "/lightmap.npy").astype(np.float32); R = lm.shape[0]
def denoise(lm):
    """Open Image Denoise, through Blender's compositor (what light bakers do)."""
    s = bpy.context.scene; im = bpy.data.images.new("lm", R, R, float_buffer=True); a = np.ones((R, R, 4), "f4"); a[..., :3] = lm[::-1]; im.pixels.foreach_set(a.ravel()); im.update()
    ng = bpy.data.node_groups.new("c", "CompositorNodeTree"); s.compositing_node_group = ng; ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    i = ng.nodes.new("CompositorNodeImage"); i.image = im; d = ng.nodes.new("CompositorNodeDenoise"); o = ng.nodes.new("NodeGroupOutput"); ng.links.new(i.outputs[0], d.inputs[0]); ng.links.new(d.outputs[0], o.inputs[0])
    s.render.resolution_x = s.render.resolution_y = R; s.render.resolution_percentage = 100; s.render.image_settings.file_format = "OPEN_EXR"; s.render.engine = "CYCLES"; s.cycles.samples = 1
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(c); s.camera = c; s.render.filepath = os.path.abspath(I + "/dn.exr"); bpy.ops.render.render(write_still=True)
    r = bpy.data.images.load(s.render.filepath); p = np.empty(R*R*4, "f4"); r.pixels.foreach_get(p); return np.maximum(p.reshape(R, R, 4)[::-1, :, :3], 0)
lm = denoise(lm)
SCALE = 2.4   # everything brighter (beside a lamp) is clipped: 8 bits go to the walls and the floor. RoomModel.LIGHT mirrors it.
scale = SCALE; x = lm / scale; m = np.maximum(x.max(2, keepdims=True), 1e-6); x = np.where(m > .7, x / m * (.7 + .3 * (1 - np.exp(-(m - .7) / .3))), x); x = np.clip(x, 0, 1)
print("irradiance p50 %.3f p98 %.3f" % (np.percentile(lm[lm.sum(2) > 0], 50), scale))
enc = np.where(x <= .0031308, x*12.92, 1.055*np.power(np.maximum(x, 1e-6), 1/2.4) - .055)
b = (enc*255 + .5).astype(np.uint8)
b = b[..., ::-1].copy()
for s_, n in ((2048, "2k"), (1024, "1k")): cv2.imwrite(f"{O}/light-{n}.webp", cv2.resize(b, (s_, s_), interpolation=cv2.INTER_AREA) if s_ != R else b, [cv2.IMWRITE_WEBP_QUALITY, 90])
im = bpy.data.images.load(os.path.abspath(I + "/env.exr")); w_, h_ = im.size; e = np.array(im.pixels[:], np.float32).reshape(h_, w_, 4)[::-1, :, 2::-1]; e = np.clip(e / 2.2, 0, 1); e = np.where(e <= .0031308, e*12.92, 1.055*np.power(np.maximum(e, 1e-6), 1/2.4) - .055)
cv2.imwrite(f"{O}/env.webp", (e*255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); shutil.copy(I + "/leds.json", O)
