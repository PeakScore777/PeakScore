"""
The body of NEMESIS under her shell: a real anatomical mesh, not melted clothes.

Source: base mesh and shape targets of MPFB / MakeHuman (github.com/makehumancommunity/mpfb2, src/mpfb/data), CC0.
The head, hands and skeleton of the character come from mpfb.glb, exported from that same base mesh but with
the parts under the clothes deleted. The two share their UV map, so:
  1. every visible vertex finds its twin in the base mesh through its UV;
  2. a non-negative least squares finds which shape targets the export was made with;
  3. what is left (a few millimetres) is spread over the hidden parts with a harmonic field, so the seams meet;
  4. the muscles are built on top with the anatomical targets: volume where a body has it, joints untouched.
"""
import glob, gzip, os
import numpy as np
from scipy.optimize import nnls
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree

# anatomical targets added on both sides: name -> amount (1 = the full target)
MUSCLE = {
    "arms/?-upperarm-shoulder-muscle-incr": .42, "arms/?-upperarm-muscle-incr": .60, "arms/?-lowerarm-muscle-incr": .55,
    "arms/?-upperarm-scale-depth-incr": .16, "arms/?-lowerarm-scale-horiz-incr": .14, "arms/?-lowerarm-scale-depth-incr": .10,
    "torso/torso-muscle-dorsi-incr": .22, "torso/torso-muscle-pectoral-incr": .18,
    "hip/hip-scale-horiz-incr": .30,
    "stomach/stomach-tone-incr": .55, "legs/?-upperleg-muscle-incr": .38, "legs/?-lowerleg-muscle-incr": .32,
    "buttocks/buttocks-volume-incr": .22, "pelvis/pelvis-tone-incr": .35,
}


def build(data, P, uv, muscle=MUSCLE):
    """P: visible vertices in metres (Blender axes), uv: their coordinates. Returns (vertices in metres, quads, report)."""
    V, VT, F, group = [], [], [], None
    for row in open(f"{data}/3dobjs/base.obj"):
        s = row.split()
        if not s: continue
        if s[0] == "v": V.append([float(a) for a in s[1:4]])
        elif s[0] == "vt": VT.append([float(a) for a in s[1:3]])
        elif s[0] in ("g", "o"): group = s[1]
        elif s[0] == "f" and group == "body": F.append([tuple(int(a) - 1 for a in p.split("/")[:2]) for p in s[1:]])
    V, VT = np.array(V), np.array(VT)

    def target(path):
        d = np.zeros_like(V)
        for row in gzip.open(path, "rt"):
            s = row.split()
            if len(s) == 4 and s[0][0] != "#": d[int(s[0])] = [float(a) for a in s[1:]]
        return d

    twin = {t: v for f in F for v, t in f}; ts = np.array(list(twin))
    dist, near = cKDTree(VT[ts]).query(uv); ok = dist < 2e-4; idx = np.array([twin[ts[a]] for a in near])[ok]
    X = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)[ok] * 10
    names = sorted(glob.glob(f"{data}/targets/macrodetails/**/*female-young*", recursive=True)) + sorted(glob.glob(f"{data}/targets/breast/female-young*"))
    T = [target(n) for n in names]
    cols = [t[idx].ravel() for t in T]
    for k in range(3):
        c = np.zeros((len(idx), 3)); c[:, k] = 1; cols += [c.ravel(), -c.ravel()]
    w, _ = nnls(np.array(cols).T, (X - V[idx]).ravel())
    full = V + sum(a * t for a, t in zip(w, T)) + np.array([w[-6] - w[-5], w[-4] - w[-3], w[-2] - w[-1]])
    err = np.linalg.norm(full[idx] - X, axis=1) * 100
    # harmonic field: exact on what is seen, as smooth as possible on what was hidden
    body = np.array(sorted({v for f in F for v, _ in f})); local = -np.ones(len(V), int); local[body] = np.arange(len(body))
    e = np.array([(local[f[i][0]], local[f[(i + 1) % len(f)][0]]) for f in F for i in range(len(f))]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(body),) * 2).tocsr(); A.data[:] = 1
    L = (diags(np.asarray(A.sum(1)).ravel()) - A).tocsc()
    res = np.zeros((len(body), 3)); known = np.zeros(len(body), bool); known[local[idx]] = True; res[local[idx]] = X - full[idx]
    res[~known] = splu(L[~known][:, ~known].tocsc()).solve(-(L[~known][:, known] @ res[known]))
    full[body] += res
    for name, amount in muscle.items():
        for n in ([name.replace("?", s) for s in "lr"] if "?" in name else [name]): full += amount * target(f"{data}/targets/{n}.target.gz")
    out = np.stack([full[:, 0], -full[:, 2], full[:, 1]], 1) / 10
    return out[body], [[int(local[v]) for v, _ in f] for f in F], {"matched": float(ok.mean()), "fit_mm": [round(float(a), 1) for a in np.percentile(err, [50, 95])], "hidden": int((~known).sum())}
