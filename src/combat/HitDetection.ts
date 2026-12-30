import type { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { AttackDefinition } from "./AttackTypes";

/**
 * Comprueba si un ataque alcanza a un objetivo: un sector circular frente al atacante.
 * Posiciones a la altura de los pies; `facing` es la rotación Y del atacante.
 */
export function isTargetInAttackArea(
  attack: AttackDefinition,
  attacker: Vector3,
  facing: number,
  target: Vector3,
  targetRadius: number,
): boolean {
  if (Math.abs(target.y - attacker.y) > GameConfig.combat.maxHitHeightDifference) return false;

  const dx = target.x - attacker.x;
  const dz = target.z - attacker.z;
  const distance = Math.hypot(dx, dz);
  if (distance - targetRadius > attack.range) return false;
  if (distance <= targetRadius) return true;

  const offset = Math.atan2(dx, dz) - facing;
  const angle = Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset)));
  // El cuerpo del objetivo ocupa cierto ángulo: basta con rozarlo.
  const bodyAngle = Math.asin(targetRadius / distance);
  return angle - bodyAngle <= (attack.arcDegrees * Math.PI) / 360;
}
