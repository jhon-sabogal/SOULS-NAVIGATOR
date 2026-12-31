import { GameConfig } from "@/core/GameConfig";

export type ParryResult = "success" | "fail" | "unparryable";

export type ParryPhase = "window" | "recovery";

/**
 * Parry con una ventana breve de éxito seguida de una recuperación en la que se queda expuesto.
 * La ventana es igual para las tres armas; el daño que deja pasar el bastón lo define cada arma.
 */
export class ParrySystem {
  /** Segundos desde que empezó el parry, o null si no hay ninguno en curso. */
  private elapsed: number | null = null;
  private count = 0;
  private started = false;

  public get isBusy(): boolean {
    return this.elapsed !== null;
  }

  public get isWindowOpen(): boolean {
    return this.elapsed !== null && this.elapsed < GameConfig.combat.parryWindowSeconds;
  }

  public get phase(): ParryPhase | null {
    if (!this.isBusy) return null;
    return this.isWindowOpen ? "window" : "recovery";
  }

  /** De 0 a 1 con la ventana abierta y de 1 a 2 en la recuperación. */
  public get progress(): number {
    if (this.elapsed === null) return 0;
    const { parryWindowSeconds, parryRecoverySeconds } = GameConfig.combat;
    if (this.isWindowOpen) return this.elapsed / parryWindowSeconds;
    return 1 + (this.elapsed - parryWindowSeconds) / parryRecoverySeconds;
  }

  /** Cuántos se han intentado: distingue uno del siguiente aunque vayan seguidos. */
  public get attempts(): number {
    return this.count;
  }

  /** True solo en el fotograma en que empieza. */
  public get justStarted(): boolean {
    return this.started;
  }

  public start(): void {
    this.elapsed = 0;
    this.count++;
    this.started = true;
  }

  public update(dt: number): void {
    this.started = false;
    if (this.elapsed === null) return;
    const { parryWindowSeconds, parryRecoverySeconds } = GameConfig.combat;
    this.elapsed += dt;
    if (this.elapsed >= parryWindowSeconds + parryRecoverySeconds) this.cancel();
  }

  /** Resuelve un golpe entrante. Tras un éxito el jugador queda libre para contraatacar. */
  public resolve(isParryable: boolean): ParryResult {
    if (!this.isWindowOpen) return "fail";
    if (!isParryable) return "unparryable";
    this.cancel();
    return "success";
  }

  public cancel(): void {
    this.elapsed = null;
  }
}
