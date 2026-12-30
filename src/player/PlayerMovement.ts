import { AbstractMesh, TransformNode, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";

export interface MovementInput {
  /** Dirección en el plano del mundo, longitud entre 0 y 1. */
  direction: Vector3;
  isRunning: boolean;
  /** 1 = velocidad normal; menos al atacar o hacer parry, 0 si no puede moverse. */
  speedMultiplier: number;
  canTurn: boolean;
  /** Punto al que mirar con lock-on, o null para mirar hacia donde se camina. */
  faceTarget: Vector3 | null;
}

/**
 * Movimiento en tercera persona: aceleración, rotación, correr, gravedad y colisiones.
 */
export class PlayerMovement {
  private readonly velocity = Vector3.Zero();
  private readonly spawnPoint: Vector3;
  private verticalSpeed = 0;
  private grounded = false;

  constructor(
    private readonly collider: AbstractMesh,
    private readonly model: TransformNode,
    spawnPoint: Vector3,
  ) {
    this.spawnPoint = spawnPoint.clone();
  }

  public get isGrounded(): boolean {
    return this.grounded;
  }

  public update(dt: number, input: MovementInput): void {
    if (dt <= 0) return;
    this.moveHorizontally(dt, input);
    this.applyGravity(dt);
    this.updateRotation(dt, input);

    // Red de seguridad por si el jugador llegara a salir del escenario.
    if (this.collider.position.y < GameConfig.player.fallResetY) this.respawn();
  }

  private moveHorizontally(dt: number, input: MovementInput): void {
    const cfg = GameConfig.player;
    const speed = (input.isRunning ? cfg.runSpeed : cfg.walkSpeed) * input.speedMultiplier;
    Vector3.LerpToRef(
      this.velocity,
      input.direction.scale(speed),
      damp(cfg.acceleration, dt),
      this.velocity,
    );
    if (this.velocity.lengthSquared() < 0.0001) {
      this.velocity.setAll(0);
      return;
    }
    this.collider.moveWithCollisions(this.velocity.scale(dt));
  }

  private applyGravity(dt: number): void {
    const cfg = GameConfig.player;
    this.verticalSpeed = Math.max(this.verticalSpeed - cfg.gravity * dt, -cfg.maxFallSpeed);

    const previousY = this.collider.position.y;
    const intendedDrop = this.verticalSpeed * dt;
    this.collider.moveWithCollisions(new Vector3(0, intendedDrop, 0));

    // Si algo frenó la caída, hay suelo debajo.
    this.grounded = this.collider.position.y - previousY > intendedDrop * 0.5;
    if (this.grounded) this.verticalSpeed = 0;
  }

  private updateRotation(dt: number, input: MovementInput): void {
    if (!input.canTurn) return;
    let x = input.direction.x;
    let z = input.direction.z;

    // Con lock-on se mira al objetivo, salvo al correr, que se mira hacia donde se corre.
    const isSprinting = input.isRunning && input.direction.lengthSquared() > 0;
    if (input.faceTarget && !isSprinting) {
      x = input.faceTarget.x - this.collider.position.x;
      z = input.faceTarget.z - this.collider.position.z;
    }
    if (x * x + z * z < 0.0001) return;

    this.model.rotation.y = lerpAngle(
      this.model.rotation.y,
      Math.atan2(x, z),
      damp(GameConfig.player.turnRate, dt),
    );
  }

  public respawn(): void {
    this.collider.position.copyFrom(this.spawnPoint);
    this.velocity.setAll(0);
    this.verticalSpeed = 0;
  }
}
