// node pack-room.mjs <room.glb> <out.glb>  (same tool dependencies as pack-character.mjs)
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(process.argv[2]);
let tris = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
console.log("tris", tris, "materials", doc.getRoot().listMaterials().map((m) => m.getName()).join(" "));
await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: "medium", quantizeTexcoord: 16, quantizePosition: 15 }));
await io.write(process.argv[3], doc);
