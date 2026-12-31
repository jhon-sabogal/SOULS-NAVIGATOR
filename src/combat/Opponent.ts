import { type Mesh, Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import type { CharacterBody } from "@/world/CollisionWorld";
import type { AttackRunner } from "./AttackRunner";
import type { BurnStatus } from "./BurnStatus";
import type { HealthSystem } from "./HealthSystem";

/** De qué está hecho: decide cómo suena al golpearlo. */
export type Substance = "flesh" | "metal" | "stone" | "ghost";

/** Un golpe del jugador, tal como lo encaja quien lo recibe. */
export interface HitImpact {
  /** Cuánto desequilibra. */
  force: number;
  /** Hacia dónde empuja, en horizontal y con longitud 1. */
  direction: Vector3;
}

/** Lo que los rivales ven hacer al jugador. */
export interface PlayerView {
  position: Vector3;
  isAlive: boolean;
  /** Alcance del golpe o hechizo que prepara; 0 si no prepara ninguno. */
  threat: number;
  /** Está bebiendo o curándose. */
  isHealing: boolean;
  /** Está encajando un golpe. */
  isStaggered: boolean;
}

/**
 * Cualquier rival del jugador, sea un enemigo común o un jefe. El combate solo conoce este contrato,
 * así que todos siguen las mismas reglas de daño, parry y vulnerabilidad.
 */
export interface Opponent extends CharacterBody {
  readonly id: string;
  readonly name: string;
  /** Experiencia que da al derrotarlo. */
  readonly experience: number;
  readonly health: HealthSystem;
  readonly attack: AttackRunner;
  readonly burn: BurnStatus;
  /** Objetivo del lock-on. */
  readonly body: Mesh;
  readonly facing: number;
  /** Punta del arma, de donde sale su magia. */
  readonly weaponTip: Vector3;
  /** Dónde estaba en el fotograma anterior, para barrer los ataques que avanzan muy deprisa. */
  readonly previousPosition: Vector3;
  readonly isVulnerable: boolean;
  /** No recibe daño: solo los jefes, mientras cambian de fase. */
  readonly isProtected: boolean;
  /** Avisa de sus ataques por su cuenta, con sonidos y efectos propios. */
  readonly isBoss: boolean;
  /** Sus choques suenan y se sienten más pesados. */
  readonly isMassive: boolean;
  readonly substance: Substance;
  /**
   * Encaja un parry. Si lo rompe, interrumpe el ataque, abre la ventana de contraataque y devuelve true;
   * si no, solo ha desviado el golpe y la combinación sigue.
   */
  takeParry(): boolean;
  stun(seconds: number): void;
  /** Reacción a un golpe; el daño ya se ha aplicado. Sin `impact` es daño que no empuja, como el fuego. */
  onHit(impact?: HitImpact): void;
}

/** Punto al que apuntan los hechizos: el pecho, también en los rivales enormes. */
export function getAimPoint({ position, height }: Opponent): Vector3 {
  return position.add(new Vector3(0, Math.max(GameConfig.combat.impactHeight, height * 0.45), 0));
}
