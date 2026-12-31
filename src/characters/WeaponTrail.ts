import { type Color3, Constants, Mesh, type Scene, type StandardMaterial, type TransformNode, Vector3, VertexBuffer, VertexData } from "@babylonjs/core";
import { createLightMaterial } from "./Materials";

const SAMPLES = 22;
const LIFE_SECONDS = 0.17;

/** Lo que deja la estela: un tramo de un hueso, a lo largo de uno de sus ejes. */
export interface TrailSource {
  node: TransformNode;
  /** Principio y final de la hoja, en metros. */
  from: number;
  to: number;
  /** +Z si se omite, como las armas. */
  axis?: Vector3;
}

interface Sample {
  base: Vector3;
  tip: Vector3;
  age: number;
}

/** Estela que deja la hoja al golpear: dibuja la trayectoria del ataque. */
export class WeaponTrail {
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private readonly positions = new Float32Array(SAMPLES * 6);
  private readonly colors = new Float32Array(SAMPLES * 8);
  private samples: Sample[] = [];

  constructor(
    name: string,
    scene: Scene,
    /** Se puede cambiar cuando no está dibujando. */
    public source: TrailSource | null = null,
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

  public get isVisible(): boolean {
    return this.samples.length > 0;
  }

  /** Una estela oscura tapa lo que tiene detrás en vez de sumar luz. */
  public set isDark(isDark: boolean) {
    this.material.alphaMode = isDark ? Constants.ALPHA_COMBINE : Constants.ALPHA_ADD;
  }

  /** `color` es null si la hoja no está cortando. */
  public update(dt: number, color: Color3 | null): void {
    for (const sample of this.samples) sample.age += dt;
    this.samples = this.samples.filter(({ age }) => age < LIFE_SECONDS).slice(0, SAMPLES - 1);
    if (color && this.source) {
      this.material.emissiveColor.copyFrom(color);
      const { node, from, to, axis = Vector3.LeftHandedForwardReadOnly } = this.source;
      const matrix = node.computeWorldMatrix(true);
      this.samples.unshift({
        base: Vector3.TransformCoordinates(axis.scale(from + (to - from) * 0.35), matrix),
        tip: Vector3.TransformCoordinates(axis.scale(to), matrix),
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
