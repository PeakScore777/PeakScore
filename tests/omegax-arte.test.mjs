import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import sharp from "sharp";
const face = await import("../lib/ai/omegax-face.ts"), rig = await import("../lib/ai/omegax-tutor-rig.ts"), P = await import("../lib/ai/drawing/painted.ts"), L = await import("../lib/ai/drawing/library.ts"), S = await import("../lib/ai/drawing/scene.ts"), { Matrix4, Quaternion, Vector3 } = await import("three");
const file = (u) => new URL("../public" + u, import.meta.url), open = (id) => { const raw = gunzipSync(readFileSync(file(`/omegax/profes/${id}.bin`))), n = raw.readUInt32LE(0), info = JSON.parse(raw.subarray(4, 4 + n)); return { info, at: (s, T) => new T(raw.buffer.slice(raw.byteOffset + 4 + n + s[0], raw.byteOffset + 4 + n + s[0] + s[1] * T.BYTES_PER_ELEMENT)) }; };
const TEACHERS = ["simon", "abril"], models = Object.fromEntries(TEACHERS.map((id) => [id, open(id)]));
/** World place of every bone once the joints have turned. */
const pose = (bones, joints) => { const W = []; bones.forEach((b, i) => { const up = b.p < 0 ? [0, 0, 0] : bones[b.p].c, m = new Matrix4().compose(new Vector3(b.c[0] - up[0], b.c[1] - up[1], b.c[2] - up[2]), joints.get(b.n) ?? new Quaternion(), new Vector3(1, 1, 1)); W[i] = b.p < 0 ? m : W[b.p].clone().multiply(m); }); return new Map(bones.map((b, i) => [b.n, new Vector3().setFromMatrixPosition(W[i])])); };

