import { Mesh, type Scene, type ShadowGenerator, TransformNode, Vector3 } from "@babylonjs/core";
import { Footing } from "@/characters/Footing";
import { GameConfig } from "@/core/GameConfig";
import type { CharacterBody, CollisionWorld } from "@/world/CollisionWorld";
import { PlayerAnimator } from "./PlayerAnimator";
import { PlayerCombat } from "./PlayerCombat";
import { PlayerMovement, type MovementInput } from "./PlayerMovement";
import { PlayerStats } from "./PlayerStats";

export interface PlayerInput extends Pick<MovementInput, "direction" | "isRunning" | "faceTarget"> {
  /** En combate correr gasta stamina; explorando, no. */
  isInCombat: boolean;
  /** Está sentado en un punto de descanso. */
  isResting: boolean;
  /** Hacia dónde mira la cámara: ahí se lanzan los hechizos si no hay objetivo fijado. */
  aimDirection: Vector3;
  /** Rival al que van los golpes: el fijado o, si no hay, el que quede delante. */
  swingTarget: CharacterBody | null;
}

/** Jugador: un nodo con origen en los pies y, colgado de él, el modelo que gira y se anima. */
export class Player implements CharacterBody {
  public readonly radius = GameConfig.player.radius;
  public readonly height = GameConfig.player.height;
  public readonly movement: PlayerMovement;
  public readonly stats = new PlayerStats();
  public readonly combat = new PlayerCombat(this.stats);
  /** Nodo con origen en los pies del que cuelga todo el personaje. */
  public readonly body: Mesh;
  /** Un pie acaba de apoyarse; `effort` va de 0 (paso suave) a 1 (carrera). */
  public onFootstep: (position: Vector3, effort: number) => void = () => {};
  /** Ha caído de cierta altura; `power`, de 0 a 1, es la fuerza del golpe. */
  public onLanding: (position: Vector3, power: number) => void = () => {};
  private readonly model: TransformNode;
  private readonly footing: Footing;
  private readonly animator: PlayerAnimator;
  private hitFlashTime = 0;
  private speed = 0;

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    collision: CollisionWorld,
    spawnPoint: Vector3,
  ) {
    this.body = new Mesh("playerCollider", scene);
    this.body.position.copyFrom(spawnPoint);
    this.model = new TransformNode("playerModel", scene);
    this.model.parent = this.body;
    this.footing = new Footing(collision, this.position, () => this.facing);
    this.animator = new PlayerAnimator(
      scene,
      shadowGenerator,
      this.model,
      () => this.onFootstep(this.position, Math.min(1, this.speed / GameConfig.player.runSpeed)),
      (airTime) => this.onLanding(this.position, Math.min(1, airTime)),
      (x, z) => (this.movement.isGrounded ? this.footing.getGround(x, z) : 0),
    );
    this.movement = new PlayerMovement(this, this.model, collision, spawnPoint);
    collision.addBody(this);
  }

  /** Posición de los pies. */
  public get position(): Vector3 {
    return this.body.position;
  }

  public get isSolid(): boolean {
    return !this.stats.health.isDead;
  }

  /** Rotación Y hacia la que mira. */
  public get facing(): number {
    return this.model.rotation.y;
  }

  /** Punta del arma, de donde sale la magia. */
  public get weaponTip(): Vector3 {
    return this.animator.weaponTip;
  }

  /** Compila los shaders por adelantado. */
  public prepare(): Promise<void> {
    return this.animator.prepare();
  }

  public update(dt: number, input: PlayerInput): void {
    const { combat, position } = this;
    const { direction, swingTarget } = input;
    combat.update(dt, {
      direction,
      facing: this.facing,
      isSprinting: input.isRunning && this.speed > GameConfig.player.walkSpeed * 1.15,
      targetDistance: swingTarget && getGroundDistance(position, swingTarget.position) - swingTarget.radius,
    });
    const isRolling = combat.dodge.kind === "roll";
    const isRunning = this.tryRun(dt, input);
    this.movement.update(dt, {
      // Al rodar se mira hacia donde se rueda, aunque haya un objetivo fijado.
      direction: isRolling ? combat.dodge.direction : input.direction,
      faceTarget: isRolling ? null : this.getFaceTarget(input),
      isRunning,
      speedMultiplier: combat.speedMultiplier,
      turnMultiplier: combat.turnMultiplier,
      forcedVelocity: combat.getForcedVelocity(this.facing),
    });
    if (dt > 0) this.animate(dt, input);

    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    this.animator.setHurt(this.hitFlashTime > 0);
  }

  /** Postura tranquila para el retrato del menú, con el mundo en pausa. */
  public pose(dt: number): void {
    this.animator.updatePortrait(dt);
  }

  /** `push` es lo que retrocede al desviar un golpe que forma parte de una combinación, en m/s. */
  public onParrySuccess(push: Vector3): void {
    this.movement.push(push);
    this.animator.playDeflect();
  }

  /** Reacción a un golpe recibido; el daño ya se ha aplicado. `push` es el empujón, en m/s. */
  public onHit(push: Vector3): void {
    this.hitFlashTime = GameConfig.combat.hitFlashSeconds;
    this.combat.stagger();
    this.movement.push(push);
    if (this.stats.health.isDead) this.animator.playDeath();
    else this.animator.playStagger();
  }

  /** Recupera vida, stamina, pociones y enfriamientos; la definitiva se conserva. */
  public rest(): void {
    this.stats.reset();
    this.combat.rest();
  }

  public setVisible(isVisible: boolean): void {
    this.body.setEnabled(isVisible);
  }

  /** Reaparecerá aquí al morir. */
  public setSpawnPoint(point: Vector3): void {
    this.movement.setSpawnPoint(point);
  }

  public respawn(): void {
    this.stats.reset();
    this.combat.reset();
    this.movement.respawn();
    this.footing.reset();
    this.animator.reset();
  }

  private animate(dt: number, { isInCombat, isResting }: PlayerInput): void {
    const gait = this.footing.measure(dt, false);
    this.speed = Math.hypot(gait.forward, gait.sideways);
    this.animator.update(
      dt,
      {
        combat: this.combat,
        isGrounded: this.movement.isGrounded,
        isDead: this.stats.health.isDead,
        isInCombat,
        isResting,
      },
      gait,
    );
  }

  /** Agotado no se puede correr hasta recuperar parte de la stamina. */
  private tryRun(dt: number, { isRunning, isInCombat, direction }: PlayerInput): boolean {
    const { stamina } = this.stats;
    if (!isRunning || this.combat.isBusy || stamina.isExhausted) return false;
    if (isInCombat && direction.lengthSquared() > 0) stamina.drain(GameConfig.player.staminaRunCost * dt);
    return true;
  }

  private getFaceTarget({ faceTarget, aimDirection, swingTarget }: PlayerInput): Vector3 | null {
    if (faceTarget) return faceTarget;
    if (this.combat.isAiming) return this.position.add(aimDirection);
    return this.combat.isAimingSwing && swingTarget ? swingTarget.position : null;
  }
}

function getGroundDistance(a: Vector3, b: Vector3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
