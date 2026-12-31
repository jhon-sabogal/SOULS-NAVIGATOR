import { Color3, type Scene, Vector3 } from "@babylonjs/core";
import type { AttackDefinition } from "@/combat/AttackTypes";
import { getAimPoint, type Opponent } from "@/combat/Opponent";
import { GameConfig } from "@/core/GameConfig";
import type { CollisionWorld } from "@/world/CollisionWorld";
import { type OrbStyle, type OrbVisual, OrbVisuals } from "./OrbVisuals";
import { SPELLS } from "./Spells";

export type ProjectileKind = "projectile" | "fire";

export interface ProjectileLaunch {
  kind: ProjectileKind;
  attack: AttackDefinition;
  origin: Vector3;
  /** Punta del arma: desde ahí se le ve salir. */
  visibleFrom: Vector3;
  /** Normalizada. */
  direction: Vector3;
  /** Enemigo hacia el que se corrige el rumbo, o null para volar recto. */
  target: Opponent | null;
}

export interface ProjectileImpact {
  attack: AttackDefinition;
  kind: ProjectileKind;
  position: Vector3;
  /** null si chocó con el escenario. */
  enemy: Opponent | null;
}

interface Projectile {
  visual: OrbVisual;
  position: Vector3;
  flight: ProjectileLaunch | null;
  travelled: number;
}

const POOL_SIZE = 12;
const STYLES: Record<ProjectileKind, OrbStyle> = {
  projectile: { core: new Color3(0.36, 0.66, 1), glow: SPELLS.projectile.light, size: 0.3, sparks: 45 },
  fire: { core: new Color3(1, 0.62, 0.14), glow: SPELLS.fire.light, size: 0.55, sparks: 150 },
};

/** Proyectiles mágicos en vuelo. Las mallas se crean al inicio y se reutilizan. */
export class ProjectileSystem {
  private readonly visuals: Record<ProjectileKind, OrbVisuals>;
  private readonly pools: Record<ProjectileKind, Projectile[]>;

  constructor(
    scene: Scene,
    private readonly collision: CollisionWorld,
    private readonly enemies: readonly Opponent[],
  ) {
    this.visuals = {
      projectile: new OrbVisuals("arcaneOrb", scene, STYLES.projectile, POOL_SIZE),
      fire: new OrbVisuals("fireOrb", scene, STYLES.fire, POOL_SIZE),
    };
    this.pools = { projectile: this.createPool("projectile"), fire: this.createPool("fire") };
  }

  /** Compila los shaders por adelantado, para que el primer hechizo se vea. */
  public async prepare(): Promise<void> {
    await Promise.all(Object.values(this.visuals).map((visuals) => visuals.prepare()));
  }

  public launch(flight: ProjectileLaunch): void {
    const projectile = this.pools[flight.kind].find((candidate) => !candidate.flight);
    if (!projectile) return;
    projectile.flight = { ...flight, direction: flight.direction.clone() };
    projectile.travelled = 0;
    projectile.position.copyFrom(flight.origin);
    projectile.visual.show(flight.origin, flight.visibleFrom);
  }

  /** Mueve los proyectiles y devuelve los que han chocado en este fotograma. */
  public update(dt: number): ProjectileImpact[] {
    const impacts: ProjectileImpact[] = [];
    if (dt <= 0) return impacts;
    for (const kind of Object.keys(this.pools) as ProjectileKind[]) {
      for (const projectile of this.pools[kind]) {
        const impact = this.advance(projectile, dt);
        if (impact) impacts.push(impact);
      }
      this.visuals[kind].update();
    }
    return impacts;
  }

  /** True si el escenario tapa la línea entre dos puntos. */
  public isBlocked(from: Vector3, to: Vector3): boolean {
    return this.collision.raycast(from, to) !== null;
  }

  public clear(): void {
    for (const pool of Object.values(this.pools)) pool.forEach((item) => this.release(item));
  }

  private advance(projectile: Projectile, dt: number): ProjectileImpact | null {
    const { flight, position, visual } = projectile;
    if (!flight) return null;
    const { speed, turnRate } = GameConfig.magic[flight.kind];
    this.steer(flight, position, turnRate * dt);

    const step = Math.min(speed * dt, flight.attack.range - projectile.travelled);
    const from = position.clone();
    const to = from.add(flight.direction.scale(step));
    // Se recorta en el escenario para no alcanzar a un enemigo que esté detrás de un muro.
    const wall = this.collision.raycast(from, to);
    const end = wall ?? to;
    const enemy = this.findEnemyOnPath(from, end);
    position.copyFrom(end);
    visual.move(dt, end, flight.direction);
    projectile.travelled += step;

    if (enemy || wall) {
      this.release(projectile);
      const { attack, kind } = flight;
      return { attack, kind, position: enemy ? this.getContactPoint(from, enemy) : end, enemy };
    }
    if (projectile.travelled >= flight.attack.range) this.release(projectile);
    return null;
  }

  private steer(flight: ProjectileLaunch, position: Vector3, maxAngle: number): void {
    if (!flight.target || flight.target.health.isDead) return;
    const wanted = getAimPoint(flight.target).subtractInPlace(position).normalize();
    const angle = Math.acos(Math.min(1, Math.max(-1, Vector3.Dot(flight.direction, wanted))));
    if (angle < 0.0001) return;
    Vector3.LerpToRef(flight.direction, wanted, Math.min(1, maxAngle / angle), flight.direction);
    flight.direction.normalize();
  }

  /** Barre el tramo entero, para que un proyectil rápido no atraviese a nadie a pocos FPS. */
  private findEnemyOnPath(from: Vector3, to: Vector3): Opponent | null {
    const path = to.subtract(from);
    const lengthSquared = path.x * path.x + path.z * path.z;
    let closest: { enemy: Opponent; t: number } | null = null;
    for (const enemy of this.enemies) {
      if (enemy.health.isDead || !enemy.isSolid) continue;
      const { radius, height } = enemy;
      const reach = radius + GameConfig.magic.projectileRadius;
      const dx = enemy.position.x - from.x;
      const dz = enemy.position.z - from.z;
      const t =
        lengthSquared > 0
          ? Math.min(1, Math.max(0, (dx * path.x + dz * path.z) / lengthSquared))
          : 0;
      const y = from.y + path.y * t - enemy.position.y;
      if (Math.hypot(dx - path.x * t, dz - path.z * t) > reach || y < 0 || y > height) continue;
      if (!closest || t < closest.t) closest = { enemy, t };
    }
    return closest?.enemy ?? null;
  }

  private getContactPoint(from: Vector3, enemy: Opponent): Vector3 {
    const chest = getAimPoint(enemy);
    const outward = from.subtract(chest);
    outward.y = 0;
    return chest.add(outward.normalize().scaleInPlace(enemy.radius));
  }

  private release(projectile: Projectile): void {
    projectile.flight = null;
    projectile.visual.hide();
  }

  private createPool(kind: ProjectileKind): Projectile[] {
    return this.visuals[kind].orbs.map((visual) => ({ visual, position: new Vector3(), flight: null, travelled: 0 }));
  }
}
