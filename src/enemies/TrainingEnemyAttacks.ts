import type { AttackDefinition } from "@/combat/AttackTypes";

const SLASH: AttackDefinition = {
  id: "training_slash",
  kind: "light",
  damage: 20,
  staminaCost: 0,
  windupSeconds: 0.75,
  activeSeconds: 0.15,
  recoverySeconds: 0.8,
  range: 2.3,
  arcDegrees: 120,
  isParryable: true,
};

const OVERHEAD: AttackDefinition = {
  id: "training_overhead",
  kind: "heavy",
  damage: 30,
  staminaCost: 0,
  windupSeconds: 1.05,
  activeSeconds: 0.15,
  recoverySeconds: 1,
  range: 2.5,
  arcDegrees: 70,
  isParryable: true,
};

/** No admite parry: se señala en rojo y hay que apartarse. */
const CRUSH: AttackDefinition = {
  id: "training_crush",
  kind: "special",
  damage: 40,
  staminaCost: 0,
  windupSeconds: 1.4,
  activeSeconds: 0.15,
  recoverySeconds: 1.3,
  range: 2.8,
  arcDegrees: 90,
  isParryable: false,
};

export const TRAINING_ENEMY_PATTERN: readonly AttackDefinition[] = [
  SLASH,
  OVERHEAD,
  SLASH,
  SLASH,
  CRUSH,
];
