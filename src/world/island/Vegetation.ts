import { Color3, type Material, Matrix, Mesh, MeshBuilder, Quaternion, Scene, Vector3 } from "@babylonjs/core";
import type { CollisionWorld } from "../CollisionWorld";
import type { HeightMap } from "./HeightMap";
import {
  CHECKPOINT_SITES,
  getPathDistance,
  getZone,
  getZoneAt,
  ISLET,
  isOnIslet,
  projectOnPath,
  RIVER,
  type SectorId,
  toIslet,
  ZONES,
} from "./IslandLayout";
import { createLimb, createRock, mergePainted, paint } from "./MeshPainter";
import { createRandom, noise2 } from "./Noise";

type PlantType =
  | "oak"
  | "parasol"
  | "blossom"
  | "pine"
  | "palm"
  | "jungle"
  | "banana"
  | "mushroom"
  | "bigFlower"
  | "bush"
  | "boulder"
  | "slab"
  | "grass"
  | "flowers";

interface PlantStyle {
  /** Radio del tronco a escala 1; 0 si se puede atravesar. */
  collisionRadius: number;
  collisionHeight: number;
  scale: readonly [number, number];
  /** Distancia a la cámara a partir de la cual no se dibuja. */
  viewDistance: number;
  castsShadow: boolean;
}

const STYLES: Record<PlantType, PlantStyle> = {
  oak: { collisionRadius: 0.75, collisionHeight: 8, scale: [0.9, 1.7], viewDistance: 420, castsShadow: true },
  parasol: { collisionRadius: 0.5, collisionHeight: 8, scale: [0.9, 1.6], viewDistance: 420, castsShadow: true },
  blossom: { collisionRadius: 0.65, collisionHeight: 8, scale: [0.9, 1.7], viewDistance: 420, castsShadow: true },
  pine: { collisionRadius: 0.5, collisionHeight: 8, scale: [0.9, 1.9], viewDistance: 420, castsShadow: true },
  palm: { collisionRadius: 0.35, collisionHeight: 6, scale: [0.9, 1.4], viewDistance: 300, castsShadow: true },
  jungle: { collisionRadius: 0.8, collisionHeight: 8, scale: [0.9, 1.5], viewDistance: 420, castsShadow: true },
  banana: { collisionRadius: 0, collisionHeight: 0, scale: [0.8, 1.7], viewDistance: 170, castsShadow: true },
  mushroom: { collisionRadius: 0.45, collisionHeight: 3, scale: [0.6, 2.2], viewDistance: 200, castsShadow: true },
  bigFlower: { collisionRadius: 0, collisionHeight: 0, scale: [0.7, 1.5], viewDistance: 140, castsShadow: true },
  bush: { collisionRadius: 0, collisionHeight: 0, scale: [0.6, 1.5], viewDistance: 170, castsShadow: true },
  boulder: { collisionRadius: 0.95, collisionHeight: 0.9, scale: [0.6, 3.2], viewDistance: 320, castsShadow: true },
  slab: { collisionRadius: 0.8, collisionHeight: 2.4, scale: [0.9, 3], viewDistance: 360, castsShadow: true },
  grass: { collisionRadius: 0, collisionHeight: 0, scale: [0.7, 1.5], viewDistance: 75, castsShadow: false },
  flowers: { collisionRadius: 0, collisionHeight: 0, scale: [0.7, 1.3], viewDistance: 85, castsShadow: false },
};

/** Probabilidad de cada planta grande por punto de siembra (uno cada 7 metros). */
const MIX: Record<SectorId, Partial<Record<PlantType, number>>> = {
  coast: { palm: 0.09, bush: 0.08, boulder: 0.07, parasol: 0.02 },
  plains: { parasol: 0.06, oak: 0.035, bush: 0.1, boulder: 0.045, bigFlower: 0.05 },
  farm: { parasol: 0.05, bush: 0.08, boulder: 0.05, bigFlower: 0.04 },
  valley: { oak: 0.26, blossom: 0.17, mushroom: 0.13, bush: 0.16, bigFlower: 0.09, boulder: 0.05 },
  cloister: { oak: 0.17, blossom: 0.22, mushroom: 0.08, bush: 0.12, slab: 0.05 },
  swiftArena: { jungle: 0.17, palm: 0.27, banana: 0.26, bush: 0.12, bigFlower: 0.08, boulder: 0.03 },
  ruins: { parasol: 0.07, oak: 0.05, bush: 0.1, boulder: 0.08, slab: 0.03 },
  colossusArena: { slab: 0.09, boulder: 0.1, parasol: 0.03, bush: 0.05 },
  mountain: { pine: 0.17, boulder: 0.1, slab: 0.07, bush: 0.04 },
};

