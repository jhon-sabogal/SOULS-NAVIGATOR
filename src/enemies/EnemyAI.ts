import type { AttackDefinition } from "@/combat/AttackTypes";
import { GameConfig } from "@/core/GameConfig";
import type { EnemyBehavior, EnemyDefinition } from "./EnemyCatalog";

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

/**
 * Decide qué hace el enemigo: vigilar, perseguir o volver a su sitio, y cuándo y con qué atacar.
 */
export class EnemyAI {
  private readonly aggroDistance: number;
  private readonly loseDistance: number;
  private readonly leashDistance: number;
  private currentMode: EnemyMode = "idle";
  private combo: AttackDefinition[] = [];
  private sequenceIndex = 0;
  private attackCooldown = 0;
  private longRangeCooldown = 0;

  constructor(
    private readonly definition: EnemyDefinition,
    private readonly behavior: EnemyBehavior,
  ) {
    const scale = GameConfig.enemy.behaviors[behavior];
    this.aggroDistance = definition.aggroDistance * scale.aggro;
    this.loseDistance = definition.loseDistance * scale.lose;
    this.leashDistance = definition.leashDistance * scale.leash;
    this.reset();
  }

  public get mode(): EnemyMode {
    return this.currentMode;
  }

  /** Le quedan golpes por encadenar. */
  public get hasPendingCombo(): boolean {
    return this.combo.length > 0;
  }

  /**
   * Actualiza el modo. `playerDistance` es null si no hay jugador vivo.
   * Devuelve true en el momento en que termina de volver a su sitio.
   */
  public updateMode(playerDistance: number | null, homeDistance: number): boolean {
    const cfg = GameConfig.enemy;
    if (this.currentMode === "chase") {
      const lostPlayer = playerDistance === null || playerDistance > this.loseDistance;
      if (lostPlayer || homeDistance > this.leashDistance) {
        this.currentMode = "return";
        this.combo = [];
      }
      return false;
    }

    // Al volver solo se reengancha ya cerca de casa; si no, alternaría sin parar en el límite.
    const canEngage =
      this.currentMode === "idle" || homeDistance < this.leashDistance * cfg.reengageRatio;
    if (canEngage && playerDistance !== null && playerDistance < this.aggroDistance) {
      this.currentMode = "chase";
      return false;
    }
    if (this.currentMode === "return" && homeDistance < cfg.homeTolerance) {
      this.reset();
      return true;
    }
    return false;
  }

  /**
   * Llamar solo mientras persigue y está libre. Devuelve el ataque que debe empezar, si toca.
   * `canStart` es false cuando ya atacan otros: puede terminar su combo, pero no empezar uno.
   */
  public chooseAttack(
    dt: number,
    playerDistance: number,
    canStart: boolean,
  ): AttackDefinition | null {
    const { definition } = this;

    const next = this.combo.shift();
    if (next && playerDistance <= definition.comboMaxDistance) return next;
    this.combo = [];

    this.attackCooldown -= dt;
    this.longRangeCooldown -= dt;
    if (this.attackCooldown > 0 || !canStart) return null;

    if (playerDistance <= definition.meleeTriggerDistance) {
      const [first, ...rest] = definition.melee[this.sequenceIndex];
      this.sequenceIndex = (this.sequenceIndex + 1) % definition.melee.length;
      this.combo = rest;
      this.attackCooldown = definition.attackCooldownSeconds;
      return first;
    }

    const { attack, minDistance, maxDistance, cooldownSeconds } = definition.longRange;
    if (
      this.longRangeCooldown <= 0 &&
      playerDistance >= minDistance &&
      playerDistance <= maxDistance
    ) {
      this.longRangeCooldown = cooldownSeconds;
      this.attackCooldown = definition.attackCooldownSeconds;
      return attack;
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
    // Las emboscadas empiezan con el salto.
    this.longRangeCooldown =
      this.behavior === "ambush" ? 0 : this.definition.longRange.cooldownSeconds / 2;
  }
}
