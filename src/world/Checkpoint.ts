import { Color3, Constants, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { CollisionWorld } from "./CollisionWorld";
import type { CheckpointSite } from "./island/IslandLayout";
import { createRock, mergePainted, paint } from "./island/MeshPainter";

/** Materiales compartidos por todas las hogueras. */
export interface CheckpointMaterials {
  stone: StandardMaterial;
  glow: StandardMaterial;
  beam: StandardMaterial;
}

export function createCheckpointMaterials(
  scene: Scene,
  stone: StandardMaterial,
  glow: StandardMaterial,
): CheckpointMaterials {
  const beam = new StandardMaterial("checkpointBeamMat", scene);
  beam.emissiveColor = new Color3(0.25, 0.75, 0.85);
  beam.disableLighting = true;
  beam.backFaceCulling = false;
  beam.alpha = 0.2;
  beam.alphaMode = Constants.ALPHA_ADD;
  return { stone, glow, beam };
}

/**
 * Punto de descanso: recupera vida y pociones, permite subir de nivel y reinicia a los enemigos.
 * Una llama de energía entre piedras antiguas, con una columna de luz que se ve de lejos.
 */
export class Checkpoint {
  public readonly id: string;
  public readonly name: string;
  /** Donde aparece el jugador. */
  public readonly spawnPoint: Vector3;
  private readonly position: Vector3;
  private readonly flame: Mesh;
  private time = 0;

  constructor(
    scene: Scene,
    { id, name, x, z }: CheckpointSite,
    collision: CollisionWorld,
    getHeight: (x: number, z: number) => number,
    { stone, glow, beam }: CheckpointMaterials,
  ) {
    this.id = id;
    this.name = name;
    this.position = new Vector3(x, getHeight(x, z), z);
    this.spawnPoint = new Vector3(x, getHeight(x, z - 1.8), z - 1.8);
    this.time = x;

    const bowl = MeshBuilder.CreateCylinder(
      "bowl",
      { diameterTop: 1.3, diameterBottom: 0.7, height: 0.75, tessellation: 9 },
      scene,
    );
    bowl.position.copyFrom(this.position).addInPlaceFromFloats(0, 0.3, 0);
    const parts = [paint(bowl, new Color3(0.5, 0.48, 0.54), 0.3)];
    collision.addCylinder(x, z, 0.6, this.position.y - 1, this.position.y + 2);
    // Piedras alrededor, con el lado del jugador despejado.
    for (let i = 0; i < 7; i++) {
      const angle = -Math.PI / 2 + ((i + 1) / 8) * Math.PI * 2;
      const px = x + Math.cos(angle) * 3;
      const pz = z + Math.sin(angle) * 3;
      const height = 0.8 + (i % 3) * 0.55;
      const rock = createRock(scene, "standingStone", i * 3 + x, new Color3(0.66, 0.62, 0.62), 1);
      rock.scaling.set(0.42, height, 0.36);
      rock.position.set(px, getHeight(px, pz) + height * 0.4, pz);
      parts.push(rock);
      collision.addCylinder(px, pz, 0.35, this.position.y - 1, this.position.y + height);
    }
    const base = mergePainted(`checkpoint_${id}`, parts);
    base.material = stone;
    base.receiveShadows = true;
    base.freezeWorldMatrix();

    this.flame = MeshBuilder.CreatePolyhedron(`checkpointFlame_${id}`, { type: 1, size: 0.32 }, scene);
    paint(this.flame, new Color3(0.45, 1, 0.95), 0);
    this.flame.position.copyFrom(this.position).addInPlaceFromFloats(0, 1.25, 0);
    this.flame.material = glow;
    this.flame.isPickable = false;

    const column = MeshBuilder.CreateCylinder(
      `checkpointBeam_${id}`,
      { height: 26, diameterBottom: 0.7, diameterTop: 0.05, tessellation: 8, cap: Mesh.NO_CAP },
      scene,
    );
    column.position.copyFrom(this.position).addInPlaceFromFloats(0, 14, 0);
    column.material = beam;
    column.isPickable = false;
    column.freezeWorldMatrix();
  }

  public update(dt: number): void {
    this.time += dt;
    this.flame.rotation.y = this.time * 1.2;
    this.flame.scaling.y = 1.5 + Math.sin(this.time * 3) * 0.2;
  }

  public isInReach(point: Vector3): boolean {
    return Vector3.Distance(point, this.position) <= GameConfig.checkpoint.reach;
  }
}
