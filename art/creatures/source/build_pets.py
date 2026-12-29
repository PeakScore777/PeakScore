"""Las seis mascotas míticas: dragón, fénix, kitsune, león, lobo y salamandra.

Uso: python build_pets.py [dragon fenix kitsune leon lobo salamandra]   (requiere `bpy`)
Salida: art/creatures/pets.blend y public/creatures/<especie>_v03.glb
"""
import sys

import bpy

from pets import *  # noqa: F403
from pets import Pet, leg, quadruped
from sculpt import ROOT

q3 = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
SIDES = (("R", 1), ("L", -1))
mir = lambda p, s: V(p[0] * s, p[1], p[2])


def claws(pet, x, y, z, paw, bone, toes=3, group="claw", size=1.0):
    for i in range(toes):
        o = i - (toes - 1) / 2
        a = V(x + o * paw * 0.62, y + paw * 0.36, z + paw * (1.55 - abs(o) * 0.16))
        pet.loft(group, [a - [0, 0, 0.012], a + [0, 0.004, 0.018 * size], a + [0, -paw * 0.26, 0.036 * size]], lambda t: (0.0145 * size * (1 - t) ** 0.7,) * 2, bone, around=8, seg=6)


def jaw_zones(jaw, head):
    """La boca es lo que queda tapado con la mandíbula cerrada."""
    return (lambda p, n: ramp(jaw(p) + 0.012, 0.016) * (n[:, 1] < 0.35)), (lambda p, n: ramp(head(p) + 0.012, 0.016) * (n[:, 1] > -0.2))


def tongue(pet, a, b, w, bone="jaw"):
    a, b = V(*a), V(*b)
    pet.loft("tongue", [a, mix(a, b, 0.5) + [0, 0.008, 0], b], lambda t: (w * (1 - t ** 4) ** 0.5 * 0.98 + 0.002, w * 0.3 * (1 - t ** 4) ** 0.5 + 0.002), bone, around=12, seg=8)


# ================================================================ kitsune
def kitsune():
    pet = Pet("kitsune", 1.25)
    H = V(0, 0.78, 0.22)
    quadruped(pet, dict(hip_y=0.36, hip_z=-0.15, chest_y=0.38, chest_z=0.12, head=(0, 0.62, 0.17), jaw=(0, 0.69, 0.36), front_x=0.105, front_z=0.13, back_x=0.115, back_z=-0.17, leg_y=0.27))
    pet.bone("earR", "head", (0.17, 0.96, 0.16), True)
    c = Clay()
    c.tube([(0, 0.37, -0.2), (0, 0.375, -0.02), (0, 0.4, 0.13)], [(0.145, 0.14), (0.14, 0.135), (0.15, 0.155)], [(0, "hips"), (0.35, "hips"), (0.75, "chest"), (1, "chest")], "body", k=0.08)
    c.tube([(0, 0.44, 0.1), (0, 0.62, 0.18)], [0.125, 0.13], [(0, "chest"), (0.4, "neck"), (1, "head")], "body", k=0.1)
    # Pechera mullida en tres mechones
    for x, y, l in ((0, 0.4, 0.15), (0.07, 0.43, 0.11), (-0.07, 0.43, 0.11)):
        c.tube([(x * 0.7, y + 0.13, 0.2), (x, y + 0.04, 0.275), (x * 1.15, y - l * 0.55, 0.265)], [0.06, 0.052, 0.008], "chest", "bib", k=0.045)
    for x, z, r, b in ((0.105, 0.13, 0.055, ("frontR", "pawR")), (0.115, -0.17, 0.056, ("backR", "footR"))):
        at = len(c.prims)
        leg(c, x, 0.29, z, r, 0.07, b, "leg", thigh=0.105 if z < 0 else None)
        c.mirror(at, swap)
    c.blob(H, (0.285, 0.25, 0.245), "head", "head", k=0.08)
    at = len(c.prims)
    c.tube([(0.16, 0.77, 0.24), (0.27, 0.7, 0.2), (0.345, 0.64, 0.14)], [(0.1, 0.1), (0.075, 0.07), (0.008, 0.008)], "head", "cheek", k=0.07)
    c.tube([(0.15, 0.94, 0.17), (0.205, 1.1, 0.165), (0.255, 1.3, 0.135)], [(0.105, 0.05), (0.082, 0.04), (0.009, 0.009)], [(0, "head"), (0.25, "earR"), (1, "earR")], "ear", k=0.045, up=(0, 0, 1))
    c.mirror(at, swap)
    # Cuenco de la oreja
    at = len(c.prims)
    c.tube([(0.165, 1.0, 0.222), (0.2, 1.1, 0.21), (0.232, 1.2, 0.18)], [(0.06, 0.024), (0.048, 0.022), (0.012, 0.012)], "earR", "ear", k=0.02, up=(0, 0, 1), sub=True)
    c.mirror(at, swap)
    c.tube([(0, 0.725, 0.36), (0, 0.72, 0.48), (0, 0.73, 0.575)], [(0.125, 0.085), (0.072, 0.06), (0.036, 0.034)], "head", "muzzle", k=0.07)
    c.tube([(0, 0.99, 0.27), (0.015, 1.06, 0.3), (0.045, 1.13, 0.27)], [0.05, 0.034, 0.006], "head", "head", k=0.04)
    j = Clay()
    j.tube([(0, 0.695, 0.34), (0, 0.664, 0.44), (0, 0.672, 0.53)], [(0.1, 0.038), (0.07, 0.034), (0.034, 0.022)], "jaw", "jaw", k=0.02)
    upper, lower = jaw_zones(j, c)

    def paint(p, n, region):
        ax = np.abs(p[:, 0])
        face = np.minimum(blob_at(p, (0, 0.66, 0.46), (0.17, 0.115, 0.2)), np.minimum(blob_at(p * [0, 1, 1] + np.stack([ax, 0 * ax, 0 * ax], 1), (0.19, 0.69, 0.33), (0.15, 0.085, 0.2)), 9))
        bib = blob_at(p, (0, 0.36, 0.28), (0.145, 0.25, 0.17))
        belly = blob_at(p, (0, 0.2, 0.0), (0.1, 0.09, 0.3))
        brow = blob_at(np.stack([ax, p[:, 1], p[:, 2]], 1), (0.15, 0.955, 0.4), (0.036, 0.02, 0.12))
        leg_ = np.char.startswith(region, "leg")
        ear = region == "ear"
        inner = ramp(blob_at(q3(p), (0.2, 1.085, 0.21), (0.052 * 1.0, 0.135, 0.09)), 0.02) * ear * (n[:, 2] > 0)
        mark = np.minimum(blob_at(p, (0, 1.0, 0.42), (0.03, 0.09, 0.2)), blob_at(np.stack([ax, p[:, 1], p[:, 2]], 1), (0.055, 0.985, 0.42), (0.018, 0.05, 0.2)))
        mark = np.minimum(mark, np.minimum(blob_at(np.stack([ax, p[:, 1] + ax * 0.35, p[:, 2]], 1), (0.27, 0.8, 0.3), (0.06, 0.013, 0.2)), blob_at(np.stack([ax, p[:, 1] + ax * 0.35, p[:, 2]], 1), (0.26, 0.755, 0.3), (0.05, 0.011, 0.2))))
        return dict(
            light=np.maximum.reduce([ramp(np.minimum.reduce([face, bib, belly, brow])) * ~leg_ * ~ear, inner]),
            accent=np.maximum(ramp(p[:, 1] - 0.155 - 0.02 * np.sin(np.arctan2(p[:, 0] - np.sign(p[:, 0]) * 0.11, p[:, 2]) * 4), 0.05) * leg_, ramp(1.17 - p[:, 1] + 0.02 * np.sin(p[:, 0] * 60), 0.05) * ear * (inner < 0.4)),
            deep=ss(0.2, 1.0, n[:, 1]) * ss(0.5, 0.4, p[:, 1]) * 0.4, glow=ramp(mark, 0.03) * (region != "ear"), mouth=upper(p, n))

    pet.sculpt("body", c, 19000, paint, occluders=[j])
    pet.sculpt("jaw", j, 2200, lambda p, n, r: dict(light=1.0, mouth=lower(p, n)), cell=0.008, occluders=[c])
    tongue(pet, (0, 0.688, 0.37), (0, 0.69, 0.5), 0.034)
    nose = Clay().blob((0, 0.752, 0.6), (0.034, 0.026, 0.024), "head", "nose")
    pet.sculpt("nose", nose, 500, lambda p, n, r: {}, cell=0.006)
    for k, s in SIDES:
        pet.eye(c, mir((0.142, 0.825, 0.41), s), mir((0.36, 0.02, 0.93), s), (0.092, 0.112), "head", s)
    # Nueve colas: cada una con su curva y sus huesos. 0 es la central; luego se abren por pares.
    root = V(0, 0.42, -0.25)
    for i in range(9):
        side = 0 if i == 0 else (1 if i % 2 else -1)
        rank = (i + 1) // 2
        a = side * rank * 0.36
        size = 1 - rank * 0.055 + (0.03 if side > 0 else 0)
        rise = 1.12 - 0.17 * rank
        curl = -0.13 - 0.03 * rank if side <= 0 else 0.13 + 0.03 * rank
        d = V(math.sin(a), 0, -0.52 * math.cos(a) - 0.1)
        base = root + V(side * 0.022 * rank, -0.012 * rank, 0.02 - 0.006 * rank)
        pts = [base, base + (d * 0.2 + [0, 0.03, 0]) * size, base + (d * 0.42 + [0, 0.2 * rise, 0]) * size, base + (d * 0.56 + [curl * 0.35, 0.46 * rise, 0.0]) * size, base + (d * 0.58 + [curl * 0.1, 0.66 * rise, 0.03]) * size, base + (d * 0.52 + [-curl * 0.7, 0.86 * rise, 0.06]) * size]
        pet.chain(f"t{i}_", "hips", [pts[0], pts[1], pts[2], pts[3]])
        t = Clay()
        bones = [(0, f"t{i}_0"), (0.2, f"t{i}_1"), (0.42, f"t{i}_2"), (0.7, f"t{i}_3"), (1, f"t{i}_3")]
        t.tube(pts, [(0.032, 0.03), (0.062, 0.056), (0.108, 0.094), (0.122, 0.104), (0.082, 0.07), (0.009, 0.009)], bones, "tail", k=0.03)
        # Dos mechones que rompen la gota
        t.tube([pts[2] + [0.03, 0, 0], pts[3] + V(0.09 + curl * 0.2, -0.03, -0.02), pts[3] + V(0.15 + curl * 0.3, 0.14, -0.02)], [0.05, 0.05, 0.007], bones[2][1], "tail", k=0.05)
        t.tube([pts[2] + [-0.03, 0.02, 0], pts[3] + V(-0.09 + curl * 0.2, 0.0, 0.02), pts[3] + V(-0.14 + curl * 0.3, 0.18, 0.02)], [0.05, 0.05, 0.007], bones[2][1], "tail", k=0.05)
        axis = unit(pts[4] - pts[1])
        lo, hi = pts[1] @ axis, pts[5] @ axis

        def zones(p, n, r, axis=axis, lo=lo, hi=hi):
            h = (p @ axis - lo) / (hi - lo)
            wave = 0.05 * np.sin(np.arctan2(n[:, 0], n[:, 2]) * 4)
            return dict(light=ramp(0.8 + wave - h, 0.14), deep=ss(0.5, 0.0, h) * 0.8, glow=ss(0.5, 0.78, h) * 0.3)

        pet.sculpt(f"tail{i}", t, 1700, zones, cell=0.014)
    pet.chibi(1.27, 0.74, 0.24, 1.12)
    pet.export()


