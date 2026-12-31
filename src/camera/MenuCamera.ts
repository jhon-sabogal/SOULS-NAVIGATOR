import { FreeCamera, type Scene, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { damp } from "@/core/MathUtils";

/** Cámara del menú principal: una toma casi fija que respira, sigue al ratón y acompaña a la opción elegida. */
export class MenuCamera {
  public readonly camera: FreeCamera;
  private readonly offset = { x: 0, y: 0 };
  private option = 0;
  private time = 0;

  constructor(private readonly scene: Scene) {
    const { position, fov } = GameConfig.menuCamera;
    this.camera = new FreeCamera("menuCamera", new Vector3(position.x, position.y, position.z), scene);
    this.camera.minZ = 0.3;
    this.camera.maxZ = GameConfig.camera.viewDistance;
    this.camera.fov = fov;
    this.update(0, { x: 0, y: 0 });
  }

  public activate(): void {
    this.scene.activeCamera = this.camera;
  }

  /** Centro de lo que se ve de cerca: ahí se reparten las sombras y las partículas. */
  public get viewpoint(): Vector3 {
    return this.camera.position.add(this.camera.getForwardRay(1).direction.scaleInPlace(GameConfig.menuCamera.viewpointDistance));
  }

  /** La mirada se desplaza un poco con cada opción. */
  public setOption(index: number): void {
    this.option = index;
  }

  /** `pointer` es la posición del ratón, de -1 a 1. */
  public update(dt: number, pointer: Readonly<{ x: number; y: number }>): void {
    const { position, target, sway, parallax, optionStep, rate } = GameConfig.menuCamera;
    this.time += dt;
    const t = damp(rate, dt);
    this.offset.x += (pointer.x * parallax + this.option * optionStep - this.offset.x) * t;
    this.offset.y += (-pointer.y * parallax * 0.5 - this.option * optionStep * 0.35 - this.offset.y) * t;
    this.camera.position.set(
      position.x + Math.sin(this.time * 0.07) * sway,
      position.y + Math.sin(this.time * 0.11) * sway * 0.22,
      position.z + Math.cos(this.time * 0.05) * sway * 0.4,
    );
    this.camera.setTarget(new Vector3(target.x + this.offset.x, target.y + this.offset.y, target.z));
  }
}
