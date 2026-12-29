/**
 * Comprime los GLB exportados por Blender con Meshopt, sin cuantizar las posiciones
 * en otro espacio: la ropa se calcula sobre las mismas medidas.
 * Uso: npm i --prefix /tmp/gt @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
 *      NODE_PATH=/tmp/gt/node_modules node compress.mjs public/creatures/*.glb
 */
import { createRequire } from "node:module";
import { statSync } from "node:fs";

const load = createRequire(process.env.NODE_PATH + "/x.js");
const { NodeIO } = load("@gltf-transform/core");
const { EXTMeshoptCompression, KHRMeshQuantization, ALL_EXTENSIONS } = load("@gltf-transform/extensions");
const { dedup, prune, quantize, reorder } = load("@gltf-transform/functions");
const { MeshoptDecoder, MeshoptEncoder } = load("meshoptimizer");

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
for (const file of process.argv.slice(2)) {
  const before = statSync(file).size;
  const document = await io.read(file);
  if (document.getRoot().listExtensionsUsed().some((e) => e.extensionName === EXTMeshoptCompression.EXTENSION_NAME)) continue;
  await document.transform(dedup(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder, target: "size" }), quantize({ pattern: /^(NORMAL|TEXCOORD_\d|WEIGHTS_0)$/, quantizeNormal: 9, quantizeTexcoord: 11 }));
  // Un cuarto de milímetro de resolución: mismos volúmenes y muchos menos bits que guardar.
  for (const accessor of new Set(document.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives().map((part) => part.getAttribute("POSITION"))))) {
    accessor.setArray(Float32Array.from(accessor.getArray(), (value) => Math.round(value * 4096) / 4096));
  }
  document.createExtension(KHRMeshQuantization).setRequired(true);
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(file, document);
  console.log(file.split("/").pop(), Math.round(before / 1024), "→", Math.round(statSync(file).size / 1024), "KB");
}
