import { type Scene, type ShadowGenerator, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { CollisionWorld } from "@/world/CollisionWorld";
import { FogRing } from "@/world/FogRing";
import { ZONES } from "@/world/island/IslandLayout";
import { Boss, type BossSignalHandler } from "./Boss";
import type { BossId } from "./BossTypes";
import { COLOSSAL_KNIGHT } from "./ColossalKnight";
import { SWIFT_KNIGHT } from "./SwiftKnight";

interface Encounter {
  boss: Boss;
  fog: FogRing;
}

/** Hacia dónde mira cada jefe mientras espera: la entrada de su arena. */
const HOME_FACING: Record<BossId, number> = {
  swiftKnight: Math.PI,
  colossalKnight: -Math.PI * 0.91,
};

/**
 * Los dos jefes y sus arenas. Se pueden desafiar en cualquier orden y desde el principio; mientras
 * dura un combate, un círculo de niebla cierra la arena.
 */
export class BossSystem {
  public readonly bosses: readonly Boss[];
  private readonly encounters: readonly Encounter[];

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    collision: CollisionWorld,
    onSignal: BossSignalHandler,
  ) {
    this.encounters = [SWIFT_KNIGHT, COLOSSAL_KNIGHT].map((definition) => {
      const zone = ZONES.find(({ id }) => id === definition.arena);
      if (!zone) throw new Error(`Falta la arena "${definition.arena}".`);
      const home = new Vector3(zone.x, collision.getFloor(zone.x, zone.z, zone.height + 1), zone.z);
      const { id, height, arenaRadius } = definition;
      return {
        boss: new Boss(scene, shadowGenerator, collision, definition, home, HOME_FACING[id], onSignal),
        fog: new FogRing(`${id}Fog`, scene, home, arenaRadius + 0.4, 3.5 + height * 0.7),
      };
    });
    this.bosses = this.encounters.map(({ boss }) => boss);
  }

  public async prepare(): Promise<void> {
    await Promise.all(this.encounters.flatMap(({ boss, fog }) => [boss.prepare(), fog.prepare()]));
  }

  /** Jefe con el que se está combatiendo, o null. */
  public get active(): Boss | null {
    return this.bosses.find((boss) => boss.isEngaged) ?? null;
  }

  public update(dt: number, player: Vector3, isPlayerAlive: boolean, isPlayerAttacking: boolean): void {
    const context = { playerPosition: isPlayerAlive ? player : null, isPlayerAttacking };
    for (const { boss, fog } of this.encounters) {
      boss.update(dt, context, player);
      fog.update(dt, boss.isEngaged);
    }
  }

  /** La niebla no deja salir de la arena durante el combate. */
  public confine(position: Vector3): void {
    const boss = this.active;
    if (!boss) return;
    const dx = position.x - boss.home.x;
    const dz = position.z - boss.home.z;
    const distance = Math.hypot(dx, dz);
    const limit = boss.definition.arenaRadius - GameConfig.player.radius;
    if (distance <= limit) return;
    position.x = boss.home.x + (dx / distance) * limit;
    position.z = boss.home.z + (dz / distance) * limit;
  }

  /** Que ningún jefe caiga encima del jugador: taparía justo el momento de la victoria. */
  public clearCorpses(position: Vector3, dt: number): void {
    for (const boss of this.bosses) boss.pushFromCorpse(position, dt);
  }

  /** Jefe vencido cuya arma, clavada en la arena, está al alcance: se le puede volver a desafiar. */
  public getChallenge(position: Vector3): Boss | null {
    const { challengeReach } = GameConfig.boss;
    return (
      this.bosses.find(
        (boss) => boss.mode === "defeated" && Vector3.Distance(boss.home, position) <= challengeReach,
      ) ?? null
    );
  }

  /** Marca los ya vencidos en la partida cargada. */
  public setConquered(ids: ReadonlySet<string>): void {
    for (const boss of this.bosses) {
      boss.isConquered = ids.has(boss.id);
      boss.reset();
    }
  }

  /** Oculta a los jefes y su niebla mientras se está en el menú principal. */
  public hide(): void {
    for (const { boss, fog } of this.encounters) {
      boss.reset();
      boss.body.setEnabled(false);
      fog.update(10, false);
    }
  }

  /** Al descansar o morir, los que siguen en pie recuperan toda la vida y vuelven a empezar. */
  public resetAll(): void {
    for (const boss of this.bosses) boss.reset();
  }
}
