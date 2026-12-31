import { Vector3 } from "@babylonjs/core";
import { AttackRunner } from "@/combat/AttackRunner";
import type { AttackDefinition } from "@/combat/AttackTypes";
import { CombatRhythm } from "@/combat/CombatRhythm";
import { DodgeSystem } from "@/combat/DodgeSystem";
import { ParrySystem } from "@/combat/ParrySystem";
import { UltimateSystem } from "@/combat/UltimateSystem";
import { GameConfig } from "@/core/GameConfig";
import { DRINK_POTION, PotionSystem } from "@/magic/PotionSystem";
import { SpellSystem } from "@/magic/SpellSystem";
import type { WeaponType } from "@/types";
import type { PlayerStats } from "./PlayerStats";
import { PlayerWeapons } from "./PlayerWeapons";

type AttackAction = "light" | "heavy" | "ultimate" | "electricity" | "heal" | "potion";

export type CombatAction = AttackAction | "parry" | "dodge";

/** Por qué no se pudo hacer lo pedido. */
export type ActionRefusal =
  | "needsWand"
  | "cooldown"
  | "fullHealth"
  | "ultimateNotReady"
  | "noTarget"
  | "noPotions"
  | "exhausted";

interface BufferedAction {
  action: CombatAction;
  timeLeft: number;
  /** Arma con la que se quería hacer. */
  weapon: WeaponType;
}

/**
 * Acciones de combate del jugador: ataques, hechizos, definitiva, pociones, parry, esquiva y cambio de arma.
 * Una acción pedida mientras se está ocupado se recuerda un instante y sale en cuanto se puede.
 */
export class PlayerCombat {
  public readonly attack = new AttackRunner();
  public readonly parry = new ParrySystem();
  public readonly dodge = new DodgeSystem();
  public readonly weapons = new PlayerWeapons();
  public readonly spells = new SpellSystem();
  /** Cada arma carga la suya; cambiar de arma no las toca. */
  public readonly ultimates: Record<WeaponType, UltimateSystem> = {
    greatsword: new UltimateSystem(),
    rapier: new UltimateSystem(),
    wand: new UltimateSystem(),
  };
  public readonly rhythm = new CombatRhythm();
  public readonly potions = new PotionSystem();
  /** Hay algún enemigo a tiro de la definitiva; lo actualiza CombatSystem. */
  public hasTargetNearby = false;
  private staggerTime = 0;
  private buffered: BufferedAction | null = null;
  private refusal: ActionRefusal | null = null;
  private comboIndex = 0;
  /** Tiempo que queda para continuar el combo tras terminar un ataque. */
  private comboTime = 0;

  constructor(private readonly stats: PlayerStats) {}

  /** Definitiva del arma equipada. */
  public get ultimate(): UltimateSystem {
    return this.ultimates[this.weapons.active.type];
  }

  public get isStaggered(): boolean {
    return this.staggerTime > 0;
  }

  public get isBusy(): boolean {
    return (
      this.isStaggered ||
      this.attack.current !== null ||
      this.parry.isBusy ||
      this.dodge.kind !== null
    );
  }

  /** Acción rechazada en este fotograma, para avisar al jugador. */
  public get lastRefusal(): ActionRefusal | null {
    return this.refusal;
  }

  /** Los golpes no alcanzan al jugador: al esquivar y hasta que termina de golpear la definitiva. */
  public get isInvulnerable(): boolean {
    if (this.dodge.isInvulnerable) return true;
    return this.attack.current?.kind === "ultimate" && this.attack.phase !== "recovery";
  }

  /** Prepara un hechizo que hay que apuntar. */
  public get isAiming(): boolean {
    const spell = this.attack.current?.spell;
    return spell !== undefined && spell !== "heal" && this.attack.phase === "windup";
  }

  /** Puede empezar otra acción: libre, o en el tramo final de un ataque o de una esquiva. */
  private get canAct(): boolean {
    if (!this.isBusy) return true;
    if (this.isStaggered || this.parry.isBusy) return false;
    if (this.dodge.kind) return this.dodge.progress >= GameConfig.dodge.cancelRatio;
    return (
      this.attack.phase === "recovery" &&
      this.attack.phaseProgress >= GameConfig.combat.recoveryCancelRatio
    );
  }

  /** Desplazamiento impuesto por la esquiva o por el paso adelante de un golpe; null si no hay. */
  public getForcedVelocity(facing: number): Vector3 | null {
    if (this.dodge.kind) return this.dodge.direction.scale(this.dodge.speed);
    const attack = this.attack.current;
    if (!attack?.lungeDistance || this.attack.phase !== "active") return null;
    const speed = attack.lungeDistance / attack.activeSeconds;
    return new Vector3(Math.sin(facing) * speed, 0, Math.cos(facing) * speed);
  }

  /** Cuánto se puede mover el jugador según el arma y lo que esté haciendo. */
  public get speedMultiplier(): number {
    if (this.stats.health.isDead || this.isStaggered) return 0;
    const { moveSpeedMultiplier, attackMoveMultiplier } = this.weapons.active.stats;
    if (this.attack.current?.usesPotion) return GameConfig.potions.moveMultiplier;
    if (this.attack.current) return moveSpeedMultiplier * attackMoveMultiplier;
    return moveSpeedMultiplier * (this.parry.isBusy ? GameConfig.combat.parryMoveMultiplier : 1);
  }

  /** Durante la preparación aún se puede corregir la dirección del golpe; después no. */
  public get canTurn(): boolean {
    if (this.stats.health.isDead || this.isStaggered) return false;
    if (this.dodge.kind) return this.dodge.kind === "roll";
    return this.attack.current === null || this.attack.phase === "windup";
  }

