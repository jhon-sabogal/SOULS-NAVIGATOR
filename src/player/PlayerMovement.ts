import { TransformNode, Vector3 } from "@babylonjs/core";
import { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";
import type { CharacterBody, CollisionWorld } from "@/world/CollisionWorld";

export interface MovementInput {
  /** Dirección en el plano del mundo, longitud entre 0 y 1. */
  direction: Vector3;
  isRunning: boolean;
  /** 1 = velocidad normal; menos al atacar o hacer parry, 0 si no puede moverse. */
  speedMultiplier: number;
  /** 1 = gira con normalidad; 0 si no puede girar. */
  turnMultiplier: number;
  /** Sustituye al movimiento normal (esquiva o paso adelante de un golpe), en m/s. */
  forcedVelocity: Vector3 | null;
  /** Punto al que mirar, o null para mirar hacia donde se camina. */
  faceTarget: Vector3 | null;
}

/**
 * Movimiento en tercera persona: caminar, correr y rotación. La física está en CharacterMotor.
 */
export class PlayerMovement {
  private readonly motor: CharacterMotor;
  private readonly spawnPoint: Vector3;

  constructor(
    private readonly body: CharacterBody,
    private readonly model: TransformNode,
    collision: CollisionWorld,
    spawnPoint: Vector3,
  ) {
    this.motor = new CharacterMotor(body, collision);
    this.spawnPoint = spawnPoint.clone();
  }

  public get isGrounded(): boolean {
    return this.motor.isGrounded;
  }

  public update(dt: number, input: MovementInput): void {
    if (dt <= 0) return;
    const cfg = GameConfig.player;
    const speed = (input.isRunning ? cfg.runSpeed : cfg.walkSpeed) * input.speedMultiplier;
    if (input.forcedVelocity) {
      this.motor.move(dt, input.forcedVelocity, Infinity);
    } else {
      this.motor.move(dt, input.direction.scale(speed), cfg.acceleration);
    }
    this.updateRotation(dt, input);

    // Red de seguridad por si el jugador llegara a salir del escenario.
    if (this.body.position.y < GameConfig.physics.fallResetY) this.respawn();
  }

  private updateRotation(dt: number, input: MovementInput): void {
    if (input.turnMultiplier <= 0) return;
    let x = input.direction.x;
    let z = input.direction.z;

    // Con lock-on se mira al objetivo, salvo al correr, que se mira hacia donde se corre.
    const isSprinting = input.isRunning && input.direction.lengthSquared() > 0;
    if (input.faceTarget && !isSprinting) {
      x = input.faceTarget.x - this.body.position.x;
      z = input.faceTarget.z - this.body.position.z;
    }
    if (x * x + z * z < 0.0001) return;

    this.model.rotation.y = lerpAngle(
      this.model.rotation.y,
      Math.atan2(x, z),
      damp(GameConfig.player.turnRate * input.turnMultiplier, dt),
    );
  }

  /** Un golpe recibido lo desplaza. */
  public push(velocity: Vector3): void {
    this.motor.push(velocity);
  }

  /** Punto en el que reaparecerá. */
  public setSpawnPoint(point: Vector3): void {
    this.spawnPoint.copyFrom(point);
  }

  public respawn(): void {
    this.body.position.copyFrom(this.spawnPoint);
    this.motor.reset();
  }
}
