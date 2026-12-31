import type { AttackDefinition } from "@/combat/AttackTypes";
import { GameConfig } from "@/core/GameConfig";

export type EnemyState =
  | "idle"
  | "chase"
  | "return"
  | "windup"
  | "attack"
  | "recovery"
  | "staggered"
  | "dead";

export type EnemyMode = Extract<EnemyState, "idle" | "chase" | "return">;

/** Uno o varios ataques encadenados. */
export type AttackSequence = readonly AttackDefinition[];

export interface EnemyAttackPattern {
  /** Secuencias cuerpo a cuerpo, siempre en el mismo orden para que se puedan aprender. */
  melee: readonly AttackSequence[];
  /** Ataque para acortar distancia cuando el jugador se aleja. */
  gapCloser: AttackDefinition;
}

/**
 * Decide qué hace el enemigo: vigilar, perseguir o volver a su sitio, y cuándo y con qué atacar.
 */
export class EnemyAI {
  private currentMode: EnemyMode = "idle";
  private combo: AttackDefinition[] = [];
  private sequenceIndex = 0;
  private attackCooldown = 0;
  private gapCloserCooldown = 0;

  constructor(private readonly pattern: EnemyAttackPattern) {
    this.reset();
  }

  public get mode(): EnemyMode {
    return this.currentMode;
  }

  /**
   * Actualiza el modo. `playerDistance` es null si no hay jugador vivo.
   * Devuelve true en el momento en que termina de volver a su sitio.
   */
  public updateMode(playerDistance: number | null, homeDistance: number): boolean {
    const cfg = GameConfig.enemy;
    if (this.currentMode === "chase") {
      const lostPlayer = playerDistance === null || playerDistance > cfg.loseDistance;
      if (lostPlayer || homeDistance > cfg.leashDistance) {
        this.currentMode = "return";
        this.combo = [];
      }
      return false;
    }

    // Al volver solo se reengancha ya cerca de casa; si no, alternaría sin parar en el límite.
    const canEngage =
      this.currentMode === "idle" || homeDistance < cfg.leashDistance * cfg.reengageRatio;
    if (canEngage && playerDistance !== null && playerDistance < cfg.aggroDistance) {
      this.currentMode = "chase";
      return false;
    }
    if (this.currentMode === "return" && homeDistance < cfg.homeTolerance) {
      this.reset();
      return true;
    }
    return false;
  }

  /** Llamar solo mientras persigue y está libre. Devuelve el ataque que debe empezar, si toca. */
  public chooseAttack(dt: number, playerDistance: number): AttackDefinition | null {
    const cfg = GameConfig.enemy;

    const next = this.combo.shift();
    if (next && playerDistance <= cfg.comboMaxDistance) return next;
    this.combo = [];

    this.attackCooldown -= dt;
    this.gapCloserCooldown -= dt;
    if (this.attackCooldown > 0) return null;

    if (playerDistance <= cfg.meleeTriggerDistance) {
      const [first, ...rest] = this.pattern.melee[this.sequenceIndex];
      this.sequenceIndex = (this.sequenceIndex + 1) % this.pattern.melee.length;
      this.combo = rest;
      this.attackCooldown = cfg.attackCooldownSeconds;
      return first;
    }

    if (
      this.gapCloserCooldown <= 0 &&
      playerDistance >= cfg.gapCloserMinDistance &&
      playerDistance <= cfg.gapCloserMaxDistance
    ) {
      this.gapCloserCooldown = cfg.gapCloserCooldownSeconds;
      this.attackCooldown = cfg.attackCooldownSeconds;
      return this.pattern.gapCloser;
    }
    return null;
  }

  /** Un golpe a distancia también lo pone en guardia. */
  public provoke(): void {
    if (this.currentMode === "idle") this.currentMode = "chase";
  }

  /** Un parry corta el combo entero, no solo el golpe actual. */
  public cancelCombo(): void {
    this.combo = [];
  }

  public reset(): void {
    this.currentMode = "idle";
    this.combo = [];
    this.sequenceIndex = 0;
    this.attackCooldown = GameConfig.enemy.firstAttackDelaySeconds;
    this.gapCloserCooldown = GameConfig.enemy.gapCloserCooldownSeconds / 2;
  }
}
