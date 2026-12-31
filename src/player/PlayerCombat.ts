import { Vector3 } from "@babylonjs/core";
import { AttackRunner } from "@/combat/AttackRunner";
import type { AttackDefinition } from "@/combat/AttackTypes";
import { CombatRhythm } from "@/combat/CombatRhythm";
import { DodgeSystem } from "@/combat/DodgeSystem";
import { ParrySystem } from "@/combat/ParrySystem";
import { UltimateSystem } from "@/combat/UltimateSystem";
import { GameConfig } from "@/core/GameConfig";
import { smoothstep } from "@/core/MathUtils";
import { DRINK_POTION, PotionSystem } from "@/magic/PotionSystem";
import { SpellSystem } from "@/magic/SpellSystem";
import type { WeaponType } from "@/types";
import type { PlayerStats } from "./PlayerStats";
import { PlayerWeapons } from "./PlayerWeapons";

type AttackAction = "light" | "heavy" | "ultimate" | "electricity" | "heal" | "potion";

export type CombatAction = AttackAction | "parry" | "dodge";

export interface CombatContext {
  /** Movimiento pedido; longitud entre 0 y 1. */
  direction: Vector3;
  facing: number;
  /** Va a la carrera: el ataque normal sale con más impulso. */
  isSprinting: boolean;
  /** Metros hasta el cuerpo del rival al que se ataca; null si no hay ninguno a mano. */
  targetDistance: number | null;
}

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

/** Metros que quedan entre el jugador y el rival al terminar el paso de un golpe. */
const SWING_GAP = 0.5;
/** Beber o curarse con el bastón. */
const isHeal = ({ usesPotion, spell }: AttackDefinition): boolean => usesPotion === true || spell === "heal";

/** Lo que se mete el golpe más allá de su alcance justo, para que no falle por un palmo. */
const SWING_MARGIN = 0.45;

