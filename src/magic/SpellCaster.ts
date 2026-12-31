import { Vector3 } from "@babylonjs/core";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { CombatEvent } from "@/combat/CombatEvents";
import { isTargetInAttackArea } from "@/combat/HitDetection";
import { GameConfig } from "@/core/GameConfig";
import type { Enemy } from "@/enemies/Enemy";
import type { Player } from "@/player/Player";
import type { SpellType } from "@/types";
import type { ProjectileImpact, ProjectileKind, ProjectileSystem } from "./ProjectileSystem";

/** Aplica el daño de un golpe del jugador a un enemigo. */
export type DamageEnemy = (enemy: Enemy, attack: AttackDefinition, position: Vector3) => void;

/** Convierte los lanzamientos del jugador en proyectiles, rayos y curación. */
export class SpellCaster {
  constructor(
    private readonly player: Player,
    private readonly enemies: readonly Enemy[],
    private readonly projectiles: ProjectileSystem,
    private readonly damageEnemy: DamageEnemy,
    private readonly onEvent: (event: CombatEvent) => void,
  ) {}

  /** `castIndex` numera los lanzamientos de un mismo ataque, para abrir en abanico las ráfagas. */
  public cast(spell: SpellType, attack: AttackDefinition, castIndex: number): void {
    const isUltimate = attack.kind === "ultimate";
    if (!isUltimate) this.player.combat.spells.startCooldown(spell);
    const origin = this.getCastOrigin();
    this.onEvent({ type: "spellCast", position: origin, isHeavy: attack.kind !== "light", spell });

    switch (spell) {
      case "projectile":
      case "fire":
        this.launch(spell, attack, origin, isUltimate ? this.getFanAngle(castIndex) : 0);
        break;
      case "electricity":
        this.strikeWithLightning(attack, origin);
        break;
      case "heal":
        this.player.stats.health.heal(GameConfig.magic.healAmount);
        this.onEvent({
          type: "playerHealed",
          position: this.player.position.add(new Vector3(0, 1, 0)),
          isHeavy: false,
          spell,
        });
        break;
    }
  }

  /** Mueve los proyectiles y resuelve sus impactos. */
  public update(dt: number): void {
    for (const impact of this.projectiles.update(dt)) {
      if (impact.kind === "fire") this.explode(impact);
      else if (impact.enemy && !impact.enemy.health.isDead) {
        this.damageEnemy(impact.enemy, impact.attack, impact.position);
      }
    }
  }

  private launch(
    kind: ProjectileKind,
    attack: AttackDefinition,
    origin: Vector3,
    fanAngle: number,
  ): void {
    const target = this.findTarget(attack);
    const direction = target
      ? target.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0)).subtract(origin)
      : this.getForward();
    direction.normalize();
    if (fanAngle !== 0) {
      const { x, z } = direction;
      direction.x = x * Math.cos(fanAngle) + z * Math.sin(fanAngle);
      direction.z = z * Math.cos(fanAngle) - x * Math.sin(fanAngle);
    }
    this.projectiles.launch({ kind, attack, origin, direction, target });
  }

  private explode({ attack, position }: ProjectileImpact): void {
    this.onEvent({ type: "fireExplosion", position, isHeavy: true, spell: "fire" });
    const reach = GameConfig.magic.explosionRadius + GameConfig.enemy.radius;
    for (const enemy of this.enemies) {
      const { x, z } = enemy.position;
      if (enemy.health.isDead || Math.hypot(x - position.x, z - position.z) > reach) continue;
      this.damageEnemy(enemy, attack, position);
      if (!enemy.health.isDead) enemy.burn.apply();
    }
  }

  private strikeWithLightning(attack: AttackDefinition, origin: Vector3): void {
    const event = { type: "lightningBolt", position: origin, isHeavy: true } as const;
    const targets = this.enemies.filter((enemy) => this.isReachable(enemy, attack, origin));
    if (targets.length === 0) {
      const target = origin.add(this.getForward().scaleInPlace(attack.range));
      this.onEvent({ ...event, spell: "electricity", target });
      return;
    }
    for (const enemy of targets) {
      const target = enemy.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0));
      this.onEvent({ ...event, spell: "electricity", target });
      this.damageEnemy(enemy, attack, target);
    }
  }

  /** Enemigo más centrado dentro del cono del hechizo, o null si no hay ninguno. */
  private findTarget(attack: AttackDefinition): Enemy | null {
    const origin = this.getCastOrigin();
    const forward = this.getForward();
    let best: Enemy | null = null;
    let bestAlignment = -1;
    for (const enemy of this.enemies) {
      if (!this.isReachable(enemy, attack, origin)) continue;
      const direction = enemy.position.subtract(this.player.position);
      direction.y = 0;
      const alignment = Vector3.Dot(direction.normalize(), forward);
      if (alignment <= bestAlignment) continue;
      best = enemy;
      bestAlignment = alignment;
    }
    return best;
  }

  private isReachable(enemy: Enemy, attack: AttackDefinition, origin: Vector3): boolean {
    const { player } = this;
    if (enemy.health.isDead) return false;
    const chest = enemy.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0));
    return (
      isTargetInAttackArea(
        attack,
        player.position,
        player.facing,
        enemy.position,
        GameConfig.enemy.radius,
      ) && !this.projectiles.isBlocked(origin, chest)
    );
  }

  private getForward(): Vector3 {
    const { facing } = this.player;
    return new Vector3(Math.sin(facing), 0, Math.cos(facing));
  }

  /** Dentro del cuerpo, para que un hechizo a quemarropa o contra un muro no lo atraviese. */
  private getCastOrigin(): Vector3 {
    return this.player.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0));
  }

  private getFanAngle(castIndex: number): number {
    return (castIndex % 2 === 0 ? 1 : -1) * GameConfig.magic.ultimateFanRadians;
  }
}
