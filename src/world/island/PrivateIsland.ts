import { Color3, Mesh, MeshBuilder, type Scene, type StandardMaterial, Vector3, VertexData } from "@babylonjs/core";
import type { CollisionWorld } from "../CollisionWorld";
import type { HeightMap } from "./HeightMap";
import { getZone, ISLET, isOnIslet, PATHS, PIERS, TERRACES, toIslet } from "./IslandLayout";
import { mergePainted, paint } from "./MeshPainter";
import { createRandom } from "./Noise";
import type { PavingRing } from "./Paving";
import { MOSS, type StructureBuilder, WOOD } from "./StructureBuilder";

const LIMESTONE = new Color3(0.88, 0.82, 0.7);
const TEAL = new Color3(0.42, 0.62, 0.6);
const PLASTER = new Color3(1.08, 0.8, 0.6);
const TRIM = new Color3(1.1, 1.03, 0.9);
const BRICK = new Color3(0.64, 0.42, 0.33);
const SHUTTER = new Color3(0.24, 0.55, 0.56);
const TILE = new Color3(0.74, 0.38, 0.26);
const PATINA = new Color3(0.3, 0.64, 0.6);
const GILT = new Color3(0.82, 0.62, 0.28);
const GLASS = new Color3(0.13, 0.17, 0.22);
const LEAF = new Color3(0.27, 0.56, 0.24);
const THATCH = new Color3(0.72, 0.58, 0.36);
const DRIFTWOOD = new Color3(0.62, 0.52, 0.42);
const HULL = new Color3(0.9, 0.9, 0.88);

/** Lo que presta `Structures` para construir. */
export interface BuildingTools {
  scene: Scene;
  heights: HeightMap;
  collision: CollisionWorld;
  glow: StandardMaterial;
  start(x: number, z: number, yaw?: number, y?: number): StructureBuilder;
  finish(builder: StructureBuilder, name: string): void;
  pave(builder: StructureBuilder, rings: readonly PavingRing[], slabSize: number): void;
}

/** Pared recta: un punto de su base, hacia dónde mira (en radianes) y lo que mide. */
interface Wall {
  x: number;
  z: number;
  yaw: number;
}

/**
 * Islote del primer jefe: una residencia de recreo abandonada, la explanada que tiene delante y los
 * muelles, casetas y caminos que la rodean. La vegetación se lo está comiendo todo.
 */
export class PrivateIsland {
  private readonly random = createRandom(6151);

  constructor(private readonly tools: BuildingTools) {
    this.buildEsplanade();
    this.buildResidence();
    this.buildPavilion();
    this.buildShore();
    this.buildPiers();
  }

  // --- Explanada ---------------------------------------------------------------------------------

  /** Suelo claro y despejado; las columnas quedan a los lados, fuera del círculo de combate. */
  private buildEsplanade(): void {
    const { start, finish, pave } = this.tools;
    const { x, z, height } = getZone("swiftArena");
    const builder = start(x, z, ISLET.yaw, height);
    pave(
      builder,
      [
        { radius: 1.5, color: GILT.scale(0.9) },
        { radius: 4, color: LIMESTONE },
        { radius: 4.6, color: TEAL },
        { radius: 8.4, color: LIMESTONE.scale(0.96) },
        { radius: 12, color: LIMESTONE },
        { radius: 12.8, color: TEAL, missing: 0.04 },
        { radius: 16.4, color: LIMESTONE.scale(0.95), missing: 0.03 },
        { radius: 19.8, color: LIMESTONE, missing: 0.06 },
        { radius: 22.6, color: LIMESTONE.scale(0.9), missing: 0.16 },
      ],
      2.6,
    );
    // Ángulo y fracción que sigue en pie; 90 es la llegada y 270, la residencia.
    const sides: [number, number][][] = [
      [[-34, 0.55], [-14, 1], [6, 1], [26, 0.4]],
      [[154, 1], [174, 0.3], [194, 1], [214, 1]],
    ];
    const reach = 21.6;
    const height8 = 6.4;
    const at = (degrees: number, radius: number): [number, number] => {
      const angle = (degrees * Math.PI) / 180;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    };
    for (const side of sides) {
      side.forEach(([degrees, intact], i) => {
        const [px, pz] = at(degrees, reach);
        builder.column(px, 0, pz, 0.6, height8, intact, TRIM);
        const next = side[i + 1];
        if (!next) return;
        const [mx, mz] = at(degrees + 10, reach * Math.cos((10 * Math.PI) / 180));
        const yaw = Math.PI / 2 - ((degrees + 10) * Math.PI) / 180;
        if (intact === 1 && next[1] === 1) {
          builder.block(mx, height8 + 0.48, mz, 8.6, 0.9, 1.2, { yaw, color: TRIM, solid: false });
          builder.rock(mx, mz, new Vector3(1.7, 0.6, 0.8), { color: LEAF, solid: false, y: height8 + 1.3 });
        } else {
          // Entre las rotas solo queda el antepecho.
          builder.block(mx, 0, mz, 4.2, 0.8, 0.6, { yaw, color: TRIM.scale(0.92) });
        }
      });
    }
    // Jardineras a la entrada y junto a la escalinata.
    for (const degrees of [76, 104, 296, 244]) {
      const [px, pz] = at(degrees, 23.8);
      builder
        .block(px, -0.5, pz, 1.7, 1.7, 1.7, { color: TRIM.scale(0.94) })
        .rock(px, pz, new Vector3(1.05, 0.8, 1.05), { color: LEAF, solid: false, y: 1.1 });
    }
    finish(builder, "swiftArena");
  }