# ================================================================ dragón
def dragon():
    pet = Pet("dragon", 1.5)
    H = V(0, 0.9, 0.25)
    quadruped(pet, dict(hip_y=0.4, hip_z=-0.19, chest_y=0.45, chest_z=0.13, head=(0, 0.72, 0.17), jaw=(0, 0.79, 0.36), front_x=0.145, front_z=0.17, back_x=0.165, back_z=-0.19, leg_y=0.3))
    pet.bone("earR", "head", (0.23, 0.93, 0.13), True)
    spine = [V(0, 0.38, -0.3), V(0, 0.26, -0.5), V(0, 0.17, -0.7), V(0, 0.17, -0.9), V(0, 0.27, -1.06), V(0, 0.42, -1.12)]
    pet.chain("tail", "hips", spine[:5])
    tail_bones = [(0, "hips"), (0.12, "tail0"), (0.28, "tail1"), (0.48, "tail2"), (0.68, "tail3"), (0.88, "tail4"), (1, "tail4")]
    c = Clay()
    c.tube([(0, 0.4, -0.24), (0, 0.4, -0.03), (0, 0.46, 0.13)], [(0.185, 0.18), (0.185, 0.175), (0.19, 0.2)], [(0, "hips"), (0.35, "hips"), (0.75, "chest"), (1, "chest")], "body", k=0.1)
    c.tube([(0, 0.52, 0.12), (0, 0.64, 0.19), (0, 0.8, 0.22)], [0.15, 0.125, 0.14], [(0, "chest"), (0.45, "neck"), (1, "head")], "body", k=0.11)
    c.tube(spine, [0.145, 0.105, 0.078, 0.056, 0.038, 0.02], tail_bones, "tail", k=0.09)
    for x, z, b, th in ((0.145, 0.17, ("frontR", "pawR"), 0.095), (0.17, -0.19, ("backR", "footR"), 0.135)):
        at = len(c.prims)
        leg(c, x, 0.32, z, 0.07, 0.088, b, "leg", thigh=th)
        c.mirror(at, swap)
    c.blob(H, (0.27, 0.235, 0.24), "head", "head", k=0.08)
    # Hocico corto y ancho con narinas y arcos de ceja
    c.tube([(0, 0.85, 0.36), (0, 0.835, 0.49), (0, 0.84, 0.585)], [(0.17, 0.105), (0.132, 0.08), (0.098, 0.062)], "head", "muzzle", k=0.07)
    at = len(c.prims)
    c.blob((0.055, 0.895, 0.6), (0.036, 0.026, 0.034), "head", "muzzle", k=0.03)
    c.tube([(0.06, 1.0, 0.44), (0.15, 1.045, 0.4), (0.235, 1.0, 0.28)], [0.022, 0.034, 0.02], "head", "head", k=0.045)
    c.tube([(0.17, 0.83, 0.26), (0.25, 0.8, 0.16)], [0.085, 0.05], "head", "head", k=0.07)
    # Orejas-aleta
    c.tube([(0.21, 0.94, 0.15), (0.32, 1.0, 0.09), (0.43, 1.0, 0.0)], [(0.02, 0.065), (0.018, 0.062), (0.008, 0.009)], [(0, "head"), (0.25, "earR"), (1, "earR")], "ear", k=0.03)
    c.mirror(at, swap)
    at = len(c.prims)
    c.blob((0.058, 0.9, 0.634), (0.013, 0.01, 0.014), "head", "muzzle", k=0.012, sub=True)
    c.mirror(at, swap)
    j = Clay()
    j.tube([(0, 0.8, 0.33), (0, 0.76, 0.45), (0, 0.765, 0.555)], [(0.13, 0.045), (0.108, 0.04), (0.072, 0.03)], "jaw", "jaw", k=0.02)
    upper, lower = jaw_zones(j, c)

    def paint(p, n, region):
        ax = np.abs(p[:, 0])
        tail = region == "tail"
        q = np.stack([ax, p[:, 1], p[:, 2]], 1)
        front = blob_at(p, (0, 0.46, 0.29), (0.135, 0.3, 0.2))
        under = np.where(p[:, 2] < 0.15, (n[:, 1] + 0.72) * 0.1, 9) * 1.0
        under = np.where(np.char.startswith(region, "leg"), 9, under)
        chin = blob_at(p, (0, 0.75, 0.5), (0.2, 0.05, 0.3))
        belly = ramp(np.minimum.reduce([front, under, chin]), 0.045)
        belly = np.where(region == "head", ramp(chin, 0.045), belly)
        s = np.where(p[:, 2] > 0.02, p[:, 1] - p[:, 2] * 0.5, p[:, 2]) / 0.062
        band = np.abs((s % 1) - 0.5) * 2
        # Marcas: tres chevrones en cada muslo y pecas en el lomo
        spots = np.min([blob_at(q, c0, r0) for c0, r0 in (((0.2, 0.5, -0.24), (0.1, 0.03, 0.032)), ((0.21, 0.43, -0.17), (0.1, 0.03, 0.03)), ((0.2, 0.52, -0.13), (0.1, 0.022, 0.024)), ((0.17, 0.56, 0.1), (0.08, 0.026, 0.028)), ((0.18, 0.48, 0.17), (0.08, 0.022, 0.024)), ((0.2, 1.06, 0.2), (0.1, 0.02, 0.03)), ((0.09, 0.42, -0.5), (0.1, 0.1, 0.026)), ((0.09, 0.3, -0.72), (0.1, 0.1, 0.022)), ((0.09, 0.3, -0.9), (0.1, 0.1, 0.018)), ((0.0, 1.13, 0.3), (0.028, 0.05, 0.05)))], axis=0)
        return dict(light=np.maximum(belly, (region == "ear") * (n[:, 2] > 0.25) * 0.9), accent=ramp(p[:, 1] - 0.07, 0.05) * np.char.startswith(region, "leg") * 0.0,
                    deep=np.maximum(ss(0.35, 0.95, n[:, 1]) * (p[:, 1] < 0.72) * 0.75 * ~np.char.endswith(region, "paw"), belly * ss(0.62, 0.95, band) * 1.0), glow=ramp(spots, 0.03) * (belly < 0.4), mouth=upper(p, n))

    pet.sculpt("body", c, 17500, paint, occluders=[j])
    pet.sculpt("jaw", j, 2600, lambda p, n, r: dict(light=1.0, mouth=lower(p, n)), cell=0.008, occluders=[c])
    tongue(pet, (0, 0.79, 0.36), (0, 0.79, 0.52), 0.05)
    for k, s in SIDES:
        pet.eye(c, mir((0.142, 0.945, 0.42), s), mir((0.42, 0.04, 0.9), s), (0.094, 0.112), "head", s)
        for x, z, b in ((0.145, 0.17, "paw"), (0.17, -0.19, "foot")):
            claws(pet, x * s, 0, z, 0.088, b + k)
        # Colmillos pequeños
        a = mir((0.066, 0.8, 0.563), s)
        pet.loft("claw", [a, a + [0, -0.016, 0.003], a + [0, -0.034, 0.002]], lambda t: (0.0115 * (1 - t) ** 0.8,) * 2, "head", around=8, seg=6)
        # ---- familias de cuernos
        ring = lambda r, n=9, p=0.75: (lambda t: ((r * (1 - t) ** p + 0.004) * (1 + 0.09 * (math.cos(t * n * math.tau) > 0)),) * 2)
        tone = lambda z: dict(accent=ss(0.45, 1.0, z[:, 0]), deep=(np.cos(z[:, 0] * 9 * math.tau) > 0) * 0.35)
        horn = lambda g, pts, r, sec=None: pet.loft(f"horn-{g}", [mir(p, s) for p in pts], sec or ring(r), "head", tone, around=9, seg=22)
        horn("atras", [(0.125, 1.05, 0.2), (0.17, 1.2, 0.13), (0.21, 1.33, 0.0), (0.2, 1.42, -0.16)], 0.052)
        horn("carnero", [(0.15, 1.05, 0.18), (0.26, 1.17, 0.08), (0.36, 1.1, -0.04), (0.37, 0.95, 0.0), (0.35, 0.88, 0.12), (0.4, 0.9, 0.22)], 0.062)
        horn("ramas", [(0.115, 1.06, 0.2), (0.18, 1.22, 0.13), (0.3, 1.36, 0.08), (0.31, 1.52, 0.06)], 0.042)
        horn("ramas", [(0.21, 1.265, 0.115), (0.2, 1.36, 0.16), (0.21, 1.46, 0.17)], 0.027)
        horn("ramas", [(0.285, 1.34, 0.085), (0.38, 1.4, 0.05), (0.42, 1.5, 0.03)], 0.026)
        horn("lira", [(0.115, 1.06, 0.2), (0.22, 1.2, 0.15), (0.24, 1.38, 0.06), (0.15, 1.52, 0.0), (0.17, 1.66, -0.02)], 0.046)
        horn("toro", [(0.17, 1.03, 0.18), (0.3, 1.08, 0.18), (0.37, 1.2, 0.2), (0.34, 1.33, 0.22)], 0.058)
        for i, (x, y, z, h) in enumerate(((0.05, 1.12, 0.26, 0.17), (0.125, 1.085, 0.22, 0.22), (0.19, 1.03, 0.15, 0.2), (0.225, 0.96, 0.06, 0.16))):
            horn("corona", [(x, y - 0.02, z), (x * 1.18, y + h * 0.55, z - 0.02), (x * 1.24 - 0.01, y + h, z - 0.075)], 0.034 - i * 0.002)
        # Púas de mejilla: siempre presentes
        for p, d in (((0.25, 0.82, 0.14), (0.09, -0.02, -0.08)), ((0.235, 0.76, 0.17), (0.07, -0.045, -0.06))):
            a, d = mir(p, s), mir(d, s)
            pet.loft("spike", [a - d * 0.2, a + d * 0.5 + [0, -0.008, 0], a + d], lambda t: (0.024 * (1 - t) ** 0.8 + 0.001,) * 2, "head", dict(accent=0.2), around=10, seg=8)
        # ---- alas: brazo, antebrazo y tres dedos con membrana
        sh, el, wr = V(0.12, 0.6, 0.0), V(0.3, 0.8, -0.1), V(0.46, 1.02, -0.13)
        tips = [V(0.98, 1.3, -0.24), V(0.99, 0.94, -0.26), V(0.76, 0.66, -0.24)]
        inner = V(0.15, 0.44, -0.12)
        pet.rig.bone(f"wing{k}", "chest", mir(sh, s))
        pet.rig.bone(f"fore{k}", f"wing{k}", mir(el, s))
        for i in range(3):
            pet.rig.bone(f"fin{i}{k}", f"fore{k}", mir(wr, s))
        bow = lambda i, t: mix(wr, tips[i], t) + V(0, 0.09 - 0.05 * i, 0.03) * math.sin(t * math.pi)
        pet.loft("arm", [mir(p, s) for p in (sh - V(0.05, 0.04, 0), mix(sh, el, 0.5) + V(0.0, 0.02, 0), el)], lambda t: (0.042 - 0.012 * t,) * 2, f"wing{k}", around=12, seg=10)
        pet.loft("arm", [mir(p, s) for p in (el, mix(el, wr, 0.5) + V(0.015, -0.01, 0), wr)], lambda t: (0.033 - 0.006 * t + 0.008 * (abs(t - 1) < 0.12),) * 2, f"fore{k}", around=12, seg=10)
        pet.loft("claw", [mir(p, s) for p in (wr, wr + V(0.0, 0.06, 0.02), wr + V(0.05, 0.11, 0.04))], lambda t: (0.02 * (1 - t) ** 0.8 + 0.001,) * 2, f"fore{k}", around=8, seg=8)
        for i in range(3):
            pet.loft("arm", [mir(bow(i, t), s) for t in (0, 0.33, 0.66, 1)], lambda t: (0.02 * (1 - t) + 0.006,) * 2, f"fin{i}{k}", around=8, seg=14)
        edges = [(lambda t, i=i: bow(i, t)) for i in range(3)]
        arm_edge = lambda t: mix(wr, el, min(1, t * 2)) if t < 0.5 else mix(el, inner, (t - 0.5) * 2)

        def web(a, b, ba, bb, scallop):
            rows, cols = 12, 10
            v, z, W = [], [], []
            for r in range(rows + 1):
                t = r / rows
                for q in range(cols + 1):
                    u = q / cols
                    x = mix(a(t), b(t), u)
                    pull = math.sin(u * math.pi) * scallop * t ** 2.4
                    x = x + (wr - x) * pull + V(0, 0, -0.045) * math.sin(u * math.pi) * math.sin(t * math.pi * 0.8)
                    v.append(mir(x, s))
                    z.append((t, abs(u - 0.5) * 2))
                    W.append((1 - u, u))
            m = cols + 1
            f = [(r * m + q, r * m + q + 1, (r + 1) * m + q + 1, (r + 1) * m + q) for r in range(rows) for q in range(cols)]
            z, W = np.array(z), np.array(W)
            pet.piece("web", v, f, {ba: W[:, 0], bb: W[:, 1]}, dict(light=z[:, 0], accent=z[:, 1]))

        web(edges[0], edges[1], f"fin0{k}", f"fin1{k}", 0.2)
        web(edges[1], edges[2], f"fin1{k}", f"fin2{k}", 0.22)
        web(edges[2], lambda t: mix(wr, mix(el, inner, min(1, t * 1.25)), min(1, t * 1.6)), f"fin2{k}", f"wing{k}", 0.2)
    # ---- crestas del lomo
    line = spline([V(0, 1.12, 0.2), V(0, 1.06, 0.05), V(0, 0.88, 0.02), V(0, 0.7, 0.0), V(0, 0.6, -0.1), V(0, 0.565, -0.24), V(0, 0.46, -0.4), V(0, 0.34, -0.56), V(0, 0.245, -0.74), V(0, 0.225, -0.92)], 90)
    owner = [(0.0, "head"), (0.24, "neck"), (0.4, "chest"), (0.56, "hips"), (0.7, "tail0"), (0.79, "tail1"), (0.88, "tail2"), (0.96, "tail3")]
    for i in range(12):
        t = (i + 0.4) / 12
        at = line[int(t * 89)]
        tan = unit(line[min(89, int(t * 89) + 2)] - line[max(0, int(t * 89) - 2)])
        out = unit(np.cross(tan, [1, 0, 0]))
        out = out if out[1] > -0.2 else -out
        b = [n for x, n in owner if x <= t][-1]
        h = (0.13 - 0.05 * abs(t - 0.4)) * (1 - 0.55 * max(0, t - 0.5) * 1.6)
        back = tan * 0.55
        pet.loft("crest-puas", [at - out * 0.02, at + out * h * 0.6 + back * h * 0.3, at + out * h + back * h * 1.1], lambda t: (0.021 * (1 - t) ** 0.7 + 0.001, h * 0.36 * (1 - t) ** 0.7 + 0.001), b, dict(accent=0.3), up=(1, 0, 0), around=10, seg=8)
        if i % 2 == 0:
            pet.loft("crest-placas", [at - out * 0.02, at + out * h * 0.8, at + out * h * 1.35 + back * h * 0.3], lambda t: (0.022 * (1 - t * 0.7), h * 0.62 * math.sin(math.pi * min(0.98, 0.32 + t * 0.66)) ** 0.8 + 0.001), b, dict(accent=0.6), up=(1, 0, 0), around=8, seg=8)
        pet.loft("crest-llama", [at - out * 0.02, at + out * h * 0.7 - back * h * 0.2, at + out * h * 1.2 + back * h * 0.8, at + out * h * 1.9 + back * h * 0.9], lambda t: (0.03 * (1 - t) ** 0.6 + 0.001, h * 0.42 * (1 - t) ** 0.65 * (0.7 + 0.5 * math.sin(t * 2.6)) + 0.001), b, lambda z: dict(glow=ss(0.0, 0.5, z[:, 0]), light=ss(0.4, 1.0, 1 - z[:, 0])), up=(1, 0, 0), around=10, seg=12)
    # ---- remates de cola
    e = spine[-1]
    d = unit(spine[-1] - spine[-2])
    flat = dict(around=12, seg=14, up=(1, 0, 0))
    pet.loft("tip-hoja", [e - d * 0.05, e + d * 0.07, e + d * 0.2, e + d * 0.31], lambda t: (0.024 * (1 - t) ** 0.5 + 0.002, 0.1 * math.sin(math.pi * min(0.999, t ** 0.62)) + 0.002), "tail4", dict(accent=0.5), **{**flat, "up": (0, 0, 1)})
    pet.loft("tip-llama", [e - d * 0.05, e + d * 0.08 + V(0.02, 0, 0), e + d * 0.2 + V(-0.03, 0, 0), e + d * 0.36 + V(0.03, 0, 0)], lambda t: (0.075 * math.sin(math.pi * min(0.999, t ** 0.5)) ** 0.9 + 0.002,) * 2, "tail4", lambda z: dict(glow=1.0, light=1 - z[:, 0]), around=12, seg=18)
    for i in range(5):
        a = (i - 2) * 0.55
        o = unit(d * math.cos(a) + V(math.sin(a), 0, 0))
        pet.loft("tip-espinas", [e - d * 0.03, e + o * 0.09, e + o * (0.19 - 0.02 * abs(i - 2))], lambda t: (0.03 * (1 - t) ** 0.8 + 0.001,) * 2, "tail4", dict(accent=0.35), around=10, seg=10)
    for i, (x, h, r) in enumerate(((0, 0.27, 0.046), (0.05, 0.17, 0.032), (-0.052, 0.19, 0.034))):
        pet.loft("tip-cristal", [e - d * 0.03 + V(x * 0.4, 0, 0), e + d * h * 0.7 + V(x * 1.3, 0, 0), e + d * h + V(x * 1.7, 0, 0)], lambda t: ((r if t < 0.72 else r * (1 - t) / 0.28 + 0.001),) * 2, "tail4", lambda z: dict(glow=0.8, light=z[:, 0]), around=6, seg=8)
    pet.chibi(1.24, 0.76, 0.26, 1.12)
    pet.export()


