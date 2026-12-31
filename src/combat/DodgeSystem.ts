import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";

export type DodgeKind = "roll" | "backstep";

/**
 * Esquiva: rueda en la dirección pedida o, sin dirección, da un paso atrás.
 * Durante un tramo inicial los golpes no alcanzan al jugador; el final queda expuesto.
 */
export class DodgeSystem {
  private activeKind: DodgeKind | null = null;
  private elapsed = 0;
  private started = false;
  private readonly moveDirection = Vector3.Zero();

  public get kind(): DodgeKind | null {
    return this.activeKind;
  }

  /** Dirección del desplazamiento, normalizada. */
  public get direction(): Vector3 {
    return this.moveDirection;
  }

  /** Avance de la esquiva, de 0 a 1. */
  public get progress(): number {
    return this.activeKind ? this.elapsed / GameConfig.dodge[this.activeKind].seconds : 0;
  }

  /** True solo en el fotograma en que empieza. */
  public get justStarted(): boolean {
    return this.started;
  }

  public get isInvulnerable(): boolean {
    if (!this.activeKind) return false;
    const { invulnerableFrom, invulnerableUntil } = GameConfig.dodge[this.activeKind];
    return this.elapsed >= invulnerableFrom && this.elapsed < invulnerableUntil;
  }

  /** Velocidad actual en m/s: sale rápido y frena al final, recorriendo la distancia configurada. */
  public get speed(): number {
    if (!this.activeKind) return 0;
    const { distance, seconds } = GameConfig.dodge[this.activeKind];
    return (distance / seconds) * (1.6 - 1.2 * this.progress);
  }

  /** `direction` es la del movimiento pedido; si es nula, da un paso atrás respecto a `facing`. */
  public start(direction: Vector3, facing: number): void {
    if (direction.lengthSquared() > 0.01) {
      this.activeKind = "roll";
      this.moveDirection.copyFrom(direction).normalize();
    } else {
      this.activeKind = "backstep";
      this.moveDirection.set(-Math.sin(facing), 0, -Math.cos(facing));
    }
    this.elapsed = 0;
    this.started = true;
  }

  public update(dt: number): void {
    this.started = false;
    if (!this.activeKind) return;
    this.elapsed += dt;
    if (this.elapsed >= GameConfig.dodge[this.activeKind].seconds) this.cancel();
  }

  public cancel(): void {
    this.activeKind = null;
    this.elapsed = 0;
    this.started = false;
  }
}
