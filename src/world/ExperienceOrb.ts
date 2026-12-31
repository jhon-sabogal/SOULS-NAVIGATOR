import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial } from "@babylonjs/core";
import type { Position } from "@/types";

/** Marca en el suelo dónde quedó la experiencia perdida al morir. */
export class ExperienceOrb {
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private time = 0;

  constructor(scene: Scene) {
    this.material = new StandardMaterial("experienceOrbMat", scene);
    this.material.emissiveColor = new Color3(0.45, 1, 0.6);
    this.material.disableLighting = true;
    this.material.fogEnabled = false;
    this.mesh = MeshBuilder.CreateSphere("experienceOrb", { diameter: 0.45, segments: 10 }, scene);
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.setEnabled(false);
  }

  public async prepare(): Promise<void> {
    await this.material.forceCompilationAsync(this.mesh);
  }

  /** `position` es null cuando no hay nada que recuperar. */
  public update(dt: number, position: Position | null): void {
    this.mesh.setEnabled(position !== null);
    if (!position) return;
    this.time += dt;
    this.mesh.position.set(position.x, position.y + 0.8 + Math.sin(this.time * 2) * 0.12, position.z);
    this.mesh.scaling.setAll(1 + Math.sin(this.time * 5) * 0.08);
  }
}