test("teachers: the models are whole — two arms, ten jointed fingers, a face with every muscle — and light enough to travel", () => {
  for (const id of TEACHERS) {
    const { info, at } = models[id], names = info.huesos.map((b) => b.n); for (const L_ of "ID") { for (const b of ["brazo", "codo", "mano"]) assert.ok(names.includes(b + L_)); for (const f of rig.FINGERS) for (const j of [0, 1, 2]) assert.ok(names.includes(f + j + L_), f + j + L_); }
    const head = info.piezas.find((p) => p.n === "cabeza"); assert.deepEqual(rig.MUSCLES.filter((m) => !head.mus.some((x) => x.n === m)), []);
    for (const p of info.piezas) { const n = p.pos[1] / 3, ix = at(p.idx, p.idx32 ? Uint32Array : Uint16Array); assert.ok(ix.every((i) => i < n), p.n); if (p.hue) { const h = at(p.hue, Uint8Array); assert.equal(h.length, n * 3); for (let i = 0; i < n; i += 1) assert.ok(h[i * 3] < names.length && h[i * 3 + 1] < names.length); } if (p.tex) assert.ok(existsSync(file("/omegax/profes/" + p.tex))); }
    const tris = info.piezas.reduce((s, p) => s + p.idx[1] / 3, 0); assert.ok(tris < 160_000, String(tris)); assert.ok(readFileSync(file(`/omegax/profes/${id}.bin`)).length < 1_700_000);
    for (const n of ["neutral", "feliz", "atento", "pensando"]) assert.ok(existsSync(file(`/omegax/profes/${id}-${n}.webp`)), "portrait for a device without WebGL");
  }
  assert.notDeepEqual(models.simon.info.piezas.map((p) => p.n), models.abril.info.piezas.map((p) => p.n), "not two skins of one doll");
});
test("arms: the hand arrives where the gesture asks, the arm keeps its length and the elbow never folds the wrong way", () => {
  for (const id of TEACHERS) for (const [g, h] of Object.entries(rig.HANDS)) for (const side of [1, -1]) {
    const bones = models[id].info.huesos, L_ = side === 1 ? "D" : "I", s = rig.handState(h.right), j = new Map(); rig.armJoints(bones, side, s, j); for (const [n, q] of j) { assert.ok([q.x, q.y, q.z, q.w].every(Number.isFinite), g + n); assert.ok(Math.abs(q.length() - 1) < 1e-4); }
    const at = pose(bones, j), c = (n) => new Vector3(...bones.find((b) => b.n === n).c), S0 = c("brazo" + L_), a = S0.distanceTo(c("codo" + L_)), b = c("codo" + L_).distanceTo(c("mano" + L_)), goal = new Vector3(h.right.at[0] * side, h.right.at[1], h.right.at[2]), far = S0.distanceTo(goal);
    assert.ok(Math.abs(at.get("codo" + L_).distanceTo(S0) - a) < 1e-4 && Math.abs(at.get("mano" + L_).distanceTo(at.get("codo" + L_)) - b) < 1e-4, g); if (far < (a + b) * 0.99 && far > Math.abs(a - b) + 0.03) assert.ok(at.get("mano" + L_).distanceTo(goal) < 0.02, `${id} ${g} ${at.get("mano" + L_).distanceTo(goal)}`);
    assert.ok(at.get("codo" + L_).y < S0.y + 0.12, "a relaxed elbow hangs");
  }
});
test("fingers: a fist closes the four of them, pointing leaves the index out", () => {
  const bones = models.simon.info.huesos, tip = (g, f) => { const j = new Map(); rig.armJoints(bones, 1, rig.handState(rig.HANDS[g].right), j); const at = pose(bones, j); return at.get(f + "2D").distanceTo(at.get("manoD")); };
  for (const f of ["indice", "medio", "anular", "menique"]) assert.ok(tip("fist", f) < tip("wave", f) * 0.82, f); assert.ok(tip("point", "indice") > tip("point", "medio") * 1.25);
});
test("hands travel: from one gesture to another there is never a jump", () => {
  const s = rig.handState(rig.HANDS.rest.right); let last = s.at.clone(); for (let i = 0; i < 60; i += 1) { rig.reach(s, rig.HANDS.wave.right, 33); assert.ok(s.at.distanceTo(last) < 0.45); last = s.at.clone(); } assert.ok(s.at.distanceTo(new Vector3(...rig.HANDS.wave.right.at)) < 0.05);
});
test("mouth: shut in silence, teeth in a wide smile, rounded for an o, lids that follow a blink", () => {
  const m = (p) => rig.muscles({ ...face.NEUTRAL, ...p }); assert.equal(m({}).cierra, 1); assert.equal(m({}).abre, 0); assert.ok(m({ open: 0.8 }).abre > 0.6 && m({ open: 0.8 }).cierra === 0); assert.ok(m({ smile: 1 }).dientes > 0.4 && m({ smile: 0.3 }).dientes === 0); assert.ok(m({ open: 0.4, wide: -0.9 }).redonda > 0.4 && m({ open: 0.4, wide: -0.9 }).ancha < 0.2); assert.equal(m({ lidL: 0 }).parpadoI, 1); assert.ok(m({ lidL: 0 }).parpadoD < 0.2);
});
test("brush: its way covers the whole picture, whatever its shape", () => {
  for (const b of [[0, 0, 1500, 900], [120, 40, 300, 800], [10, 10, 900, 90]]) { const { d, width } = P.brushPath(b), pts = d.slice(2).split(" L ").map((q) => q.split(" ").map(Number)); for (let i = 0; i <= 20; i += 1) for (let j = 0; j <= 20; j += 1) { const x = b[0] + b[2] * i / 20, y = b[1] + b[3] * j / 20; let near = Infinity; for (let k = 1; k < pts.length; k += 1) { const [ax, ay] = pts[k - 1], [bx, by] = pts[k], l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)); near = Math.min(near, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y)); } assert.ok(near <= width / 2 + 0.5, `${b} ${x},${y}: ${near} > ${width / 2}`); } }
});
test("quality gate of every painted piece: resolution, proportions, transparency, nothing cut, names on what they name, weight", async () => {
  for (const key of P.paintedKeys().filter(P.isPainted)) {
    const r = { kind: "scene" }, meta = L.liveMeta(key, r), scene = L.liveScene(key, r); assert.deepEqual(S.validateDrawing(scene, meta.labels), [], key); assert.ok(meta.labels.length >= 3, key);
    const art = scene.objects.flatMap((o) => o.strokes.filter((s) => s.k === "plate")); let bytes = 0; assert.ok(art.length >= 3, key);
    for (const s of art) { const buf = readFileSync(file(s.src)), im = await sharp(buf).metadata(), [x, y, w, h] = s.box; bytes += buf.length; assert.ok(Math.abs(im.width / im.height - w / h) < 0.02 * (w / h) + 3 / im.height, `${s.src}: deformed`); assert.ok(im.width / w >= 0.95, `${s.src}: ${(im.width / w).toFixed(2)} px per unit`); assert.ok(x >= 0 && y >= 0 && x + w <= meta.w + 1 && y + h <= meta.h + 1, `${s.src}: outside the picture`); if (s === art[0]) assert.ok(im.hasAlpha, `${s.src}: lost its transparency`); }
    assert.ok(bytes < 1_100_000, `${key}: ${Math.round(bytes / 1024)} KB`); assert.ok(scene.painted);
  }
});
test("sequences: one cell, one table — every moment exists, has the same size and flows into the next", async () => {
  for (const [key, r, name] of [["mitosis", { kind: "mitosis", stage: "metafase" }, "mitosis"], ["mitosis", { kind: "mitosis", stage: "metafase", variant: "vegetal" }, "mitosis-vegetal"], ["dominoes-1914", { kind: "scene", items: ["domino"] }, "dominoes-1914"]]) {
    if (!P.isFramed(name)) continue; const s = L.liveScene(key, r), sizes = new Set(); for (const f of s.frames) { const im = await sharp(readFileSync(file(f))).metadata(); sizes.add(im.width + "x" + im.height); } assert.equal(sizes.size, 1, name);
    const time = L.liveTime(key), seen = [0, 0.25, 1.4, 3].map((t) => time.scene(t, r)); for (const q of seen) { assert.equal(q.objects[0].id, "cuadro"); assert.equal(q.objects.length, seen[0].objects.length, "the same bones at every moment"); }
    assert.ok(Math.abs(seen[2].objects[0].strokes[1].o - 0.2) < 0.02, "between two moments, a mixture");
  }
});
