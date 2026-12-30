"""Escultura con campos de distancia: las formas se funden de verdad (nariz, mejilla, párpado, dedos), no se pegan una sobre otra.
Ejes: x derecha de la pantalla, y arriba, z hacia quien mira."""
import numpy as np
from skimage.measure import marching_cubes

F = np.float32
def v(*a): return np.array(a, F)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def cut(a, b, k=0.01): return smax(a, -b, k)
def sst(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def ell(p, c, r):
    c, r = v(*c), v(*r); q = p - c; k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def ball(p, c, r): return np.linalg.norm(p - v(*c), axis=-1) - r
def cap(p, a, b, ra, rb=None):
    a, b = v(*a), v(*b); rb = ra if rb is None else rb; ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def tube(p, pts, rad, k=0.0):
    """Tubo por una línea de puntos con radio variable."""
    d = None
    for i in range(len(pts) - 1):
        e = cap(p, pts[i], pts[i + 1], rad[i], rad[i + 1]); d = e if d is None else (smin(d, e, k) if k else np.minimum(d, e))
    return d
def box(p, c, h, r=0.0):
    q = np.abs(p - v(*c)) - v(*h) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(axis=-1), 0) - r
def spline(ys, vals):
    """Interpolación suave (Catmull-Rom monótona en y) para perfiles de cuerpo y tela."""
    from scipy.interpolate import PchipInterpolator
    o = np.argsort(ys); f = PchipInterpolator(np.array(ys)[o], np.array(vals)[o], extrapolate=True); lo, hi = min(ys), max(ys)
    return lambda y: f(np.clip(y, lo, hi)).astype(F)
def rib(c, s, p):
    """Sección elíptica (superelipse n) que cambia con la altura: torsos y prendas. c: centro z(y), s: (ancho, fondo)(y)."""
    raise NotImplementedError
_G = np.random.default_rng(7).random((32, 32, 32)).astype(F)
def noise(p, f):
    q = p * f + 100.37; i = np.floor(q).astype(np.int32); t = q - i; t = t * t * (3 - 2 * t); i &= 31; j = (i + 1) & 31
    x, y, z = t[..., 0], t[..., 1], t[..., 2]; g = _G
    a = g[i[..., 0], i[..., 1], i[..., 2]] * (1 - x) + g[j[..., 0], i[..., 1], i[..., 2]] * x
    b = g[i[..., 0], j[..., 1], i[..., 2]] * (1 - x) + g[j[..., 0], j[..., 1], i[..., 2]] * x
    c = g[i[..., 0], i[..., 1], j[..., 2]] * (1 - x) + g[j[..., 0], i[..., 1], j[..., 2]] * x
    d = g[i[..., 0], j[..., 1], j[..., 2]] * (1 - x) + g[j[..., 0], j[..., 1], j[..., 2]] * x
    return ((a * (1 - y) + b * y) * (1 - z) + (c * (1 - y) + d * y) * z) * 2 - 1
def fbm(p, f, n=3): return sum(noise(p, f * 2 ** i) * 0.5 ** i for i in range(n)) / 1.75

def mesh(f, lo, hi, step):
    """Superficie cero de f. Los vértices se llevan exactamente a la superficie y las normales salen del propio campo."""
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]; out = np.empty(n, F)
    for s in range(0, n[0], 24):
        g = np.stack(np.meshgrid(ax[0][s:s + 24], ax[1], ax[2], indexing="ij"), -1).astype(F); out[s:s + 24] = f(g.reshape(-1, 3)).reshape(g.shape[:3])
    V, T, _, _ = marching_cubes(out, 0.0); V = (V * step + lo).astype(F); T = T[:, ::-1]
    N = grad(f, V)
    for _ in range(2): V = V - N * np.clip(f(V), -step, step)[:, None]; N = grad(f, V)
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    if np.mean(np.einsum("ij,ij->i", np.cross(b - a, c - a), N[T[:, 0]])) < 0: T = T[:, ::-1]
    return V, T.astype(np.int32), N
def grad(f, V, e=0.004):
    g = np.stack([f(V + v(*(e if i == j else 0 for j in range(3)))) - f(V - v(*(e if i == j else 0 for j in range(3)))) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
