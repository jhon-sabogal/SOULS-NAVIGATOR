import { Color3, type Color4 } from "@babylonjs/core";
import type { AttackRunner } from "@/combat/AttackRunner";
import { damp } from "@/core/MathUtils";

/** Código de colores del combate, igual para todos: dorado admite parry, rojo no. */
export const PARRYABLE = new Color3(1, 0.74, 0.18);
export const UNPARRYABLE = new Color3(1, 0.06, 0.04);
/** Azul: descubierto tras un parry. Violeta: aturdido. */
export const VULNERABLE = new Color3(0.2, 0.72, 1);
export const STUNNED = new Color3(0.66, 0.42, 1);
const BURNING = new Color3(1, 0.4, 0.06);
const HIT = Color3.White();

const FADE_RATE = 14;

export interface CombatState {
  /** Ataque en curso, si lo hay. */
  attack: AttackRunner | null;
  isVulnerable: boolean;
  isStunned: boolean;
  isBurning: boolean;
  isHit: boolean;
}

/** Luz que envuelve a un enemigo y dice en qué estado está, incluso de espaldas o con el arma tapada. */
export class CombatLight {
  private time = 0;

  constructor(
    /** Color y, en `a`, intensidad de la luz del material. */
    private readonly light: Color4,
    /** Cuánto se tiñe el cuerpo al atacar, de 0 a 1. */
    private readonly attackStrength: number,
  ) {}

  public update(dt: number, { attack, isVulnerable, isStunned, isBurning, isHit }: CombatState): void {
    this.time += dt;
    if (isHit) this.glow(HIT, 0.8, 1);
    else if (isVulnerable) this.glow(VULNERABLE, 0.85, damp(FADE_RATE, dt));
    else if (isStunned) this.glow(STUNNED, 0.8, damp(FADE_RATE, dt));
    else if (attack?.current && attack.phase !== "recovery") {
      const charge = attack.phase === "windup" ? attack.phaseProgress : 1;
      const { isParryable } = attack.current;
      const pulse = isParryable ? 1 : 0.8 + 0.2 * Math.sin(this.time * 30);
      this.glow(isParryable ? PARRYABLE : UNPARRYABLE, charge * pulse * this.attackStrength, damp(40, dt));
    } else if (isBurning) this.glow(BURNING, 0.5, damp(FADE_RATE, dt));
    else this.light.a *= 1 - damp(FADE_RATE, dt);
  }

  public clear(): void {
    this.light.a = 0;
  }

  private glow({ r, g, b }: Color3, strength: number, rate: number): void {
    const { light } = this;
    // Apagada no tiene color del que partir.
    const blend = light.a < 0.02 ? 1 : rate;
    light.r += (r - light.r) * blend;
    light.g += (g - light.g) * blend;
    light.b += (b - light.b) * blend;
    light.a += (strength - light.a) * rate;
  }
}
