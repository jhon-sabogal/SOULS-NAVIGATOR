import { Color3, type Scene, Vector3 } from "@babylonjs/core";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { Opponent } from "@/combat/Opponent";
import { GameConfig } from "@/core/GameConfig";
import { type OrbVisual, OrbVisuals } from "@/magic/OrbVisuals";
import type { CharacterBody, CollisionWorld } from "@/world/CollisionWorld";

export interface OrbHit {
  attack: AttackDefinition;
  enemy: Opponent;
  position: Vector3;
}

interface Orb {
  visual: OrbVisual;
  position: Vector3;
  flight: { attack: AttackDefinition; enemy: Opponent; direction: Vector3; travelled: number } | null;
}

const POOL_SIZE = 10;

/** Orbes que lanzan los enemigos a distancia. Brillan en dorado: se pueden desviar con parry. */
export class EnemyOrbs {
  private readonly orbs: Orb[];
  private readonly visuals: OrbVisuals;

  constructor(
    scene: Scene,
    private readonly collision: CollisionWorld,
  ) {
    const style = { core: new Color3(1, 0.7, 0.08), glow: new Color3(1, 0.62, 0.1), size: 0.5, sparks: 60 };
    this.visuals = new OrbVisuals("enemyOrb", scene, style, POOL_SIZE);
    this.orbs = this.visuals.orbs.map((visual) => ({ visual, position: new Vector3(), flight: null }));
  }

  /** Compila el shader por adelantado, para que el primer orbe se vea. */
  public async prepare(): Promise<void> {
    await this.visuals.prepare();
  }

  /** Lanza un orbe hacia un punto y devuelve de dónde se le ve salir. */
  public launch(enemy: Opponent, attack: AttackDefinition, target: Vector3): Vector3 {
    const chest = GameConfig.combat.impactHeight;
    const { weaponTip } = enemy;
    const origin = enemy.position.add(new Vector3(0, chest, 0));
    const direction = target.add(new Vector3(0, chest, 0)).subtractInPlace(origin).normalize();
    const orb = this.orbs.find((candidate) => !candidate.flight);
    if (orb) {
      orb.flight = { attack, enemy, direction, travelled: 0 };
      orb.position.copyFrom(origin);
      orb.visual.show(origin, weaponTip);
    }
    return weaponTip;
  }

  /** `target` es null si el jugador no puede recibir golpes; los orbes lo atraviesan. */
  public update(dt: number, target: CharacterBody | null): OrbHit[] {
    const hits: OrbHit[] = [];
    if (dt <= 0) return hits;
    for (const orb of this.orbs) {
      const { flight, position: current, visual } = orb;
      if (!flight) continue;
      const { attack, enemy, direction } = flight;
      const step = (attack.orbSpeed ?? 0) * dt;
      const from = current.clone();
      const to = from.add(direction.scale(step));
      const wall = this.collision.raycast(from, to);
      const position = target && findContact(from, wall ?? to, target);
      if (position) hits.push({ attack, enemy, position });
      current.copyFrom(to);
      visual.move(dt, to, direction);
      flight.travelled += step;
      if (position || wall || flight.travelled >= attack.range) this.release(orb);
    }
    this.visuals.update();
    return hits;
  }

  public clear(): void {
    this.orbs.forEach((orb) => this.release(orb));
  }

  private release(orb: Orb): void {
    orb.flight = null;
    orb.visual.hide();
  }
}

/** Barre el tramo entero, para que un orbe no atraviese al jugador a pocos FPS. */
function findContact(from: Vector3, to: Vector3, body: CharacterBody): Vector3 | null {
  const path = to.subtract(from);
  const lengthSquared = path.x * path.x + path.z * path.z;
  const dx = body.position.x - from.x;
  const dz = body.position.z - from.z;
  const t =
    lengthSquared > 0 ? Math.min(1, Math.max(0, (dx * path.x + dz * path.z) / lengthSquared)) : 0;
  const point = from.add(path.scale(t));
  const reach = body.radius + GameConfig.magic.projectileRadius;
  const isInside =
    Math.hypot(body.position.x - point.x, body.position.z - point.z) <= reach &&
    point.y >= body.position.y &&
    point.y <= body.position.y + body.height;
  return isInside ? point : null;
}
