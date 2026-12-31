import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { AttackRunner } from "@/combat/AttackRunner";
import { BurnStatus } from "@/combat/BurnStatus";
import { FighterAnimator } from "@/combat/FighterAnimator";
import { HealthSystem } from "@/combat/HealthSystem";
import { createBlade } from "@/combat/WeaponModels";
import { CharacterMotor } from "@/core/CharacterMotor";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";
import { EnemyAI, type EnemyAttackPattern, type EnemyState } from "./EnemyAI";

const PARRYABLE_GLOW = new Color3(0.75, 0.6, 0.15);
const UNPARRYABLE_GLOW = new Color3(1, 0.05, 0.05);
const VULNERABLE_GLOW = new Color3(0.1, 0.55, 0.8);
const STUNNED_GLOW = new Color3(0.4, 0.3, 0.75);
const BURNING_GLOW = new Color3(0.35, 0.12, 0.02);
const HIT_GLOW = new Color3(0.8, 0.8, 0.8);

/**
 * Enemigo de prueba: persigue al jugador, lo ataca con un patrón fijo y vuelve a su sitio si lo pierde.
 * El color avisa de su estado: dorado = admite parry, rojo = no lo admite, azul = vulnerable,
 * violeta = aturdido.
 */
export class Enemy {
  public readonly health = new HealthSystem(GameConfig.enemy.maxHealth);
  public readonly attack = new AttackRunner();
  public readonly burn = new BurnStatus();
  /** Colisionador invisible y objetivo del lock-on; el modelo cuelga de él. */
  public readonly body: Mesh;
  /** Posición de los pies. */
  public readonly position: Vector3;
  private readonly home: Vector3;
  private readonly motor: CharacterMotor;
  private readonly ai: EnemyAI;
  private readonly model: TransformNode;
  private readonly animator: FighterAnimator;
  private readonly material: StandardMaterial;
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
    spawnPoint: Vector3,
    pattern: EnemyAttackPattern,
  ) {
    const { height, radius } = GameConfig.enemy;
    this.home = spawnPoint.clone();
    this.position = spawnPoint.clone();
    this.ai = new EnemyAI(pattern);

    this.material = new StandardMaterial(`${id}Mat`, scene);
    this.material.diffuseColor = new Color3(0.58, 0.34, 0.32);
    this.material.specularColor = new Color3(0.18, 0.12, 0.12);

    this.body = MeshBuilder.CreateCapsule(id, { height, radius, tessellation: 16 }, scene);
    this.body.ellipsoid = new Vector3(radius, height / 2, radius);
    this.body.isVisible = false;
    this.motor = new CharacterMotor(this.body);

    this.model = new TransformNode(`${id}Model`, scene);
    this.model.parent = this.body;
    this.animator = new FighterAnimator(id, scene, this.model, {
      feetY: -height / 2,
      bodyHeight: height,
      bodyRadius: radius,
      weaponHeight: height / 2 + 0.15,
    });
    createBlade(id, scene, shadowGenerator, this.animator.weaponMount, {
      length: 1.6,
      color: new Color3(0.5, 0.48, 0.5),
    });

    const torso = MeshBuilder.CreateCapsule(
      `${id}Torso`,
      { height, radius, tessellation: 16 },
      scene,
    );
    torso.position.y = height / 2;

    const visor = MeshBuilder.CreateBox(
      `${id}Visor`,
      { width: radius * 1.2, height: 0.14, depth: 0.25 },
      scene,
    );
    visor.position.set(0, height * 0.82, radius * 0.85);

    for (const mesh of [torso, visor]) {
      mesh.parent = this.animator.root;
      mesh.material = this.material;
      mesh.receiveShadows = true;
      shadowGenerator.addShadowCaster(mesh, false);
    }
    this.placeAtHome();
  }

  public get facing(): number {
    return this.body.rotation.y;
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

  /** Está combatiendo con el jugador. */
  public get isEngaged(): boolean {
    return !this.health.isDead && this.ai.mode === "chase";
  }

  /** `playerPosition` es null si no hay a quién atacar (jugador muerto). */
  public update(dt: number, playerPosition: Vector3 | null): void {
    if (dt <= 0) return;
    if (this.health.isDead) {
      this.updateDeath(dt);
      return;
    }
    this.vulnerableTime = Math.max(0, this.vulnerableTime - dt);
    this.stunTime = Math.max(0, this.stunTime - dt);
    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    this.attack.update(dt);

    if (!this.isIncapacitated && !this.attack.current) this.decide(dt, playerPosition);

    switch (this.state) {
      case "chase":
        this.moveTowards(
          dt,
          playerPosition ?? this.home,
          GameConfig.enemy.chaseSpeed,
          GameConfig.enemy.stopDistance,
        );
        break;
      case "return":
        this.moveTowards(dt, this.home, GameConfig.enemy.returnSpeed, 0);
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

    this.animate(dt);
    this.updateGlow();
  }

  /** Un parry interrumpe el ataque y abre la ventana de contraataque. */
  public becomeVulnerable(): void {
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
    this.animator.playFlinch();
    if (this.health.isDead) {
      this.attack.cancel();
      this.burn.clear();
      this.material.emissiveColor.set(0, 0, 0);
      this.body.checkCollisions = false;
      this.deathTime = 0;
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
    this.animator.update(dt, {
      attack: this.attack,
      parryPhase: null,
      isStaggered: this.isIncapacitated || this.health.isDead,
      dodge: null,
    });
  }

  private decide(dt: number, playerPosition: Vector3 | null): void {
    const playerDistance = playerPosition ? Vector3.Distance(this.position, playerPosition) : null;
    const homeDistance = Math.hypot(this.position.x - this.home.x, this.position.z - this.home.z);

    // Si el jugador escapa, el combate empieza de cero.
    if (this.ai.updateMode(playerDistance, homeDistance)) {
      this.health.reset();
      this.burn.clear();
    }

    if (this.ai.mode === "chase" && playerDistance !== null) {
      const attack = this.ai.chooseAttack(dt, playerDistance);
      if (attack) this.attack.start(attack);
    }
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
      ? Vector3.Distance(this.position, playerPosition) - GameConfig.enemy.lungeStopDistance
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
    const { x, y, z } = this.body.position;
    this.position.set(x, y - GameConfig.enemy.height / 2, z);
  }

  private placeAtHome(): void {
    this.body.position.copyFrom(this.home);
    this.body.position.y += GameConfig.enemy.height / 2;
    this.body.rotation.set(0, Math.PI, 0);
    this.model.rotation.x = 0;
    this.model.position.y = 0;
    this.animator.reset();
    this.body.checkCollisions = true;
    this.body.setEnabled(true);
    this.motor.reset();
    this.stuckTime = 0;
    this.sidestepTime = 0;
    this.syncPosition();
  }

  /** Cae de espaldas y al cabo de un momento desaparece. */
  private updateDeath(dt: number): void {
    const { deathFallSeconds, corpseSeconds, height, radius } = GameConfig.enemy;
    this.deathTime += dt;
    this.animate(dt);
    const t = Math.min(1, this.deathTime / deathFallSeconds) ** 2;
    this.model.rotation.x = (-Math.PI / 2) * t;
    this.model.position.y = (radius - height / 2) * t;
    if (this.deathTime >= corpseSeconds) this.body.setEnabled(false);
  }

  private faceTowards(dt: number, target: Vector3): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    if (dx * dx + dz * dz < 0.0001) return;
    this.body.rotation.y = lerpAngle(
      this.body.rotation.y,
      Math.atan2(dx, dz),
      damp(GameConfig.enemy.turnRate, dt),
    );
  }

  private updateGlow(): void {
    const glow = this.material.emissiveColor;
    const attack = this.attack.current;
    if (this.hitFlashTime > 0) {
      glow.copyFrom(HIT_GLOW);
    } else if (this.isVulnerable) {
      glow.copyFrom(VULNERABLE_GLOW);
    } else if (this.stunTime > 0) {
      glow.copyFrom(STUNNED_GLOW);
    } else if (attack && this.attack.phase !== "recovery") {
      const intensity = this.attack.phase === "windup" ? this.attack.phaseProgress : 1;
      (attack.isParryable ? PARRYABLE_GLOW : UNPARRYABLE_GLOW).scaleToRef(intensity, glow);
    } else if (this.burn.isActive) {
      glow.copyFrom(BURNING_GLOW);
    } else {
      glow.set(0, 0, 0);
    }
  }
}