/** Playa del islote, y el lado de la explanada desde el que se ve el mar: allí solo crecen matas. */
const ISLET_BEACH: Partial<Record<PlantType, number>> = { palm: 0.2, banana: 0.05, bush: 0.06, boulder: 0.05 };
const ISLET_VIEW: Partial<Record<PlantType, number>> = { banana: 0.34, bush: 0.24, bigFlower: 0.14 };
/** Palmeras plantadas a mano: la avenida de entrada, y la que crece dentro del ala hundida. */
const ISLET_PALMS: readonly (readonly [right: number, forward: number, height?: number])[] = [
  [-6.4, 41], [-6.6, 35], [7.4, 34.6], [-9.2, -25.6, 6.8], [22, -14], [-22, -13], [24.5, 30], [-26, 26],
];

const PLANTING_STEP = 7;
const ISLET_STEP = 3.9;
const GRASS_STEP = 1.9;
const CHUNK_SIZE = 65;
const PATH_CLEARANCE = 5;

interface Chunk {
  mesh: Mesh;
  x: number;
  z: number;
  viewDistance: number;
}

/** Árboles, plantas, rocas y hierba, en bloques de instancias que se apagan con la distancia. */
export class Vegetation {
  public readonly shadowCasters: Mesh[] = [];
  private readonly chunks: Chunk[] = [];
  private readonly batches = new Map<string, { type: PlantType; matrices: Matrix[]; tints: number[] }>();
  private random = createRandom(4217);

  constructor(
    private readonly scene: Scene,
    private readonly heights: HeightMap,
    private readonly collision: CollisionWorld,
    /** Las plantas se mecen con el viento; las rocas no. */
    materials: { foliage: Material; rock: Material },
  ) {
    this.plantTrees();
    this.plantGrass();
    this.plantIslet();
    this.buildChunks(materials);
  }

  /** Apaga los bloques lejanos; `reach` es la parte de la distancia normal a la que se ven. */
  public update(viewer: Vector3, reach: number): void {
    for (const { mesh, x, z, viewDistance } of this.chunks) {
      const distance = Math.hypot(viewer.x - x, viewer.z - z) - CHUNK_SIZE * 0.7;
      mesh.setEnabled(distance < viewDistance * reach);
    }
  }

  private plantTrees(): void {
    for (let gx = -230; gx < 230; gx += PLANTING_STEP) {
      for (let gz = -230; gz < 230; gz += PLANTING_STEP) {
        const x = gx + this.random() * PLANTING_STEP;
        const z = gz + this.random() * PLANTING_STEP;
        const roll = this.random();
        if (isOnIslet(x, z) || !this.canPlant(x, z, PATH_CLEARANCE)) continue;
        const height = this.heights.getHeight(x, z);
        const type = this.choosePlant(x, z, height, roll);
        if (type) this.place(type, x, z, height);
      }
    }
  }

  /** El islote va aparte, más tupido y con sus propias plantas. */
  private plantIslet(): void {
    this.random = createRandom(977);
    for (const [right, forward, height] of ISLET_PALMS) {
      const { x, z } = toIslet(right, forward);
      this.place("palm", x, z, height ?? this.heights.getHeight(x, z));
    }
    this.scatterOnIslet(ISLET_STEP, (x, z) => {
      const roll = this.random();
      if (!this.canPlant(x, z, 4.4)) return;
      const height = this.heights.getHeight(x, z);
      const mix = height < 3 ? ISLET_BEACH : isOpenView(x, z) ? ISLET_VIEW : MIX.swiftArena;
      const type = pick(mix, roll, 0.55 + 0.9 * noise2(x * 0.05 + 3, z * 0.05));
      if (type) this.place(type, x, z, height);
    });
    this.scatterOnIslet(GRASS_STEP, (x, z) => {
      const roll = this.random();
      const height = this.heights.getHeight(x, z);
      if (roll > 0.5 || height < 3.6 || !this.canPlant(x, z, 3, true)) return;
      this.place(roll < 0.07 ? "flowers" : "grass", x, z, height);
    });
  }

