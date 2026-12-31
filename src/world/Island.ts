import { Color3, Mesh, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { Checkpoint, createCheckpointMaterials } from "./Checkpoint";
import { CollisionWorld } from "./CollisionWorld";
import { HeightMap } from "./island/HeightMap";
import { CHECKPOINT_SITES } from "./island/IslandLayout";
import { createWorldMaterial } from "./island/MeshPainter";
import { Structures } from "./island/Structures";
import { buildTerrainMeshes } from "./island/TerrainMesh";
import { Vegetation } from "./island/Vegetation";
import { Water } from "./island/Water";

/** Isla principal: terreno, mar, vegetación, ruinas y puntos de descanso, con su física. */
export class Island {
  public readonly heights = new HeightMap();
  public readonly collision = new CollisionWorld(this.heights);
  public readonly checkpoints: readonly Checkpoint[];
  /** Mallas inmóviles que proyectan sombra cuando el jugador está cerca. */
  public readonly shadowCasters: readonly Mesh[];
  private readonly water: Water;
  private readonly vegetation: Vegetation;
  private readonly structures: Structures;

  constructor(scene: Scene) {
    const material = createWorldMaterial(scene);
    const glow = new StandardMaterial("worldGlowMat", scene);
    glow.emissiveColor = Color3.White();
    glow.disableLighting = true;

    buildTerrainMeshes(scene, this.heights, material);
    this.water = new Water(scene, this.heights);
    this.structures = new Structures(scene, this.heights, this.collision, material, glow);
    this.vegetation = new Vegetation(scene, this.heights, this.collision, material);

    const checkpointMaterials = createCheckpointMaterials(scene, material, glow);
    this.checkpoints = CHECKPOINT_SITES.map(
      (site) =>
        new Checkpoint(
          scene,
          site,
          this.collision,
          (x, z) => this.heights.getHeight(x, z),
          checkpointMaterials,
        ),
    );
    this.shadowCasters = [...this.structures.shadowCasters, ...this.vegetation.shadowCasters];
  }

  public update(dt: number, viewer: Vector3): void {
    this.water.update(dt);
    this.structures.update(dt);
    this.vegetation.update(viewer);
    for (const checkpoint of this.checkpoints) checkpoint.update(dt);
  }

  /** Punto de descanso guardado o, si no existe, el de inicio. */
  public getCheckpoint(id: string | null): Checkpoint {
    return this.checkpoints.find((checkpoint) => checkpoint.id === id) ?? this.checkpoints[0];
  }
}
