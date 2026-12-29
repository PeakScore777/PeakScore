// Usage: node scripts/nemesis-inspect-glb.mjs file.glb  → what the file really contains.
import { readFileSync } from "node:fs";
const b = readFileSync(process.argv[2]);
const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
console.log("copyright", g.asset.copyright, "| gen", g.asset.generator, "| ext", g.extensionsUsed);
for (const s of g.skins ?? []) console.log("skin", s.joints.length, s.joints.map((j) => g.nodes[j].name).join(" "));
for (const n of g.nodes) if (n.mesh !== undefined) for (const p of g.meshes[n.mesh].primitives) {
  const a = g.accessors[p.attributes.POSITION];
  console.log("mesh", n.name, "tris", Math.round((p.indices !== undefined ? g.accessors[p.indices].count : a.count) / 3), "morphs", p.targets?.length ?? 0, "mat", g.materials?.[p.material]?.name, g.materials?.[p.material]?.alphaMode ?? "", "min", a.min?.map((v) => +v.toFixed(2)).join(","), "max", a.max?.map((v) => +v.toFixed(2)).join(","));
}
const names = new Set((g.meshes ?? []).flatMap((m) => m.extras?.targetNames ?? []));
console.log("morph names", names.size, [...names].join(" "));
for (const a of g.animations ?? []) console.log("clip", a.name, Math.max(...a.samplers.map((s) => g.accessors[s.input].max[0])).toFixed(2) + "s", a.channels.length);
console.log("images", (g.images ?? []).map((i) => `${i.name}:${Math.round((g.bufferViews[i.bufferView]?.byteLength ?? 0) / 1024)}KB`).join(" "));