  // --- Residencia --------------------------------------------------------------------------------

  /** Mansión colonial de dos plantas con porche, balcón corrido y cúpula; el ala derecha se ha hundido. */
  private buildResidence(): void {
    const { start, finish } = this.tools;
    const [{ x, z, height }] = TERRACES;
    // Como el templo: la fachada mira hacia -Z.
    const builder = start(x, z, ISLET.yaw + Math.PI, height);
    builder
      .block(0, -2, 1, 34, 3.2, 18, { color: TRIM.scale(0.9) })
      .stairs(0, -0.6, -11.3, 13, 6);

    this.buildMainBody(builder);
    this.buildPorch(builder);
    this.buildRuinedWing(builder);
    this.overgrow(builder);
    finish(builder, "residence");
    this.lightWindow(builder);
  }

  private buildMainBody(builder: StructureBuilder): void {
    const front: Wall = { x: 0, z: -3.8, yaw: Math.PI };
    const back: Wall = { x: 0, z: 6.2, yaw: 0 };
    const left: Wall = { x: -14, z: 1.2, yaw: -Math.PI / 2 };
    builder
      .block(-4.5, 1.2, 1.2, 19, 9.2, 10, { color: PLASTER })
      // Zócalo, imposta entre plantas y cornisa.
      .block(-4.5, 1.2, 1.2, 19.3, 0.7, 10.3, { color: TRIM, solid: false })
      .block(-4.5, 5.9, 1.2, 19.4, 0.4, 10.4, { color: TRIM, solid: false })
      .block(-4.5, 10.2, 1.2, 20.4, 0.5, 11.4, { color: TRIM, solid: false })
      .roof(-4.5, 10.7, 1.2, 21.2, 3, 12, 0.46, TILE)
      // Torreón central con su cúpula.
      .block(0, 10.6, -0.2, 6.6, 3.9, 6.6, { color: PLASTER, solid: false })
      .block(0, 14.4, -0.2, 7.4, 0.45, 7.4, { color: TRIM, solid: false })
      .dome(0, 14.8, -0.2, 3.3, 1.02, PATINA)
      .block(0, 18, -0.2, 1, 1.2, 1, { color: TRIM, solid: false })
      .limb([[0, 19.2, -0.2, 0.5], [0, 20, -0.2, 0.12], [0.1, 21.6, -0.2, 0.03]], GILT, 6);

    for (const x of [-14, -10.5, -7, -3.5, 3.5]) {
      builder.block(x + 0.1, 1.2, -3.95, 0.8, 9.1, 0.5, { color: TRIM, solid: false });
      builder.block(x + 0.1, 1.2, 6.35, 0.8, 9.1, 0.5, { color: TRIM, solid: false });
    }
    // Las paredes que miran a -Z cuentan hacia la izquierda.
    for (const x of [-12.25, -8.75, -5.25]) {
      this.addWindow(builder, front, -x, 1.3, 1.7, 3.5);
      this.addWindow(builder, front, -x, 6.6, 1.5, 2.7);
      this.addWindow(builder, back, x, 2.4, 1.5, 2.3);
      this.addWindow(builder, back, x, 6.8, 1.5, 2.3);
    }
    this.addWindow(builder, back, -1, 6.8, 1.5, 2.3);
    this.addWindow(builder, back, 2.4, 6.8, 1.5, 2.3);
    for (const along of [-3, 0.4, 3.6]) {
      this.addWindow(builder, left, along, 2.2, 1.4, 2.5);
      this.addWindow(builder, left, along, 6.8, 1.4, 2.4);
    }
    // Portón entreabierto y ventanal sobre el balcón.
    builder
      .block(0, 1.2, -3.9, 4.4, 4.3, 0.3, { color: TRIM, solid: false })
      .block(0, 1.2, -3.98, 3.4, 3.8, 0.3, { color: GLASS, solid: false })
      .block(-1.05, 1.2, -4.2, 1.5, 3.7, 0.14, { color: SHUTTER.scale(0.8), solid: false, yaw: 0.12 })
      .block(1.5, 1.2, -4.7, 1.5, 3.7, 0.14, { color: SHUTTER.scale(0.8), solid: false, yaw: -1.05 });
    this.addWindow(builder, front, 0, 6.5, 2.6, 3);
    this.addWindow(builder, { x: 0, z: -3.5, yaw: Math.PI }, 0, 11.3, 1.8, 2.3);
    // Desconchones: asoma el ladrillo.
    const patches: [Wall, number, number, number, number][] = [
      [front, 10.4, 8.6, 1.4, 1], [front, 7.1, 4.6, 1.2, 1.1], [front, -4.4, 7.4, 1.2, 2.2], [front, 2.4, 5.2, 1.3, 0.6],
      [back, -7, 4.6, 1.8, 1.2], [back, 1.2, 3, 3, 2], [back, -11, 5.4, 1.5, 0.9], [left, -1.4, 5.2, 1.8, 1], [left, 2, 2.4, 0.9, 1.9],
    ];
    for (const [wall, along, y, width, height] of patches) {
      this.onWall(builder, wall, along, 0.02, y, width, height, 0.1, BRICK);
      this.onWall(builder, wall, along + width * 0.42, 0.02, y - height * 0.3, width * 0.5, height * 0.6, 0.1, BRICK.scale(0.92));
    }
  }

