import type { AttackDefinition, AttackPhase } from "./AttackTypes";

/**
 * Ejecuta un ataque a través de sus fases (preparación, activo, recuperación).
 * Lo comparten el jugador y los enemigos.
 */
export class AttackRunner {
  private definition: AttackDefinition | null = null;
  private elapsed = 0;
  private started = false;
  private released = false;
  private readonly hitTargets = new Set<object>();

  public get current(): AttackDefinition | null {
    return this.definition;
  }

  public get phase(): AttackPhase | null {
    const attack = this.definition;
    if (!attack) return null;
    if (this.elapsed < attack.windupSeconds) return "windup";
    if (this.elapsed < attack.windupSeconds + attack.activeSeconds) return "active";
    return "recovery";
  }

  /** True solo en el fotograma en que empieza el ataque. */
  public get justStarted(): boolean {
    return this.started;
  }

  /** True solo en el fotograma en que pasa de la preparación al golpe. */
  public get justReleased(): boolean {
    return this.released;
  }

  /** Avance de la fase actual, de 0 a 1. */
  public get phaseProgress(): number {
    const attack = this.definition;
    if (!attack) return 0;
    switch (this.phase) {
      case "windup":
        return this.elapsed / attack.windupSeconds;
      case "active":
        return (this.elapsed - attack.windupSeconds) / attack.activeSeconds;
      default:
        return (
          (this.elapsed - attack.windupSeconds - attack.activeSeconds) / attack.recoverySeconds
        );
    }
  }

  public start(attack: AttackDefinition): void {
    this.definition = attack;
    this.elapsed = 0;
    this.started = true;
    this.released = false;
    this.hitTargets.clear();
  }

  public update(dt: number): void {
    this.started = false;
    this.released = false;
    const attack = this.definition;
    if (!attack) return;
    const wasWindingUp = this.phase === "windup";
    this.elapsed += dt;
    this.released = wasWindingUp && this.phase !== "windup";
    if (this.elapsed >= attack.windupSeconds + attack.activeSeconds + attack.recoverySeconds) {
      this.cancel();
    }
  }

  /** Registra el impacto; devuelve false si este ataque ya había alcanzado a ese objetivo. */
  public registerHit(target: object): boolean {
    if (this.hitTargets.has(target)) return false;
    this.hitTargets.add(target);
    return true;
  }

  public cancel(): void {
    this.definition = null;
    this.elapsed = 0;
    this.started = false;
    this.released = false;
  }
}
