/**
 * Makes the spatial view's 3D controller, src/spatial/assets/controller.glb, from the Sketchfab
 * download of "PS5 Controller" by Taohid Animation (CC BY 4.0, https://skfb.ly/pyYTp).
 *
 * A one-off tool, not part of the build: run it again only to remake the model.
 *
 *   node --experimental-strip-types scripts/controller-model.ts <download.glb> [out.glb]
 *   node --experimental-strip-types scripts/controller-model.ts <download.glb> --list
 *
 * Download the model as "glTF Binary (.glb)". --list prints every part, to check the names below.
 *
 * What it changes, so the licence's "indicate if changes were made" is kept:
 * - keeps geometry only: textures, UVs, tangents and materials are dropped (Studio colours it);
 * - removes the PlayStation logo and the logo-shaped PS button, and puts a plain round button there;
 * - merges the parts into three groups by colour: "paper" (shell), "ink" (body, buttons, triggers)
 *   and "detail" (sticks, the round button);
 * - turns it to lie face up with the grips toward +z, 2.6 units wide, centred;
 * - welds duplicate vertices and stores positions as 16-bit and normals as 8-bit numbers
 *   (the KHR_mesh_quantization extension, which three's GLTFLoader reads).
 *
 * No dependencies: a .glb is a small header, a JSON description and one binary buffer.
 * Then compress the result with scripts/compress-model.mjs, which the site expects.
 */
import { readFileSync, writeFileSync } from "node:fs";

// Parts by the name of their group in the download. Every other part is drawn in ink.
const PAPER = ["back body_0", "body_2", "defaultMaterial.016_18", "defaultMaterial.022_22"];
const DETAIL = ["body.002_4", "controlar_5"];
const PS_BUTTON = "defaultMaterial.018_19";
const DROP = [
  PS_BUTTON,
  "logo_27",
  // Pins inside the charging port, and bits that only carried textures.
  ...["005_7", "006_8", "007_9", "008_10", "009_11", "010_12", "011_13", "012_14", "013_15", "014_16"].map(
    (suffix) => `defaultMaterial.${suffix}`,
  ),
];

const WIDTH = 2.6;
const OUT = "src/spatial/assets/controller.glb";

type Group = "paper" | "ink" | "detail";
type Vec3 = [number, number, number];
/** A 4×4 matrix in glTF's order: column by column. */
type Matrix = number[];

interface Part {
  /** The name of the group node it sits in, as in the lists above. */
  name: string;
  positions: Float64Array;
  normals: Float64Array;
  indices: Float64Array;
}

interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: Matrix;
  translation?: Vec3;
  rotation?: [number, number, number, number];
  scale?: Vec3;
}

interface Gltf {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: GltfNode[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
}

/** Reads a number from an array, failing loudly instead of returning undefined. */
function at(values: ArrayLike<number>, index: number): number {
  const value = values[index];
  if (value === undefined) throw new Error(`Index ${index} is outside the data (length ${values.length}).`);
  return value;
}

function item<T>(values: readonly T[] | undefined, index: number, what: string): T {
  const value = values?.[index];
  if (value === undefined) throw new Error(`The file refers to ${what} ${index}, which it does not have.`);
  return value;
}

// ---------------------------------------------------------------------------------------------
// Reading

function readGlb(path: string): { gltf: Gltf; bin: Buffer } {
  const file = readFileSync(path);
  if (file.length < 20 || file.toString("ascii", 0, 4) !== "glTF" || file.readUInt32LE(4) !== 2) {
    throw new Error(`${path} is not a glTF 2.0 binary (.glb) file.`);
  }
  const jsonLength = file.readUInt32LE(12);
  if (file.toString("ascii", 16, 20) !== "JSON") throw new Error("The .glb has no JSON chunk first.");
  const gltf = JSON.parse(file.toString("utf8", 20, 20 + jsonLength)) as Gltf;
  const binHeader = 20 + jsonLength;
  if (file.toString("ascii", binHeader + 4, binHeader + 8) !== "BIN\0") throw new Error("The .glb has no binary chunk.");
  const binLength = file.readUInt32LE(binHeader);
  return { gltf, bin: file.subarray(binHeader + 8, binHeader + 8 + binLength) };
}

const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** One accessor's values as plain numbers (positions, normals or indices). */
function readAccessor(gltf: Gltf, bin: Buffer, index: number): Float64Array {
  const accessor = item(gltf.accessors, index, "accessor");
  const view = item(gltf.bufferViews, accessor.bufferView, "buffer view");
  const size = COMPONENTS[accessor.type];
  if (size === undefined) throw new Error(`Unsupported accessor type ${accessor.type}.`);
  const read: Record<number, [number, (offset: number) => number]> = {
    5126: [4, (offset) => bin.readFloatLE(offset)],
    5125: [4, (offset) => bin.readUInt32LE(offset)],
    5123: [2, (offset) => bin.readUInt16LE(offset)],
    5121: [1, (offset) => bin.readUInt8(offset)],
  };
  const reader = read[accessor.componentType];
  if (reader === undefined) throw new Error(`Unsupported component type ${accessor.componentType}.`);
  const [bytes, get] = reader;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const stride = view.byteStride ?? size * bytes;
  const out = new Float64Array(accessor.count * size);
  for (let k = 0; k < accessor.count; k += 1) {
    for (let c = 0; c < size; c += 1) out[k * size + c] = get(start + k * stride + c * bytes);
  }
  return out;
}

const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiply(a: Matrix, b: Matrix): Matrix {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      for (let k = 0; k < 4; k += 1) out[c * 4 + r] = at(out, c * 4 + r) + at(a, k * 4 + r) * at(b, c * 4 + k);
    }
  }
  return out;
}

