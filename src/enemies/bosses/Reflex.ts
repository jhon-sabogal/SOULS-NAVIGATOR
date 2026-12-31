import type { BossReflex } from "./BossTypes";

/** Respuesta a algo que hace el jugador: tarda un poco en verlo y no puede repetirla enseguida. */
export class Reflex {
  private seenFor = 0;
  private cooldown = 0;

  constructor(private readonly definition: BossReflex) {}

  public update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  /** Llamar mientras está libre. Devuelve true en el momento en que debe contestar. */
  public watch(dt: number, isHappening: boolean): boolean {
    if (!isHappening || this.cooldown > 0) {
      this.seenFor = 0;
      return false;
    }
    this.seenFor += dt;
    if (this.seenFor < this.definition.reactionSeconds) return false;
    this.seenFor = 0;
    this.cooldown = this.definition.cooldownSeconds;
    return true;
  }

  public reset(): void {
    this.seenFor = 0;
    this.cooldown = 0;
  }
}
