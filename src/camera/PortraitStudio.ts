import {
  ArcRotateCamera,
  Color3,
  type Mesh,
  MeshBuilder,
  type Scene,
  type TransformNode,
  Vector2,
  Vector3,
} from "@babylonjs/core";
import { SHARED_LAYER } from "@/world/environment/Sky";
import { createPaintedMaterial, mergePainted, paint } from "@/world/island/MeshPainter";

/** Solo la cámara del retrato ve lo que está en esta capa: el personaje, el cielo y su pedestal. */
const STUDIO_LAYER = 0x10000000;

/** Retrato del personaje en el menú de estadísticas, allí donde esté y sin nada que lo tape. */
export class PortraitStudio {
  public readonly camera: ArcRotateCamera;
  private readonly pedestal: Mesh;
  private frontAlpha = 0;
  private time = 0;

  constructor(private readonly scene: Scene) {
    this.camera = new ArcRotateCamera("portraitCamera", 0, 1.42, 5.2, Vector3.Zero(), scene);
    this.camera.fov = 0.5;
    this.camera.minZ = 0.2;
    this.camera.maxZ = 4000;
    this.camera.layerMask = STUDIO_LAYER;

    const stone = new Color3(0.6, 0.57, 0.6);
    const steps = [1.05, 1.3].map((radius, index) => {
      const step = MeshBuilder.CreateCylinder("step", { diameter: radius * 2, height: 0.16, tessellation: 40 }, scene);
      step.position.y = -0.08 - index * 0.16;
      return paint(step, stone.scale(index === 0 ? 1 : 0.8), 0.3);
    });
    this.pedestal = mergePainted("portraitPedestal", steps);
    this.pedestal.material = createPaintedMaterial("portraitPedestalMat", scene);
    this.pedestal.receiveShadows = true;
    this.pedestal.layerMask = STUDIO_LAYER;
    this.pedestal.isPickable = false;
    this.pedestal.setEnabled(false);
  }

  /** Mira de frente a `subject`, un poco de lado. `facing` es su rotación Y. */
  public open(subject: TransformNode, feet: Vector3, facing: number): void {
    for (const mesh of subject.getChildMeshes()) mesh.layerMask = SHARED_LAYER;
    this.pedestal.position.copyFrom(feet);
    this.pedestal.setEnabled(true);
    this.camera.target.copyFrom(feet).addInPlaceFromFloats(0, 0.98, 0);
    this.frontAlpha = Math.PI / 2 - facing + 0.42;
    this.time = 0;
    this.update(0);
    this.scene.activeCamera = this.camera;
  }

  public close(): void {
    this.pedestal.setEnabled(false);
  }

  public update(dt: number): void {
    this.time += dt;
    this.camera.alpha = this.frontAlpha + Math.sin(this.time * 0.35) * 0.16;
    // El panel ocupa la derecha: el personaje queda centrado en lo que se ve a su izquierda.
    const aspect = this.scene.getEngine().getAspectRatio(this.camera);
    const halfWidth = Math.tan(this.camera.fov / 2) * this.camera.radius * aspect;
    this.camera.targetScreenOffset = new Vector2(-halfWidth * 0.44, 0);
  }
}
