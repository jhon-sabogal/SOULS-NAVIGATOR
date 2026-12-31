import { GameConfig } from "@/core/GameConfig";
import type { AttributePoints, AttributeType } from "@/types";

/** Nivel del jugador: cada nivel es un punto de mejora en vida o en stamina. */
export class LevelSystem {
  private readonly points: AttributePoints = { health: 0, stamina: 0 };

  public get attributes(): Readonly<AttributePoints> {
    return this.points;
  }

  public get level(): number {
    return 1 + this.points.health + this.points.stamina;
  }

  /** Experiencia que cuesta el siguiente nivel. */
  public get nextLevelCost(): number {
    const { baseCost, costGrowth } = GameConfig.progression;
    return Math.round(baseCost * costGrowth ** (this.level - 1));
  }

  public isMaxed(attribute: AttributeType): boolean {
    return this.points[attribute] >= GameConfig.progression.maxPointsPerAttribute;
  }

  /** Valor máximo de la estadística, sumando `extraPoints` a los puntos actuales. */
  public getStatMax(attribute: AttributeType, extraPoints = 0): number {
    const { player, progression } = GameConfig;
    const base = attribute === "health" ? player.maxHealth : player.maxStamina;
    return base + (this.points[attribute] + extraPoints) * progression.gainPerPoint[attribute];
  }

  public raise(attribute: AttributeType): void {
    this.points[attribute]++;
  }

  public set({ health, stamina }: AttributePoints): void {
    this.points.health = health;
    this.points.stamina = stamina;
  }
}
