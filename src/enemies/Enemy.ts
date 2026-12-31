import { Mesh, type Scene, type ShadowGenerator, Vector3 } from "@babylonjs/core";
import { Footing } from "@/characters/Footing";
import type { TrailSource } from "@/characters/WeaponTrail";
import { AttackRunner } from "@/combat/AttackRunner";
import { BurnStatus } from "@/combat/BurnStatus";
import { HealthSystem } from "@/combat/HealthSystem";
import type { Opponent, Substance } from "@/combat/Opponent";
import { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle, randomBetween } from "@/core/MathUtils";
import type { CollisionWorld } from "@/world/CollisionWorld";
import { EnemyAI, type EnemyState } from "./EnemyAI";
import type { EnemyBehavior, EnemyDefinition, EnemyType } from "./EnemyCatalog";
import type { EnemyStrike } from "./EnemyClips";
import type { EnemyModelFactory } from "./EnemyModels";
import { EnemyVisual } from "./EnemyVisual";

/** Momentos que se acompañan con sonido, efectos y cámara. */
export type EnemySignal =
  | "notice" | "breath" | "footstep" | "windup" | "swing" | "impact" | "death" | "collapse";

/** `power`, de 0 a 1, es la fuerza del golpe o el peso del que pisa o cae. */
export type EnemySignalHandler = (enemy: Enemy, signal: EnemySignal, position: Vector3, power: number) => void;

/**
 * Enemigo común: persigue al jugador, lo ataca con un patrón fijo y vuelve a su sitio si lo pierde.
 * Lo que distingue a cada arquetipo está en EnemyCatalog, EnemyModels y EnemyClips.
 * El color avisa de su estado: dorado = admite parry, rojo = no lo admite, azul = vulnerable,
 * violeta = aturdido.
 */
export class Enemy implements Opponent {
  public readonly health: HealthSystem;
  public readonly attack = new AttackRunner();
  public readonly burn = new BurnStatus();
  public readonly height: number;
  public readonly radius: number;
  /** Nodo en el centro del cuerpo y objetivo del lock-on; el modelo cuelga de él. */
  public readonly body: Mesh;
  /** Posición de los pies. */
  public readonly position: Vector3;
  public readonly previousPosition: Vector3;
  public readonly isBoss = false;
  public readonly isMassive = false;
  public readonly isProtected = false;
  private readonly home: Vector3;
  private readonly homeFacing: number;
  private readonly isAmbusher: boolean;
  private readonly motor: CharacterMotor;
  private readonly ai: EnemyAI;
  private readonly footing: Footing;
  private readonly visual: EnemyVisual;
  /** De 0 a 1: cuánto pesa. */
  private readonly weight: number;
  private isActive = true;
  private breathTime = randomBetween(GameConfig.enemy.breathSeconds);
  private hasSwung = false;
  private hasImpacted = false;
  private hasCollapsed = false;
  private vulnerableTime = 0;
  private stunTime = 0;
  private hitFlashTime = 0;
  private deathTime = 0;
  private stuckTime = 0;
  private sidestepTime = 0;
  private sidestepSign = 1;

  constructor(
    public readonly id: string,
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    private readonly collision: CollisionWorld,
    spawnPoint: Vector3,
    public readonly type: EnemyType,
    public readonly definition: EnemyDefinition,
    behavior: EnemyBehavior,
    models: EnemyModelFactory,
    private readonly onSignal: EnemySignalHandler,
  ) {
    const { height, radius } = definition;
    this.height = height;
    this.radius = radius;
    this.isAmbusher = behavior === "ambush";
    this.health = new HealthSystem(definition.maxHealth);
    this.home = spawnPoint.clone();
    this.position = spawnPoint.clone();
    this.previousPosition = spawnPoint.clone();
    // Cada uno mira hacia un lado distinto, siempre el mismo.
    this.homeFacing = (spawnPoint.x * 1.7 + spawnPoint.z * 2.3) % (Math.PI * 2);
    this.ai = new EnemyAI(definition, behavior);
    this.motor = new CharacterMotor(this, collision);
    collision.addBody(this);

    this.weight = Math.min(1, radius ** 2);
    this.body = new Mesh(id, scene);
    this.footing = new Footing(collision, this.position, () => this.facing);
    this.visual = new EnemyVisual(
      id, type, scene, shadowGenerator, models, this.body, height, this.footing,
      Math.abs(Math.sin(spawnPoint.x * 12.9 + spawnPoint.z * 78.2)),
      (side) => this.signal("footstep", this.weight, this.visual.rig.bones[`foot${side}`].getAbsolutePosition()),
    );
    this.placeAtHome();
  }

