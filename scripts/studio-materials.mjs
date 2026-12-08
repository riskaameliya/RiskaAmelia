import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Coordinates use a 550-pixel-wide preview of the supplied paintings.
const textures = {
  "Exterior plaster": ["door", 383, 105, 24, 38],
  "Roof tiles": ["house", 388, 23, 86, 25],
  "Weathered eaves": ["door", 367, 86, 25, 32],
  "Painted grass": ["landscape", 11, 219, 48, 44],
  "Painted sage": ["threshold", 423, 225, 55, 62],
  "Painted door": ["door", 308, 96, 36, 142],
  "Hall runner": ["hall", 270, 264, 98, 40],
  "Hall painted trim": ["threshold", 423, 219, 48, 65],
  "Hall botanical": ["gallery", 52, 181, 72, 80],
  "Hall plaster": ["hall", 397, 107, 29, 98],
  "Soft vault plaster": ["hall", 397, 107, 29, 98],
  "Studio cottage study": ["gallery", 211, 76, 157, 116],
  "Studio bridge study": ["gallery", 32, 31, 116, 105],
  "Studio lavender study": ["gallery", 429, 40, 91, 77],
  "Studio flower study": ["gallery", 457, 166, 50, 72],
  "Painted oak": ["book", 358, 54, 90, 56],
  "Painted floor": ["studio", 206, 245, 38, 24],
  "Painted rug": ["studio", 246, 285, 106, 16],
  "Frame molding": ["gallery", 234, 56, 104, 12],
  "Book left": ["book", 145, 169, 102, 53],
  "Book right": ["book", 305, 174, 115, 61],
  "Stone path": ["door", 161, 282, 100, 22],
  "Countryside backdrop": ["landscape", 314, 1, 236, 153],
  "Window landscape": ["landscape", 246, 0, 304, 207],
  "Hall landscape": ["threshold", 177, 49, 30, 37],
  "Conservatory painting": ["studio", 335, 81, 56, 44],
  "Cottage glass": ["window", 154, 23, 27, 35],
  "Desk linen": ["book", 352, 54, 28, 21],
  "Woven seat": ["hall", 452, 250, 23, 25],
  "Lily pond reflections": ["landscape", 380, 205, 150, 56],
  "Pond reflections": ["house", 175, 205, 73, 39],
};

