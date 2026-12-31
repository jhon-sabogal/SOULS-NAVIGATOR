import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { CollisionWorld } from "../CollisionWorld";
import type { HeightMap } from "./HeightMap";
import { SEA_STACKS, type SectorId, ZONES } from "./IslandLayout";
import { createRock, mergePainted, paint } from "./MeshPainter";
import { createPaving, type PavingRing } from "./Paving";
import { DARK_STONE, MOSS, STONE, StructureBuilder, WOOD } from "./StructureBuilder";

const SEA_ROCK = new Color3(0.6, 0.52, 0.55);
const ANCIENT_BARK = new Color3(0.44, 0.32, 0.36);

/** Altura de las losas de las arenas sobre el terreno. */
const PAVING_HEIGHT = 0.12;

/** Ruinas, formaciones gigantes, puentes y las arenas de los jefes. */
export class Structures {
  public readonly shadowCasters: Mesh[] = [];
  private readonly floating: { mesh: Mesh; height: number; phase: number }[] = [];
  private time = 0;

  constructor(
    private readonly scene: Scene,
    private readonly heights: HeightMap,
    private readonly collision: CollisionWorld,
    private readonly material: StandardMaterial,
    /** Material de las piezas que brillan. */
    private readonly glow: StandardMaterial,
  ) {
    this.buildShipwreck();
    this.buildPlainsGate();
    this.buildFarmCircle();
    this.buildValleyRoots();
    this.buildSwiftArena();
    this.buildGiantTree();
    this.buildTemple();
    this.buildColossusArena();
    this.buildMountainShrine();
    this.buildBridges();
    this.buildNaturalArches();
    this.buildSeaStacks();
    this.buildFloatingRocks();
  }

  public update(dt: number): void {
    this.time += dt;
    for (const { mesh, height, phase } of this.floating) {
      mesh.position.y = height + Math.sin(this.time * 0.45 + phase) * 1.2;
      mesh.rotation.y = this.time * 0.05 + phase;
    }
  }

  private start(x: number, z: number, yaw = 0, y = this.heights.getHeight(x, z)): StructureBuilder {
    return new StructureBuilder(this.scene, this.collision, this.heights, { x, y, z, yaw });
  }

  private getZone(id: SectorId): (typeof ZONES)[number] {
    const zone = ZONES.find((candidate) => candidate.id === id);
    if (!zone) throw new Error(`Falta la zona "${id}".`);
    return zone;
  }

  private finish(builder: StructureBuilder, name: string): void {
    this.shadowCasters.push(builder.finish(name, this.material));
  }

  /** Runa luminosa sobre una piedra. */
  private addRunes(name: string, positions: readonly Vector3[], color: Color3, size = 0.35): void {
    const parts = positions.map((position) => {
      const mesh = MeshBuilder.CreatePolyhedron("rune", { type: 1, size }, this.scene);
      mesh.scaling.y = 1.6;
      mesh.position.copyFrom(position);
      return paint(mesh, color, 0);
    });
    const mesh = mergePainted(name, parts);
    mesh.material = this.glow;
    mesh.freezeWorldMatrix();
  }

  private buildShipwreck(): void {
    const builder = this.start(-15, -170, 0.6);
    for (let i = 0; i < 7; i++) {
      const z = i * 2.1 - 6;
      const spread = 2.7 - Math.abs(i - 3) * 0.35;
      for (const side of [-1, 1]) {
        if (i === 5 && side === 1) continue;
        builder.limb(
          [
            [0, -0.3, z, 0.2],
            [side * spread, 1, z, 0.17],
            [side * spread * 1.12, 3.1 - Math.abs(i - 3) * 0.25, z, 0.1],
          ],
          WOOD,
          5,
        );
      }
    }
    builder
      .limb([[0, -0.2, -8, 0.3], [0, 0, 8, 0.3], [0, 2.6, 10.4, 0.2]], WOOD, 5)
      .limb([[1.4, 0.1, -2, 0.24], [5.6, 4.6, -4.4, 0.13]], WOOD.scale(0.85), 5)
      .blocker(0, -4, 2, 2.4)
      .blocker(0, 0, 2.4, 2.4)
      .blocker(0, 4, 2, 2.4);
    this.finish(builder, "shipwreck");
  }

