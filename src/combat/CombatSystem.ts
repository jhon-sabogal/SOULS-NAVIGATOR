import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { damp } from "@/core/MathUtils";
import type { EnemyOrbs, OrbAim } from "@/enemies/EnemyOrbs";
import type { ProjectileSystem } from "@/magic/ProjectileSystem";
import { SpellCaster } from "@/magic/SpellCaster";
import type { Player } from "@/player/Player";
import type { WeaponType } from "@/types";
import type { CharacterBody } from "@/world/CollisionWorld";
import type { AttackDefinition } from "./AttackTypes";
import type { CombatEvent, CombatEventType } from "./CombatEvents";
import { DamageSystem } from "./DamageSystem";
import { isTargetInAttackArea } from "./HitDetection";
import type { HitImpact, Opponent } from "./Opponent";

/** Más rápido que esto, el jugador no se ha movido: ha cambiado de sitio. */
const MAX_TRACKED_SPEED = 40;

const isMelee = (attack: AttackDefinition): boolean =>
  !attack.spell && !attack.usesPotion && !attack.orbSpeed;

/** De un personaje a otro, en horizontal. */
function getPushDirection({ position: from }: CharacterBody, { position: to }: CharacterBody): Vector3 {
  return new Vector3(to.x - from.x, 0, to.z - from.z).normalize();
}

/** Resuelve los golpes entre el jugador y sus rivales y avisa de lo ocurrido mediante eventos. */
export class CombatSystem {
  private readonly damage = new DamageSystem();
  private readonly spellCaster: SpellCaster;
  private castIndex = 0;
  /** Dónde está el jugador y cómo se mueve, para los orbes que se le adelantan. */
  private readonly aim: OrbAim;
  private readonly lastPlayerPosition = Vector3.Zero();

  constructor(
    private readonly player: Player,
    private readonly enemies: readonly Opponent[],
    private readonly projectiles: ProjectileSystem,
    private readonly orbs: EnemyOrbs,
    private readonly onEvent: (event: CombatEvent) => void,
  ) {
    this.aim = { position: player.position, velocity: Vector3.Zero() };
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
    this.trackPlayer(dt);
    if (!this.player.stats.health.isDead) {
      this.announcePlayerActions();
      this.castSpells();
      this.drinkPotion();
    }
    this.spellCaster.update(dt);
    for (const enemy of this.enemies) {
      if (enemy.health.isDead) continue;
      this.announceUnparryable(enemy);
      this.applyBurn(enemy, dt);
      this.resolvePlayerAttack(enemy);
      this.launchOrb(enemy);
      this.resolveEnemyAttack(enemy);
    }
    this.updateOrbs(dt);
    this.player.combat.hasTargetNearby = this.enemies.some(
      ({ health, body, position }) =>
        !health.isDead &&
        body.isEnabled() &&
        Vector3.Distance(position, this.player.position) <= GameConfig.ultimate.maxEnemyDistance,
    );
  }

  /** Retira los proyectiles en vuelo. */
  public reset(): void {
    this.projectiles.clear();
    this.orbs.clear();
  }

  private trackPlayer(dt: number): void {
    const { position } = this.player;
    if (dt > 0) {
      const velocity = position.subtract(this.lastPlayerPosition).scaleInPlace(1 / dt);
      // Un cambio de sitio repentino no es movimiento.
      if (velocity.length() > MAX_TRACKED_SPEED) velocity.setAll(0);
      Vector3.LerpToRef(this.aim.velocity, velocity, damp(12, dt), this.aim.velocity);
    }
    this.lastPlayerPosition.copyFrom(position);
  }

  private launchOrb(enemy: Opponent): void {
    const { current, newHits } = enemy.attack;
    if (!current?.orbSpeed || newHits === 0) return;
    const position = this.orbs.launch(enemy, current, this.aim);
    this.onEvent({ type: "spellCast", position, isHeavy: false, spell: "projectile", enemy });
  }

  private updateOrbs(dt: number): void {
    const { player } = this;
    const canBeHit = !player.stats.health.isDead && !player.combat.isInvulnerable;
    for (const { enemy, attack, position } of this.orbs.update(dt, canBeHit ? player : null, this.aim)) {
      // Dos orbes a la vez: el segundo no puede matar otra vez.
      if (!player.stats.health.isDead) this.resolveEnemyHit(enemy, attack, position);
    }
  }

