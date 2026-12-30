import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { AttackRunner } from "@/combat/AttackRunner";
import type { AttackDefinition } from "@/combat/AttackTypes";
import { HealthSystem } from "@/combat/HealthSystem";
import { WeaponRig } from "@/combat/WeaponRig";
import { GameConfig } from "@/core/GameConfig";
import { damp, lerpAngle } from "@/core/MathUtils";
import { EnemyAI, type EnemyState } from "./EnemyAI";

const PARRYABLE_GLOW = new Color3(0.75, 0.6, 0.15);
const UNPARRYABLE_GLOW = new Color3(1, 0.05, 0.05);
const VULNERABLE_GLOW = new Color3(0.1, 0.55, 0.8);
const HIT_GLOW = new Color3(0.8, 0.8, 0.8);

/**
 * Enemigo de prueba: no se desplaza, encara al jugador y ataca si lo tiene cerca.
 * El color avisa de su estado: dorado = admite parry, rojo = no lo admite, azul = vulnerable.
 */
export class Enemy {
  public readonly health = new HealthSystem(GameConfig.enemy.maxHealth);
  public readonly attack = new AttackRunner();
  /** Cuerpo visible, colisionador y objetivo del lock-on. */
  public readonly body: Mesh;
  /** Posición de los pies. */
  public readonly position: Vector3;
  private readonly ai: EnemyAI;
  private readonly weapon: WeaponRig;
  private readonly material: StandardMaterial;
  private vulnerableTime = 0;
  private hitFlashTime = 0;

  constructor(
    public readonly id: string,
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    spawnPoint: Vector3,
    pattern: readonly AttackDefinition[],
  ) {
    const { height, radius } = GameConfig.enemy;
    this.position = spawnPoint.clone();
    this.ai = new EnemyAI(pattern);

    this.material = new StandardMaterial(`${id}Mat`, scene);
    this.material.diffuseColor = new Color3(0.58, 0.34, 0.32);
    this.material.specularColor = new Color3(0.18, 0.12, 0.12);

    this.body = MeshBuilder.CreateCapsule(id, { height, radius, tessellation: 16 }, scene);
    this.body.position.set(spawnPoint.x, spawnPoint.y + height / 2, spawnPoint.z);
    this.body.rotation.y = Math.PI;
    this.body.material = this.material;
    this.body.checkCollisions = true;

    const visor = MeshBuilder.CreateBox(
      `${id}Visor`,
      { width: radius * 1.2, height: 0.14, depth: 0.25 },
      scene,
    );
    visor.position.set(0, height * 0.32, radius * 0.85);
    visor.parent = this.body;
    visor.material = this.material;

    for (const mesh of [this.body, visor]) {
      mesh.receiveShadows = true;
      shadowGenerator.addShadowCaster(mesh, false);
    }

    this.weapon = new WeaponRig(`${id}Weapon`, scene, shadowGenerator, this.body, {
      pivotY: 0.15,
      length: 1.6,
      color: new Color3(0.5, 0.48, 0.5),
    });
  }

  public get facing(): number {
    return this.body.rotation.y;
  }

  public get isVulnerable(): boolean {
    return this.vulnerableTime > 0;
  }

  public get state(): EnemyState {
    if (this.health.isDead) return "dead";
    if (this.isVulnerable) return "staggered";
    switch (this.attack.phase) {
      case "windup":
        return "windup";
      case "active":
        return "attack";
      case "recovery":
        return "recovery";
      default:
        return "idle";
    }
  }

  /** `playerPosition` es null si no hay a quién atacar (jugador muerto). */
  public update(dt: number, playerPosition: Vector3 | null): void {
    if (this.health.isDead) return;
    this.vulnerableTime = Math.max(0, this.vulnerableTime - dt);
    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    this.attack.update(dt);

    if (playerPosition && !this.isVulnerable) {
      if (!this.attack.current) {
        const attack = this.ai.chooseAttack(dt, Vector3.Distance(this.position, playerPosition));
        if (attack) this.attack.start(attack);
      }
      // Una vez lanzado el golpe no corrige la dirección, para que se pueda esquivar.
      if (this.state === "idle" || this.state === "windup") this.faceTowards(dt, playerPosition);
    }

    this.weapon.update(this.attack);
    this.updateGlow();
  }

  /** Un parry interrumpe el ataque y abre la ventana de contraataque. */
  public becomeVulnerable(): void {
    this.attack.cancel();
    this.vulnerableTime = GameConfig.combat.vulnerableSeconds;
  }

  public onHit(): void {
    this.hitFlashTime = GameConfig.combat.hitFlashSeconds;
    if (this.health.isDead) {
      this.attack.cancel();
      this.body.setEnabled(false);
    }
  }

  public respawn(): void {
    this.health.reset();
    this.attack.cancel();
    this.ai.reset();
    this.vulnerableTime = 0;
    this.hitFlashTime = 0;
    this.body.setEnabled(true);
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
    } else if (attack && this.attack.phase !== "recovery") {
      const intensity = this.attack.phase === "windup" ? this.attack.phaseProgress : 1;
      (attack.isParryable ? PARRYABLE_GLOW : UNPARRYABLE_GLOW).scaleToRef(intensity, glow);
    } else {
      glow.set(0, 0, 0);
    }
  }
}
