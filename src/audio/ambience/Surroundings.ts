import { Vector3 } from "@babylonjs/core";
import type { HeightMap } from "@/world/island/HeightMap";
import { type PathNode, RIVER } from "@/world/island/IslandLayout";

/** Algo que suena desde un sitio: dónde está lo más cercano y a qué distancia. */
export interface Source {
  position: Vector3;
  distance: number;
  /** De 0 a 1: rocas en la orilla o fuerza de la corriente. */
  roughness: number;
}

/** Sitios de donde se desprenden piedras. */
export const ROCKFALL_SPOTS: readonly Vector3[] = [
  new Vector3(-14, 44, 44), new Vector3(38, 34, 34), new Vector3(70, 60, 104), new Vector3(12, 62, 86),
  new Vector3(182, 44, 92), new Vector3(120, 46, 100), new Vector3(62, 26, 14), new Vector3(-160, 34, 24),
];

const SHORE_DIRECTIONS = 16;
const SHORE_STEP = 5;
const SHORE_REACH = 95;

/** Punto de la orilla más cercano, o null si el mar queda lejos. */
export function findShore(heights: HeightMap, { x, y, z }: Vector3): Source | null {
  if (heights.getHeight(x, z) < 0) return { position: new Vector3(x, 0, z), distance: Math.max(0, y), roughness: 0.4 };
  for (let reach = SHORE_STEP; reach <= SHORE_REACH; reach += SHORE_STEP) {
    for (let i = 0; i < SHORE_DIRECTIONS; i++) {
      const angle = (i / SHORE_DIRECTIONS) * Math.PI * 2;
      const px = x + Math.cos(angle) * reach;
      const pz = z + Math.sin(angle) * reach;
      // Lejos del borde de la isla, un hueco por debajo del mar es el cauce del río.
      if (heights.getHeight(px, pz) >= -0.3 || Math.hypot(px, pz) < 140) continue;
      const inland = reach - SHORE_STEP * 1.5;
      const slope = heights.getSlope(x + Math.cos(angle) * inland, z + Math.sin(angle) * inland);
      return {
        position: new Vector3(px, 0, pz),
        distance: Math.hypot(reach, y),
        roughness: Math.min(1, slope * 1.1),
      };
    }
  }
  return null;
}

/** Punto del río más cercano; suena más donde cae más deprisa. */
export function findRiver({ x, y, z }: Vector3): Source {
  let best: Source | null = null;
  for (let i = 1; i < RIVER.length; i++) {
    const a = RIVER[i - 1];
    const b = RIVER[i];
    const position = getNearestPoint(a, b, x, z);
    const distance = Math.hypot(position.x - x, position.y - y, position.z - z);
    if (best && best.distance <= distance) continue;
    const slope = (a.height - b.height) / Math.hypot(b.x - a.x, b.z - a.z);
    best = { position, distance, roughness: Math.min(1, slope * 3.2) };
  }
  return best ?? { position: Vector3.Zero(), distance: Infinity, roughness: 0 };
}

function getNearestPoint(a: PathNode, b: PathNode, x: number, z: number): Vector3 {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return new Vector3(a.x + dx * t, a.height + (b.height - a.height) * t, a.z + dz * t);
}
