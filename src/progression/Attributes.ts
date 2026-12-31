import { GameConfig } from "@/core/GameConfig";
import type { AttributePoints, AttributeType, WeaponType } from "@/types";

/** Valores del personaje que resultan de los puntos repartidos. */
export interface DerivedStats {
  maxHealth: number;
  maxStamina: number;
  /** Stamina que se recupera por segundo. */
  staminaRegen: number;
  /** Factor sobre el daño de cada arma. */
  power: Record<WeaponType, number>;
  /** Parte del daño recibido que se evita, de 0 a 1. */
  damageReduction: number;
}

export const ATTRIBUTES: readonly { type: AttributeType; name: string; effect: string }[] = [
  { type: "health", name: "Vida máxima", effect: "Más salud para resistir los golpes" },
  { type: "stamina", name: "Stamina máxima", effect: "Más energía, y se recupera más deprisa" },
  { type: "strength", name: "Fuerza", effect: "Más daño con la espada pesada" },
  { type: "dexterity", name: "Destreza", effect: "Más daño con el florete" },
  { type: "magic", name: "Magia", effect: "Hechizos más dañinos y curación mágica más eficaz" },
  { type: "defense", name: "Defensa", effect: "Cada golpe recibido quita menos vida" },
];

export function createEmptyPoints(): AttributePoints {
  return { health: 0, stamina: 0, strength: 0, dexterity: 0, magic: 0, defense: 0 };
}

export function computeStats(points: Readonly<AttributePoints>): DerivedStats {
  const { player, progression } = GameConfig;
  const { health, stamina, staminaRegen, power, defense } = progression.gainPerPoint;
  return {
    maxHealth: player.maxHealth + points.health * health,
    maxStamina: player.maxStamina + points.stamina * stamina,
    staminaRegen: player.staminaRegenRate + points.stamina * staminaRegen,
    power: {
      greatsword: 1 + points.strength * power,
      rapier: 1 + points.dexterity * power,
      wand: 1 + points.magic * power,
    },
    // Cada punto ayuda un poco menos que el anterior: nunca se llega a la invulnerabilidad.
    damageReduction: 1 - 1 / (1 + points.defense * defense),
  };
}
