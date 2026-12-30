import { GameConfig } from "@/core/GameConfig";

export type ParryResult = "success" | "fail" | "unparryable";

export type ParryPhase = "window" | "recovery";

/**
 * Parry con una ventana breve de éxito seguida de una recuperación en la que se queda expuesto.
 * La ventana es igual para las tres armas; el daño que deja pasar la varita lo define cada arma.
 */
export class ParrySystem {
  /** Segundos desde que empezó el parry, o null si no hay ninguno en curso. */
  private elapsed: number | null = null;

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

  public start(): void {
    this.elapsed = 0;
  }

  public update(dt: number): void {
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
