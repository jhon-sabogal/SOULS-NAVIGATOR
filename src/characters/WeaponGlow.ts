import { type BaseTexture, type Color3, Constants, Mesh, type Scene, type StandardMaterial, Vector3, VertexBuffer, VertexData } from "@babylonjs/core";
import type { AttackRunner } from "@/combat/AttackRunner";
import { createLightMaterial } from "./Materials";
import type { TrailSource } from "./WeaponTrail";

/** Metros de halo a cada lado: una base y lo que añade cada metro de hoja. */
const WIDTH = 0.12;
const WIDTH_PER_METER = 0.13;
const FADE_RATE = 12;

export interface GlowSource extends TrailSource {
  /** Metros de halo a cada lado, si no golpea con una hoja. */
  width?: number;
}

/** Se ve desde que empieza a prepararse y se aviva al acercarse el golpe: ayuda a medir el parry. */
export function getGlowCharge({ phase, phaseProgress }: AttackRunner): number {
  return phase === "windup" ? 0.3 + 0.7 * phaseProgress ** 2 : 1;
}

/**
 * Halo alrededor de lo que está a punto de golpear. Da siempre la cara a la cámara y se ve a través
 * del propio jugador: el aviso de un ataque nunca queda tapado.
 */
export class WeaponGlow {
  public source: GlowSource | null = null;
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private readonly positions = new Float32Array(24);
  private strength = 0;

  constructor(
    name: string,
    private readonly scene: Scene,
    /** Punto difuminado: las puntas usan medio cada una y el centro lo estira. */
    dot: BaseTexture,
  ) {
    const data = new VertexData();
    data.positions = this.positions;
    data.uvs = [0, 0, 1, 0, 0, 0.5, 1, 0.5, 0, 0.5, 1, 0.5, 0, 1, 1, 1];
    data.indices = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6];
    this.mesh = new Mesh(name, scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.material = createLightMaterial(`${name}Mat`, scene);
    this.material.opacityTexture = dot;
    this.material.depthFunction = Constants.ALWAYS;
    this.mesh.material = this.material;
    this.mesh.setEnabled(false);
  }

  public async prepare(): Promise<void> {
    await this.material.forceCompilationAsync(this.mesh);
  }

  /** `color` es null si no hay golpe que anunciar; `charge` va de 0 a 1. */
  public update(dt: number, color: Color3 | null, charge: number): void {
    const { source, scene } = this;
    if (color) {
      this.strength = charge;
      this.material.emissiveColor.copyFrom(color);
    } else this.strength *= Math.exp(-FADE_RATE * dt);
    const viewer = scene.activeCamera?.globalPosition;
    const isVisible = source !== null && viewer !== undefined && this.strength > 0.02;
    this.mesh.setEnabled(isVisible);
    if (!isVisible) return;
    this.material.alpha = this.strength;
    this.stretch(source, viewer);
  }

  public clear(): void {
    this.strength = 0;
    this.mesh.setEnabled(false);
  }

  /** Coloca el halo a lo largo de la hoja, tal como se ve desde la cámara. */
  private stretch(source: GlowSource, viewer: Vector3): void {
    const { node, from, to, axis = Vector3.LeftHandedForwardReadOnly } = source;
    const matrix = node.computeWorldMatrix(true);
    const base = Vector3.TransformCoordinates(axis.scale(from), matrix);
    const tip = Vector3.TransformCoordinates(axis.scale(to), matrix);
    const blade = tip.subtract(base);
    const width = source.width ?? WIDTH + WIDTH_PER_METER * blade.length();
    const towards = viewer.subtract(base).normalize();
    const along = blade.subtract(towards.scale(Vector3.Dot(blade, towards)));
    // Apuntando a la cámara no tiene dirección: cualquiera sirve.
    if (along.lengthSquared() < 0.0001) Vector3.CrossToRef(towards, Vector3.UpReadOnly, along);
    along.normalize().scaleInPlace(width);
    const across = Vector3.Cross(towards, along);
    [base.subtract(along), base, tip, tip.add(along)].forEach((center, row) => {
      center.subtract(across).toArray(this.positions, row * 6);
      center.add(across).toArray(this.positions, row * 6 + 3);
    });
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
  }
}