  /** Porche de columnas con el balcón corrido encima; a la derecha se ha venido abajo. */
  private buildPorch(builder: StructureBuilder): void {
    for (const [x, intact] of [[-13.4, 1], [-10, 1], [-6.6, 1], [6.6, 0.8], [10, 0.45], [13.4, 0.25]]) {
      builder.column(x, 1.2, -7, 0.36, 4.2, intact, TRIM);
    }
    builder
      .block(-9.2, 5.8, -5.6, 10.6, 0.45, 3.7, { color: TRIM, solid: false })
      .block(7.4, 1.4, -6.2, 5.2, 0.4, 3.2, { color: TRIM.scale(0.9), tilt: 0.42, solid: false })
      // Pórtico gigante, a toda altura.
      .block(0, 10.4, -6.2, 8.6, 1.1, 4.8, { color: TRIM, solid: false })
      .block(0, 5.8, -5.6, 6, 0.45, 3.7, { color: TRIM, solid: false })
      .block(0, 11.5, -7, 7.2, 0.8, 1.2, { color: PLASTER, solid: false })
      .block(0, 12.3, -7, 5, 0.75, 1.1, { color: PLASTER, solid: false })
      .block(0, 13.05, -7, 2.6, 0.7, 1, { color: PLASTER, solid: false })
      .block(0, 13.75, -7, 1.2, 0.3, 1.2, { color: GILT, solid: false });
    for (const side of [-1, 1]) builder.column(side * 3.2, 1.2, -7.6, 0.55, 8.75, 1, TRIM);

    // Balaustradas del balcón y de la terraza, con tramos caídos.
    this.addBalustrade(builder, -14.3, -4.2, 6.25, -7.3, [4, 5]);
    this.addBalustrade(builder, -2.8, 2.8, 6.25, -7.3, []);
    this.addBalustrade(builder, -16.8, -6.8, 1.2, -7.8, [6, 7, 8]);
    this.addBalustrade(builder, 6.8, 16.8, 1.2, -7.8, [2, 3, 9, 10, 11]);
  }

