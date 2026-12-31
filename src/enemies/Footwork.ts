import { Vector3 } from "@babylonjs/core";
import type { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { randomBetween } from "@/core/MathUtils";

/** Distancias en metros, tiempos en segundos y velocidades en metros por segundo. */
export interface FootworkDefinition {
  /** Distancia a la que ronda al jugador mientras espera su momento, y a qué velocidad. */
  orbitDistance: number;
  orbitSpeed: number;
  /** Al lanzarse a por él, corre hasta esta distancia. */
  runSpeed: number;
  reach: number;
  /** Salto para apartarse o recolocarse; los que no lo tienen siempre avanzan. */
  hop?: { speed: number; seconds: number };
}

export type HopDirection = "back" | "side";

/** Más lejos que esto de donde quiere estar, corre. */
const RUN_GAP = { orbit: 2.2, press: 0.7 };
const SIDE_SECONDS = { min: 0.9, max: 2.4 };
/** No se aparta hacia un desnivel mayor que este. */
const MAX_DROP = 1.1;

/** Movimiento de un enemigo mientras no golpea: corre a por el jugador, lo ronda y salta para apartarse. */
export class Footwork {
  private side: 1 | -1 = 1;
  private sideTime = 0;
  private detourTime = 0;
  private stuckTime = 0;
  private hopTime = 0;
  private readonly hopDirection = new Vector3();

  constructor(
    private readonly definition: FootworkDefinition,
    private readonly motor: CharacterMotor,
    /** Desnivel del suelo a cierta distancia de sus pies, en el plano del mundo. */
    private readonly getSlope: (x: number, z: number) => number,
  ) {}

  public get isHopping(): boolean {
    return this.hopTime > 0;
  }

  /** De 0 a 1. */
  public get hopProgress(): number {
    const { hop } = this.definition;
    return hop ? 1 - this.hopTime / hop.seconds : 1;
  }

  /**
   * Ronda al jugador o, si `isPressing`, se lanza a por él. `crowdSide` es el lado (1 o -1) que lo
   * separa de otro enemigo, para rodearlo entre todos; 0 si no estorba a nadie.
   */
  public stalk(dt: number, toPlayer: Vector3, isPressing: boolean, crowdSide: number): void {
    const { orbitDistance, orbitSpeed, runSpeed, reach } = this.definition;
    const distance = Math.max(0.001, toPlayer.length());
    const forward = toPlayer.scale(1 / distance);
    const gap = distance - (isPressing ? reach : orbitDistance);
    const isRunning = gap > (isPressing ? RUN_GAP.press : RUN_GAP.orbit);
    if (isRunning && this.updateDetour(dt, forward, runSpeed)) return;

    this.updateSide(dt, crowdSide);
    const approach = isRunning ? runSpeed : Math.max(-1.25, Math.min(1.25, gap * 1.2)) * orbitSpeed;
    const sideways = this.side * orbitSpeed * (isRunning ? 0.5 : 1);
    const right = new Vector3(forward.z, 0, -forward.x);
    if (!isRunning && this.isLedge(right.scale(this.side))) this.turnAround();
    const velocity = forward.scale(approach).addInPlace(right.scaleInPlace(sideways));
    const moved = this.motor.move(dt, velocity, GameConfig.enemy.acceleration);
    this.watchObstacles(dt, moved, velocity.length(), isRunning);
  }

  /** Va directo a un punto y se detiene al llegar. */
  public travel(dt: number, toTarget: Vector3, speed: number): void {
    const distance = toTarget.length();
    if (distance < 0.05) {
      this.motor.move(dt, Vector3.ZeroReadOnly, GameConfig.enemy.acceleration);
      return;
    }
    const forward = toTarget.scale(1 / distance);
    if (this.updateDetour(dt, forward, speed)) return;
    const moved = this.motor.move(dt, forward.scaleInPlace(speed), GameConfig.enemy.acceleration);
    this.watchObstacles(dt, moved, speed, true);
  }

  /** Empieza un salto; devuelve false si no sabe saltar o no tiene hacia dónde. */
  public startHop(direction: HopDirection, toPlayer: Vector3): boolean {
    const { hop } = this.definition;
    if (!hop) return false;
    const forward = toPlayer.normalizeToNew();
    const back = forward.scale(-1);
    const side = new Vector3(forward.z, 0, -forward.x).scaleInPlace(this.side);
    // De lado también se aleja un poco: si no, seguiría a tiro.
    const aside = side.scale(0.9).addInPlace(back.scale(0.45)).normalize();
    const other = side.scale(-0.9).addInPlace(back.scale(0.45)).normalize();
    const options = direction === "back" ? [back, aside, other] : [aside, other, back];
    const chosen = options.find((option) => !this.isLedge(option.scale(hop.speed * hop.seconds)));
    if (!chosen) return false;
    this.hopDirection.copyFrom(chosen);
    this.hopTime = hop.seconds;
    this.turnAround();
    return true;
  }

  /** Sale rápido y frena al caer. */
  public updateHop(dt: number): void {
    const { hop } = this.definition;
    if (!hop) return;
    const speed = hop.speed * (1.5 - this.hopProgress);
    this.motor.move(dt, this.hopDirection.scale(speed), Infinity);
    this.hopTime = Math.max(0, this.hopTime - dt);
  }

  public cancelHop(): void {
    this.hopTime = 0;
  }

  public reset(): void {
    this.sideTime = 0;
    this.detourTime = 0;
    this.stuckTime = 0;
    this.hopTime = 0;
  }

  private updateSide(dt: number, crowdSide: number): void {
    this.sideTime -= dt;
    if (crowdSide !== 0 && crowdSide !== this.side) this.turnAround();
    else if (this.sideTime <= 0) {
      if (Math.random() < 0.6) this.turnAround();
      this.sideTime = randomBetween(SIDE_SECONDS);
    }
  }

  private turnAround(): void {
    this.side = this.side === 1 ? -1 : 1;
    this.sideTime = randomBetween(SIDE_SECONDS);
  }

  private isLedge(step: Vector3): boolean {
    return Math.abs(this.getSlope(step.x, step.z)) > MAX_DROP;
  }

  /** Rodea un obstáculo de lado durante un momento. */
  private updateDetour(dt: number, forward: Vector3, speed: number): boolean {
    if (this.detourTime <= 0) return false;
    this.detourTime -= dt;
    const side = new Vector3(forward.z, 0, -forward.x).scaleInPlace(this.side * speed);
    this.motor.move(dt, side, GameConfig.enemy.acceleration);
    return true;
  }

  private watchObstacles(dt: number, moved: number, speed: number, isRunning: boolean): void {
    const { stuckSeconds, sidestepSeconds } = GameConfig.enemy;
    this.stuckTime = moved < speed * dt * 0.3 ? this.stuckTime + dt : 0;
    if (this.stuckTime <= stuckSeconds) return;
    this.stuckTime = 0;
    this.turnAround();
    if (isRunning) this.detourTime = sidestepSeconds;
  }
}
