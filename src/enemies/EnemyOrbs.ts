import { Color3, type Scene, Vector3 } from "@babylonjs/core";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { Opponent } from "@/combat/Opponent";
import { GameConfig } from "@/core/GameConfig";
import { damp } from "@/core/MathUtils";
import { type OrbVisual, OrbVisuals } from "@/magic/OrbVisuals";
import type { CharacterBody, CollisionWorld } from "@/world/CollisionWorld";

export interface OrbHit {
  attack: AttackDefinition;
  enemy: Opponent;
  position: Vector3;
}

/** A quién van dirigidos y cómo se mueve, para los que se le adelantan. */
export interface OrbAim {
  position: Vector3;
  velocity: Vector3;
}

interface Flight {
  attack: AttackDefinition;
  enemy: Opponent;
  direction: Vector3;
  travelled: number;
  /** Mientras espera su turno flota aquí, respecto a quien lo lanza. */
  hover: { offset: Vector3; timeLeft: number } | null;
}

interface Orb {
  visual: OrbVisual;
  position: Vector3;
  flight: Flight | null;
}

const POOL_SIZE = { orb: 16, blade: 14 };
/** Los suspendidos forman un arco sobre quien los lanza: radio y altura del centro, en partes de la suya, y grados a cada lado. */
const HOVER = { radius: 0.5, height: 0.62, degrees: 78, followRate: 7 };
/** Segundos antes de salir en que crece, para avisar. */
const HOVER_WARNING = 0.3;
const GOLD = { core: new Color3(1, 0.7, 0.08), glow: new Color3(1, 0.62, 0.1) };

/** Orbes y cuchillas que lanzan los rivales. Brillan en dorado: se pueden desviar con parry. */
export class EnemyOrbs {
  private readonly pools: Record<"orb" | "blade", readonly Orb[]>;
  private readonly orbs: readonly Orb[];
  private readonly visuals: readonly OrbVisuals[];

  constructor(
    scene: Scene,
    private readonly collision: CollisionWorld,
    /** Uno que estaba suspendido acaba de salir. */
    private readonly onRelease: (position: Vector3) => void,
  ) {
    const orbs = new OrbVisuals("enemyOrb", scene, { ...GOLD, size: 0.5, sparks: 60 }, POOL_SIZE.orb);
    const blades = new OrbVisuals("enemyBlade", scene, { ...GOLD, size: 0.62, sparks: 26, isBlade: true }, POOL_SIZE.blade);
    this.visuals = [orbs, blades];
    const createPool = (visuals: OrbVisuals): Orb[] =>
      visuals.orbs.map((visual) => ({ visual, position: new Vector3(), flight: null }));
    this.pools = { orb: createPool(orbs), blade: createPool(blades) };
    this.orbs = [...this.pools.orb, ...this.pools.blade];
  }

  /** Compila los shaders por adelantado, para que el primero se vea. */
  public async prepare(): Promise<void> {
    await Promise.all(this.visuals.map((visuals) => visuals.prepare()));
  }

  /** Lanza hacia el jugador el proyectil, o los proyectiles, de un ataque y devuelve de dónde se les ve salir. */
  public launch(enemy: Opponent, attack: AttackDefinition, aim: OrbAim): Vector3 {
    const { orbFan = { count: 1, degrees: 0 }, orbHover } = attack;
    const { weaponTip } = enemy;
    const origin = enemy.position.add(new Vector3(0, GameConfig.combat.impactHeight, 0));
    const direction = getDirection(origin, attack, aim);
    for (let i = 0; i < orbFan.count; i++) {
      /** De -0,5 a 0,5: su lugar en el abanico. */
      const place = orbFan.count > 1 ? i / (orbFan.count - 1) - 0.5 : 0;
      if (orbHover) {
        const offset = getHoverOffset(direction, place, enemy.height);
        const timeLeft = orbHover.delaySeconds + i * orbHover.gapSeconds;
        const position = enemy.position.add(offset);
        this.release(position, direction, attack, enemy, position, { offset, timeLeft });
      } else {
        const angle = (place * (orbFan.count - 1) * orbFan.degrees * Math.PI) / 180;
        this.release(origin, turnAround(direction, angle), attack, enemy, weaponTip, null);
      }
    }
    return weaponTip;
  }

