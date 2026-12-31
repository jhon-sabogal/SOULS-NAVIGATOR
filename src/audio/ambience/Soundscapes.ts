import { type SectorId, ZONES } from "@/world/island/IslandLayout";
import type { NatureSound } from "../sounds/nature";

/** Fondos continuos de una región, de 0 a 1. El mar, el río y las hogueras dependen de la distancia. */
interface Levels {
  wind: number;
  /** Silbido del viento entre las peñas. */
  howl: number;
  /** Viento en los huecos de la piedra. */
  hollow: number;
  leaves: number;
  insects: number;
  /** Cuánto resuena el lugar, y cuánto eco devuelve. */
  hall: number;
  echo: number;
}

export interface Soundscape extends Levels {
  /** Veces por minuto que se oye cada cosa. */
  events: Partial<Record<NatureSound, number>>;
}

const SOUNDSCAPES: Record<SectorId, Soundscape> = {
  coast: {
    wind: 0.6, howl: 0, hollow: 0, leaves: 0.25, insects: 0, hall: 0.02, echo: 0,
    events: { gull: 5, seaCreature: 0.8 },
  },
  plains: {
    wind: 0.55, howl: 0, hollow: 0, leaves: 0.55, insects: 0.55, hall: 0.02, echo: 0,
    events: { songbird: 7, gull: 0.6 },
  },
  farm: {
    wind: 0.5, howl: 0.1, hollow: 0.35, leaves: 0.4, insects: 0.7, hall: 0.2, echo: 0.06,
    events: { stoneChime: 4, songbird: 2.5 },
  },
  valley: {
    wind: 0.3, howl: 0, hollow: 0, leaves: 1, insects: 0.85, hall: 0.1, echo: 0.02,
    events: { songbird: 5, forestBird: 2.6, branchCreak: 2.4, frog: 1.6 },
  },
  swiftArena: {
    wind: 0.5, howl: 0, hollow: 0.28, leaves: 0.75, insects: 0.6, hall: 0.08, echo: 0.03,
    events: { gull: 2.4, parrot: 2.2, songbird: 2.6, shutterCreak: 2, seaCreature: 0.3 },
  },
  cloister: {
    wind: 0.55, howl: 0.25, hollow: 0.8, leaves: 0.35, insects: 0.1, hall: 0.4, echo: 0.08,
    events: { raven: 2.6, stoneCreak: 2.4 },
  },
  ruins: {
    wind: 0.45, howl: 0.1, hollow: 1, leaves: 0.25, insects: 0.15, hall: 0.55, echo: 0.08,
    events: { stoneCreak: 3.4, raven: 1, forestBird: 0.6 },
  },
  colossusArena: {
    wind: 0.8, howl: 0.5, hollow: 0.35, leaves: 0.12, insects: 0, hall: 0.24, echo: 0.2,
    events: { eagle: 1.2, stoneCreak: 1.2, farCreature: 0.6, rockfall: 0.8 },
  },
  mountain: {
    wind: 1, howl: 1, hollow: 0.2, leaves: 0.1, insects: 0, hall: 0.12, echo: 0.34,
    events: { eagle: 2, farCreature: 1, rockfall: 2 },
  },
};

const LEVELS = ["wind", "howl", "hollow", "leaves", "insects", "hall", "echo"] as const;
/** Metros en los que una región se va perdiendo en la siguiente. */
const BLEND_DISTANCE = 20;

/** Mezcla de las regiones cercanas: de una a otra se pasa andando, sin saltos. */
export function getSoundscape(x: number, z: number): Soundscape {
  const mix: Soundscape = { wind: 0, howl: 0, hollow: 0, leaves: 0, insects: 0, hall: 0, echo: 0, events: {} };
  const weights = ZONES.map((zone) => {
    const outside = Math.max(0, Math.hypot(x - zone.x, z - zone.z) - zone.radius);
    return 1 / (1 + (outside / BLEND_DISTANCE) ** 3);
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  for (const [i, { id }] of ZONES.entries()) {
    const weight = weights[i] / total;
    const soundscape = SOUNDSCAPES[id];
    for (const key of LEVELS) mix[key] += soundscape[key] * weight;
    for (const [name, rate] of Object.entries(soundscape.events) as [NatureSound, number][]) {
      mix.events[name] = (mix.events[name] ?? 0) + rate * weight;
    }
  }
  return mix;
}
