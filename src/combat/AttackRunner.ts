import type { AttackDefinition, AttackPhase } from "./AttackTypes";

const NO_SPAN: readonly [number, number] = [0, 0];

/**
 * Ejecuta un ataque a través de sus fases (preparación, activo, recuperación).
 * Lo comparten el jugador y los enemigos.
 */
export class AttackRunner {
  private definition: AttackDefinition | null = null;
  private elapsed = 0;
  private started = false;
  /** Golpe en curso dentro de la fase activa; -1 antes del primero. */
  private hitIndex = -1;
  private startedHits = 0;
  private span: readonly [number, number] = NO_SPAN;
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

  /** Golpes que empiezan en este fotograma (más de uno si van muy seguidos o hay pocos FPS). */
  public get newHits(): number {
    return this.startedHits;
  }

  /** Tramo de la fase activa (de 0 a 1) recorrido en este fotograma; vacío si no la ha tocado. */
  public get activeSpan(): readonly [number, number] {
    return this.span;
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

  /** Avance del paso que acompaña al golpe, de 0 a 1; termina con la fase activa. */
  public get lungeProgress(): number {
    const attack = this.definition;
    if (!attack) return 0;
    const from = attack.windupSeconds * (attack.lungeFrom ?? 1);
    const until = attack.windupSeconds + attack.activeSeconds;
    return Math.min(1, Math.max(0, (this.elapsed - from) / (until - from)));
  }

  public start(attack: AttackDefinition): void {
    this.cancel();
    this.definition = attack;
    this.started = true;
  }

  public update(dt: number): void {
    this.started = false;
    this.startedHits = 0;
    this.span = NO_SPAN;
    const attack = this.definition;
    if (!attack) return;
    const activeBefore = this.getActiveProgress(attack);
    const wasWindingUp = this.phase === "windup";
    const activeEnd = attack.windupSeconds + attack.activeSeconds;
    this.elapsed += dt;
    // A pocos FPS un golpe rápido podría saltarse entero: la fase activa dura al menos un fotograma.
    if (wasWindingUp && this.elapsed >= activeEnd) {
      this.elapsed = activeEnd - attack.activeSeconds * 0.01;
    }
    this.updateHits(attack);
    const span = [activeBefore, this.getActiveProgress(attack)] as const;
    this.span = span;
    if (this.elapsed >= activeEnd + attack.recoverySeconds) {
      const { startedHits } = this;
      this.cancel();
      this.startedHits = startedHits;
      this.span = span;
    }
  }

  /** Registra el impacto; devuelve false si este golpe ya había alcanzado a ese objetivo. */
  public registerHit(target: object): boolean {
    if (this.hitTargets.has(target)) return false;
    this.hitTargets.add(target);
    return true;
  }

  public cancel(): void {
    this.definition = null;
    this.elapsed = 0;
    this.started = false;
    this.hitIndex = -1;
    this.startedHits = 0;
    this.span = NO_SPAN;
    this.hitTargets.clear();
  }

  private getActiveProgress({ windupSeconds, activeSeconds }: AttackDefinition): number {
    return Math.min(1, Math.max(0, (this.elapsed - windupSeconds) / activeSeconds));
  }

  private updateHits(attack: AttackDefinition): void {
    if (this.phase === "windup") return;
    const lastIndex = (attack.hitCount ?? 1) - 1;
    const index =
      this.phase === "active"
        ? Math.min(lastIndex, Math.floor(this.phaseProgress * (lastIndex + 1)))
        : lastIndex;
    if (index <= this.hitIndex) return;
    this.startedHits = index - this.hitIndex;
    this.hitIndex = index;
    this.hitTargets.clear();
  }
}
