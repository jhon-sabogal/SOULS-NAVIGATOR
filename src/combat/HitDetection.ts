import type { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { AttackDefinition } from "./AttackTypes";

/** Lo que ha avanzado el golpe en este fotograma, para no saltarse a nadie a pocos FPS. */
export interface AttackMotion {
  /** Dónde estaba el atacante en el fotograma anterior. */
  from: Vector3;
  /** Tramo de la fase activa recorrido, de 0 a 1. */
  activeSpan: readonly [number, number];
}

/** Grosor de las ondas de impacto, en metros. */
const WAVE_THICKNESS = 0.6;

/**
 * Comprueba si un ataque alcanza a un objetivo. Posiciones a la altura de los pies; `facing` es la
 * rotación Y del atacante.
 */
export function isTargetInAttackArea(
  attack: AttackDefinition,
  attacker: Vector3,
  facing: number,
  target: Vector3,
  targetRadius: number,
  motion?: AttackMotion,
): boolean {
  if (Math.abs(target.y - attacker.y) > GameConfig.combat.maxHitHeightDifference) return false;

  const dx = target.x - attacker.x;
  const dz = target.z - attacker.z;
  const { area } = attack;
  const forward = dx * Math.sin(facing) + dz * Math.cos(facing);
  const side = dx * Math.cos(facing) - dz * Math.sin(facing);
  if (area?.shape === "lane") {
    const swept = motion ? Math.hypot(attacker.x - motion.from.x, attacker.z - motion.from.z) : 0;
    return (
      Math.abs(side) <= area.halfWidth + targetRadius &&
      forward >= -swept &&
      forward <= attack.range + targetRadius
    );
  }
  if (area?.shape === "rift") {
    const [start, end] = motion?.activeSpan ?? [0, 1];
    const getFront = (progress: number): number => area.from + (attack.range - area.from) * progress;
    // Al nacer alcanza todo lo que hay bajo el arma; después, solo donde va el frente.
    const near = start > 0 ? getFront(start) - WAVE_THICKNESS : 0;
    return (
      Math.abs(side) <= area.halfWidth + targetRadius &&
      forward + targetRadius >= near &&
      forward - targetRadius <= getFront(end)
    );
  }
  if (area?.shape === "wave") {
    const [from, to] = motion?.activeSpan ?? [0, 1];
    const distance = Math.hypot(
      dx - Math.sin(facing) * area.forward,
      dz - Math.cos(facing) * area.forward,
    );
    return (
      distance + targetRadius >= from * attack.range - WAVE_THICKNESS &&
      distance - targetRadius <= to * attack.range
    );
  }

  const distance = Math.hypot(dx, dz);
  if (distance - targetRadius > attack.range) return false;
  if (distance <= targetRadius) return true;

  const offset = Math.atan2(dx, dz) - facing;
  const angle = Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset)));
  // El cuerpo del objetivo ocupa cierto ángulo: basta con rozarlo.
  const bodyAngle = Math.asin(targetRadius / distance);
  return angle - bodyAngle <= (attack.arcDegrees * Math.PI) / 360;
}
