import { AttackRunner } from "@/combat/AttackRunner";
import { ParrySystem } from "@/combat/ParrySystem";
import { GameConfig } from "@/core/GameConfig";
import type { PlayerStats } from "./PlayerStats";
import { PlayerWeapons } from "./PlayerWeapons";

export type CombatAction = "light" | "heavy" | "parry";

/**
 * Acciones de combate del jugador: ataque normal, ataque fuerte y parry.
 * Una acción pedida mientras se está ocupado se recuerda un instante y sale en cuanto se puede.
 */
export class PlayerCombat {
  public readonly attack = new AttackRunner();
  public readonly parry = new ParrySystem();
  public readonly weapons = new PlayerWeapons();
  private staggerTime = 0;
  private buffered: { action: CombatAction; timeLeft: number } | null = null;

  constructor(private readonly stats: PlayerStats) {}

  public get isStaggered(): boolean {
    return this.staggerTime > 0;
  }

  public get isBusy(): boolean {
    return this.isStaggered || this.attack.current !== null || this.parry.isBusy;
  }

  /** Puede empezar otra acción: libre, o en el tramo final de la recuperación de un ataque. */
  private get canAct(): boolean {
    if (!this.isBusy) return true;
    return (
      !this.isStaggered &&
      !this.parry.isBusy &&
      this.attack.phase === "recovery" &&
      this.attack.phaseProgress >= GameConfig.combat.recoveryCancelRatio
    );
  }

  /** Velocidad del paso adelante que acompaña al golpe, en m/s. */
  public get lungeSpeed(): number {
    const attack = this.attack.current;
    if (!attack?.lungeDistance || this.attack.phase !== "active") return 0;
    return attack.lungeDistance / attack.activeSeconds;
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
    return this.attack.current === null || this.attack.phase === "windup";
  }

  public request(action: CombatAction): void {
    this.buffered = { action, timeLeft: GameConfig.combat.inputBufferSeconds };
  }

  public update(dt: number): void {
    if (this.stats.health.isDead) return;
    this.staggerTime = Math.max(0, this.staggerTime - dt);
    this.attack.update(dt);
    this.parry.update(dt);
    this.stats.stamina.update(dt);

    if (!this.buffered) return;
    if (this.canAct) {
      this.perform(this.buffered.action);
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
    this.buffered = null;
    this.staggerTime = 0;
  }

  private perform(action: CombatAction): void {
    const { stamina } = this.stats;
    if (action === "parry") {
      if (stamina.trySpend(GameConfig.combat.parryStaminaCost)) {
        this.attack.cancel();
        this.parry.start();
      }
      return;
    }
    const attack = this.weapons.active.attacks?.[action];
    if (attack && stamina.trySpend(attack.staminaCost)) this.attack.start(attack);
  }
}