  private announcePlayerActions(): void {
    const { attack, dodge, parry, weapons, lastRefusal } = this.player.combat;
    if (attack.newHits > 0 && attack.current && isMelee(attack.current)) {
      const { kind, hitCount } = attack.current;
      // Las ráfagas suenan como golpes ligeros, uno por corte.
      const isHeavy = kind !== "light" && !hitCount;
      this.emitAtPlayer("swing", { isHeavy, attack: attack.current, weapon: weapons.active.type });
    }
    if (dodge.justStarted) this.emitAtPlayer("dodge");
    if (parry.justStarted) this.emitAtPlayer("parryStart");
    if (weapons.justSwitched) this.emitAtPlayer("weaponSwitch", { weapon: weapons.active.type });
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

  private announceUnparryable(enemy: Opponent): void {
    const { justStarted, current } = enemy.attack;
    if (!justStarted || current?.isParryable !== false) return;
    this.onEvent({ type: "unparryableWarning", position: enemy.position.clone(), isHeavy: true, enemy });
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
    this.dealDamage(enemy, amount, 1, "wand", true);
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
    // Un hechizo en vuelo sigue siendo del bastón aunque ya se lleve otra arma.
    const weapon = attack.spell ? "wand" : this.player.combat.weapons.active.type;
    const event = {
      position,
      isHeavy: attack.kind !== "light" && !attack.hitCount,
      spell: attack.spell,
      enemy,
      attack,
      weapon,
    } as const;
    if (enemy.isProtected) {
      this.onEvent({ ...event, type: "enemyProtected" });
      return;
    }
    // Si no, una definitiva cargaría buena parte de la siguiente.
    const isCharging = attack.kind !== "ultimate";
    if (isCharging) this.player.combat.rhythm.register();
    this.dealDamage(
      enemy,
      attack.damage,
      isCritical ? GameConfig.combat.vulnerableDamageMultiplier : 1,
      weapon,
      isCharging,
      { force: attack.force ?? 0, direction: getPushDirection(this.player, enemy) },
    );
    if (attack.stunSeconds && !enemy.health.isDead) enemy.stun(attack.stunSeconds);
    this.onEvent({ ...event, type: isCritical ? "enemyCriticalHit" : "enemyHit" });
    if (enemy.health.isDead) this.onEvent({ ...event, type: "enemyDied" });
  };

  /** `weapon` es la que hace el daño: cuenta su atributo y se carga su definitiva. */
  private dealDamage(
    enemy: Opponent,
    amount: number,
    multiplier: number,
    weapon: WeaponType,
    chargesUltimate: boolean,
    impact?: HitImpact,
  ): void {
    const { stats, combat } = this.player;
    const before = enemy.health.current;
    this.damage.apply(enemy.health, {
      amount,
      multiplier: multiplier * stats.derived.power[weapon],
      isParryable: true,
      sourceId: "player",
    });
    enemy.onHit(impact);
    // Cuenta la vida quitada de verdad, no lo que sobre del golpe final.
    const dealt = before - enemy.health.current;
    if (chargesUltimate && combat.ultimates[weapon].addDamage(dealt, combat.rhythm.multiplier)) {
      this.emitAtPlayer("ultimateReady", { weapon });
    }
  }

  private resolveEnemyAttack(enemy: Opponent): void {
    const { player } = this;
    const { current: attack, phase, activeSpan } = enemy.attack;
    if (player.stats.health.isDead || !attack || !isMelee(attack)) return;
    // Las ondas y grietas también cuentan en el fotograma en que terminan, para llegar hasta el borde.
    const isSpreading = attack.area?.shape === "wave" || attack.area?.shape === "rift";
    const isStriking = phase === "active" || (isSpreading && activeSpan[1] > activeSpan[0]);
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
    const { parry, weapons, ultimate, rhythm } = player.combat;
    const triedParry = parry.isBusy;
    const result = parry.resolve(attack.isParryable);
    const event = { position, isHeavy: attack.kind !== "light", enemy };
    const hit = { amount: attack.damage, isParryable: attack.isParryable, sourceId: enemy.id };
    const multiplier = 1 - player.stats.derived.damageReduction;

    const { light, heavy, deflect } = GameConfig.combat.playerPush;
    if (result === "success") {
      const isBreak = enemy.takeParry();
      player.onParrySuccess(isBreak ? Vector3.Zero() : getPushDirection(enemy, player).scaleInPlace(deflect));
      this.damage.apply(player.stats.health, {
        ...hit,
        // Romper una combinación pide dos parries: el que solo desvía deja pasar la mitad.
        multiplier: multiplier * weapons.active.stats.parryDamageLeakRatio * (isBreak ? 1 : 0.5),
      });
      rhythm.register();
      this.onEvent({ ...event, type: isBreak ? "parrySuccess" : "parryDeflect" });
      if (ultimate.addParry(rhythm.multiplier, isBreak)) {
        this.emitAtPlayer("ultimateReady", { weapon: weapons.active.type });
      }
      // El bastón deja pasar daño: el parry podría ser mortal.
      if (player.stats.health.isDead) player.onHit(Vector3.Zero());
    } else {
      this.damage.apply(player.stats.health, { ...hit, multiplier });
      rhythm.break();
      player.onHit(getPushDirection(enemy, player).scaleInPlace(event.isHeavy ? heavy : light));
      if (result === "unparryable") this.onEvent({ ...event, type: "unparryableHit" });
      else this.onEvent({ ...event, type: triedParry ? "parryFailed" : "playerHit" });
    }
    if (player.stats.health.isDead) this.onEvent({ ...event, type: "playerDied" });
  }
}
