import type { DamageInfo } from "@/types";
import type { HealthSystem } from "./HealthSystem";

/** Único punto por el que se aplica daño a una entidad. */
export class DamageSystem {
  public computeDamage(info: DamageInfo): number {
    // Con décimas: así cada punto de Fuerza, Destreza o Magia se nota también en los golpes pequeños.
    return Math.max(0, Math.round(info.amount * (info.multiplier ?? 1) * 10) / 10);
  }

  /** Aplica el daño y devuelve la cantidad resultante. */
  public apply(health: HealthSystem, info: DamageInfo): number {
    const damage = this.computeDamage(info);
    health.takeDamage(damage);
    return damage;
  }
}
