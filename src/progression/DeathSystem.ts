import { GameConfig } from "@/core/GameConfig";
import type { DroppedExperience, Position } from "@/types";

/**
 * Experiencia que queda en el lugar de la muerte. Solo se conserva la última: si se muere otra vez
 * antes de recuperarla, se pierde para siempre.
 */
export class DeathSystem {
  private current: DroppedExperience | null = null;

  public get dropped(): DroppedExperience | null {
    return this.current;
  }

  public set(dropped: DroppedExperience | null): void {
    this.current = dropped;
  }

  /** Sustituye a la pérdida anterior, aunque ahora no se llevara nada encima. */
  public drop(amount: number, { x, y, z }: Position): void {
    this.current = amount > 0 ? { amount, position: { x, y, z } } : null;
  }

  /** Devuelve la experiencia recuperada; 0 si no hay ninguna al alcance. */
  public tryRecover({ x, y, z }: Position): number {
    if (!this.current) return 0;
    const { amount, position } = this.current;
    const distance = Math.hypot(x - position.x, y - position.y, z - position.z);
    if (distance > GameConfig.progression.recoverDistance) return 0;
    this.current = null;
    return amount;
  }
}
