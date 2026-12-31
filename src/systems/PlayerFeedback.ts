import type { AudioManager } from "@/audio/AudioManager";
import type { SoundName } from "@/audio/sounds";
import type { Player } from "@/player/Player";
import type { HeightMap } from "@/world/island/HeightMap";
import { getSurface, type Surface } from "@/world/island/Surface";

const STEP_SOUNDS: Record<Surface, SoundName> = {
  grass: "stepGrass",
  dirt: "stepDirt",
  sand: "stepSand",
  stone: "stepStone",
  water: "stepWater",
};

/** Los pasos y las caídas del personaje suenan según lo que pisa. */
export function connectPlayerSteps(player: Player, audio: AudioManager, heights: HeightMap): void {
  player.onFootstep = (position, effort) => {
    audio.play(STEP_SOUNDS[getSurface(heights, position)], { power: effort });
  };
  player.onLanding = (position, power) => {
    audio.play("land", { power });
    audio.play(STEP_SOUNDS[getSurface(heights, position)], { power: 1 });
  };
}