  /** Del ala derecha quedan los muros más bajos, las vigas y el escombro. */
  private buildRuinedWing(builder: StructureBuilder): void {
    const broken = PLASTER.scale(0.9);
    builder
      .block(6.4, 1.2, 5.9, 3, 7.4, 0.7, { color: broken })
      .block(9.2, 1.2, 5.9, 2.8, 4.7, 0.7, { color: broken })
      .block(12.2, 1.2, 5.9, 3.4, 2.6, 0.7, { color: BRICK })
      .block(13.6, 1.2, 3.6, 0.7, 3.4, 4, { color: broken })
      .block(13.6, 1.2, 0.2, 0.7, 1.5, 3, { color: BRICK })
      .block(7, 1.2, -3.6, 1.1, 5, 0.9, { color: broken })
      .block(10.5, 1.2, -3.6, 1.1, 2.6, 0.9, { color: BRICK })
      .block(13.5, 1.2, -3.6, 1.1, 1.4, 0.9, { color: broken })
      // El forjado de la planta alta cuelga del edificio.
      .block(6.2, 5.7, 1.4, 2.6, 0.4, 8.2, { color: TRIM.scale(0.85), solid: false })
      .block(5.05, 1.9, 1.2, 0.12, 8, 9, { color: BRICK.scale(0.8), solid: false })
      .block(11.4, 1.1, 2.6, 4, 0.3, 3.2, { color: TILE, tilt: 0.34, yaw: 0.5, solid: false });
    for (const [z, length, drop] of [[-2.4, 4.2, 1.4], [0.2, 2.6, 0.3], [2.8, 5, 3.2], [5, 3, 0.8]]) {
      builder.limb([[4.8, 10, z, 0.17], [5 + length, 10 - drop, z + 0.3, 0.14]], WOOD, 4);
    }
    builder.limb([[7.4, 1.2, 3.4, 0.18], [11.6, 4.6, 5.4, 0.15]], WOOD, 4);
    const rubble: [number, number, number, Color3][] = [
      [6.8, -0.6, 0.8, broken], [8.2, 1.2, 1.1, TRIM], [9.4, -1.8, 0.7, BRICK], [11.8, -0.8, 0.9, broken], [7.6, 3.8, 1, TILE], [12.4, 4.4, 0.8, TRIM],
    ];
    for (const [x, z, size, color] of rubble) builder.rock(x, z, new Vector3(size, size * 0.7, size * 0.9), { color, y: 1.1 });
  }

  /** Enredaderas, matas en las cornisas y un árbol que ha atravesado el tejado. */
  private overgrow(builder: StructureBuilder): void {
    const vines: [number, number, number, number][] = [
      // x, z de la pared, hasta qué altura, deriva
      [-13.6, -4.3, 9.6, 1.4], [-10.4, -4.3, 5.4, -0.9], [-7.2, -4.3, 10, 0.8], [4.4, -4.3, 9.2, -0.7], [-3.6, -4.3, 5.6, -0.6],
      [-12, 6.8, 8, -1.2], [-4, 6.8, 9.8, 1.6], [2.6, 6.8, 6, 1], [7, -4.2, 5, 0.3], [-3.1, -8.2, 7.4, 0.3], [-13.4, -7.4, 5.6, 0.2],
    ];
    for (const [x, z, top, drift] of vines) {
      const steps = 6;
      const points = Array.from({ length: steps + 1 }, (_, i): [number, number, number, number] => {
        const t = i / steps;
        return [x + drift * t + Math.sin(t * 9 + x) * 0.22, 1 + (top - 1) * t, z, 0.09 - t * 0.05];
      });
      builder.limb(points, LEAF.scale(0.62), 4);
      for (const [px, py] of points.slice(1).flatMap((point) => [point, point, point])) {
        const size = 0.2 + this.random() * 0.26;
        builder.rock(px + (this.random() - 0.5) * 0.9, z, new Vector3(size * 1.5, size, 0.16), {
          color: LEAF.scale(0.85 + this.random() * 0.45), solid: false, y: py - 0.1 + (this.random() - 0.5) * 0.9,
        });
      }
    }
    const tufts: [number, number, number, number][] = [
      // x, z, altura, tamaño
      [-13.8, -4.2, 10.6, 1], [-8.4, -5.2, 10.6, 0.8], [3.4, -7.6, 11.5, 0.7], [-3.8, -6.6, 11.4, 0.8], [6.4, 5.9, 8.5, 0.9], [9, 5.9, 5.9, 0.9],
      [4.8, 1, 10.4, 1.3], [-11.4, -7.2, 6.2, 0.7], [13.4, 3.4, 4.6, 0.8], [2.4, 1.8, 14.8, 0.7], [-16, -5, 1.1, 1.1], [15.6, 6, 1.1, 1.3], [-15.8, 7.6, 1.1, 1.2],
    ];
    for (const [x, z, y, size] of tufts) {
      builder.rock(x, z, new Vector3(size * 1.2, size * 0.7, size), { color: this.random() < 0.5 ? LEAF : MOSS, solid: false, y });
    }
    const bark = new Color3(0.5, 0.4, 0.32);
    builder
      .limb([[-10.4, 9.6, 2.4, 0.5], [-10, 13.4, 2, 0.36], [-10.8, 16.2, 2.6, 0.26]], bark, 6)
      .limb([[-10, 13.2, 2, 0.26], [-7.8, 15.6, 1, 0.14]], bark, 5);
    for (const [x, y, z, size] of [[-11, 17, 2.8, 3], [-7.6, 16.1, 0.8, 2.1], [-12.8, 15.8, 4.6, 2]]) {
      builder.rock(x, z, new Vector3(size, size * 0.52, size), { color: LEAF.scale(1.1), solid: false, y });
    }
  }