  public get name(): string {
    return this.definition.name;
  }

  public get experience(): number {
    return this.definition.experience;
  }

  public get substance(): Substance {
    return this.definition.substance;
  }

  public get facing(): number {
    return this.body.rotation.y;
  }

  public get isSolid(): boolean {
    return this.isActive && !this.health.isDead;
  }

  /** Está preparando o lanzando un golpe, o en mitad de un combo. */
  public get isAttacking(): boolean {
    if (this.health.isDead) return false;
    const { phase } = this.attack;
    return phase === "windup" || phase === "active" || this.ai.hasPendingCombo;
  }

  public get isVulnerable(): boolean {
    return this.vulnerableTime > 0;
  }

  /** No puede actuar, por un parry o por un aturdimiento. */
  private get isIncapacitated(): boolean {
    return this.isVulnerable || this.stunTime > 0;
  }

  public get state(): EnemyState {
    if (this.health.isDead) return "dead";
    if (this.isIncapacitated) return "staggered";
    switch (this.attack.phase) {
      case "windup":
        return "windup";
      case "active":
        return "attack";
      case "recovery":
        return "recovery";
      default:
        return this.ai.mode;
    }
  }

  public get weaponTip(): Vector3 {
    return this.visual.weaponTip;
  }

  /** Cómo se mueve el golpe en curso. */
  public get strike(): EnemyStrike | null {
    return this.visual.getStrike(this.attack);
  }

  /** Lo que deja estela en el golpe en curso. */
  public get trailSources(): readonly TrailSource[] {
    const { strike } = this;
    return strike ? this.visual.getTrailSources(strike) : [];
  }

  /** Está combatiendo con el jugador. */
  public get isEngaged(): boolean {
    return !this.health.isDead && this.ai.mode === "chase";
  }

  /** Lejos del jugador no se simula ni se dibuja. */
  public setActive(isActive: boolean): void {
    if (this.isActive === isActive) return;
    this.isActive = isActive;
    if (!isActive && !this.health.isDead && this.ai.mode !== "idle") this.respawn();
    this.body.setEnabled(isActive && !this.isCorpseGone);
  }

  /**
   * `playerPosition` es null si no hay a quién atacar (jugador muerto). `canStartAttack` es false
   * cuando ya atacan bastantes a la vez.
   */
  public update(dt: number, playerPosition: Vector3 | null, canStartAttack = true): void {
    if (dt <= 0) return;
    this.previousPosition.copyFrom(this.position);
    if (this.health.isDead) {
      this.updateDeath(dt);
      return;
    }
    this.vulnerableTime = Math.max(0, this.vulnerableTime - dt);
    this.stunTime = Math.max(0, this.stunTime - dt);
    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    this.attack.update(dt);

    if (!this.isIncapacitated && !this.attack.current) {
      this.decide(dt, playerPosition, canStartAttack);
    }
    switch (this.state) {
      case "chase":
        this.chase(dt, playerPosition ?? this.home);
        break;
      case "return":
        this.moveTowards(dt, this.home, this.definition.returnSpeed, 0);
        break;
      case "windup":
        // Una vez lanzado el golpe no corrige la dirección, para que se pueda esquivar.
        if (playerPosition) this.faceTowards(dt, playerPosition);
        this.standStill(dt);
        break;
      case "attack":
        this.lunge(dt, playerPosition);
        break;
      case "recovery":
      case "staggered":
        this.stopShort(dt);
        break;
      default:
        this.standStill(dt);
    }
    this.syncPosition();
    if (this.position.y < GameConfig.physics.fallResetY) this.respawn();
    this.announceStrike();
    this.breathe(dt);
    this.animate(dt);
  }

