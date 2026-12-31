import { Color3 } from "@babylonjs/core";
import type { SectorId } from "../island/IslandLayout";
import type { Mood } from "./Mood";

const rgb = (r: number, g: number, b: number): Color3 => new Color3(r, g, b);

/**
 * Día claro de fantasía: cielo intenso y bruma ligera que solo suaviza el horizonte.
 * StandardMaterial satura la luz total en 1: si sol y ambiente lo superan de sobra, no se ven las sombras.
 */
const DAY: Mood = {
  sun: rgb(1, 0.93, 0.78),
  sunIntensity: 0.68,
  ambient: rgb(0.8, 0.89, 1),
  ground: rgb(0.5, 0.47, 0.52),
  ambientIntensity: 0.74,
  zenith: rgb(0.13, 0.38, 0.84),
  horizon: rgb(0.72, 0.88, 0.95),
  fogDensity: 0.0018,
  shadowDarkness: 0.15,
  clouds: 0.5,
};

/** Las zonas abiertas son cálidas; bosque, ruinas y montaña tienen sombras más hondas. */
export const ZONE_MOODS: Record<SectorId, Mood> = {
  coast: {
    ...DAY,
    sun: rgb(1, 0.94, 0.8),
    sunIntensity: 0.72,
    ambient: rgb(0.8, 0.93, 1),
    ambientIntensity: 0.78,
    horizon: rgb(0.76, 0.92, 0.97),
    clouds: 0.42,
  },
  plains: { ...DAY, sun: rgb(1, 0.9, 0.68), sunIntensity: 0.74, ambientIntensity: 0.72 },
  farm: {
    ...DAY,
    sun: rgb(1, 0.86, 0.6),
    sunIntensity: 0.76,
    ambient: rgb(0.84, 0.86, 0.96),
    ambientIntensity: 0.68,
    horizon: rgb(0.86, 0.88, 0.86),
  },
  valley: {
    ...DAY,
    sun: rgb(0.95, 0.96, 0.74),
    sunIntensity: 0.66,
    ambient: rgb(0.62, 0.86, 0.86),
    ground: rgb(0.32, 0.4, 0.4),
    ambientIntensity: 0.62,
    horizon: rgb(0.58, 0.82, 0.82),
    fogDensity: 0.0042,
    shadowDarkness: 0.06,
    clouds: 0.6,
  },
  swiftArena: {
    ...DAY,
    sun: rgb(1, 0.86, 0.78),
    sunIntensity: 0.66,
    ambient: rgb(0.76, 0.76, 0.92),
    ground: rgb(0.4, 0.37, 0.44),
    ambientIntensity: 0.64,
    zenith: rgb(0.2, 0.3, 0.72),
    horizon: rgb(0.72, 0.76, 0.92),
    fogDensity: 0.0036,
    shadowDarkness: 0.08,
    clouds: 0.68,
  },
  ruins: {
    ...DAY,
    sun: rgb(1, 0.85, 0.62),
    sunIntensity: 0.74,
    ambient: rgb(0.72, 0.8, 0.98),
    ground: rgb(0.42, 0.38, 0.42),
    ambientIntensity: 0.6,
    horizon: rgb(0.78, 0.84, 0.88),
    fogDensity: 0.0026,
    shadowDarkness: 0.05,
    clouds: 0.56,
  },
  colossusArena: {
    ...DAY,
    sun: rgb(1, 0.78, 0.54),
    sunIntensity: 0.76,
    ambient: rgb(0.78, 0.78, 0.94),
    ground: rgb(0.44, 0.36, 0.36),
    ambientIntensity: 0.6,
    zenith: rgb(0.18, 0.34, 0.72),
    horizon: rgb(0.9, 0.82, 0.76),
    fogDensity: 0.0022,
    shadowDarkness: 0.05,
    clouds: 0.62,
  },
  mountain: {
    ...DAY,
    sun: rgb(0.98, 0.95, 0.9),
    sunIntensity: 0.7,
    ambient: rgb(0.7, 0.84, 1),
    ground: rgb(0.42, 0.46, 0.56),
    ambientIntensity: 0.62,
    zenith: rgb(0.1, 0.32, 0.78),
    horizon: rgb(0.74, 0.87, 0.97),
    fogDensity: 0.003,
    shadowDarkness: 0.05,
    clouds: 0.72,
  },
};

/** Primera hora de la mañana, para el menú principal. */
export const MENU_MOOD: Mood = {
  sun: rgb(1, 0.8, 0.56),
  sunIntensity: 0.8,
  ambient: rgb(0.76, 0.82, 1),
  ground: rgb(0.44, 0.38, 0.46),
  ambientIntensity: 0.6,
  zenith: rgb(0.16, 0.36, 0.76),
  horizon: rgb(0.98, 0.84, 0.72),
  fogDensity: 0.0024,
  shadowDarkness: 0.05,
  clouds: 0.6,
};

/** El cielo se cierra durante los combates contra jefes, para que destaquen su silueta y sus avisos. */
export const BOSS_MOODS: Record<"swiftKnight" | "colossalKnight", Mood> = {
  swiftKnight: {
    // Suelo casi neutro: el violeta queda para las vetas del jefe y la niebla.
    sun: rgb(1, 0.85, 0.76),
    sunIntensity: 0.6,
    ambient: rgb(0.68, 0.68, 0.86),
    ground: rgb(0.32, 0.28, 0.38),
    ambientIntensity: 0.5,
    zenith: rgb(0.1, 0.11, 0.32),
    horizon: rgb(0.46, 0.4, 0.58),
    fogDensity: 0.0038,
    shadowDarkness: 0.05,
    clouds: 0.9,
  },
  colossalKnight: {
    sun: rgb(1, 0.62, 0.42),
    sunIntensity: 0.66,
    ambient: rgb(0.72, 0.6, 0.76),
    ground: rgb(0.38, 0.26, 0.26),
    ambientIntensity: 0.5,
    zenith: rgb(0.16, 0.12, 0.26),
    horizon: rgb(0.6, 0.4, 0.36),
    fogDensity: 0.0032,
    shadowDarkness: 0.05,
    clouds: 0.92,
  },
};
