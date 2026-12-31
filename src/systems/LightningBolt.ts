import { Color3, Constants, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";

const SEGMENTS = 11;
/** Ramas que se separan del rayo, y tramos de cada una. */
const FORKS = 3;
const FORK_SEGMENTS = 3;
const SECONDS = 0.28;
const JITTER = 0.4;

/** Rayo quebrado entre dos puntos que cambia de forma mientras se apaga. */
export class LightningBolt {
  private readonly segments: Mesh[];
  private readonly material: StandardMaterial;
  private readonly from = Vector3.Zero();
  private readonly to = Vector3.Zero();
  private timeLeft = 0;

  constructor(scene: Scene) {
    this.material = new StandardMaterial("lightningBoltMat", scene);
    this.material.emissiveColor = new Color3(0.9, 0.95, 1);
    this.material.disableLighting = true;
    this.material.fogEnabled = false;
    this.material.alphaMode = Constants.ALPHA_ADD;
    this.material.alpha = 0.99;
    this.segments = Array.from({ length: SEGMENTS + FORKS * FORK_SEGMENTS }, (_, index) => {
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
    const joints = [this.from];
    for (let i = 0; i < SEGMENTS; i++) {
      const end = Vector3.Lerp(this.from, this.to, (i + 1) / SEGMENTS);
      if (i < SEGMENTS - 1) end.addInPlace(jitter(JITTER));
      this.place(i, joints[i], end, 0.05);
      joints.push(end);
    }
    const forward = this.to.subtract(this.from).scaleInPlace(0.7 / SEGMENTS);
    for (let fork = 0; fork < FORKS; fork++) {
      let start = joints[1 + Math.floor(Math.random() * (SEGMENTS - 2))];
      const drift = jitter(0.3).addInPlace(forward);
      for (let i = 0; i < FORK_SEGMENTS; i++) {
        const end = start.add(drift).addInPlace(jitter(0.12));
        this.place(SEGMENTS + fork * FORK_SEGMENTS + i, start, end, 0.028 - 0.007 * i);
        start = end;
      }
    }
  }

  private place(index: number, start: Vector3, end: Vector3, width: number): void {
    const segment = this.segments[index];
    segment.scaling.set(width, width, Vector3.Distance(start, end));
    segment.position.copyFrom(start).addInPlace(end).scaleInPlace(0.5);
    segment.lookAt(end);
  }
}

function jitter(amount: number): Vector3 {
  const random = (): number => (Math.random() - 0.5) * amount * 2;
  return new Vector3(random(), random(), random());
}