  private scatterOnIslet(step: number, plant: (x: number, z: number) => void): void {
    for (let dx = -ISLET.radius; dx < ISLET.radius; dx += step) {
      for (let dz = -ISLET.radius; dz < ISLET.radius; dz += step) {
        plant(ISLET.x + dx + this.random() * step, ISLET.z + dz + this.random() * step);
      }
    }
  }

  private choosePlant(x: number, z: number, height: number, roll: number): PlantType | null {
    // La altura manda sobre el sector: playa abajo, pinos arriba y nada en las cumbres.
    let sector = getZoneAt(x, z).id;
    if (height < 3.4) sector = "coast";
    else if (height > 34) sector = "mountain";
    const altitudeDensity = height > 34 ? Math.max(0, 1 - (height - 34) / 60) : 1;
    // Claros y arboledas en lugar de un reparto uniforme.
    const grove = 0.45 + 1.1 * noise2(x * 0.03 + 9, z * 0.03);
    return pick(MIX[sector], roll, grove * altitudeDensity);
  }

  private plantGrass(): void {
    for (let gx = -200; gx < 200; gx += GRASS_STEP) {
      for (let gz = -200; gz < 200; gz += GRASS_STEP) {
        const x = gx + this.random() * GRASS_STEP;
        const z = gz + this.random() * GRASS_STEP;
        const density = noise2(x * 0.045, z * 0.045);
        const roll = this.random();
        if (roll > density * 0.75 || isOnIslet(x, z)) continue;
        const height = this.heights.getHeight(x, z);
        if (height < 4 || height > 48 || !this.canPlant(x, z, 3.4, true)) continue;
        const isFlower = noise2(x * 0.09 + 50, z * 0.09) > 0.62 && roll < density * 0.3;
        this.place(isFlower ? "flowers" : "grass", x, z, height);
      }
    }
  }

  private canPlant(x: number, z: number, pathClearance: number, allowInZones = false): boolean {
    if (this.heights.getHeight(x, z) < 1.4 || this.heights.getSlope(x, z) > 0.75) return false;
    if (getPathDistance(x, z) < pathClearance) return false;
    if (projectOnPath(RIVER, x, z).distance < 6) return false;
    if (this.collision.isOccupied(x, z, allowInZones ? 0.2 : 1.8)) return false;
    if (CHECKPOINT_SITES.some((site) => Math.hypot(x - site.x, z - site.z) < 6)) return false;
    // Las explanadas quedan despejadas para combatir.
    return ZONES.every(
      ({ x: zoneX, z: zoneZ, radius, clearing = 1 }) =>
        Math.hypot(x - zoneX, z - zoneZ) > (allowInZones ? radius * 0.55 + 1 : radius + clearing),
    );
  }

