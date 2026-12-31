import { Color3, type Mesh, MeshBuilder, type Scene, type StandardMaterial, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { createBeam, createBeamMaterial } from "./Beam";
import type { CollisionWorld } from "./CollisionWorld";
import type { Fire } from "./environment/Fires";
import type { CheckpointSite } from "./island/IslandLayout";
import { createRock, mergePainted, paint } from "./island/MeshPainter";

/** Materiales compartidos por todas las hogueras. */
export interface CheckpointMaterials {
  stone: StandardMaterial;
  beam: StandardMaterial;
}

export function createCheckpointMaterials(scene: Scene, stone: StandardMaterial): CheckpointMaterials {
  return { stone, beam: createBeamMaterial("checkpointBeamMat", scene, new Color3(0.22, 0.78, 0.82), 0.2) };
}

const FLAME_COLOR = new Color3(0.22, 0.95, 0.84);
/** Se aparece a un lado del fuego: al avanzar se pasa entre él y las piedras sin tropezar. */
const SPAWN_OFFSET = { x: 1.1, z: -1.5 };
/** De lejos el haz sirve de guía; a menos de estos metros estorba y se apaga. */
const BEAM_FADE = { from: 3, to: 14 };

/**
 * Punto de descanso: recupera vida y pociones, permite subir de nivel y reinicia a los enemigos.
 * Una llama de energía entre piedras antiguas, con una columna de luz que se ve de lejos.
 */
export class Checkpoint {
  public readonly id: string;
  public readonly name: string;
  /** Donde aparece el jugador. */
  public readonly spawnPoint: Vector3;
  public readonly fire: Fire;
  private readonly position: Vector3;
  private readonly beam: Mesh;

  constructor(
    scene: Scene,
    { id, name, x, z }: CheckpointSite,
    collision: CollisionWorld,
    getHeight: (x: number, z: number) => number,
    { stone, beam }: CheckpointMaterials,
  ) {
    this.id = id;
    this.name = name;
    this.position = new Vector3(x, getHeight(x, z), z);
    const spawn = { x: x + SPAWN_OFFSET.x, z: z + SPAWN_OFFSET.z };
    this.spawnPoint = new Vector3(spawn.x, getHeight(spawn.x, spawn.z), spawn.z);
    this.fire = {
      position: this.position.add(new Vector3(0, 0.6, 0)),
      color: FLAME_COLOR,
      size: 1.5,
      ground: this.position.y,
    };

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

    // Nace por encima de la llama, para no taparla.
    this.beam = createBeam(`checkpointBeam_${id}`, scene, { height: 25, bottom: 0.5, top: 0.05 }, beam);
    this.beam.position.copyFrom(this.position).addInPlaceFromFloats(0, 1.6, 0);
    this.beam.freezeWorldMatrix();
  }

  public update(viewer: Vector3): void {
    const distance = Vector3.Distance(viewer, this.position);
    this.beam.visibility = Math.min(1, Math.max(0, (distance - BEAM_FADE.from) / (BEAM_FADE.to - BEAM_FADE.from)));
  }

  public isInReach(point: Vector3): boolean {
    return Vector3.Distance(point, this.position) <= GameConfig.checkpoint.reach;
  }
}
