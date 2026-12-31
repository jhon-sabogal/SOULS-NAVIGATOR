import type { SpellType } from "@/types";

export type AttackKind = "light" | "heavy" | "special" | "ultimate";

export type AttackPhase = "windup" | "active" | "recovery";

/**
 * Zona que alcanza un golpe:
 * - `sector`: abanico frente al atacante.
 * - `lane`: franja recta hacia delante, para estocadas y golpes verticales.
 * - `wave`: onda que nace en un punto delante del atacante y crece hasta `range` durante la fase activa.
 * - `rift`: grieta que nace a `from` metros, donde cae el arma, y corre en línea recta hasta `range`.
 */
export type AttackArea =
  | { shape: "sector" }
  | { shape: "lane"; halfWidth: number }
  | { shape: "wave"; forward: number }
  | { shape: "rift"; halfWidth: number; from: number };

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
  /** Metros que avanza el atacante con el golpe; 0 si se omite. */
  lungeDistance?: number;
  /** Avance de la preparación (0 a 1) en que empieza ese paso; si se omite, avanza solo al golpear. */
  lungeFrom?: number;
  /** Cuánto desequilibra a un enemigo común: al agotar su aguante, lo interrumpe. */
  force?: number;
  /** Golpes repartidos en la fase activa; 1 si se omite. */
  hitCount?: number;
  /** Tiempo que deja aturdido al enemigo; 0 si se omite. */
  stunSeconds?: number;
  /** Si se indica, lanza este hechizo en vez de golpear cuerpo a cuerpo. */
  spell?: SpellType;
  /** Solo enemigos: lanza un orbe a esta velocidad (m/s) en vez de golpear cuerpo a cuerpo. */
  orbSpeed?: number;
  /** Cuánto se adelanta el orbe a la marcha del jugador: 0 va a donde está y 1, a donde estará. */
  orbLead?: number;
  /** Lanza varios orbes a la vez, separados estos grados. */
  orbFan?: { count: number; degrees: number };
  /** Los orbes quedan suspendidos sobre quien los lanza y salen de uno en uno. */
  orbHover?: { delaySeconds: number; gapSeconds: number };
  /** Lanza cuchillas en vez de orbes. */
  isBlade?: boolean;
  /** Bebe una poción en vez de golpear. */
  usesPotion?: boolean;
  /** Pincha en vez de cortar: suena y destella distinto. */
  isThrust?: boolean;
  isParryable: boolean;
}