  public request(action: CombatAction): void {
    const { inputBufferSeconds } = GameConfig.combat;
    this.buffered = { action, timeLeft: inputBufferSeconds, weapon: this.weapons.requested };
  }

  /** `direction` y `facing` son el movimiento pedido y la orientación actuales, para la esquiva. */
  public update(dt: number, direction: Vector3, facing: number): void {
    this.refusal = null;
    if (this.stats.health.isDead) {
      this.weapons.update(false);
      return;
    }
    this.staggerTime = Math.max(0, this.staggerTime - dt);
    this.attack.update(dt);
    this.parry.update(dt);
    this.dodge.update(dt);
    this.spells.update(dt);
    this.stats.stamina.update(dt);
    this.rhythm.update(dt);
    this.updateCombo(dt);

    this.weapons.update(this.canAct);
    if (this.weapons.justSwitched) {
      // Corta la recuperación del arma anterior, para que el cambio se note al instante.
      this.attack.cancel();
      this.comboIndex = 0;
      // Pedida con el arma anterior: con la nueva saldría otra definitiva sin querer.
      const { buffered, weapons } = this;
      if (buffered?.action === "ultimate" && buffered.weapon !== weapons.active.type) this.buffered = null;
    }
    this.updateBuffer(dt, direction, facing);
  }

  /** Un golpe recibido interrumpe lo que se estuviera haciendo. */
  public stagger(): void {
    this.interrupt();
    this.staggerTime = GameConfig.combat.playerStaggerSeconds;
  }

  /** Descansar: deja lista toda la magia y las pociones. */
  public rest(): void {
    this.interrupt();
    this.spells.reset();
    this.potions.refill();
  }

  /** Vuelve al estado inicial tras morir; se conserva el arma elegida. */
  public reset(): void {
    this.rest();
    this.rhythm.break();
    for (const ultimate of Object.values(this.ultimates)) ultimate.reset();
  }

  private interrupt(): void {
    this.attack.cancel();
    this.parry.cancel();
    this.dodge.cancel();
    this.weapons.cancelPending();
    this.buffered = null;
    this.staggerTime = 0;
    this.comboIndex = 0;
  }

  private updateCombo(dt: number): void {
    if (this.attack.current) {
      this.comboTime = GameConfig.combat.comboResetSeconds;
      return;
    }
    this.comboTime -= dt;
    if (this.comboTime <= 0) this.comboIndex = 0;
  }

  private updateBuffer(dt: number, direction: Vector3, facing: number): void {
    if (!this.buffered) return;
    const { action, timeLeft } = this.buffered;
    // Si al hechizo le falta menos de lo que se recuerda la pulsación, se espera a que esté listo.
    const spell = this.getAttack(action)?.spell;
    const cooldown = spell && action !== "ultimate" ? this.spells.getCooldown(spell) : 0;
    if (this.canAct && (cooldown <= 0 || cooldown > timeLeft)) {
      this.buffered = null;
      this.perform(action, direction, facing);
      return;
    }
    this.buffered.timeLeft -= dt;
    if (this.buffered.timeLeft <= 0) this.buffered = null;
  }

  private perform(action: CombatAction, direction: Vector3, facing: number): void {
    const { stamina } = this.stats;
    if (action === "parry" || action === "dodge") {
      const cost =
        action === "parry" ? GameConfig.combat.parryStaminaCost : GameConfig.dodge.staminaCost;
      if (!stamina.trySpend(cost)) {
        this.refusal = "exhausted";
        return;
      }
      this.cancelPrevious();
      if (action === "parry") this.parry.start();
      else this.dodge.start(direction, facing);
      return;
    }

    const attack = this.getAttack(action);
    this.refusal = this.getRefusal(action, attack);
    if (!attack || this.refusal) return;
    if (!this.tryPay(action, attack)) {
      this.refusal = "exhausted";
      return;
    }
    this.cancelPrevious();
    this.attack.start(attack);
    this.comboIndex =
      action === "light" ? (this.comboIndex + 1) % this.weapons.active.attacks.light.length : 0;
  }

  /** La definitiva se paga con su barra y la poción al beberla: ambas salen aun estando agotado. */
  private tryPay(action: AttackAction, attack: AttackDefinition): boolean {
    if (action === "ultimate") return this.ultimate.trySpend();
    return action === "potion" || this.stats.stamina.trySpend(attack.staminaCost);
  }

  /** La acción puede venir encadenada: se corta lo que quedara de la anterior. */
  private cancelPrevious(): void {
    this.attack.cancel();
    this.dodge.cancel();
  }

  private getAttack(action: CombatAction): AttackDefinition | undefined {
    if (action === "parry" || action === "dodge") return undefined;
    if (action === "potion") return DRINK_POTION;
    const { attacks } = this.weapons.active;
    return action === "light" ? attacks.light[this.comboIndex] : attacks[action];
  }

  private getRefusal(
    action: AttackAction,
    attack: AttackDefinition | undefined,
  ): ActionRefusal | null {
    if (!attack) return "needsWand";
    if (action === "ultimate") {
      if (!this.ultimate.isReady) return "ultimateNotReady";
      return this.hasTargetNearby ? null : "noTarget";
    }
    if (attack.spell && this.spells.getCooldown(attack.spell) > 0) return "cooldown";
    if (action !== "heal" && action !== "potion") return null;
    if (action === "potion" && this.potions.remaining === 0) return "noPotions";
    const { health } = this.stats;
    return health.current >= health.max ? "fullHealth" : null;
  }
}
