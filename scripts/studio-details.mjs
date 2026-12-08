import {
  CatmullRomCurve3,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const oak = ["Painted oak", "#8c5532"];
const sage = ["Painted sage", "#526c59"];
const gilt = ["Frame molding", "#b58c47"];
const ceramic = "#d3c2a0";
const cream = "#e9dbc3";
const green = ["#82967a", "#a1a582", "#748d7e", "#a5a077"];
const pink = ["#bd8196", "#dca1a3", "#edd0bc"];
const ivory = ["#d7c090", "#eee1b5", "#f3e4c0"];
const leafGeometry = new SphereGeometry(1, 5, 3);
const petalGeometry = new SphereGeometry(1, 6, 4);

function seeded(seed) {
  let state = seed;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function addStudioDetails(scene, box) {
  const finishes = new Map();

  function finish(color) {
    if (!finishes.has(color)) {
      const floral =
        green.includes(color) || pink.includes(color) || ivory.includes(color);
      finishes.set(
        color,
        new MeshStandardMaterial({
          color,
          roughness: 0.93,
          emissive: floral ? color : "#000000",
          emissiveIntensity: floral ? 0.18 : 0,
        }),
      );
    }
    return finishes.get(color);
  }

  function object(name, geometry, position, color) {
    const mesh = new Mesh(geometry, finish(color));
    mesh.name = name;
    mesh.position.set(...position);
    scene.add(mesh);
    return mesh;
  }

  function timber(name, from, to, radius, color) {
    const start = new Vector3(...from);
    const delta = new Vector3(...to).sub(start);
    const mesh = object(
      name,
      new CylinderGeometry(radius * 0.84, radius, delta.length(), 7),
      start.addScaledVector(delta, 0.5).toArray(),
      color,
    );
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize());
  }

  function curve(name, coordinates, radius, color) {
    const points = coordinates.map((point) => new Vector3(...point));
    return object(
      name,
      new TubeGeometry(new CatmullRomCurve3(points), 24, radius, 6, false),
      [0, 0, 0],
      color,
    );
  }

  function foliage(name, points, seed, flowerColors, radius) {
    const random = seeded(seed);
    const batches = new Map();
    const transform = new Matrix4();
    const angle = new Quaternion();
    const axis = new Vector3(0, 0, 1);

    function addShape(geometry, point, stretch, color) {
      if (!batches.has(color)) batches.set(color, []);
      angle.setFromAxisAngle(axis, random() * Math.PI);
      transform.compose(new Vector3(...point), angle, new Vector3(...stretch));
      batches.get(color).push(geometry.clone().applyMatrix4(transform));
    }

    for (const [x, y, z] of points) {
      for (let leaf = 0; leaf < 6; leaf++) {
        addShape(
          leafGeometry,
          [
            x + (random() - 0.5) * radius * 3.8,
            y + (random() - 0.5) * radius * 3,
            z + random() * radius,
          ],
          [radius * 0.76, radius * 0.46, radius * 0.14],
          green[Math.floor(random() * green.length)],
        );
      }
      for (let petal = 0; petal < 5; petal++) {
        const radians = petal * ((Math.PI * 2) / 5);
        addShape(
          petalGeometry,
          [
            x + Math.cos(radians) * radius * 0.32,
            y + Math.sin(radians) * radius * 0.31,
            z + radius * 0.65,
          ],
          [radius * 0.38, radius * 0.3, radius * 0.2],
          flowerColors[Math.floor(random() * flowerColors.length)],
        );
      }
      addShape(
        petalGeometry,
        [x, y, z + radius * 0.81],
        [radius * 0.15, radius * 0.16, radius * 0.1],
        "#d6a65f",
      );
    }

    for (const [color, geometries] of batches) {
      object(name, mergeGeometries(geometries), [0, 0, 0], color);
      for (const geometry of geometries) geometry.dispose();
    }
  }

  function vase(name, x, y, z, scale, palette) {
    const profile = [
      [0, 0],
      [0.12, 0],
      [0.18, 0.035],
      [0.22, 0.19],
      [0.19, 0.29],
      [0.095, 0.35],
      [0.1, 0.43],
      [0.075, 0.43],
      [0.072, 0.36],
    ];
    const model = object(
      name,
      new LatheGeometry(
        profile.map(([r, h]) => new Vector2(r * scale, h * scale)),
        18,
      ),
      [x, y, z],
      ceramic,
    );
    model.material = new MeshStandardMaterial({
      color: ceramic,
      roughness: 0.48,
    });
    for (const [height, radius] of [
      [0.055, 0.19],
      [0.25, 0.21],
      [0.405, 0.099],
    ]) {
      const lip = new LatheGeometry(
        [
          new Vector2(radius * scale, height * scale),
          new Vector2((radius + 0.008) * scale, (height + 0.012) * scale),
        ],
        18,
      );
      object("Cobalt ceramic band", lip, [x, y, z], "#546a8a");
    }
    const stems = Array.from({ length: 11 }, (_, index) => {
      const angle = index * 2.4;
      const span = (0.14 + (index % 4) * 0.045) * scale;
      return [
        x + Math.cos(angle) * span,
        y + (0.59 + (index % 5) * 0.05) * scale,
        z + Math.sin(angle) * span,
      ];
    });
    for (const end of stems)
      timber(
        "Bouquet stem",
        [x, y + 0.39 * scale, z],
        end,
        0.007 * scale,
        "#5a744a",
      );
    foliage(
      "Painted bouquet",
      stems,
      Math.floor(x * 100),
      palette,
      0.085 * scale,
    );
  }

  const slateSage = ["Painted sage", "#678880"];
  const upperWindowY = 4.48;
  for (const x of [-3.62, 0.05, 3.66]) {
    box(
      "Upper cottage window sash",
      [0.77, 0.94, 0.12],
      [x, upperWindowY, 0.2],
      slateSage,
    );
    box(
      "Upper cottage window glazed panes",
      [0.58, 0.78, 0.15],
      [x, upperWindowY, 0.22],
      ["Cottage glass", "#94a59e"],
    );
    box(
      "Upper cottage mullion",
      [0.04, 0.82, 0.06],
      [x, upperWindowY, 0.316],
      slateSage,
    );
    box(
      "Upper cottage cross rail",
      [0.61, 0.042, 0.064],
      [x, upperWindowY - 0.01, 0.317],
      slateSage,
    );
    for (const side of [-1, 1]) {
      box(
        "Upper cottage shutter",
        [0.23, 0.9, 0.061],
        [x + side * 0.5, upperWindowY, 0.29],
        slateSage,
      );
      for (let slat = 0; slat < 7; slat++) {
        box(
          "Upper shutter louver",
          [0.19, 0.032, 0.055],
          [x + side * 0.5, upperWindowY - 0.36 + slat * 0.12, 0.315],
          slateSage,
        );
      }
    }
    box(
      "Upper cottage window stone sill",
      [0.91, 0.09, 0.22],
      [x, upperWindowY - 0.51, 0.29],
      cream,
    );
  }

  for (const [x, palette] of [
    [-3.55, pink],
    [3.55, ivory],
  ]) {
    box(
      "Weathered window flower box",
      [1.42, 0.2, 0.27],
      [x, 1.54, 0.445],
      oak,
    );
    box(
      "Flower box upper lip",
      [1.47, 0.056, 0.31],
      [x, 1.659, 0.449],
      slateSage,
    );
    const flowers = Array.from({ length: 18 }, (_, index) => [
      x - 0.64 + index * 0.075,
      1.71 + Math.sin(index * 2.13) * 0.1,
      0.55 + (index % 3) * 0.057,
    ]);
    foliage(
      "Flowers spilling from cottage window boxes",
      flowers,
      Math.floor(x * 355),
      palette,
      0.085,
    );
  }
  for (const [index, side] of [-1, 1].entries()) {
    const brass = "#ab885a";
    const x = side * 1.28;
    box(
      "Small brass lantern wall plate",
      [0.12, 0.26, 0.068],
      [x, 2.18, 0.204],
      brass,
    );
    curve(
      "Bent brass lantern support",
      [
        [x, 2.17, 0.238],
        [x, 2.115, 0.32],
        [x, 2.255, 0.412],
      ],
      0.012,
      brass,
    );
    object(
      "Opal cottage wall lantern",
      new CylinderGeometry(0.057, 0.071, 0.13, 7),
      [x, 2.33, 0.411],
      index ? "#efcd9a" : "#e6c28b",
    );
    object(
      "Cap of cottage wall lantern",
      new CylinderGeometry(0.041, 0.071, 0.051, 7),
      [x, 2.414, 0.411],
      brass,
    );
  }

  function bridgeRise(t) {
    return 0.09 + Math.sin(Math.PI * t) * 0.61;
  }

  const bridgeZ = 5.18;
  for (let step = 0; step <= 19; step++) {
    const t = step / 19;
    const slat = box(
      "Garden bridge wooden plank",
      [0.345, 0.078, 1.32],
      [-11.15 + t * 6.4, bridgeRise(t), bridgeZ],
      oak,
    );
    slat.rotation.z = Math.atan(Math.cos(t * Math.PI) * 0.31);
  }
  for (const side of [-1, 1]) {
    const z = bridgeZ + side * 0.625;
    const line = Array.from({ length: 9 }, (_, index) => {
      const t = index / 8;
      return [-11.15 + t * 6.4, bridgeRise(t) + 0.47, z];
    });
    curve("Sage rail of the garden bridge", line, 0.042, "#7e9d91");
    curve(
      "Lower garden bridge rail",
      line.map(([x, y, z]) => [x, y - 0.19, z]),
      0.026,
      "#839f92",
    );
    for (const [x, y, z] of line) {
      box("Bridge baluster", [0.056, 0.45, 0.056], [x, y - 0.22, z], slateSage);
    }
  }

  const spread = seeded(41);
  for (const [side, palette] of [
    [-1, pink],
    [1, ["#aa9ebd", "#c8adcb", "#ded2e1"]],
  ]) {
    const border = Array.from({ length: 60 }, () => [
      side * (1.54 + spread() * 1.66),
      0.05 + spread() * 0.24,
      1.08 + spread() * 5.2,
    ]);
    foliage("Loose cottage flower border", border, 824 * side, palette, 0.114);
  }
  const pondBank = Array.from({ length: 60 }, () => [
    -4.28 - spread() * 5.9,
    0.04 + spread() * 0.21,
    2.69 + spread() * 0.72,
  ]);
  foliage("Flowers on the near pond bank", pondBank, 992, ivory, 0.137);

  const willow = [
    [-10.35, -0.07, 3.0],
    [-10.61, 1.51, 2.92],
    [-10.23, 2.74, 2.83],
    [-9.39, 4.24, 2.75],
  ];
  curve("Willow trunk at the pond", willow, 0.17, "#746e54");
  const willowRandom = seeded(239);
  const willowTones = ["#6e8a6b", "#889f70", "#a5ad75", "#bbb77c", "#849b87"];
  const leafBatches = willowTones.map(() => []);
  const leafAim = new Quaternion();
  const leafTransform = new Matrix4();
  const downward = new Vector3(0, -1, 0);

  for (let branch = 0; branch < 12; branch++) {
    const angle = branch * 2.39996;
    const reach = 0.95 + willowRandom() * 1.04;
    const tipX = -9.98 + Math.cos(angle) * reach;
    const tipZ = 2.88 + Math.sin(angle) * reach * 0.85;
    const crownY = 3.94 + willowRandom() * 0.69;
    curve(
      "Willow spreading branch",
      [
        [-10.38, 2.55 + willowRandom() * 0.52, 2.91],
        [-9.94, crownY - 0.36, 2.86],
        [tipX, crownY, tipZ],
      ],
      0.023 + willowRandom() * 0.025,
      "#777a57",
    );

    for (let frond = 0; frond < 4; frond++) {
      const spread = (frond - 1.5) * 0.2;
      const drop = 0.69 + willowRandom() * 1.46;
      const endX = tipX + Math.cos(angle + 0.9) * 0.29 + spread;
      const endZ = tipZ + Math.sin(angle + 0.9) * 0.4 - spread;
      const frondPath = new CatmullRomCurve3([
        new Vector3(tipX, crownY - frond * 0.07, tipZ),
        new Vector3(tipX + spread, crownY - drop * 0.27, tipZ - spread),
        new Vector3(endX, crownY - drop, endZ),
      ]);
      const count = Math.ceil(drop * 11);
      for (let index = 0; index < count; index++) {
        const t = (index + 0.4) / count;
        const center = frondPath.getPointAt(t);
        for (const side of [-1, 1]) {
          const direction = new Vector3(
            side * (0.52 + willowRandom() * 0.55),
            -1,
            (willowRandom() - 0.5) * 0.87,
          );
          const leafStart = center
            .clone()
            .addScaledVector(direction, 0.07 + 0.07 * willowRandom());
          const size = (0.11 + 0.11 * willowRandom()) * (1 - 0.46 * t);
          leafAim.setFromUnitVectors(downward, direction.normalize());
          leafTransform.compose(
            leafStart,
            leafAim,
            new Vector3(size * 0.32, size, size * 0.16),
          );
          const tone = Math.floor(willowRandom() * willowTones.length);
          leafBatches[tone].push(
            leafGeometry.clone().applyMatrix4(leafTransform),
          );
        }
      }
    }
  }
  for (const [index, leaves] of leafBatches.entries()) {
    object(
      "Layered weeping willow canopy",
      mergeGeometries(leaves),
      [0, 0, 0],
      willowTones[index],
    );
    for (const leaf of leaves) leaf.dispose();
  }

  // Pink climbing roses follow the lintel and descend beside the green shutters.
  const vine = [
    [-4.4, 2.5, 0.35],
    [-3.4, 3.5, 0.52],
    [-1.9, 3.45, 0.43],
    [-0.25, 3.18, 0.44],
    [1.2, 3.56, 0.46],
    [2.95, 3.6, 0.47],
    [4.6, 2.85, 0.32],
  ];
  const runner = curve("Cottage climbing rose", vine, 0.035, "#5e5637");
  const path = runner.geometry.parameters.path;
  foliage(
    "Roses across the cottage façade",
    Array.from({ length: 53 }, (_, index) =>
      path.getPointAt(index / 52).toArray(),
    ),
    402,
    pink,
    0.16,
  );
  for (const side of [-1, 1]) {
    const x = side * 3.55;
    for (const edge of [-1, 1]) {
      box(
        "Shutter stile",
        [0.054, 1.43, 0.065],
        [x + edge * 0.86, 2.5, 0.38],
        sage,
      );
      for (let slat = 0; slat < 9; slat++) {
        box(
          "Shutter louver",
          [0.24, 0.053, 0.05],
          [x + edge * 0.72, 1.94 + slat * 0.128, 0.38],
          sage,
        );
      }
    }
    for (const y of [2.06, 2.5, 2.94]) {
      box("Window cross rail", [1.21, 0.047, 0.055], [x, y, 0.42], sage);
    }
    box("Stone windowsill", [1.85, 0.13, 0.45], [x, 1.71, 0.33], cream);
    vase(
      "Cottage flower urn",
      side * 1.49,
      0.035,
      0.7,
      1.21,
      side < 0 ? pink : ivory,
    );
    const garden = Array.from({ length: 30 }, (_, index) => [
      side * (1.8 + (index % 10) * 0.26),
      0.21 + ((index * 7) % 6) * 0.065,
      0.65 + Math.floor(index / 10) * 0.64,
    ]);
    foliage(
      "Garden border flowers",
      garden,
      side * 312,
      side < 0 ? pink : ivory,
      0.12,
    );
  }

  timber(
    "Porch lantern suspension",
    [0, 3.44, 0.36],
    [0, 3.16, 0.55],
    0.017,
    "#745237",
  );
  object(
    "Amber porch lamp",
    new CylinderGeometry(0.09, 0.12, 0.24, 6),
    [0, 3, 0.55],
    "#ffcf79",
  );
  for (const y of [2.88, 3.13]) {
    object(
      "Lantern brass cap",
      new CylinderGeometry(0.08, 0.14, 0.063, 6),
      [0, y, 0.55],
      "#62462d",
    );
  }
  for (let side = 0; side < 6; side++) {
    const angle = (side * Math.PI) / 3;
    timber(
      "Lantern glazing bar",
      [0.09 * Math.cos(angle), 3.13, 0.55 + 0.09 * Math.sin(angle)],
      [0.12 * Math.cos(angle), 2.88, 0.55 + 0.12 * Math.sin(angle)],
      0.013,
      "#62462d",
    );
  }

  for (const [side, palette] of [
    [-1, pink],
    [1, ivory],
  ]) {
    const banks = Array.from({ length: 25 }, (_, index) => [
      -10.2 - (index % 12) * 0.43,
      0.24 + (index % 5) * 0.09,
      -14.48 + side * (1.42 + (index % 4) * 0.33),
    ]);
    foliage(
      "Flowers beside the water-lily pond",
      banks,
      291 * side,
      palette,
      0.18,
    );
  }

  const molding = "#d5bf9d";
  const moldingShadow = "#ae9680";
  const panelGreen = ["Hall painted trim", "#a9aa8e"];

  // The trim follows the shape of the original arches and meets the columns.
  for (const depth of [-4.7, -8.4]) {
    for (const [radius, thickness, depthOffset, color] of [
      [1.515, 0.024, 0.12, molding],
      [1.41, 0.018, 0.125, moldingShadow],
    ]) {
      object(
        "Beaded arch molding",
        new TorusGeometry(radius, thickness, 8, 64, Math.PI),
        [0, 1.9, depth + depthOffset],
        color,
      );
    }
    box("Arch keystone", [0.16, 0.14, 0.1], [0, 3.37, depth + 0.14], molding);
    for (const side of [-1, 1]) {
      const x = side * 1.47;
      box(
        "Molded arch capital",
        [0.28, 0.1, 0.33],
        [x, 1.88, depth + 0.02],
        molding,
      );
      box(
        "Molded arch plinth",
        [0.285, 0.14, 0.34],
        [x, 0.091, depth + 0.02],
        molding,
      );
      box(
        "Pilaster bead",
        [0.023, 1.63, 0.03],
        [x - side * 0.065, 0.98, depth + 0.147],
        molding,
      );
    }
  }

  // Hallway surfaces share the sage, bronze and muted reds of the reference.
  for (const side of [-1, 1]) {
    const x = side * 1.59;
    for (const segment of [-1.35, -3.51, -5.66, -7.69]) {
      for (const y of [0.23, 0.85]) {
        box(
          "Sage wall panel rail",
          [0.047, 0.047, 1.54],
          [x, y, segment],
          panelGreen,
        );
      }
      for (const offset of [-0.75, 0.75]) {
        box(
          "Sage wall panel stile",
          [0.045, 0.6, 0.038],
          [x, 0.54, segment + offset],
          panelGreen,
        );
      }
    }
    box("Hall dado cap", [0.079, 0.071, 8.37], [x, 0.93, -4.29], panelGreen);
    box(
      "Hall cornice",
      [0.12, 0.075, 8.4],
      [x - side * 0.023, 3.32, -4.3],
      molding,
    );
  }

  box("Hall runner binding", [1.16, 0.017, 5.87], [0, 0.001, -4.6], "#9e7167");
  box(
    "Woven hall runner",
    [1.09, 0.011, 5.78],
    [0, 0.009, -4.6],
    ["Hall runner", "#b28674"],
  );
  for (const side of [-1, 1]) {
    box(
      "Runner woven piping",
      [0.019, 0.006, 5.76],
      [side * 0.514, 0.016, -4.6],
      "#cead85",
    );
  }

  for (const [x, z] of [
    [1.49, -2.25],
    [-1.49, -6.88],
  ]) {
    const side = Math.sign(x);
    box(
      "Aged brass sconce plate",
      [0.047, 0.29, 0.17],
      [x + 0.072 * side, 2.43, z],
      "#9e7c54",
    );
    curve(
      "Sconce curved brass arm",
      [
        [x, 2.41, z],
        [x - side * 0.17, 2.34, z],
        [x - side * 0.25, 2.48, z],
      ],
      0.024,
      "#97764e",
    );
    const shade = object(
      "Parchment sconce shade",
      new CylinderGeometry(0.093, 0.155, 0.23, 12),
      [x - side * 0.25, 2.61, z],
      "#f1dcaa",
    );
    shade.material = shade.material.clone();
    shade.material.emissive.set("#e5b565");
    shade.material.emissiveIntensity = 0.48;
    object(
      "Brass sconce shade rim",
      new TorusGeometry(0.15, 0.011, 6, 24),
      [x - side * 0.25, 2.5, z],
      "#a17e58",
    ).rotation.x = Math.PI / 2;
  }

  const lilyPad = new CylinderGeometry(1, 1, 0.05, 12);
  const poolSeed = seeded(815);
  for (let index = 0; index < 19; index++) {
    const angle = index * 2.39996;
    const distance = 0.27 + poolSeed() * 0.66;
    const x = -7.5 + Math.cos(angle) * 4.95 * distance;
    const z = 7 + Math.sin(angle) * 3.68 * distance;
    if (Math.abs(z - bridgeZ) < 0.72) continue;
    const pad = object(
      "Front pond lily leaf",
      lilyPad,
      [x, -0.047, z],
      index % 2 ? "#819a79" : "#6f907a",
    );
    pad.scale.set(0.105 + poolSeed() * 0.12, 0.24, 0.095 + poolSeed() * 0.09);
    if (index % 3 !== 0) continue;
    for (let petal = 0; petal < 5; petal++) {
      const bearing = petal * Math.PI * 0.4;
      const flowerPetal = object(
        "Pink water-lily petal",
        petalGeometry,
        [x + Math.cos(bearing) * 0.043, -0.017, z + Math.sin(bearing) * 0.043],
        pink[petal % pink.length],
      );
      flowerPetal.scale.set(0.048, 0.029, 0.027);
      flowerPetal.rotation.y = -bearing;
    }
  }

  // A run of still lives and coats of trim gives the two hallway arches scale.
  vase("Hall console vase", -1.35, 0.91, -5.85, 0.78, ivory);
  for (let row = 0; row < 3; row++) {
    box(
      "Hall cloth hanging edge",
      [0.025, 0.15 - row * 0.03, 0.67],
      [-1.087 - row * 0.009, 0.78 - row * 0.028, -5.63],
      cream,
    );
  }
  for (const [side, z, y, w, h, picture] of [
    [-1, -3.1, 1.96, 0.84, 0.98, "Hall landscape"],
    [1, -5.5, 2.05, 0.98, 0.77, "Conservatory painting"],
  ]) {
    const x = side * 1.575;
    box("Hall gilt picture frame", [0.13, h + 0.1, w + 0.1], [x, y, z], gilt);
    box(
      "Hall landscape canvas",
      [0.026, h, w],
      [x - side * 0.076, y, z],
      [picture, "#8d9870"],
    );
  }

  for (const [side, z, y, width, height, painting] of [
    [1, -1.15, 1.92, 0.6, 0.78, "Hall botanical"],
    [1, -3.23, 1.83, 0.5, 0.59, "Conservatory painting"],
    [-1, -7.23, 1.92, 0.65, 0.76, "Hall botanical"],
  ]) {
    const x = side * 1.572;
    box(
      "Gold hall study frame",
      [0.105, height + 0.12, width + 0.12],
      [x, y, z],
      gilt,
    );
    box("Linen mat", [0.022, height, width], [x - side * 0.06, y, z], cream);
    box(
      "Painted hall study",
      [0.013, height - 0.095, width - 0.095],
      [x - side * 0.078, y, z],
      [painting, "#89956f"],
    );
  }

  // Continue the hallway trim over exposed plaster in the studio.
  const brass = "#b99b6b";
  for (const side of [-1, 1]) {
    const x = side * 5.276;
    box("Studio oak skirting", [0.08, 0.17, 10.59], [x, 0.1, -13.83], oak);
    box(
      "Studio dado cap",
      [0.079, 0.071, 10.59],
      [x, 0.93, -13.83],
      panelGreen,
    );
    box("Studio cornice", [0.115, 0.12, 10.59], [x, 4.06, -13.83], "#c6b89c");
    box(
      "Fine brass line along the vault spring",
      [0.066, 0.025, 10.59],
      [x - side * 0.075, 4.015, -13.83],
      brass,
    );
    for (const depth of [-10.08, -11.96, -13.84, -15.72, -17.6]) {
      for (const y of [0.23, 0.85]) {
        box(
          "Studio sage panel rail",
          [0.047, 0.047, 1.54],
          [x, y, depth],
          panelGreen,
        );
      }
      for (const offset of [-0.75, 0.75]) {
        box(
          "Studio sage panel stile",
          [0.045, 0.6, 0.038],
          [x, 0.54, depth + offset],
          panelGreen,
        );
      }
    }
  }
  box("Gallery oak skirting", [10.66, 0.17, 0.08], [0, 0.1, -19.035], oak);
  box(
    "Gallery dado molding",
    [10.7, 0.071, 0.079],
    [0, 0.93, -19.035],
    panelGreen,
  );
  for (const x of [-4.23, -2.57, -0.86, 0.86, 2.57, 4.23]) {
    for (const y of [0.23, 0.85]) {
      box(
        "Gallery sage panel rail",
        [1.54, 0.047, 0.047],
        [x, y, -19.035],
        panelGreen,
      );
    }
    for (const offset of [-0.75, 0.75]) {
      box(
        "Gallery sage panel stile",
        [0.038, 0.6, 0.045],
        [x + offset, 0.54, -19.035],
        panelGreen,
      );
    }
  }
  box(
    "Gallery cornice joining both side walls",
    [10.68, 0.12, 0.115],
    [0, 4.06, -19.025],
    "#c6b89c",
  );
  box(
    "Fine brass line across the gallery wall",
    [10.56, 0.025, 0.066],
    [0, 4.015, -18.951],
    brass,
  );

  timber(
    "Studio pendant brass drop",
    [0.1, 5.89, -14.1],
    [0.1, 4.53, -14.1],
    0.018,
    "#917546",
  );
  object(
    "Pendant ceiling rosette",
    new CylinderGeometry(0.18, 0.22, 0.085, 20),
    [0.1, 5.86, -14.1],
    "#b7a07a",
  );
  object(
    "Circular trim around the pendant mount",
    new TorusGeometry(0.31, 0.024, 8, 44),
    [0.1, 5.9, -14.1],
    brass,
  ).rotation.x = Math.PI / 2;
  object(
    "Studio opal glass pendant",
    new LatheGeometry(
      [
        new Vector2(0, 0),
        new Vector2(0.16, 0.025),
        new Vector2(0.255, 0.14),
        new Vector2(0.25, 0.26),
        new Vector2(0.15, 0.36),
        new Vector2(0.08, 0.43),
      ],
      24,
    ),
    [0.1, 4.12, -14.1],
    "#efe3c3",
  );
  const shade = object(
    "Sage enamel shade over the pendant",
    new LatheGeometry(
      [
        [0.36, 0],
        [0.365, 0.022],
        [0.32, 0.086],
        [0.247, 0.152],
        [0.155, 0.205],
        [0.104, 0.217],
      ].map(([radius, height]) => new Vector2(radius, height)),
      32,
    ),
    [0.1, 4.345, -14.1],
    "#6c8270",
  );
  shade.material = shade.material.clone();
  shade.material.side = 2;
  object(
    "Pendant antique brass rim",
    new TorusGeometry(0.36, 0.014, 8, 32),
    [0.1, 4.342, -14.1],
    brass,
  ).rotation.x = Math.PI / 2;
  object(
    "Pendant brass cap",
    new CylinderGeometry(0.092, 0.12, 0.11, 18),
    [0.1, 4.555, -14.1],
    "#a18550",
  );

  // Side-wall paintings are decorative; the back-wall frames remain the project links.
  for (const [side, z, y, width, height, artwork] of [
    [1, -16.25, 2.63, 1.38, 1.19, "Studio cottage study"],
    [1, -18.02, 2.18, 0.71, 0.91, "Studio flower study"],
    [1, -14.18, 2.34, 1.05, 0.83, "Studio bridge study"],
    [1, -14.92, 3.29, 0.59, 0.48, "Studio lavender study"],
    [-1, -11.88, 2.45, 0.8, 1.02, "Studio flower study"],
    [-1, -18.55, 3.42, 0.66, 0.44, "Studio lavender study"],
    [-1, -18.52, 2.56, 0.61, 0.93, "Hall botanical"],
  ]) {
    const x = side * 5.254;
    box(
      "Studio decorative gilt frame",
      [0.127, height + 0.13, width + 0.13],
      [x, y, z],
      gilt,
    );
    box(
      "Studio frame inset gilt lip",
      [0.04, height + 0.035, width + 0.035],
      [x - side * 0.071, y, z],
      "#bc9c68",
    );
    box(
      "Studio decorative painting",
      [0.02, height - 0.047, width - 0.047],
      [x - side * 0.093, y, z],
      [artwork, "#a0a18a"],
    );
  }
  for (const [x, width, artwork] of [
    [-2.75, 0.95, "Studio bridge study"],
    [2.75, 0.95, "Studio lavender study"],
  ]) {
    box(
      "Small gilt landscape above gallery",
      [width + 0.09, 0.46, 0.1],
      [x, 3.67, -19.01],
      gilt,
    );
    box(
      "Small painted landscape above gallery",
      [width, 0.37, 0.027],
      [x, 3.67, -18.951],
      [artwork, "#aab295"],
    );
  }
  box(
    "Low display stand beside the easel",
    [0.54, 0.74, 0.48],
    [4.7, 0.39, -15.18],
    ["Painted oak", "#907557"],
  );
  box(
    "Carved display stand top",
    [0.63, 0.077, 0.55],
    [4.7, 0.787, -15.18],
    oak,
  );
  box(
    "Small linen doily",
    [0.36, 0.008, 0.35],
    [4.7, 0.832, -15.18],
    ["Desk linen", cream],
  );
  vase("Display stand porcelain bouquet", 4.72, 0.84, -15.17, 0.72, pink);

  // Add practical furnishings along the perimeter of the painting room.
  box("Gallery sideboard top", [2.48, 0.09, 0.57], [0.05, 0.8, -18.38], oak);
  box(
    "Gallery sideboard body",
    [2.34, 0.55, 0.51],
    [0.05, 0.48, -18.4],
    "#836b56",
  );
  for (const x of [-0.97, 1.07]) {
    for (const z of [-18.2, -18.59]) {
      timber(
        "Sideboard turned foot",
        [x, 0.012, z],
        [x, 0.28, z],
        0.05,
        "#91613f",
      );
    }
  }
  for (const x of [-0.72, 0.05, 0.82]) {
    box("Inset sideboard drawer", [0.68, 0.22, 0.034], [x, 0.59, -18.126], oak);
    object(
      "Oval brass drawer pull",
      new SphereGeometry(1, 8, 5),
      [x, 0.59, -18.093],
      "#b8915a",
    ).scale.set(0.049, 0.025, 0.023);
  }
  box(
    "Runner on gallery sideboard",
    [1.46, 0.015, 0.47],
    [0.08, 0.853, -18.37],
    ["Desk linen", cream],
  );
  vase("Sideboard porcelain flowers", -0.96, 0.855, -18.36, 0.72, pink);
  for (const [index, tone] of ["#998462", "#7b897e", "#b18274"].entries()) {
    const book = box(
      "Sideboard sketchbook",
      [0.38 - index * 0.042, 0.053, 0.27],
      [0.65 + index * 0.038, 0.883 + index * 0.052, -18.35],
      tone,
    );
    book.rotation.y = 0.09 * index;
  }

  const shelfX = -4.87;
  const shelfZ = -17.24;
  box(
    "Studio bookcase backing",
    [0.075, 2.99, 1.53],
    [shelfX - 0.28, 1.54, shelfZ],
    oak,
  );
  for (const z of [shelfZ - 0.72, shelfZ + 0.72]) {
    box("Studio bookcase upright", [0.62, 3.04, 0.08], [shelfX, 1.54, z], oak);
  }
  for (const y of [0.1, 0.54, 0.98, 1.54, 2.02, 2.5, 3.05]) {
    box("Studio shelf board", [0.65, 0.065, 1.54], [shelfX, y, shelfZ], oak);
  }
  for (const [row, y] of [0.578, 1.018, 1.578, 2.058, 2.538].entries()) {
    for (let index = 0; index < 9; index++) {
      const height = 0.21 + ((index * 3 + row) % 7) * 0.029;
      box(
        "Cloth-bound books in studio bookcase",
        [0.27, height, 0.077],
        [shelfX + 0.065, y + height * 0.5, shelfZ + (index - 4) * 0.1],
        ["#7b8885", "#9b725d", "#b19463", "#c7b698"][(index + row) % 4],
      );
    }
  }
  box(
    "Carved crown of the studio bookcase",
    [0.73, 0.13, 1.66],
    [shelfX, 3.097, shelfZ],
    ["Painted oak", "#836147"],
  );
  const ivy = curve(
    "Ivy winding down the bookcase",
    [
      [shelfX + 0.38, 3.08, shelfZ - 0.61],
      [shelfX + 0.4, 3.15, shelfZ + 0.23],
      [shelfX + 0.38, 2.93, shelfZ + 0.66],
      [shelfX + 0.38, 2.41, shelfZ + 0.7],
      [shelfX + 0.4, 1.82, shelfZ + 0.61],
      [shelfX + 0.41, 1.2, shelfZ + 0.69],
    ],
    0.015,
    "#6a7552",
  );
  foliage(
    "Bookcase ivy and pale blossoms",
    Array.from({ length: 28 }, (_, index) =>
      ivy.geometry.parameters.path.getPointAt(index / 27).toArray(),
    ),
    318,
    ["#b6bd97", "#a6ac83"],
    0.075,
  );

  const lamp = [0.85, 0.86, -18.4];
  object(
    "Antique brass table lamp base",
    new LatheGeometry(
      [
        new Vector2(0, 0),
        new Vector2(0.085, 0),
        new Vector2(0.092, 0.046),
        new Vector2(0.042, 0.083),
        new Vector2(0.078, 0.15),
        new Vector2(0.037, 0.24),
      ],
      20,
    ),
    lamp,
    "#b59159",
  );
  const parchment = object(
    "Pleated parchment table lamp",
    new CylinderGeometry(0.09, 0.176, 0.24, 24, 1, true),
    [lamp[0], 1.22, lamp[2]],
    "#e8cb92",
  );
  parchment.material = parchment.material.clone();
  parchment.material.side = 2;
  parchment.material.emissive.set("#e3b46c");
  parchment.material.emissiveIntensity = 0.42;
  box(
    "Sketch folio leaning beside the easel",
    [0.69, 0.85, 0.11],
    [3.86, 0.44, -18.22],
    gilt,
  ).rotation.x = -0.17;
  box(
    "Painted pond study in the sketch folio",
    [0.57, 0.73, 0.032],
    [3.86, 0.44, -18.148],
    ["Studio cottage study", "#aeb6a3"],
  ).rotation.x = -0.17;

  const sunlight = new Mesh(
    new PlaneGeometry(7.15, 5.4),
    new MeshBasicMaterial({
      name: "Sunlight through studio foliage",
      transparent: true,
      depthWrite: false,
    }),
  );
  sunlight.name = "Dappled window light on the studio floor";
  sunlight.rotation.set(-Math.PI / 2, 0, 0.14);
  sunlight.position.set(-1.55, 0.034, -14.76);
  scene.add(sunlight);

  const workX = 4.71;
  const workZ = -12.91;
  box("Painter worktable top", [0.86, 0.092, 1.97], [workX, 0.95, workZ], oak);
  for (const dx of [-0.34, 0.34]) {
    for (const dz of [-0.83, 0.83]) {
      timber(
        "Painter worktable leg",
        [workX + dx, 0.02, workZ + dz],
        [workX + dx, 0.92, workZ + dz],
        0.048,
        "#96613f",
      );
    }
  }
  const linen = new PlaneGeometry(1, 1, 18, 24);
  const clothVertices = linen.getAttribute("position");
  for (let vertex = 0; vertex < clothVertices.count; vertex++) {
    const across = clothVertices.getX(vertex) + 0.5;
    const edge = clothVertices.getY(vertex);
    const drop = Math.max(0, (across - 0.61) / 0.39);
    const folds = Math.sin(edge * 36 + across * 3);
    clothVertices.setXYZ(
      vertex,
      0.19 - Math.min(across, 0.61) * 1.05 - drop * (0.045 + folds * 0.022),
      0.009 +
        folds * (0.003 + drop * 0.014) -
        drop * drop * (0.29 + edge * 0.07),
      edge * 0.77,
    );
  }
  linen.computeVertexNormals();
  const cloth = object(
    "Folded linen on painting table",
    linen,
    [workX, 1, workZ + 0.34],
    cream,
  );
  cloth.material = cloth.material.clone();
  cloth.material.side = 2;

  const tableX = 2.97;
  const tableZ = -11.88;
  object(
    "Round walnut flower table top",
    new CylinderGeometry(0.52, 0.49, 0.078, 32),
    [tableX, 0.735, tableZ],
    "#aa7752",
  ).scale.z = 0.84;
  object(
    "Turned flower table pedestal",
    new LatheGeometry(
      [
        [0.11, 0],
        [0.13, 0.08],
        [0.071, 0.17],
        [0.095, 0.34],
        [0.049, 0.47],
        [0.105, 0.68],
      ].map(([radius, height]) => new Vector2(radius, height)),
      20,
    ),
    [tableX, 0.023, tableZ],
    "#91613f",
  );
  for (const angle of [0.35, 2.44, 4.53]) {
    const foot = (radius, y) => [
      tableX + Math.cos(angle) * radius,
      y,
      tableZ + Math.sin(angle) * radius,
    ];
    curve(
      "Curved foot of the flower table",
      [foot(0.06, 0.2), foot(0.16, 0.13), foot(0.27, 0.076), foot(0.39, 0.035)],
      0.034,
      "#91613f",
    );
  }
  vase(
    "Loose garden bouquet on the flower table",
    tableX - 0.12,
    0.775,
    tableZ - 0.06,
    0.87,
    pink,
  );
  box(
    "Pocket sketchbook on the flower table",
    [0.28, 0.048, 0.22],
    [tableX + 0.19, 0.799, tableZ + 0.06],
    "#788b81",
  ).rotation.y = -0.24;

  const trailingFlowers = curve(
    "Hanging garden stems beside the painting wall",
    [
      [5.17, 3.91, -17.78],
      [5.11, 3.77, -18.29],
      [4.97, 3.49, -18.68],
      [4.76, 3.1, -18.83],
      [4.83, 2.69, -18.87],
    ],
    0.018,
    "#69744d",
  );
  foliage(
    "Trailing roses by the easel",
    Array.from({ length: 15 }, (_, index) =>
      trailingFlowers.geometry.parameters.path.getPointAt(index / 14).toArray(),
    ),
    492,
    pink,
    0.11,
  );
  const palette = object(
    "Oval wooden paint palette",
    new CylinderGeometry(1, 1, 0.026, 24),
    [workX - 0.09, 1.009, workZ + 0.35],
    "#b38c62",
  );
  palette.scale.set(0.205, 1, 0.29);
  for (const [index, tone] of [
    "#c89877",
    "#949b6e",
    "#698799",
    "#e2c88c",
    "#a77166",
  ].entries()) {
    object(
      "Oil paint daub",
      new SphereGeometry(1, 7, 4),
      [workX - 0.13 + index * 0.047, 1.028, workZ + 0.51 - index * 0.044],
      tone,
    ).scale.set(0.027, 0.013, 0.021);
  }
  object(
    "Ceramic paintbrush pot",
    new LatheGeometry(
      [
        new Vector2(0, 0),
        new Vector2(0.093, 0),
        new Vector2(0.108, 0.18),
        new Vector2(0.094, 0.18),
        new Vector2(0.089, 0.035),
      ],
      16,
    ),
    [workX + 0.14, 0.998, workZ - 0.53],
    "#adae9a",
  );
  for (let brush = 0; brush < 7; brush++) {
    const angle = brush * 2.39996;
    const dx = Math.cos(angle) * 0.14;
    const dz = Math.sin(angle) * 0.13;
    const tip = [
      workX + 0.14 + dx,
      1.32 + (brush % 4) * 0.043,
      workZ - 0.53 + dz,
    ];
    timber(
      "Paintbrush wooden handle",
      [workX + 0.14 + dx * 0.3, 1.035, workZ - 0.53 + dz * 0.3],
      tip,
      0.012,
      "#855d43",
    );
    timber(
      "Paintbrush bristles",
      tip,
      [tip[0] + dx * 0.32, tip[1] + 0.069, tip[2] + dz * 0.32],
      0.018,
      brush % 2 ? "#bc9b72" : "#775d4e",
    );
  }
  object(
    "Round studio stool seat",
    new CylinderGeometry(0.25, 0.244, 0.073, 20),
    [3.56, 0.49, -13.48],
    "#a87553",
  );
  for (let leg = 0; leg < 3; leg++) {
    const angle = leg * ((2 * Math.PI) / 3);
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    timber(
      "Splayed studio stool leg",
      [3.56 + x * 0.22, 0.01, -13.48 + z * 0.22],
      [3.56 + x * 0.15, 0.49, -13.48 + z * 0.15],
      0.029,
      "#905b3d",
    );
  }

  // The chair, open shelf, easel, books and flowers occupy separate depth layers.
  const chair = [-2.63, -13.15];
  box(
    "Writing chair woven seat",
    [0.57, 0.07, 0.54],
    [chair[0], 0.48, chair[1]],
    ["Woven seat", "#b4966b"],
  );
  for (const dx of [-0.23, 0.23]) {
    for (const dz of [-0.21, 0.21]) {
      timber(
        "Turned writing chair post",
        [chair[0] + dx, 0.03, chair[1] + dz],
        [chair[0] + dx, dz < 0 ? 0.48 : 1.05, chair[1] + dz],
        0.032,
        "#855031",
      );
    }
  }
  box(
    "Curved chair crest",
    [0.52, 0.11, 0.073],
    [chair[0], 1.02, chair[1] + 0.21],
    oak,
  );
  for (const x of [-0.14, 0, 0.14]) {
    box(
      "Chair back spindle",
      [0.032, 0.44, 0.04],
      [chair[0] + x, 0.74, chair[1] + 0.21],
      oak,
    );
  }

  box(
    "Linen on the writing table",
    [0.77, 0.026, 1.04],
    [-4.36, 1.132, -14.6],
    ["Desk linen", cream],
  );
  box(
    "Linen hanging from the table",
    [0.76, 0.23, 0.025],
    [-4.36, 1.01, -14.06],
    ["Desk linen", cream],
  );
  vase("Writing table porcelain vase", -4.7, 1.155, -14.78, 0.96, pink);
  for (let index = 0; index < 3; index++) {
    const spine = ["#5d6f62", "#9a6146", "#aa8b53"][index];
    box(
      "Linen-bound book",
      [0.46 - index * 0.055, 0.075, 0.28],
      [-2.9 - index * 0.035, 1.175 + index * 0.079, -14.79],
      spine,
    );
    box(
      "Closed book pages",
      [0.43 - index * 0.055, 0.042, 0.019],
      [-2.9 - index * 0.035, 1.175 + index * 0.079, -14.642],
      cream,
    );
  }

  const cup = object(
    "Porcelain teacup",
    new LatheGeometry(
      [
        [0, 0],
        [0.065, 0],
        [0.096, 0.035],
        [0.101, 0.1],
        [0.092, 0.1],
        [0.084, 0.037],
      ].map(([r, h]) => new Vector2(r, h)),
      18,
    ),
    [-3.12, 1.139, -14.27],
    "#eee1c2",
  );
  object(
    "Tea saucer",
    new CylinderGeometry(0.147, 0.11, 0.024, 18),
    [-3.12, 1.134, -14.27],
    "#d8dbc5",
  );
  curve(
    "Teacup handle",
    [
      [-3.031, 1.224, -14.27],
      [-2.985, 1.22, -14.27],
      [-2.982, 1.177, -14.27],
      [-3.034, 1.164, -14.27],
    ],
    0.013,
    cup.material.color,
  );

  const easelX = 3.78;
  for (const index of [-1, 1]) {
    timber(
      "Easel front leg",
      [easelX + index * 0.5, 0.02, -15.25],
      [easelX + index * 0.19, 2.76, -16.05],
      0.055,
      "#8b5c38",
    );
  }
  timber(
    "Easel rear brace",
    [easelX, 0.02, -17.24],
    [easelX, 2.65, -16.02],
    0.048,
    "#855132",
  );
  box("Easel canvas ledge", [1.26, 0.09, 0.16], [easelX, 1.23, -15.7], oak);
  const canvas = box(
    "Painted canvas on easel",
    [1.15, 0.88, 0.055],
    [easelX, 1.71, -15.87],
    ["Conservatory painting", "#a1a96d"],
  );
  canvas.rotation.x = -0.19;
  for (const [index, side] of [-1, 1].entries()) {
    const leaned = box(
      "Small framed study resting by the easel",
      [0.55, 0.73, 0.11],
      [4.14 + index * 0.52, 0.4, -17.35 - index * 0.42],
      gilt,
    );
    leaned.rotation.x = -0.13;
    const panel = box(
      "Painted study insert",
      [0.49, 0.66, 0.05],
      [4.14 + index * 0.52, 0.4, -17.278 - index * 0.42],
      [side < 0 ? "Hall landscape" : "Conservatory painting", "#829477"],
    );
    panel.rotation.x = -0.13;
  }
}