# ================================================================ fénix
def fenix():
    pet = Pet("fenix", 1.35)
    b = pet.bone
    b("root", None, (0, 0, 0))
    b("hips", "root", (0, 0.4, 0))
    b("chest", "hips", (0, 0.52, 0.03))
    b("neck", "chest", (0, 0.68, 0.07))
    b("head", "neck", (0, 0.8, 0.09))
    b("jaw", "head", (0, 0.855, 0.27))
    b("backR", "hips", (0.09, 0.3, 0.0), True)
    b("footR", "backR", (0.09, 0.16, 0.0), True)
    H = V(0, 0.92, 0.12)
    c = Clay()
    c.tube([(0, 0.34, -0.12), (0, 0.44, 0.0), (0, 0.6, 0.07)], [(0.11, 0.1), (0.2, 0.19), (0.175, 0.175)], [(0, "hips"), (0.4, "hips"), (0.8, "chest"), (1, "chest")], "body", k=0.08)
    c.tube([(0, 0.62, 0.07), (0, 0.76, 0.09), (0, 0.86, 0.1)], [0.15, 0.125, 0.14], [(0, "chest"), (0.5, "neck"), (1, "head")], "neck", k=0.09)
    c.blob(H, (0.2, 0.185, 0.19), "head", "head", k=0.06)
    # Gorguera: plumón del pecho en capas
    for row, (y, z, w, l, n) in enumerate(((0.74, 0.14, 0.13, 0.1, 5), (0.65, 0.17, 0.17, 0.12, 6), (0.55, 0.17, 0.185, 0.12, 7))):
        for i in range(n):
            a = (i - (n - 1) / 2) * (2.4 / n)
            at = V(math.sin(a) * w, y, math.cos(a) * w + z - 0.13)
            o = V(math.sin(a), 0, math.cos(a))
            c.tube([at - o * 0.02, at + o * 0.012 + [0, -l * 0.45, 0], at + o * 0.012 + [0, -l, 0]], [(0.045, 0.026), (0.042, 0.022), (0.006, 0.006)], "chest" if row else "neck", "ruff", k=0.014, up=o)
    for k, s in SIDES:
        c.tube([mir((0.09, 0.36, 0.0), s), mir((0.095, 0.25, 0.0), s)], [0.075, 0.034], [(0, "hips"), (0.5, "back" + k), (1, "back" + k)], "thigh", k=0.06)

    def paint(p, n, region):
        ax = np.abs(p[:, 0])
        q = np.stack([ax, p[:, 1], p[:, 2]], 1)
        front = np.minimum(blob_at(p, (0, 0.5, 0.2), (0.2, 0.3, 0.15)), blob_at(q, (0.1, 0.88, 0.27), (0.09, 0.07, 0.12)))
        mask = blob_at(np.stack([ax, p[:, 1] - ax * 0.35, p[:, 2]], 1), (0.13, 0.935, 0.22), (0.13, 0.022, 0.16))
        return dict(light=ramp(front, 0.07), accent=np.maximum(ramp(blob_at(p, (0, 1.12, 0.05), (0.16, 0.09, 0.2)), 0.06), (region == "ruff") * 0.35 * ss(-0.02, 0.05, np.abs(((p[:, 1] * 9) % 1) - 0.5) - 0.38)), deep=ss(-0.2, -0.9, n[:, 2]) * 0.8, glow=0.0 * mask, mouth=0.0)

    pet.sculpt("body", c, 16000, paint, cell=0.011)
    # Pico
    up = Clay().tube([(0, 0.89, 0.25), (0, 0.893, 0.315), (0, 0.868, 0.358), (0, 0.838, 0.366)], [(0.066, 0.045), (0.043, 0.036), (0.022, 0.022), (0.004, 0.004)], "head", "beak", k=0.01)
    lo = Clay().tube([(0, 0.848, 0.25), (0, 0.844, 0.3), (0, 0.845, 0.335)], [(0.055, 0.024), (0.036, 0.02), (0.008, 0.008)], "jaw", "beak", k=0.01)
    pet.sculpt("beak", up, 1200, lambda p, n, r: dict(mouth=ramp(lo(p) - 0.002, 0.014) * (n[:, 1] < 0), accent=ss(0.29, 0.37, p[:, 2])), cell=0.0065, occluders=[lo])
    pet.sculpt("beak", lo, 800, lambda p, n, r: dict(mouth=ramp(up(p) - 0.002, 0.014) * (n[:, 1] > 0)), cell=0.0065, occluders=[up])
    for k, s in SIDES:
        pet.eye(c, mir((0.112, 0.945, 0.24), s), mir((0.62, 0.04, 0.78), s), (0.066, 0.078), "head", s)
        # Patas de ave: tarso anillado, tres dedos delante y uno detrás
        x = 0.095 * s
        pet.loft("shank", [(x, 0.27, 0.0), (x, 0.15, -0.012), (x, 0.03, 0.0)], lambda t: (0.02 * (1 + 0.12 * (math.cos(t * 50) > 0)),) * 2, {"back" + k: 0.4, "foot" + k: 0.6}, around=10, seg=20)
        for a, l in ((-0.5, 0.09), (0, 0.105), (0.5, 0.09), (math.pi, 0.06)):
            d = V(math.sin(a), 0, math.cos(a))
            o = V(x, 0.028, 0)
            pet.loft("shank", [o - d * 0.005, o + d * l * 0.55 + [0, 0.004, 0], o + d * l + [0, -0.008, 0]], lambda t: (0.019 - 0.005 * t,) * 2, "foot" + k, around=10, seg=8)
            q = o + d * l + V(0, -0.006, 0)
            pet.loft("claw", [q - d * 0.01, q + d * 0.024 + [0, 0.004, 0], q + d * 0.045 + [0, -0.016, 0]], lambda t: (0.013 * (1 - t) ** 0.7 + 0.001,) * 2, "foot" + k, around=8, seg=6)
        wing_feathers(pet, k, s)
    # ---- cola: plumas ornamentales con cuatro huesos
    base = V(0, 0.36, -0.15)
    for i in range(5):
        a = (i - 2) * 0.3
        length = 1.08 - 0.1 * abs(i - 2)
        d = lambda t, a=a: V(math.sin(a) * t, -0.2 * t + 0.62 * t * t, -math.cos(a) * t * 0.84) * length
        pts = [base + d(t) for t in (0, 0.25, 0.5, 0.75, 1)]
        pet.chain(f"plume{i}_", "hips", pts[:4])
        seg = 20
        for style in ("cascada", "ojos", "lira"):
            if style == "lira" and i in (1, 3):
                continue
            wid = {"cascada": lambda t: 0.052 + 0.055 * t + 0.022 * math.sin(t * 10) * t if t < 0.8 else (0.096 + 0.022 * math.sin(8.0) * 0.8) * ((1 - t) / 0.2) ** 0.6 + 0.001,
                   "ojos": lambda t: 0.026 + 0.11 * math.exp(-((t - 0.84) / 0.11) ** 2) if t < 0.985 else 0.03,
                   "lira": lambda t: 0.085 * (1 - t) ** 0.4 + 0.012}[style]
            path = pts if style != "lira" else [p + V(math.sin(t * 3.0) * 0.14 * np.sign(i - 2 or 0), 0.3 * t ** 3, 0) for p, t in zip(pts, (0, 0.25, 0.5, 0.75, 1))]
            W = lambda t, i=i: {f"plume{i}_{n}": np.clip(1 - np.abs(np.clip(t * 4 - 0.4, 0, 3) - n), 0, 1) for n in range(4)}
            zone = lambda z, st=style: dict(light=1 - z[:, 0], accent=(np.abs(z[:, 0] - 0.84) < 0.07) * (np.abs(z[:, 1]) < 0.75) * (st == "ojos") * 1.0 + ss(0.86, 1, z[:, 0]) * (st != "ojos"), glow=0.6 * ss(0.4, 1, z[:, 0]) + (np.abs(z[:, 1]) < 0.3) * 0.3)
            pet.loft(f"plume-{style}", path, lambda t: (wid(t), 0.02 * (1 - t) + 0.007), W, zone, around=8, seg=seg)
    # Abanico corto que cubre la raíz
    for i in range(7):
        a = (i - 3) * 0.3
        d = V(math.sin(a), -0.24, -math.cos(a))
        o = base + V(0, 0.035, 0.03)
        pet.loft("feather", [o, o + d * 0.14 + [0, 0.02, 0], o + d * 0.3], lambda t: (0.062 * math.sin(math.pi * min(0.985, 0.18 + t * 0.8)) ** 0.7, 0.014), "hips", lambda z: dict(light=0.9 - z[:, 0], accent=ss(0.65, 1, z[:, 0])), around=10, seg=10)
    # ---- crestas
    top = V(0, 1.08, 0.1)
    leaf = lambda w: (lambda t: (w * math.sin(math.pi * min(0.99, 0.1 + t ** 0.8 * 0.9)) ** 0.8 + 0.002, w * 0.45 * (1 - t) + 0.003))
    fire = lambda z: dict(light=1 - z[:, 0], accent=ss(0.5, 1, z[:, 0]), glow=ss(0.3, 1, z[:, 0]) * 0.7)
    for i, (x, h, back) in enumerate(((0, 0.3, 0.2), (0.05, 0.24, 0.16), (-0.05, 0.24, 0.16), (0.09, 0.17, 0.13), (-0.09, 0.17, 0.13))):
        o = top + V(x * 0.8, -abs(x) * 0.35, -abs(x) * 0.3)
        pet.loft("crest-llama", [o - [0, 0.04, 0], o + [x * 0.6, h * 0.5, -back * 0.1], o + [x * 1.4, h * 0.85, -back * 0.6], o + [x * 2.2, h, -back * 1.15]], leaf(0.05), "head", fire, around=10, seg=14)
    for i in range(5):
        a = (i - 2) * 0.42
        o = top + V(math.sin(a) * 0.1, -0.03 * abs(i - 2) * 0.7, 0.0)
        d = V(math.sin(a), math.cos(a), -0.25)
        pet.loft("crest-corona", [o - d * 0.04, o + d * 0.11, o + d * 0.23], lambda t: (0.013 + 0.03 * ss(0.62, 0.86, t) * (1 - ss(0.88, 1, t)), 0.012), "head", lambda z: dict(light=1 - z[:, 0], accent=ss(0.55, 0.7, z[:, 0]), glow=ss(0.55, 0.7, z[:, 0])), around=10, seg=16)
    for i in range(4):
        o = top + V(0, -0.02 * i, 0.05 - 0.05 * i)
        pet.loft("crest-penacho", [o - [0, 0.04, 0], o + [0, 0.12, -0.06 - 0.02 * i], o + [0, 0.16 - 0.02 * i, -0.2 - 0.03 * i], o + [0, 0.1 - 0.03 * i, -0.33 - 0.03 * i]], leaf(0.044), "head", fire, around=10, seg=14)
    pet.chibi(1.5, 0.82, 0.24, 1.12)
    pet.export()