  /** Un parry interrumpe el ataque y abre la ventana de contraataque. */
  public becomeVulnerable(): void {
    if (this.health.isDead) return;
    this.attack.cancel();
    this.ai.cancelCombo();
    this.vulnerableTime = GameConfig.combat.vulnerableSeconds;
  }

  /** Aturdimiento sin daño crítico. No interrumpe los ataques que tampoco admiten parry. */
  public stun(seconds: number): void {
    if (this.attack.current?.isParryable === false && this.attack.phase !== "recovery") return;
    this.attack.cancel();
    this.ai.cancelCombo();
    this.stunTime = Math.max(this.stunTime, seconds);
  }

  public onHit(): void {
    this.ai.provoke();
    this.hitFlashTime = GameConfig.combat.hitFlashSeconds;
    this.visual.playFlinch();
    if (this.health.isDead) {
      this.attack.cancel();
      this.burn.clear();
      this.deathTime = 0;
      this.hasCollapsed = false;
      this.signal("death", this.weight);
    }
  }

  /** Vuelve a su sitio con toda la vida y el patrón desde el principio. */
  public respawn(): void {
    this.health.reset();
    this.attack.cancel();
    this.ai.reset();
    this.burn.clear();
    this.vulnerableTime = 0;
    this.stunTime = 0;
    this.hitFlashTime = 0;
    this.placeAtHome();
  }

  private animate(dt: number): void {
    this.visual.update(
      dt,
      {
        state: this.state,
        attack: this.attack,
        vulnerableTime: this.vulnerableTime,
        stunTime: this.stunTime,
        deathTime: this.deathTime,
        isBurning: this.burn.isActive,
        isHit: this.hitFlashTime > 0,
        isHiding: this.isHiding,
      },
      this.footing.measure(dt, false),
    );
  }

  private get isHiding(): boolean {
    return this.isAmbusher && this.ai.mode === "idle";
  }

