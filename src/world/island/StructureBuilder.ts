import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { CollisionWorld } from "../CollisionWorld";
import type { HeightMap } from "./HeightMap";
import { createLimb, createRock, mergePainted, paint } from "./MeshPainter";
import { createRandom } from "./Noise";

export const STONE = new Color3(0.74, 0.7, 0.66);
export const DARK_STONE = new Color3(0.5, 0.47, 0.52);
export const MOSS = new Color3(0.42, 0.62, 0.3);
export const WOOD = new Color3(0.5, 0.35, 0.24);

interface BlockOptions {
  yaw?: number;
  /** Inclinación solo visual, para piezas caídas. */
  tilt?: number;
  color?: Color3;
  /** false para adornos que se pueden atravesar. */
  solid?: boolean;
}

/**
 * Construye una estructura con piezas sencillas en coordenadas locales (+Z hacia delante) y crea a
 * la vez su colisión. Al terminar, todas las piezas quedan en una sola malla.
 */
export class StructureBuilder {
  private readonly parts: Mesh[] = [];
  private readonly random: () => number;
  private readonly sin: number;
  private readonly cos: number;

  constructor(
    private readonly scene: Scene,
    private readonly collision: CollisionWorld,
    private readonly heights: HeightMap,
    private readonly origin: { x: number; y: number; z: number; yaw?: number },
  ) {
    const { x, z, yaw = 0 } = origin;
    this.sin = Math.sin(yaw);
    this.cos = Math.cos(yaw);
    this.random = createRandom(Math.abs(Math.round(x * 31 + z * 17)) + 7);
  }

  /** Bloque apoyado en `y` (altura local de su base). */
  public block(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    { yaw = 0, tilt = 0, color = STONE, solid = true }: BlockOptions = {},
  ): this {
    const mesh = MeshBuilder.CreateBox("block", { width, height, depth }, this.scene);
    const world = this.toWorld(x, z);
    const worldYaw = (this.origin.yaw ?? 0) + yaw;
    mesh.position.set(world.x, this.origin.y + y + height / 2, world.z);
    mesh.rotation.set(tilt, worldYaw, 0);
    this.parts.push(paint(mesh, this.vary(color), 0.28));
    if (solid) {
      const bottom = this.origin.y + y;
      this.collision.addBox({ ...world, width, depth, bottom, top: bottom + height, yaw: worldYaw });
    }
    return this;
  }

  /** Columna con basa y capitel; `intact` es la fracción que sigue en pie. */
  public column(x: number, y: number, z: number, radius: number, height: number, intact = 1, color = STONE): this {
    const world = this.toWorld(x, z);
    const base = this.origin.y + y;
    const shaftHeight = height * intact;
    const add = (mesh: Mesh, meshY: number, color: Color3): void => {
      mesh.position.set(world.x, base + meshY, world.z);
      this.parts.push(paint(mesh, this.vary(color), 0.3));
    };
    const shaft = MeshBuilder.CreateCylinder(
      "shaft",
      { height: shaftHeight, diameterBottom: radius * 2, diameterTop: radius * 1.7, tessellation: 9 },
      this.scene,
    );
    shaft.convertToFlatShadedMesh();
    add(shaft, shaftHeight / 2, color);
    const foot = MeshBuilder.CreateBox("foot", { width: radius * 2.7, depth: radius * 2.7, height: radius * 0.7 }, this.scene);
    foot.rotation.y = this.origin.yaw ?? 0;
    add(foot, radius * 0.35, color === STONE ? DARK_STONE : color.scale(0.86));
    if (intact >= 1) {
      const capital = MeshBuilder.CreateBox("capital", { width: radius * 2.7, depth: radius * 2.7, height: radius * 0.8 }, this.scene);
      capital.rotation.y = this.origin.yaw ?? 0;
      add(capital, height + radius * 0.4, color);
    } else {
      // Remate roto e irregular, con musgo.
      const stump = createRock(this.scene, "stump", x + z, MOSS, 1);
      stump.scaling.set(radius * 0.95, radius * 0.45, radius * 0.95);
      add(stump, shaftHeight, MOSS);
    }
    this.collision.addCylinder(world.x, world.z, radius * 1.2, base - 1, base + shaftHeight);
    return this;
  }

  /** Tejado a cuatro aguas apoyado en `y`; `ridge` es lo que mide la parte llana de arriba respecto a la base. */
  public roof(x: number, y: number, z: number, width: number, height: number, depth: number, ridge: number, color: Color3, yaw = 0): this {
    const mesh = MeshBuilder.CreateCylinder("roof", { height, diameterBottom: Math.SQRT2, diameterTop: Math.SQRT2 * ridge, tessellation: 4 }, this.scene);
    mesh.rotation.y = Math.PI / 4;
    mesh.bakeCurrentTransformIntoVertices();
    mesh.convertToFlatShadedMesh();
    mesh.scaling.set(width, 1, depth);
    return this.decorate(mesh, x, y + height / 2, z, color, yaw);
  }

  /** Media esfera apoyada en `y`; `rise` es su altura respecto al radio. */
  public dome(x: number, y: number, z: number, radius: number, rise: number, color: Color3): this {
    const mesh = MeshBuilder.CreateSphere("dome", { diameter: 2, segments: 5, slice: 0.5 }, this.scene);
    mesh.convertToFlatShadedMesh();
    mesh.scaling.set(radius, radius * rise, radius);
    return this.decorate(mesh, x, y, z, color);
  }