def wing_feathers(pet, k, s):
    """Ala con brazo, antebrazo y mano; primarias, secundarias y coberteras de volumen propio."""
    sh, el, wr, tp = V(0.14, 0.62, 0.0), V(0.32, 0.72, -0.05), V(0.5, 0.86, -0.05), V(0.62, 0.98, -0.05)
    pet.rig.bone(f"wing{k}", "chest", mir(sh, s))
    pet.rig.bone(f"fore{k}", f"wing{k}", mir(el, s))
    pet.rig.bone(f"hand{k}", f"fore{k}", mir(wr, s))
    arm = Clay()
    m = lambda *p: [mir(x, s) for x in p]
    arm.tube(m(sh - V(0.06, 0.02, 0), el), [0.075, 0.058], f"wing{k}", "arm", k=0.04)
    arm.tube(m(el, wr), [0.056, 0.046], f"fore{k}", "arm", k=0.04)
    arm.tube(m(wr, tp), [0.044, 0.014], f"hand{k}", "arm", k=0.04)
    pet.sculpt("body", arm, 1600, lambda p, n, r: dict(light=0.25, deep=ss(0, -1, n[:, 2]) * 0.6), cell=0.011)
    axis = [sh, el, wr, tp]
    bone_at = lambda u: f"wing{k}" if u < 1 else f"fore{k}" if u < 2 else f"hand{k}"
    along = lambda u: mix(axis[min(2, int(u))], axis[min(2, int(u)) + 1], u - min(2, int(u)))
    plume = lambda w: (lambda t: (w * (0.35 + 0.65 * ss(0, 0.3, t)) * (1 - ss(0.72, 1.0, t) ** 1.6) ** 0.55 + 0.002, 0.013 * (1 - t * 0.5) + 0.002))

    def row(name, u0, u1, n, l0, l1, a0, a1, w, z, tone, own):
        for i in range(n):
            f = i / (n - 1)
            u = mix(u0, u1, f)
            o = along(u) + V(0, 0, z)
            a = mix(a0, a1, f)
            d = V(math.sin(a), math.cos(a), -0.1)
            l = mix(l0, l1, f) * (1 + 0.08 * math.sin(f * math.pi))
            bone = bone_at(min(u, 2.99))
            if own:
                b = f"{name}{i}{k}"
                pet.rig.bone(b, bone, mir(o, s))
                bone = b
            bend = V(-math.cos(a), math.sin(a), 0) * 0.05 * l
            pet.loft("feather", m(o - d * 0.02, o + d * l * 0.4 + bend, o + d * l * 0.75 + bend * 0.6, o + d * l - bend * 0.6), plume(w), bone, lambda q: dict(light=np.clip(tone - q[:, 0] * 1.1, 0, 1), accent=ss(0.55, 1.0, q[:, 0]) * (tone < 0.9), glow=(np.abs(q[:, 1]) < 0.2) * 0.35), around=8, seg=10, up=(0, 0, 1))

    # Ángulos desde arriba: la primera primaria apunta fuera y arriba; las secundarias caen.
    row("prim", 1.95, 3.0, 7, 0.46, 0.54, 2.05, 0.75, 0.052, -0.012, 0.35, True)
    row("sec", 0.35, 1.8, 7, 0.3, 0.42, 3.0, 2.2, 0.052, -0.024, 0.45, True)
    row("cov", 0.3, 2.9, 10, 0.19, 0.27, 2.9, 0.95, 0.042, 0.022, 0.75, False)
    row("cvt", 0.2, 2.8, 9, 0.11, 0.15, 2.8, 1.0, 0.036, 0.045, 1.0, False)


