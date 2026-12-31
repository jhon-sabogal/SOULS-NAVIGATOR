import { Color3, Mesh, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { Checkpoint, createCheckpointMaterials } from "./Checkpoint";
import { CollisionWorld } from "./CollisionWorld";
import type { Atmosphere } from "./environment/Atmosphere";
import { Fires } from "./environment/Fires";
import { MetalPlugin } from "./environment/MetalPlugin";
import { createNoiseTexture } from "./environment/NoiseTexture";
import { SurfacePlugin } from "./environment/SurfacePlugin";
import { WindPlugin } from "./environment/WindPlugin";
import { Bronzework } from "./island/Bronzework";
import { HeightMap } from "./island/HeightMap";
import { CHECKPOINT_SITES } from "./island/IslandLayout";
import { createPaintedMaterial } from "./island/MeshPainter";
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
  /** Dónde arde cada llama. */
  public readonly flames: readonly Vector3[];
  private readonly water: Water;
  private readonly vegetation: Vegetation;
  private readonly structures: Structures;
  private readonly fires: Fires;
  private readonly surfaces: readonly SurfacePlugin[];
  private vegetationReach = 1;

  constructor(scene: Scene, noise: ReturnType<typeof createNoiseTexture>) {
    const ground = createPaintedMaterial("groundMat", scene);
    const stone = createPaintedMaterial("stoneMat", scene);
    const foliage = createPaintedMaterial("foliageMat", scene);
    new WindPlugin(foliage);
    this.surfaces = [new SurfacePlugin(ground, noise, "terrain"), new SurfacePlugin(stone, noise, "stone")];
    const glow = new StandardMaterial("worldGlowMat", scene);
    glow.emissiveColor = Color3.White();
    glow.disableLighting = true;

    buildTerrainMeshes(scene, this.heights, ground);
    this.water = new Water(scene, this.heights, noise);
    this.structures = new Structures(scene, this.heights, this.collision, stone, ground, glow);
    this.vegetation = new Vegetation(scene, this.heights, this.collision, { foliage, rock: stone });

    const checkpointMaterials = createCheckpointMaterials(scene, stone);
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

    const bronze = createPaintedMaterial("bronzeMat", scene);
    bronze.specularColor = new Color3(0.3, 0.27, 0.2);
    bronze.specularPower = 28;
    new MetalPlugin(bronze, { isAncient: true });
    // Después de la vegetación: los faroles buscan un hueco entre los árboles.
    const bronzework = new Bronzework(scene, this.heights, this.collision, { bronze, stone });
    const burning = [...this.checkpoints.map(({ fire }) => fire), ...bronzework.fires];
    this.flames = burning.map(({ position }) => position);
    this.fires = new Fires(scene, noise, [...burning, ...this.structures.crystals]);
    this.shadowCasters = [...this.structures.shadowCasters, ...this.vegetation.shadowCasters, ...bronzework.meshes];
  }

  /** `reach` acorta la distancia a la que se ve la vegetación. */
  public setQuality(reach: number, hasSurfaceDetail: boolean, hasFireLight: boolean): void {
    this.vegetationReach = reach;
    for (const surface of this.surfaces) surface.setDetailed(hasSurfaceDetail);
    this.fires.setLit(hasFireLight);
  }

  public update(dt: number, viewer: Vector3, { time, mood, towardsSun }: Atmosphere): void {
    this.water.update(time, mood, towardsSun);
    this.structures.update(dt);
    this.vegetation.update(viewer, this.vegetationReach);
    this.fires.update(dt, time, viewer, mood.fogDensity);
    for (const checkpoint of this.checkpoints) checkpoint.update(viewer);
  }

  /** Punto de descanso guardado o, si no existe, el de inicio. */
  public getCheckpoint(id: string | null): Checkpoint {
    return this.checkpoints.find((checkpoint) => checkpoint.id === id) ?? this.checkpoints[0];
  }
}
