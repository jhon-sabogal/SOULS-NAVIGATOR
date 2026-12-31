import { Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { CollisionWorld } from "@/world/CollisionWorld";
import { Enemy, type EnemySignalHandler } from "./Enemy";
import { ENEMY_CATALOG } from "./EnemyCatalog";
import { EnemyEffects } from "./EnemyEffects";
import { EnemyModelFactory } from "./EnemyModels";
import { ENEMY_SPAWNS } from "./EnemySpawns";

/** Todos los enemigos de la isla. Solo se simulan y dibujan los cercanos al jugador. */
export class EnemySystem {
  public readonly enemies: readonly Enemy[];
  private readonly effects: EnemyEffects;

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    collision: CollisionWorld,
    getHeight: (x: number, z: number) => number,
    onSignal: EnemySignalHandler,
  ) {
    this.effects = new EnemyEffects(scene);
    const models = new EnemyModelFactory(scene);
    const handleSignal: EnemySignalHandler = (enemy, signal, position, power) => {
      this.effects.onSignal(signal, position, power);
      onSignal(enemy, signal, position, power);
    };
    this.enemies = ENEMY_SPAWNS.map(({ type, behavior, x, z }, index) => {
      // El margen permite aparecer sobre plataformas y escalones, no solo en el terreno.
      const y = collision.getFloor(x, z, getHeight(x, z) + 1);
      return new Enemy(
        `${type}${index}`,
        scene,
        shadowGenerator,
        collision,
        new Vector3(x, y, z),
        type,
        ENEMY_CATALOG[type],
        behavior,
        models,
        handleSignal,
      );
    });
  }

  public async prepare(): Promise<void> {
    await this.effects.prepare();
  }

  public get isAnyEngaged(): boolean {
    return this.enemies.some((enemy) => enemy.isEngaged);
  }

  /** `playerPosition` es el jugador, y `isPlayerAlive` si se le puede atacar. */
  public update(dt: number, playerPosition: Vector3, isPlayerAlive: boolean): void {
    const { activeDistance, maxAttackers } = GameConfig.enemy;
    let attackers = this.enemies.filter((enemy) => enemy.isAttacking).length;
    for (const enemy of this.enemies) {
      const isNear = Vector3.Distance(enemy.position, playerPosition) < activeDistance;
      enemy.setActive(isNear);
      if (!isNear) continue;
      const wasAttacking = enemy.isAttacking;
      enemy.update(dt, isPlayerAlive ? playerPosition : null, attackers < maxAttackers);
      if (!wasAttacking && enemy.isAttacking) attackers++;
    }
    this.effects.update(dt, this.enemies);
  }

  /** Enemigo que combate más cerca de un punto, o null. */
  public getNearestEngaged(origin: Vector3): Enemy | null {
    let best: Enemy | null = null;
    let bestDistance = Infinity;
    for (const enemy of this.enemies) {
      const distance = Vector3.Distance(enemy.position, origin);
      if (!enemy.isEngaged || distance >= bestDistance) continue;
      best = enemy;
      bestDistance = distance;
    }
    return best;
  }

  /** Oculta a todos mientras se está en el menú principal. */
  public hide(): void {
    for (const enemy of this.enemies) enemy.setActive(false);
    this.effects.clear();
  }

  /** Al descansar o morir, todos vuelven a su sitio. */
  public respawnAll(): void {
    for (const enemy of this.enemies) enemy.respawn();
    this.effects.clear();
  }
}
