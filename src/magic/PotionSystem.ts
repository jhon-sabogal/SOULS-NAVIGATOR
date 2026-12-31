import type { AttackDefinition } from "@/combat/AttackTypes";
import { GameConfig } from "@/core/GameConfig";

/** Beber se ejecuta como un ataque sin golpe: si lo interrumpen antes de terminar, no se gasta. */
export const DRINK_POTION: AttackDefinition = {
  id: "drink_potion",
  kind: "light",
  damage: 0,
  staminaCost: 0,
  windupSeconds: 0.65,
  activeSeconds: 0.08,
  recoverySeconds: 0.35,
  range: 0,
  arcDegrees: 0,
  usesPotion: true,
  animation: "drink",
  isParryable: true,
};

/** Pociones de curación; se rellenan al descansar o al morir. */
export class PotionSystem {
  private capacity: number = GameConfig.potions.max;
  private count: number = GameConfig.potions.max;

  public get max(): number {
    return this.capacity;
  }

  /** Pociones de más ganadas a los jefes; las nuevas llegan ya llenas. */
  public setBonus(bonus: number): void {
    const capacity = GameConfig.potions.max + bonus;
    this.count = Math.max(0, this.count + capacity - this.capacity);
    this.capacity = capacity;
  }

  public get remaining(): number {
    return this.count;
  }

  /** Gasta una poción; devuelve false si no quedan. */
  public tryConsume(): boolean {
    if (this.count <= 0) return false;
    this.count--;
    return true;
  }

  public refill(): void {
    this.count = this.max;
  }
}
