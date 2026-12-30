import type { AttackDefinition } from "@/combat/AttackTypes";
import type { EnemyAttackPattern } from "./EnemyAI";

const SLASH: AttackDefinition = {
  id: "training_slash",
  kind: "light",
  damage: 18,
  staminaCost: 0,
  windupSeconds: 0.75,
  activeSeconds: 0.15,
  recoverySeconds: 0.8,
  range: 2.3,
  arcDegrees: 120,
  isParryable: true,
};

/** Primer golpe del combo: casi sin recuperación, porque le sigue otro. */
const COMBO_OPENER: AttackDefinition = {
  ...SLASH,
  id: "training_combo_opener",
  damage: 14,
  recoverySeconds: 0.15,
};

const COMBO_FINISHER: AttackDefinition = {
  ...SLASH,
  id: "training_combo_finisher",
  windupSeconds: 0.55,
  recoverySeconds: 1,
};

const OVERHEAD: AttackDefinition = {
  id: "training_overhead",
  kind: "heavy",
  damage: 28,
  staminaCost: 0,
  windupSeconds: 1.05,
  activeSeconds: 0.15,
  recoverySeconds: 1,
  range: 2.5,
  arcDegrees: 70,
  isParryable: true,
};

/** Salto hacia el jugador para acortar distancia. */
const LEAP: AttackDefinition = {
  ...OVERHEAD,
  id: "training_leap",
  damage: 24,
  windupSeconds: 0.85,
  activeSeconds: 0.25,
  range: 1.8,
  lungeDistance: 3.6,
};

/** No admite parry: se señala en rojo y hay que apartarse. */
const CRUSH: AttackDefinition = {
  id: "training_crush",
  kind: "special",
  damage: 38,
  staminaCost: 0,
  windupSeconds: 1.4,
  activeSeconds: 0.15,
  recoverySeconds: 1.3,
  range: 2.8,
  arcDegrees: 90,
  isParryable: false,
};

export const TRAINING_ENEMY_PATTERN: EnemyAttackPattern = {
  melee: [[SLASH], [OVERHEAD], [COMBO_OPENER, COMBO_FINISHER], [SLASH], [CRUSH]],
  gapCloser: LEAP,
};
