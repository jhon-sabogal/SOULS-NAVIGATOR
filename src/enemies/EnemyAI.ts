export type EnemyState =
  | "idle"
  | "chase"
  | "windup"
  | "attack"
  | "recovery"
  | "staggered"
  | "dead";

export class EnemyAI {
  private state: EnemyState = "idle";

  public setState(state: EnemyState): void {
    this.state = state;
  }

  public getState(): EnemyState {
    return this.state;
  }

  // Etapa 4/6: patrones aprendibles y fases para jefes.
}
