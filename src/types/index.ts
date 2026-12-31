export type WeaponType = "greatsword" | "rapier" | "wand";

export type SpellType = "projectile" | "fire" | "electricity" | "heal";

/** `paused` detiene el mundo; en `resting`, `dead` y `victory` sigue vivo, pero sin control del jugador. */
export type GameState = "menu" | "playing" | "paused" | "resting" | "dead" | "victory";

export interface DamageInfo {
  amount: number;
  /** Factor sobre el daño base; 1 si se omite. */
  multiplier?: number;
  isParryable: boolean;
  sourceId: string;
  knockback?: number;
}

export type AttributeType = "health" | "stamina" | "strength" | "dexterity" | "magic" | "defense";

/** Puntos de mejora invertidos en cada atributo. */
export type AttributePoints = Record<AttributeType, number>;

export interface Position {
  x: number;
  y: number;
  z: number;
}

export interface DroppedExperience {
  amount: number;
  position: Position;
}

export interface SaveData {
  /** Aumentar si cambia el formato, para poder convertir partidas antiguas. */
  version: 4;
  experience: number;
  attributes: AttributePoints;
  droppedExperience: DroppedExperience | null;
  /** Último punto de descanso usado; null si aún no se ha descansado. */
  checkpointId: string | null;
  /** Jefes vencidos; cada uno concede una poción más. */
  defeatedBosses: string[];
  updatedAt: number;
}
