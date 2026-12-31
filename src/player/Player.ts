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
import { FighterAnimator } from "@/combat/FighterAnimator";
import { createPlayerWeaponModels } from "@/combat/WeaponModels";
import { GameConfig } from "@/core/GameConfig";
import type { WeaponType } from "@/types";
import type { CharacterBody, CollisionWorld } from "@/world/CollisionWorld";
import { PlayerCombat } from "./PlayerCombat";
import { PlayerMovement, type MovementInput } from "./PlayerMovement";
import { PlayerStats } from "./PlayerStats";
import { WEAPON_ORDER } from "./PlayerWeapons";

const HIT_GLOW = new Color3(0.7, 0.1, 0.1);

export interface PlayerInput extends Pick<MovementInput, "direction" | "isRunning" | "faceTarget"> {
  /** Hacia dónde mira la cámara: ahí se lanzan los hechizos si no hay objetivo fijado. */
  aimDirection: Vector3;
}

/**
 * Jugador: colisionador invisible con origen en los pies y un modelo provisional que rota sobre él.
 */
export class Player implements CharacterBody {
  public readonly radius = GameConfig.player.radius;
  public readonly height = GameConfig.player.height;
  public readonly movement: PlayerMovement;
  public readonly stats = new PlayerStats();
  public readonly combat = new PlayerCombat(this.stats);
  private readonly collider: Mesh;
  private readonly model: TransformNode;
  private readonly animator: FighterAnimator;
  private readonly weaponModels: Record<WeaponType, TransformNode>;
  private readonly bodyMaterial: StandardMaterial;
  private hitFlashTime = 0;

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    collision: CollisionWorld,
    spawnPoint: Vector3,
  ) {
    const { height, radius } = GameConfig.player;

    this.collider = new Mesh("playerCollider", scene);
    this.collider.position.copyFrom(spawnPoint);

    this.bodyMaterial = new StandardMaterial("playerBodyMat", scene);
    this.bodyMaterial.diffuseColor = new Color3(0.27, 0.45, 0.62);
    this.bodyMaterial.specularColor = new Color3(0.15, 0.15, 0.18);

    this.model = new TransformNode("playerModel", scene);
    this.model.parent = this.collider;
    this.animator = new FighterAnimator("player", scene, this.model, {
      feetY: 0,
      bodyHeight: height,
      bodyRadius: radius,
      weaponHeight: height * 0.6,
    });
    this.weaponModels = createPlayerWeaponModels(
      scene,
      shadowGenerator,
      this.animator.weaponMount,
    );
    this.showActiveWeapon();
    this.createPlaceholderBody(scene, shadowGenerator, this.animator.root);
    this.movement = new PlayerMovement(this, this.model, collision, spawnPoint);
    collision.addBody(this);
  }

  /** Posición de los pies. */
  public get position(): Vector3 {
    return this.collider.position;
  }

  public get isSolid(): boolean {
    return !this.stats.health.isDead;
  }

  /** Rotación Y hacia la que mira. */
  public get facing(): number {
    return this.model.rotation.y;
  }

  public update(dt: number, input: PlayerInput): void {
    const { combat } = this;
    combat.update(dt, input.direction, this.facing);
    if (combat.weapons.justSwitched) this.showActiveWeapon();
    const isRolling = combat.dodge.kind === "roll";
    this.movement.update(dt, {
      // Al rodar se mira hacia donde se rueda, aunque haya un objetivo fijado.
      direction: isRolling ? combat.dodge.direction : input.direction,
      faceTarget: isRolling ? null : this.getFaceTarget(input),
      isRunning: input.isRunning && !combat.isBusy,
      speedMultiplier: combat.speedMultiplier,
      canTurn: combat.canTurn,
      forcedVelocity: combat.getForcedVelocity(this.facing),
    });
    this.animator.update(dt, {
      attack: combat.attack,
      parryPhase: combat.parry.phase,
      isStaggered: combat.isStaggered,
      dodge: combat.dodge,
    });

    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    if (this.hitFlashTime > 0) this.bodyMaterial.emissiveColor.copyFrom(HIT_GLOW);
    else this.bodyMaterial.emissiveColor.set(0, 0, 0);
  }

  public onParrySuccess(): void {
    this.animator.playDeflect();
  }

  /** Reacción a un golpe recibido; el daño ya se ha aplicado. */
  public onHit(): void {
    this.hitFlashTime = GameConfig.combat.hitFlashSeconds;
    this.combat.stagger();
    this.animator.playFlinch();
    // Caído de lado como muerte provisional, hasta tener animación.
    if (this.stats.health.isDead) this.model.rotation.x = -Math.PI / 2;
  }

  /** Recupera vida, stamina, pociones y enfriamientos; la definitiva se conserva. */
  public rest(): void {
    this.stats.reset();
    this.combat.rest();
  }

  /** Reaparecerá aquí al morir. */
  public setSpawnPoint(point: Vector3): void {
    this.movement.setSpawnPoint(point);
  }

  public respawn(): void {
    this.stats.reset();
    this.combat.reset();
    this.movement.respawn();
    this.animator.reset();
    this.model.rotation.x = 0;
  }

  private getFaceTarget({ faceTarget, aimDirection }: PlayerInput): Vector3 | null {
    if (faceTarget || !this.combat.isAiming) return faceTarget;
    return this.position.add(aimDirection);
  }

  private showActiveWeapon(): void {
    for (const type of WEAPON_ORDER) {
      this.weaponModels[type].setEnabled(type === this.combat.weapons.active.type);
    }
  }

  private createPlaceholderBody(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    parent: TransformNode,
  ): void {
    const { height, radius } = GameConfig.player;
    const visorMaterial = new StandardMaterial("playerVisorMat", scene);
    visorMaterial.diffuseColor = new Color3(0.95, 0.8, 0.45);
    visorMaterial.emissiveColor = new Color3(0.35, 0.27, 0.1);

    const body = MeshBuilder.CreateCapsule("playerBody", { height, radius, tessellation: 16 }, scene);
    body.position.y = height / 2;
    body.material = this.bodyMaterial;

    // El visor marca hacia dónde mira el personaje (+Z local).
    const visor = MeshBuilder.CreateBox(
      "playerVisor",
      { width: radius * 1.2, height: 0.16, depth: 0.25 },
      scene,
    );
    visor.position.set(0, height * 0.82, radius * 0.85);
    visor.material = visorMaterial;

    for (const mesh of [body, visor]) {
      mesh.parent = parent;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      shadowGenerator.addShadowCaster(mesh, false);
    }
  }
}
