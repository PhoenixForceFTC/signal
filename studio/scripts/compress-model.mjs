/**
 * Compresses the 3D controller, src/spatial/assets/controller.glb, with meshopt
 * (EXT_meshopt_compression). Run it after controller-model.ts whenever the model is remade.
 *
 * The model's numbers are already 16- and 8-bit (KHR_mesh_quantization), so this changes no
 * vertex: it reorders the triangles for the GPU cache, then packs the same data more tightly.
 * The site decodes it with three's own MeshoptDecoder, so no package is added to the build.
 *
 * A one-off tool, not part of the build. Its packages are not project dependencies: install
 * them in a scratch folder, copy this file there, and run it from that folder:
 *
 *   npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
 *   node compress-model.mjs <path to controller.glb> <path to write>
 *
 * Checked with @gltf-transform 4.5.1 and meshoptimizer 1.3.0.
 */
/* global process, console -- a Node script, outside the browser code ESLint expects. */
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { reorder } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node compress-model.mjs <in.glb> <out.glb>");
  process.exit(1);
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const document = await io.read(input);
await document.transform(reorder({ encoder: MeshoptEncoder }));
document
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });

await io.write(output, document);
console.log(`Wrote ${output}`);