  /** Avisa de cuándo prepara el golpe, lo lanza y llega al suelo; en los saltos, al aterrizar. */
  private announceStrike(): void {
    const { attack } = this;
    if (attack.justStarted) {
      this.hasSwung = false;
      this.hasImpacted = false;
      this.signal("windup", this.weight);
    }
    if (!attack.current || attack.phase === "windup") return;
    if (!this.hasSwung) {
      this.hasSwung = true;
      this.signal("swing", this.weight);
    }
    const impact = this.strike?.impact;
    if (!impact || this.hasImpacted) return;
    if (impact.at === 2 && attack.phase === "active") return;
    this.hasImpacted = true;
    const forward = new Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)).scaleInPlace(impact.forward);
    this.signal("impact", impact.power, this.position.add(forward));
  }

  /** Se le oye respirar mientras no hace otra cosa, también al que espera escondido. */
  private breathe(dt: number): void {
    this.breathTime -= dt;
    if (this.breathTime > 0 || this.attack.current || this.isIncapacitated) return;
    this.breathTime = randomBetween(GameConfig.enemy.breathSeconds);
    this.signal("breath", this.weight);
  }

  private signal(signal: EnemySignal, power: number, position: Vector3 = this.position): void {
    this.onSignal(this, signal, position, power);
  }

  private get isCorpseGone(): boolean {
    return this.health.isDead && this.deathTime >= GameConfig.enemy.corpseSeconds;
  }

  private decide(dt: number, playerPosition: Vector3 | null, canStartAttack: boolean): void {
    const playerDistance = playerPosition ? Vector3.Distance(this.position, playerPosition) : null;
    const homeDistance = Math.hypot(this.position.x - this.home.x, this.position.z - this.home.z);

    // Si el jugador escapa, el combate empieza de cero.
    const previousMode = this.ai.mode;
    if (this.ai.updateMode(playerDistance, homeDistance)) {
      this.health.reset();
      this.burn.clear();
    }

    if (previousMode === "idle" && this.ai.mode === "chase") {
      this.visual.playNotice();
      this.signal("notice", this.weight);
    }

    if (this.ai.mode === "chase" && playerPosition && playerDistance !== null) {
      const attack = this.ai.chooseAttack(dt, playerDistance, canStartAttack);
      if (attack && !(attack.orbSpeed && this.isViewBlocked(playerPosition))) {
        this.attack.start(attack);
      }
    }
  }

  private isViewBlocked(target: Vector3): boolean {
    const chest = new Vector3(0, GameConfig.combat.impactHeight, 0);
    return this.collision.raycast(this.position.add(chest), target.add(chest)) !== null;
  }

  /** Se acerca al jugador; los que atacan a distancia retroceden si lo tienen encima. */
  private chase(dt: number, target: Vector3): void {
    const { chaseSpeed, stopDistance, retreatDistance = 0 } = this.definition;
    const away = this.position.subtract(target);
    away.y = 0;
    if (away.length() >= retreatDistance) {
      this.moveTowards(dt, target, chaseSpeed, stopDistance);
      return;
    }
    this.faceTowards(dt, target);
    const { retreatSpeedRatio, acceleration } = GameConfig.enemy;
    const velocity = away.normalize().scaleInPlace(chaseSpeed * retreatSpeedRatio);
    this.motor.move(dt, velocity, acceleration);
  }

  private moveTowards(dt: number, target: Vector3, speed: number, stopDistance: number): void {
    this.faceTowards(dt, target);
    const direction = new Vector3(target.x - this.position.x, 0, target.z - this.position.z);
    if (direction.length() <= stopDistance) {
      this.stuckTime = 0;
      this.standStill(dt);
      return;
    }
    direction.normalize();

    if (this.sidestepTime > 0) {
      this.sidestepTime -= dt;
      const side = new Vector3(direction.z, 0, -direction.x).scale(this.sidestepSign);
      this.motor.move(dt, side.scale(speed), GameConfig.enemy.acceleration);
      return;
    }

    const cfg = GameConfig.enemy;
    const moved = this.motor.move(dt, direction.scale(speed), cfg.acceleration);
    this.stuckTime = moved < speed * dt * 0.3 ? this.stuckTime + dt : 0;
    if (this.stuckTime > cfg.stuckSeconds) {
      this.stuckTime = 0;
      this.sidestepTime = cfg.sidestepSeconds;
      this.sidestepSign *= -1;
    }
  }

  private lunge(dt: number, playerPosition: Vector3 | null): void {
    const attack = this.attack.current;
    if (!attack?.lungeDistance) {
      this.stopShort(dt);
      return;
    }
    // Se recorta el paso para no acabar dentro del jugador, ni siquiera a pocos FPS.
    const room = playerPosition
      ? Vector3.Distance(this.position, playerPosition) - this.definition.lungeStopDistance
      : Infinity;
    const speed = Math.min(attack.lungeDistance / attack.activeSeconds, Math.max(0, room) / dt);
    const velocity = new Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)).scale(speed);
    this.motor.move(dt, velocity, Infinity);
  }

  private standStill(dt: number): void {
    this.motor.move(dt, Vector3.ZeroReadOnly, GameConfig.enemy.acceleration);
  }

  /** Se detiene en seco, sin arrastrar la inercia de un salto. */
  private stopShort(dt: number): void {
    this.motor.move(dt, Vector3.ZeroReadOnly, Infinity);
  }

  private syncPosition(): void {
    this.body.position.copyFrom(this.position);
    this.body.position.y += this.height / 2;
  }

  private placeAtHome(): void {
    this.position.copyFrom(this.home);
    this.previousPosition.copyFrom(this.home);
    this.body.rotation.set(0, this.homeFacing, 0);
    this.visual.reset(this.isAmbusher);
    this.body.setEnabled(this.isActive);
    this.motor.reset();
    this.stuckTime = 0;
    this.sidestepTime = 0;
    this.footing.reset();
    this.syncPosition();
  }

  /** Cae y al cabo de un momento la isla lo reclama. */
  private updateDeath(dt: number): void {
    this.deathTime += dt;
    if (!this.hasCollapsed && this.deathTime >= GameConfig.enemy.deathFallSeconds * 0.85) {
      this.hasCollapsed = true;
      this.signal("collapse", this.weight);
    }
    this.animate(dt);
    if (this.isCorpseGone) this.body.setEnabled(false);
  }

  private faceTowards(dt: number, target: Vector3): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    if (dx * dx + dz * dz < 0.0001) return;
    this.body.rotation.y = lerpAngle(
      this.body.rotation.y,
      Math.atan2(dx, dz),
      damp(this.definition.turnRate, dt),
    );
  }
}
