import { Color3, Constants, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";

const SEGMENTS = 9;
const SECONDS = 0.28;
const JITTER = 0.32;

/** Rayo quebrado entre dos puntos que cambia de forma mientras se apaga. */
export class LightningBolt {
  private readonly segments: Mesh[];
  private readonly material: StandardMaterial;
  private readonly from = Vector3.Zero();
  private readonly to = Vector3.Zero();
  private timeLeft = 0;

  constructor(scene: Scene) {
    this.material = new StandardMaterial("lightningBoltMat", scene);
    this.material.emissiveColor = new Color3(0.75, 0.7, 1);
    this.material.disableLighting = true;
    this.material.fogEnabled = false;
    this.material.alphaMode = Constants.ALPHA_ADD;
    this.material.alpha = 0.99;
    this.segments = Array.from({ length: SEGMENTS }, (_, index) => {
      const mesh = MeshBuilder.CreateBox(`lightningBolt${index}`, { size: 1 }, scene);
      mesh.material = this.material;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      return mesh;
    });
  }

  public async prepare(): Promise<void> {
    await this.material.forceCompilationAsync(this.segments[0]);
  }

  public play(from: Vector3, to: Vector3): void {
    this.from.copyFrom(from);
    this.to.copyFrom(to);
    this.timeLeft = SECONDS;
    for (const segment of this.segments) segment.setEnabled(true);
    this.reshape();
  }

  public update(dt: number): void {
    if (this.timeLeft <= 0) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      for (const segment of this.segments) segment.setEnabled(false);
      return;
    }
    this.material.alpha = (this.timeLeft / SECONDS) * 0.99;
    this.reshape();
  }

  public dispose(): void {
    for (const segment of this.segments) segment.dispose();
    this.material.dispose();
  }

  private reshape(): void {
    let start = this.from;
    this.segments.forEach((segment, index) => {
      const end = Vector3.Lerp(this.from, this.to, (index + 1) / SEGMENTS);
      if (index < SEGMENTS - 1) {
        end.addInPlaceFromFloats(
          (Math.random() - 0.5) * JITTER * 2,
          (Math.random() - 0.5) * JITTER * 2,
          (Math.random() - 0.5) * JITTER * 2,
        );
      }
      segment.scaling.set(0.05, 0.05, Vector3.Distance(start, end));
      segment.position.copyFrom(start).addInPlace(end).scaleInPlace(0.5);
      segment.lookAt(end);
      start = end;
    });
  }
}
