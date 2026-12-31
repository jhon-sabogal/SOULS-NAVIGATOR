import { GameConfig } from "@/core/GameConfig";

/**
 * Ritmo de combate: cada golpe o parry seguido del anterior hace que las definitivas se carguen más
 * deprisa. Se pierde al recibir daño o al dejar pasar demasiado tiempo.
 */
export class CombatRhythm {
  private chain = 0;
  private timeLeft = 0;

  /** Factor sobre la carga de las definitivas; 1 sin ritmo. */
  public get multiplier(): number {
    return 1 + this.level * GameConfig.ultimate.rhythm.maxBonus;
  }

  /** De 0 (sin ritmo) a 1 (al máximo). */
  public get level(): number {
    const { stepBonus, maxBonus } = GameConfig.ultimate.rhythm;
    return Math.min(1, (Math.max(0, this.chain - 1) * stepBonus) / maxBonus);
  }

  public register(): void {
    this.chain++;
    this.timeLeft = GameConfig.ultimate.rhythm.seconds;
  }

  public update(dt: number): void {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) this.break();
  }

  public break(): void {
    this.chain = 0;
    this.timeLeft = 0;
  }
}