  /** Tambor macizo apoyado en `y`. */
  public drum(x: number, y: number, z: number, radius: number, height: number, sides: number, color: Color3): this {
    const mesh = MeshBuilder.CreateCylinder("drum", { height, diameter: radius * 2, tessellation: sides }, this.scene);
    mesh.convertToFlatShadedMesh();
    return this.decorate(mesh, x, y + height / 2, z, color);
  }

  /** Coloca una pieza que se puede atravesar; `y` es la altura de su origen. */
  private decorate(mesh: Mesh, x: number, y: number, z: number, color: Color3, yaw = 0): this {
    const world = this.toWorld(x, z);
    mesh.position.set(world.x, this.origin.y + y, world.z);
    mesh.rotation.y = (this.origin.yaw ?? 0) + yaw;
    this.parts.push(paint(mesh, this.vary(color), 0.28));
    return this;
  }

  /** Escalera que sube hacia +Z desde `z`, con peldaños que se pueden pisar. */
  public stairs(x: number, y: number, z: number, width: number, steps: number, rise = 0.3, run = 0.55): this {
    for (let i = 0; i < steps; i++) {
      // Cada peldaño llega hasta la base para no dejar huecos por los lados.
      this.block(x, y - 0.6, z + (i + 0.5) * run, width, 0.6 + (i + 1) * rise, run, {
        color: i % 2 ? STONE : STONE.scale(0.93),
      });
    }
    return this;
  }

  /** Roca suelta apoyada en el terreno. */
  public rock(x: number, z: number, size: Vector3, options: { color?: Color3; solid?: boolean; y?: number; tilt?: number } = {}): this {
    const { color = DARK_STONE, solid = true, tilt = 0 } = options;
    const world = this.toWorld(x, z);
    const ground = this.heights.getHeight(world.x, world.z);
    const base = options.y === undefined ? ground : this.origin.y + options.y;
    const mesh = createRock(this.scene, "rock", x * 2.3 + z * 1.7 + size.y, this.vary(color));
    mesh.scaling.copyFrom(size);
    mesh.position.set(world.x, base + size.y * 0.35, world.z);
    mesh.rotation.set(tilt, x + z, 0);
    this.parts.push(mesh);
    if (solid) {
      this.collision.addCylinder(world.x, world.z, Math.max(size.x, size.z) * 0.85, base - 2, base + size.y * 0.95);
    }
    return this;
  }

  /** Raíz, rama o costilla: una cadena de tramos cónicos. */
  public limb(points: readonly [number, number, number, number][], color: Color3, tessellation = 7): this {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay, az, fromRadius] = points[i - 1];
      const [bx, by, bz, toRadius] = points[i];
      const a = this.toWorld(ax, az);
      const b = this.toWorld(bx, bz);
      this.parts.push(
        createLimb(
          this.scene,
          new Vector3(a.x, this.origin.y + ay, a.z),
          new Vector3(b.x, this.origin.y + by, b.z),
          fromRadius,
          toRadius,
          this.vary(color),
          tessellation,
        ),
      );
    }
    return this;
  }

  /** Obstáculo invisible, para piezas cuya forma no es una caja. */
  public blocker(x: number, z: number, radius: number, height: number): this {
    const world = this.toWorld(x, z);
    const ground = this.heights.getHeight(world.x, world.z);
    this.collision.addCylinder(world.x, world.z, radius, ground - 3, ground + height);
    return this;
  }

  /** Arco natural de roca a lo largo del eje X local. */
  public arch(radius: number, thickness: number, color: Color3, rise = 1): this {
    const pieces = 13;
    for (let i = 0; i <= pieces; i++) {
      const angle = (i / pieces) * Math.PI;
      const girth = thickness * (1 + 0.45 * Math.abs(Math.cos(angle)));
      const world = this.toWorld(Math.cos(angle) * radius, 0);
      const mesh = createRock(this.scene, "arch", i * 5 + radius, this.vary(color));
      mesh.scaling.set(girth * 1.25, girth, girth);
      mesh.position.set(world.x, this.origin.y + Math.sin(angle) * radius * rise, world.z);
      mesh.rotation.y = i * 1.3;
      this.parts.push(mesh);
    }
    return this.blocker(radius, 0, thickness * 1.25, radius * 0.5).blocker(-radius, 0, thickness * 1.25, radius * 0.5);
  }

  public add(mesh: Mesh): this {
    this.parts.push(mesh);
    return this;
  }

  public getGround(x: number, z: number): number {
    const world = this.toWorld(x, z);
    return this.heights.getHeight(world.x, world.z) - this.origin.y;
  }

  public finish(name: string, material: StandardMaterial): Mesh {
    const mesh = mergePainted(name, this.parts);
    mesh.material = material;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  public toWorld(x: number, z: number): { x: number; z: number } {
    return {
      x: this.origin.x + x * this.cos + z * this.sin,
      z: this.origin.z - x * this.sin + z * this.cos,
    };
  }

  /** Pequeñas diferencias de tono, para que los bloques no parezcan clonados. */
  private vary(color: Color3): Color3 {
    return color.scale(0.9 + this.random() * 0.18);
  }
}