  private place(type: PlantType, x: number, z: number, height: number): void {
    const { scale: [min, max], collisionRadius, collisionHeight } = STYLES[type];
    const scale = min + (max - min) * this.random() ** 2;
    const yaw = this.random() * Math.PI * 2;
    const key = `${type}_${Math.floor(x / CHUNK_SIZE)}_${Math.floor(z / CHUNK_SIZE)}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { type, matrices: [], tints: [] };
      this.batches.set(key, batch);
    }
    const stretch = scale * (0.88 + this.random() * 0.28);
    batch.matrices.push(
      Matrix.Compose(
        new Vector3(scale, stretch, scale),
        Quaternion.RotationYawPitchRoll(yaw, 0, 0),
        // Un poco hundido, para que no asome en las cuestas.
        new Vector3(x, height - 0.12 * scale, z),
      ),
    );
    const tint = 0.82 + this.random() * 0.26;
    batch.tints.push(tint * (0.95 + this.random() * 0.12), tint, tint * (0.92 + this.random() * 0.14), 1);
    if (collisionRadius > 0) {
      this.collision.addCylinder(
        x,
        z,
        collisionRadius * scale,
        height - 1,
        height + collisionHeight * stretch,
      );
    }
  }

  private buildChunks({ foliage, rock }: { foliage: Material; rock: Material }): void {
    const templates = createTemplates(this.scene);
    for (const template of Object.values(templates)) template.setEnabled(false);
    for (const [key, { type, matrices, tints }] of this.batches) {
      const mesh = templates[type].clone(key);
      // Las instancias guardan sus matrices en la geometría, así que no puede ser compartida.
      mesh.makeGeometryUnique();
      mesh.setEnabled(true);
      mesh.material = type === "boulder" || type === "slab" ? rock : foliage;
      mesh.isPickable = false;
      mesh.receiveShadows = STYLES[type].castsShadow === false;
      const buffer = new Float32Array(matrices.length * 16);
      matrices.forEach((matrix, index) => matrix.copyToArray(buffer, index * 16));
      mesh.thinInstanceSetBuffer("matrix", buffer, 16, true);
      mesh.thinInstanceSetBuffer("color", new Float32Array(tints), 4, true);
      mesh.thinInstanceRefreshBoundingInfo(false);
      mesh.freezeWorldMatrix();

      const [, column, row] = key.split("_").map(Number);
      this.chunks.push({
        mesh,
        x: (column + 0.5) * CHUNK_SIZE,
        z: (row + 0.5) * CHUNK_SIZE,
        viewDistance: STYLES[type].viewDistance,
      });
      if (STYLES[type].castsShadow) this.shadowCasters.push(mesh);
    }
    this.batches.clear();
    for (const template of Object.values(templates)) template.dispose();
  }
}

/** Elige una planta según su probabilidad, multiplicada por `density`. */
function pick(mix: Partial<Record<PlantType, number>>, roll: number, density: number): PlantType | null {
  let threshold = 0;
  for (const [type, chance] of Object.entries(mix) as [PlantType, number][]) {
    threshold += chance * density;
    if (roll < threshold) return type;
  }
  return null;
}

/** A la derecha de la explanada, según se llega: el lado que da al océano. */
function isOpenView(x: number, z: number): boolean {
  const { x: arenaX, z: arenaZ } = getZone("swiftArena");
  const [dx, dz] = [x - arenaX, z - arenaZ];
  const right = dx * Math.cos(ISLET.yaw) - dz * Math.sin(ISLET.yaw);
  const forward = dx * Math.sin(ISLET.yaw) + dz * Math.cos(ISLET.yaw);
  return right > 0 && Math.abs(forward) < right * 0.55;
}

const BARK = new Color3(0.46, 0.31, 0.24);
const PALE_BARK = new Color3(0.72, 0.6, 0.5);

/** Copa redondeada de caras planas. */
function createCanopy(scene: Scene, x: number, y: number, z: number, radius: number, flatten: number, color: Color3): Mesh {
  const mesh = createRock(scene, "canopy", x * 3 + z + radius, color, 2, [0.45, 1]);
  mesh.scaling.set(radius, radius * flatten, radius);
  mesh.position.set(x, y, z);
  return mesh;
}

function createRoots(scene: Scene, count: number, radius: number, color: Color3): Mesh[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + 0.4;
    const reach = radius * (2.6 + (index % 3) * 0.6);
    return createLimb(
      scene,
      new Vector3(Math.cos(angle) * radius * 0.5, radius * 1.7, Math.sin(angle) * radius * 0.5),
      new Vector3(Math.cos(angle) * reach, -0.25, Math.sin(angle) * reach),
      radius * 0.5,
      radius * 0.16,
      color,
      5,
    );
  });
}

/** Hoja larga que se dobla por su peso: tres tramos, cada uno con su inclinación y su anchura. */
function createFrond(scene: Scene, base: Vector3, yaw: number, pitches: readonly number[], widths: readonly number[], length: number, color: Color3): Mesh[] {
  const tip = base.clone();
  return pitches.map((pitch, index) => {
    const step = new Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).scaleInPlace(length);
    const blade = MeshBuilder.CreateBox("frond", { width: widths[index], height: 0.05, depth: length * 1.06 }, scene);
    blade.position.copyFrom(tip).addInPlace(step.scale(0.5));
    blade.rotation.set(pitch, yaw, 0);
    tip.addInPlace(step);
    return paint(blade, color.scale(1 + index * 0.08), 0.2, [0.4 + index * 0.3, 0.4 + index * 0.3]);
  });
}

function createTemplates(scene: Scene): Record<PlantType, Mesh> {
  const trunk = (points: readonly [number, number, number, number][], color: Color3): Mesh[] =>
    points.slice(1).map(([x, y, z, radius], index) => {
      const [px, py, pz, previousRadius] = points[index];
      return createLimb(scene, new Vector3(px, py, pz), new Vector3(x, y, z), previousRadius, radius, color, 7);
    });

  const leaf = new Color3(0.27, 0.66, 0.27);
  const oak = mergePainted("oak", [
    ...trunk([[0, -0.4, 0, 0.95], [0.2, 2.6, 0.1, 0.62], [-0.1, 5.4, 0, 0.48]], BARK),
    ...createRoots(scene, 5, 0.85, BARK),
    createLimb(scene, new Vector3(0.1, 3.6, 0), new Vector3(2.4, 6, 0.8), 0.32, 0.16, BARK, 5),
    createLimb(scene, new Vector3(0, 4, 0), new Vector3(-2.2, 6.2, -0.9), 0.3, 0.16, BARK, 5),
    createCanopy(scene, 0, 7.6, 0, 3.6, 0.72, leaf),
    createCanopy(scene, 2.7, 6.6, 1, 2.3, 0.7, leaf.scale(0.9)),
    createCanopy(scene, -2.5, 6.8, -1.1, 2.5, 0.7, leaf.scale(1.08)),
  ]);

  const amber = new Color3(0.95, 0.62, 0.2);
  const parasol = mergePainted("parasol", [
    ...trunk([[0, -0.4, 0, 0.55], [0.7, 2.6, 0, 0.36], [0.2, 5.6, 0.3, 0.3], [0.9, 7.6, 0.2, 0.24]], PALE_BARK),
    ...createRoots(scene, 4, 0.5, PALE_BARK),
    createCanopy(scene, 0.9, 8, 0.2, 3.9, 0.26, amber),
    createCanopy(scene, -0.8, 6.9, 1, 2.1, 0.26, amber.scale(0.88)),
  ]);

  const petal = new Color3(0.93, 0.48, 0.76);
  const blossom = mergePainted("blossom", [
    ...trunk([[0, -0.4, 0, 0.8], [-0.5, 2.4, 0.2, 0.52], [0.4, 5, -0.2, 0.36]], new Color3(0.38, 0.26, 0.34)),
    ...createRoots(scene, 6, 0.75, new Color3(0.38, 0.26, 0.34)),
    createCanopy(scene, 0.4, 6.8, -0.2, 3.2, 0.78, petal),
    createCanopy(scene, -1.9, 5.7, 1.1, 2.1, 0.72, new Color3(0.74, 0.42, 0.86)),
    createCanopy(scene, 2.4, 5.6, -1.2, 2, 0.72, petal.scale(0.9)),
  ]);

  const needle = new Color3(0.13, 0.5, 0.46);
  const pine = mergePainted("pine", [
    ...trunk([[0, -0.4, 0, 0.6], [0, 3, 0, 0.42]], BARK),
    ...createRoots(scene, 4, 0.5, BARK),
    ...[
      [2.5, 3, 3.4],
      [4.6, 2.4, 3.1],
      [6.6, 1.8, 2.9],
      [8.5, 1.15, 2.8],
    ].map(([y, radius, height], index) => {
      const cone = MeshBuilder.CreateCylinder(
        "needles",
        { height, diameterBottom: radius * 2, diameterTop: 0, tessellation: 7 },
        scene,
      );
      cone.convertToFlatShadedMesh();
      cone.position.y = y + height / 2 - 0.8;
      cone.rotation.y = index * 0.5;
      return paint(cone, needle.scale(0.92 + index * 0.08), 0.4, [0.2 + index * 0.15, 0.4 + index * 0.18]);
    }),
  ]);

  const frond = new Color3(0.36, 0.74, 0.32);
  const palm = mergePainted("palm", [
    ...trunk([[0, -0.4, 0, 0.42], [0.6, 2.4, 0, 0.3], [1.5, 4.8, 0, 0.24], [2.6, 6.8, 0, 0.2]], PALE_BARK),
    ...Array.from({ length: 10 }, (_, index) =>
      createFrond(scene, new Vector3(2.6, 6.75, 0), (index / 10) * Math.PI * 2, index % 2 ? [-0.3, 0.3, 0.95] : [0.05, 0.62, 1.2], [0.62, 0.72, 0.4], 1.35, frond.scale(index % 2 ? 1 : 0.84)),
    ).flat(),
    ...[0.6, 2.4, 4.6].map((angle) => createCanopy(scene, 2.6 + Math.sin(angle) * 0.28, 6.45, Math.cos(angle) * 0.28, 0.2, 1.1, new Color3(0.5, 0.36, 0.2))),
  ]);

  const jungleLeaf = new Color3(0.18, 0.52, 0.22);
  const jungle = mergePainted("jungle", [
    ...trunk([[0, -0.4, 0, 1], [0.3, 2.8, -0.1, 0.62], [-0.2, 6, 0.2, 0.5], [0.2, 8, 0, 0.36]], new Color3(0.56, 0.47, 0.38)),
    ...createRoots(scene, 7, 0.95, new Color3(0.56, 0.47, 0.38)),
    createLimb(scene, new Vector3(0, 4.6, 0), new Vector3(3, 6.8, 1.2), 0.34, 0.16, BARK, 5),
    createLimb(scene, new Vector3(0, 5, 0), new Vector3(-2.8, 7.4, -1.2), 0.34, 0.16, BARK, 5),
    createCanopy(scene, 0.2, 9.4, 0, 4, 0.5, jungleLeaf.scale(1.15)),
    createCanopy(scene, 3.1, 7.8, 1.4, 2.9, 0.5, jungleLeaf),
    createCanopy(scene, -3, 8.2, -1.4, 3.1, 0.48, jungleLeaf.scale(0.9)),
    createCanopy(scene, -0.8, 7.6, 2.9, 2.5, 0.5, jungleLeaf.scale(1.25)),
    // Lianas.
    ...[[2.6, 7, 2, 4.4], [-2.4, 7.4, -0.4, 3.6], [0.9, 7.6, -2.2, 5], [-1.6, 7, 2.4, 3]].map(([x, y, z, length]) =>
      createLimb(scene, new Vector3(x, y, z), new Vector3(x + 0.2, y - length, z), 0.05, 0.03, jungleLeaf.scale(0.7), 4, [0, 0.6]),
    ),
  ]);

  const broadLeaf = new Color3(0.36, 0.7, 0.26);
  const banana = mergePainted("banana", [
    createLimb(scene, new Vector3(0, -0.3, 0), new Vector3(0.05, 0.9, 0), 0.16, 0.11, new Color3(0.5, 0.58, 0.3), 6),
    ...Array.from({ length: 8 }, (_, index) =>
      createFrond(scene, new Vector3(0, 0.75, 0), (index / 8) * Math.PI * 2 + 0.3, index % 2 ? [-1.05, -0.45, 0.3] : [-0.7, -0.05, 0.75], [0.34, 0.58, 0.36], 0.72, broadLeaf.scale(0.84 + (index % 3) * 0.14)),
    ).flat(),
  ]);

  const cap = MeshBuilder.CreateSphere("cap", { diameter: 3.4, segments: 6, slice: 0.5 }, scene);
  cap.scaling.y = 0.62;
  cap.position.y = 2.5;
  const gills = MeshBuilder.CreateCylinder("gills", { height: 0.12, diameterTop: 3.4, diameterBottom: 2.4, tessellation: 12 }, scene);
  gills.position.y = 2.46;
  const mushroom = mergePainted("mushroom", [
    ...trunk([[0, -0.3, 0, 0.5], [0.12, 1.3, 0, 0.32], [0, 2.6, 0, 0.38]], new Color3(0.93, 0.88, 0.8)),
    paint(cap, new Color3(0.3, 0.72, 0.9), 0.4),
    paint(gills, new Color3(0.98, 0.9, 0.7), 0.1),
  ]);

  const bigFlower = mergePainted("bigFlower", [
    createLimb(scene, new Vector3(0, -0.2, 0), new Vector3(0.15, 1.9, 0), 0.09, 0.06, new Color3(0.3, 0.62, 0.3), 5, [0, 0.8]),
    ...Array.from({ length: 6 }, (_, index) => {
      const angle = (index / 6) * Math.PI * 2;
      const petalMesh = createCanopy(scene, 0.15 + Math.cos(angle) * 0.52, 1.95, Math.sin(angle) * 0.52, 0.4, 0.3, new Color3(1, 0.42, 0.45));
      return petalMesh;
    }),
    createCanopy(scene, 0.15, 2.02, 0, 0.32, 0.7, new Color3(1, 0.85, 0.3)),
  ]);

  const bush = mergePainted("bush", [
    createCanopy(scene, 0, 0.5, 0, 1, 0.75, new Color3(0.3, 0.64, 0.33)),
    createCanopy(scene, 0.85, 0.35, 0.3, 0.65, 0.75, new Color3(0.4, 0.72, 0.34)),
    createCanopy(scene, -0.6, 0.35, -0.6, 0.6, 0.75, new Color3(0.26, 0.56, 0.35)),
  ]);

  const stone = new Color3(0.64, 0.58, 0.62);
  const moss = new Color3(0.4, 0.62, 0.3);
  const boulderMoss = createRock(scene, "moss", 5, moss);
  boulderMoss.scaling.set(0.85, 0.42, 0.85);
  boulderMoss.position.y = 0.58;
  const boulderBase = createRock(scene, "stone", 2, stone);
  boulderBase.position.y = 0.2;
  const slabTall = createRock(scene, "slabTall", 8, stone.scale(0.95));
  slabTall.scaling.set(0.85, 2.3, 0.7);
  slabTall.position.y = 1.1;
  slabTall.rotation.z = 0.18;
  const slabSide = createRock(scene, "slabSide", 9, stone.scale(0.85));
  slabSide.scaling.set(0.6, 1.2, 0.6);
  slabSide.position.set(0.8, 0.4, 0.3);

  const blade = (angle: number, lean: number, height: number, color: Color3): Mesh => {
    const mesh = MeshBuilder.CreateCylinder("blade", { height, diameterBottom: 0.16, diameterTop: 0, tessellation: 3 }, scene);
    mesh.position.set(Math.cos(angle) * 0.18, height / 2, Math.sin(angle) * 0.18);
    mesh.rotation.set(Math.sin(angle) * lean, 0, -Math.cos(angle) * lean);
    return paint(mesh, color, 0.5, [0, 1]);
  };
  const grassColor = new Color3(0.5, 0.82, 0.3);
  const grass = mergePainted(
    "grass",
    [0, 1.3, 2.5, 3.8, 5.1].map((angle, index) => blade(angle, 0.35, 0.6 + (index % 3) * 0.16, grassColor)),
  );
  const flowers = mergePainted("flowers", [
    ...[0.4, 2.4, 4.5].map((angle) => blade(angle, 0.25, 0.55, grassColor)),
    ...[
      [0.25, 0.55, 0.1, 1, 0.85, 0.3],
      [-0.2, 0.62, 0.22, 0.98, 0.98, 1],
      [0, 0.5, -0.26, 0.75, 0.5, 1],
    ].map(([x, y, z, r, g, b]) => {
      const head = MeshBuilder.CreatePolyhedron("head", { type: 1, size: 0.09 }, scene);
      head.position.set(x, y, z);
      return paint(head, new Color3(r, g, b), 0.1, [0.75, 0.9]);
    }),
  ]);

  return {
    oak,
    parasol,
    blossom,
    pine,
    palm,
    jungle,
    banana,
    mushroom,
    bigFlower,
    bush,
    boulder: mergePainted("boulder", [boulderBase, boulderMoss]),
    slab: mergePainted("slab", [slabTall, slabSide]),
    grass,
    flowers,
  };
}
