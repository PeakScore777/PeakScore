"""Volúmenes y pesos de la criatura. Mismas fórmulas que components/creature-engine/body.ts."""
import json
import math
import pathlib

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
DATA = json.loads((ROOT / "lib/creature/anatomy.json").read_text())
ARM_DIR = np.array(DATA["armDir"])
ARM_DIR = ARM_DIR / np.linalg.norm(ARM_DIR)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ellipsoid(p, c, r):
    q = p - np.array(c)
    k0 = np.linalg.norm(q / np.array(r), axis=-1)
    k1 = np.linalg.norm(q / np.array(r) ** 2, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def capsule(p, a, b, ra, rb):
    a, b = np.array(a), np.array(b)
    ba = b - a
    h = np.clip((p - a) @ ba / max(ba @ ba, 1e-9), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)


class Stage:
    def __init__(self, index):
        s = DATA["stages"][index]
        self.index, self.data, self.id = index, s, s["id"]
        self.r = np.array(s["mass"])
        self.ankle = s["ankle"]
        self.leg, self.arm = s["leg"], s["arm"]
        # La masa se apoya directamente en las piernas: no hay torso ni cuello.
        self.hip = self.ankle + self.leg["length"]
        self.center = np.array([0, self.hip + self.r[1] * 0.93, 0])
        self.shoulder = self.center + self.r * np.array(DATA["shoulder"])
        self.wrist = self.shoulder + ARM_DIR * self.arm["length"]
        self.elbow = self.shoulder + ARM_DIR * self.arm["length"] * 0.5
        self.hand = self.wrist + ARM_DIR * self.arm["hand"] * 0.62
        self.leg_x = self.leg["x"] * self.r[0]

    def skull(self, p):
        rx, ry, rz = self.r
        q = p - self.center
        cheeks = ellipsoid(q, [0, -ry * 0.24, rz * 0.03], [rx * 1.03, ry * 0.76, rz])
        return smin(ellipsoid(q, [0, 0, 0], self.r), cheeks, 0.06)

    def tip(self, p):
        """Punta de la gota: nace de la coronilla y se enrosca hacia un lado."""
        rx, ry, rz = self.r
        h, lean = self.data["tip"]["height"], self.data["tip"]["lean"]
        nodes = []
        for i in range(10):
            t = i / 9
            x = -0.085 * np.sin(t * np.pi * 1.1) + lean * t ** 2.2 * 1.4
            nodes.append((np.array([x, ry * 0.4 + h * t ** 0.95, -rz * 0.1 - 0.06 * t]), rx * 0.64 * (1 - t ** 1.25) ** 0.95 * (1 - 0.2 * np.sin(t * np.pi)) + 0.013))
        q = p - self.center
        d = None
        for (a, ra), (b, rb) in zip(nodes, nodes[1:]):
            c = capsule(q, a, b, ra, rb)
            d = c if d is None else smin(d, c, 0.05)
        return d

    def licks(self, p):
        """Mechones de fuego que nacen pegados al cráneo y se despegan arriba: son cuerpo, no capas sueltas."""
        rx, ry, rz = self.r
        q = p - self.center
        d, heat = np.full(p.shape[:-1], 9.0), np.zeros(p.shape[:-1])
        for angle, lift, tall, width, out, curl in self.data["licks"]:
            for side in ((1, -1) if angle < 179 else (1,)):
                a = math.radians(angle) * side
                # Un lado crece un poco más que el otro: simetría viva, no de molde.
                grow = 1.0 if side > 0 else 0.87
                ring = math.sqrt(max(0.04, 1 - lift * lift))
                away, tang = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
                # Raíz hundida en el cráneo; el mechón sube, se abre y vuelve con una curva en S.
                base = np.array([math.sin(a) * rx * ring * 0.74, lift * ry - 0.1, math.cos(a) * rz * ring * 0.74])
                n, own, t0 = 12, None, np.zeros(p.shape[:-1])
                nodes = []
                for i in range(n + 1):
                    t = i / n
                    c = base + away * (out * math.sin(t * 2.5) + 0.05 * t - 0.26 * rx * ring * t ** 2) + tang * curl * side * math.sin(t * math.pi * 1.7) + np.array([0, (tall + 0.1) * grow * t ** 0.94, 0])
                    nodes.append((c, rx * width * (0.3 + 0.44 * math.sin(min(1, t * 2.4) * math.pi / 2)) * (1 - t ** 1.7) ** 0.95 + 0.011))
                for i, ((c0, r0), (c1, r1)) in enumerate(zip(nodes, nodes[1:])):
                    e = capsule(q, c0, c1, r0, r1)
                    h = np.clip(((q - c0) @ (c1 - c0)) / max((c1 - c0) @ (c1 - c0), 1e-9), 0, 1)
                    t0 = np.where(own is None or e < own, (i + h) / n, t0) if own is not None else (i + h) / n
                    own = e if own is None else smin(own, e, 0.02)
                heat = np.maximum(heat, ss(0.34, 1.0, t0) * np.exp(-np.clip(own, 0, 1) / 0.03))
                d = smin(d, own, 0.045)
        return d, heat

    def arm_field(self, p, side):
        m = np.array([side, 1, 1])
        r = self.arm["radius"]
        inner = self.shoulder - ARM_DIR * 0.1
        return smin(capsule(p, inner * m, self.elbow * m, r * 1.25, r), capsule(p, self.elbow * m, self.wrist * m, r, r * 0.92), 0.02)

    def hand_frame(self, side):
        m = np.array([side, 1, 1])
        along = ARM_DIR * m
        front = np.array([0, 0, 1.0]) - along * along[2]
        front /= np.linalg.norm(front)
        across = np.cross(along, front)
        return along, front, across

    def hand_field(self, p, side):
        """Palma con tres dedos y pulgar: puede señalar, saludar y sujetar."""
        m = np.array([side, 1, 1])
        h, r = self.hand * m, self.arm["hand"]
        along, front, across = self.hand_frame(side)
        q = p - h
        local = np.stack([q @ along, q @ across, q @ front], axis=-1)
        d = ellipsoid(local, [r * 0.12, 0, 0], [r * 0.86, r * 0.84, r * 0.62])
        for k in (-1, 0, 1):
            root = [r * 0.45, k * r * 0.4, 0]
            end = [r * (0.94 if k == 0 else 0.84), k * r * 0.5, r * 0.04]
            d = smin(d, capsule(local, root, end, r * 0.32, r * 0.3), r * 0.16)
        up = 1 if across[1] > 0 else -1
        d = smin(d, capsule(local, [-r * 0.1, up * r * 0.5, r * 0.2], [r * 0.3, up * r * 0.98, r * 0.42], r * 0.32, r * 0.3), r * 0.2)
        return d

    def leg_field(self, p, side):
        r = self.leg["radius"]
        x = side * self.leg_x
        return capsule(p, [x, self.hip + 0.06, 0], [x, self.ankle * 0.8, 0], r * 1.12, r * 0.95)

    def foot_field(self, p, side):
        r = self.leg["radius"]
        x = side * self.leg_x
        d = ellipsoid(p, [x, r * 0.56, r * 0.3], [r * 1.12, r * 0.64, r * 1.36])
        for k in (-1, 0, 1):
            d = smin(d, ellipsoid(p, [x + k * r * 0.62, r * 0.42, r * (1.3 - abs(k) * 0.16)], [r * 0.4, r * 0.4, r * 0.42]), r * 0.34)
        return np.maximum(d, -p[..., 1])

    def body(self, p, with_tip):
        d = self.skull(p)
        if with_tip:
            d = smin(smin(d, self.tip(p), 0.13), self.licks(p)[0], 0.075)
        for side in (1, -1):
            limb = smin(self.arm_field(p, side), self.hand_field(p, side), 0.03)
            d = smin(d, limb, 0.05)
            d = smin(d, smin(self.leg_field(p, side), self.foot_field(p, side), 0.035), 0.05)
        return d

    # --- esqueleto y pesos ---
    BONES = ["hips", "chest", "head", "armR", "foreR", "gripR", "armL", "foreL", "gripL", "legR", "footR", "legL", "footL"]
    PARENT = {"hips": None, "chest": "hips", "head": "chest", "armR": "chest", "foreR": "armR", "gripR": "foreR", "armL": "chest", "foreL": "armL", "gripL": "foreL", "legR": "hips", "footR": "legR", "legL": "hips", "footL": "legL"}

    def rest(self):
        m = np.array([-1, 1, 1])
        c, ry = self.center, self.r[1]
        R = {
            "hips": [0, self.hip, 0], "chest": [0, c[1] - ry * 0.62, 0], "head": [0, c[1] - ry * 0.3, 0],
            "armR": self.shoulder, "foreR": self.elbow, "gripR": self.hand + ARM_DIR * self.arm["hand"] * 0.3,
            "legR": [self.leg_x, self.hip + 0.02, 0], "footR": [self.leg_x, self.ankle, 0],
        }
        R = {k: np.array(v, float) for k, v in R.items()}
        for k in ("arm", "fore", "grip", "leg", "foot"):
            R[k + "L"] = R[k + "R"] * m
        return R

    def weights(self, p):
        n = len(p)
        W = np.zeros((n, len(self.BONES)))
        t = (p[:, 1] - self.center[1]) / self.r[1]
        head = ss(-0.62, -0.2, t)
        hips = (1 - ss(-1.0, -0.66, t)) * (1 - head)
        W[:, 2], W[:, 0] = head, hips
        W[:, 1] = np.clip(1 - head - hips, 0, 1)
        for side, first, leg in ((1, 3, 9), (-1, 6, 11)):
            m = np.array([side, 1, 1])
            q = p - self.shoulder * m
            a = (q @ (ARM_DIR * m)) / self.arm["length"]
            radial = np.linalg.norm(q - np.outer(a * self.arm["length"], ARM_DIR * m), axis=1) / self.arm["radius"]
            on = ss(-0.1, 0.38, a) * (1 - ss(2.0, 3.0, radial * np.where(a < 0.9, 1, self.arm["radius"] / self.arm["hand"]))) * (p[:, 0] * side > 0)
            fore = ss(0.38, 0.68, a)
            grip_at = 1 + self.arm["hand"] * 0.95 / self.arm["length"]
            grip = ss(grip_at - 0.12, grip_at + 0.12, a)
            W *= (1 - on)[:, None]
            W[:, first] += on * (1 - fore)
            W[:, first + 1] += on * fore * (1 - grip)
            W[:, first + 2] += on * fore * grip
            down = (1 - ss(self.hip - 0.055, self.hip + 0.035, p[:, 1])) * (p[:, 0] * side > 0) * (1 - on)
            foot = 1 - ss(self.ankle - 0.03, self.ankle + 0.03, p[:, 1])
            W *= (1 - down)[:, None]
            W[:, leg] += down * (1 - foot)
            W[:, leg + 1] += down * foot
        return W / np.maximum(W.sum(1, keepdims=True), 1e-6)