  /** Alguien ha dejado una luz encendida. */
  private lightWindow(builder: StructureBuilder): void {
    const { scene, glow } = this.tools;
    const panes = [-0.36, 0.36].flatMap((dx) =>
      [7.2, 8.05, 8.85].map((y) => {
        const pane = MeshBuilder.CreateBox("pane", { width: 0.56, height: 0.66, depth: 0.06 }, scene);
        const world = builder.toWorld(-8.75 + dx, -3.96);
        pane.position.set(world.x, TERRACES[0].height + y, world.z);
        pane.rotation.y = ISLET.yaw;
        return paint(pane, new Color3(0.96, 0.62, 0.26), 0.25);
      }),
    );
    const mesh = mergePainted("litWindow", panes);
    mesh.material = glow;
    mesh.freezeWorldMatrix();
  }

  private addWindow(builder: StructureBuilder, wall: Wall, along: number, y: number, width: number, height: number): void {
    const add = (dx: number, out: number, dy: number, w: number, h: number, depth: number, color: Color3, yaw = 0): void =>
      this.onWall(builder, wall, along + dx, out, y + dy, w, h, depth, color, yaw);
    add(0, 0.04, 0, width, height, 0.14, GLASS);
    for (const side of [-1, 1]) add(side * (width / 2 + 0.1), 0.1, 0, 0.2, height, 0.3, TRIM);
    add(0, 0.14, height, width + 0.8, 0.3, 0.5, TRIM);
    add(0, 0.14, -0.2, width + 0.6, 0.2, 0.5, TRIM);
    // Travesaños del cristal; alguno ha caído.
    add(0, 0.12, 0, 0.09, height, 0.08, TRIM.scale(0.86));
    for (const t of [0.34, 0.67]) if (this.random() < 0.75) add(0, 0.12, height * t, width, 0.08, 0.08, TRIM.scale(0.86));
    const roll = this.random();
    for (const side of [-1, 1]) {
      // Contraventanas: abiertas, medio cerradas o perdidas.
      if (roll < 0.35 && side > 0) continue;
      const open = 0.12 + this.random() * 0.5;
      add(side * (width / 2 + 0.2 + width * 0.24), 0.16 + Math.sin(open) * width * 0.22, 0.02, width * 0.48, height, 0.09, SHUTTER, side * open);
    }
    if (roll > 0.8) {
      add(0, 0.24, height * 0.3, width + 0.5, 0.26, 0.07, WOOD);
      add(0, 0.24, height * 0.62, width + 0.4, 0.26, 0.07, WOOD.scale(0.86));
    }
  }

  /** Pieza pegada a una pared: `along` recorre la pared y `out` es lo que sobresale. */
  private onWall(builder: StructureBuilder, wall: Wall, along: number, out: number, y: number, width: number, height: number, depth: number, color: Color3, yaw = 0): void {
    const [sin, cos] = [Math.sin(wall.yaw), Math.cos(wall.yaw)];
    builder.block(wall.x + along * cos + out * sin, y, wall.z - along * sin + out * cos, width, height, depth, { yaw: wall.yaw + yaw, color, solid: false });
  }

