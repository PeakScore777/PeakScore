// node comprimir.mjs entrada.glb salida.glb [proporción de triángulos] → cuantiza, comprime con meshopt y pasa las texturas a WebP.
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const need = createRequire(process.cwd() + "/"), load = (n) => import(pathToFileURL(need.resolve(n)).href);
const { NodeIO, Logger } = await load("@gltf-transform/core"), { ALL_EXTENSIONS } = await load("@gltf-transform/extensions"), F = await load("@gltf-transform/functions"), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await load("meshoptimizer"), sharp = (await load("sharp")).default;
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const [, , a, b, ratio = "1"] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder }), doc = await io.read(a); doc.setLogger(new Logger(Logger.Verbosity.WARN));
const steps = [F.dedup()]; if (Number(ratio) < 1) steps.push(F.weld(), F.simplify({ simplifier: MeshoptSimplifier, ratio: Number(ratio), error: 0.0035 }));
steps.push(F.prune({ keepAttributes: false, keepExtras: true }), F.textureCompress({ encoder: sharp, targetFormat: "webp", quality: 88, ...(Number(ratio) < 1 ? { resize: [768, 768] } : {}) }), F.sparse(), F.meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeWeight: 8 }));
await doc.transform(...steps); await io.write(b, doc); let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3; console.log(b, "triángulos", t);
