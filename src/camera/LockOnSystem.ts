import { AbstractMesh, Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";

/**
 * Fijación de objetivo (lock-on) sobre el enemigo más cercano, con marcador visual.
 */
export class LockOnSystem {
  private lockedTarget: AbstractMesh | null = null;
  private readonly marker: Mesh;
  private readonly markerMaterial: StandardMaterial;
  private isBossFight = false;

  constructor(scene: Scene) {
    this.marker = MeshBuilder.CreateDisc("lockOnMarker", { radius: 0.09, tessellation: 24 }, scene);
    this.marker.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.marker.isPickable = false;
    // Se dibuja por encima de la escena para que el cuerpo del enemigo no lo tape.
    this.marker.renderingGroupId = 1;

    const material = new StandardMaterial("lockOnMarkerMat", scene);
    material.emissiveColor = new Color3(1, 0.95, 0.8);
    material.disableLighting = true;
    material.fogEnabled = false;
    material.backFaceCulling = false;
    this.marker.material = material;
    this.markerMaterial = material;
    this.marker.setEnabled(false);
  }

  /** Compila el shader por adelantado, para que el marcador aparezca al instante. */
  public async prepare(): Promise<void> {
    await this.markerMaterial.forceCompilationAsync(this.marker);
  }

  /** Los jefes se fijan desde más lejos y no se sueltan por la distancia de su arena. */
  public setBossRange(isBossFight: boolean): void {
    this.isBossFight = isBossFight;
  }

  public toggleLock(origin: Vector3, candidates: readonly AbstractMesh[]): void {
    if (this.lockedTarget) {
      this.clear();
      return;
    }

    let closestDistance: number = (this.isBossFight ? GameConfig.boss : GameConfig.camera).lockOnRange;
    for (const candidate of candidates) {
      const distance = Vector3.Distance(origin, candidate.getAbsolutePosition());
      if (distance < closestDistance) {
        closestDistance = distance;
        this.lockedTarget = candidate;
      }
    }
  }

  /** Suelta el objetivo si desapareció o quedó demasiado lejos y actualiza el marcador. */
  public update(origin: Vector3): void {
    if (!this.lockedTarget) return;

    const isGone = this.lockedTarget.isDisposed() || !this.lockedTarget.isEnabled();
    if (
      isGone ||
      Vector3.Distance(origin, this.lockedTarget.getAbsolutePosition()) >
        (this.isBossFight ? GameConfig.boss : GameConfig.camera).lockOnBreakRange
    ) {
      this.clear();
      return;
    }

    this.marker.position.copyFrom(this.lockedTarget.getAbsolutePosition());
    // De lejos crece un poco para que no se pierda de vista.
    this.marker.scaling.setAll(Math.max(1, Vector3.Distance(origin, this.marker.position) / 8));
    this.marker.setEnabled(true);
  }

  public getTarget(): AbstractMesh | null {
    return this.lockedTarget;
  }

  public getTargetPosition(): Vector3 | null {
    return this.lockedTarget?.getAbsolutePosition() ?? null;
  }

  public clear(): void {
    this.lockedTarget = null;
    this.marker.setEnabled(false);
  }
}
