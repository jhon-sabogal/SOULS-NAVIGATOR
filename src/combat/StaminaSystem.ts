import { GameConfig } from "@/core/GameConfig";

/**
 * Stamina con regeneración tras un retardo. Basta tener algo de stamina para actuar, pero al llegar
 * a cero se entra en agotamiento y no se puede atacar ni hacer parry hasta recuperar una parte.
 */
export class StaminaSystem {
  private value: number;
  private regenDelay = 0;
  private exhausted = false;

  /** `regenRate` es lo que se recupera por segundo. */
  constructor(
    private maximum: number,
    public regenRate: number,
  ) {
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

  /** Gasto continuo, como el de correr; mientras dura no se recupera nada. */
  public drain(amount: number): void {
    this.value = Math.max(0, this.value - amount);
    this.regenDelay = Math.max(this.regenDelay, GameConfig.player.staminaRunRegenDelay);
    if (this.value === 0) this.exhausted = true;
  }

  public update(dt: number): void {
    if (this.regenDelay > 0) {
      this.regenDelay -= dt;
      return;
    }
    this.value = Math.min(this.max, this.value + this.regenRate * dt);
    if (this.value >= this.max * GameConfig.player.exhaustionRecoveryRatio) this.exhausted = false;
  }

  public reset(): void {
    this.value = this.max;
    this.regenDelay = 0;
    this.exhausted = false;
  }
}
