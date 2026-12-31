import { HealthSystem } from "@/combat/HealthSystem";
import { StaminaSystem } from "@/combat/StaminaSystem";
import { computeStats, createEmptyPoints, type DerivedStats } from "@/progression/Attributes";

/** Vida, stamina y valores de combate del jugador, según los puntos que haya repartido. */
export class PlayerStats {
  private values: DerivedStats = computeStats(createEmptyPoints());
  public readonly health = new HealthSystem(this.values.maxHealth);
  public readonly stamina = new StaminaSystem(this.values.maxStamina, this.values.staminaRegen);

  public get derived(): Readonly<DerivedStats> {
    return this.values;
  }

  public apply(values: DerivedStats): void {
    this.values = values;
    this.health.setMax(values.maxHealth);
    this.stamina.setMax(values.maxStamina);
    this.stamina.regenRate = values.staminaRegen;
  }

  public reset(): void {
    this.health.reset();
    this.stamina.reset();
  }
}
