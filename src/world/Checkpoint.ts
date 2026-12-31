import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";

/** Punto de descanso: recupera vida y pociones, permite subir de nivel y reinicia a los enemigos. */
export class Checkpoint {
  private readonly flame: Mesh;
  private time = 0;

  constructor(
    scene: Scene,
    private readonly position: Vector3,
  ) {
    const stone = new StandardMaterial("checkpointStoneMat", scene);
    stone.diffuseColor = new Color3(0.36, 0.37, 0.4);
    stone.specularColor = new Color3(0.08, 0.08, 0.09);

    const bowl = MeshBuilder.CreateCylinder(
      "checkpointBowl",
      { diameterTop: 1, diameterBottom: 0.55, height: 0.7, tessellation: 10 },
      scene,
    );
    bowl.position.copyFrom(position).addInPlaceFromFloats(0, 0.35, 0);
    bowl.material = stone;
    bowl.receiveShadows = true;
    bowl.isPickable = false;

    // Más alto que el cuenco, para que nadie se suba encima.
    const collider = MeshBuilder.CreateCylinder(
      "checkpointCollider",
      { diameter: 1, height: 3, tessellation: 10 },
      scene,
    );
    collider.position.copyFrom(position).addInPlaceFromFloats(0, 1.5, 0);
    collider.isVisible = false;
    collider.isPickable = false;
    collider.checkCollisions = true;

    const fire = new StandardMaterial("checkpointFlameMat", scene);
    fire.emissiveColor = new Color3(1, 0.62, 0.22);
    fire.disableLighting = true;
    fire.fogEnabled = false;
    this.flame = MeshBuilder.CreatePolyhedron("checkpointFlame", { type: 1, size: 0.26 }, scene);
    this.flame.position.copyFrom(position).addInPlaceFromFloats(0, 1.05, 0);
    this.flame.material = fire;
    this.flame.isPickable = false;
  }

  public update(dt: number): void {
    this.time += dt;
    this.flame.rotation.y = this.time * 1.4;
    this.flame.scaling.y = 1.35 + Math.sin(this.time * 5) * 0.15;
  }

  public isInReach(point: Vector3): boolean {
    return Vector3.Distance(point, this.position) <= GameConfig.checkpoint.reach;
  }
}
