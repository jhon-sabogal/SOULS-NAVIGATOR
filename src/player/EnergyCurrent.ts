import { type Color3, Constants, Mesh, type Scene, type StandardMaterial, type TransformNode, VertexBuffer, VertexData } from "@babylonjs/core";
import type { Point } from "@/characters/ArmorKit";
import { createLightMaterial } from "@/characters/Materials";

const COLUMNS = 20;

export interface CurrentShape {
  /** Punto del arma en metros, de 0 (mano) a 1 (punta). */
  path: (t: number) => Point;
  /** Metros que se levanta la llama. */
  height: number;
  /** Oscurece lo que tiene detrás en vez de sumar luz. */
  isDark: boolean;
}

/** Llama fina que recorre un tramo del arma. Nace en su canto, así que nunca tapa la hoja. */
export class EnergyCurrent {
  public readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private readonly positions = new Float32Array(COLUMNS * 9);
  private readonly colors = new Float32Array(COLUMNS * 12).fill(1);
  private time = 0;

  constructor(name: string, scene: Scene, parent: TransformNode, private readonly shape: CurrentShape) {
    const indices: number[] = [];
    for (let i = 0; i < COLUMNS - 1; i++) {
      for (let row = 0; row < 2; row++) {
        const a = i * 3 + row;
        indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    }
    const data = new VertexData();
    data.positions = this.positions;
    data.colors = this.colors;
    data.indices = indices;
    this.mesh = new Mesh(name, scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.parent = parent;
    this.mesh.isPickable = false;
    this.mesh.hasVertexAlpha = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.material = createLightMaterial(`${name}Mat`, scene);
    if (shape.isDark) this.material.alphaMode = Constants.ALPHA_COMBINE;
    this.mesh.material = this.material;
    this.mesh.setEnabled(false);
  }

  /** `center` y `span` son el tramo encendido, en fracciones del recorrido. */
  public update(dt: number, color: Color3, center: number, span: number, strength: number): void {
    this.time += dt;
    this.mesh.setEnabled(strength > 0.02);
    if (strength <= 0.02) return;
    this.material.emissiveColor.copyFrom(color);
    const { path, height } = this.shape;
    for (let i = 0; i < COLUMNS; i++) {
      const t = i / (COLUMNS - 1);
      const [x, y, z] = path(t);
      const lit = Math.max(0, 1 - Math.abs(t - center) / span) * strength;
      const flicker = 0.6 + 0.4 * Math.sin(i * 1.9 - this.time * 17);
      const rise = height * Math.min(1.3, lit) * flicker;
      const sway = Math.sin(i * 0.8 - this.time * 9) * rise * 0.35;
      this.positions.set([x, y - height * 0.08, z, x + sway * 0.4, y + rise * 0.4, z - rise * 0.2, x + sway, y + rise, z - rise * 0.6], i * 9);
      this.colors[i * 12 + 3] = Math.min(1, lit * 0.7);
      this.colors[i * 12 + 7] = Math.min(1, lit);
      this.colors[i * 12 + 11] = 0;
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.colors);
  }

  public hide(): void {
    this.mesh.setEnabled(false);
  }
}
