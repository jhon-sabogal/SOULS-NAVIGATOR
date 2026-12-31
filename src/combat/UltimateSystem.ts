import { GameConfig } from "@/core/GameConfig";

/** Barra de la definitiva: se carga al infligir daño y al acertar parries, y se gasta entera. */
export class UltimateSystem {
  public readonly max = GameConfig.ultimate.maxCharge;
  private value = 0;

  public get current(): number {
    return this.value;
  }

  public get isReady(): boolean {
    return this.value >= this.max;
  }

  /** Devuelve true si con esta carga se acaba de llenar. */
  public addDamage(damage: number): boolean {
    return this.add(damage * GameConfig.ultimate.chargePerDamage);
  }

  /** Devuelve true si con esta carga se acaba de llenar. */
  public addParry(): boolean {
    return this.add(GameConfig.ultimate.chargePerParry);
  }

  /** Gasta la barra; devuelve false si aún no estaba llena. */
  public trySpend(): boolean {
    if (!this.isReady) return false;
    this.value = 0;
    return true;
  }

  public reset(): void {
    this.value = 0;
  }

  private add(amount: number): boolean {
    const wasReady = this.isReady;
    this.value = Math.min(this.max, this.value + amount);
    return !wasReady && this.isReady;
  }
}
