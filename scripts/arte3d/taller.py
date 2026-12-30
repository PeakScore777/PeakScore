"""Taller de ilustración: escena de Blender, materiales, luz, dibujo por capas, contornos de cada parte y acabado de ilustración.
Cada lámina sale como varias imágenes que se pintan una sobre otra en el tablero y un contorno por estructura (para señalarla y nombrarla)."""
import os, sys, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, cv2, numpy as np
from mathutils import Vector
from sdf import *
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SALIDA = os.path.join(RAIZ, "public", "omegax", "laminas"); MANIF = os.path.join(RAIZ, "lib", "ai", "drawing", "plates.json"); TMP = "/tmp/laminas"; os.makedirs(SALIDA, exist_ok=True); os.makedirs(TMP, exist_ok=True)
def rgb(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)
def mixc(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
BORRADOR = "--borrador" in sys.argv; RETOQUE = "--retoque" in sys.argv  # retoque: reutiliza los renders ya hechos y repite solo el acabado

class Lamina:
    def __init__(s, clave, w, h, px, spp=96, transparente=True, vista="AgX", look="AgX - Medium High Contrast", exposicion=0.0):
        s.k, s.w, s.h = clave, w, h; s.px = px // 2 if BORRADOR else px; bpy.ops.wm.read_factory_settings(use_empty=True); s.s = sc = bpy.context.scene; sc.render.engine = "CYCLES"; c = sc.cycles; c.samples = spp // 4 if BORRADOR else spp; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False; sc.render.use_persistent_data = True
        sc.render.resolution_x = s.px; sc.render.resolution_y = round(s.px * h / w); sc.render.film_transparent = transparente; sc.view_settings.view_transform = vista; sc.view_settings.look = look; sc.view_settings.exposure = exposicion; W = bpy.data.worlds.new("w"); sc.world = W; W.use_nodes = True; s.fondo = W.node_tree.nodes["Background"]; s.parte = {}; s.capa = {}; s.mats = {}; s.t0 = time.time()
    def cielo(s, color, fuerza): s.fondo.inputs[0].default_value = (*color, 1); s.fondo.inputs[1].default_value = fuerza
    def luz(s, tipo, en, hacia, energia, color=(1, 1, 1), tam=1.0, capa=0):
        d = bpy.data.lights.new("l", tipo); d.energy = energia; d.color = color
        if tipo == "AREA": d.size = tam
        elif tipo == "SUN": d.angle = tam
        else: d.shadow_soft_size = tam
        o = bpy.data.objects.new("l", d); s.s.collection.objects.link(o); o.location = B(en); o.rotation_euler = (Vector(B(hacia)) - o.location).to_track_quat("-Z", "Y").to_euler(); o.name = f"luz{len(s.s.objects)}"; s.parte[o.name] = ""; s.capa[o.name] = capa; return o
    def camara(s, en, hacia, lente=50, orto=None, corre=(0, 0)):
        c = bpy.data.cameras.new("c"); c.lens = lente; c.clip_end = 5000; c.shift_x, c.shift_y = corre
        if orto: c.type = "ORTHO"; c.ortho_scale = orto
        o = bpy.data.objects.new("c", c); s.s.collection.objects.link(o); o.location = B(en); o.rotation_euler = (Vector(B(hacia)) - o.location).to_track_quat("-Z", "Y").to_euler(); s.s.camera = o; return o
    def mat(s, nombre, color=None, rug=.6, metal=0, sss=0, capa=0, var=0, varf=6, bump=0, bf=30, bd=4, emite=None, alfa=None, brillo=.5, onda=None, mancha=None, mapa=None):
        """Material con textura propia: `var` variación de color, `bump` relieve fino, `onda` vetas (dirección y frecuencia), `mancha` (color, cantidad, escala)."""
        if nombre in s.mats: return s.mats[nombre]
        m = bpy.data.materials.new(nombre); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = rug; b.inputs["Metallic"].default_value = metal; b.inputs["Specular IOR Level"].default_value = brillo; b.inputs["Coat Weight"].default_value = capa; b.inputs["Coat Roughness"].default_value = .18
        if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (.08, .03, .02); b.inputs["Subsurface Scale"].default_value = .5
        co = N.new("ShaderNodeTexCoord"); src = co.outputs["Object"]
        if color is None: a = N.new("ShaderNodeVertexColor"); a.layer_name = "col"; out = a.outputs[0]
        else: a = N.new("ShaderNodeRGB"); a.outputs[0].default_value = (*(rgb(color) if isinstance(color, str) else color), 1); out = a.outputs[0]
        if mapa is not None: t = N.new("ShaderNodeTexImage"); t.image = mapa; out = t.outputs[0]
        def ruido(f, d=5, r=.55): n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = f; n.inputs["Detail"].default_value = d; n.inputs["Roughness"].default_value = r; L.new(src, n.inputs["Vector"]); return n.outputs[0]
        if mancha:
            c2, cant, esc = mancha; r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = 1 - cant - .12; r.color_ramp.elements[1].position = 1 - cant + .12; L.new(ruido(esc, 8, .62), r.inputs[0]); mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; L.new(r.outputs[0], mx.inputs["Factor"]); L.new(out, mx.inputs[6]); mx.inputs[7].default_value = (*rgb(c2), 1); out = mx.outputs[2]
        if var: h = N.new("ShaderNodeHueSaturation"); mr = N.new("ShaderNodeMapRange"); mr.inputs[1].default_value = .25; mr.inputs[2].default_value = .75; mr.inputs[3].default_value = 1 - var; mr.inputs[4].default_value = 1 + var; L.new(ruido(varf), mr.inputs[0]); L.new(mr.outputs[0], h.inputs["Value"]); L.new(out, h.inputs["Color"]); out = h.outputs[0]
        alt = None
        if onda:
            ej, fr, amp = onda; w = N.new("ShaderNodeTexWave"); w.bands_direction = ej; w.inputs["Scale"].default_value = fr; w.inputs["Distortion"].default_value = 3.5; w.inputs["Detail"].default_value = 3; L.new(src, w.inputs["Vector"]); alt = w.outputs[1]; h = N.new("ShaderNodeHueSaturation"); mr = N.new("ShaderNodeMapRange"); mr.inputs[3].default_value = 1 - amp; mr.inputs[4].default_value = 1 + amp * .4; L.new(alt, mr.inputs[0]); L.new(mr.outputs[0], h.inputs["Value"]); L.new(out, h.inputs["Color"]); out = h.outputs[0]
        L.new(out, b.inputs["Base Color"])
        if bump: bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .02; L.new(ruido(bf, bd, .6), bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
        if emite: b.inputs["Emission Color"].default_value = (*rgb(emite[0]), 1); b.inputs["Emission Strength"].default_value = emite[1]
        if alfa is not None: b.inputs["Alpha"].default_value = alfa
        s.mats[nombre] = m; return m
    def malla(s, nombre, V, T, mat, parte="", capa=0, C=None, liso=True, uv=None):
        me = bpy.data.meshes.new(nombre); V = np.asarray(V); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], -1).tolist(), [], T.tolist() if isinstance(T, np.ndarray) else T)
        if liso: me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        if C is not None: a = me.color_attributes.new("col", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.concatenate([C, np.ones((len(C), 1))], 1).astype("f").ravel())
        if uv is not None: l = me.uv_layers.new(name="u"); i = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", i); l.data.foreach_set("uv", np.asarray(uv)[i].astype("f").ravel())
        me.materials.append(mat); return s.pon(nombre, me, parte, capa)
    def pon(s, nombre, me, parte="", capa=0): o = bpy.data.objects.new(nombre, me); s.s.collection.objects.link(o); s.parte[o.name] = parte; s.capa[o.name] = capa; return o
    def copia(s, o, en, giro=0, esc=1.0, parte=None, capa=None, espejo=False): n = s.pon(o.name + "c", o.data, s.parte[o.name] if parte is None else parte, s.capa[o.name] if capa is None else capa); n.location = B(en); n.rotation_euler = (0, 0, giro); n.scale = (-esc if espejo else esc, esc, esc); return n
    def punto(s, P):
        from bpy_extras.object_utils import world_to_camera_view as w2c; bpy.context.view_layer.update(); L = []
        for p in P: q = w2c(s.s, s.s.camera, Vector(B(p))); L.append([round(q.x * s.w, 1), round((1 - q.y) * s.h, 1)])
        return L
    # ── imágenes ──
    def _render(s, f, spp=None, crudo=False):
        if RETOQUE and os.path.exists(f): return cv2.imread(f, cv2.IMREAD_UNCHANGED)
        r = s.s.render; r.filepath = f; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; r.image_settings.color_depth = "16" if crudo else "8"; v = s.s.view_settings; old = (v.view_transform, v.look, v.exposure, s.s.cycles.samples, s.s.cycles.use_denoising)
        if crudo: v.look = "None"; v.view_transform = "Raw"; v.exposure = 0; s.s.cycles.samples = 1; s.s.cycles.use_denoising = False
        bpy.ops.render.render(write_still=True)
        if crudo: v.view_transform = old[0]; v.look = old[1]; v.exposure, s.s.cycles.samples, s.s.cycles.use_denoising = old[2:]
        return cv2.imread(f, cv2.IMREAD_UNCHANGED)
    def ver(s, capas):
        for o in s.s.objects:
            if o.name in s.capa: o.hide_render = not capas(s.capa[o.name])
    def pinta(s, nombre, capas): s.ver(capas); im = s._render(f"{TMP}/{s.k}-{nombre}.png"); print(s.k, nombre, round(time.time() - s.t0), "s", flush=True); return im
    def guias(s, capas, n=''):
        """Dos pasadas sin luz: quién es quién (contornos) y hacia dónde mira cada superficie (línea de tinta)."""
        s.ver(capas); ids = {}; em = lambda n: (lambda m: (m, m.node_tree))(bpy.data.materials.new(n)); fondo = s.fondo.inputs[1].default_value; s.fondo.inputs[1].default_value = 0; old = {}
        names = sorted({p for p in s.parte.values()}); pal = {p: (i + 1) for i, p in enumerate(names)}
        def flat(nb, fn): m, nt = em(nb); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new("ShaderNodeOutputMaterial"); e = nt.nodes.new("ShaderNodeEmission"); nt.links.new(e.outputs[0], o.inputs[0]); fn(nt, e); return m
        def color(c): return lambda nt, e: e.inputs[0].default_value.__setitem__(slice(0, 3), c)
        mats = {p: flat("id" + p, color((((i * 37) % 256) / 255, ((i * 91) % 256) / 255, ((i * 151) % 256) / 255))) for p, i in pal.items()}
        def nf(nt, e): g = nt.nodes.new("ShaderNodeNewGeometry"); a = nt.nodes.new("ShaderNodeVectorMath"); a.operation = "MULTIPLY_ADD"; a.inputs[1].default_value = a.inputs[2].default_value = (.5, .5, .5); nt.links.new(g.outputs["Normal"], a.inputs[0]); nt.links.new(a.outputs[0], e.inputs[0])
        nm = flat("nor", nf); obs = [o for o in s.s.objects if o.name in s.capa and o.type == "MESH"]; vl = s.s.view_layers[0]; vl.material_override = nm; nor = s._render(f"{TMP}/{s.k}-nor{n}.png", crudo=True); vl.material_override = None
        for o in obs:
            if o.material_slots: o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = mats[s.parte[o.name]]
        im = s._render(f"{TMP}/{s.k}-id{n}.png", crudo=True)
        for o in obs:
            if o.material_slots: o.material_slots[0].material = None; o.material_slots[0].link = "DATA"
        s.fondo.inputs[1].default_value = fondo; q = np.round(im[..., :3][..., ::-1] / 257).astype(int); lab = np.zeros(q.shape[:2], int)
        for p, i in pal.items(): c = ((i * 37) % 256, (i * 91) % 256, (i * 151) % 256); lab[(np.abs(q - c).max(-1) <= 2) & (im[..., 3] > 30000)] = i
        s.lab, s.pal, s.nor = lab, pal, nor[..., :3].astype("f") / 65535; return lab
    def tinta(s, ancho=1.0, fuerza=.55):
        n = cv2.GaussianBlur(s.nor, (0, 0), .8); g = sum(np.abs(cv2.Sobel(n[..., i], cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(n[..., i], cv2.CV_32F, 0, 1)) for i in range(3)); e = np.clip((g - .55) / 1.6, 0, 1); l = s.lab.astype("f"); b = np.zeros_like(e); b[1:] = np.maximum(b[1:], (l[1:] != l[:-1])); b[:, 1:] = np.maximum(b[:, 1:], (l[:, 1:] != l[:, :-1])); e = np.maximum(e * .8, b); return np.clip(cv2.GaussianBlur(e, (0, 0), .7 * ancho * s.px / 1400) * 1.5, 0, 1) * fuerza
    def contornos(s, minimo=.0006, maxn=3):
        H, W = s.lab.shape; out = {}
        for p, i in s.pal.items():
            if not p: continue
            m = cv2.morphologyEx((s.lab == i).astype("u1"), cv2.MORPH_CLOSE, np.ones((5, 5), "u1")); cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cs = sorted(cs, key=cv2.contourArea, reverse=True); L = []
            for n_, c in enumerate(cs[:maxn]):
                if n_ and cv2.contourArea(c) < W * H * minimo or len(c) < 3: continue
                a = cv2.approxPolyDP(c, W * .0022, True)[:, 0]; L.append([[round(float(x) * s.w / W, 1), round(float(y) * s.h / H, 1)] for x, y in a])
            if not L and (s.lab == i).any():  # muchas piezas diminutas (ribosomas): la mancha que forman juntas, donde son más
                g = cv2.dilate((s.lab == i).astype("u1"), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (max(5, W // 90) | 1,) * 2)); cs, _ = cv2.findContours(g, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cs = sorted(cs, key=cv2.contourArea, reverse=True)[:maxn]
                L = [[[round(float(x) * s.w / W, 1), round(float(y) * s.h / H, 1)] for x, y in cv2.approxPolyDP(c, W * .0022, True)[:, 0]] for c in cs if len(c) >= 3]
            if L: out[p] = L
        return out
    def ancla(s, p):
        """El punto más adentro de la parte: ahí toca su nombre."""
        m = (s.lab == s.pal[p]).astype("u1"); q_, c_, st_, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), "u1"))); m = m * (c_ == 1 + int(np.argmax(st_[1:, 4]))).astype("u1") if q_ > 1 else m; d = cv2.distanceTransform(cv2.copyMakeBorder(m, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0), cv2.DIST_L2, 5)[1:-1, 1:-1]; y, x = np.unravel_index(np.argmax(d), d.shape); H, W = m.shape; return [round(float(x) * s.w / W, 1), round(float(y) * s.h / H, 1)]
    def guarda(s, pasos, extra=None, calidad=84):
        """`pasos`: lista de imágenes BGRA acumuladas, una por capa. Cada una se guarda solo donde cambia respecto de la anterior."""
        from PIL import Image
        out = []; ant = None
        for i, im in enumerate(pasos):
            if im is None: out.append(None); continue
            H, W = im.shape[:2]
            if ant is None: a = im[..., 3] > 3; d = im
            else: dif = np.abs(im.astype(int) - ant.astype(int)).max(-1); a = cv2.dilate((cv2.GaussianBlur(dif.astype("f"), (0, 0), 1.2) > 4).astype("u1"), np.ones((7, 7), "u1")) > 0; q = cv2.GaussianBlur(a.astype("f"), (0, 0), 1.6); d = im.copy(); d[..., 3] = (np.minimum(1, q * 1.6) * im[..., 3]).astype("u1")
            ant = im; ys, xs = np.nonzero(a)
            if not len(ys): out.append(None); continue
            x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; f = f"{s.k}-{i}.webp"; pil = Image.fromarray(cv2.cvtColor(d[y0:y1, x0:x1], cv2.COLOR_BGRA2RGBA)); pil = pil.convert("RGB") if d[y0:y1, x0:x1, 3].min() == 255 else pil; pil.save(os.path.join(SALIDA, f), quality=calidad, method=5, alpha_quality=90); out.append({"f": f, "b": [round(v, 1) for v in (x0 * s.w / W, y0 * s.h / H, (x1 - x0) * s.w / W, (y1 - y0) * s.h / H)]})
        import fcntl; cerrojo = open("/tmp/plates.lock", "w"); fcntl.flock(cerrojo, fcntl.LOCK_EX); man = json.load(open(MANIF)) if os.path.exists(MANIF) else {}  # dos láminas a la vez no se pisan
        man[s.k] = {"w": s.w, "h": s.h, "pasos": out, "partes": s.contornos(), "anclas": {p: s.ancla(p) for p in s.pal if p and (s.lab == s.pal[p]).any()}, **(extra or {})}
        if not BORRADOR: json.dump(man, open(MANIF, "w"), separators=(",", ":"), ensure_ascii=False)
        cerrojo.close(); print(s.k, "KB", sum(os.path.getsize(os.path.join(SALIDA, o["f"])) for o in out if o) // 1024, "total", round(time.time() - s.t0), "s", flush=True)
def B(p): return (float(p[0]), -float(p[2]), float(p[1]))
def oscurece(im, e, color=(28, 18, 30)):
    o = im.astype("f"); c = np.array(color, "f"); a = e[..., None]; o[..., :3] = o[..., :3] * (1 - a) + (o[..., :3] * .25 + c * .75 * .6) * a; return np.clip(o, 0, 255).astype("u1")
