import { Color3, Mesh, MeshBuilder, type Scene, type StandardMaterial, Vector3 } from "@babylonjs/core";
import type { CollisionWorld } from "../CollisionWorld";
import type { Fire } from "../environment/Fires";
import type { HeightMap } from "./HeightMap";
import {
  BRIDGES,
  GATE_SITE,
  ISLET,
  isOnIslet,
  PIERS,
  getZone,
  getZoneAt,
  PATH_HALF_WIDTH,
  PATHS,
  projectOnPath,
  RIVER,
  type SectorId,
  SHRINE_SITE,
  type Site,
  TEMPLE_SITE,
  THRONE_SITE,
  ZONES,
} from "./IslandLayout";
import { mergePainted, paint } from "./MeshPainter";
import { createRandom } from "./Noise";
import { DARK_STONE } from "./StructureBuilder";

/** Color del fuego de cada región. */
const FIRE_COLORS: Record<SectorId, Color3> = {
  coast: new Color3(1, 0.7, 0.28),
  plains: new Color3(1, 0.7, 0.28),
  farm: new Color3(1, 0.62, 0.2),
  valley: new Color3(0.36, 1, 0.56),
  cloister: new Color3(0.74, 0.4, 1),
  swiftArena: new Color3(1, 0.64, 0.24),
  ruins: new Color3(0.34, 0.82, 1),
  colossusArena: new Color3(1, 0.45, 0.16),
  mountain: new Color3(0.5, 0.95, 1),
};

const BRONZE = new Color3(0.52, 0.38, 0.22);

/** Braseros, faroles y herrajes de bronce viejo, con los fuegos que aún arden en ellos. */
export class Bronzework {
  public readonly fires: Fire[] = [];
  public readonly meshes: Mesh[];
  private readonly bronze: Mesh[] = [];
  private readonly stone: Mesh[] = [];
  private readonly random = createRandom(4021);

  constructor(
    private readonly scene: Scene,
    private readonly heights: HeightMap,
    private readonly collision: CollisionWorld,
    materials: { bronze: StandardMaterial; stone: StandardMaterial },
  ) {
    this.furnishStructures();
    this.furnishArenas();
    this.lightBridges();
    this.lightPaths();
    this.meshes = [this.finish("bronzework", this.bronze, materials.bronze), this.finish("lanternPosts", this.stone, materials.stone)];
  }

  private furnishStructures(): void {
    // Puerta de la llanura: dos braseros reciben a quien llega de la playa.
    for (const side of [-1, 1]) {
      this.brazier(GATE_SITE, side * 5.6, null, -4.4, 1.35, "plains");
      this.band(GATE_SITE, side * 7.2, 3.4, 0, 3.8, 0.45);
      this.band(GATE_SITE, side * 7.2, 11.6, 0, 3.8, 0.45);
    }
    const farm = getCenter("farm");
    this.brazier(farm, 28, null, -2.2, 1.2, "farm");
    this.brazier(farm, 28, null, 8.6, 1.2, "farm");

    for (const side of [-1, 1]) {
      this.brazier(TEMPLE_SITE, side * 6.7, 1.2, -8.3, 1.3, "ruins");
      this.brazier(TEMPLE_SITE, side * 4.4, 1.2, 11.2, 1.05, "ruins");
      this.brazier(SHRINE_SITE, side * 5.3, null, -8.4, 1.25, "mountain");
    }
    // Herrajes del portón del templo.
    for (const y of [2.2, 4.4, 6.6]) this.plate(TEMPLE_SITE, 0, y, 13.08, 4.7, 0.34, 0.14);
    for (const x of [-2.2, 2.2]) this.plate(TEMPLE_SITE, x, 4.5, 13.1, 0.26, 6.5, 0.12);
  }

  private furnishArenas(): void {
    // Siempre por fuera del círculo de combate.
    const cloister = getCenter("cloister");
    for (const step of [1, 4, 7, 10, 14]) {
      const angle = (step / 16) * Math.PI * 2;
      this.brazier(cloister, Math.cos(angle) * 21.5, 0.12, Math.sin(angle) * 21.6, 1.6, "cloister");
    }
    const swift = { ...getCenter("swiftArena"), yaw: ISLET.yaw };
    for (const degrees of [66, 114, 306, 234]) {
      const angle = (degrees / 180) * Math.PI;
      this.brazier(swift, Math.cos(angle) * 21.7, 0.12, Math.sin(angle) * 21.7, 1.5, "swiftArena");
    }
    const colossus = getCenter("colossusArena");
    for (const degrees of [105, 165, 285, 345]) {
      const angle = (degrees / 180) * Math.PI;
      this.brazier(colossus, Math.cos(angle) * 29, 0, Math.sin(angle) * 29, 2.1, "colossusArena");
    }
    for (const side of [-1, 1]) {
      this.brazier(THRONE_SITE, side * 8.8, 0, 3, 2.5, "colossusArena");
      this.plate(THRONE_SITE, side * 5, 7.7, 0, 2.3, 0.35, 6.9);
    }
    this.plate(THRONE_SITE, 0, 17.4, -4, 9.9, 0.6, 2.4);
    this.plate(THRONE_SITE, 0, 5.1, 2.5, 8.2, 0.4, 0.4);
  }

