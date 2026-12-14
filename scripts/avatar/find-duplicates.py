#!/usr/bin/env python3
"""Detecta piezas y variantes que se ven iguales para no venderlas dos veces.

Dibuja cada pieza (y cada variante) en reposo mirando a las 4 direcciones y
compara las imágenes. Dos piezas son "iguales" si sus píxeles coinciden o casi
(diferencia media muy baja). Escribe scripts/avatar/duplicates.json:
  { "pieces": { idRepetido: idQueSeQueda }, "variants": { id: [variantesRepetidas] } }
Uso: python3 scripts/avatar/find-duplicates.py
"""
import hashlib, json, os
from PIL import Image, ImageChops

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LPC = os.path.join(ROOT, "public", "avatar-assets", "lpc")
ANIMS = ["idle", "walk", "run"]

def layer_file(item, layer, body_type, variant):
    path = layer["p"] if isinstance(layer["p"], str) else layer["p"].get(body_type)
    if not path:
        return None
    if "${" in path:
        for table in item.get("rp", {}).values():
            value = next(iter(table.values()))
            path = path.replace(path[path.index("${"):path.index("}") + 1], value)
    mask = layer["a"] if isinstance(layer["a"], int) else layer["a"].get(body_type, 0)
    if layer.get("o"):
        return None
    anim = next((a for i, a in enumerate(ANIMS) if mask & (1 << i)), None)
    if anim is None:
        return None
    return f"{path}{anim}/{variant}.png" if variant else f"{path}{anim}.png"

def render(item, variant):
    body_type = "male" if "male" in item["b"] else item["b"][0]
    canvas = Image.new("RGBA", (256, 64))
    for layer in sorted(item["l"], key=lambda l: l["z"]):
        rel = layer_file(item, layer, body_type, variant)
        if not rel:
            continue
        try:
            sheet = Image.open(os.path.join(LPC, "spritesheets", rel)).convert("RGBA")
        except FileNotFoundError:
            continue
        for d in range(4):
            if sheet.height >= (d + 1) * 64:
                canvas.alpha_composite(sheet.crop((0, d * 64, 64, d * 64 + 64)), (d * 64, 0))
    return canvas

def close(a, b):
    """Casi idénticas: difieren en muy pocos píxeles respecto al tamaño de la pieza."""
    diff = ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 24 else 0)
    changed = sum(1 for v in diff.tobytes() if v)
    opaque = sum(1 for v in a.getchannel("A").tobytes() if v)
    return changed <= max(3, opaque * 0.01)

def main():
    catalog = json.load(open(os.path.join(LPC, "catalog.json"), encoding="utf-8"))
    items = catalog["items"]
    pieces, variants = {}, {}
    kept = {}  # (type, group) -> [(id, image)]
    for item_id, item in items.items():
        first = item["v"][0]["id"].replace(" ", "_") if item.get("v") else ""
        img = render(item, first)
        if img.getbbox() is None:
            continue
        bucket = kept.setdefault((item["t"], item["g"]), [])
        twin = next((kid for kid, kimg in bucket if close(img, kimg)), None)
        if twin:
            pieces[item_id] = twin
        else:
            bucket.append((item_id, img))
        if item.get("v") and len(item["v"]) > 1:
            seen, repeated = {}, []
            for v in item["v"]:
                vimg = render(item, v["id"].replace(" ", "_"))
                h = hashlib.md5(vimg.tobytes()).hexdigest()
                if h in seen:
                    repeated.append(v["id"])
                else:
                    seen[h] = v["id"]
            if repeated:
                variants[item_id] = repeated
    out = os.path.join(ROOT, "scripts", "avatar", "duplicates.json")
    json.dump({"pieces": pieces, "variants": variants}, open(out, "w"), indent=1, sort_keys=True, ensure_ascii=False)
    print(f"{len(pieces)} piezas repetidas, {sum(len(v) for v in variants.values())} variantes repetidas")
    for a, b in list(pieces.items())[:40]:
        print(" ", items[a]["n"], "=", items[b]["n"])

main()
