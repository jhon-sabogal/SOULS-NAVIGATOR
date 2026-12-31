import type { SpellType } from "@/types";
import { SPELLS } from "./Spells";

/** Enfriamientos de los hechizos. Siguen corriendo aunque se lleve otra arma. */
export class SpellSystem {
  private readonly remaining: Record<SpellType, number> = {
    projectile: 0,
    fire: 0,
    electricity: 0,
    heal: 0,
  };

  /** Segundos que faltan para poder lanzarlo; 0 si está listo. */
  public getCooldown(spell: SpellType): number {
    return this.remaining[spell];
  }

  /** Fracción del enfriamiento que falta, de 0 (listo) a 1. */
  public getCooldownRatio(spell: SpellType): number {
    return this.remaining[spell] / SPELLS[spell].cooldownSeconds;
  }

  public startCooldown(spell: SpellType): void {
    this.remaining[spell] = SPELLS[spell].cooldownSeconds;
  }

  public update(dt: number): void {
    for (const spell of Object.keys(this.remaining) as SpellType[]) {
      this.remaining[spell] = Math.max(0, this.remaining[spell] - dt);
    }
  }

  public reset(): void {
    this.update(Infinity);
  }
}
