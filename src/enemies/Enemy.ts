import { Mesh, type Scene, type ShadowGenerator, Vector3 } from "@babylonjs/core";
import { Footing } from "@/characters/Footing";
import type { TrailSource } from "@/characters/WeaponTrail";
import { AttackRunner } from "@/combat/AttackRunner";
import { BurnStatus } from "@/combat/BurnStatus";
import { HealthSystem } from "@/combat/HealthSystem";
import type { HitImpact, Opponent, PlayerView, Substance } from "@/combat/Opponent";
import { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle, randomBetween } from "@/core/MathUtils";
import type { CollisionWorld } from "@/world/CollisionWorld";
import { EnemyAI, type EnemyState } from "./EnemyAI";
import type { EnemyBehavior, EnemyDefinition, EnemyType } from "./EnemyCatalog";
import type { EnemyStrike } from "./EnemyClips";
import type { EnemyModelFactory } from "./EnemyModels";
import { EnemyVisual } from "./EnemyVisual";
import { Footwork } from "./Footwork";
import { Poise } from "./Poise";

/** Momentos que se acompañan con sonido, efectos y cámara. */
export type EnemySignal =
  | "notice" | "breath" | "footstep" | "hop" | "windup" | "swing" | "impact" | "death" | "collapse";

export interface EnemyContext {
  player: PlayerView;
  /** False si ya atacan bastantes a la vez. */
  canStartAttack: boolean;
  /** Lado (1 o -1) hacia el que rondar para separarse de otro enemigo; 0 si no estorba a nadie. */
  crowdSide: number;
}

/** `power`, de 0 a 1, es la fuerza del golpe o el peso del que pisa o cae. */
export type EnemySignalHandler = (enemy: Enemy, signal: EnemySignal, position: Vector3, power: number) => void;

