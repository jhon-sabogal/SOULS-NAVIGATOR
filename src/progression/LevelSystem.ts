import { GameConfig } from "@/core/GameConfig";
import type { AttributePoints, AttributeType } from "@/types";
import { createEmptyPoints } from "./Attributes";

/** Nivel del jugador: cada nivel es un punto de mejora en uno de los atributos. */
export class LevelSystem {
  private points: AttributePoints = createEmptyPoints();

  public get attributes(): Readonly<AttributePoints> {
    return this.points;
  }

  public get level(): number {
    return 1 + Object.values(this.points).reduce((sum, points) => sum + points, 0);
  }

  /** Experiencia que cuesta el siguiente nivel. */
  public get nextLevelCost(): number {
    const { baseCost, costGrowth } = GameConfig.progression;
    return Math.round(baseCost * costGrowth ** (this.level - 1));
  }

  public isMaxed(attribute: AttributeType): boolean {
    return this.points[attribute] >= GameConfig.progression.maxPointsPerAttribute;
  }

  /** Reparto que quedaría con un punto más. */
  public getRaised(attribute: AttributeType): AttributePoints {
    return { ...this.points, [attribute]: this.points[attribute] + 1 };
  }

  public set(points: Readonly<AttributePoints>): void {
    this.points = { ...points };
  }
}
