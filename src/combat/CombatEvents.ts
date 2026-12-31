import type { Vector3 } from "@babylonjs/core";
import type { ActionRefusal } from "@/player/PlayerCombat";
import type { SpellType } from "@/types";
import type { Opponent } from "./Opponent";

/** Lo que ocurre en el combate; a estos eventos se conectan la interfaz, el sonido y los efectos. */
export type CombatEventType =
  | "swing"
  | "dodge"
  | "weaponSwitch"
  | "actionRefused"
  | "spellCast"
  | "fireExplosion"
  | "lightningBolt"
  | "burnTick"
  | "playerHealed"
  | "potionDrunk"
  | "ultimateReady"
  | "ultimateStart"
  | "ultimateSlam"
  | "unparryableWarning"
  | "parrySuccess"
  | "parryFailed"
  | "unparryableHit"
  | "playerHit"
  | "enemyHit"
  | "enemyCriticalHit"
  | "enemyProtected"
  | "playerDied"
  | "enemyDied";

export interface CombatEvent {
  type: CombatEventType;
  /** Punto del mundo donde ocurre. */
  position: Vector3;
  isHeavy: boolean;
  /** Hechizo que lo causa, si lo hay. */
  spell?: SpellType;
  /** Rival que golpea, recibe el golpe o cae. */
  enemy?: Opponent;
  /** Final del rayo en "lightningBolt". */
  target?: Vector3;
  /** Motivo en "actionRefused". */
  refusal?: ActionRefusal;
}
