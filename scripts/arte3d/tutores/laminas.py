"""Retratos de respaldo (sin WebGL) y hojas de presentación. python laminas.py simon|abril carpeta"""
import sys, os; AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from escena import *; from PIL import Image
q, out = sys.argv[1:3]; J = json.load(open(f"/tmp/{q}-poses.json")); bones, ids, P = pickle.load(open(f"/tmp/{q}.pkl", "rb")); bpy.ops.wm.read_factory_settings(use_empty=True); arm, obs = montar(q, bones, ids, P); estudio(); PUB = os.path.join(AQUI, "..", "..", "..", "public", "omegax", "profes"); os.makedirs(out, exist_ok=True)
def pose(clip, t=30, g=None, vis=None): c = J["clips"][clip][min(t, len(J["clips"][clip]) - 1)]; posar(arm, obs, {**c["j"], **(J["gestos"][g] if g else {})}, J["visemas"][vis] if vis else c["m"])
for n, clip in (("neutral", "reposo"), ("feliz", "animar"), ("atento", "escuchar"), ("pensando", "pensar")):
    pose(clip, 22); f = f"/tmp/{q}-{n}.png"; foto(f, 0, -.60, 2.90, 517, 550, 48); Image.open(f).save(os.path.join(PUB, f"{q}-{n}.webp"), quality=86, method=6)
R = math.pi / 2; V = [("reposo", 0), ("reposo", R), ("reposo", -R), ("reposo", -.65), ("reposo", math.pi), ("saludar", 0)]; F = [("reposo", None), ("escuchar", None), ("pensar", None), ("sorpresa", None), ("reir", None), ("hablar", "A")]
S = Image.new("RGB", (6 * 460, 560 + 2 * 460), "#f6f1e7"); paste = lambda f, x, y: S.paste(Image.open(f).convert("RGBA"), (x, y), Image.open(f).convert("RGBA"))
for i, (c, a) in enumerate(V): pose(c, 30); f = f"/tmp/{q}-v{i}.png"; foto(f, a, -.62, 2.95, 460, 560, 48); paste(f, i * 460, 0)
for i, (c, v) in enumerate(F): pose(c, 18, vis=v); f = f"/tmp/{q}-f{i}.png"; foto(f, 0 if i % 2 == 0 else -.28, -.02, 1.45, 460, 460, 48); paste(f, i * 460, 560)
for i, (m, g) in enumerate((({"sonrisaI": .45, "sonrisaD": .45, "cierra": 1}, "rest"), ({"sonrisaI": .85, "sonrisaD": .85, "cierra": 1, "mejillas": .5, "guinoI": .15, "guinoD": .15}, "rest"), ({"sonrisaI": 1.05, "sonrisaD": 1.05, "dientes": .55, "abre": .22, "mejillas": .85, "guinoI": .35, "guinoD": .35, "cejaI": .2, "cejaD": .2}, "rest"), ("O", "rest"), ("MBP", "rest"), ("FV", "rest"))):
    posar(arm, obs, J["gestos"][g], J["visemas"][m] if isinstance(m, str) else m); f = f"/tmp/{q}-s{i}.png"; foto(f, 0, -.02, 1.45, 460, 460, 48); paste(f, i * 460, 1020)
S.save(os.path.join(out, f"{q}-hoja.png"))
