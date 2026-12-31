import type { Pose, StrikeClip } from "@/characters/Pose";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { SectorId } from "@/world/island/IslandLayout";
import type { KnightStates } from "./KnightStates";

export type BossId = "swiftKnight" | "colossalKnight";

export type BossPhase = 1 | 2;

/** Aterrizar de un salto, clavar el arma en el suelo, golpearlo de plano, pisarlo, hundirlo de un pisotón o partirlo. */
export type BossImpact = "landing" | "blade" | "pound" | "stomp" | "quake" | "cataclysm";

/** Un golpe con su animación y cómo se mueve el jefe mientras lo da. */
export interface BossStrike {
  kind: "strike";
  attack: AttackDefinition;
  clip: StrikeClip;
  /** Giro máximo hacia el jugador durante la preparación, en radianes por segundo. */
  turnRate: number;
  /** Avance de la preparación (0 a 1) a partir del cual la dirección ya no cambia. */
  lockAt: number;
  /**
   * Metros que avanza como mucho, y en qué tramo: de 0 a 1 es la preparación y de 1 a 2, el golpe.
   * Se detiene antes de pisar al jugador, salvo que lo atraviese.
   */
  advance?: { distance: number; from: number; to: number; passesThrough?: boolean };
  /** Altura del salto; vuela durante el mismo tramo que el avance. */
  leapHeight?: number;
  /** Enlaza con otro golpe: no vuelve a la guardia. */
  isLink?: boolean;
  /** Golpea con la pierna derecha, no con el arma. */
  isKick?: boolean;
  /** Ritmo que se sale de lo normal: suena distinto, para reconocerlo sin mirar. */
  tempo?: "quick" | "late";
  /** Efecto que produce contra el suelo al golpear. */
  impact?: BossImpact;
}

/** Desplazamiento sin daño. */
export interface BossManeuver {
  kind: "maneuver";
  /** Dar un paso lateral, apartarse, correr hacia él o rodearlo hecho sombra hasta su otro lado. */
  move: "sidestep" | "retreat" | "rush" | "shadow";
  /** Tiempo inmóvil antes de moverse, para que se vea venir. */
  prepareSeconds: number;
  /** Duración del movimiento; la carrera termina antes si llega. */
  seconds: number;
  recoverySeconds: number;
  /** Metros por segundo. */
  speed: number;
  /** Giro hacia el jugador, en radianes por segundo. */
  turnRate?: number;
  /** La carrera termina a esta distancia del jugador. */
  stopDistance?: number;
}

/** `onlyWithin`: solo se hace si el jugador sigue a menos de estos metros. */
export type BossStep = (BossStrike | BossManeuver) & { onlyWithin?: number };

/** Secuencia de golpes y desplazamientos que siempre se ejecuta igual. */
export interface BossPattern {
  id: string;
  steps: readonly BossStep[];
  phases: readonly BossPhase[];
  /** Distancias al jugador entre las que se puede elegir. */
  minDistance: number;
  maxDistance: number;
  /** Desvío máximo del jugador respecto al frente, en grados; 60 si se omite. */
  maxAngle?: number;
  /** Probabilidad relativa frente a los demás patrones disponibles. */
  weight: number;
  cooldownSeconds: number;
}

export interface BossDefinition {
  id: BossId;
  name: string;
  arena: SectorId;
  /** Radio del círculo de combate, que se cierra con niebla al empezar. */
  arenaRadius: number;
  /** Despierta cuando el jugador se acerca a esta distancia. */
  awakenDistance: number;
  maxHealth: number;
  experience: number;
  height: number;
  radius: number;
  isMassive: boolean;
  /** Posturas de guardia de cada fase. */
  stances: Record<BossPhase, Pose>;
  states: KnightStates;
  movement: {
    walkSpeed: number;
    runSpeed: number;
    /** Velocidad al rodear al jugador; 0 si no lo rodea. */
    strafeSpeed: number;
    acceleration: number;
    turnRate: number;
    /** Entre ambas distancias está cómodo; más lejos que `run`, corre. */
    near: number;
    far: number;
    run: number;
  };
  /** Pausa mínima y máxima entre patrones. */
  rest: Record<BossPhase, readonly [number, number]>;
  /** Factores de la segunda fase sobre todos sus golpes, salvo los especiales. */
  phaseTwo: { windup: number; damage: number; range: number; speed: number };
  awakenSeconds: number;
  transitionSeconds: number;
  deathSeconds: number;
  /** Se aparta si lo atacan sin que haya una apertura clara. */
  retreat?: { step: BossManeuver; triggerDistance: number; reactionSeconds: number; cooldownSeconds: number };
  /** Golpe con el que se gira contra quien lleva demasiado tiempo a su espalda. */
  rearGuard?: { step: BossStrike; afterSeconds: number; angleDegrees: number; maxDistance: number };
  /** Desde que empieza un especial, tiempo en que no elige ningún otro. */
  specialGapSeconds?: number;
  /** Al encadenar tras un parry, la preparación dura al menos esto. */
  minResumeWindup: number;
  patterns: readonly BossPattern[];
}
