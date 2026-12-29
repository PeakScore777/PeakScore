"""Geometría de evolución: piezas que solo existen en ciertas etapas.

El nombre de una pieza es `grupo-estilo-sNN`: el estilo lo elige el linaje y los
dígitos tras la `s` dicen en qué etapas (0–4) se ve. Sin sufijo, se ve siempre.
La pieza nueva se apoya en la piel real (se proyecta sobre el volumen esculpido)
y nunca sale de la envolvente de la especie: evolucionar no es crecer.
"""
import math

import numpy as np

from sculpt import V, gradient, spline, ss, unit

# Nivel de desarrollo de cuernos, crestas, melenas y plumas: (etapas, escala)
LEVELS = (("s1", 0.46), ("s2", 0.74), ("s34", 1.0))


def cut(path, share, n=6):
    """El primer tramo de una curva: un cuerno joven es el principio del cuerno adulto."""
    c = spline(path, 61)
    return [c[int(round(i / (n - 1) * 60 * share))] for i in range(n)]


def project(clay, points):
    p = np.atleast_2d(np.asarray(points, float)).copy()
    for _ in range(24):
        p -= gradient(clay, p, 0.007) * np.clip(clay(p), -0.05, 0.05)[:, None]
    return p, gradient(clay, p, 0.012)


def bones_at(pet, clay, p):
    W, _, _ = clay.info(np.atleast_2d(p), pet.rig.names, heat=0.03)
    return W


def as_bones(pet, w):
    return {n: float(x) for n, x in zip(pet.rig.names, w) if x > 0.02}


def scute(pet, clay, name, at, toward, width, length, lift=0.03, zones=None, sharp=0.75):
    """Escama o placa solapada: nace pegada a la piel y su borde libre se despega un poco."""
    p, n = project(clay, at)
    p, n = p[0], n[0]
    t = unit(np.asarray(toward, float) - n * float(np.dot(toward, n)))
    path = [p - t * length * 0.42 - n * 0.012, p + n * lift * 0.55, p + t * length * 0.58 + n * lift]
    shape = lambda u: (width * (math.sin(math.pi * min(0.985, 0.2 + u * 0.78)) ** sharp) + 0.001, (0.016 + lift * 0.2) * (1 - u) ** 0.6 + 0.002)
    pet.loft(name, path, shape, as_bones(pet, bones_at(pet, clay, p)[0]), zones or {}, up=n, around=10, seg=8)


def tuft(pet, clay, name, at, out, length, width, zones=None, drop=0.0):
    """Mechón: sale de la piel en la dirección `out` y se curva hacia abajo o atrás."""
    p, n = project(clay, at)
    p, n = p[0], n[0]
    o = unit(np.asarray(out, float))
    path = [p - n * width * 0.5, p + o * length * 0.45 + n * width * 0.4, p + o * length + V(0, -drop, 0)]
    pet.loft(name, path, lambda u: (width * (1 - u) ** 0.65 * (0.75 + 0.5 * math.sin(u * 2.4)) + 0.001, width * 0.62 * (1 - u) ** 0.65 + 0.001), as_bones(pet, bones_at(pet, clay, p)[0]), zones or {}, up=n, around=10, seg=9)


def mark(pet, clay, name, points, width, lift=0.004, zones=None, seg=14, blunt=False):
    """Marca en relieve que sigue la piel: el trazo se proyecta punto a punto y hereda los huesos de debajo."""
    c, n = project(clay, spline([V(*q) for q in points], seg + 1))
    W = bones_at(pet, clay, c)
    names = pet.rig.names

    def bones(t):
        x = np.clip(t * seg, 0, seg)
        i = np.minimum(x.astype(int), seg - 1)
        w = W[i] + (W[i + 1] - W[i]) * (x - i)[:, None]
        return {b: w[:, k] for k, b in enumerate(names) if w[:, k].max() > 0.01}

    taper = (lambda u: 1.0) if blunt else (lambda u: math.sin(math.pi * min(0.97, 0.12 + u * 0.86)) ** 0.7)
    pet.loft(name, list(c + n * lift), lambda u: (width * taper(u) + 0.001, 0.009 * taper(u) + 0.001), bones, zones if zones is not None else dict(glow=1.0, light=0.4), up=n[0], around=8, seg=seg)


def cuff(pet, name, center, axis, radius, bone, thick=0.012, flat=1.0):
    """Aro de metal alrededor de un miembro, una cola o un cuerno."""
    a = unit(np.asarray(axis, float))
    s = unit(np.cross(a, [0.0, 0.0, 1.0] if abs(a[2]) < 0.9 else [1.0, 0.0, 0.0]))
    u = np.cross(a, s)
    N, M, v, z, f = 26, 8, [], [], []
    for i in range(N):
        q = i / N * math.tau
        o = s * math.cos(q) + u * math.sin(q) * flat
        for j in range(M):
            r = j / M * math.tau
            v.append(np.asarray(center, float) + o * (radius + math.cos(r) * thick) + a * math.sin(r) * thick * 1.5)
            z.append(0.5 + 0.5 * math.sin(r))
            f.append((i * M + j, i * M + (j + 1) % M, ((i + 1) % N) * M + (j + 1) % M, ((i + 1) % N) * M + j))
    v = np.array(v)
    # Que las caras miren hacia fuera
    q = [v[k] for k in f[0]]
    normal = np.cross(q[1] - q[0], q[2] - q[0])
    if np.dot(normal, np.mean(q, 0) - (np.asarray(center) + s * radius)) < 0:
        f = [t[::-1] for t in f]
    pet.piece(name, v, f, bone, dict(accent=np.array(z)))


def bead(pet, name, c, r, bones, zones=None):
    """Cuenta o gema: esfera achatada."""
    c, r = np.asarray(c, float), np.broadcast_to(r, 3)
    pet.loft(name, [c - [0, r[1], 0], c, c + [0, r[1], 0]], lambda t: (r[0] * math.sin(math.pi * min(0.999, max(0.001, t))) ** 0.55 + 5e-4, r[2] * math.sin(math.pi * min(0.999, max(0.001, t))) ** 0.55 + 5e-4), bones, zones or {}, up=(0, 0, 1), around=12, seg=10)
