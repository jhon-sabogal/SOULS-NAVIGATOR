import { Color3, Constants, Mesh, type Scene, StandardMaterial, type TransformNode, Vector3, VertexBuffer, VertexData } from "@babylonjs/core";

const SAMPLES = 22;
const LIFE_SECONDS = 0.17;

interface Sample {
  base: Vector3;
  tip: Vector3;
  age: number;
}

/** Estela que deja la hoja al golpear: dibuja la trayectoria del ataque. */
export class SwordTrail {
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private readonly positions = new Float32Array(SAMPLES * 6);
  private readonly colors = new Float32Array(SAMPLES * 8);
  private samples: Sample[] = [];

  constructor(
    name: string,
    scene: Scene,
    private readonly sword: TransformNode,
    private readonly blade: { from: number; to: number },
  ) {
    const indices: number[] = [];
    for (let i = 0; i < SAMPLES - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.colors = this.colors;
    data.indices = indices;
    data.applyToMesh(this.mesh, true);
    this.mesh.isPickable = false;
    this.mesh.hasVertexAlpha = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.material = createLightMaterial(`${name}Mat`, scene);
    this.mesh.material = this.material;
    this.mesh.setEnabled(false);
  }

  public async prepare(): Promise<void> {
    await this.material.forceCompilationAsync(this.mesh);
  }

  /** `color` es null si la hoja no está cortando. */
  public update(dt: number, color: Color3 | null): void {
    for (const sample of this.samples) sample.age += dt;
    this.samples = this.samples.filter(({ age }) => age < LIFE_SECONDS).slice(0, SAMPLES - 1);
    if (color) {
      this.material.emissiveColor.copyFrom(color);
      const matrix = this.sword.computeWorldMatrix(true);
      this.samples.unshift({
        base: Vector3.TransformCoordinates(new Vector3(0, 0, this.blade.from + (this.blade.to - this.blade.from) * 0.35), matrix),
        tip: Vector3.TransformCoordinates(new Vector3(0, 0, this.blade.to), matrix),
        age: 0,
      });
    }
    this.mesh.setEnabled(this.samples.length > 1);
    if (this.samples.length < 2) return;
    for (let i = 0; i < SAMPLES; i++) {
      const { base, tip, age } = this.samples[Math.min(i, this.samples.length - 1)];
      this.positions.set([base.x, base.y, base.z, tip.x, tip.y, tip.z], i * 6);
      const alpha = (1 - age / LIFE_SECONDS) ** 1.4;
      this.colors.set([1, 1, 1, alpha * 0.04, 1, 1, 1, alpha * 0.75], i * 8);
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.colors);
  }

  public clear(): void {
    this.samples = [];
    this.mesh.setEnabled(false);
  }
}

/** Material que solo suma luz, visible por las dos caras. */
export function createLightMaterial(name: string, scene: Scene): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.fogEnabled = false;
  material.alphaMode = Constants.ALPHA_ADD;
  material.disableDepthWrite = true;
  return material;
}
