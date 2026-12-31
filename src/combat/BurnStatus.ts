import { GameConfig } from "@/core/GameConfig";

/** Quemadura: daño repartido en pulsos. Volver a aplicarla la renueva, no la acumula. */
export class BurnStatus {
  private pulsesLeft = 0;
  private untilNext = 0;

  public get isActive(): boolean {
    return this.pulsesLeft > 0;
  }

  public apply(): void {
    // Si ya ardía se respeta el ritmo de los pulsos.
    if (!this.isActive) this.untilNext = GameConfig.magic.burn.intervalSeconds;
    this.pulsesLeft = GameConfig.magic.burn.pulses;
  }

  /** Devuelve el daño que toca aplicar en este fotograma. */
  public update(dt: number): number {
    if (!this.isActive) return 0;
    this.untilNext -= dt;
    if (this.untilNext > 0) return 0;
    this.untilNext += GameConfig.magic.burn.intervalSeconds;
    this.pulsesLeft--;
    return GameConfig.magic.burn.damagePerPulse;
  }

  public clear(): void {
    this.pulsesLeft = 0;
  }
}
