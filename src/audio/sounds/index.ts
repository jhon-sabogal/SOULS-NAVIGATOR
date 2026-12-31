import { BOSS_SOUNDS } from "./bosses";
import { COMBAT_SOUNDS } from "./combat";
import { ENEMY_SOUNDS } from "./enemies";
import { INTERFACE_SOUNDS } from "./interface";
import { MAGIC_SOUNDS } from "./magic";
import { NATURE_SOUNDS } from "./nature";
import { PLAYER_SOUNDS } from "./player";

/** Todos los sonidos sueltos del juego, por nombre. */
export const SOUNDS = {
  ...INTERFACE_SOUNDS,
  ...PLAYER_SOUNDS,
  ...COMBAT_SOUNDS,
  ...MAGIC_SOUNDS,
  ...ENEMY_SOUNDS,
  ...BOSS_SOUNDS,
  ...NATURE_SOUNDS,
};

export type SoundName = keyof typeof SOUNDS;
