import { GameConfig } from "@/core/GameConfig";
import type { Enemy } from "@/enemies/Enemy";
import type { Player } from "@/player/Player";
import { DamageSystem } from "./DamageSystem";
import { isTargetInAttackArea } from "./HitDetection";

export type CombatEvent =
  | "parrySuccess"
  | "parryFailed"
  | "unparryableHit"
  | "playerHit"
  | "enemyHit"
  | "enemyCriticalHit"
  | "playerDied"
  | "enemyDied";

/**
 * Resuelve los golpes entre el jugador y los enemigos y avisa de lo ocurrido mediante eventos,
 * a los que se conectan la interfaz y, en la etapa 5, el sonido y los efectos.
 */
export class CombatSystem {
  private readonly damage = new DamageSystem();

  constructor(
    private readonly player: Player,
    private readonly enemies: readonly Enemy[],
    private readonly onEvent: (event: CombatEvent) => void,
  ) {}

  /** Llamar después de actualizar al jugador y a los enemigos. */
  public update(): void {
    for (const enemy of this.enemies) {
      if (enemy.health.isDead) continue;
      this.resolvePlayerAttack(enemy);
      this.resolveEnemyAttack(enemy);
    }
  }

  private resolvePlayerAttack(enemy: Enemy): void {
    const { player } = this;
    const { attack } = player.combat;
    if (player.stats.health.isDead || !attack.current || attack.phase !== "active") return;
    if (
      !isTargetInAttackArea(
        attack.current,
        player.position,
        player.facing,
        enemy.position,
        GameConfig.enemy.radius,
      ) ||
      !attack.registerHit(enemy)
    ) {
      return;
    }

    const isCritical = enemy.isVulnerable;
    this.damage.apply(enemy.health, {
      amount: attack.current.damage,
      multiplier: isCritical ? GameConfig.combat.vulnerableDamageMultiplier : 1,
      isParryable: attack.current.isParryable,
      sourceId: "player",
    });
    enemy.onHit();
    this.onEvent(isCritical ? "enemyCriticalHit" : "enemyHit");
    if (enemy.health.isDead) this.onEvent("enemyDied");
  }

  private resolveEnemyAttack(enemy: Enemy): void {
    const { player } = this;
    const attack = enemy.attack.current;
    if (player.stats.health.isDead || !attack || enemy.attack.phase !== "active") return;
    if (
      !isTargetInAttackArea(
        attack,
        enemy.position,
        enemy.facing,
        player.position,
        GameConfig.player.radius,
      ) ||
      !enemy.attack.registerHit(player)
    ) {
      return;
    }

    const { parry, weapons } = player.combat;
    const triedParry = parry.isBusy;
    const result = parry.resolve(attack.isParryable);
    const hit = { amount: attack.damage, isParryable: attack.isParryable, sourceId: enemy.id };

    if (result === "success") {
      enemy.becomeVulnerable();
      this.damage.apply(player.stats.health, {
        ...hit,
        multiplier: weapons.active.parryDamageLeakRatio,
      });
      this.onEvent("parrySuccess");
    } else {
      this.damage.apply(player.stats.health, hit);
      player.onHit();
      if (result === "unparryable") this.onEvent("unparryableHit");
      else this.onEvent(triedParry ? "parryFailed" : "playerHit");
    }
    if (player.stats.health.isDead) this.onEvent("playerDied");
  }
}