async function windowLight() {
  let seed = 12839;
  const random = () =>
    (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const dabs = Array.from({ length: 440 }, () => {
    const y = 35 + random() * 440;
    const x = 65 + random() * 345 + (y - 250) * 0.12;
    const opacity = (0.14 + random() * 0.44).toFixed(2);
    return `<ellipse cx="${x}" cy="${y}" rx="${1 + random() * 14}" ry="${1 + random() * 5}" opacity="${opacity}" transform="rotate(-17 ${x} ${y})"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <defs><radialGradient id="falloff"><stop stop-color="white"/><stop offset="1" stop-color="black"/></radialGradient>
    <mask id="soft"><rect width="512" height="512" fill="url(#falloff)"/></mask></defs>
    <g fill="#fff0c5" mask="url(#soft)">${dabs}</g>
  </svg>`;
  return sharp(Buffer.from(svg)).flip().png().toBuffer();
}

async function readTile(name, [source, x, y, w, h]) {
  const image = sharp(
    fileURLToPath(new URL(`../public/revamp/${source}.webp`, import.meta.url)),
  );
  const { width, height } = await image.metadata();
  const scale = width / 550;
  const left = Math.round(x * scale);
  const top = Math.round(y * scale);
  const { data, info } = await image
    .extract({
      left,
      top,
      width: Math.min(Math.round(w * scale), width - left),
      height: Math.min(Math.round(h * scale), height - top),
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  // The GLB is seen from an oblique camera: keep the underlying paint dabs
  // legible at a useful scale and soften the contrast in extreme highlights.
  const finishes = {
    "Soft vault plaster": {
      veil: "#aa9478",
      strength: 0.96,
      colors: ["#a9937a", "#ab957a", "#af9a80", "#ac977c"],
    },
    "Exterior plaster": {
      veil: "#d9ccb3",
      strength: 0.32,
      colors: ["#dccdb0", "#cbbdbe", "#e8d7bd", "#b9b6ba", "#c6c397"],
    },
    "Roof tiles": {
      veil: "#a9928b",
      strength: 0.28,
      colors: ["#bda28e", "#a18b8b", "#b5a1a5", "#d2ad91"],
    },
    "Weathered eaves": {
      veil: "#bcb29d",
      strength: 0.38,
      colors: ["#c1b59c", "#a4ada3", "#baaaa1", "#ded0b8"],
    },
    "Painted grass": {
      veil: "#9aa48a",
      strength: 0.47,
      colors: ["#a0ab88", "#828f7a", "#bcb98d", "#a6ad8d"],
    },
  };
  const finish = finishes[name];
  const base = sharp(data, { raw: info }).flip();
  if (!finish) return base.jpeg({ quality: 91 }).toBuffer();

  const paint = [];
  let seed = 711;
  const random = () =>
    (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let mark = 0; mark < 420; mark++) {
    const x = random() * 512;
    const y = random() * 512;
    const length = 3 + random() * 16;
    const shift = -6 + random() * 12;
    const color = finish.colors[Math.floor(random() * finish.colors.length)];
    const alpha = (0.14 + random() * 0.42).toFixed(2);
    paint.push(
      `<path d="M${x} ${y} q${length / 2} ${shift} ${length} ${shift / 3}" fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-width="${2 + random() * 5}" stroke-linecap="round"/>`,
    );
  }
  const veil = Buffer.from(
    `<svg width="512" height="512"><rect width="100%" height="100%" fill="${finish.veil}" opacity="${finish.strength}"/>${paint.join("")}</svg>`,
  );
  return base
    .resize(512, 512, { fit: "fill" })
    .composite([{ input: veil }])
    .jpeg({ quality: 89 })
    .toBuffer();
}

// Add embedded JPEGs to the exporter output so the GLB stays self-contained.
export async function embedStudioMaterials(glb) {
  const input = Buffer.from(glb);
  const jsonEnd = 20 + input.readUInt32LE(12);
  const document = JSON.parse(input.toString("utf8", 20, jsonEnd));
  const binary = [input.subarray(jsonEnd + 8)];
  let offset = binary[0].length;
  document.images = [];
  document.textures = [];
  document.samplers = [{ wrapS: 33648, wrapT: 33648 }];

  for (const material of document.materials) {
    const crop = textures[material.name];
    const isWindowLight = material.name === "Sunlight through studio foliage";
    if (!crop && !isWindowLight) continue;
    const encoded = isWindowLight
      ? await windowLight()
      : await readTile(material.name, crop);
    const view = document.bufferViews.length;
    document.bufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: encoded.length,
    });
    const texture = document.textures.length;
    document.images.push({
      name: material.name,
      mimeType: isWindowLight ? "image/png" : "image/jpeg",
      bufferView: view,
    });
    document.textures.push({ source: texture, sampler: 0 });
    material.pbrMetallicRoughness.baseColorTexture = { index: texture };
    delete material.pbrMetallicRoughness.baseColorFactor;
    if (
      [
        "Exterior plaster",
        "Roof tiles",
        "Weathered eaves",
        "Painted grass",
      ].includes(material.name)
    ) {
      material.emissiveTexture = { index: texture };
      material.emissiveFactor = [0.13, 0.13, 0.13];
    }
    const padding = Buffer.alloc((4 - (encoded.length % 4)) % 4);
    binary.push(encoded, padding);
    offset += encoded.length + padding.length;
  }

  document.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(document));
  const jsonPadding = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20);
  const header = Buffer.from(input.subarray(0, 20));
  const binaryHeader = Buffer.from(input.subarray(jsonEnd, jsonEnd + 8));
  header.writeUInt32LE(json.length + jsonPadding.length, 12);
  binaryHeader.writeUInt32LE(offset, 0);
  header.writeUInt32LE(28 + json.length + jsonPadding.length + offset, 8);

  return Buffer.concat([header, json, jsonPadding, binaryHeader, ...binary]);
}
