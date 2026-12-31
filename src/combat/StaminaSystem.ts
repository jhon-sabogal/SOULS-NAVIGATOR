import { GameConfig } from "@/core/GameConfig";

/**
 * Stamina con regeneración tras un retardo. Basta tener algo de stamina para actuar, pero al llegar
 * a cero se entra en agotamiento y no se puede atacar ni hacer parry hasta recuperar una parte.
 */
export class StaminaSystem {
  private value: number;
  private regenDelay = 0;
  private exhausted = false;

  constructor(private maximum: number) {
    this.value = maximum;
  }

  public get max(): number {
    return this.maximum;
  }

  public setMax(max: number): void {
    this.value = Math.min(max, this.value + Math.max(0, max - this.maximum));
    this.maximum = max;
  }

  public get current(): number {
    return this.value;
  }

  public get isExhausted(): boolean {
    return this.exhausted;
  }

  /** Gasta stamina si se puede actuar; devuelve false si el jugador está agotado. */
  public trySpend(cost: number): boolean {
    if (this.exhausted) return false;
    this.value = Math.max(0, this.value - cost);
    this.regenDelay = GameConfig.player.staminaRegenDelay;
    if (this.value === 0) this.exhausted = true;
    return true;
  }

  public update(dt: number): void {
    if (this.regenDelay > 0) {
      this.regenDelay -= dt;
      return;
    }
    const cfg = GameConfig.player;
    this.value = Math.min(this.max, this.value + cfg.staminaRegenRate * dt);
    if (this.value >= this.max * cfg.exhaustionRecoveryRatio) this.exhausted = false;
  }

  public reset(): void {
    this.value = this.max;
    this.regenDelay = 0;
    this.exhausted = false;
  }
}