/** A node's own transform, from its matrix or from translation, rotation and scale. */
function localMatrix(node: GltfNode): Matrix {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

/** Turns normals the way a matrix turns surfaces: by the inverse-transpose of its 3×3 part. */
function normalTransform(m: Matrix): (x: number, y: number, z: number) => Vec3 {
  // The 3×3 part, row by row.
  const [a, b, c] = [at(m, 0), at(m, 4), at(m, 8)];
  const [d, e, f] = [at(m, 1), at(m, 5), at(m, 9)];
  const [g, h, i] = [at(m, 2), at(m, 6), at(m, 10)];
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  // Its inverse, row by row; applying the transpose of that turns a normal.
  const inverse = [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map(
    (value) => value / det,
  );
  const n = (index: number) => at(inverse, index);
  return (x, y, z) => [n(0) * x + n(3) * y + n(6) * z, n(1) * x + n(4) * y + n(7) * z, n(2) * x + n(5) * y + n(8) * z];
}

/** Every mesh in the scene, moved into world space, with the name of the group it sits in. */
function readParts(gltf: Gltf, bin: Buffer): Part[] {
  const parts: Part[] = [];
  const visit = (index: number, parent: Matrix, parentName: string) => {
    const node = item(gltf.nodes, index, "node");
    const matrix = multiply(parent, localMatrix(node));
    if (node.mesh !== undefined) {
      for (const primitive of item(gltf.meshes, node.mesh, "mesh").primitives) {
        const position = primitive.attributes.POSITION;
        const normal = primitive.attributes.NORMAL;
        if (position === undefined || normal === undefined || primitive.indices === undefined) {
          throw new Error(`Part ${parentName} needs positions, normals and indices.`);
        }
        const source = readAccessor(gltf, bin, position);
        const sourceNormals = readAccessor(gltf, bin, normal);
        const turnNormal = normalTransform(matrix);
        const positions = new Float64Array(source.length);
        const normals = new Float64Array(source.length);
        for (let k = 0; k < source.length; k += 3) {
          const [x, y, z] = [at(source, k), at(source, k + 1), at(source, k + 2)];
          positions[k] = at(matrix, 0) * x + at(matrix, 4) * y + at(matrix, 8) * z + at(matrix, 12);
          positions[k + 1] = at(matrix, 1) * x + at(matrix, 5) * y + at(matrix, 9) * z + at(matrix, 13);
          positions[k + 2] = at(matrix, 2) * x + at(matrix, 6) * y + at(matrix, 10) * z + at(matrix, 14);
          const turned = turnNormal(at(sourceNormals, k), at(sourceNormals, k + 1), at(sourceNormals, k + 2));
          const length = Math.hypot(...turned) || 1;
          normals[k] = turned[0] / length;
          normals[k + 1] = turned[1] / length;
          normals[k + 2] = turned[2] / length;
        }
        parts.push({ name: parentName, positions, normals, indices: readAccessor(gltf, bin, primitive.indices) });
      }
    }
    for (const child of node.children ?? []) visit(child, matrix, node.name ?? `node ${index}`);
  };
  for (const root of item(gltf.scenes, gltf.scene ?? 0, "scene").nodes) visit(root, IDENTITY, "");
  return parts;
}

function bounds(positions: ArrayLike<number>): { low: Vec3; high: Vec3 } {
  const low: Vec3 = [Infinity, Infinity, Infinity];
  const high: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < positions.length; k += 3) {
    for (const c of [0, 1, 2] as const) {
      low[c] = Math.min(low[c], at(positions, k + c));
      high[c] = Math.max(high[c], at(positions, k + c));
    }
  }
  return { low, high };
}

// ---------------------------------------------------------------------------------------------
// Changing

/** A plain round button, 0.17 across and 0.12 deep, on the spot where the PS button was. */
function roundButton(psButton: Part): Part {
  const { low, high } = bounds(psButton.positions);
  const cx = (low[0] + high[0]) / 2;
  const cy = (low[1] + high[1]) / 2;
  // Face it the way the old button faced: the average of its front-facing normals.
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let k = 0; k < psButton.normals.length; k += 3) {
    if (at(psButton.normals, k + 2) > 0.5) {
      nx += at(psButton.normals, k);
      ny += at(psButton.normals, k + 1);
      nz += at(psButton.normals, k + 2);
    }
  }
  const length = Math.hypot(nx, ny, nz);
  nx /= length;
  ny /= length;
  nz /= length;
  const top = high[2] - 0.01;
  const radius = 0.17;
  const depth = 0.12;
  const segments = 48;
  // Two directions across the button's face, at right angles to its normal and to each other.
  const vRaw: Vec3 = [0, nz, -ny]; // the normal × (1, 0, 0)
  const vLength = Math.hypot(...vRaw);
  const v: Vec3 = [vRaw[0] / vLength, vRaw[1] / vLength, vRaw[2] / vLength];
  const u: Vec3 = [v[1] * nz - v[2] * ny, v[2] * nx - v[0] * nz, v[0] * ny - v[1] * nx];
  const rim = (angle: number, height: number): Vec3 => [
    cx + radius * (Math.cos(angle) * u[0] + Math.sin(angle) * v[0]) + height * nx,
    cy + radius * (Math.cos(angle) * u[1] + Math.sin(angle) * v[1]) + height * ny,
    top + radius * (Math.cos(angle) * u[2] + Math.sin(angle) * v[2]) + height * nz,
  ];
  const positions: number[] = [cx, cy, top];
  const normals: number[] = [nx, ny, nz];
  const indices: number[] = [];
  // The flat top: a fan of triangles around the centre.
  for (let i = 0; i < segments; i += 1) {
    positions.push(...rim((i / segments) * Math.PI * 2, 0));
    normals.push(nx, ny, nz);
  }
  for (let i = 0; i < segments; i += 1) indices.push(0, 1 + i, 1 + ((i + 1) % segments));
  // The side: a band of quads going down into the body.
  const side = positions.length / 3;
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    const out: Vec3 = [
      Math.cos(angle) * u[0] + Math.sin(angle) * v[0],
      Math.cos(angle) * u[1] + Math.sin(angle) * v[1],
      Math.cos(angle) * u[2] + Math.sin(angle) * v[2],
    ];
    positions.push(...rim(angle, 0));
    normals.push(...out);
    positions.push(...rim(angle, -depth));
    normals.push(...out);
  }
  for (let i = 0; i < segments; i += 1) {
    const a = side + i * 2;
    const b = side + ((i + 1) % segments) * 2;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return { name: "round button", positions: Float64Array.from(positions), normals: Float64Array.from(normals), indices: Float64Array.from(indices) };
}