  /** Barandilla de balaustres a lo largo de X; `gaps` son los que faltan. */
  private addBalustrade(builder: StructureBuilder, from: number, to: number, y: number, z: number, gaps: readonly number[]): void {
    const count = Math.round((to - from) / 0.8);
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) {
      if (gaps.includes(i)) continue;
      const x = from + (i + 0.5) * step;
      builder
        .block(x, y, z, 0.24, 0.8, 0.24, { color: TRIM, solid: false })
        .block(x, y + 0.8, z, step + 0.02, 0.18, 0.42, { color: TRIM.scale(0.96), solid: false });
    }
  }

  // --- Alrededores -------------------------------------------------------------------------------

  /** Templete sobre el acantilado, mirando al océano; media cúpula ha caído. */
  private buildPavilion(): void {
    const { start, finish } = this.tools;
    const { x, z, height } = TERRACES[1];
    const builder = start(x, z, ISLET.yaw, height);
    builder.drum(0, -1.2, 0, 5, 1.5, 12, LIMESTONE).blocker(0, 0, 5, 0.3);
    const count = 8;
    for (let i = 0; i < count; i++) {
      const angle = ((i + 0.5) / count) * Math.PI * 2;
      const isFallen = i === 0 || i === 7;
      builder.column(Math.cos(angle) * 4.2, 0.3, Math.sin(angle) * 4.2, 0.32, 4, isFallen ? 0.35 : 1, TRIM);
      if (isFallen) continue;
      const next = ((i + 1) / count) * Math.PI * 2;
      if (i === 6) continue;
      builder.block(Math.cos(next) * 3.9, 4.6, Math.sin(next) * 3.9, 3.6, 0.6, 0.8, { yaw: Math.PI / 2 - next, color: TRIM, solid: false });
    }
    builder
      .dome(-0.5, 5.1, 0, 3.7, 0.7, PATINA)
      .limb([[-0.5, 7.5, 0, 0.3], [-0.5, 8.8, 0, 0.04]], GILT, 6)
      .rock(4.4, 2, new Vector3(1.3, 0.7, 1), { color: PATINA, y: 0.3 })
      .rock(-3, -3.4, new Vector3(1.4, 0.7, 1), { color: LEAF, solid: false, y: 5 });
    finish(builder, "pavilion");
  }

  /** Losas de los caminos, verja, casetas de playa y embarcaciones. */
  private buildShore(): void {
    const { start, finish } = this.tools;
    const builder = start(ISLET.x, ISLET.z, ISLET.yaw, 0);
    this.layPathStones(builder);

    // Verja de la finca: una hoja sigue en pie y la otra se ha vencido.
    for (const side of [-1, 1]) {
      const ground = builder.getGround(side * 4.3, 38);
      builder
        .block(side * 4.3, ground - 0.6, 38, 1.3, 4.6, 1.3, { color: PLASTER })
        .block(side * 4.3, ground + 4, 38, 1.7, 0.35, 1.7, { color: TRIM, solid: false })
        .rock(side * 4.3, 38, new Vector3(0.6, 0.6, 0.6), { color: side < 0 ? GILT : LEAF, solid: false, y: ground + 4.4 })
        .block(side * 8, builder.getGround(side * 8, 38) - 0.8, 38, 6, 1.9, 0.6, { color: PLASTER.scale(0.92) });
      const iron = new Color3(0.2, 0.22, 0.24);
      const [swing, lean] = side < 0 ? [2.4, 0] : [1.1, 0.9];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const px = side * (3.6 - t * 0.9);
        const pz = 38 + t * swing;
        builder.limb([[px, ground - 0.1, pz, 0.045], [px + side * lean * 0.5, ground + 2.5 + t * 0.5 - lean * 0.5, pz + lean, 0.035]], iron, 4);
      }
    }

    // Caseta junto al muelle y sombrajos en la arena.
    this.addHut(builder, -38, 14.6, 2.1, 5.4, 4.2, true);
    this.addHut(builder, 17, 43, 0.5, 3.4, 3.4, false);
    this.addHut(builder, -20, 42, -0.3, 3.4, 3.4, false);

    for (const [x, z, yaw] of [[-31, 31, 0.7], [-46, 14, 2.3], [10.5, 48.5, 1.5]]) this.addRowboat(builder, x, z, yaw);
    // Yate medio hundido en la laguna.
    const wreck = toIslet(-59, 45);
    builder.add(this.createYacht(wreck.x, -0.25, wreck.z, ISLET.yaw + 1.2));
    this.tools.collision.addCylinder(wreck.x, wreck.z, 3, -10, 3);
    finish(builder, "isletShore");
  }

  private layPathStones(builder: StructureBuilder): void {
    const arena = getZone("swiftArena");
    for (const path of PATHS) {
      for (let i = 1; i < path.length; i++) {
        const [from, to] = [path[i - 1], path[i]];
        if (!isOnIslet(from.x, from.z) || !isOnIslet(to.x, to.z) || Math.min(from.height, to.height) < 1) continue;
        const [dx, dz] = [to.x - from.x, to.z - from.z];
        const length = Math.hypot(dx, dz);
        for (let d = 0.6; d < length; d += 1.15) {
          for (const side of [-1, 1]) {
            if (this.random() < 0.16) continue;
            const reach = side * (0.75 + this.random() * 0.4);
            const x = from.x + (dx / length) * d - (dz / length) * reach;
            const z = from.z + (dz / length) * d + (dx / length) * reach;
            if (Math.hypot(x - arena.x, z - arena.z) < arena.radius + 0.8) continue;
            // El constructor trabaja en coordenadas del islote.
            const local = this.toLocal(x, z);
            const size = 1 + this.random() * 0.5;
            builder.block(local.x, builder.getGround(local.x, local.z) - 0.24, local.z, size, 0.32, size * 0.8, {
              yaw: Math.atan2(dx, dz) - ISLET.yaw + (this.random() - 0.5) * 0.5, color: LIMESTONE, solid: false,
            });
          }
        }
      }
    }
  }

  private toLocal(x: number, z: number): { x: number; z: number } {
    const [sin, cos] = [Math.sin(ISLET.yaw), Math.cos(ISLET.yaw)];
    const [dx, dz] = [x - ISLET.x, z - ISLET.z];
    return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
  }

  /** Postes y techo de palma; con paredes si es una caseta. */
  private addHut(builder: StructureBuilder, x: number, z: number, yaw: number, width: number, depth: number, hasWalls: boolean): void {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const at = (dx: number, dz: number): [number, number] => [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
    const ground = builder.getGround(x, z);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [px, pz] = at((sx * width) / 2, (sz * depth) / 2);
      builder.limb([[px, builder.getGround(px, pz) - 0.6, pz, 0.13], [px, ground + 2.9, pz, 0.1]], DRIFTWOOD, 5).blocker(px, pz, 0.18, 2.6);
    }
    builder.roof(x, ground + 2.6, z, width + 1.6, 1.7, depth + 1.6, 0.12, THATCH, yaw);
    if (!hasWalls) return;
    const wall = (dx: number, dz: number, length: number, turn: number): void => {
      const [px, pz] = at(dx, dz);
      for (let i = 0; i < 5; i++) {
        if (this.random() < 0.12) continue;
        builder.block(px, ground - 0.4 + i * 0.62, pz, length, 0.56, 0.14, { yaw: yaw + turn, color: i % 2 ? DRIFTWOOD : SHUTTER.scale(0.9), solid: false });
      }
      builder.block(px, ground - 0.4, pz, length, 2.6, 0.12, { yaw: yaw + turn, color: DRIFTWOOD.scale(0.6) });
    };
    wall(0, -depth / 2, width, 0);
    wall(-width / 2, 0, depth, Math.PI / 2);
    wall(width / 2, 0, depth, Math.PI / 2);
  }

  private addRowboat(builder: StructureBuilder, x: number, z: number, yaw: number): void {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const ground = builder.getGround(x, z);
    const at = (dx: number, y: number, dz: number, radius: number): [number, number, number, number] => [x + dx * cos + dz * sin, ground + y, z - dx * sin + dz * cos, radius];
    builder.limb([at(0, 0, -1.9, 0.1), at(0, -0.05, 0, 0.12), at(0, 0.1, 1.8, 0.1), at(0, 0.7, 2.3, 0.07)], WOOD, 5);
    for (const side of [-1, 1]) {
      for (const [y, spread] of [[0.2, 0.55], [0.42, 0.75], [0.64, 0.88]]) {
        builder.limb([at(side * spread * 0.7, y, -1.9, 0.13), at(side * spread, y, -0.4, 0.14), at(side * spread * 0.8, y, 1.3, 0.13), at(0, y + 0.1, 2.25, 0.08)], y > 0.5 ? SHUTTER : HULL.scale(0.9), 4);
      }
    }
    builder.limb([at(-0.8, 0.5, -0.5, 0.09), at(0.8, 0.5, -0.5, 0.09)], WOOD, 4).blocker(x, z, 1.1, 0.7);
  }

  /** Casco escorado con su cabina. */
  private createYacht(x: number, y: number, z: number, yaw: number): Mesh {
    const { scene } = this.tools;
    // Cada sección: posición a lo largo, media manga, calado y altura de la borda.
    const sections = [[-6, 1.7, -0.7, 1.3], [-3, 2, -1.1, 1.3], [1, 1.9, -1.1, 1.5], [4.4, 1.1, -0.8, 1.9], [7.2, 0.06, 0.4, 2.3]];
    const positions = sections.flatMap(([along, half, keel, rail]) => [-half, rail, along, -half * 0.8, keel * 0.3, along, 0, keel, along, half * 0.8, keel * 0.3, along, half, rail, along]);
    const indices: number[] = [];
    for (let i = 0; i < sections.length - 1; i++) {
      for (let k = 0; k < 5; k++) {
        const [a, b] = [i * 5 + k, i * 5 + ((k + 1) % 5)];
        indices.push(a, b + 5, b, a, a + 5, b + 5);
      }
    }
    for (let k = 1; k < 4; k++) indices.push(0, k, k + 1);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = new Array(positions.length).fill(0);
    data.uvs = new Array((positions.length / 3) * 2).fill(0);
    const hull = new Mesh("hull", scene);
    data.applyToMesh(hull);
    hull.convertToFlatShadedMesh();
    const box = (width: number, height: number, depth: number, py: number, pz: number, color: Color3): Mesh => {
      const mesh = MeshBuilder.CreateBox("cabin", { width, height, depth }, scene);
      mesh.position.set(0, py, pz);
      return paint(mesh, color, 0.3);
    };
    const yacht = mergePainted("yacht", [
      paint(hull, HULL, 0.45),
      box(2.7, 1.3, 5, 2, -1.4, HULL.scale(0.96)),
      box(2.8, 0.55, 4.2, 2.1, -1.3, GLASS),
      box(2.2, 1, 2.6, 3.1, -2, HULL),
      box(2.3, 0.45, 2.1, 3.2, -1.9, GLASS),
      box(2.6, 0.12, 3.4, 3.65, -2, SHUTTER),
      box(0.1, 2.4, 0.1, 4.8, -2.6, GILT),
    ]);
    yacht.position.set(x, y, z);
    yacht.rotation.set(-0.12, yaw, 0.34);
    return yacht;
  }

  /** Pasarelas de tablas sobre pilotes, de orilla a orilla o hasta mar abierto. */
  private buildPiers(): void {
    const { start, finish, heights, collision } = this.tools;
    for (const { name, start: from, end: to, deck, width } of PIERS) {
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const length = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const getGround = (d: number): number => heights.getHeight(from.x + (dx / length) * d, from.z + (dz / length) * d);
      // El tablado nace donde el terreno llega a su altura.
      let begin = length / 2;
      let end = length / 2;
      while (begin > 0 && getGround(begin) < deck - 0.05) begin -= 0.25;
      while (end < length && getGround(end) < deck - 0.05) end += 0.25;
      const builder = start(from.x, from.z, yaw, 0);
      const planks = Math.round((end - begin) / 0.62);
      const step = (end - begin) / planks;
      for (let i = 0; i < planks; i++) {
        if (this.random() < 0.05) continue;
        builder.block((this.random() - 0.5) * 0.16, deck - 0.14 - this.random() * 0.04, begin + (i + 0.5) * step, width, 0.14, step * 0.9, {
          yaw: (this.random() - 0.5) * 0.05, color: DRIFTWOOD, solid: false,
        });
      }
      for (const side of [-1, 1]) {
        builder.limb([[side * width * 0.38, deck - 0.28, begin, 0.13], [side * width * 0.38, deck - 0.28, end, 0.13]], WOOD.scale(0.8), 4);
        const posts = Math.floor((end - begin) / 4.4);
        for (let i = 0; i <= posts; i++) {
          const d = begin + 0.4 + (i / posts) * (end - begin - 0.8);
          const px = side * (width / 2 + 0.05);
          const isCut = this.random() < 0.18;
          builder.limb([[px, Math.max(-6, getGround(d) - 4), d, 0.2], [px, deck + (isCut ? 0.15 : 1), d, 0.16]], WOOD, 6);
        }
      }
      const middle = builder.toWorld(0, (begin + end) / 2);
      collision.addBox({ ...middle, width, depth: end - begin, bottom: deck - 0.3, top: deck, yaw });
      finish(builder, name);
    }
  }
}
