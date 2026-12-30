export type AttackKind = "light" | "heavy" | "special";

export interface AttackDefinition {
  id: string;
  kind: AttackKind;
  damage: number;
  staminaCost: number;
  windupSeconds: number;
  activeSeconds: number;
  recoverySeconds: number;
  isParryable: boolean;
}