  private release(
    origin: Vector3,
    direction: Vector3,
    attack: AttackDefinition,
    enemy: Opponent,
    from: Vector3,
    hover: Flight["hover"],
  ): void {
    const orb = this.pools[attack.isBlade ? "blade" : "orb"].find((candidate) => !candidate.flight);
    if (!orb) return;
    orb.flight = { attack, enemy, direction, travelled: 0, hover };
    orb.position.copyFrom(origin);
    orb.visual.show(origin, from);
  }

  /** `target` es null si el jugador no puede recibir golpes; los proyectiles lo atraviesan. */
  public update(dt: number, target: CharacterBody | null, aim: OrbAim): OrbHit[] {
    const hits: OrbHit[] = [];
    if (dt <= 0) return hits;
    for (const orb of this.orbs) {
      const { flight } = orb;
      if (!flight) continue;
      if (flight.hover) {
        this.updateHover(dt, orb, flight, flight.hover, aim);
        continue;
      }
      const position = this.fly(dt, orb, flight, target);
      if (position) hits.push({ attack: flight.attack, enemy: flight.enemy, position });
    }
    for (const visuals of this.visuals) visuals.update();
    return hits;
  }

  public clear(): void {
    this.orbs.forEach((orb) => this.remove(orb));
  }

  /** Acompaña a quien lo lanzó hasta que le toca. Un parry a su dueño, o su muerte, lo deshace. */
  private updateHover(dt: number, orb: Orb, flight: Flight, hover: NonNullable<Flight["hover"]>, aim: OrbAim): void {
    const { enemy, attack } = flight;
    if (enemy.health.isDead || enemy.isVulnerable || enemy.isProtected) {
      this.remove(orb);
      return;
    }
    hover.timeLeft -= dt;
    Vector3.LerpToRef(orb.position, enemy.position.add(hover.offset), damp(HOVER.followRate, dt), orb.position);
    flight.direction = getDirection(orb.position, attack, aim);
    orb.visual.hover(dt, orb.position, flight.direction, Math.max(0, 1 - hover.timeLeft / HOVER_WARNING));
    if (hover.timeLeft > 0) return;
    flight.hover = null;
    this.onRelease(orb.position.clone());
  }

  /** Avanza y devuelve el punto en que alcanza al jugador, si lo hace. */
  private fly(dt: number, orb: Orb, flight: Flight, target: CharacterBody | null): Vector3 | null {
    const { attack, direction } = flight;
    const step = (attack.orbSpeed ?? 0) * dt;
    const from = orb.position.clone();
    const to = from.add(direction.scale(step));
    const wall = this.collision.raycast(from, to);
    const contact = target && findContact(from, wall ?? to, target);
    orb.position.copyFrom(to);
    orb.visual.move(dt, to, direction);
    flight.travelled += step;
    if (contact || wall || flight.travelled >= attack.range) this.remove(orb);
    return contact;
  }

  private remove(orb: Orb): void {
    orb.flight = null;
    orb.visual.hide();
  }
}

/** Hacia el pecho del jugador o hacia donde estará cuando llegue. */
function getDirection(origin: Vector3, { orbSpeed = 1, orbLead = 0 }: AttackDefinition, { position, velocity }: OrbAim): Vector3 {
  const aim = position.clone();
  // Con dos vueltas basta para afinar.
  for (let i = 0; i < 2; i++) {
    velocity.scaleToRef((Vector3.Distance(origin, aim) / orbSpeed) * orbLead, aim).addInPlace(position);
  }
  aim.y = position.y + GameConfig.combat.impactHeight;
  return aim.subtractInPlace(origin).normalize();
}

/** Lugar del arco que le toca a un proyectil suspendido; `place` va de -0,5 a 0,5. */
function getHoverOffset({ x, z }: Vector3, place: number, size: number): Vector3 {
  const angle = (place * 2 * HOVER.degrees * Math.PI) / 180;
  const length = Math.hypot(x, z) || 1;
  const side = Math.sin(angle) * HOVER.radius * size;
  return new Vector3((z / length) * side, (HOVER.height + Math.cos(angle) * HOVER.radius) * size, (-x / length) * side);
}

/** Gira una dirección sobre el eje vertical. */
function turnAround({ x, y, z }: Vector3, angle: number): Vector3 {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return new Vector3(x * cos + z * sin, y, z * cos - x * sin);
}

/** Barre el tramo entero, para que un proyectil no atraviese al jugador a pocos FPS. */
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
