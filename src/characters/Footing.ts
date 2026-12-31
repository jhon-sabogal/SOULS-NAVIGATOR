import { Vector3 } from "@babylonjs/core";
import type { CollisionWorld } from "@/world/CollisionWorld";
import type { Gait } from "./HumanoidAnimator";

/** Une la animación con el suelo: mide cuánto avanza de verdad el personaje y qué hay bajo sus pies. */
export class Footing {
  private readonly last = new Vector3();
  private lastFacing = 0;

  constructor(
    private readonly collision: CollisionWorld,
    /** Los pies del personaje. */
    private readonly position: Vector3,
    private readonly getFacing: () => number,
  ) {
    this.reset();
  }

  /** Tras un salto de sitio, para que no parezca que ha corrido hasta ahí. */
  public reset(): void {
    this.last.copyFrom(this.position);
    this.lastFacing = this.getFacing();
  }

  /** Marcha desde la última medida; contra una pared los pies no siguen andando. */
  public measure(dt: number, isPlanted: boolean): Gait {
    const facing = this.getFacing();
    const x = (this.position.x - this.last.x) / dt;
    const z = (this.position.z - this.last.z) / dt;
    const turn = Math.atan2(Math.sin(facing - this.lastFacing), Math.cos(facing - this.lastFacing)) / dt;
    this.reset();
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    return { forward: x * sin + z * cos, sideways: x * cos - z * sin, turn, isPlanted };
  }

  /** Altura del suelo en un punto del cuerpo, respecto a la de su centro. */
  public readonly getGround = (x: number, z: number): number => {
    const { position } = this;
    const facing = this.getFacing();
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const floor = this.collision.getFloor(position.x + x * cos + z * sin, position.z - x * sin + z * cos, position.y);
    return floor - position.y;
  };
}