# ================================================================ león
def leon():
    pet = Pet("leon", 1.3)
    H = V(0, 0.76, 0.26)
    quadruped(pet, dict(hip_y=0.38, hip_z=-0.17, chest_y=0.4, chest_z=0.12, head=(0, 0.62, 0.18), jaw=(0, 0.655, 0.36), front_x=0.12, front_z=0.14, back_x=0.13, back_z=-0.18, leg_y=0.27))
    pet.bone("earR", "head", (0.2, 0.95, 0.2), True)
    line = [V(0, 0.42, -0.26), V(0, 0.44, -0.42), V(0.02, 0.56, -0.56), V(0.04, 0.74, -0.6), V(0.03, 0.88, -0.56)]
    pet.chain("tail", "hips", line[:4])
    tb = [(0, "hips"), (0.1, "tail0"), (0.35, "tail1"), (0.65, "tail2"), (0.9, "tail3"), (1, "tail3")]
    c = Clay()
    c.tube([(0, 0.38, -0.21), (0, 0.38, -0.02), (0, 0.42, 0.13)], [(0.165, 0.155), (0.155, 0.15), (0.175, 0.18)], [(0, "hips"), (0.35, "hips"), (0.75, "chest"), (1, "chest")], "body", k=0.08)
    c.tube([(0, 0.46, 0.1), (0, 0.62, 0.18)], [0.15, 0.15], [(0, "chest"), (0.4, "neck"), (1, "head")], "body", k=0.1)
    c.tube(line, [0.045, 0.034, 0.03, 0.028, 0.02], tb, "tail", k=0.05)
    for x, z, b in ((0.12, 0.14, ("frontR", "pawR")), (0.13, -0.18, ("backR", "footR"))):
        at = len(c.prims)
        leg(c, x, 0.29, z, 0.07, 0.092, b, "leg", thigh=0.125 if z < 0 else 0.09)
        c.mirror(at, swap)
    c.blob(H, (0.265, 0.245, 0.22), "head", "head", k=0.07)
    at = len(c.prims)
    c.tube([(0.185, 0.93, 0.21), (0.255, 1.03, 0.2)], [(0.07, 0.038), (0.062, 0.034)], [(0, "head"), (0.35, "earR"), (1, "earR")], "ear", k=0.04, up=(0, 0, 1))
    c.blob((0.052, 0.694, 0.475), (0.076, 0.058, 0.06), "head", "muzzle", k=0.03)
    c.mirror(at, swap)
    at = len(c.prims)
    c.blob((0.245, 1.025, 0.24), (0.04, 0.045, 0.022), "earR", "ear", k=0.02, sub=True)
    c.mirror(at, swap)
    # Puente ancho de felino
    c.tube([(0, 0.88, 0.42), (0, 0.79, 0.485), (0, 0.745, 0.505)], [(0.06, 0.035), (0.05, 0.035), (0.045, 0.03)], "head", "bridge", k=0.05)
    j = Clay()
    j.blob((0, 0.632, 0.44), (0.07, 0.042, 0.072), "jaw", "jaw", k=0.02)
    j.tube([(0, 0.645, 0.34), (0, 0.635, 0.44)], [(0.075, 0.032), (0.062, 0.036)], "jaw", "jaw", k=0.03)
    upper, lower = jaw_zones(j, c)

    def paint(p, n, region):
        ax = np.abs(p[:, 0])
        q = np.stack([ax, p[:, 1], p[:, 2]], 1)
        muzzle = np.minimum(blob_at(p, (0, 0.67, 0.5), (0.155, 0.078, 0.12)), blob_at(q, (0.12, 0.945, 0.4), (0.045, 0.026, 0.12)))
        chest = np.minimum(blob_at(p, (0, 0.38, 0.3), (0.12, 0.2, 0.15)), blob_at(p, (0, 0.2, 0.0), (0.11, 0.09, 0.28)))
        leg_ = np.char.startswith(region, "leg")
        inner = ramp(blob_at(q3(p), (0.243, 1.02, 0.235), (0.042, 0.046, 0.05)), 0.02) * (region == "ear") * (n[:, 2] > 0)
        mark = np.min([blob_at(q, (0.0, 0.955, 0.45), (0.022, 0.05, 0.2)), blob_at(q, (0.045, 0.965, 0.45), (0.014, 0.034, 0.2)), blob_at(np.stack([ax, p[:, 1] + ax * 0.2, p[:, 2]], 1), (0.25, 0.775, 0.3), (0.05, 0.012, 0.2))], axis=0)
        return dict(light=np.maximum(ramp(np.minimum(muzzle, np.where(leg_, 9, chest))) * (region != "ear"), inner), accent=ramp(p[:, 1] - 0.09, 0.05) * leg_ * 0.0, deep=ss(0.3, 1, n[:, 1]) * (p[:, 1] < 0.6) * 0.5, glow=ramp(mark, 0.03) * (region != "ear"), mouth=upper(p, n))

    pet.sculpt("body", c, 18000, paint, occluders=[j])
    pet.sculpt("jaw", j, 1800, lambda p, n, r: dict(light=1.0, mouth=lower(p, n)), cell=0.008, occluders=[c])
    tongue(pet, (0, 0.655, 0.38), (0, 0.658, 0.485), 0.036)
    nose = Clay().blob((0, 0.757, 0.532), (0.044, 0.026, 0.02), "head", "nose").blob((0, 0.738, 0.532), (0.02, 0.02, 0.016), "head", "nose", k=0.02)
    pet.sculpt("nose", nose, 600, lambda p, n, r: {}, cell=0.006)
    for k, s in SIDES:
        pet.eye(c, mir((0.128, 0.818, 0.42), s), mir((0.34, 0.02, 0.94), s), (0.076, 0.094), "head", s)
        for x, z, b in ((0.12, 0.14, "paw"), (0.13, -0.18, "foot")):
            claws(pet, x * s, 0, z, 0.092, b + k, size=0.8)
    # ---- melena: anillos de mechones peinados hacia atrás; dos cortes
    for style in ("sol", "llama"):
        mane = Clay()
        mane.blob((0, 0.74, 0.1), (0.3, 0.3, 0.17), "head", "mane", k=0.05)
        for ring, (n, z, r, l, w) in enumerate(((17, 0.27, 0.235, 0.2, 0.062), (15, 0.17, 0.27, 0.27, 0.075), (13, 0.04, 0.24, 0.3, 0.082))):
            for i in range(n):
                a = (i + 0.5 * (ring % 2)) / n * math.tau
                o = V(math.sin(a), math.cos(a), 0)
                c0 = V(0, 0.75, z)
                if style == "sol":
                    ll = l * (1 + 0.12 * math.cos(a * 3))
                    pts = [c0 + o * r * 0.8, c0 + o * (r + ll * 0.4) + [0, 0, -0.03], c0 + o * (r + ll * 0.8) + V(math.cos(a), -math.sin(a), 0) * 0.05 + [0, 0, -0.1], c0 + o * (r + ll) + V(math.cos(a), -math.sin(a), 0) * 0.11 + [0, 0, -0.14]]
                else:
                    up = ss(-0.6, 1, o[1])
                    ll = l * (0.62 + 0.42 * up)
                    sweep = V(0, 0.72 * ll * (0.35 + 0.65 * up), -0.1 - 0.1 * up)
                    pts = [c0 + o * r * 0.8, c0 + o * (r + ll * 0.35) + sweep * 0.12, c0 + o * (r + ll * 0.6) + sweep * 0.55, c0 + o * (r + ll * 0.55) + sweep * 1.1]
                mane.tube(pts, [(w * 0.9, w * 0.6), (w, w * 0.66), (w * 0.66, w * 0.46), (0.008, 0.008)], "head", f"lock{ring}", k=0.02, up=(0, 0, 1))
        # Nuca: mechones caídos que cierran la melena por detrás
        for row, (n, r, y) in enumerate(((7, 0.23, 0.8), (6, 0.17, 0.68), (5, 0.1, 0.9))):
            for i in range(n):
                x = (i - (n - 1) / 2) / n * 2 * r * 1.25
                c0 = V(x, y + 0.12 - abs(x) * 0.3, -0.03)
                mane.tube([c0, c0 + V(x * 0.25, -0.06, -0.09 - 0.02 * row), c0 + V(x * 0.4, -0.2, -0.13 - 0.02 * row), c0 + V(x * 0.5, -0.31, -0.11)], [(0.06, 0.05), (0.075, 0.055), (0.055, 0.04), (0.008, 0.008)], "head", "nape", k=0.02)
        # Peto de la melena sobre el pecho
        for x, y, l in ((0, 0.55, 0.2), (0.1, 0.56, 0.17), (-0.1, 0.56, 0.17), (0.17, 0.55, 0.14), (-0.17, 0.55, 0.14)):
            mane.tube([(x, y, 0.22 - abs(x) * 0.4), (x * 1.1, y - l * 0.5, 0.31 - abs(x) * 0.5), (x * 1.05, y - l, 0.285 - abs(x) * 0.5)], [(0.07, 0.05), (0.06, 0.045), (0.008, 0.008)], "chest", "bib", k=0.025)

        def zones(p, n, region):
            d = np.hypot(p[:, 0], (p[:, 1] - 0.75) * (0.9 if style == "sol" else 0.72))
            tip = np.maximum(ss(0.24, 0.52, d + 0.1 * (region == "bib") * ss(0.5, 0.35, p[:, 1])), (region == "nape") * ss(0.6, 0.4, p[:, 1]))
            return dict(light=ss(0.05, 0.3, p[:, 2]) * ss(0.42, 0.3, d) * 0.38, accent=tip, glow=ss(0.5, 1, tip) * 0.4, deep=ss(0.12, -0.05, p[:, 2]) * 0.7)

        pet.sculpt(f"mane-{style}", mane, 8000, zones, cell=0.0135, occluders=[c])
    # Penacho de la cola
    tuft = Clay()
    e = line[-1]
    tuft.tube([e - [0, 0.07, 0.02], e + [0, 0.04, 0.01], e + [-0.03, 0.15, 0.05], e + [0.02, 0.25, 0.06]], [0.035, 0.075, 0.055, 0.007], "tail3", "tuft", k=0.03)
    for x, z in ((0.07, 0.0), (-0.06, 0.03), (0.0, -0.06)):
        tuft.tube([e, e + [x, 0.05, z], e + [x * 1.7, 0.16, z * 1.5]], [0.04, 0.045, 0.006], "tail3", "tuft", k=0.03)
    pet.sculpt("mane", tuft, 2600, lambda p, n, r: dict(light=ss(0.95, 0.8, p[:, 1]) * 0.6, accent=ss(0.92, 1.12, p[:, 1]), glow=ss(1.0, 1.14, p[:, 1]) * 0.4), cell=0.011)
    pet.chibi(1.16, 0.78, 0.24, 1.08)
    pet.export()


