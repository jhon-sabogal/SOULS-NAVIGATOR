import { AbstractMesh, TransformNode, Vector3 } from "@babylonjs/core";
import { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";

export interface MovementInput {
  /** Dirección en el plano del mundo, longitud entre 0 y 1. */
  direction: Vector3;
  isRunning: boolean;
  /** 1 = velocidad normal; menos al atacar o hacer parry, 0 si no puede moverse. */
  speedMultiplier: number;
  canTurn: boolean;
  /** Avance hacia donde mira, en m/s; sustituye al movimiento normal si es mayor que 0. */
  lungeSpeed: number;
  /** Punto al que mirar con lock-on, o null para mirar hacia donde se camina. */
  faceTarget: Vector3 | null;
}

/**
 * Movimiento en tercera persona: caminar, correr y rotación. La física está en CharacterMotor.
 */
export class PlayerMovement {
  private readonly motor: CharacterMotor;
  private readonly spawnPoint: Vector3;

  constructor(
    private readonly collider: AbstractMesh,
    private readonly model: TransformNode,
    spawnPoint: Vector3,
  ) {
    this.motor = new CharacterMotor(collider);
    this.spawnPoint = spawnPoint.clone();
  }

  public get isGrounded(): boolean {
    return this.motor.isGrounded;
  }

  public update(dt: number, input: MovementInput): void {
    if (dt <= 0) return;
    const cfg = GameConfig.player;
    const speed = (input.isRunning ? cfg.runSpeed : cfg.walkSpeed) * input.speedMultiplier;
    if (input.lungeSpeed > 0) {
      const yaw = this.model.rotation.y;
      const lunge = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).scale(input.lungeSpeed);
      this.motor.move(dt, lunge, Infinity);
    } else {
      this.motor.move(dt, input.direction.scale(speed), cfg.acceleration);
    }
    this.updateRotation(dt, input);

    // Red de seguridad por si el jugador llegara a salir del escenario.
    if (this.collider.position.y < GameConfig.physics.fallResetY) this.respawn();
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
    this.motor.reset();
  }
}
