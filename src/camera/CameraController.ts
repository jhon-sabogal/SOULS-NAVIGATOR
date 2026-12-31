import { ArcRotateCamera, Scalar, Scene, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";
import type { CollisionWorld } from "@/world/CollisionWorld";

/** Encuadre especial de un jefe. */
export interface CameraFraming {
  extraDistance: number;
  lockOnBeta: number;
}

/** Toma para la muerte y la victoria; la cámara llega a ella poco a poco. */
export interface CinematicShot {
  /** Punto al que mira. */
  focus: Vector3;
  alpha: number;
  beta: number;
  distance: number;
  /** Giro lento alrededor, en radianes por segundo. */
  drift: number;
  /** Rapidez con la que se coloca. */
  rate: number;
}

export interface CameraInput {
  /** Giro en radianes: x = derecha, y = abajo. */
  look: { x: number; y: number };
  wheelSteps: number;
}

/**
 * Cámara en tercera persona: sigue al jugador, gira con el ratón, encuadra el objetivo fijado
 * y se acerca cuando un obstáculo la taparía.
 */
export class CameraController {
  public readonly camera: ArcRotateCamera;
  /** Se puede quitar en Opciones. */
  public isShakeEnabled = true;
  /** Punto seguido con suavidad; la sacudida se suma aparte para no arrastrarla. */
  private readonly focus: Vector3;
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeElapsed = 0;
  private desiredDistance: number = GameConfig.camera.distance;
  private framing: CameraFraming | null = null;
  private shot: CinematicShot | null = null;

  constructor(
    scene: Scene,
    playerPosition: Vector3,
    private readonly collision: CollisionWorld,
  ) {
    const cfg = GameConfig.camera;
    this.focus = this.getFocus(playerPosition);

    // No se usa attachControl: InputManager es la única fuente de entrada.
    this.camera = new ArcRotateCamera(
      "thirdPersonCamera",
      cfg.alpha,
      cfg.beta,
      cfg.distance,
      this.focus.clone(),
      scene,
    );
    this.camera.fov = cfg.fov;
    this.camera.minZ = 0.2;
    this.camera.maxZ = cfg.viewDistance;
    this.camera.lowerBetaLimit = cfg.minBeta;
    this.camera.upperBetaLimit = cfg.maxBeta;
  }

  /** Se aleja para que quepa un jefe entero; null vuelve al encuadre normal. */
  public setFraming(framing: CameraFraming | null): void {
    this.framing = framing;
  }

  /** null devuelve la cámara al jugador. */
  public setCinematic(shot: CinematicShot | null): void {
    this.shot = shot;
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
    if (this.shot) return;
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
      this.camera.beta = Scalar.Lerp(this.camera.beta, this.framing?.lockOnBeta ?? cfg.lockOnBeta, t);
      return;
    }

    this.camera.alpha -= input.look.x;
    this.camera.beta = Scalar.Clamp(
      this.camera.beta - input.look.y,
      cfg.minBeta,
      cfg.maxBeta,
    );
  }

  /** Seguimiento y anti-obstáculos; llamar después de mover al jugador. */
  public follow(dt: number, playerPosition: Vector3): void {
    if (this.shot) {
      this.followShot(dt, this.shot);
      return;
    }
    const cfg = GameConfig.camera;
    Vector3.LerpToRef(
      this.focus,
      this.getFocus(playerPosition),
      damp(cfg.followRate, dt),
      this.focus,
    );
    this.camera.target.copyFrom(this.focus).addInPlace(this.getShakeOffset(dt));

    const available = this.getUnobstructedDistance(this.desiredDistance + (this.framing?.extraDistance ?? 0));
    // Se acerca al instante para no atravesar nada y se aleja con suavidad.
    this.camera.radius =
      available < this.camera.radius
        ? available
        : Scalar.Lerp(this.camera.radius, available, damp(cfg.zoomRate, dt));
  }

  /** Salta junto al jugador, mirando al norte, sin recorrer la isla entera. */
  public snapTo(playerPosition: Vector3): void {
    const cfg = GameConfig.camera;
    this.focus.copyFrom(this.getFocus(playerPosition));
    this.camera.alpha = cfg.alpha;
    this.camera.beta = cfg.beta;
    this.camera.radius = this.desiredDistance;
    this.shot = null;
  }

  /** Sacude la cámara; `intensity` es el desplazamiento máximo en metros. */
  public shake(intensity: number, seconds: number): void {
    if (!this.isShakeEnabled) return;
    const remaining = 1 - this.shakeElapsed / this.shakeDuration;
    const isShaking = this.shakeElapsed < this.shakeDuration;
    if (isShaking && this.shakeIntensity * remaining * remaining > intensity) return;
    this.shakeIntensity = intensity;
    this.shakeDuration = seconds;
    this.shakeElapsed = 0;
  }

  public dispose(): void {
    this.camera.dispose();
  }

  private followShot(dt: number, shot: CinematicShot): void {
    const { camera } = this;
    const t = damp(shot.rate, dt);
    shot.alpha += shot.drift * dt;
    Vector3.LerpToRef(this.focus, shot.focus, t, this.focus);
    camera.target.copyFrom(this.focus).addInPlace(this.getShakeOffset(dt));
    camera.alpha = lerpAngle(camera.alpha, shot.alpha, t);
    camera.beta = Scalar.Lerp(camera.beta, shot.beta, t);
    const distance = Scalar.Lerp(camera.radius, shot.distance, t);
    camera.radius = Math.min(distance, this.getUnobstructedDistance(distance));
  }

  private getShakeOffset(dt: number): Vector3 {
    if (this.shakeElapsed >= this.shakeDuration) return Vector3.Zero();
    this.shakeElapsed += dt;
    const remaining = Math.max(0, 1 - this.shakeElapsed / this.shakeDuration);
    const strength = this.shakeIntensity * remaining * remaining;
    // Dos ondas de distinta frecuencia: irregular, pero sin saltos entre fotogramas.
    const sideways = Math.sin(this.shakeElapsed * 71) * strength;
    const vertical = Math.cos(this.shakeElapsed * 93) * strength;
    const { alpha } = this.camera;
    return new Vector3(-Math.sin(alpha) * sideways, vertical, Math.cos(alpha) * sideways);
  }

  private getFocus(playerPosition: Vector3): Vector3 {
    return playerPosition.add(new Vector3(0, GameConfig.camera.height, 0));
  }

  private getUnobstructedDistance(desiredDistance: number): number {
    const { alpha, beta } = this.camera;
    const cfg = GameConfig.camera;
    const direction = new Vector3(
      Math.cos(alpha) * Math.sin(beta),
      Math.cos(beta),
      Math.sin(alpha) * Math.sin(beta),
    );
    const end = this.focus.add(direction.scaleInPlace(desiredDistance + cfg.obstacleMargin));
    const hit = this.collision.raycast(this.focus, end);
    if (!hit) return desiredDistance;
    return Scalar.Clamp(
      Vector3.Distance(this.focus, hit) - cfg.obstacleMargin,
      cfg.obstructedMinDistance,
      desiredDistance,
    );
  }
}
