import { Vector3 } from "@babylonjs/core";
import type { CharacterBody, CollisionWorld } from "@/world/CollisionWorld";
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

  constructor(
    private readonly body: CharacterBody,
    private readonly world: CollisionWorld,
  ) {}

  public get isGrounded(): boolean {
    return this.grounded;
  }

  /** Mueve hacia la velocidad deseada y devuelve los metros recorridos en horizontal. */
  public move(dt: number, desiredVelocity: Vector3, acceleration: number): number {
    if (dt <= 0) return 0;
    const { position } = this.body;
    const { x, z } = position;
    Vector3.LerpToRef(this.velocity, desiredVelocity, damp(acceleration, dt), this.velocity);
    if (this.velocity.lengthSquared() < 0.0001) this.velocity.setAll(0);
    // También en reposo: así se separa de quien se le haya echado encima.
    this.world.moveHorizontally(this.body, this.velocity.x * dt, this.velocity.z * dt);
    const moved = Math.hypot(position.x - x, position.z - z);
    this.applyGravity(dt, moved);
    return moved;
  }

  public reset(): void {
    this.velocity.setAll(0);
    this.verticalSpeed = 0;
    this.grounded = false;
  }

  private applyGravity(dt: number, moved: number): void {
    const { gravity, maxFallSpeed, snapDistance } = GameConfig.physics;
    const { position } = this.body;
    this.verticalSpeed = Math.max(this.verticalSpeed - gravity * dt, -maxFallSpeed);

    const floor = this.world.getFloor(position.x, position.z, position.y);
    const next = position.y + this.verticalSpeed * dt;
    // Cuesta abajo sigue pegado al suelo en lugar de bajar a saltitos.
    const canSnap = this.grounded && position.y - floor <= snapDistance + moved * 1.3;
    this.grounded = canSnap || next <= floor;
    position.y = this.grounded ? floor : next;
    if (this.grounded) this.verticalSpeed = 0;
  }
}
