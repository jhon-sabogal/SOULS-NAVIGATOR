import type { AttackDefinition } from "@/combat/AttackTypes";
import { GameConfig } from "@/core/GameConfig";

export type EnemyState =
  | "idle"
  | "chase"
  | "windup"
  | "attack"
  | "recovery"
  | "staggered"
  | "dead";

/**
 * Decide cuándo y con qué atacar, recorriendo un patrón fijo y por tanto aprendible.
 * Etapa 4: persecución. Etapa 6: fases de los jefes.
 */
export class EnemyAI {
  private cooldown: number = GameConfig.enemy.attackCooldownSeconds;
  private patternIndex = 0;

  constructor(private readonly pattern: readonly AttackDefinition[]) {}

  /** Llamar solo cuando el enemigo está libre. Devuelve el ataque que debe empezar, si toca. */
  public chooseAttack(dt: number, distanceToPlayer: number): AttackDefinition | null {
    this.cooldown -= dt;
    if (this.cooldown > 0 || distanceToPlayer > GameConfig.enemy.attackTriggerDistance) return null;

    const attack = this.pattern[this.patternIndex];
    this.patternIndex = (this.patternIndex + 1) % this.pattern.length;
    this.cooldown = GameConfig.enemy.attackCooldownSeconds;
    return attack;
  }

  public reset(): void {
    this.cooldown = GameConfig.enemy.attackCooldownSeconds;
    this.patternIndex = 0;
  }
}