/**
 * Acciones de combate del jugador: ataques, hechizos, definitiva, pociones, parry, esquiva y cambio de arma.
 * Una acción pedida mientras se está ocupado se recuerda un momento y sale en cuanto se puede. Rodar y
 * parar mandan sobre lo demás: cortan el principio de un golpe y casi toda su recuperación. Curarse, en
 * cambio, compromete: ni empieza en mitad de un golpe ni se puede cortar con nada hasta que termina.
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
  /** Paso que acompaña al golpe: metros en total, parte ya recorrida y velocidad en este fotograma. */
  private stepDistance: number | null = null;
  private stepped = 0;
  private stepSpeed = 0;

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

  /** Alcance del golpe o hechizo que prepara; 0 si no prepara ninguno. */
  public get threat(): number {
    const { current, phase } = this.attack;
    return current && phase === "windup" && !this.isHealing ? current.range : 0;
  }

  /** Bebiendo o curándose con el bastón. */
  public get isHealing(): boolean {
    const { current, phase } = this.attack;
    return current !== null && phase !== "recovery" && isHeal(current);
  }

  /** Está golpeando cuerpo a cuerpo y aún puede corregir hacia dónde. */
  public get isAimingSwing(): boolean {
    const { current, phase } = this.attack;
    return current !== null && !current.spell && !current.usesPotion && phase === "windup";
  }

  /** Puede empezar `action` ya, o debe esperar a que avance lo que está haciendo. */
  private canStart(action: CombatAction | "switch"): boolean {
    const cfg = GameConfig.combat;
    const isEvasive = action === "dodge" || action === "parry";
    if (this.isStaggered) {
      return action === "dodge" && this.staggerTime <= cfg.playerStaggerSeconds * (1 - cfg.staggerEscapeRatio);
    }
    if (this.parry.isBusy) return action === "dodge" && this.parry.progress >= 1 + cfg.parryEscapeRatio;
    if (this.dodge.kind) return this.dodge.progress >= GameConfig.dodge.cancelRatio;
    const { current, phase, phaseProgress } = this.attack;
    if (!current) return true;
    if (isHeal(current)) return action === "dodge" && phase === "recovery" && phaseProgress >= cfg.healEscapeRatio;
    if (action === "potion" || action === "heal") return false;
    if (phase === "recovery") return phaseProgress >= (isEvasive ? cfg.evadeCancelRatio : cfg.recoveryCancelRatio);
    // La definitiva ya está pagada: no se amaga.
    return isEvasive && phase === "windup" && current.kind !== "ultimate" && phaseProgress < cfg.feintRatio;
  }

  /** Desplazamiento impuesto por la esquiva o por el paso adelante de un golpe; null si no hay. */
  public getForcedVelocity(facing: number): Vector3 | null {
    if (this.dodge.kind) return this.dodge.direction.scale(this.dodge.speed);
    if (this.stepSpeed <= 0) return null;
    return new Vector3(Math.sin(facing), 0, Math.cos(facing)).scaleInPlace(this.stepSpeed);
  }

  /** De 0 a 1: cuánto ha recuperado el control de las piernas tras un golpe. */
  private get release(): number {
    return this.attack.phase === "recovery" ? smoothstep((this.attack.phaseProgress - 0.2) / 0.6) : 0;
  }

  /** Cuánto se puede mover el jugador según el arma y lo que esté haciendo. */
  public get speedMultiplier(): number {
    if (this.stats.health.isDead || this.isStaggered) return 0;
    const { moveSpeedMultiplier, attackMoveMultiplier } = this.weapons.active.stats;
    const { current } = this.attack;
    if (!current) return moveSpeedMultiplier * (this.parry.isBusy ? GameConfig.combat.parryMoveMultiplier : 1);
    const slowest = current.usesPotion ? GameConfig.potions.moveMultiplier : moveSpeedMultiplier * attackMoveMultiplier;
    return slowest + (moveSpeedMultiplier - slowest) * this.release;
  }

  /** Durante la preparación aún se corrige la dirección del golpe; luego, solo al recuperarse. */
  public get turnMultiplier(): number {
    if (this.stats.health.isDead || this.isStaggered) return 0;
    if (this.dodge.kind) return this.dodge.kind === "roll" ? 1 : 0;
    return this.attack.current === null || this.attack.phase === "windup" ? 1 : this.release;
  }

  public request(action: CombatAction): void {
    const { inputBufferSeconds } = GameConfig.combat;
    this.buffered = { action, timeLeft: inputBufferSeconds, weapon: this.weapons.requested };
  }

  public update(dt: number, context: CombatContext): void {
    this.refusal = null;
    this.stepSpeed = 0;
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

    this.weapons.update(this.canStart("switch"));
    if (this.weapons.justSwitched) {
      // Corta la recuperación del arma anterior, para que el cambio se note al instante.
      this.attack.cancel();
      this.comboIndex = 0;
      // Pedida con el arma anterior: con la nueva saldría otra definitiva sin querer.
      const { buffered, weapons } = this;
      if (buffered?.action === "ultimate" && buffered.weapon !== weapons.active.type) this.buffered = null;
    }
    this.updateBuffer(dt, context);
    this.updateStep(dt, context.targetDistance);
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

  /** Da el paso del golpe. Si al rival le falta poco para estar a tiro, el paso se alarga hasta él. */
  private updateStep(dt: number, targetDistance: number | null): void {
    const { current, lungeProgress } = this.attack;
    if (!current || current.spell || current.usesPotion || dt <= 0) return;
    if (lungeProgress <= 0) return;
    this.stepDistance ??= this.measureStep(current, targetDistance);
    const progress = smoothstep(lungeProgress);
    this.stepSpeed = ((progress - this.stepped) * this.stepDistance) / dt;
    this.stepped = progress;
  }

  private measureStep({ lungeDistance = 0, range }: AttackDefinition, targetDistance: number | null): number {
    if (targetDistance === null) return lungeDistance;
    const missing = targetDistance - range + SWING_MARGIN;
    const longest = lungeDistance + this.weapons.active.stats.reachAssist;
    // Demasiado lejos para llegar: golpea al aire sin lanzarse.
    if (missing > longest + SWING_MARGIN) return lungeDistance;
    return Math.max(Math.min(longest, missing), Math.min(lungeDistance, targetDistance - SWING_GAP), 0);
  }

  private updateBuffer(dt: number, context: CombatContext): void {
    if (!this.buffered) return;
    const { action, timeLeft } = this.buffered;
    // Si al hechizo le falta menos de lo que se recuerda la pulsación, se espera a que esté listo.
    const spell = this.getAttack(action)?.spell;
    const cooldown = spell && action !== "ultimate" ? this.spells.getCooldown(spell) : 0;
    if (this.canStart(action) && (cooldown <= 0 || cooldown > timeLeft)) {
      this.buffered = null;
      this.perform(action, context);
      return;
    }
    this.buffered.timeLeft -= dt;
    if (this.buffered.timeLeft <= 0) this.buffered = null;
  }

  private perform(action: CombatAction, { direction, facing, isSprinting }: CombatContext): void {
    const { stamina } = this.stats;
    if (action === "parry" || action === "dodge") {
      const cost =
        action === "parry" ? GameConfig.combat.parryStaminaCost : GameConfig.dodge.staminaCost;
      if (!stamina.trySpend(cost)) {
        this.refusal = "exhausted";
        return;
      }
      this.cancelPrevious();
      this.staggerTime = 0;
      if (action === "parry") this.parry.start();
      else this.dodge.start(direction, facing);
      return;
    }

    const { dash } = this.weapons.active.attacks;
    const hasMomentum = action === "light" && (isSprinting || this.dodge.kind !== null);
    const attack = (hasMomentum && dash) || this.getAttack(action);
    this.refusal = this.getRefusal(action, attack);
    if (!attack || this.refusal) return;
    if (!this.tryPay(action, attack)) {
      this.refusal = "exhausted";
      return;
    }
    this.cancelPrevious();
    this.attack.start(attack);
    this.stepDistance = null;
    this.stepped = 0;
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
    this.parry.cancel();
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
