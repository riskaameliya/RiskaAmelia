import { writeFile } from "node:fs/promises";
import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  MeshStandardMaterial,
  Scene,
  Shape,
  ShapeGeometry,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { embedStudioMaterials } from "./studio-materials.mjs";
import { addStudioDetails } from "./studio-details.mjs";

// GLTFExporter uses FileReader to pack its binary buffer in the browser.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const scene = new Scene();
const materials = new Map();

function material(name, color) {
  if (!materials.has(name)) {
    materials.set(
      name,
      new MeshStandardMaterial({ name, color, roughness: 0.94 }),
    );
  }
  return materials.get(name);
}

const tileSize = {
  "Exterior plaster": 2.4,
  "Painted grass": 2.6,
  "Lily pond reflections": 8.6,
  "Hall plaster": 1.85,
  "Painted floor": 1.7,
  "Painted oak": 1.6,
  "Stone path": 1.35,
};

function box(name, size, at, finish, parent = scene) {
  const [label, color] = Array.isArray(finish) ? finish : [finish, finish];
  const soften =
    /^(Cottage eaves|Sloped cottage roof|Cottage window|Stone windowsill|Door leaf|Door casing|Door lintel|Recessed door panel|Shutter$)/.test(
      name,
    );
  const geometry = soften
    ? new RoundedBoxGeometry(...size, 2, Math.min(...size) * 0.24)
    : new BoxGeometry(...size);
  const tile = tileSize[label];
  if (tile && !soften) {
    const [width, height, depth] = size;
    const faceSizes = [
      [depth, height],
      [depth, height],
      [width, depth],
      [width, depth],
      [width, height],
      [width, height],
    ];
    const uv = geometry.getAttribute("uv");
    faceSizes.forEach(([u, v], face) => {
      for (let corner = 0; corner < 4; corner++) {
        const index = face * 4 + corner;
        uv.setXY(
          index,
          (uv.getX(index) * u) / tile,
          (uv.getY(index) * v) / tile,
        );
      }
    });
  }
  const mesh = new Mesh(geometry, material(label, color));
  mesh.name = name;
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

const plaster = ["Exterior plaster", "#b9a385"];
const hall = ["Hall plaster", "#bc9d74"];
const studio = hall;
const sage = ["Painted sage", "#526c59"];
const oak = ["Painted oak", "#8c5532"];
const gilt = ["Frame molding", "#b58c47"];
const stone = ["Stone path", "#aa9673"];
const roofTiles = ["Roof tiles", "#794e44"];

box("Garden", [45, 0.31, 34], [-4, -0.23, 2], ["Painted grass", "#839171"]);
const frontPondShape = new Shape();
frontPondShape.absellipse(0, 0, 5.75, 4.35, 0, Math.PI * 2, false, -0.1);
const frontPondGeometry = new ShapeGeometry(frontPondShape, 32);
const frontWaterUV = frontPondGeometry.getAttribute("uv");
for (let i = 0; i < frontWaterUV.count; i++) {
  frontWaterUV.setXY(
    i,
    (frontWaterUV.getX(i) + 6) / 12,
    (frontWaterUV.getY(i) + 4.5) / 9,
  );
}
const frontPond = new Mesh(
  frontPondGeometry,
  material("Pond reflections", "#426c71"),
);
frontPond.name = "Garden pond near the cottage";
frontPond.rotation.x = -Math.PI / 2;
frontPond.position.set(-7.5, -0.057, 7);
scene.add(frontPond);
for (let step = 0; step < 10; step++) {
  const paver = box(
    "Garden paver",
    [2.5 - (step % 3) * 0.11, 0.045, 0.54],
    [Math.sin(step * 0.61) * 0.09, -0.036, step * 0.58],
    stone,
  );
  paver.rotation.y = Math.sin(step * 1.61) * 0.026;
}

const facadeHeight = 5.65;
for (const side of [-1, 1]) {
  box(
    "Cottage façade",
    [4.6, facadeHeight, 0.35],
    [side * 3.35, facadeHeight / 2, 0],
    plaster,
  );
  box("Shutter", [1.8, 1.5, 0.15], [side * 3.55, 2.5, 0.25], sage);
  box(
    "Cottage window",
    [1.19, 1.17, 0.18],
    [side * 3.55, 2.5, 0.31],
    ["Cottage glass", "#a9b4a1"],
  );
  for (const offset of [-0.25, 0.25]) {
    box(
      "Window muntin",
      [0.05, 1.17, 0.05],
      [side * 3.55 + offset, 2.5, 0.43],
      sage,
    );
  }
  box("Door casing", [0.17, 2.85, 0.36], [side * 1.03, 1.425, 0.12], sage);
  box("Hall wall", [0.22, 3.5, 8.5], [side * 1.72, 1.75, -4.3], hall);
  box("Hall skirting", [0.08, 0.17, 8.4], [side * 1.58, 0.1, -4.32], oak);
  if (side === 1)
    box("Studio wall", [0.25, 4.2, 10.8], [5.45, 2.1, -13.9], studio);
  box(
    "Studio entrance wall",
    [3.83, 4.2, 0.25],
    [side * 3.55, 2.1, -8.55],
    studio,
  );
}
// The writing nook has an actual opening overlooking the side garden.
box("Writing wall, front", [0.25, 4.2, 4.75], [-5.45, 2.1, -10.88], studio);
box("Writing wall, back", [0.25, 4.2, 3.5], [-5.45, 2.1, -17.55], studio);
box(
  "Writing window sill wall",
  [0.25, 1.25, 2.6],
  [-5.45, 0.625, -14.56],
  studio,
);
box("Writing window header", [0.25, 1.0, 2.6], [-5.45, 3.7, -14.56], studio);
for (const y of [1.25, 3.2]) {
  box("Writing window casing", [0.27, 0.12, 2.72], [-5.4, y, -14.56], sage);
}
for (const side of [-1, 1]) {
  const z = -14.56 + side * 1.22;
  box("Writing window jamb", [0.27, 2.07, 0.11], [-5.4, 2.23, z], sage);
  const hinge = new Group();
  hinge.name = side < 0 ? "WindowHingeLeft" : "WindowHingeRight";
  hinge.position.set(-5.48, 1.29, z);
  scene.add(hinge);
  for (const y of [0.035, 0.96, 1.86]) {
    box(
      "Casement crossbar",
      [0.07, 0.065, 1.18],
      [0, y, -side * 0.59],
      sage,
      hinge,
    );
  }
  for (const inset of [0.04, 1.14]) {
    box(
      "Casement stile",
      [0.07, 1.84, 0.065],
      [0, 0.95, -side * inset],
      sage,
      hinge,
    );
  }
  box(
    "Casement latch",
    [0.095, 0.085, 0.05],
    [0.045, 0.94, -side * 1.095],
    ["Frame molding", "#b58c47"],
    hinge,
  );
}
box(
  "Cottage side garden",
  [13, 0.22, 20],
  [-11.82, -0.13, -15],
  ["Painted grass", "#839171"],
);
box(
  "Far bank and garden",
  [27, 0.22, 28],
  [-29.4, -0.15, -15],
  ["Painted grass", "#839171"],
);
const pondOutline = new Shape();
pondOutline.moveTo(8.6, 0);
pondOutline.bezierCurveTo(8.9, 4.3, 3.8, 6.4, -1.1, 5.9);
pondOutline.bezierCurveTo(-6.6, 5.5, -9.1, 3.1, -8.7, -0.1);
pondOutline.bezierCurveTo(-8.2, -4.9, -4.4, -6, 0.7, -5.5);
pondOutline.bezierCurveTo(5.2, -5.4, 8.3, -3.7, 8.6, 0);
const pondSurface = new ShapeGeometry(pondOutline, 20);
const waterUV = pondSurface.getAttribute("uv");
for (let vertex = 0; vertex < waterUV.count; vertex++) {
  waterUV.setXY(
    vertex,
    (waterUV.getX(vertex) + 9) / 12,
    (waterUV.getY(vertex) + 6) / 12,
  );
}
const pond = new Mesh(
  pondSurface,
  material("Lily pond reflections", "#73968a"),
);
pond.name = "Water-lily pond beyond the window";
pond.rotation.x = -Math.PI / 2;
pond.scale.set(1.48, 1.78, 1);
pond.position.set(-25.8, 0.007, -16.15);
scene.add(pond);
const lily = new IcosahedronGeometry(1, 1);
for (let index = 0; index < 28; index++) {
  const turn = index * 2.39996;
  const reach = Math.sqrt((index + 1) / 28);
  const x = -25.8 + Math.cos(turn) * reach * 11.59;
  const z = -16.15 + Math.sin(turn) * reach * 9.22;
  const pad = new Mesh(lily, material("Garden lily leaves", "#7a9272"));
  pad.name = "Floating lily pad";
  pad.scale.set(0.19 + (index % 3) * 0.065, 0.02, 0.15 + (index % 4) * 0.043);
  pad.position.set(x, 0.018, z);
  pad.rotation.y = index * 0.8;
  scene.add(pad);
  if (index % 3 === 0) {
    const flower = new Mesh(lily, material("Water lily flowers", "#edc3b8"));
    flower.name = "Water lily bloom";
    flower.scale.set(0.11, 0.071, 0.104);
    flower.position.set(x + 0.08, 0.064, z);
    scene.add(flower);
  }
}
for (let step = 0; step < 9; step++) {
  const x = -6.4 - step * 0.92;
  box(
    "Path to the pond",
    [0.84, 0.031, 1.48],
    [x, -0.005, -14.39 + Math.sin(step / 4) * 0.4],
    ["Stone path", "#baa582"],
  );
}
box("Studio rug", [4.1, 0.02, 5.8], [0.15, 0, -14.7], "#9e7167");
box(
  "Studio rug inner field",
  [3.8, 0.02, 5.5],
  [0.15, 0.006, -14.7],
  ["Hall runner", "#b28674"],
);
for (let index = 0; index < 7; index++) {
  const z = index === 6 ? -20.9 : -3.4 - index * 1.9;
  const x = -9 - (index % 2) * 2.2;
  if (index === 4 || index === 5) continue;
  box("Garden tree trunk", [0.23, 3.9, 0.27], [x, 1.85, z], "#6e6150");
  const crown = new Mesh(
    new IcosahedronGeometry(1, 1),
    new MeshStandardMaterial({
      color: ["#718565", "#84936d", "#657c62"][index % 3],
      roughness: 1,
      flatShading: true,
    }),
  );
  crown.name = "Garden foliage";
  crown.position.set(x, 3.25, z);
  crown.scale.set(1.3, 2 + (index % 3) * 0.28, 1.4);
  crown.rotation.y = index;
  scene.add(crown);
}

const outlook = new Mesh(
  new PlaneGeometry(72, 47),
  new MeshBasicMaterial({ name: "Window landscape", color: "#b8bd97" }),
);
outlook.name = "PondBackdrop";
outlook.rotation.y = Math.PI / 2;
outlook.position.set(-49, 16, -21.3);
scene.add(outlook);

const sky = new Mesh(
  new CylinderGeometry(52, 52, 72, 72, 1, true, 1.12, 3.38).scale(-1, 1, 1),
  new MeshBasicMaterial({ name: "Countryside backdrop", color: "#aabab4" }),
);
sky.name = "CottageBackdrop";
sky.position.set(0, 24, 0);
scene.add(sky);

box("Door lintel", [2.24, 0.16, 0.37], [0, 2.82, 0.12], sage);
const headerBottom = 2.9;
box(
  "Cottage header",
  [2.12, facadeHeight - headerBottom, 0.35],
  [0, (facadeHeight + headerBottom) / 2, 0.008],
  plaster,
);
const roofAngle = 0.9;
const roofSpan = 3.5;
const roofEdge = 0.58;
const ridgeZ = roofEdge - roofSpan * Math.cos(roofAngle);
const ridgeY = facadeHeight + roofSpan * Math.sin(roofAngle);
const tileColors = ["#927264", "#ae8170", "#a57b63", "#836f68", "#bf967b"];
const tiles = tileColors.map(() => []);
for (const side of [-1, 1]) {
  const slope = new Group();
  slope.position.set(
    0,
    (facadeHeight + ridgeY) / 2,
    ridgeZ + (side * roofSpan * Math.cos(roofAngle)) / 2,
  );
  slope.rotation.x = side * roofAngle;
  scene.add(slope);
  box(
    "Sloped cottage roof",
    [11.65, 0.14, roofSpan],
    [0, 0, 0],
    roofTiles,
    slope,
  );
  box(
    "Cottage eaves",
    [11.72, 0.17, 0.24],
    [0, -0.1, (side * roofSpan) / 2],
    ["Weathered eaves", "#b69c82"],
    slope,
  );

  const tile = new CylinderGeometry(
    0.147,
    0.129,
    0.345,
    5,
    1,
    false,
    0,
    Math.PI,
  )
    .rotateX(-Math.PI / 2)
    .scale(1, 0.42, 1);
  for (let row = 0; row < 12; row++) {
    for (let column = 0; column < 41; column++) {
      const x = (column - 20) * 0.28 + ((row % 2) - 0.5) * 0.14;
      const variation = Math.sin(column * 13.7 + row * 7.1);
      const piece = tile
        .clone()
        .rotateY(variation * 0.04)
        .translate(x, 0.092 + variation * 0.013, (row - 5.5) * 0.28);
      tiles[Math.floor((variation + 1) * 2.49)].push(piece);
    }
  }
  tile.dispose();

  const gable = new Shape();
  gable.moveTo(-roofSpan * Math.cos(roofAngle), 0);
  gable.lineTo(roofSpan * Math.cos(roofAngle), 0);
  gable.lineTo(0, ridgeY - facadeHeight);
  gable.closePath();
  const wall = new Mesh(new ShapeGeometry(gable), material(...plaster));
  wall.name = "Plaster cottage gable";
  wall.rotation.y = (side * Math.PI) / 2;
  wall.position.set(side * 5.64, facadeHeight, ridgeZ);
  scene.add(wall);
  for (let index = 0; index < tiles.length; index++) {
    const pieces = tiles[index];
    const mesh = new Mesh(
      mergeGeometries(pieces),
      material("Terracotta glaze " + index, tileColors[index]),
    );
    mesh.name = "Overlapping terracotta roof tiles";
    slope.add(mesh);
    for (const piece of pieces) piece.dispose();
    pieces.length = 0;
  }
}
box(
  "Terracotta ridge cap",
  [11.7, 0.16, 0.23],
  [0, ridgeY + 0.02, ridgeZ],
  roofTiles,
);
box(
  "Cottage chimney",
  [0.69, 1.65, 0.73],
  [3.4, ridgeY + 0.2, ridgeZ],
  ["Weathered eaves", "#b69c82"],
);
box("Chimney cap", [0.82, 0.17, 0.84], [3.4, ridgeY + 1.04, ridgeZ], roofTiles);
box("Hall ceiling", [3.7, 0.22, 8.6], [0, 3.5, -4.3], "#a48e74");
const spring = 4.04;
const vaultWidth = 5.43;
const vaultHeight = 1.92;
const galleryBack = -19.075;
const vaultFront = -8.38;
const coveDepth = 2.3;
const vaultPlaster = material("Soft vault plaster", "#aa9377");
box("Gallery back wall", [11.1, spring, 0.25], [0, spring / 2, -19.2], studio);

// The rear cove starts vertically at the gallery wall and eases into the vault.
const columns = 64;
const coveSteps = 28;
const positions = [];
const uvs = [];
const faces = [];
for (let row = 0; row <= coveSteps + 1; row++) {
  const bend = (Math.min(row / coveSteps, 1) * Math.PI) / 2;
  const z =
    row === coveSteps + 1
      ? vaultFront
      : galleryBack + coveDepth * (1 - Math.cos(bend));
  for (let column = 0; column <= columns; column++) {
    const angle = Math.PI * (1 - column / columns);
    const x = vaultWidth * Math.cos(angle);
    const reach = vaultHeight * Math.sin(angle);
    const y = spring + reach * Math.sin(bend);
    positions.push(x, y, z);
    uvs.push(
      (x + 5.55) / 1.85,
      (spring +
        ((reach + coveDepth) * bend) / 2 +
        Math.max(0, z - galleryBack - coveDepth)) /
        1.85,
    );
    if (row > 0 && column > 0) {
      const current = row * (columns + 1) + column;
      const prior = current - columns - 1;
      faces.push(prior - 1, prior, current, prior - 1, current, current - 1);
    }
  }
}
const vaultSurface = new BufferGeometry();
vaultSurface.setAttribute("position", new Float32BufferAttribute(positions, 3));
vaultSurface.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
vaultSurface.setIndex(faces);
vaultSurface.computeVertexNormals();
const vault = new Mesh(vaultSurface, vaultPlaster);
vault.name = "Smooth barrel vault";
scene.add(vault);

const cap = new Shape();
cap.moveTo(-vaultWidth, spring - 0.01);
for (let index = 0; index <= columns; index++) {
  const angle = Math.PI * (1 - index / columns);
  cap.lineTo(
    Math.cos(angle) * vaultWidth,
    spring + Math.sin(angle) * vaultHeight,
  );
}
cap.lineTo(vaultWidth, spring - 0.01);
cap.closePath();
const vaultCap = new Mesh(
  new ExtrudeGeometry(cap, { depth: 0.14, bevelEnabled: false }),
  vaultPlaster,
);
vaultCap.name = "Vault front wall";
vaultCap.position.z = vaultFront - 0.14;
scene.add(vaultCap);
for (let index = 0; index < 24; index++) {
  box(
    "Floorboard",
    [11, 0.13, 0.8],
    [0, -0.085, -0.4 - index * 0.8],
    ["Painted floor", "#966b4f"],
  );
}

for (let step = 0; step < 3; step++) {
  box(
    "Cottage stoop",
    [2.52 - step * 0.1, 0.047 * (step + 1), 0.36],
    [0, 0.018 * (step + 1), 1.04 - step * 0.34],
    stone,
  );
}

for (const z of [-4.7, -8.4]) {
  const arch = new Mesh(
    new TorusGeometry(1.47, 0.13, 8, 32, Math.PI),
    material(hall[0], hall[1]),
  );
  arch.name = "Plaster arch";
  arch.position.set(0, 1.9, z);
  scene.add(arch);

  // Continue the wall from the arch molding to the adjacent walls and ceiling.
  const infill = new Shape();
  const wallTop = z === -4.7 ? 3.53 : 4.11;
  infill.moveTo(-1.68, 1.9);
  infill.lineTo(-1.47, 1.9);
  for (let step = 1; step <= 48; step++) {
    const angle = Math.PI * (1 - step / 48);
    infill.lineTo(1.47 * Math.cos(angle), 1.9 + 1.47 * Math.sin(angle));
  }
  infill.lineTo(1.68, 1.9);
  infill.lineTo(1.68, wallTop);
  infill.lineTo(-1.68, wallTop);
  infill.closePath();
  const plasterWall = new Mesh(
    new ExtrudeGeometry(infill, { depth: 0.19, bevelEnabled: false }),
    material(hall[0], hall[1]),
  );
  plasterWall.name = "Plaster wall above arch";
  plasterWall.position.z = z - 0.095;
  scene.add(plasterWall);
  for (const side of [-1, 1]) {
    box("Arch pilaster", [0.23, 1.9, 0.27], [side * 1.47, 0.95, z], hall);
  }
}
box("Hall console top", [0.49, 0.08, 1.14], [-1.35, 0.86, -5.75], oak);
for (const x of [-1.52, -1.18]) {
  for (const z of [-6.18, -5.32])
    box("Hall console leg", [0.07, 0.86, 0.07], [x, 0.43, z], oak);
}

const door = new Group();
door.name = "DoorHinge";
door.position.set(-0.94, 0, 0.18);
scene.add(door);
box(
  "Door leaf",
  [1.88, 2.72, 0.12],
  [0.94, 1.36, 0],
  ["Painted door", "#526c59"],
  door,
);
for (const y of [0.68]) {
  box("Recessed door panel", [1.52, 1.08, 0.06], [0.94, y, 0.075], sage, door);
}
box("Brass latch", [0.16, 0.1, 0.11], [1.65, 1.22, 0.12], gilt, door);

for (const [x, y, width, height] of [
  [0, 2.35, 2.7, 1.68],
  [-2.75, 2.65, 1.75, 1.25],
  [2.75, 2.65, 1.75, 1.25],
  [-2.75, 1.22, 1.55, 0.92],
  [2.75, 1.22, 1.55, 0.92],
]) {
  box(
    "Gallery frame",
    [width + 0.16, height + 0.16, 0.15],
    [x, y, -18.99],
    gilt,
  );
  box("Frame mat", [width, height, 0.16], [x, y, -18.95], "#d2bd95");
}
box("Writing desktop", [2.65, 0.14, 1.05], [-3.8, 1.05, -14.6], oak);
for (const x of [-4.95, -2.65]) {
  for (const z of [-15.02, -14.18])
    box("Desk leg", [0.13, 1, 0.13], [x, 0.5, z], oak);
}
for (const side of [-1, 1]) {
  const page = box(
    "Open book page",
    [0.45, 0.07, 0.61],
    [-3.8 + side * 0.22, 1.16, -14.43],
    side < 0 ? ["Book left", "#e9d6a8"] : ["Book right", "#e9d6a8"],
  );
  page.rotation.z = side * 0.1;
}
addStudioDetails(scene, box);

// Batch repeated static details within each part of the walkthrough so the
// renderer can still cull details in other rooms. Hinged objects stay separate.
const detailBatches = new Map();
for (const mesh of scene.children) {
  if (!mesh.isMesh || mesh.material.transparent || !mesh.geometry.index)
    continue;
  const { x, y, z } = mesh.position;
  const area =
    z > -1
      ? "front"
      : z > -8.4
        ? "hall"
        : z > -19.2 && x > -6
          ? "studio"
          : "pond";
  const key = [
    mesh.name,
    mesh.material.uuid,
    area,
    y === 0 && x === 0 && z === 0,
  ].join("|");
  if (!detailBatches.has(key)) detailBatches.set(key, []);
  detailBatches.get(key).push(mesh);
}
for (const meshes of detailBatches.values()) {
  if (meshes.length < 3) continue;
  const pieces = meshes.map((mesh) => {
    mesh.updateMatrix();
    return mesh.geometry.clone().applyMatrix4(mesh.matrix);
  });
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  if (!geometry) continue;
  const batch = new Mesh(geometry, meshes[0].material);
  batch.name = meshes[0].name;
  scene.remove(...meshes);
  scene.add(batch);
}

const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
await writeFile(
  new URL("../public/revamp/painted-studio.glb", import.meta.url),
  await embedStudioMaterials(glb),
);
