import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { EnemyOrbs } from "@/enemies/EnemyOrbs";
import type { ProjectileSystem } from "@/magic/ProjectileSystem";
import { SpellCaster } from "@/magic/SpellCaster";
import type { Player } from "@/player/Player";
import type { AttackRunner } from "./AttackRunner";
import type { AttackDefinition } from "./AttackTypes";
import type { CombatEvent, CombatEventType } from "./CombatEvents";
import { DamageSystem } from "./DamageSystem";
import { isTargetInAttackArea } from "./HitDetection";
import type { Opponent } from "./Opponent";

const isMelee = (attack: AttackDefinition): boolean => 
  !attack.spell && !attack.usesPotion && !attack.orbSpeed;

/** Resuelve los golpes entre el jugador y sus rivales y avisa de lo ocurrido mediante eventos. */
export class CombatSystem {
  private readonly damage = new DamageSystem();
  private readonly spellCaster: SpellCaster;
  private castIndex = 0;

  constructor(
    private readonly player: Player,
    private readonly enemies: readonly Opponent[],
    private readonly projectiles: ProjectileSystem,
    private readonly orbs: EnemyOrbs,
    private readonly onEvent: (event: CombatEvent) => void,
  ) {
    this.spellCaster = new SpellCaster(
      player,
      enemies,
      projectiles,
      this.resolvePlayerHit,
      onEvent,
    );
  }

  /** Llamar después de actualizar al jugador y a los enemigos. */
  public update(dt: number): void {
    if (!this.player.stats.health.isDead) {
      this.announcePlayerActions();
      this.castSpells();
      this.drinkPotion();
    }
    this.spellCaster.update(dt);
    for (const enemy of this.enemies) {
      if (enemy.health.isDead) continue;
      this.announceAttack(enemy.attack, enemy.position, enemy);
      this.applyBurn(enemy, dt);
      this.resolvePlayerAttack(enemy);
      this.launchOrb(enemy);
      this.resolveEnemyAttack(enemy);
    }
    this.updateOrbs(dt);
  }

  /** Retira los proyectiles en vuelo. */
  public reset(): void {
    this.projectiles.clear();
    this.orbs.clear();
  }

  private launchOrb(enemy: Opponent): void {
    const { current, newHits } = enemy.attack;
    if (!current?.orbSpeed || newHits === 0) return;
    const position = this.orbs.launch(enemy, current, this.player.position);
    this.onEvent({ type: "spellCast", position, isHeavy: false, spell: "projectile" });
  }

  private updateOrbs(dt: number): void {
    const { player } = this;
    const canBeHit = !player.stats.health.isDead && !player.combat.isInvulnerable;
    for (const { enemy, attack, position } of this.orbs.update(dt, canBeHit ? player : null)) {
      // Dos orbes a la vez: el segundo no puede matar otra vez.
      if (!player.stats.health.isDead) this.resolveEnemyHit(enemy, attack, position);
    }
  }

  private announcePlayerActions(): void {
    const { attack, dodge, weapons, lastRefusal } = this.player.combat;
    this.announceAttack(attack, this.player.position);
    if (dodge.justStarted) this.emitAtPlayer("dodge");
    if (weapons.justSwitched) this.emitAtPlayer("weaponSwitch");
    if (lastRefusal) this.emitAtPlayer("actionRefused", { refusal: lastRefusal });
    if (attack.current?.kind !== "ultimate") return;
    if (attack.justStarted) this.emitAtPlayer("ultimateStart", { isHeavy: true });
    if (attack.newHits > 0 && attack.current.arcDegrees >= 360) {
      this.emitAtPlayer("ultimateSlam", { isHeavy: true });
    }
  }

  private emitAtPlayer(type: CombatEventType, extra: Partial<CombatEvent> = {}): void {
    const position = this.player.position.clone();
    this.onEvent({ type, position, isHeavy: false, ...extra });
  }

  private announceAttack(runner: AttackRunner, position: Vector3, enemy?: Opponent): void {
    const attack = runner.current;
    if (!attack) return;
    const event = { position: position.clone(), isHeavy: attack.kind !== "light", enemy };
    if (runner.justStarted && !attack.isParryable) {
      this.onEvent({ ...event, type: "unparryableWarning" });
    }
    if (runner.newHits > 0 && isMelee(attack)) {
      // Las ráfagas suenan como golpes ligeros, uno por estocada.
      this.onEvent({ ...event, isHeavy: event.isHeavy && !attack.hitCount, type: "swing" });
    }
  }

  private castSpells(): void {
    const { attack } = this.player.combat;
    if (attack.justStarted) this.castIndex = 0;
    if (!attack.current?.spell) return;
    for (let i = 0; i < attack.newHits; i++) {
      this.spellCaster.cast(attack.current.spell, attack.current, this.castIndex++);
    }
  }

  private drinkPotion(): void {
    const { attack, potions } = this.player.combat;
    if (!attack.current?.usesPotion || attack.newHits === 0 || !potions.tryConsume()) return;
    this.player.stats.health.heal(GameConfig.potions.healAmount);
    this.emitAtPlayer("potionDrunk");
  }

