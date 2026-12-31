import {
  AbstractMesh,
  Color3,
  Mesh,
  MeshBuilder,
  Ray,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import type { AttackDefinition } from "@/combat/AttackTypes";
import { GameConfig } from "@/core/GameConfig";
import type { Enemy } from "@/enemies/Enemy";

export type ProjectileKind = "projectile" | "fire";

export interface ProjectileLaunch {
  kind: ProjectileKind;
  attack: AttackDefinition;
  origin: Vector3;
  /** Normalizada. */
  direction: Vector3;
  /** Enemigo hacia el que se corrige el rumbo, o null para volar recto. */
  target: Enemy | null;
}

export interface ProjectileImpact {
  attack: AttackDefinition;
  kind: ProjectileKind;
  position: Vector3;
  /** null si chocó con el escenario. */
  enemy: Enemy | null;
}

interface Projectile {
  mesh: Mesh;
  flight: ProjectileLaunch | null;
  travelled: number;
}

const POOL_SIZE = 12;

/** Proyectiles mágicos en vuelo. Las mallas se crean al inicio y se reutilizan. */
export class ProjectileSystem {
  private readonly pools: Record<ProjectileKind, Projectile[]>;
  private readonly obstacles: ReadonlySet<AbstractMesh>;

  constructor(
    private readonly scene: Scene,
    obstacles: readonly AbstractMesh[],
    private readonly enemies: readonly Enemy[],
  ) {
    this.obstacles = new Set(obstacles);
    this.pools = {
      projectile: this.createPool("projectile", new Color3(0.55, 0.75, 1)),
      fire: this.createPool("fire", new Color3(1, 0.5, 0.12)),
    };
  }

  /** Compila los shaders por adelantado, para que el primer hechizo se vea. */
  public async prepare(): Promise<void> {
    await Promise.all(
      Object.values(this.pools).map(([{ mesh }]) => mesh.material?.forceCompilationAsync(mesh)),
    );
  }

  public launch(flight: ProjectileLaunch): void {
    const projectile = this.pools[flight.kind].find((candidate) => !candidate.flight);
    if (!projectile) return;
    projectile.flight = { ...flight, direction: flight.direction.clone() };
    projectile.travelled = 0;
    projectile.mesh.position.copyFrom(flight.origin);
    projectile.mesh.setEnabled(true);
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
    }
    return impacts;
  }

  /** True si el escenario tapa la línea entre dos puntos. */
  public isBlocked(from: Vector3, to: Vector3): boolean {
    return this.findObstacle(from, to) !== null;
  }

  public clear(): void {
    for (const pool of Object.values(this.pools)) pool.forEach((item) => this.release(item));
  }

  private advance(projectile: Projectile, dt: number): ProjectileImpact | null {
    const { flight, mesh } = projectile;
    if (!flight) return null;
    const { speed, turnRate } = GameConfig.magic[flight.kind];
    this.steer(flight, mesh.position, turnRate * dt);

    const step = Math.min(speed * dt, flight.attack.range - projectile.travelled);
    const from = mesh.position.clone();
    const to = from.add(flight.direction.scale(step));
    // Se recorta en el escenario para no alcanzar a un enemigo que esté detrás de un muro.
    const wall = this.findObstacle(from, to);
    const end = wall ?? to;
    const enemy = this.findEnemyOnPath(from, end);
    mesh.position.copyFrom(end);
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
    const wanted = this.getChest(flight.target).subtractInPlace(position).normalize();
    const angle = Math.acos(Math.min(1, Math.max(-1, Vector3.Dot(flight.direction, wanted))));
    if (angle < 0.0001) return;
    Vector3.LerpToRef(flight.direction, wanted, Math.min(1, maxAngle / angle), flight.direction);
    flight.direction.normalize();
  }

  private findObstacle(from: Vector3, to: Vector3): Vector3 | null {
    const path = to.subtract(from);
    const length = path.length();
    if (length < 0.0001) return null;
    const ray = new Ray(from, path.scale(1 / length), length);
    const pick = this.scene.pickWithRay(ray, (mesh) => this.obstacles.has(mesh));
    return pick?.hit ? pick.pickedPoint : null;
  }

  /** Barre el tramo entero, para que un proyectil rápido no atraviese a nadie a pocos FPS. */
  private findEnemyOnPath(from: Vector3, to: Vector3): Enemy | null {
    const { radius, height } = GameConfig.enemy;
    const reach = radius + GameConfig.magic.projectileRadius;
    const path = to.subtract(from);
    const lengthSquared = path.x * path.x + path.z * path.z;
    let closest: { enemy: Enemy; t: number } | null = null;
    for (const enemy of this.enemies) {
      if (enemy.health.isDead) continue;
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

  private getChest(enemy: Enemy): Vector3 {
    return enemy.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0));
  }

  private getContactPoint(from: Vector3, enemy: Enemy): Vector3 {
    const chest = this.getChest(enemy);
    const outward = from.subtract(chest);
    outward.y = 0;
    return chest.add(outward.normalize().scaleInPlace(GameConfig.enemy.radius));
  }

  private release(projectile: Projectile): void {
    projectile.flight = null;
    projectile.mesh.setEnabled(false);
  }

  private createPool(kind: ProjectileKind, color: Color3): Projectile[] {
    const material = new StandardMaterial(`${kind}ProjectileMat`, this.scene);
    material.emissiveColor = color;
    material.disableLighting = true;
    material.fogEnabled = false;
    const diameter = kind === "fire" ? 0.55 : 0.3;

    return Array.from({ length: POOL_SIZE }, (_, index) => {
      const mesh = MeshBuilder.CreateSphere(
        `${kind}Projectile${index}`,
        { diameter, segments: 8 },
        this.scene,
      );
      mesh.material = material;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      return { mesh, flight: null, travelled: 0 };
    });
  }
}