  /** Puerta colosal que recibe al jugador al dejar la playa. */
  private buildPlainsGate(): void {
    const builder = this.start(5, -122, 0.08);
    for (const side of [-1, 1]) {
      builder
        .block(side * 7.2, -1.5, 0, 4.6, 3, 5, { color: DARK_STONE })
        .block(side * 7.2, 1.5, 0, 3.6, 13, 3.6)
        .block(side * 7.2, 14.5, 0, 4.6, 1.2, 4.4, { color: DARK_STONE, solid: false })
        .rock(side * 9.6, 2.4, new Vector3(1.7, 1.2, 1.4), { color: MOSS, solid: false });
    }
    builder
      .block(-1.6, 15.7, 0, 15.4, 2.4, 3.6, { solid: false })
      .block(-2, 18.1, 0, 9, 1.3, 2.8, { color: MOSS, solid: false })
      .block(12.6, -0.3, -4, 5, 2.2, 2.6, { yaw: 0.5, tilt: 0.18, color: STONE });
    this.finish(builder, "plainsGate");
  }

  private buildFarmCircle(): void {
    const { x, z, radius } = this.getZone("farm");
    const builder = this.start(x, z);
    const runes: Vector3[] = [];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      // Hueco hacia el este, por donde llega el camino.
      if (Math.cos(angle) > 0.93) continue;
      const px = Math.cos(angle) * (radius + 1.5);
      const pz = Math.sin(angle) * (radius + 1.5);
      const height = 5 + (i % 3) * 1.7;
      const ground = builder.getGround(px, pz);
      builder.block(px, ground - 1, pz, 2.4, height + 1, 1.3, {
        yaw: -angle + Math.PI / 2,
        color: i % 2 ? STONE : DARK_STONE,
      });
      const world = builder.toWorld(Math.cos(angle) * (radius + 0.7), Math.sin(angle) * (radius + 0.7));
      runes.push(new Vector3(world.x, this.heights.getHeight(world.x, world.z) + height * 0.62, world.z));
    }
    this.finish(builder, "farmCircle");
    this.addRunes("farmRunes", runes, new Color3(1, 0.75, 0.25));
  }

  /** Raíces colosales que cruzan sobre el valle. */
  private buildValleyRoots(): void {
    const { x, z } = this.getZone("valley");
    const builder = this.start(x, z);
    const roots: [number, number, number, number, number][] = [
      [-24, -9, 23, -17, 9],
      [-20, 17, 15, 24, 8],
      [12, -26, 34, -2, 7.5],
    ];
    for (const [ax, az, bx, bz, height] of roots) {
      const points: [number, number, number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const px = ax + (bx - ax) * t + Math.sin(t * 7) * 1.5;
        const pz = az + (bz - az) * t;
        const ground = builder.getGround(px, pz);
        points.push([px, Math.max(ground - 0.8, ground * (1 - Math.sin(t * Math.PI)) + Math.sin(t * Math.PI) * height), pz, 1.5 - Math.sin(t * Math.PI) * 0.55]);
      }
      builder.limb(points, ANCIENT_BARK, 8).blocker(ax, az, 1.9, 4).blocker(bx, bz, 1.9, 4);
    }
    this.finish(builder, "valleyRoots");
  }

  /** Suelo de losas de una arena, liso y firme para combatir. */
  private pave(builder: StructureBuilder, rings: readonly PavingRing[], slabSize: number): void {
    const { radius } = rings[rings.length - 1];
    const center = builder.toWorld(0, 0);
    const y = this.heights.getHeight(center.x, center.z);
    // Bajo las losas hay piedra oscura, que asoma por las juntas y donde faltan.
    const base = MeshBuilder.CreateCylinder("pavingBase", { diameter: radius * 2 + 0.6, height: 1, tessellation: 48 }, this.scene);
    base.position.set(center.x, y + PAVING_HEIGHT - 0.56, center.z);
    const slabs = createPaving(this.scene, rings, slabSize, Math.round(Math.abs(center.x) + 5));
    slabs.position.set(center.x, y + PAVING_HEIGHT, center.z);
    builder.add(paint(base, DARK_STONE.scale(0.62), 0)).add(slabs).blocker(0, 0, radius, PAVING_HEIGHT);
  }

  /** Claustro en ruinas: centro despejado, columnas rotas alrededor y restos de una fachada al norte. */
  private buildSwiftArena(): void {
    const { x, z, height } = this.getZone("swiftArena");
    const builder = this.start(x, z, 0, height);
    const pale = new Color3(0.72, 0.69, 0.7);
    const inlay = new Color3(0.55, 0.42, 0.62);
    this.pave(
      builder,
      [
        { radius: 1.6, color: inlay },
        { radius: 4.2, color: pale },
        { radius: 7, color: pale.scale(0.94) },
        { radius: 7.7, color: inlay },
        { radius: 10.6, color: pale, missing: 0.03 },
        { radius: 13.6, color: pale.scale(0.93), missing: 0.05 },
        { radius: 16.6, color: pale, missing: 0.07 },
        { radius: 17.3, color: inlay, missing: 0.1 },
        { radius: 20, color: pale.scale(0.9), missing: 0.12 },
        { radius: 22.6, color: pale.scale(0.86), missing: 0.2 },
      ],
      2.7,
    );
    const runes: Vector3[] = [];
    // Fracción que sigue en pie de cada columna; 0 es la entrada, por el sur.
    const standing = [1, 1, 0.55, 1, 1, 1, 0.35, 1, 1, 0.7, 0.28, 0, 0, 0.45, 1, 1];
    const reach = 21.4;
    const columnHeight = 8;
    standing.forEach((intact, i) => {
      if (intact === 0) return;
      const angle = ((i + 0.5) / standing.length) * Math.PI * 2;
      builder.column(Math.cos(angle) * reach, 0, Math.sin(angle) * reach, 0.62, columnHeight, intact);
      const next = (i + 1) % standing.length;
      if (intact === 1 && standing[next] === 1) {
        const middle = ((i + 1) / standing.length) * Math.PI * 2;
        const span = 2 * reach * Math.sin(Math.PI / standing.length) + 1.2;
        const inner = reach * Math.cos(Math.PI / standing.length);
        builder.block(Math.cos(middle) * inner, columnHeight + 0.5, Math.sin(middle) * inner, span, 1, 1.3, {
          yaw: Math.PI / 2 - middle,
          solid: false,
        });
      }
      if (i % 3 === 0) {
        const world = builder.toWorld(Math.cos(angle) * (reach + 1.4), Math.sin(angle) * (reach + 1.4));
        runes.push(new Vector3(world.x, height + 1, world.z));
      }
    });
    // Portada del sur, por donde llega el camino.
    for (const side of [-1, 1]) {
      builder.block(side * 4.6, -0.6, -22.4, 1.9, side < 0 ? 9.6 : 6.4, 1.9, { color: DARK_STONE });
    }
    builder
      .block(-3, 9, -22.4, 5.4, 1.2, 1.7, { solid: false, tilt: 0.05 })
      .block(8.6, -0.3, -25, 4.6, 1.2, 1.5, { yaw: 0.6, tilt: 0.12 });
    this.buildFacade(builder);
    // Restos caídos, siempre fuera del círculo de combate.
    builder
      .block(-24.6, builder.getGround(-24.6, 6) - 0.3, 6, 1.6, 1.5, 6.4, { yaw: 0.35, tilt: 0.07 })
      .block(25, builder.getGround(25, -5) - 0.3, -5, 1.5, 1.5, 5.4, { yaw: -0.5, color: DARK_STONE })
      .rock(23.8, 9.5, new Vector3(1.6, 1.2, 1.5), { color: MOSS })
      .rock(-24.4, -6, new Vector3(1.8, 1.4, 1.4), { color: MOSS });
    this.finish(builder, "swiftArena");
    this.addRunes("swiftRunes", runes, new Color3(0.8, 0.36, 1), 0.3);
  }

  /** Lo que queda de un templo inmenso: dos torres, un arco apuntado y medio rosetón contra el cielo. */
  private buildFacade(builder: StructureBuilder): void {
    const z = 28;
    const ground = Math.min(builder.getGround(-9, z), builder.getGround(9, z)) - 1.5;
    const top = 15;
    builder
      .block(-9.4, ground, z, 6.2, top - ground + 4, 4.4)
      .block(9.4, ground, z, 6.2, top - ground - 3, 4.4)
      .block(-9.4, top + 4, z, 7, 1.1, 5.2, { color: DARK_STONE, solid: false })
      .block(-11, top + 5.1, z, 2, 3.6, 2.2, { solid: false })
      .block(-16.4, ground, z + 1, 8, 8.5 - ground, 2.4)
      .block(17, ground, z + 1, 9, 4.6 - ground, 2.4)
      .rock(9.4, z, new Vector3(3.2, 1.4, 2.4), { color: MOSS, solid: false, y: top - 3.4 })
      .rock(-17, z + 1, new Vector3(3.4, 1.1, 1.6), { color: MOSS, solid: false, y: 8 });
    // Arco apuntado y rosetón por encima.
    builder.limb([[-6.3, 5.5, z, 0.75], [-4.4, 9, z, 0.7], [0, 12.4, z, 0.62]], STONE, 6);
    builder.limb([[6.3, 5.5, z, 0.75], [4.4, 9, z, 0.7], [0, 12.4, z, 0.62]], STONE, 6);
    const spokes = 12;
    const radius = 3.7;
    const centerY = 16.4;
    const point = (i: number, r: number): [number, number, number, number] => {
      const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(angle) * r, centerY + Math.sin(angle) * r, z, 0.42];
    };
    // Le falta el cuarto superior derecho.
    for (let i = 0; i < spokes; i++) {
      if (i >= 4 && i <= 6) continue;
      builder.limb([point(i, radius), point(i + 1, radius)], STONE, 6);
      if (i % 2 === 0) builder.limb([point(i, 0.7), point(i, radius)], DARK_STONE, 5);
    }
  }

  /** Árbol gigantesco tras el claro: segunda referencia visual de la isla. */
  private buildGiantTree(): void {
    const builder = this.start(-122, 122, 0.4);
    const base = -3;
    builder
      .limb([[0, base, 0, 7], [0.6, 14, 0.4, 4.4], [-1, 30, 0, 3.4], [0.4, 40, 0.6, 2.6]], ANCIENT_BARK, 10)
      .limb([[0, 27, 0, 2.2], [11, 38, 4, 1.1]], ANCIENT_BARK)
      .limb([[0, 29, 0, 2.2], [-11, 40, -3, 1]], ANCIENT_BARK)
      .limb([[0, 24, 0, 1.8], [3, 34, -12, 0.9]], ANCIENT_BARK);
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const reach = 13 + (i % 3) * 4;
      const px = Math.cos(angle) * reach;
      const pz = Math.sin(angle) * reach;
      builder.limb(
        [
          [Math.cos(angle) * 4, 6, Math.sin(angle) * 4, 2.3],
          [Math.cos(angle) * 8.5, builder.getGround(Math.cos(angle) * 8.5, Math.sin(angle) * 8.5) + 2.2, Math.sin(angle) * 8.5, 1.5],
          [px, builder.getGround(px, pz) - 0.8, pz, 0.5],
        ],
        ANCIENT_BARK,
      );
    }
    const canopy = new Color3(0.36, 0.78, 0.68);
    const crowns: [number, number, number, number][] = [
      [0, 47, 0, 14],
      [13, 41, 5, 10],
      [-13, 43, -4, 10.5],
      [4, 38, -14, 9.5],
      [-4, 40, 13, 9.5],
    ];
    crowns.forEach(([cx, cy, cz, radius], index) => {
      const world = builder.toWorld(cx, cz);
      const crown = createRock(this.scene, "crown", index + 3, canopy.scale(0.88 + index * 0.05), 3);
      crown.scaling.set(radius, radius * 0.55, radius);
      crown.position.set(world.x, this.heights.getHeight(-122, 122) + cy, world.z);
      builder.add(crown);
    });
    builder.blocker(0, 0, 6.5, 30);
    this.finish(builder, "giantTree");
  }

  /** Templo parcialmente destruido sobre una plataforma. */
  private buildTemple(): void {
    const { x, z, height } = this.getZone("ruins");
    // La fachada mira al camino, que llega desde el suroeste.
    const builder = this.start(x + 3, z + 3, 0.92, height);
    builder.block(0, -1, 3, 24, 2.2, 25, { color: STONE.scale(0.95) }).stairs(0, 0, -11.7, 11, 4);
    const intact = [1, 0.45, 1, 1, 0.7];
    for (let i = 0; i < 5; i++) {
      builder.column(-9.5, 1.2, -7 + i * 5, 0.85, 11, intact[i]);
      builder.column(9.5, 1.2, -7 + i * 5, 0.85, 11, intact[(i * 3 + 2) % 5]);
    }
    builder
      .block(-9.5, 13.2, 5.5, 2, 1.4, 9, { solid: false })
      .block(0, 1.2, 14.6, 21, 9, 1.6)
      .block(-7.5, 10.2, 14.6, 6, 2.6, 1.6, { solid: false })
      .block(0, 1.2, 13.5, 4.6, 6.6, 0.7, { color: DARK_STONE })
      .block(4.6, 1.2, 1, 5.4, 1.3, 2, { yaw: 0.7, tilt: 0.08 })
      .block(-4.6, 1.2, 7.4, 3.4, 1.1, 1.8, { yaw: -0.5 })
      .block(14.8, -0.4, -4, 6, 1.7, 1.8, { yaw: 1.1, tilt: 0.15 })
      .rock(-11.5, 13, new Vector3(2.4, 1.6, 2), { color: MOSS, solid: false, y: 1.2 })
      .rock(9, 13, new Vector3(2, 2.2, 1.8), { color: MOSS, solid: false, y: 1.2 });
    this.finish(builder, "temple");
    const altar = builder.toWorld(0, 12.6);
    this.addRunes("templeRune", [new Vector3(altar.x, height + 6, altar.z)], new Color3(0.4, 0.9, 1), 0.8);

    // Columnata suelta entre la vegetación, a la entrada de las ruinas.
    const colonnade = this.start(88, -39, 0.92);
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const pz = i * 6 - 4;
        colonnade.column(side * 5.4, colonnade.getGround(side * 5.4, pz) - 0.4, pz, 0.6, 7, (i + (side > 0 ? 1 : 0)) % 3 ? 1 : 0.4);
      }
    }
    this.finish(colonnade, "colonnade");
  }

  /** Plaza monumental sobre el acantilado: el centro es llano y todo lo demás queda en el borde. */
  private buildColossusArena(): void {
    const { x, z, radius, height } = this.getZone("colossusArena");
    const builder = this.start(x, z, 0, height);
    const warm = new Color3(0.7, 0.64, 0.58);
    const seal = new Color3(0.52, 0.36, 0.3);
    this.pave(
      builder,
      [
        { radius: 3.2, color: seal },
        { radius: 8, color: warm },
        { radius: 12.6, color: warm.scale(0.93), missing: 0.02 },
        { radius: 13.8, color: seal, missing: 0.05 },
        { radius: 18.6, color: warm, missing: 0.04 },
        { radius: 23.2, color: warm.scale(0.92), missing: 0.07 },
        { radius: 24.4, color: seal, missing: 0.1 },
        { radius: 28.4, color: warm.scale(0.88), missing: 0.14 },
      ],
      4.4,
    );
    // El trono mira a la entrada desde el borde del acantilado.
    const throneYaw = Math.PI * 0.2;
    const throneAngle = Math.PI / 2 - throneYaw;
    const runes: Vector3[] = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      // Entrada por el suroeste.
      if (Math.cos(angle - Math.PI * 1.36) > 0.9 || Math.cos(angle - throneAngle) > 0.93) continue;
      const px = Math.cos(angle) * (radius - 1.5);
      const pz = Math.sin(angle) * (radius - 1.5);
      builder.column(px, -0.5, pz, 1.9, 17, i % 4 === 1 ? 0.35 : i % 5 === 2 ? 0.62 : 1);
      if (i % 2 === 0) runes.push(new Vector3(x + px * 0.91, height + 1.2, z + pz * 0.91));
    }
    const throneReach = 32;
    const throne = this.start(
      x + Math.sin(throneYaw) * throneReach,
      z + Math.cos(throneYaw) * throneReach,
      throneYaw + Math.PI,
      height,
    );
    throne
      // Cimientos hondos: el borde del acantilado ya cae por detrás.
      .block(0, -16, 0, 13, 17, 9, { color: DARK_STONE })
      .block(0, 1, -0.5, 8, 4, 6)
      .block(0, 1, -4, 9.5, 17, 2)
      .block(-5, 1, 0, 2, 6.6, 6.6, { color: DARK_STONE })
      .block(5, 1, 0, 2, 6.6, 6.6, { color: DARK_STONE })
      .block(0, 18, -4, 5, 2.4, 2, { color: MOSS, solid: false });
    this.finish(builder, "colossusArena");
    this.finish(throne, "throne");
    this.addRunes("colossusRunes", runes, new Color3(1, 0.42, 0.2), 0.5);
  }

  /** Santuario junto a la gran montaña, sobre una escalinata. */
  private buildMountainShrine(): void {
    const { x, z, height } = this.getZone("mountain");
    const builder = this.start(x + 4, z + 6, 0.35, height);
    builder
      .stairs(0, 0, -7.6, 8, 10)
      .block(0, -1, 3.1, 14, 4, 10.4, { color: STONE.scale(0.95) });
    for (const [px, pz, intact] of [[-5.6, -0.8, 1], [5.6, -0.8, 1], [-5.6, 7, 1], [5.6, 7, 0.5]] as const) {
      builder.column(px, 3, pz, 0.75, 8, intact);
    }
    builder
      .block(0, 11.6, -0.8, 14, 1.3, 2.2, { solid: false })
      .block(-5.6, 11.6, 3.4, 2.2, 1.3, 6.6, { solid: false })
      .block(0, 3, 6.6, 3.2, 1.2, 2, { color: DARK_STONE });
    this.finish(builder, "mountainShrine");
    const altar = builder.toWorld(0, 6.6);
    this.addRunes("shrineRune", [new Vector3(altar.x, height + 6.4, altar.z)], new Color3(0.55, 1, 0.85), 0.9);
  }

  private buildBridges(): void {
    const bridges: [number, number, number, number, string][] = [
      // x, z, orientación, longitud
      [-51.5, -38.2, -0.91, 17, "southBridge"],
      [-48, 4, -1.63, 17, "northBridge"],
    ];
    for (const [x, z, yaw, length, name] of bridges) {
      const builder = this.start(x, z, yaw, 0);
      // El tablero enlaza la altura real de las dos orillas.
      const near = builder.getGround(0, -length / 2);
      const far = builder.getGround(0, length / 2);
      const slabs = 9;
      for (let i = 0; i < slabs; i++) {
        const t = (i + 0.5) / slabs - 0.5;
        const rise = near + (far - near) * (t + 0.5) + 0.85 * (1 - (t * 2) ** 2);
        builder.block(0, rise - 0.9, t * length, 6, 0.9, length / slabs + 0.05, {
          color: i % 2 ? STONE : STONE.scale(0.92),
        });
        if (i !== 6) {
          builder.block(-2.8, rise, t * length, 0.5, 0.9, length / slabs + 0.05, { color: DARK_STONE });
        }
        if (i !== 2) {
          builder.block(2.8, rise, t * length, 0.5, 0.9, length / slabs + 0.05, { color: DARK_STONE });
        }
      }
      for (const end of [-1, 1]) {
        for (const side of [-1, 1]) {
          const base = end < 0 ? near : far;
          builder.block(side * 3.1, base - 2.2, (end * length) / 2, 1.3, 4.6, 1.3, { color: DARK_STONE });
        }
      }
      this.finish(builder, name);
    }
  }

  private buildNaturalArches(): void {
    const arches: [number, number, number, number, number, Color3, string][] = [
      // x, z, orientación, radio, grosor
      [10.4, -30, -0.05, 13, 3, SEA_ROCK, "roadArch"],
      [88, -208, 0.5, 24, 5.6, SEA_ROCK, "southSeaArch"],
      [-226, 44, 1.2, 28, 6.4, SEA_ROCK.scale(0.9), "westSeaArch"],
    ];
    for (const [x, z, yaw, radius, thickness, color, name] of arches) {
      const builder = this.start(x, z, yaw, Math.max(-3, this.heights.getHeight(x, z)) - 1);
      this.finish(builder.arch(radius, thickness, color, 1.1), name);
    }
  }

  /** Agujas de roca que emergen del mar: límite visual del mundo. */
  private buildSeaStacks(): void {
    const builder = this.start(0, 0, 0, 0);
    for (const [x, z, radius, height] of SEA_STACKS) {
      const main = createRock(this.scene, "stack", x + z, SEA_ROCK, radius > 20 ? 3 : 2);
      main.scaling.set(radius, height, radius * 0.85);
      main.position.set(x, -height * 0.12, z);
      const shoulder = createRock(this.scene, "shoulder", x - z, SEA_ROCK.scale(0.88));
      shoulder.scaling.set(radius * 0.8, height * 0.5, radius * 0.8);
      shoulder.position.set(x + radius * 0.8, -height * 0.08, z + radius * 0.4);
      const top = createRock(this.scene, "top", x * 2, MOSS);
      top.scaling.set(radius * 0.42, height * 0.07, radius * 0.4);
      top.position.set(x, height * 0.72, z);
      builder.add(main).add(shoulder).add(top);
    }
    builder.finish("seaStacks", this.material);
  }

  /** Islotes flotantes junto al pico principal. */
  private buildFloatingRocks(): void {
    const rocks: [number, number, number, number][] = [
      [-30, 104, 122, 9],
      [-58, 86, 96, 5],
      [78, 118, 92, 6.5],
      [-8, 150, 78, 4.5],
    ];
    rocks.forEach(([x, y, z, size], index) => {
      const body = createRock(this.scene, "floating", index + 11, DARK_STONE);
      body.scaling.set(size, size * 1.25, size);
      const lawn = createRock(this.scene, "lawn", index + 21, MOSS);
      lawn.scaling.set(size * 0.95, size * 0.3, size * 0.95);
      lawn.position.y = size * 0.62;
      const mesh = mergePainted(`floatingRock${index}`, [body, lawn]);
      mesh.material = this.material;
      mesh.position.set(x, y, z);
      this.floating.push({ mesh, height: y, phase: index * 1.7 });
    });
  }
}
