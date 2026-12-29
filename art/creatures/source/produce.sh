#!/usr/bin/env bash
# Produce los modelos: .blend editable + .glb comprimidos. BLENDER_PY = python con `bpy`; NODE_PATH = @gltf-transform.
set -euo pipefail
cd "$(dirname "$0")"
"${BLENDER_PY:-python3}" build_fireling.py
[ -f build_pets.py ] && "${BLENDER_PY:-python3}" build_pets.py
cd ../../.. && node art/creatures/source/compress.mjs public/creatures/*.glb
