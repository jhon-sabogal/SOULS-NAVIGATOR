import type { EnemyBehavior, EnemyType } from "./EnemyCatalog";

export interface EnemySpawn {
  type: EnemyType;
  behavior: EnemyBehavior;
  x: number;
  z: number;
}

const spawn = (type: EnemyType, behavior: EnemyBehavior, x: number, z: number): EnemySpawn => ({
  type,
  behavior,
  x,
  z,
});

/** Enemigos de la isla. Reaparecen al descansar o al morir el jugador. */
export const ENEMY_SPAWNS: readonly EnemySpawn[] = [
  // Costa: un único rival para aprender.
  spawn("guardian", "guard", 0, -139),

  // Llanura: primeros combates, separados entre sí.
  spawn("stalker", "hunt", 34, -112),
  spawn("stalker", "hunt", -22, -112),
  spawn("guardian", "guard", 40, -68),
  spawn("guardian", "guard", 12, -52),
  spawn("spectre", "guard", -22, -72),

  // Zona de farmeo: grupos pequeños repartidos por el círculo.
  spawn("stalker", "hunt", -82, -108),
  spawn("stalker", "hunt", -88, -114),
  spawn("stalker", "hunt", -84, -84),
  spawn("guardian", "guard", -98, -96),
  spawn("guardian", "guard", -108, -108),
  spawn("spectre", "guard", -108, -86),

  // Valle: emboscadas entre raíces y más densidad.
  spawn("stalker", "ambush", -84, -20),
  spawn("stalker", "ambush", -90, 0),
  spawn("stalker", "ambush", -118, -8),
  spawn("spectre", "guard", -122, 10),
  spawn("spectre", "guard", -84, 22),
  spawn("colossus", "guard", -112, 28),

  // Claustro: quien aún reza en él.
  spawn("colossus", "guard", -128, 84),
  spawn("spectre", "guard", -138, 74),
  spawn("spectre", "guard", -118, 88),

  // Orilla de la pasarela: cierran el paso a la isla, donde ya no queda nadie más.
  spawn("guardian", "guard", -111, -122),

  // Ruinas: guardianes que defienden el templo.
  spawn("guardian", "guard", 88, -32),
  spawn("guardian", "guard", 104, -28),
  spawn("guardian", "guard", 118, -32),
  spawn("spectre", "guard", 119, -5),
  spawn("colossus", "guard", 135, -20),
  spawn("stalker", "ambush", 98, 12),

  // Subida al acantilado del este.
  spawn("colossus", "guard", 142, 16),
  spawn("spectre", "guard", 146, 38),

  // Rutas de montaña: pocos, pero en pasos estrechos.
  spawn("stalker", "ambush", 14, 8),
  spawn("guardian", "guard", 18, 28),
  spawn("spectre", "guard", 2, 38),
  spawn("guardian", "guard", 24, 62),
  spawn("spectre", "guard", 52, 72),

  // Cruce del río.
  spawn("stalker", "hunt", -34, 2),
  spawn("guardian", "guard", -62, 5),
];
