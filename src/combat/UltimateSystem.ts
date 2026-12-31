import { GameConfig } from "@/core/GameConfig";

/**
 * Carga de la definitiva de un arma: sube al infligir daño con ella y al acertar parries, y se gasta
 * entera. Cada arma tiene la suya.
 */
export class UltimateSystem {
  public readonly max = GameConfig.ultimate.maxCharge;
  private value = 0;

  public get current(): number {
    return this.value;
  }

  /** De 0 a 1. */
  public get chargeRatio(): number {
    return this.value / this.max;
  }

  public get isReady(): boolean {
    return this.value >= this.max;
  }

  /** `rhythm` es el factor del ritmo de combate. Devuelve true si se acaba de llenar. */
  public addDamage(damage: number, rhythm: number): boolean {
    return this.add(damage * GameConfig.ultimate.chargePerDamage * rhythm);
  }

  /** `isBreak`: ha dejado vulnerable al rival, en vez de solo desviar el golpe. */
  public addParry(rhythm: number, isBreak: boolean): boolean {
    const { chargePerParry, chargePerDeflect } = GameConfig.ultimate;
    return this.add((isBreak ? chargePerParry : chargePerDeflect) * rhythm);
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
