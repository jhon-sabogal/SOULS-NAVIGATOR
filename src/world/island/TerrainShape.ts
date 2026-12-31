import {
  ISLAND,
  ISLET,
  MOUNTAINS,
  PATH_FALLOFF,
  PATH_HALF_WIDTH,
  PATHS,
  projectOnPath,
  RIVER,
  RIVER_DEPTH,
  RIVER_HALF_WIDTH,
  TERRACES,
  ZONES,
} from "./IslandLayout";
import { fbm, noise2, ridged, smoothstep } from "./Noise";

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Radio de la costa en cada dirección, con cabos y ensenadas. */
function getCoastRadius(angle: number): number {
  const u = Math.cos(angle);
  const v = Math.sin(angle);
  return ISLAND.coastRadius + (fbm(u * 2.6 + 5, v * 2.6 + 9, 3) - 0.5) * 96;
}

/** 0 en la playa del sur, 1 donde la costa es un acantilado. */
function getCliffness(x: number, z: number): number {
  const angle = Math.atan2(z, x);
  const south = Math.max(0, -Math.sin(angle));
  return smoothstep(0.75, 0.2, south) * (0.55 + 0.45 * noise2(Math.cos(angle) * 4, Math.sin(angle) * 4));
}

function getMountainHeight(x: number, z: number): number {
  let height = 0;
  for (const mountain of MOUNTAINS) {
    // El contorno se deforma para que ninguna montaña sea un cono.
    const warp = (fbm(x * 0.035 + mountain.x, z * 0.035, 3) - 0.5) * mountain.radius * 0.7;
    const distance = Math.hypot(x - mountain.x, z - mountain.z) + warp;
    const t = 1 - distance / mountain.radius;
    if (t <= 0) continue;
    const crags = 0.72 + 0.5 * ridged(x * 0.045, z * 0.045, 3);
    // Terrazas: paredes casi verticales separadas por repisas.
    const profile = t ** mountain.sharpness * crags;
    const steps = profile * 6;
    const terraced = (Math.floor(steps) + smoothstep(0.45, 0.95, steps % 1)) / 6;
    height = Math.max(height, mountain.height * lerp(profile, terraced, 0.55));
  }
  return height;
}

/**
 * Islote: playas tendidas hacia el embarcadero, acantilados a su espalda y, alrededor, una laguna poco
 * profunda. Lejos de él, el fondo del mar.
 */
function getIsletHeight(x: number, z: number): number {
  const dx = x - ISLET.x;
  const dz = z - ISLET.z;
  const distance = Math.hypot(dx, dz);
  if (distance > ISLET.radius + 40) return ISLAND.seaFloor;
  const [u, v] = [dx / (distance || 1), dz / (distance || 1)];
  const coast = ISLET.radius + (fbm(u * 2.2 + 17, v * 2.2 + 3, 3) - 0.5) * 18;
  const forward = u * Math.sin(ISLET.yaw) + v * Math.cos(ISLET.yaw);
  const cliff = smoothstep(0.22, -0.3, forward + (noise2(u * 3 + 8, v * 3) - 0.5) * 0.3);
  const inland = coast - distance;
  const rise = lerp(smoothstep(-20, 27, inland), smoothstep(-4, 4, inland), cliff);
  const hills = 4.5 + fbm(x * 0.03 + 70, z * 0.03 + 5, 3) * 6 + cliff * 5.5;
  const lagoon = lerp(-1.6, ISLAND.seaFloor, smoothstep(0, lerp(42, 9, cliff), -inland));
  return Math.max(lerp(ISLAND.seaFloor, hills, rise), lagoon);
}

/** Altura del terreno en un punto. Es costosa: Terrain la muestrea una vez y luego interpola. */
export function computeHeight(x: number, z: number): number {
  const radius = Math.hypot(x, z);
  const inland = getCoastRadius(Math.atan2(z, x)) - radius;
  const cliff = getCliffness(x, z);

  const hills = 3.5 + fbm(x * 0.014 + 40, z * 0.014 + 12, 4) * 13;
  const beachRise = smoothstep(-34, 52, inland);
  const cliffRise = smoothstep(-7, 5, inland);
  const rise = lerp(beachRise, cliffRise, cliff);
  let height = lerp(ISLAND.seaFloor, hills + cliff * 7, rise);
  height += getMountainHeight(x, z) * smoothstep(-6, 16, inland);
  height = Math.max(height, getIsletHeight(x, z));

  for (const path of PATHS) {
    const { distance, height: pathHeight } = projectOnPath(path, x, z);
    const weight = 1 - smoothstep(PATH_HALF_WIDTH, PATH_HALF_WIDTH + PATH_FALLOFF, distance);
    height = lerp(height, pathHeight, weight);
  }
  for (const zone of [...TERRACES, ...ZONES]) {
    const distance = Math.hypot(x - zone.x, z - zone.z);
    const weight = 1 - smoothstep(zone.radius, zone.radius + zone.falloff, distance);
    height = lerp(height, zone.height, weight);
  }

  // El río va al final: primero iguala las orillas y luego excava el cauce.
  const river = projectOnPath(RIVER, x, z);
  const banks = 1 - smoothstep(RIVER_HALF_WIDTH + 1, RIVER_HALF_WIDTH + 13, river.distance);
  height = lerp(height, river.height + 0.7, banks);
  const bed = 1 - smoothstep(RIVER_HALF_WIDTH - 1.2, RIVER_HALF_WIDTH + 1.6, river.distance);
  return lerp(height, river.height - RIVER_DEPTH, bed);
}
