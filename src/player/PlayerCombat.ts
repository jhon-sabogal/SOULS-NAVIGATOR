import { Vector3 } from "@babylonjs/core";
import { AttackRunner } from "@/combat/AttackRunner";
import type { AttackDefinition } from "@/combat/AttackTypes";
import { DodgeSystem } from "@/combat/DodgeSystem";
import { ParrySystem } from "@/combat/ParrySystem";
import { GameConfig } from "@/core/GameConfig";
import type { PlayerStats } from "./PlayerStats";
import { PlayerWeapons } from "./PlayerWeapons";

export type CombatAction = "light" | "heavy" | "parry" | "dodge";

/**
 * Acciones de combate del jugador: ataque normal, ataque fuerte, parry y esquiva.
 * Una acción pedida mientras se está ocupado se recuerda un instante y sale en cuanto se puede.
 */
export class PlayerCombat {
  public readonly attack = new AttackRunner();
  public readonly parry = new ParrySystem();
  public readonly dodge = new DodgeSystem();
  public readonly weapons = new PlayerWeapons();
  private staggerTime = 0;
  private buffered: { action: CombatAction; timeLeft: number } | null = null;

  constructor(private readonly stats: PlayerStats) {}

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

  /** Cuánto se puede mover el jugador según lo que esté haciendo. */
  public get speedMultiplier(): number {
    const cfg = GameConfig.combat;
    if (this.stats.health.isDead || this.isStaggered) return 0;
    if (this.attack.current) return cfg.attackMoveMultiplier;
    return this.parry.isBusy ? cfg.parryMoveMultiplier : 1;
  }

  /** Durante la preparación aún se puede corregir la dirección del golpe; después no. */
  public get canTurn(): boolean {
    if (this.stats.health.isDead || this.isStaggered) return false;
    if (this.dodge.kind) return this.dodge.kind === "roll";
    return this.attack.current === null || this.attack.phase === "windup";
  }

  public request(action: CombatAction): void {
    this.buffered = { action, timeLeft: GameConfig.combat.inputBufferSeconds };
  }

  /** `direction` y `facing` son el movimiento pedido y la orientación actuales, para la esquiva. */
  public update(dt: number, direction: Vector3, facing: number): void {
    if (this.stats.health.isDead) return;
    this.staggerTime = Math.max(0, this.staggerTime - dt);
    this.attack.update(dt);
    this.parry.update(dt);
    this.dodge.update(dt);
    this.stats.stamina.update(dt);

    if (!this.buffered) return;
    if (this.canAct) {
      this.perform(this.buffered.action, direction, facing);
      this.buffered = null;
      return;
    }
    this.buffered.timeLeft -= dt;
    if (this.buffered.timeLeft <= 0) this.buffered = null;
  }

  /** Un golpe recibido interrumpe lo que se estuviera haciendo. */
  public stagger(): void {
    this.reset();
    this.staggerTime = GameConfig.combat.playerStaggerSeconds;
  }

  public reset(): void {
    this.attack.cancel();
    this.parry.cancel();
    this.dodge.cancel();
    this.buffered = null;
    this.staggerTime = 0;
  }

  private perform(action: CombatAction, direction: Vector3, facing: number): void {
    const attack =
      action === "light" || action === "heavy" ? this.weapons.active.attacks?.[action] : undefined;
    const cost = this.getStaminaCost(action, attack);
    if (cost === null || !this.stats.stamina.trySpend(cost)) return;

    // Puede venir encadenada: se corta lo que quedara de la acción anterior.
    this.attack.cancel();
    this.dodge.cancel();
    if (attack) this.attack.start(attack);
    else if (action === "parry") this.parry.start();
    else this.dodge.start(direction, facing);
  }

  /** null si la acción no está disponible con el arma actual. */
  private getStaminaCost(action: CombatAction, attack?: AttackDefinition): number | null {
    switch (action) {
      case "parry":
        return GameConfig.combat.parryStaminaCost;
      case "dodge":
        return GameConfig.dodge.staminaCost;
      default:
        return attack?.staminaCost ?? null;
    }
  }
}