  private lightBridges(): void {
    for (const { x, z, yaw, length } of BRIDGES) {
      const frame = { x, z, y: 0, yaw };
      for (const end of [-1, 1]) {
        const shore = this.toWorld(frame, 0, (end * length) / 2);
        const top = this.heights.getHeight(shore.x, shore.z) + 2.4;
        for (const side of [-1, 1]) this.lamp(frame, side * 3.1, top, (end * length) / 2, "plains");
      }
    }
    // Faroles sobre postes, a un lado y a otro de las pasarelas.
    for (const { start, end, deck, width } of PIERS) {
      const [dx, dz] = [end.x - start.x, end.z - start.z];
      const length = Math.hypot(dx, dz);
      const frame = { x: start.x, z: start.z, y: 0, yaw: Math.atan2(dx, dz) };
      for (let d = 5, side = 1; d < length - 1; d += 9.5, side = -side) {
        const x = side * (width / 2 + 0.15);
        this.plate(frame, x, deck - 1.6, d, 0.16, 3.3, 0.16);
        this.lamp(frame, x, deck + 1.7, d, "swiftArena", deck);
      }
    }
  }

  /** Un farol en cada recodo de los caminos: de noche o con niebla se sabe por dónde seguir. */
  private lightPaths(): void {
    const placed: { x: number; z: number }[] = [];
    let side = 1;
    for (const path of PATHS) {
      for (let i = 1; i < path.length; i++) {
        const [from, to] = [path[i - 1], path[i]];
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        for (const t of length > 34 ? [0.5, 1] : [1]) {
          const x = from.x + (to.x - from.x) * t;
          const z = from.z + (to.z - from.z) * t;
          // En el islote, los faroles buscan el borde de las losas.
          const reach = isOnIslet(x, z) ? PATH_HALF_WIDTH + 0.7 : PATH_HALF_WIDTH + 1.3;
          // Al lado del camino, en perpendicular; si un lado está ocupado, en el otro.
          const spot = [side, -side]
            .map((sign) => ({ x: x + ((to.z - from.z) / length) * reach * sign, z: z - ((to.x - from.x) / length) * reach * sign }))
            .find((candidate) => this.canStand(candidate, placed));
          if (!spot) continue;
          side = -side;
          placed.push(spot);
          this.lantern(spot.x, spot.z);
        }
      }
    }
  }