# ================================================================ lobo
def lobo():
    pet = Pet("lobo", 1.3)
    H = V(0, 0.84, 0.25)
    quadruped(pet, dict(hip_y=0.44, hip_z=-0.19, chest_y=0.46, chest_z=0.12, head=(0, 0.7, 0.17), jaw=(0, 0.755, 0.38), front_x=0.115, front_z=0.15, back_x=0.12, back_z=-0.21, leg_y=0.34))
    pet.bone("earR", "head", (0.15, 1.01, 0.17), True)
    line = [V(0, 0.5, -0.27), V(0, 0.52, -0.42), V(0.0, 0.62, -0.58), V(0.0, 0.78, -0.7), V(0.0, 0.98, -0.72)]
    pet.chain("tail", "hips", line[:4])
    tb = [(0, "tail0"), (0.3, "tail1"), (0.6, "tail2"), (0.85, "tail3"), (1, "tail3")]
    c = Clay()
    c.tube([(0, 0.45, -0.23), (0, 0.45, -0.03), (0, 0.48, 0.14)], [(0.145, 0.145), (0.135, 0.13), (0.17, 0.19)], [(0, "hips"), (0.35, "hips"), (0.75, "chest"), (1, "chest")], "body", k=0.08)
    c.tube([(0, 0.54, 0.11), (0, 0.7, 0.18)], [0.15, 0.145], [(0, "chest"), (0.4, "neck"), (1, "head")], "body", k=0.1)
    for x, y, l in ((0, 0.5, 0.19), (0.08, 0.53, 0.15), (-0.08, 0.53, 0.15), (0.14, 0.58, 0.13), (-0.14, 0.58, 0.13)):
        c.tube([(x * 0.8, y + 0.13, 0.21 - abs(x) * 0.4), (x, y + 0.02, 0.3 - abs(x) * 0.6), (x * 1.1, y - l * 0.6, 0.28 - abs(x) * 0.6)], [0.062, 0.056, 0.007], "chest", "bib", k=0.035)
    for x, z, r, b in ((0.115, 0.15, 0.058, ("frontR", "pawR")), (0.12, -0.21, 0.058, ("backR", "footR"))):
        at = len(c.prims)
        leg(c, x, 0.36, z, r, 0.08, b, "leg", thigh=0.12 if z < 0 else 0.08, lean=-0.02 if z < 0 else 0)
        c.mirror(at, swap)
    c.blob(H, (0.26, 0.225, 0.23), "head", "head", k=0.07)
    at = len(c.prims)
    # Patillas dobles: rasgo del lobo
    c.tube([(0.15, 0.84, 0.24), (0.27, 0.8, 0.17), (0.38, 0.78, 0.07)], [0.1, 0.07, 0.007], "head", "cheek", k=0.05)
    c.tube([(0.14, 0.77, 0.24), (0.23, 0.7, 0.19), (0.31, 0.63, 0.12)], [0.095, 0.066, 0.007], "head", "cheek", k=0.05)
    c.tube([(0.13, 0.99, 0.18), (0.17, 1.11, 0.175), (0.2, 1.25, 0.14)], [(0.085, 0.05), (0.064, 0.04), (0.008, 0.008)], [(0, "head"), (0.25, "earR"), (1, "earR")], "ear", k=0.045, up=(0, 0, 1))
    c.mirror(at, swap)
    at = len(c.prims)
    c.tube([(0.145, 1.04, 0.236), (0.165, 1.11, 0.225), (0.182, 1.18, 0.195)], [(0.05, 0.024), (0.038, 0.02), (0.01, 0.01)], "earR", "ear", k=0.02, up=(0, 0, 1), sub=True)
    c.mirror(at, swap)
    c.tube([(0, 0.8, 0.38), (0, 0.79, 0.52), (0, 0.8, 0.635)], [(0.12, 0.09), (0.08, 0.066), (0.05, 0.044)], "head", "muzzle", k=0.06)
    j = Clay()
    j.tube([(0, 0.765, 0.36), (0, 0.724, 0.49), (0, 0.732, 0.595)], [(0.09, 0.04), (0.064, 0.034), (0.036, 0.024)], "jaw", "jaw", k=0.02)
    upper, lower = jaw_zones(j, c)

    def paint(p, n, region):
        ax = np.abs(p[:, 0])
        q = np.stack([ax, p[:, 1], p[:, 2]], 1)
        face = np.min([blob_at(p, (0, 0.735, 0.55), (0.14, 0.072, 0.22)), blob_at(np.stack([q[:, 0], q[:, 1] + q[:, 0] * 0.32, q[:, 2]], 1), (0.17, 0.765, 0.28), (0.2, 0.075, 0.26)), blob_at(q, (0.13, 1.0, 0.38), (0.055, 0.024, 0.12))], axis=0)
        bib = np.minimum(blob_at(p, (0, 0.44, 0.3), (0.15, 0.26, 0.15)), blob_at(p, (0, 0.27, 0), (0.1, 0.1, 0.3)))
        leg_ = np.char.startswith(region, "leg")
        ear = region == "ear"
        inner = ramp(blob_at(q3(p), (0.165, 1.105, 0.225), (0.04, 0.1, 0.08)), 0.02) * ear * (n[:, 2] > 0)
        side = np.arctan2(p[:, 0] - np.sign(p[:, 0]) * 0.115, p[:, 2]) * 4
        mark = np.min([blob_at(q, (0, 1.02, 0.42), (0.024, 0.075, 0.2)), blob_at(np.stack([ax, p[:, 1] + ax * 0.2, p[:, 2]], 1), (0.28, 0.87, 0.2), (0.07, 0.014, 0.2)), blob_at(q, (0.16, 0.55, -0.02), (0.08, 0.014, 0.06)), blob_at(q, (0.16, 0.5, -0.05), (0.08, 0.012, 0.05)), blob_at(q, (0.16, 0.56, -0.2), (0.1, 0.016, 0.05))], axis=0)
        return dict(light=np.maximum(ramp(np.minimum(face, np.where(leg_, 9, bib))) * ~ear, inner), accent=ramp(p[:, 1] - 0.17 - 0.025 * np.sin(side), 0.06) * leg_, deep=ss(0.2, 1, n[:, 1]) * (p[:, 1] < 0.7) * 0.5, glow=ramp(mark, 0.03) * ~ear, mouth=upper(p, n))

    pet.sculpt("body", c, 19000, paint, occluders=[j])
    pet.sculpt("jaw", j, 2200, lambda p, n, r: dict(light=1.0, mouth=lower(p, n)), cell=0.008, occluders=[c])
    tongue(pet, (0, 0.752, 0.4), (0, 0.754, 0.57), 0.036)
    pet.sculpt("nose", Clay().blob((0, 0.832, 0.662), (0.042, 0.031, 0.028), "head", "nose"), 500, lambda p, n, r: {}, cell=0.006)
    for k, s in SIDES:
        pet.eye(c, mir((0.128, 0.888, 0.425), s), mir((0.38, 0.02, 0.92), s), (0.074, 0.09), "head", s)
        for x, z, b in ((0.115, 0.15, "paw"), (0.12, -0.21, "foot")):
            claws(pet, x * s, 0, z, 0.08, b + k, size=0.9)
        a = mir((0.042, 0.762, 0.6), s)
        pet.loft("claw", [a, a + [0, -0.014, 0.002], a + [0, -0.028, 0]], lambda t: (0.009 * (1 - t) ** 0.8 + 0.0005,) * 2, "head", around=8, seg=6)
    # Cola tupida de brasas
    t = Clay()
    t.tube(line + [V(0.02, 1.14, -0.64)], [0.04, 0.085, 0.115, 0.115, 0.07, 0.008], tb, "tail", k=0.03)
    for i, (at, x, y, z) in enumerate(((1, 0.1, 0.12, -0.12), (1, -0.1, 0.14, -0.12), (2, 0.13, 0.2, -0.06), (2, -0.13, 0.2, -0.05), (2, 0.0, 0.06, -0.24), (3, 0.09, 0.24, -0.08), (3, -0.08, 0.26, 0.02))):
        o = line[at]
        t.tube([o, o + V(x, y * 0.4, z * 0.7), o + V(x * 1.15, y, z)], [0.07, 0.056, 0.007], f"tail{at}", "tail", k=0.035)
    pet.sculpt("mane", t, 5000, lambda p, n, r: (lambda h: dict(light=ss(0.62, 0.35, h) * 0.0, accent=ss(0.3, 0.8, h), deep=ss(0.28, 0.1, h), glow=ss(0.6, 1, h) * 0.5))((p[:, 1] - 0.5) / 0.6), cell=0.0125)
    # Crin sobre la nuca: dos estilos
    ridge = [V(0, 1.02, 0.12), V(0, 0.94, 0.03), V(0, 0.82, -0.02), V(0, 0.7, -0.05), V(0, 0.62, -0.13)]
    for style, amp in (("brasa", 1.0), ("corta", 0.55)):
        r = Clay()
        for i, o in enumerate(ridge):
            for x in (0, 0.05, -0.05):
                l = (0.2 - 0.022 * i) * amp * (1 if x == 0 else 0.8)
                r.tube([o + V(x, -0.05, 0.02), o + V(x * 1.5, l * 0.4, -0.05), o + V(x * 1.8, l * (1.0 - 0.12 * i), -0.08 - l * 0.7)], [0.05, 0.048, 0.007], "head" if i < 2 else "neck" if i < 3 else "chest", "ridge", k=0.03)
        pet.sculpt(f"mane-{style}", r, 3400, lambda p, n, g: (lambda d: dict(accent=ss(0.05, 0.16 * amp, d), glow=ss(0.1 * amp, 0.2 * amp, d) * 0.5, deep=ss(0.06, 0.0, d)))(np.min([np.linalg.norm(p - q, axis=1) for q in spline(ridge, 30)], axis=0) - 0.03), cell=0.0125, occluders=[c])
    pet.chibi(1.24, 0.76, 0.3, 1.1)
    pet.export()


