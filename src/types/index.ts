export type WeaponType = "greatsword" | "rapier" | "wand";

export type SpellType = "projectile" | "fire" | "electricity" | "heal";

export type GameState = "menu" | "playing" | "paused" | "dead";

export interface DamageInfo {
  amount: number;
  isParryable: boolean;
  sourceId: string;
  knockback?: number;
}

export interface SaveData {
  level: number;
  experience: number;
  droppedExperience: {
    amount: number;
    position: { x: number; y: number; z: number };
  } | null;
  checkpointId: string | null;
  updatedAt: number;
}
