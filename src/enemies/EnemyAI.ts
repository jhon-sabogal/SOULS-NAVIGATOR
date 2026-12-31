import { GameConfig } from "@/core/GameConfig";
import { randomBetween } from "@/core/MathUtils";
import type { EnemyBehavior, EnemyDefinition, EnemyPattern, EnemyStep } from "./EnemyCatalog";
import { PatternPicker } from "./PatternPicker";

export type EnemyState =
  | "idle"
  | "chase"
  | "return"
  | "evade"
  | "windup"
  | "attack"
  | "recovery"
  | "staggered"
  | "dead";

export type EnemyMode = Extract<EnemyState, "idle" | "chase" | "return">;

/** Lo que ve del jugador cuando está libre para decidir. */
export interface EnemyView {
  /** De centro a centro, y su desvío respecto al frente, en radianes. */
  distance: number;
  angle: number;
  /** Puede empezar un ataque; false si ya atacan bastantes. */
  canStart: boolean;
  /** Alcance del golpe que prepara el jugador; 0 si no prepara ninguno. */
  threat: number;
  /** Está bebiendo o curándose: es el momento de ir a por él. */
  isPlayerHealing: boolean;
}

/** Margen con el que da por bueno que un golpe del combo aún puede llegar. */
const COMBO_MARGIN = 1.3;
/** Se aparta de un golpe si está a su alcance o le falta menos de esto. */
const THREAT_MARGIN = 0.9;

/**
 * Decide qué hace el enemigo: vigilar, perseguir o volver a su sitio, y cuándo y con qué atacar o
 * apartarse. El orden de los patrones varía; cada uno por dentro es siempre igual.
 */
export class EnemyAI {
  private readonly aggroDistance: number;
  private readonly loseDistance: number;
  private readonly leashDistance: number;
  private readonly picker = new PatternPicker<EnemyPattern>();
  private currentMode: EnemyMode = "idle";
  private steps: EnemyStep[] = [];
  private restTime = 0;
  private hopCooldown = 0;
  /** Ha terminado un patrón y aún no ha dejado un respiro. */
  private needsRest = false;
  private wasThreatened = false;

  constructor(
    private readonly definition: EnemyDefinition,
    behavior: EnemyBehavior,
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

  /** Le quedan pasos por encadenar. */
  public get hasPendingCombo(): boolean {
    return this.steps.length > 0;
  }

  /** Ya ha descansado: en cuanto tenga turno, se lanza a por el jugador. */
  public get isEager(): boolean {
    return this.restTime <= 0;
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
        this.steps = [];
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

  /** Llamar solo mientras persigue y está libre. Devuelve lo que debe empezar, o null para seguir rondando. */
  public decide(dt: number, view: EnemyView): EnemyStep | null {
    const { distance, angle, threat, isPlayerHealing } = view;
    this.picker.update(dt);
    this.restTime -= dt;
    this.hopCooldown -= dt;
    const isNewThreat = threat > 0 && !this.wasThreatened;
    this.wasThreatened = threat > 0;

    const next = this.steps.shift();
    if (next && ("hop" in next || distance <= next.range + (next.lungeDistance ?? 0) + COMBO_MARGIN)) {
      return next;
    }
    this.steps = [];

    const { reflexes } = this.definition;
    if (this.needsRest) {
      this.needsRest = false;
      this.restTime = randomBetween(this.definition.rest);
      if (reflexes && Math.random() < reflexes.afterCombo) return this.hop("back");
    }
    if (reflexes && this.hopCooldown <= 0) {
      const isInReach = isNewThreat && distance <= threat + THREAT_MARGIN;
      if (isInReach && Math.random() < reflexes.dodgeChance) {
        // Se aparta y responde enseguida.
        this.restTime = Math.min(this.restTime, 0.1);
        return this.hop(Math.random() < 0.5 ? "side" : "back");
      }
      if (distance < (reflexes.keepAway ?? 0)) return this.hop("back");
    }

    if (isPlayerHealing) this.restTime = 0;
    if (!this.isEager || !view.canStart) return null;
    const pattern = this.picker.choose(this.definition.patterns, distance, angle);
    if (!pattern) return null;
    const [first, ...rest] = pattern.steps;
    this.steps = rest;
    this.needsRest = true;
    return first;
  }

  /** Un golpe a distancia también lo pone en guardia. */
  public provoke(): void {
    if (this.currentMode === "idle") this.currentMode = "chase";
  }

  /** Corta el combo entero, no solo el golpe actual, y al rehacerse no tarda en contestar. */
  public interrupt(): void {
    this.steps = [];
    this.needsRest = false;
    this.restTime = GameConfig.enemy.counterDelaySeconds;
  }

  public reset(): void {
    this.currentMode = "idle";
    this.steps = [];
    this.picker.reset();
    this.restTime = GameConfig.enemy.firstAttackDelaySeconds;
    this.hopCooldown = 0;
    this.needsRest = false;
    this.wasThreatened = false;
  }

  private hop(direction: "back" | "side"): EnemyStep {
    this.hopCooldown = this.definition.reflexes?.cooldownSeconds ?? 0;
    return { hop: direction };
  }
}
