import { Mesh, type Scene, type ShadowGenerator, TransformNode, Vector3 } from "@babylonjs/core";
import { Footing } from "@/characters/Footing";
import { HumanoidAnimator, type Motion } from "@/characters/HumanoidAnimator";
import { HumanoidRig } from "@/characters/HumanoidRig";
import type { ClipKey } from "@/characters/Pose";
import { AttackRunner } from "@/combat/AttackRunner";
import { BurnStatus } from "@/combat/BurnStatus";
import { HealthSystem } from "@/combat/HealthSystem";
import type { Opponent, PlayerView } from "@/combat/Opponent";
import { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { damp, randomBetween } from "@/core/MathUtils";
import type { CollisionWorld } from "@/world/CollisionWorld";
import { BossAI, isSpecial, scaleStep } from "./BossAI";
import { BossEffects } from "./BossEffects";
import type { BossDefinition, BossImpact, BossManeuver, BossPhase, BossStep, BossStrike } from "./BossTypes";
import { createKnightModel, KNIGHT_PROPORTIONS, type KnightModel } from "./KnightModels";
import { Reflex } from "./Reflex";

/**
 * - `dormant`: espera en su arena.
 * - `awakening`: se pone en guardia; empieza el combate.
 * - `fighting` y `transition`: combate y cambio de fase.
 * - `triumph`: el jugador ha muerto.
 * - `dying` y `defeated`: cae y solo queda su arma clavada en la arena.
 */
export type BossMode =
  | "dormant" | "awakening" | "fighting" | "transition" | "triumph" | "dying" | "defeated";

/** Momentos que se acompañan con sonido, efectos y cámara. */
export type BossSignal =
  | "awaken" | "fight" | "breath" | "footstep" | "dash" | "leap" | "fadeOut" | "fadeIn"
  | "windup" | "swing" | "spent" | "chargeSpecial" | "releaseSpecial"
  | "transition" | "burst" | "phaseTwo" | "death" | "swordDrop" | "collapse" | "vanish"
  | BossImpact;

export type BossSignalHandler = (boss: Boss, signal: BossSignal, position: Vector3) => void;

interface ActiveManeuver {
  step: BossManeuver;
  elapsed: number;
  direction: Vector3;
  side: 1 | -1;
}

const STRIDES = {
  swiftKnight: { length: 0.2, lift: 0.07, runLift: 0.15, maxCadence: 2.7, sway: 1.5 },
  colossalKnight: { length: 0.15, lift: 0.075, maxCadence: 1.5, sway: 3 },
};

/** Momento de la transición en que estalla la energía. */
const BURST_AT = { swiftKnight: 0.55, colossalKnight: 0.51 };
const COLLAPSE_AT = { swiftKnight: 0.8, colossalKnight: 0.84 };
/** Hueco que deja entre su cuerpo y el del jugador al avanzar. */
const ADVANCE_GAP = 0.25;
/** Parte del camino que ya ha hecho un salto en picado al quedarse suspendido. */
const HANG_TRAVEL = 0.3;
/** Al rondar demasiado cerca, metros por segundo a los que se separa. */
const BACK_OFF_SPEED = 1.8;
/** Segundos que ronda hacia un lado antes de cambiar. */
const STRAFE_SECONDS = { min: 0.5, max: 1.4 };
/** Tras un aturdimiento, tiempo en que no se le puede volver a aturdir. */
const STUN_RESISTANCE_SECONDS = 10;
const CORPSE_SECONDS = 3;
/** Largo y medio ancho del cuerpo tendido, en fracciones de su altura. */
const CORPSE_LENGTH = 0.8;
const CORPSE_GIRTH = 0.36;
/** Metros por segundo a los que aparta a quien tiene debajo. */
const CORPSE_PUSH_SPEED = 3.2;
const VANISH_SECONDS = 1.6;
/** Distancia del jugador a la que reaparece tras hacerse sombra, y lo que tarda en disolverse. */
const SHADOW_DISTANCE = 5;
const SHADOW_FADE_SECONDS = 0.14;
const ACTIVE_DISTANCE = 110;
/** Grados que puede girar la cabeza sin mover el cuerpo, y los que puede agacharla. */
const MAX_GAZE = 100;
const MAX_GAZE_DOWN = 38;
/** Los especiales no salen nada más empezar el combate ni al cambiar de fase. */
const FIRST_SPECIAL_DELAY = 8;

/**
 * Jefe: un caballero vacío con dos fases, que elige patrones aprendibles y cuyos golpes normales se
 * pueden contrarrestar. Sus datos están en SwiftKnight y ColossalKnight.
 *
 * Un parry a un golpe suelto lo deja vulnerable. En mitad de una combinación hacen falta dos: el primero
 * solo desvía el golpe y el segundo la rompe del todo.
 */
export class Boss implements Opponent {
  public readonly id: string;
  public readonly isBoss = true;
  public readonly substance = "metal";
  public readonly health: HealthSystem;
  public readonly attack = new AttackRunner();
  public readonly burn = new BurnStatus();
  public readonly body: Mesh;
  public readonly position: Vector3;
  public readonly previousPosition: Vector3;
  /** Lo ha vencido alguna vez: ya no vuelve por su cuenta. */
  public isConquered = false;
  private isRematch = false;
  private readonly model: TransformNode;
  private readonly rig: HumanoidRig;
  private readonly visual: KnightModel;
  private readonly animator: HumanoidAnimator;
  private readonly effects: BossEffects;
  private readonly footing: Footing;
  private readonly motor: CharacterMotor;
  private readonly ai: BossAI;
  private currentMode: BossMode = "dormant";
  private currentPhase: BossPhase = 1;
  /** El cuerpo no se deshace mientras sea true. */
  public holdsCorpse = false;
  private stateTime = 0;
  private queue: BossStep[] = [];
  private strike: BossStrike | null = null;
  private advanced = 0;
  private maneuver: ActiveManeuver | null = null;
  private vulnerableTime = 0;
  private stunTime = 0;
  private stunResistance = 0;
  private hitFlashTime = 0;
  private readonly reflexes: { punish: Reflex; retreat: Reflex | null; evade: Reflex | null };
  /** Cuánto lleva el jugador a su espalda. */
  private rearTime = 0;
  private breathTime = 0;
  private strafeTime = 0;
  private strafeSide: 1 | -1 = 1;
  private actionCount = 0;
  /** Golpes que lleva de la combinación en curso y cuántos le han parado. */
  private comboLength = 0;
  private comboParries = 0;
  /** A quién sigue con la mirada. */
  private watched: Vector3 | null = null;
  /** Acaba de correr tras el jugador para no cortar la combinación. */
  private hasChased = false;
  private repositionCount = 0;
  /** Altura a la que está del suelo, y velocidad con que cae si lo interrumpen en el aire. */
  private altitude = 0;
  private fallSpeed = 0;
  /** Ha terminado de golpear y aún no ha dejado un respiro. */
  private needsRest = false;
  private hasBurst = false;
  private hasDropped = false;
  private hasCollapsed = false;

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    collision: CollisionWorld,
    public readonly definition: BossDefinition,
    /** Centro de la arena, donde espera. */
    public readonly home: Vector3,
    private readonly homeFacing: number,
    private readonly onSignal: BossSignalHandler,
  ) {
    const { id, height, maxHealth, stances, punish, retreat, evade } = definition;
    this.id = id;
    this.reflexes = {
      punish: new Reflex(punish),
      retreat: retreat ? new Reflex(retreat) : null,
      evade: evade ? new Reflex(evade) : null,
    };
    this.health = new HealthSystem(maxHealth);
    this.position = home.clone();
    this.previousPosition = home.clone();
    this.ai = new BossAI(definition);
    this.motor = new CharacterMotor(this, collision);
    collision.addBody(this);

    this.body = new Mesh(id, scene);
    this.model = new TransformNode(`${id}Model`, scene);
    this.model.parent = this.body;
    this.model.position.y = -height / 2;
    this.rig = new HumanoidRig(id, scene, this.model, { height, ...KNIGHT_PROPORTIONS[id] });
    this.visual = createKnightModel(id, id, scene, this.rig);
    for (const mesh of this.visual.armor) shadowGenerator.addShadowCaster(mesh, false);
    shadowGenerator.addShadowCaster(this.visual.cape.mesh, false);
    this.footing = new Footing(collision, this.position, () => this.facing);
    this.animator = new HumanoidAnimator(
      this.rig,
      stances[1],
      STRIDES[id],
      (side) => this.signal("footstep", this.rig.bones[`foot${side}`].getAbsolutePosition()),
      (x, z) => (this.altitude > 0 ? 0 : this.footing.getGround(x, z)),
    );
    this.effects = new BossEffects(scene, this.definition, this.rig, this.visual);
    this.reset();
  }

  public get name(): string {
    return this.definition.name;
  }

  public get experience(): number {
    const { experience } = this.definition;
    return Math.round(experience * (this.isRematch ? GameConfig.boss.rematchExperienceRatio : 1));
  }

  public get weaponTip(): Vector3 {
    const { bones, proportions } = this.rig;
    // Las cuchillas las lanza con la mano libre.
    const [bone, tip] = this.strike?.attack.orbSpeed
      ? [bones.forearmL, new Vector3(0, -proportions.forearm * this.height, 0)]
      : [bones.weapon, new Vector3(0, 0, this.visual.blade.to)];
    return Vector3.TransformCoordinates(tip, bone.computeWorldMatrix(true));
  }

  public get height(): number {
    return this.definition.height;
  }

  public get radius(): number {
    return this.definition.radius;
  }

  public get isMassive(): boolean {
    return this.definition.isMassive;
  }

  public get facing(): number {
    return this.body.rotation.y;
  }

  public get mode(): BossMode {
    return this.currentMode;
  }

  public get phase(): BossPhase {
    return this.currentPhase;
  }

  public get isSolid(): boolean {
    return !this.health.isDead;
  }

  /** En la estocada especial atraviesa al jugador. */
  public get ignoresBodies(): boolean {
    return this.strike?.advance?.passesThrough === true && this.attack.phase === "active";
  }

  public get isVulnerable(): boolean {
    return this.vulnerableTime > 0;
  }

  public get isProtected(): boolean {
    return (
      this.currentMode === "dormant" ||
      this.currentMode === "awakening" ||
      this.currentMode === "transition"
    );
  }

  /** Ha terminado de caer y su cuerpo sigue en la arena. */
  public get hasFallen(): boolean {
    return this.currentMode === "dying" && this.stateTime >= this.definition.deathSeconds;
  }

  /** El combate está en marcha, desde que despierta hasta que cae. */
  public get isEngaged(): boolean {
    return !["dormant", "dying", "defeated"].includes(this.currentMode);
  }

  /** Golpe que está dando. */
  public get currentStrike(): BossStrike | null {
    return this.strike;
  }

  /** Le quedan golpes de la combinación en curso. */
  private get hasPendingStrike(): boolean {
    return this.queue.some(({ kind }) => kind === "strike");
  }

  public async prepare(): Promise<void> {
    await this.effects.prepare();
  }

  public update(dt: number, player: PlayerView): void {
    if (dt <= 0) return;
    const isNear = Vector3.Distance(player.position, this.home) < ACTIVE_DISTANCE;
    this.body.setEnabled(isNear);
    if (!isNear) return;

    this.previousPosition.copyFrom(this.position);
    this.stateTime += dt;
    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    this.fall(dt);
    switch (this.currentMode) {
      case "dormant":
        if (player.isAlive && this.getDistance(player.position) < this.definition.awakenDistance) {
          this.awaken();
        }
        break;
      case "awakening":
        if (player.isAlive) this.turnTowards(player.position, 2.5 * dt);
        if (this.stateTime >= this.definition.awakenSeconds) {
          this.enter("fighting");
          this.delaySpecials();
          this.signal("fight");
        }
        break;
      case "fighting":
      case "triumph":
        this.updateFight(dt, player);
        break;
      case "transition":
        this.updateTransition(dt);
        break;
      case "dying":
        this.updateDeath();
        break;
    }
    this.present(dt);
  }

  /** Empieza el combate. También sirve para volver a desafiarlo tras vencerlo. */
  public awaken(): void {
    this.isRematch = this.currentMode === "defeated";
    if (this.isRematch) this.prepareFight();
    this.enter("awakening");
    this.signal("awaken");
  }

  /** Vuelve a su sitio con toda la vida, en la primera fase y con los patrones desde el principio. */
  public reset(): void {
    if (this.isConquered) this.showRemains();
    else this.prepareFight();
  }

  public takeParry(): boolean {
    this.comboParries++;
    if (this.hasPendingStrike && this.comboParries < GameConfig.combat.bossComboParries) {
      this.animator.playFlinch(this.isMassive ? 0.5 : 1);
      return false;
    }
    this.becomeVulnerable();
    return true;
  }

  private becomeVulnerable(): void {
    if (this.currentMode !== "fighting" || this.health.isDead) return;
    this.interrupt();
    this.queue = [];
    this.vulnerableTime = GameConfig.combat.vulnerableSeconds;
  }

  /** Los ataques especiales no se interrumpen, y tras un aturdimiento resiste el siguiente. */
  public stun(seconds: number): void {
    if (this.currentMode !== "fighting" || this.stunResistance > 0) return;
    if (this.attack.current?.isParryable === false && this.attack.phase !== "recovery") return;
    this.interrupt();
    this.queue = [];
    this.stunTime = seconds;
    this.stunResistance = STUN_RESISTANCE_SECONDS;
  }

  public onHit(): void {
    this.hitFlashTime = GameConfig.combat.hitFlashSeconds;
    this.animator.playFlinch(this.isMassive ? 0.45 : 1);
    if (!this.health.isDead || this.currentMode === "dying") return;
    this.interrupt();
    this.queue = [];
    this.vulnerableTime = 0;
    this.stunTime = 0;
    this.burn.clear();
    this.isConquered = true;
    this.enter("dying");
    this.signal("death");
  }

  // --- Combate ---------------------------------------------------------------------------------

  private updateFight(dt: number, player: PlayerView): void {
    const playerPosition = player.isAlive ? player.position : null;
    this.watched = playerPosition;
    this.ai.update(dt);
    this.vulnerableTime = Math.max(0, this.vulnerableTime - dt);
    this.stunTime = Math.max(0, this.stunTime - dt);
    this.stunResistance = Math.max(0, this.stunResistance - dt);
    for (const reflex of Object.values(this.reflexes)) reflex?.update(dt);

    if (this.currentPhase === 1 && this.health.current <= this.health.max / 2 && playerPosition) {
      this.interrupt();
      this.queue = [];
      this.vulnerableTime = 0;
      this.stunTime = 0;
      this.enter("transition");
      this.signal("transition");
      this.brake(dt);
      return;
    }
    if (!playerPosition) {
      // El jugador ha muerto: termina el golpe en curso y se queda en guardia.
      if (this.currentMode === "fighting") this.enter("triumph");
      this.queue = [];
      this.maneuver = null;
    }

    this.watchBack(dt, playerPosition);
    this.attack.update(dt);
    if (this.isVulnerable || this.stunTime > 0) {
      this.brake(dt);
      return;
    }
    if (this.attack.current && this.strike) {
      this.updateStrike(dt, this.strike, playerPosition);
      return;
    }
    this.strike = null;
    if (!playerPosition) {
      this.motor.move(dt, Vector3.ZeroReadOnly, this.definition.movement.acceleration);
      return;
    }
    if (this.maneuver) {
      this.updateManeuver(dt, this.maneuver, playerPosition);
      if (this.maneuver) return;
    }
    if (this.queue.length > 0) {
      this.startNextStep(playerPosition);
      if (this.strike || this.maneuver) return;
    }
    if (this.needsRest) {
      this.needsRest = false;
      this.ai.rest(this.currentPhase);
      this.reposition(playerPosition);
      if (this.maneuver) return;
    }
    this.breathe(dt);
    this.moveFreely(dt, playerPosition, player);
  }

  /** Cuenta el tiempo que el jugador pasa detrás; al volver a tenerlo delante, lo va olvidando. */
  private watchBack(dt: number, playerPosition: Vector3 | null): void {
    const { rearGuard } = this.definition;
    if (!rearGuard || !playerPosition || this.isVulnerable || this.stunTime > 0) return;
    const isBehind =
      Math.abs(this.getAngleTo(playerPosition)) > (rearGuard.angleDegrees * Math.PI) / 180 &&
      this.getDistance(playerPosition) < rearGuard.maxDistance;
    this.rearTime = Math.max(0, this.rearTime + (isBehind ? dt : -dt));
  }

  private breathe(dt: number): void {
    this.breathTime -= dt;
    if (this.breathTime > 0) return;
    this.breathTime = randomBetween(GameConfig.enemy.breathSeconds);
    this.signal("breath");
  }

  /** Continúa el patrón; los pasos que ya no tienen sentido lo dan por terminado. */
  private startNextStep(playerPosition: Vector3): void {
    const { chase } = this.definition;
    const step = this.queue.shift();
    const distance = this.getDistance(playerPosition);
    if (!step || distance > (step.onlyWithin ?? Infinity)) {
      this.queue = [];
      return;
    }
    if (step.kind === "maneuver") {
      this.startManeuver(step, playerPosition);
    } else if (this.comboLength > 0 && !this.hasChased && distance > chase.beyond && canFollow(step)) {
      // Alejarse no corta la combinación: primero lo alcanza y luego sigue por donde iba.
      this.hasChased = true;
      this.queue.unshift(step);
      this.startManeuver(chase.step, playerPosition);
    } else {
      this.startStrike(step);
    }
  }

  /** Empieza un patrón entero; devuelve false si ninguno encaja o aún no toca. */
  private startPattern(playerPosition: Vector3, isPunishing: boolean): boolean {
    const pattern = this.ai.choose({
      phase: this.currentPhase,
      distance: this.getDistance(playerPosition),
      angle: this.getAngleTo(playerPosition),
      isPunishing,
    });
    if (!pattern) return false;
    this.startCombo(pattern.steps, playerPosition);
    return true;
  }

  private startCombo(steps: readonly BossStep[], playerPosition: Vector3): void {
    this.beginCombo(steps);
    this.startNextStep(playerPosition);
  }

  private beginCombo(steps: readonly BossStep[]): void {
    this.queue = [...steps];
    this.comboLength = 0;
    this.comboParries = 0;
    this.hasChased = false;
  }

  /** Pasos que no vienen de un patrón: en la segunda fase cambian igual que los demás. */
  private adapt(steps: readonly BossStep[]): readonly BossStep[] {
    return this.currentPhase === 1 ? steps : steps.map((step) => scaleStep(step, this.definition.phaseTwo));
  }

  /** Al terminar una combinación cambia de sitio, siempre en el mismo orden. */
  private reposition(playerPosition: Vector3): void {
    const { reposition } = this.definition;
    if (!reposition) return;
    const step = reposition[this.repositionCount++ % reposition.length];
    if (step) this.startManeuver(step, playerPosition);
  }

  private startStrike(step: BossStrike): void {
    this.actionCount++;
    this.comboLength++;
    this.hasChased = false;
    this.needsRest = true;
    this.strike = step;
    this.advanced = 0;
    const { attack } = step;
    this.attack.start(attack);
    this.signal(attack.isParryable ? "windup" : "chargeSpecial");
  }

  /** Instante dentro del golpe: 0-1 preparación, 1-2 golpe, 2-3 recuperación. */
  private get strikeTime(): number {
    const { phase, phaseProgress } = this.attack;
    if (!phase) return 3;
    return { windup: 0, active: 1, recovery: 2 }[phase] + phaseProgress;
  }

  private updateStrike(dt: number, strike: BossStrike, playerPosition: Vector3 | null): void {
    const time = this.strikeTime;
    // Fijada la dirección, ya no cambia: el golpe se puede esquivar.
    if (time < strike.lockAt && playerPosition) this.turnTowards(playerPosition, strike.turnRate * dt);

    if (time - dt / strike.attack.recoverySeconds < 2 && time >= 2 && !strike.isLink) this.signal("spent");
    if (this.attack.newHits > 0) {
      this.signal("swing");
      if (strike.impact) this.signal(strike.impact, this.getImpactPoint(strike));
      if (!strike.attack.isParryable && !this.isMassive) this.signal("releaseSpecial");
    }
    const { advance } = strike;
    if (!advance) {
      this.brake(dt);
      return;
    }
    let progress = Math.min(1, Math.max(0, (time - advance.from) / (advance.to - advance.from)));
    if (strike.leapHeight) {
      if (progress > 0 && this.advanced === 0) this.signal("leap");
      const flight = getFlight(progress, strike.leapHang ?? 0);
      this.altitude = flight.height * strike.leapHeight;
      progress = flight.travelled;
    }
    const wanted = (progress - this.advanced) * advance.distance;
    this.advanced = progress;
    const room =
      playerPosition && !advance.passesThrough
        ? this.getDistance(playerPosition) - this.radius - GameConfig.player.radius - ADVANCE_GAP
        : Infinity;
    const speed = Math.min(wanted, Math.max(0, room)) / dt;
    this.move(dt, new Vector3(Math.sin(this.facing) * speed, 0, Math.cos(this.facing) * speed), Infinity);
  }

  private startManeuver(step: BossManeuver, playerPosition: Vector3): void {
    this.actionCount++;
    const away = this.position.subtract(playerPosition);
    away.y = 0;
    this.strafeSide = this.strafeSide === 1 ? -1 : 1;
    this.maneuver = { step, elapsed: 0, direction: away.normalize(), side: this.strafeSide };
    if (step.move === "sidestep" || step.move === "retreat") this.signal("dash");
  }

  private updateManeuver(dt: number, maneuver: ActiveManeuver, playerPosition: Vector3): void {
    const { step, direction, side } = maneuver;
    const before = maneuver.elapsed;
    maneuver.elapsed += dt;
    const { prepareSeconds, seconds, recoverySeconds, speed, stopDistance = 0 } = step;
    if (maneuver.elapsed >= prepareSeconds + seconds + recoverySeconds) {
      this.maneuver = null;
      this.brake(dt);
      return;
    }
    const isMoving = maneuver.elapsed >= prepareSeconds && maneuver.elapsed < prepareSeconds + seconds;
    this.turnTowards(playerPosition, (step.turnRate ?? 9) * dt);
    if (!isMoving) {
      this.brake(dt);
      return;
    }
    if (step.move === "rush") {
      if (before < prepareSeconds) this.signal("dash");
      if (this.getDistance(playerPosition) <= stopDistance) {
        this.maneuver = null;
        return;
      }
      const velocity = new Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)).scaleInPlace(speed);
      this.move(dt, velocity, 9);
      return;
    }
    if (step.move === "shadow") {
      if (before < prepareSeconds) this.signal("fadeOut");
      if (maneuver.elapsed + dt >= prepareSeconds + seconds) this.signal("fadeIn");
      // Órbita alrededor del jugador, corrigiendo la distancia por el camino.
      const outward = this.position.subtract(playerPosition);
      outward.y = 0;
      const gap = SHADOW_DISTANCE - outward.length();
      outward.normalize();
      const velocity = new Vector3(outward.z * side, 0, -outward.x * side).scaleInPlace(speed);
      this.move(dt, velocity.addInPlace(outward.scaleInPlace(gap * 6)), Infinity);
      return;
    }
    if (step.move === "sidestep") {
      const toPlayer = playerPosition.subtract(this.position);
      toPlayer.y = 0;
      toPlayer.normalize();
      direction.set(toPlayer.z * side, 0, -toPlayer.x * side);
    }
    // Sale rápido y frena al final.
    const progress = (maneuver.elapsed - prepareSeconds) / seconds;
    this.move(dt, direction.scale(speed * (1.5 - progress)), Infinity);
  }

  /** 0 entero, 1 hecho sombra. */
  private get shadowLevel(): number {
    if (this.maneuver?.step.move !== "shadow") return 0;
    const { step, elapsed } = this.maneuver;
    const inside = Math.min(elapsed - step.prepareSeconds, step.prepareSeconds + step.seconds - elapsed);
    return Math.min(1, Math.max(0, inside / SHADOW_FADE_SECONDS));
  }

  /** Sin nada en marcha: contesta al jugador, lo ronda y elige el siguiente patrón. */
  private moveFreely(dt: number, playerPosition: Vector3, player: PlayerView): void {
    const { movement, rearGuard } = this.definition;
    const distance = this.getDistance(playerPosition);
    this.turnTowards(playerPosition, movement.turnRate * dt);
    if (this.react(dt, distance, playerPosition, player)) return;
    if (rearGuard && this.rearTime >= rearGuard.afterSeconds) {
      this.rearTime = 0;
      this.startCombo(this.adapt([rearGuard.step]), playerPosition);
      return;
    }
    if (this.startPattern(playerPosition, false)) return;

    const boost = this.currentPhase === 2 ? this.definition.phaseTwo.speed : 1;
    const toPlayer = playerPosition.subtract(this.position);
    toPlayer.y = 0;
    toPlayer.normalize();
    let velocity = Vector3.Zero();
    if (distance > movement.run) velocity = toPlayer.scale(movement.runSpeed * boost);
    else if (distance > movement.far) velocity = toPlayer.scale(movement.walkSpeed * boost);
    else if (movement.strafeSpeed > 0) {
      this.strafeTime -= dt;
      if (this.strafeTime <= 0) {
        this.strafeTime = randomBetween(STRAFE_SECONDS);
        this.strafeSide = this.strafeSide === 1 ? -1 : 1;
      }
      velocity.set(toPlayer.z, 0, -toPlayer.x).scaleInPlace(this.strafeSide * movement.strafeSpeed * boost);
      if (distance < movement.near) velocity.subtractInPlace(toPlayer.scale(BACK_OFF_SPEED));
    }
    this.move(dt, velocity, movement.acceleration);
  }

  /** Contesta a lo que hace el jugador: se aparta de un golpe, esquiva un hechizo o castiga una curación. */
  private react(dt: number, distance: number, playerPosition: Vector3, { threat, isHealing }: PlayerView): boolean {
    const { retreat, evade } = this.definition;
    const { reflexes } = this;
    if (retreat && reflexes.retreat?.watch(dt, threat > 0 && distance < retreat.triggerDistance)) {
      this.beginCombo(this.adapt(retreat.counter));
      this.startManeuver(retreat.step, playerPosition);
      return true;
    }
    if (evade && reflexes.evade?.watch(dt, distance > evade.minDistance && threat >= distance)) {
      this.ai.hurry();
      this.startManeuver(evade.step, playerPosition);
      return true;
    }
    return reflexes.punish.watch(dt, isHealing) && this.startPattern(playerPosition, true);
  }

  /** Corta el golpe o el movimiento en curso; lo pendiente de la combinación se conserva. */
  private interrupt(): void {
    this.attack.cancel();
    this.strike = null;
    this.maneuver = null;
    this.actionCount++;
  }

  // --- Cambio de fase, muerte y reinicio ---------------------------------------------------------

  private updateTransition(dt: number): void {
    this.brake(dt);
    const progress = this.stateTime / this.definition.transitionSeconds;
    if (!this.hasBurst && progress >= BURST_AT[this.definition.id]) {
      this.hasBurst = true;
      this.currentPhase = 2;
      this.animator.setStance(this.definition.stances[2]);
      this.signal("burst");
    }
    if (progress < 1) return;
    this.health.minimum = 0;
    this.ai.reset();
    this.delaySpecials();
    this.enter("fighting");
    this.signal("phaseTwo");
  }

  private delaySpecials(): void {
    for (const pattern of this.definition.patterns) {
      if (isSpecial(pattern)) this.ai.delay(pattern.id, FIRST_SPECIAL_DELAY);
    }
  }

  private updateDeath(): void {
    const { deathSeconds, id, states } = this.definition;
    const progress = this.stateTime / deathSeconds;
    if (!this.hasDropped && progress >= states.swordDropAt) {
      this.hasDropped = true;
      this.rig.dropWeapon();
      this.signal("swordDrop", this.rig.bones.weapon.getAbsolutePosition());
    }
    if (!this.hasCollapsed && progress >= COLLAPSE_AT[id]) {
      this.hasCollapsed = true;
      this.signal("collapse");
    }
    // Mientras dura la pantalla de victoria, el cuerpo sigue en la arena.
    if (this.holdsCorpse) this.stateTime = Math.min(this.stateTime, deathSeconds + CORPSE_SECONDS);
    if (this.stateTime >= deathSeconds + CORPSE_SECONDS + VANISH_SECONDS) {
      this.signal("vanish");
      this.showRemains();
    }
  }

  private prepareFight(): void {
    this.holdsCorpse = false;
    this.health.minimum = 0;
    this.health.reset();
    this.health.minimum = this.health.max / 2;
    this.currentPhase = 1;
    this.clearState();
    this.rig.holdWeapon();
    this.animator.setStance(this.definition.stances[1]);
    this.animator.snap(this.definition.states.dormant);
    this.setBodyVisible(true);
    this.enter("dormant");
  }

  /** Solo queda el arma, clavada en el centro de la arena. */
  private showRemains(): void {
    this.holdsCorpse = false;
    this.health.minimum = 0;
    this.health.takeDamage(Infinity);
    this.clearState();
    this.setBodyVisible(false);
    this.rig.plantWeapon(this.visual.blade.to);
    this.enter("defeated");
  }

  private clearState(): void {
    this.attack.cancel();
    this.burn.clear();
    this.ai.reset();
    this.queue = [];
    this.strike = null;
    this.maneuver = null;
    this.vulnerableTime = 0;
    this.stunTime = 0;
    this.stunResistance = 0;
    this.hitFlashTime = 0;
    for (const reflex of Object.values(this.reflexes)) reflex?.reset();
    this.comboLength = 0;
    this.comboParries = 0;
    this.hasChased = false;
    this.repositionCount = 0;
    this.rearTime = 0;
    this.needsRest = false;
    this.hasBurst = false;
    this.hasDropped = false;
    this.hasCollapsed = false;
    this.altitude = 0;
    this.position.copyFrom(this.home);
    this.previousPosition.copyFrom(this.home);
    this.body.rotation.set(0, this.homeFacing, 0);
    this.motor.reset();
    this.footing.reset();
    this.effects.reset();
    this.syncPosition();
  }

  private setBodyVisible(isVisible: boolean): void {
    const { weapon } = this.rig.bones;
    for (const bone of Object.values(this.rig.bones)) {
      if (bone !== weapon) bone.setEnabled(isVisible);
    }
    this.visual.cape.mesh.setEnabled(isVisible);
  }

  private enter(mode: BossMode): void {
    this.currentMode = mode;
    this.stateTime = 0;
    this.actionCount++;
  }

  /** Centro del cuerpo tendido: cae de bruces, hacia delante. */
  public get corpseCenter(): Vector3 {
    const reach = this.height * CORPSE_LENGTH * 0.5;
    return this.position.add(new Vector3(Math.sin(this.facing) * reach, 0, Math.cos(this.facing) * reach));
  }

  /** El cuerpo ocupa sitio al caer: aparta poco a poco a quien tenga debajo, sin tirarlo ni frenarlo. */
  public pushFromCorpse(position: Vector3, dt: number): void {
    if (this.currentMode !== "dying") return;
    const [sin, cos] = [Math.sin(this.facing), Math.cos(this.facing)];
    const x = position.x - this.position.x;
    const z = position.z - this.position.z;
    const along = Math.min(this.height * CORPSE_LENGTH, Math.max(0, x * sin + z * cos));
    const awayX = x - sin * along;
    const awayZ = z - cos * along;
    const distance = Math.hypot(awayX, awayZ);
    const gap = this.height * CORPSE_GIRTH - distance;
    if (gap <= 0) return;
    const step = Math.min(gap, CORPSE_PUSH_SPEED * dt);
    // Justo en el eje cualquier lado sirve.
    const [nx, nz] = distance > 0.05 ? [awayX / distance, awayZ / distance] : [cos, -sin];
    position.x += nx * step;
    position.z += nz * step;
  }

  // --- Movimiento --------------------------------------------------------------------------------

  private move(dt: number, velocity: Vector3, acceleration: number): void {
    this.motor.move(dt, velocity, acceleration);
    // No sale del círculo de combate.
    const dx = this.position.x - this.home.x;
    const dz = this.position.z - this.home.z;
    const limit = this.definition.arenaRadius - this.radius;
    const distance = Math.hypot(dx, dz);
    if (distance <= limit) return;
    this.position.x = this.home.x + (dx / distance) * limit;
    this.position.z = this.home.z + (dz / distance) * limit;
  }

  /** Los saltos marcan su propia altura; si algo los corta en el aire, cae en vez de aparecer en el suelo. */
  private fall(dt: number): void {
    if (this.strike?.leapHeight || this.altitude <= 0) {
      this.fallSpeed = 0;
      return;
    }
    this.fallSpeed += GameConfig.physics.gravity * dt;
    this.altitude = Math.max(0, this.altitude - this.fallSpeed * dt);
  }

  private brake(dt: number): void {
    this.move(dt, Vector3.ZeroReadOnly, Infinity);
  }

  private getDistance({ x, z }: Vector3): number {
    return Math.hypot(x - this.position.x, z - this.position.z);
  }

  /** Desvío de un punto respecto al frente, de -PI a PI. */
  private getAngleTo({ x, z }: Vector3): number {
    const offset = Math.atan2(x - this.position.x, z - this.position.z) - this.facing;
    return Math.atan2(Math.sin(offset), Math.cos(offset));
  }

  private turnTowards(target: Vector3, maxStep: number): void {
    const angle = this.getAngleTo(target);
    this.body.rotation.y += Math.sign(angle) * Math.min(Math.abs(angle), maxStep);
  }

  // --- Presentación ------------------------------------------------------------------------------

  /** No aparta la vista del jugador, aunque el cuerpo siga otra dirección. */
  private updateGaze(dt: number): void {
    const { watched, rig } = this;
    const isWatching = watched && this.currentMode === "fighting" && !this.isVulnerable && this.stunTime <= 0;
    const { gaze } = rig;
    gaze.weight += ((isWatching ? 1 : 0) - gaze.weight) * damp(10, dt);
    if (!isWatching) return;
    // En los golpes en giro, la cabeza se retrasa y vuelve a buscarlo, como la de una bailarina.
    const angle = this.getAngleTo(watched) - rig.root.rotation.y;
    const yaw = (Math.atan2(Math.sin(angle), Math.cos(angle)) * 180) / Math.PI;
    gaze.yaw += (Math.max(-MAX_GAZE, Math.min(MAX_GAZE, yaw)) - gaze.yaw) * damp(16, dt);
    const eyes = rig.bones.head.getAbsolutePosition().y;
    const down = Math.atan2(eyes - watched.y - GameConfig.player.height * 0.8, Math.max(0.5, this.getDistance(watched)));
    gaze.pitch += (Math.max(-10, Math.min(MAX_GAZE_DOWN, (down * 180) / Math.PI)) - gaze.pitch) * damp(12, dt);
  }

  private present(dt: number): void {
    this.syncPosition();
    this.updateGaze(dt);
    if (this.currentMode !== "defeated") {
      const gait = this.footing.measure(dt, !this.isWalking);
      this.animator.update(dt, this.getMotion(), gait);
      if (this.hasDropped) this.rig.updateDroppedWeapon(dt);
      this.visual.cape.update(dt, gait.forward, gait.sideways);
    }
    const { attack, strike } = this;
    this.effects.update(dt, {
      mode: this.currentMode,
      phase: this.currentPhase,
      attack: strike ? attack : null,
      strike,
      isVulnerable: this.isVulnerable,
      isStunned: this.stunTime > 0,
      isBurning: this.burn.isActive,
      isHit: this.hitFlashTime > 0,
      stateProgress: this.getStateProgress(),
      shadowLevel: this.shadowLevel,
      position: this.position,
      facing: this.facing,
    });
  }

  /** Los pies dan pasos: sin hacer nada, a la carrera o al entrar con un golpe que aún prepara. */
  private get isWalking(): boolean {
    const { strike, maneuver, attack } = this;
    if (maneuver) return maneuver.step.move === "rush";
    return !strike || (attack.phase === "windup" && !strike.leapHeight && !strike.isKick);
  }

  private getStateProgress(): number {
    const { awakenSeconds, transitionSeconds, deathSeconds } = this.definition;
    if (this.currentMode === "awakening") return this.stateTime / awakenSeconds;
    if (this.currentMode === "transition") return this.stateTime / transitionSeconds;
    // Pasa de 1 cuando el cuerpo empieza a deshacerse y llega a 2 al desaparecer.
    if (this.currentMode === "dying") {
      const vanishing = (this.stateTime - deathSeconds - CORPSE_SECONDS) / VANISH_SECONDS;
      return vanishing > 0 ? 1 + vanishing : Math.min(1, this.stateTime / deathSeconds);
    }
    return 0;
  }

  private getMotion(): Motion {
    const { states, awakenSeconds, transitionSeconds, deathSeconds } = this.definition;
    const play = (keys: readonly ClipKey[] | null, at: number): Motion => ({
      id: `${this.currentMode}${this.actionCount}`,
      keys,
      at,
      recovery: 0,
    });
    const { stateTime, strike, maneuver } = this;
    switch (this.currentMode) {
      case "dormant":
        return play([{ at: 0, ease: "linear", pose: states.dormant }], 1);
      case "awakening":
        return play(states.awaken, stateTime / awakenSeconds);
      case "transition":
        return play(states.transition, stateTime / transitionSeconds);
      case "dying":
        return play(states.death, stateTime / deathSeconds);
    }
    if (this.isVulnerable) {
      return play(states.vulnerable, 1 - this.vulnerableTime / GameConfig.combat.vulnerableSeconds);
    }
    if (this.stunTime > 0) return play(states.stunned, 1);
    if (strike) {
      const at = this.strikeTime;
      const { recoverFrom, keys } = strike.clip;
      const recovery = strike.isLink ? 0 : Math.max(0, (at - 2 - recoverFrom) / (1 - recoverFrom));
      return { ...play(keys, at), recovery: Math.min(1, recovery) };
    }
    if (maneuver) {
      const { move, prepareSeconds, seconds } = maneuver.step;
      const clip = {
        rush: states.rush,
        retreat: states.retreat,
        sidestep: maneuver.side === 1 ? states.sidestepRight : states.sidestepLeft,
        shadow: maneuver.side === 1 ? states.sidestepRight : states.sidestepLeft,
      }[move];
      const duration = move === "rush" ? prepareSeconds : prepareSeconds + seconds;
      return play(clip, maneuver.elapsed / duration);
    }
    return play(null, 0);
  }

  private syncPosition(): void {
    this.body.position.copyFrom(this.position);
    this.body.position.y += this.height / 2;
    this.model.position.y = this.altitude - this.height / 2;
  }

  /** Punto del suelo donde golpea. */
  private getImpactPoint({ attack: { area, range }, impact }: BossStrike): Vector3 {
    let forward = 0;
    if (area?.shape === "wave") forward = area.forward;
    else if (area?.shape === "rift") forward = area.from;
    else if (impact === "blade") forward = range * 0.85;
    else if (impact === "landing") forward = 1.2;
    return this.position.add(new Vector3(Math.sin(this.facing) * forward, 0, Math.cos(this.facing) * forward));
  }

  private signal(signal: BossSignal, position = this.position.clone()): void {
    this.effects.onSignal(signal, position);
    this.onSignal(this, signal, position);
  }
}

/** Tiene sentido correr tras el jugador para dar este golpe: ni llega solo ni es un especial. */
function canFollow({ attack, leapHeight }: BossStrike): boolean {
  return attack.isParryable && !attack.orbSpeed && !leapHeight;
}

/** Altura y camino recorrido (de 0 a 1) en un momento del salto. Con `hang` se detiene arriba y cae en picado. */
function getFlight(progress: number, hang: number): { height: number; travelled: number } {
  if (hang <= 0) return { height: Math.sin(progress * Math.PI), travelled: progress };
  const top = (1 - hang) / 2;
  const dive = top + hang;
  if (progress < top) {
    const rise = progress / top;
    return { height: Math.sin((rise * Math.PI) / 2), travelled: HANG_TRAVEL * rise };
  }
  const drop = Math.max(0, (progress - dive) / (1 - dive));
  return { height: 1 - drop * drop, travelled: HANG_TRAVEL + (1 - HANG_TRAVEL) * drop };
}
