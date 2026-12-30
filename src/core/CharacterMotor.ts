import { AbstractMesh, Vector3 } from "@babylonjs/core";
import { GameConfig } from "./GameConfig";
import { damp } from "./MathUtils";

/**
 * Física sencilla de un personaje: aceleración horizontal, gravedad y colisiones.
 * La comparten el jugador y los enemigos.
 */
export class CharacterMotor {
  private readonly velocity = Vector3.Zero();
  private verticalSpeed = 0;
  private grounded = false;

  constructor(private readonly collider: AbstractMesh) {}

  public get isGrounded(): boolean {
    return this.grounded;
  }

  /** Mueve hacia la velocidad deseada y devuelve los metros recorridos en horizontal. */
  public move(dt: number, desiredVelocity: Vector3, acceleration: number): number {
    if (dt <= 0) return 0;
    const { x, z } = this.collider.position;
    this.moveHorizontally(dt, desiredVelocity, acceleration);
    this.applyGravity(dt);
    return Math.hypot(this.collider.position.x - x, this.collider.position.z - z);
  }

  public reset(): void {
    this.velocity.setAll(0);
    this.verticalSpeed = 0;
  }

  private moveHorizontally(dt: number, desiredVelocity: Vector3, acceleration: number): void {
    Vector3.LerpToRef(this.velocity, desiredVelocity, damp(acceleration, dt), this.velocity);
    if (this.velocity.lengthSquared() < 0.0001) {
      this.velocity.setAll(0);
      return;
    }
    this.collider.moveWithCollisions(this.velocity.scale(dt));
  }

  private applyGravity(dt: number): void {
    const { gravity, maxFallSpeed } = GameConfig.physics;
    this.verticalSpeed = Math.max(this.verticalSpeed - gravity * dt, -maxFallSpeed);

    const previousY = this.collider.position.y;
    const intendedDrop = this.verticalSpeed * dt;
    this.collider.moveWithCollisions(new Vector3(0, intendedDrop, 0));

    // Si algo frenó la caída, hay suelo debajo.
    this.grounded = this.collider.position.y - previousY > intendedDrop * 0.5;
    if (this.grounded) this.verticalSpeed = 0;
  }
}
