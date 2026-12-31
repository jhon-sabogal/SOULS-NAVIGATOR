import type { Vector3 } from "@babylonjs/core";
import type { HeightMap } from "./HeightMap";
import { getPathDistance, PATH_HALF_WIDTH, projectOnPath, RIVER, RIVER_HALF_WIDTH } from "./IslandLayout";

/** De qué es el suelo que se pisa. */
export type Surface = "grass" | "dirt" | "sand" | "stone" | "water";

/** Más arriba que el terreno solo hay losas, escalones y puentes. */
const SOLID_MARGIN = 0.05;
const MIN_WATER_DEPTH = 0.04;
/** Pendiente a partir de la que asoma la roca. */
const ROCK_SLOPE = 0.9;
const SAND_HEIGHT = 3.2;

export function getSurface(heights: HeightMap, { x, y, z }: Vector3): Surface {
  const ground = heights.getHeight(x, z);
  if (y > ground + SOLID_MARGIN) return "stone";
  if (ground < -MIN_WATER_DEPTH) return "water";
  const river = projectOnPath(RIVER, x, z);
  if (river.distance < RIVER_HALF_WIDTH + 1 && ground < river.height - MIN_WATER_DEPTH) return "water";
  if (heights.getSlope(x, z) > ROCK_SLOPE) return "stone";
  if (ground < SAND_HEIGHT) return "sand";
  return getPathDistance(x, z) < PATH_HALF_WIDTH ? "dirt" : "grass";
}