# ================================================================ salamandra
def salamandra():
    pet = Pet("salamandra", 0.95)
    H = V(0, 0.42, 0.36)
    quadruped(pet, dict(hip_y=0.24, hip_z=-0.16, chest_y=0.25, chest_z=0.12, head=(0, 0.32, 0.22), jaw=(0, 0.33, 0.36), front_x=0.2, front_z=0.13, back_x=0.2, back_z=-0.2, leg_y=0.16))
    line = [V(0, 0.22, -0.28), V(0, 0.15, -0.48), V(0.03, 0.12, -0.68), V(0.1, 0.17, -0.86), V(0.13, 0.31, -0.96), V(0.08, 0.46, -0.94), V(0.01, 0.48, -0.86)]
    pet.chain("tail", "hips", line[:5])
    c = Clay()
    c.tube([(0, 0.23, -0.24), (0, 0.24, -0.04), (0, 0.27, 0.15), (0, 0.34, 0.27)], [(0.175, 0.13), (0.195, 0.145), (0.18, 0.145), (0.18, 0.14)], [(0, "hips"), (0.3, "hips"), (0.65, "chest"), (0.85, "neck"), (1, "head")], "body", k=0.08)
    c.tube(line, [(0.13, 0.105), (0.1, 0.085), (0.075, 0.066), (0.056, 0.05), (0.04, 0.036), (0.026, 0.024), (0.008, 0.008)], [(0, "hips"), (0.1, "tail0"), (0.26, "tail1"), (0.42, "tail2"), (0.58, "tail3"), (0.78, "tail4"), (1, "tail4")], "tail", k=0.09)
    c.tube([(0, 0.43, 0.26), (0, 0.43, 0.42), (0, 0.415, 0.55)], [(0.245, 0.185), (0.25, 0.165), (0.17, 0.105)], "head", "head", k=0.08)
    at = len(c.prims)
    c.blob((0.16, 0.54, 0.4), (0.1, 0.1, 0.1), "head", "brow", k=0.06)
    for z, b in ((0.13, ("frontR", "pawR")), (-0.2, ("backR", "footR"))):
        c.tube([(0.12, 0.21, z), (0.21, 0.17, z + 0.02), (0.235, 0.05, z + 0.05)], [0.078, 0.06, 0.048], [(0, b[0]), (0.5, b[0]), (0.8, b[1]), (1, b[1])], "leg", k=0.05)
        c.blob((0.24, 0.035, z + 0.075), (0.066, 0.036, 0.066), b[1], "legpaw", k=0.03)
        for i in range(4):
            a = (i - 1.5) * 0.52 + 0.25
            c.tube([(0.24, 0.032, z + 0.08), (0.24 + math.sin(a) * 0.1, 0.026, z + 0.08 + math.cos(a) * 0.1)], [0.026, 0.024], b[1], "legpaw", k=0.012)
            c.blob((0.24 + math.sin(a) * 0.105, 0.027, z + 0.08 + math.cos(a) * 0.105), (0.031, 0.025, 0.031), b[1], "legpaw", k=0.008)
    c.mirror(at, swap)
    j = Clay()
    j.tube([(0, 0.345, 0.3), (0, 0.31, 0.43), (0, 0.325, 0.565)], [(0.19, 0.05), (0.19, 0.055), (0.11, 0.035)], "jaw", "jaw", k=0.02)
    upper, lower = jaw_zones(j, c)
    rng = np.random.default_rng(5)

    def paint(p, n, region):
        ax = np.abs(p[:, 0])
        q = np.stack([ax, p[:, 1], p[:, 2]], 1)
        under = np.where(np.char.startswith(region, "leg"), 9, (n[:, 1] + 0.45) * 0.12)
        under = np.where(region == "head", blob_at(p, (0, 0.33, 0.5), (0.28, 0.05, 0.3)), under)
        spots = [((0.09, 0.4, 0.0), 0.034), ((0.13, 0.36, -0.12), 0.03), ((0.06, 0.38, -0.2), 0.028), ((0.15, 0.34, 0.08), 0.026), ((0.07, 0.28, -0.4), 0.026), ((0.05, 0.22, -0.56), 0.022), ((0.05, 0.2, -0.72), 0.018), ((0.09, 0.62, 0.3), 0.024), ((0.2, 0.47, 0.24), 0.024), ((0.05, 0.6, 0.42), 0.017), ((0.23, 0.18, 0.15), 0.02), ((0.23, 0.18, -0.18), 0.02), ((0.19, 0.29, -0.02), 0.02)]
        spot = np.min([np.linalg.norm(q - np.array(a), axis=1) - r * 1.35 for a, r in spots], axis=0)
        return dict(light=ramp(under, 0.05), accent=0.0, deep=ss(0.2, 1, n[:, 1]) * 0.5, glow=ramp(spot, 0.03), mouth=upper(p, n))

    pet.sculpt("body", c, 18000, paint, occluders=[j])
    pet.sculpt("jaw", j, 2600, lambda p, n, r: dict(light=1.0, mouth=lower(p, n)), cell=0.009, occluders=[c])
    tongue(pet, (0, 0.335, 0.36), (0, 0.345, 0.53), 0.075)
    for k, s in SIDES:
        pet.eye(c, mir((0.17, 0.525, 0.45), s), mir((0.5, 0.2, 0.84), s), (0.084, 0.092), "head", s)
    # Branquias de fuego y cresta dorsal: tres estilos
    top = [V(0, 0.6, 0.3), V(0, 0.55, 0.17), V(0, 0.4, 0.04), V(0, 0.37, -0.1), V(0, 0.33, -0.25), V(0, 0.25, -0.42), V(0, 0.19, -0.6)]
    names = ["head", "head", "chest", "hips", "hips", "tail0", "tail1"]
    fire = lambda base, l: (lambda p, n, r: (lambda d: dict(light=ss(l * 0.5, 0.0, d), accent=ss(l * 0.5, l, d), glow=0.55))(np.min([np.linalg.norm(p - q, axis=1) for q in base], axis=0)))
    flame = Clay()
    for i, (o, b) in enumerate(zip(top, names)):
        l = 0.2 * (1 - 0.1 * i)
        flame.tube([o - [0, 0.05, 0], o + V(0, l * 0.5, -0.02), o + V(0.0, l * 0.9, -0.09), o + V(0, l * 1.05, -0.17)], [(0.036, 0.075), (0.032, 0.06), (0.02, 0.036), (0.006, 0.006)], b, "crest", k=0.03, up=(0, 0, 1))
    pet.sculpt("crest-llama", flame, 5000, fire(spline(top, 40), 0.24), cell=0.011, occluders=[c])
    gills = Clay()
    for s in (1, -1):
        for i in range(3):
            o = mir((0.2, 0.5 - i * 0.075, 0.23 - i * 0.012), s)
            d = mir((0.24, 0.13 - i * 0.12, -0.1), s)
            gills.tube([o - d * 0.15, o + d * 0.45, o + d * 0.85 + [0, 0.03, -0.02], o + d * 1.1 + [0, 0.09, -0.03]], [0.035, 0.036, 0.026, 0.006], "head", "gill", k=0.03)
    pet.sculpt("crest-branquias", gills, 4000, fire([mir((0.2, y, 0.22), s) for s in (1, -1) for y in (0.5, 0.425, 0.35)], 0.26), cell=0.01, occluders=[c])
    sail = Clay()
    sail.tube([o - [0, 0.03, 0] for o in top], [(0.022, 0.05), (0.022, 0.1), (0.022, 0.13), (0.022, 0.15), (0.02, 0.13), (0.018, 0.1), (0.01, 0.03)], [(0, "head"), (0.2, "head"), (0.4, "chest"), (0.6, "hips"), (0.8, "tail0"), (1, "tail1")], "crest", k=0.02)
    pet.sculpt("crest-vela", sail, 4000, fire(spline(top, 40), 0.17), cell=0.01, occluders=[c])
    pet.chibi(1.08, 1, 0.1, 1.0)
    pet.export()


ALL = dict(dragon=dragon, fenix=fenix, kitsune=kitsune, leon=leon, lobo=lobo, salamandra=salamandra)

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in sys.argv[1:] or ALL:
        ALL[name]()
    if not sys.argv[1:]:
        for n, col in enumerate(bpy.context.scene.collection.children):
            for o in col.objects:
                if o.type == "ARMATURE":
                    o.location.x = n * 2.2
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "art/creatures/pets.blend"), compress=True)
