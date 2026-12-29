"""Prints the board illustrations. With `next dev` running:
python3 shoot-illustrations.py <mpfb.glb> <out dir> [base url] [shot ...]"""
import sys
from playwright.sync_api import sync_playwright
glb, out, base = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else "http://localhost:3100")
shots = sys.argv[4:] or "meridiano caras siete ciudad viernes tomas prueba represa mapa valle firma contrato inventario fragmentos aislada orden lampara rabia copia once reverso examen".split()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1600, "height": 626})
    pg.on("pageerror", lambda e: print("[pageerror]", str(e)[:300])); pg.on("console", lambda m: print("[c]", m.text[:300]) if m.type == "error" and "ERR_TUNNEL" not in m.text else None)
    pg.route("**/studio/researcher.glb", lambda r: r.fulfill(path=glb, content_type="model/gltf-binary"))
    for s in shots:
        pg.goto(f"{base}/dev/nemesis/illustrate?shot={s}"); pg.wait_for_function("window.__frames>3", timeout=120000)
        pg.add_style_tag(content="nextjs-portal{display:none}"); pg.screenshot(path=f"{out}/{s}.png", timeout=120000); print(s, flush=True)
    b.close()
# WebP keeps the graded inks smooth at a third of the weight of a palette PNG
from PIL import Image
import os
for s in shots:
    Image.open(f"{out}/{s}.png").convert("RGB").save(f"{out}/{s}.webp", quality=88, method=6)
    os.remove(f"{out}/{s}.png")
