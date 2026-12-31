import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { Enemy } from "@/enemies/Enemy";
import type { Player } from "@/player/Player";
import type { AttackRunner } from "./AttackRunner";
import { DamageSystem } from "./DamageSystem";
import { isTargetInAttackArea } from "./HitDetection";

export type CombatEventType =
  | "swing"
  | "dodge"
  | "unparryableWarning"
  | "parrySuccess"
  | "parryFailed"
  | "unparryableHit"
  | "playerHit"
  | "enemyHit"
  | "enemyCriticalHit"
  | "playerDied"
  | "enemyDied";

export interface CombatEvent {
  type: CombatEventType;
  /** Punto del mundo donde ocurre. */
  position: Vector3;
  isHeavy: boolean;
}

/**
 * Resuelve los golpes entre el jugador y los enemigos y avisa de lo ocurrido mediante eventos,
 * a los que se conectan la interfaz, el sonido y los efectos.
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
    if (!this.player.stats.health.isDead) {
      this.announceAttack(this.player.combat.attack, this.player.position);
      if (this.player.combat.dodge.justStarted) {
        this.onEvent({ type: "dodge", position: this.player.position.clone(), isHeavy: false });
      }
    }
    for (const enemy of this.enemies) {
      if (enemy.health.isDead) continue;
      this.announceAttack(enemy.attack, enemy.position);
      this.resolvePlayerAttack(enemy);
      this.resolveEnemyAttack(enemy);
    }
  }

  private announceAttack(runner: AttackRunner, position: Vector3): void {
    const attack = runner.current;
    if (!attack) return;
    const event = { position: position.clone(), isHeavy: attack.kind !== "light" };
    if (runner.justStarted && !attack.isParryable) {
      this.onEvent({ ...event, type: "unparryableWarning" });
    }
    if (runner.justReleased) this.onEvent({ ...event, type: "swing" });
  }

  /** Punto de contacto: la superficie del objetivo que da al atacante, a la altura del pecho. */
  private getContactPoint(attacker: Vector3, target: Vector3, targetRadius: number): Vector3 {
    const direction = attacker.subtract(target);
    direction.y = 0;
    direction.normalize().scaleInPlace(targetRadius);
    return target.add(direction).addInPlaceFromFloats(0, GameConfig.combat.impactHeight, 0);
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
    const event = {
      position: this.getContactPoint(player.position, enemy.position, GameConfig.enemy.radius),
      isHeavy: attack.current.kind !== "light",
    };
    this.damage.apply(enemy.health, {
      amount: attack.current.damage,
      multiplier: isCritical ? GameConfig.combat.vulnerableDamageMultiplier : 1,
      isParryable: attack.current.isParryable,
      sourceId: "player",
    });
    enemy.onHit();
    this.onEvent({ ...event, type: isCritical ? "enemyCriticalHit" : "enemyHit" });
    if (enemy.health.isDead) this.onEvent({ ...event, type: "enemyDied" });
  }

  private resolveEnemyAttack(enemy: Enemy): void {
    const { player } = this;
    const attack = enemy.attack.current;
    if (player.stats.health.isDead || !attack || enemy.attack.phase !== "active") return;
    // No se registra como impacto: si la invulnerabilidad acaba antes que el golpe, aún alcanza.
    if (player.combat.dodge.isInvulnerable) return;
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
    const event = {
      position: this.getContactPoint(enemy.position, player.position, GameConfig.player.radius),
      isHeavy: attack.kind !== "light",
    };
    const hit = { amount: attack.damage, isParryable: attack.isParryable, sourceId: enemy.id };

    if (result === "success") {
      enemy.becomeVulnerable();
      player.onParrySuccess();
      this.damage.apply(player.stats.health, {
        ...hit,
        multiplier: weapons.active.parryDamageLeakRatio,
      });
      this.onEvent({ ...event, type: "parrySuccess" });
    } else {
      this.damage.apply(player.stats.health, hit);
      player.onHit();
      if (result === "unparryable") this.onEvent({ ...event, type: "unparryableHit" });
      else this.onEvent({ ...event, type: triedParry ? "parryFailed" : "playerHit" });
    }
    if (player.stats.health.isDead) this.onEvent({ ...event, type: "playerDied" });
  }
}