/** Face up, grips toward the viewer: (x, y, z) becomes (x, z, -y). */
function lieFlat(values: Float64Array): Float64Array {
  const out = new Float64Array(values.length);
  for (let k = 0; k < values.length; k += 3) {
    out[k] = at(values, k);
    out[k + 1] = at(values, k + 2);
    out[k + 2] = -at(values, k + 1);
  }
  return out;
}

interface Packed {
  positions: number[];
  normals: number[];
  indices: number[];
}

/**
 * Merges a group's parts into one mesh: positions as 16-bit fractions of the model's half size,
 * normals as 8-bit, identical vertices shared, triangles that collapsed to a line dropped.
 */
function pack(parts: Part[], half: Vec3): Packed {
  const to16 = (value: number, size: number) => Math.max(-32767, Math.min(32767, Math.round((value / size) * 32767)));
  const to8 = (value: number) => Math.max(-127, Math.min(127, Math.round(value * 127)));
  const seen = new Map<string, number>();
  const packed: Packed = { positions: [], normals: [], indices: [] };
  for (const part of parts) {
    const remap = new Int32Array(part.positions.length / 3);
    for (let k = 0; k < part.positions.length / 3; k += 1) {
      const position = [0, 1, 2].map((c) => to16(at(part.positions, k * 3 + c), half[c as 0 | 1 | 2]));
      // Normals are stored in the stretched space the node's scale undoes: store n × scale,
      // normalised, so the scale's inverse-transpose brings back the true normal.
      const stretched = [0, 1, 2].map((c) => at(part.normals, k * 3 + c) * half[c as 0 | 1 | 2]);
      const length = Math.hypot(...stretched) || 1;
      const normal = stretched.map((value) => to8(value / length));
      const key = `${position.join(",")}|${normal.join(",")}`;
      let id = seen.get(key);
      if (id === undefined) {
        id = packed.positions.length / 3;
        seen.set(key, id);
        packed.positions.push(...position);
        packed.normals.push(...normal);
      }
      remap[k] = id;
    }
    for (let k = 0; k < part.indices.length; k += 3) {
      const a = at(remap, at(part.indices, k));
      const b = at(remap, at(part.indices, k + 1));
      const c = at(remap, at(part.indices, k + 2));
      if (a !== b && b !== c && a !== c) packed.indices.push(a, b, c);
    }
  }
  return packed;
}

