import { AbstractMesh, ArcRotateCamera, Ray, Scalar, Scene, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";

export interface CameraInput {
  look: { x: number; y: number };
  wheelSteps: number;
}

/**
 * Cámara en tercera persona: sigue al jugador, gira con el ratón, encuadra el objetivo fijado
 * y se acerca cuando un obstáculo la taparía.
 */
export class CameraController {
  public readonly camera: ArcRotateCamera;
  private readonly scene: Scene;
  private readonly obstacles: ReadonlySet<AbstractMesh>;
  private desiredDistance: number = GameConfig.camera.distance;

  constructor(scene: Scene, playerPosition: Vector3, obstacles: readonly AbstractMesh[]) {
    const cfg = GameConfig.camera;
    this.scene = scene;
    this.obstacles = new Set(obstacles);

    // No se usa attachControl: InputManager es la única fuente de entrada.
    this.camera = new ArcRotateCamera(
      "thirdPersonCamera",
      cfg.alpha,
      cfg.beta,
      cfg.distance,
      this.getFocus(playerPosition),
      scene,
    );
    this.camera.fov = cfg.fov;
    this.camera.minZ = 0.2;
    this.camera.maxZ = 300;
    this.camera.lowerBetaLimit = cfg.minBeta;
    this.camera.upperBetaLimit = cfg.maxBeta;
  }

  /** Convierte la entrada (x derecha, y adelante) en una dirección del mundo relativa a la cámara. */
  public toWorldDirection(axis: { x: number; y: number }): Vector3 {
    const forwardX = -Math.cos(this.camera.alpha);
    const forwardZ = -Math.sin(this.camera.alpha);
    return new Vector3(
      forwardX * axis.y + forwardZ * axis.x,
      0,
      forwardZ * axis.y - forwardX * axis.x,
    );
  }

  /** Orientación y zoom; llamar antes de mover al jugador. */
  public updateOrientation(
    dt: number,
    input: CameraInput,
    playerPosition: Vector3,
    lockTarget: Vector3 | null,
  ): void {
    const cfg = GameConfig.camera;
    this.desiredDistance = Scalar.Clamp(
      this.desiredDistance + input.wheelSteps * cfg.wheelStep,
      cfg.minDistance,
      cfg.maxDistance,
    );

    if (lockTarget) {
      const dx = lockTarget.x - playerPosition.x;
      const dz = lockTarget.z - playerPosition.z;
      const t = damp(cfg.lockOnTurnRate, dt);
      // Pegado al objetivo la dirección es inestable: se conserva la actual.
      if (dx * dx + dz * dz > 0.01) {
        this.camera.alpha = lerpAngle(this.camera.alpha, Math.atan2(-dz, -dx), t);
      }
      this.camera.beta = Scalar.Lerp(this.camera.beta, cfg.lockOnBeta, t);
      return;
    }

    this.camera.alpha -= input.look.x * cfg.mouseSensitivity;
    this.camera.beta = Scalar.Clamp(
      this.camera.beta - input.look.y * cfg.mouseSensitivity,
      cfg.minBeta,
      cfg.maxBeta,
    );
  }

  /** Seguimiento y anti-obstáculos; llamar después de mover al jugador. */
  public follow(dt: number, playerPosition: Vector3): void {
    const cfg = GameConfig.camera;
    const target = this.camera.target;
    Vector3.LerpToRef(target, this.getFocus(playerPosition), damp(cfg.followRate, dt), target);

    const available = this.getUnobstructedDistance();
    // Se acerca al instante para no atravesar nada y se aleja con suavidad.
    this.camera.radius =
      available < this.camera.radius
        ? available
        : Scalar.Lerp(this.camera.radius, available, damp(cfg.zoomRate, dt));
  }

  public shake(_intensity: number, _durationSeconds: number): void {
    // Etapa 5: implementar sacudida de cámara en impactos y parries.
  }

  public dispose(): void {
    this.camera.dispose();
  }

  private getFocus(playerPosition: Vector3): Vector3 {
    return playerPosition.add(new Vector3(0, GameConfig.camera.height, 0));
  }

  private getUnobstructedDistance(): number {
    const { alpha, beta, target } = this.camera;
    const cfg = GameConfig.camera;
    const direction = new Vector3(
      Math.cos(alpha) * Math.sin(beta),
      Math.cos(beta),
      Math.sin(alpha) * Math.sin(beta),
    );
    const hit = this.scene.pickWithRay(
      new Ray(target, direction, this.desiredDistance + cfg.obstacleMargin),
      (mesh) => this.obstacles.has(mesh),
    );
    if (!hit?.hit) return this.desiredDistance;
    return Scalar.Clamp(
      hit.distance - cfg.obstacleMargin,
      cfg.obstructedMinDistance,
      this.desiredDistance,
    );
  }
}