/**
 * Enemigo común: persigue al jugador, lo ronda, lo ataca con patrones aprendibles y vuelve a su sitio
 * si lo pierde. Si recibe bastante castigo seguido, pierde el equilibrio y se interrumpe.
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
  private readonly footwork: Footwork;
  private readonly poise: Poise;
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
  private recoilTime = 0;
  private hitFlashTime = 0;
  private deathTime = 0;
  /** Parte del paso del golpe que ya ha dado, de 0 a 1. */
  private advanced = 0;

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
    this.poise = new Poise(definition.poise);
    this.footwork = new Footwork(definition.footwork, this.motor, (x, z) => {
      const { position } = this;
      return collision.getFloor(position.x + x, position.z + z, position.y) - position.y;
    });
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

  /** No puede actuar, por un parry, un aturdimiento o por haber perdido el equilibrio. */
  private get isIncapacitated(): boolean {
    return this.isVulnerable || this.stunTime > 0 || this.recoilTime > 0;
  }

  public get state(): EnemyState {
    if (this.health.isDead) return "dead";
    if (this.isIncapacitated) return "staggered";
    if (this.footwork.isHopping) return "evade";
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

  public update(dt: number, context: EnemyContext): void {
    if (dt <= 0) return;
    const { player } = context;
    const target = player.isAlive ? player.position : null;
    this.previousPosition.copyFrom(this.position);
    if (this.health.isDead) {
      this.updateDeath(dt);
      return;
    }
    this.vulnerableTime = Math.max(0, this.vulnerableTime - dt);
    this.stunTime = Math.max(0, this.stunTime - dt);
    this.recoilTime = Math.max(0, this.recoilTime - dt);
    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    this.poise.update(dt);
    this.attack.update(dt);

    if (!this.isIncapacitated && !this.attack.current && !this.footwork.isHopping) this.decide(dt, context);
    switch (this.state) {
      case "chase": {
        const goal = target ?? this.home;
        this.faceTowards(dt, goal);
        this.footwork.stalk(dt, this.getOffset(goal), this.ai.isEager && context.canStartAttack, context.crowdSide);
        break;
      }
      case "return":
        this.faceTowards(dt, this.home);
        this.footwork.travel(dt, this.getOffset(this.home), this.definition.returnSpeed);
        break;
      case "evade":
        if (target) this.faceTowards(dt, target);
        this.footwork.updateHop(dt);
        break;
      case "windup":
      case "attack":
        this.updateStrike(dt, target);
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

  /** A los enemigos comunes los rompe cualquier parry, aunque les queden golpes por dar. */
  public takeParry(): boolean {
    if (this.health.isDead) return true;
    this.interrupt();
    this.recoilTime = 0;
    this.vulnerableTime = GameConfig.combat.vulnerableSeconds;
    return true;
  }

  /** Aturdimiento sin daño crítico. */
  public stun(seconds: number): void {
    if (this.isUnstoppable) return;
    this.interrupt();
    this.stunTime = Math.max(this.stunTime, seconds);
  }

  public onHit(impact?: HitImpact): void {
    this.ai.provoke();
    this.hitFlashTime = GameConfig.combat.hitFlashSeconds;
    this.visual.playFlinch();
    if (impact) this.absorb(impact);
    if (this.health.isDead) {
      this.interrupt();
      this.burn.clear();
      this.deathTime = 0;
      this.hasCollapsed = false;
      this.signal("death", this.weight);
    }
  }

  /** Los ataques que no admiten parry tampoco se interrumpen. */
  private get isUnstoppable(): boolean {
    return this.attack.current?.isParryable === false && this.attack.phase !== "recovery";
  }

  private interrupt(): void {
    this.attack.cancel();
    this.footwork.cancelHop();
    this.ai.interrupt();
  }

  /** El golpe lo empuja y, si agota su aguante, le hace perder el equilibrio. */
  private absorb({ force, direction }: HitImpact): void {
    const { pushPerForce, recoilSeconds } = GameConfig.enemy;
    this.motor.push(direction.scale(force * pushPerForce * (1 - 0.85 * this.weight)));
    if (!this.poise.take(force) || this.isIncapacitated || this.isUnstoppable) return;
    this.interrupt();
    this.recoilTime = recoilSeconds;
  }

  /** Vuelve a su sitio con toda la vida y el patrón desde el principio. */
  public respawn(): void {
    this.health.reset();
    this.attack.cancel();
    this.ai.reset();
    this.poise.reset();
    this.burn.clear();
    this.vulnerableTime = 0;
    this.stunTime = 0;
    this.recoilTime = 0;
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
        recoilTime: this.recoilTime,
        hopProgress: this.footwork.isHopping ? this.footwork.hopProgress : null,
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

  private decide(dt: number, { player, canStartAttack }: EnemyContext): void {
    const playerDistance = player.isAlive ? Vector3.Distance(this.position, player.position) : null;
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

    if (this.ai.mode !== "chase" || playerDistance === null) return;
    const step = this.ai.decide(dt, {
      distance: playerDistance,
      angle: this.getAngleTo(player.position),
      canStart: canStartAttack,
      threat: player.threat,
      isPlayerHealing: player.isHealing,
    });
    if (!step) return;
    if ("hop" in step) {
      if (this.footwork.startHop(step.hop, this.getOffset(player.position))) this.signal("hop", this.weight);
    } else if (!(step.orbSpeed && this.isViewBlocked(player.position))) {
      this.advanced = 0;
      this.attack.start(step);
    }
  }

  private isViewBlocked(target: Vector3): boolean {
    const chest = new Vector3(0, GameConfig.combat.impactHeight, 0);
    return this.collision.raycast(this.position.add(chest), target.add(chest)) !== null;
  }

  /**
   * Prepara el golpe de cara al jugador y da el paso que lo acompaña. Fijada la dirección, ya no la
   * corrige: el golpe se puede esquivar.
   */
  private updateStrike(dt: number, target: Vector3 | null): void {
    const { current: attack, phase, phaseProgress, lungeProgress } = this.attack;
    if (!attack) return;
    const isAiming = attack.orbSpeed !== undefined || (phase === "windup" && phaseProgress < this.definition.lockAt);
    if (target && isAiming) this.faceTowards(dt, target);
    if (!attack.lungeDistance || lungeProgress <= 0) {
      if (phase === "windup") this.standStill(dt);
      else this.stopShort(dt);
      return;
    }
    const wanted = (lungeProgress - this.advanced) * attack.lungeDistance;
    this.advanced = lungeProgress;
    // Se recorta el paso para no acabar dentro del jugador, ni siquiera a pocos FPS.
    const room = target ? this.getOffset(target).length() - this.definition.lungeStopDistance : Infinity;
    const speed = Math.min(wanted, Math.max(0, room)) / dt;
    this.motor.move(dt, new Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)).scaleInPlace(speed), Infinity);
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
    this.footwork.reset();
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

  /** De sus pies a un punto, en horizontal. */
  private getOffset(target: Vector3): Vector3 {
    return new Vector3(target.x - this.position.x, 0, target.z - this.position.z);
  }

  /** Desvío de un punto respecto al frente, de -PI a PI. */
  private getAngleTo(target: Vector3): number {
    const { x, z } = this.getOffset(target);
    const offset = Math.atan2(x, z) - this.facing;
    return Math.atan2(Math.sin(offset), Math.cos(offset));
  }

  private faceTowards(dt: number, target: Vector3): void {
    const { x, z } = this.getOffset(target);
    if (x * x + z * z < 0.0001) return;
    this.body.rotation.y = lerpAngle(
      this.body.rotation.y,
      Math.atan2(x, z),
      damp(this.definition.turnRate, dt),
    );
  }
}
