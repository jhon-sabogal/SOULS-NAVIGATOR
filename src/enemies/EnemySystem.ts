import { Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { PlayerView } from "@/combat/Opponent";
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
  /** Lo que falta para que pueda empezar a atacar otro. */
  private turnDelay = 0;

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

  /** `player.isAlive` es false si no se le puede atacar. */
  public update(dt: number, player: PlayerView): void {
    const { activeDistance, maxAttackers, attackerGapSeconds } = GameConfig.enemy;
    this.turnDelay = Math.max(0, this.turnDelay - dt);
    let attackers = this.enemies.filter((enemy) => enemy.isAttacking).length;
    for (const enemy of this.enemies) {
      const isNear = Vector3.Distance(enemy.position, player.position) < activeDistance;
      enemy.setActive(isNear);
      if (!isNear) continue;
      const wasAttacking = enemy.isAttacking;
      // Mientras el jugador encaja un golpe de uno, los demás no se suman.
      const isFair = attackers === 0 || !player.isStaggered;
      const canStartAttack = attackers < maxAttackers && this.turnDelay <= 0 && isFair;
      enemy.update(dt, { player, canStartAttack, crowdSide: this.getCrowdSide(enemy, player.position) });
      if (wasAttacking || !enemy.isAttacking) continue;
      attackers++;
      this.turnDelay = attackerGapSeconds;
    }
    this.effects.update(dt, this.enemies);
  }

  /** Lado hacia el que apartarse del compañero más pegado, visto desde el jugador; 0 si hay sitio. */
  private getCrowdSide(enemy: Enemy, center: Vector3): number {
    if (!enemy.isEngaged) return 0;
    const getAngle = ({ position }: Enemy): number => Math.atan2(position.x - center.x, position.z - center.z);
    const own = getAngle(enemy);
    let nearest = (GameConfig.enemy.spreadDegrees * Math.PI) / 180;
    let side = 0;
    for (const other of this.enemies) {
      if (other === enemy || !other.isEngaged) continue;
      const difference = getAngle(other) - own;
      const gap = Math.atan2(Math.sin(difference), Math.cos(difference));
      if (Math.abs(gap) >= nearest) continue;
      nearest = Math.abs(gap);
      side = gap >= 0 ? 1 : -1;
    }
    return side;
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
    this.turnDelay = 0;
    this.effects.clear();
  }
}
