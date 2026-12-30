import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { PlayerMovement, type MovementInput } from "./PlayerMovement";

/**
 * Jugador: colisionador invisible con origen en los pies y un modelo provisional que rota sobre él.
 */
export class Player {
  public readonly movement: PlayerMovement;
  private readonly collider: Mesh;

  constructor(scene: Scene, shadowGenerator: ShadowGenerator, spawnPoint: Vector3) {
    const { height, radius } = GameConfig.player;

    this.collider = new Mesh("playerCollider", scene);
    this.collider.position.copyFrom(spawnPoint);
    this.collider.ellipsoid = new Vector3(radius, height / 2, radius);
    this.collider.ellipsoidOffset = new Vector3(0, height / 2, 0);

    const model = this.createPlaceholderModel(scene, shadowGenerator);
    this.movement = new PlayerMovement(this.collider, model, spawnPoint);
  }

  /** Posición de los pies. */
  public get position(): Vector3 {
    return this.collider.position;
  }

  public update(dt: number, input: MovementInput): void {
    this.movement.update(dt, input);
  }

  private createPlaceholderModel(scene: Scene, shadowGenerator: ShadowGenerator): TransformNode {
    const { height, radius } = GameConfig.player;
    const model = new TransformNode("playerModel", scene);
    model.parent = this.collider;

    const bodyMaterial = new StandardMaterial("playerBodyMat", scene);
    bodyMaterial.diffuseColor = new Color3(0.27, 0.45, 0.62);
    bodyMaterial.specularColor = new Color3(0.15, 0.15, 0.18);

    const visorMaterial = new StandardMaterial("playerVisorMat", scene);
    visorMaterial.diffuseColor = new Color3(0.95, 0.8, 0.45);
    visorMaterial.emissiveColor = new Color3(0.35, 0.27, 0.1);

    const body = MeshBuilder.CreateCapsule("playerBody", { height, radius, tessellation: 16 }, scene);
    body.position.y = height / 2;
    body.material = bodyMaterial;

    // El visor marca hacia dónde mira el personaje (+Z local).
    const visor = MeshBuilder.CreateBox(
      "playerVisor",
      { width: radius * 1.2, height: 0.16, depth: 0.25 },
      scene,
    );
    visor.position.set(0, height * 0.82, radius * 0.85);
    visor.material = visorMaterial;

    for (const mesh of [body, visor]) {
      mesh.parent = model;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      shadowGenerator.addShadowCaster(mesh, false);
    }
    return model;
  }
}
