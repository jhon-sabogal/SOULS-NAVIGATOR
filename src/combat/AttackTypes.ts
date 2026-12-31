import type { SpellType } from "@/types";

export type AttackKind = "light" | "heavy" | "special" | "ultimate";

export type AttackPhase = "windup" | "active" | "recovery";

export type AttackAnimation = "slash" | "overhead" | "thrust" | "cast" | "drink";

/**
 * Zona que alcanza un golpe:
 * - `sector`: abanico frente al atacante.
 * - `lane`: franja recta hacia delante, para estocadas y golpes verticales.
 * - `wave`: onda que nace en un punto delante del atacante y crece hasta `range` durante la fase activa.
 */
export type AttackArea =
  | { shape: "sector" }
  | { shape: "lane"; halfWidth: number }
  | { shape: "wave"; forward: number };

export interface AttackDefinition {
  id: string;
  kind: AttackKind;
  /** Daño de cada golpe. En los hechizos, el daño directo. */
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
  /** Forma de la zona de impacto; un sector si se omite. */
  area?: AttackArea;
  /** Metros que avanza el atacante durante la fase activa; 0 si se omite. */
  lungeDistance?: number;
  /** Golpes repartidos en la fase activa; 1 si se omite. */
  hitCount?: number;
  /** Tiempo que deja aturdido al enemigo; 0 si se omite. */
  stunSeconds?: number;
  /** Si se indica, lanza este hechizo en vez de golpear cuerpo a cuerpo. */
  spell?: SpellType;
  /** Solo enemigos: lanza un orbe a esta velocidad (m/s) en vez de golpear cuerpo a cuerpo. */
  orbSpeed?: number;
  /** Bebe una poción en vez de golpear. */
  usesPotion?: boolean;
  /** Si se omite: tajo para los ataques normales y golpe desde arriba para el resto. */
  animation?: AttackAnimation;
  isParryable: boolean;
}
