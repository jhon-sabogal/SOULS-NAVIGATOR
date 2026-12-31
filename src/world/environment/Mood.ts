import { Color3 } from "@babylonjs/core";

/** Luz, cielo y bruma de una zona o de un momento. */
export interface Mood {
  sun: Color3;
  sunIntensity: number;
  ambient: Color3;
  /** Luz que rebota del suelo. */
  ground: Color3;
  ambientIntensity: number;
  zenith: Color3;
  /** Color del horizonte, que también es el de la bruma. */
  horizon: Color3;
  fogDensity: number;
  /** 0 = sombras negras, 1 = sin sombras. */
  shadowDarkness: number;
  /** Cuánto cielo tapan las nubes, de 0 a 1. */
  clouds: number;
}

const COLOR_KEYS = ["sun", "ambient", "ground", "zenith", "horizon"] as const;
const NUMBER_KEYS = ["sunIntensity", "ambientIntensity", "fogDensity", "shadowDarkness", "clouds"] as const;

export function cloneMood(mood: Mood): Mood {
  const copy = { ...mood };
  for (const key of COLOR_KEYS) copy[key] = mood[key].clone();
  return copy;
}

/** Acerca `current` a `target`: 0 lo deja igual y 1 lo iguala. */
export function blendMood(current: Mood, target: Mood, amount: number): void {
  for (const key of COLOR_KEYS) Color3.LerpToRef(current[key], target[key], amount, current[key]);
  for (const key of NUMBER_KEYS) current[key] += (target[key] - current[key]) * amount;
}