// ---------------------------------------------------------------------------------------------
// Writing

function writeGlb(path: string, groups: [Group, Packed][], half: Vec3): number {
  const chunks: Buffer[] = [];
  let offset = 0;
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const meshes: object[] = [];
  const nodes: object[] = [];
  const addView = (data: Buffer, target: number, stride?: number) => {
    const padding = (4 - (data.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, ...(stride ? { byteStride: stride } : {}), target });
    chunks.push(data, Buffer.alloc(padding));
    offset += data.length + padding;
    return bufferViews.length - 1;
  };
  for (const [name, { positions, normals, indices }] of groups) {
    const count = positions.length / 3;
    // Each vertex: three 16-bit positions plus 2 bytes of padding, and three 8-bit normals plus 1.
    const positionData = Buffer.alloc(count * 8);
    const normalData = Buffer.alloc(count * 4);
    const low = [32767, 32767, 32767];
    const high = [-32767, -32767, -32767];
    for (let k = 0; k < count; k += 1) {
      for (const c of [0, 1, 2] as const) {
        const value = at(positions, k * 3 + c);
        positionData.writeInt16LE(value, k * 8 + c * 2);
        normalData.writeInt8(at(normals, k * 3 + c), k * 4 + c);
        low[c] = Math.min(at(low, c), value);
        high[c] = Math.max(at(high, c), value);
      }
    }
    const wide = count > 65535;
    const indexData = Buffer.alloc(indices.length * (wide ? 4 : 2));
    indices.forEach((value, k) => (wide ? indexData.writeUInt32LE(value, k * 4) : indexData.writeUInt16LE(value, k * 2)));
    const positionView = addView(positionData, 34962, 8);
    const normalView = addView(normalData, 34962, 4);
    const indexView = addView(indexData, 34963);
    accessors.push({ bufferView: positionView, componentType: 5122, normalized: true, count, type: "VEC3", min: low, max: high });
    accessors.push({ bufferView: normalView, componentType: 5120, normalized: true, count, type: "VEC3" });
    accessors.push({ bufferView: indexView, componentType: wide ? 5125 : 5123, count: indices.length, type: "SCALAR" });
    const first = accessors.length - 3;
    meshes.push({ name, primitives: [{ attributes: { POSITION: first, NORMAL: first + 1 }, indices: first + 2 }] });
    // The node's scale turns the 16-bit fractions back into model units.
    nodes.push({ name, mesh: meshes.length - 1, scale: half, translation: [0, 0, 0] });
  }
  const bin = Buffer.concat(chunks);
  const json = {
    asset: {
      version: "2.0",
      generator: "SIGNAL studio/scripts/controller-model.ts",
      copyright: '"PS5 Controller" by Taohid Animation, CC BY 4.0',
      extras: {
        title: "PS5 Controller",
        author: "Taohid Animation (https://sketchfab.com/taohidanimation)",
        license: "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)",
        source: "https://sketchfab.com/3d-models/ps5-controller-b7bb9c5102a04cb0b1966c6d02bad7d6",
        changes:
          "Geometry only: textures, UVs and materials removed; PlayStation logo and logo-shaped button removed and replaced by a plain round button; turned, scaled, welded and quantised.",
      },
    },
    extensionsUsed: ["KHR_mesh_quantization"],
    extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0,
    scenes: [{ nodes: nodes.map((_, index) => index) }],
    nodes,
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength: bin.length }],
  };
  let jsonData = Buffer.from(JSON.stringify(json));
  jsonData = Buffer.concat([jsonData, Buffer.alloc((4 - (jsonData.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12);
  header.write("glTF", 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonData.length + 8 + bin.length, 8);
  const chunkHeader = (length: number, type: string) => {
    const data = Buffer.alloc(8);
    data.writeUInt32LE(length, 0);
    data.write(type, 4);
    return data;
  };
  const file = Buffer.concat([header, chunkHeader(jsonData.length, "JSON"), jsonData, chunkHeader(bin.length, "BIN\0"), bin]);
  writeFileSync(path, file);
  return file.length;
}

// ---------------------------------------------------------------------------------------------

function main(args: string[]) {
  const [input, output = OUT] = args;
  if (!input) throw new Error("Usage: controller-model.ts <download.glb> [out.glb | --list]");
  const { gltf, bin } = readGlb(input);
  const parts = readParts(gltf, bin);

  if (output === "--list") {
    for (const part of parts) {
      const { low, high } = bounds(part.positions);
      const centre = low.map((value, c) => ((value + at(high, c)) / 2).toFixed(2)).join(", ");
      console.log(`${part.name.padEnd(26)} ${String(part.indices.length / 3).padStart(6)} triangles, centre ${centre}`);
    }
    return;
  }

  const names = new Set(parts.map((part) => part.name));
  const missing = [...PAPER, ...DETAIL, ...DROP].filter((name) => !names.has(name));
  if (missing.length > 0) throw new Error(`Not the expected model: no part named ${missing.join(", ")}. Run with --list.`);

  const groups: Record<Group, Part[]> = { paper: [], ink: [], detail: [] };
  for (const part of parts) {
    if (DROP.includes(part.name)) continue;
    groups[PAPER.includes(part.name) ? "paper" : DETAIL.includes(part.name) ? "detail" : "ink"].push(part);
  }
  const psButton = parts.find((part) => part.name === PS_BUTTON);
  if (psButton) groups.detail.push(roundButton(psButton));

  // Lie it flat, then scale and centre it on the whole model's box.
  const everything = [...groups.paper, ...groups.ink, ...groups.detail];
  for (const part of everything) {
    part.positions = lieFlat(part.positions);
    part.normals = lieFlat(part.normals);
  }
  const all = new Float64Array(everything.reduce((total, part) => total + part.positions.length, 0));
  let filled = 0;
  for (const part of everything) {
    all.set(part.positions, filled);
    filled += part.positions.length;
  }
  const { low, high } = bounds(all);
  const scale = WIDTH / (high[0] - low[0]);
  const centre: Vec3 = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
  for (const part of everything) {
    for (let k = 0; k < part.positions.length; k += 3) {
      for (const c of [0, 1, 2] as const) part.positions[k + c] = (at(part.positions, k + c) - centre[c]) * scale;
    }
  }
  const half: Vec3 = [((high[0] - low[0]) / 2) * scale, ((high[1] - low[1]) / 2) * scale, ((high[2] - low[2]) / 2) * scale];

  const packed: [Group, Packed][] = (["paper", "ink", "detail"] as const).map((name) => [name, pack(groups[name], half)]);
  for (const [name, { positions, indices }] of packed) {
    console.log(`${name.padEnd(7)} ${positions.length / 3} vertices, ${indices.length / 3} triangles`);
  }
  const bytes = writeGlb(output, packed, half);
  console.log(`Wrote ${output}, ${Math.round(bytes / 1024)} KiB. Half size ${half.map((value) => value.toFixed(3)).join(" × ")}.`);
}

main(process.argv.slice(2));