  private canStand({ x, z }: { x: number; z: number }, placed: readonly { x: number; z: number }[]): boolean {
    if (this.collision.isOccupied(x, z, 1.2) || this.heights.getSlope(x, z) > 0.6 || this.heights.getHeight(x, z) < 0.5) return false;
    if (projectOnPath(RIVER, x, z).distance < 9) return false;
    // Sin invadir otro camino ni las explanadas.
    if (PATHS.some((path) => projectOnPath(path, x, z).distance < PATH_HALF_WIDTH + 0.6)) return false;
    if (ZONES.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius + 3)) return false;
    if (this.fires.some(({ position }) => Math.hypot(position.x - x, position.z - z) < 14)) return false;
    return placed.every((other) => Math.hypot(other.x - x, other.z - z) > 18);
  }

  private lantern(x: number, z: number): void {
    const frame = { x, z, y: this.heights.getHeight(x, z), yaw: this.random() * Math.PI };
    const add = (y: number, width: number, height: number): void => {
      const mesh = MeshBuilder.CreateBox("post", { width, depth: width, height }, this.scene);
      this.stone.push(this.place(mesh, frame, 0, y + height / 2, 0, DARK_STONE.scale(0.92 + this.random() * 0.16), 0));
    };
    add(-0.6, 0.8, 0.95);
    add(0.3, 0.4, 1.55);
    this.collision.addCylinder(x, z, 0.45, frame.y - 1, frame.y + 2.6);
    this.lamp(frame, 0, 1.85, 0, getZoneAt(x, z).id, frame.y);
  }

  /** Jaula de bronce con su tejadillo y una llama dentro. */
  private lamp(frame: Site, x: number, y: number, z: number, region: SectorId, ground?: number): void {
    this.plate(frame, x, y, z, 0.62, 0.08, 0.62);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.plate(frame, x + dx * 0.24, y + 0.08, z + dz * 0.24, 0.05, 0.62, 0.05);
    const roof = MeshBuilder.CreateCylinder("roof", { height: 0.34, diameterBottom: 1.02, diameterTop: 0.1, tessellation: 4 }, this.scene);
    roof.rotation.y = Math.PI / 4;
    roof.bakeCurrentTransformIntoVertices();
    this.bronze.push(this.place(roof, frame, x, y + 0.86, z, BRONZE));
    this.light(frame, x, y + 0.1, z, 0.46, region, ground);
  }

  /** Cuenco sobre un pie; `y` = null lo apoya en el terreno. */
  private brazier(frame: Site, x: number, y: number | null, z: number, size: number, region: SectorId): void {
    const world = this.toWorld(frame, x, z);
    const base = y ?? this.heights.getHeight(world.x, world.z) - frame.y;
    const add = (from: number, height: number, bottom: number, top: number, sides = 8): void => {
      const mesh = MeshBuilder.CreateCylinder(
        "brazier",
        { height: height * size, diameterBottom: bottom * size, diameterTop: top * size, tessellation: sides },
        this.scene,
      );
      this.bronze.push(this.place(mesh, frame, x, base + (from + height / 2) * size, z, BRONZE));
    };
    add(-0.2, 0.3, 0.78, 0.62);
    add(0.1, 0.12, 0.5, 0.2);
    add(0.2, 0.55, 0.16, 0.13);
    add(0.55, 0.1, 0.26, 0.26);
    add(0.74, 0.14, 0.16, 0.5);
    add(0.88, 0.22, 0.5, 0.96);
    add(1.1, 0.08, 1.06, 1.06);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const spike = MeshBuilder.CreateCylinder("spike", { height: 0.26 * size, diameterBottom: 0.1 * size, diameterTop: 0, tessellation: 4 }, this.scene);
      this.bronze.push(
        this.place(spike, frame, x + Math.cos(angle) * 0.48 * size, base + 1.28 * size, z + Math.sin(angle) * 0.48 * size, BRONZE),
      );
    }
    this.collision.addCylinder(world.x, world.z, 0.5 * size, frame.y + base - 1, frame.y + base + 1.4 * size);
    this.light(frame, x, base + 1.12 * size, z, size, region, frame.y + base);
  }

  /** Aro alrededor de un pilar cuadrado. */
  private band(frame: Site, x: number, y: number, z: number, width: number, height: number): void {
    this.plate(frame, x, y, z, width, height, width);
  }

  private plate(frame: Site, x: number, y: number, z: number, width: number, height: number, depth: number): void {
    const mesh = MeshBuilder.CreateBox("plate", { width, height, depth }, this.scene);
    this.bronze.push(this.place(mesh, frame, x, y + height / 2, z, BRONZE));
  }

  private light(frame: Site, x: number, y: number, z: number, size: number, region: SectorId, ground?: number): void {
    const world = this.toWorld(frame, x, z);
    this.fires.push({ position: new Vector3(world.x, frame.y + y, world.z), color: FIRE_COLORS[region], size, ground });
  }

  private place(mesh: Mesh, frame: Site, x: number, y: number, z: number, color: Color3, polish = 0.8): Mesh {
    const world = this.toWorld(frame, x, z);
    mesh.convertToFlatShadedMesh();
    paint(mesh, color.scale(0.9 + this.random() * 0.2), 0.3, [polish, polish]);
    mesh.position.set(world.x, frame.y + y, world.z);
    mesh.rotation.y += frame.yaw;
    return mesh;
  }

  private toWorld({ x: originX, z: originZ, yaw }: Site, x: number, z: number): { x: number; z: number } {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    return { x: originX + x * cos + z * sin, z: originZ - x * sin + z * cos };
  }

  private finish(name: string, parts: Mesh[], material: StandardMaterial): Mesh {
    const mesh = mergePainted(name, parts);
    mesh.material = material;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    return mesh;
  }
}

/** Centro de una explanada, sin girar. */
function getCenter(id: SectorId): Site {
  const { x, z, height } = getZone(id);
  return { x, y: height, z, yaw: 0 };
}