  private applyBurn(enemy: Opponent, dt: number): void {
    const amount = enemy.burn.update(dt);
    if (amount <= 0 || enemy.isProtected) return;
    const position = enemy.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0));
    this.dealDamage(enemy, amount, 1, true);
    this.onEvent({ type: "burnTick", position, isHeavy: false, spell: "fire", enemy });
    if (enemy.health.isDead) {
      this.onEvent({ type: "enemyDied", position, isHeavy: false, enemy });
    }
  }

  /** Punto de contacto: la superficie del objetivo que da al atacante, a la altura del pecho. */
  private getContactPoint(attacker: Vector3, target: Vector3, targetRadius: number): Vector3 {
    const direction = attacker.subtract(target);
    direction.y = 0;
    direction.normalize().scaleInPlace(targetRadius);
    return target.add(direction).addInPlaceFromFloats(0, GameConfig.combat.impactHeight, 0);
  }

  private resolvePlayerAttack(enemy: Opponent): void {
    const { player } = this;
    const { attack } = player.combat;
    if (player.stats.health.isDead || enemy.health.isDead) return;
    if (!attack.current || !isMelee(attack.current) || attack.phase !== "active") return;
    const { radius } = enemy;
    if (
      !isTargetInAttackArea(
        attack.current,
        player.position,
        player.facing,
        enemy.position,
        radius,
      ) ||
      !attack.registerHit(enemy)
    ) {
      return;
    }
    this.resolvePlayerHit(
      enemy,
      attack.current,
      this.getContactPoint(player.position, enemy.position, radius),
    );
  }

  /** Un golpe o hechizo del jugador alcanza a un enemigo. */
  private readonly resolvePlayerHit = (
    enemy: Opponent,
    attack: AttackDefinition,
    position: Vector3,
  ): void => {
    const isCritical = enemy.isVulnerable;
    const event = {
      position,
      isHeavy: attack.kind !== "light" && !attack.hitCount,
      spell: attack.spell,
      enemy,
    };
    if (enemy.isProtected) {
      this.onEvent({ ...event, type: "enemyProtected" });
      return;
    }
    this.dealDamage(
      enemy,
      attack.damage,
      isCritical ? GameConfig.combat.vulnerableDamageMultiplier : 1,
      // Si no, una definitiva cargaría buena parte de la siguiente.
      attack.kind !== "ultimate",
    );
    if (attack.stunSeconds && !enemy.health.isDead) enemy.stun(attack.stunSeconds);
    this.onEvent({ ...event, type: isCritical ? "enemyCriticalHit" : "enemyHit" });
    if (enemy.health.isDead) this.onEvent({ ...event, type: "enemyDied" });
  };

  private dealDamage(
    enemy: Opponent,
    amount: number,
    multiplier: number,
    chargesUltimate: boolean,
  ): void {
    const before = enemy.health.current;
    this.damage.apply(enemy.health, { amount, multiplier, isParryable: true, sourceId: "player" });
    enemy.onHit();
    // Cuenta la vida quitada de verdad, no lo que sobre del golpe final.
    const dealt = before - enemy.health.current;
    if (chargesUltimate && this.player.combat.ultimate.addDamage(dealt)) {
      this.emitAtPlayer("ultimateReady");
    }
  }

  private resolveEnemyAttack(enemy: Opponent): void {
    const { player } = this;
    const { current: attack, phase, activeSpan } = enemy.attack;
    if (player.stats.health.isDead || !attack || !isMelee(attack)) return;
    // Las ondas también cuentan en el fotograma en que terminan, para llegar hasta el borde.
    const isStriking =
      phase === "active" || (attack.area?.shape === "wave" && activeSpan[1] > activeSpan[0]);
    if (!isStriking) return;
    // No se registra como impacto: si la invulnerabilidad acaba antes que el golpe, aún alcanza.
    if (player.combat.isInvulnerable) return;
    if (
      !isTargetInAttackArea(
        attack,
        enemy.position,
        enemy.facing,
        player.position,
        GameConfig.player.radius,
        { from: enemy.previousPosition, activeSpan },
      ) ||
      !enemy.attack.registerHit(player)
    ) {
      return;
    }
    const { radius } = GameConfig.player;
    this.resolveEnemyHit(
      enemy,
      attack,
      this.getContactPoint(enemy.position, player.position, radius),
    );
  }

  /** Un golpe u orbe alcanza al jugador, que quizá lo desvíe. */
  private resolveEnemyHit(enemy: Opponent, attack: AttackDefinition, position: Vector3): void {
    const { player } = this;
    const { parry, weapons, ultimate } = player.combat;
    const triedParry = parry.isBusy;
    const result = parry.resolve(attack.isParryable);
    const event = { position, isHeavy: attack.kind !== "light", enemy };
    const hit = { amount: attack.damage, isParryable: attack.isParryable, sourceId: enemy.id };

    if (result === "success") {
      enemy.becomeVulnerable();
      player.onParrySuccess();
      this.damage.apply(player.stats.health, {
        ...hit,
        multiplier: weapons.active.stats.parryDamageLeakRatio,
      });
      this.onEvent({ ...event, type: "parrySuccess" });
      if (ultimate.addParry()) this.emitAtPlayer("ultimateReady");
      // La varita deja pasar daño: el parry podría ser mortal.
      if (player.stats.health.isDead) player.onHit();
    } else {
      this.damage.apply(player.stats.health, hit);
      player.onHit();
      if (result === "unparryable") this.onEvent({ ...event, type: "unparryableHit" });
      else this.onEvent({ ...event, type: triedParry ? "parryFailed" : "playerHit" });
    }
    if (player.stats.health.isDead) this.onEvent({ ...event, type: "playerDied" });
  }
}
