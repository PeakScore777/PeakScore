"""Anota las secuencias completas (mitosis y fichas) y escribe el manifiesto que lee la aplicación."""
import json, os, glob
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); f = os.path.join(d, "lib", "ai", "drawing", "plates.json"); m = json.load(open(f))
for k, n in (("mitosis", 49), ("mitosis-vegetal", 49), ("dominoes-1914", 73)):
    if len(glob.glob(os.path.join(d, "public", "omegax", "laminas", f"{k}-t*.webp"))) >= n: m[k] = {"cuadros": {"n": n, "por": 8}}
json.dump(m, open(f, "w"), separators=(",", ":"), ensure_ascii=False); open(f.replace(".json", ".ts"), "w").write("/** Written by scripts/arte3d (cuadros.py): what each painted picture holds. Do not edit by hand. */\nconst plates = " + json.dumps(m, separators=(",", ":"), ensure_ascii=False) + ";\nexport default plates;\n"); print(list(m))
