import type { AttackDefinition, AttackPhase } from "./AttackTypes";

/**
 * Ejecuta un ataque a través de sus fases (preparación, activo, recuperación).
 * Lo comparten el jugador y los enemigos.
 */
export class AttackRunner {
  private definition: AttackDefinition | null = null;
  private elapsed = 0;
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
    this.hitTargets.clear();
  }

  public update(dt: number): void {
    const attack = this.definition;
    if (!attack) return;
    this.elapsed += dt;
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
  }
}
