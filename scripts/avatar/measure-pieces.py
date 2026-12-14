#!/usr/bin/env python3
"""Mide cuántos píxeles visibles tiene cada pieza del catálogo de avatares.

Se usa para fijar precios justos: unas mangas o un ribete cuestan menos que
una chaqueta completa. Dibuja cada pieza sola (de frente y de espaldas, en
reposo) con su primera variante y cuenta los píxeles opacos.

Uso: python3 scripts/avatar/measure-pieces.py
Escribe scripts/avatar/piece-metrics.json  ({id: área en píxeles}).
"""
import json
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LPC = os.path.join(ROOT, "public", "avatar-assets", "lpc")
ANIMS = ["idle", "walk", "run"]


def layer_file(item, layer, body_type, variant):
    path = layer["p"] if isinstance(layer["p"], str) else layer["p"].get(body_type)
    if not path:
        return None, False
    if "${" in path:
        # Cualquier valor válido sirve para medir (p. ej. la cabeza "male").
        for table in item.get("rp", {}).values():
            value = next(iter(table.values()))
            path = path.replace(path[path.index("${"):path.index("}") + 1], value)
    mask = layer["a"] if isinstance(layer["a"], int) else layer["a"].get(body_type, 0)
    if layer.get("o"):
        return f"{path}{variant}.png", True
    anim = next((a for i, a in enumerate(ANIMS) if mask & (1 << i)), None)
    if anim is None:
        return None, False
    if "v" in item:
        return f"{path}{anim}/{variant}.png", False
    return f"{path}{anim}.png", False


def measure(item):
    body_type = "male" if "male" in item["b"] else item["b"][0]
    variant = item["v"][0]["id"].replace(" ", "_") if item.get("v") else ""
    best = 0
    for direction in (2, 0):  # frente y espalda: las alas o capas se ven por detrás
        canvas = Image.new("RGBA", (64, 64))
        for layer in sorted(item["l"], key=lambda l: l["z"]):
            rel, oversize = layer_file(item, layer, body_type, variant)
            if not rel:
                continue
            try:
                sheet = Image.open(os.path.join(LPC, "spritesheets", rel)).convert("RGBA")
            except FileNotFoundError:
                continue
            if oversize:
                tile = sheet.crop((0, direction * 128, 128, direction * 128 + 128)).crop((32, 32, 96, 96))
            else:
                tile = sheet.crop((0, direction * 64, 64, direction * 64 + 64))
            canvas.alpha_composite(tile)
        area = sum(1 for a in canvas.getchannel("A").tobytes() if a > 0)
        best = max(best, area)
    return best


def main():
    catalog = json.load(open(os.path.join(LPC, "catalog.json"), encoding="utf-8"))
    metrics = {item_id: measure(item) for item_id, item in sorted(catalog["items"].items())}
    out = os.path.join(ROOT, "scripts", "avatar", "piece-metrics.json")
    with open(out, "w", encoding="utf-8") as handle:
        json.dump(metrics, handle, separators=(",", ":"), sort_keys=True)
    print(f"{len(metrics)} piezas medidas -> {os.path.relpath(out, ROOT)}")


if __name__ == "__main__":
    main()
