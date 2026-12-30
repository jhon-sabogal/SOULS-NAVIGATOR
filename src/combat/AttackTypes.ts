export type AttackKind = "light" | "heavy" | "special";

export type AttackPhase = "windup" | "active" | "recovery";

export interface AttackDefinition {
  id: string;
  kind: AttackKind;
  damage: number;
  /** Los enemigos no usan stamina: 0. */
  staminaCost: number;
  windupSeconds: number;
  activeSeconds: number;
  recoverySeconds: number;
  /** Alcance en metros desde el centro del atacante hasta la superficie del objetivo. */
  range: number;
  /** Apertura total del golpe, en grados. */
  arcDegrees: number;
  /** Metros que avanza el atacante durante la fase activa; 0 si se omite. */
  lungeDistance?: number;
  isParryable: boolean;
}
