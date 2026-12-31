/**
 * Trazado de la isla: dónde está cada cosa. Distancias en metros; +Z es el norte y +X el este.
 * El terreno se adapta a estos datos, así que mover una zona o un camino no exige tocar nada más.
 */
export type SectorId =
  | "coast"
  | "plains"
  | "valley"
  | "ruins"
  | "mountain"
  | "farm"
  | "cloister"
  | "swiftArena"
  | "colossusArena";

/** Explanada circular a una altura fija. */
export interface Zone {
  id: SectorId;
  name: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  /** Metros en los que el terreno pasa de la explanada al relieve natural. */
  falloff: number;
  /** Metros sin árboles ni rocas alrededor de la explanada; 1 si se omite. */
  clearing?: number;
}

export interface PathNode {
  x: number;
  z: number;
  height: number;
}

export interface Mountain {
  x: number;
  z: number;
  radius: number;
  height: number;
  /** Mayor = laderas más verticales y cima más aguda. */
  sharpness: number;
}

export const ISLAND = {
  /** Lado del cuadrado de terreno y separación de sus vértices. */
  size: 520,
  cellSize: 2.5,
  coastRadius: 192,
  seaFloor: -14,
  /** Profundidad a partir de la cual no se puede avanzar. */
  wadeDepth: 0.9,
} as const;

/** Islote del primer jefe, en la bahía del suroeste. `yaw` es hacia dónde mira: al embarcadero. */
export const ISLET = { x: -192, z: -196, radius: 58, yaw: 0.867 } as const;

/** Punto del islote: metros a la derecha y hacia delante, mirando desde su centro al embarcadero. */
export function toIslet(right: number, forward: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(ISLET.yaw), Math.cos(ISLET.yaw)];
  return { x: ISLET.x + right * cos + forward * sin, z: ISLET.z - right * sin + forward * cos };
}

/** En el islote o en su laguna. */
export function isOnIslet(x: number, z: number): boolean {
  return Math.hypot(x - ISLET.x, z - ISLET.z) < ISLET.radius + 14;
}

export const ZONES: readonly Zone[] = [
  { id: "coast", name: "Playa del Naufragio", x: 0, z: -166, radius: 13, height: 2, falloff: 26 },
  { id: "plains", name: "Llanura de los Vientos", x: 8, z: -92, radius: 17, height: 7, falloff: 34 },
  { id: "farm", name: "Círculo de los Ecos", x: -92, z: -98, radius: 27, height: 6, falloff: 20 },
  { id: "valley", name: "Valle de las Raíces", x: -104, z: 2, radius: 17, height: 6, falloff: 26 },
  { id: "cloister", name: "Claustro Quebrado", x: -128, z: 80, radius: 23, height: 12, falloff: 14, clearing: 9 },
  { id: "swiftArena", name: "Isla Abandonada", ...toIslet(0, 10), radius: 23, height: 5, falloff: 12, clearing: 2.5 },
  { id: "ruins", name: "Templo Olvidado", x: 114, z: -14, radius: 27, height: 15, falloff: 18 },
  { id: "colossusArena", name: "Trono del Coloso", x: 152, z: 66, radius: 32, height: 22, falloff: 10 },
  { id: "mountain", name: "Santuario del Pico", x: 46, z: 80, radius: 18, height: 42, falloff: 9 },
];

/** Llanos del islote para sus edificios. */
export const TERRACES: readonly Omit<Zone, "id" | "name">[] = [
  { ...toIslet(0, -24), radius: 20, height: 5.6, falloff: 8 },
  { ...toIslet(38, -20), radius: 7, height: 10.5, falloff: 9 },
  { ...toIslet(-40, 20), radius: 5, height: 1.7, falloff: 8 },
  // El punto de descanso, y la ladera que deja ver el mar desde la explanada.
  { ...toIslet(6.5, 41), radius: 4, height: 3.1, falloff: 5 },
  { ...toIslet(37, 11), radius: 9, height: 2.6, falloff: 11 },
];

/** Caminos: el terreno se allana a su paso y se tiñen de tierra clara. */
export const PATHS: readonly (readonly PathNode[])[] = [
  [
    { x: 0, z: -166, height: 2 },
    { x: 4, z: -130, height: 5 },
    { x: 8, z: -92, height: 7 },
  ],
  [
    { x: 8, z: -92, height: 7 },
    { x: -40, z: -92, height: 6.5 },
    { x: -92, z: -98, height: 6 },
  ],
  [
    { x: 8, z: -92, height: 7 },
    { x: -34, z: -52, height: 8 },
    { x: -72, z: -22, height: 7 },
    { x: -104, z: 2, height: 6 },
    { x: -118, z: 38, height: 8.5 },
    { x: -128, z: 80, height: 12 },
  ],
  [
    { x: 8, z: -92, height: 7 },
    { x: 50, z: -62, height: 9.5 },
    { x: 84, z: -36, height: 13 },
    // Rodea el templo por el sur.
    { x: 102, z: -27.5, height: 15 },
    { x: 118, z: -35, height: 15 },
    { x: 136, z: -23, height: 15 },
    { x: 143, z: 0, height: 16 },
    { x: 141, z: 28, height: 19 },
    { x: 152, z: 66, height: 22 },
  ],
  // Ramal hasta la escalinata del templo.
  [
    { x: 102, z: -27.5, height: 15 },
    { x: 107, z: -19, height: 15 },
  ],
  [
    { x: 8, z: -92, height: 7 },
    { x: 12, z: -40, height: 10 },
    { x: 6, z: -4, height: 13 },
    { x: 30, z: 18, height: 20 },
    { x: 2, z: 36, height: 28 },
    { x: 22, z: 60, height: 36 },
    { x: 46, z: 80, height: 42 },
  ],
  [
    { x: 6, z: -4, height: 13 },
    { x: -48, z: 4, height: 10 },
    { x: -104, z: 2, height: 6 },
  ],
  // Al islote: por el mar es un banco de arena que se puede vadear, con la pasarela encima.
  [
    { x: -92, z: -98, height: 6 },
    { x: -114.3, z: -115.7, height: 5.8 },
    { x: -120, z: -126, height: 1.6 },
    { x: -124, z: -130.5, height: -0.6 },
    { ...toIslet(0, 56), height: -0.6 },
    { ...toIslet(0, 49), height: 1.3 },
    { ...toIslet(0, 33), height: 5 },
    { ...toIslet(0, 10), height: 5 },
  ],
  // Por la playa hasta la caseta y su muelle.
  [
    { ...toIslet(0, 43), height: 2.6 },
    { ...toIslet(-24, 37), height: 2 },
    { ...toIslet(-40, 20), height: 1.7 },
    { ...toIslet(-47, 23.5), height: 1.2 },
    { ...toIslet(-54, 27), height: -0.6 },
    { ...toIslet(-70, 35), height: -0.6 },
  ],
  // De la explanada y la residencia al mirador del acantilado.
  [
    { ...toIslet(18, -3), height: 5 },
    { ...toIslet(27, -14), height: 6.6 },
    { ...toIslet(38, -20), height: 10.5 },
  ],
  [
    { ...toIslet(16, -24), height: 5.6 },
    { ...toIslet(27, -14), height: 6.6 },
  ],
];

export const PATH_HALF_WIDTH = 3;
export const PATH_FALLOFF = 9;

export const MOUNTAINS: readonly Mountain[] = [
  // Pico principal: visible desde casi toda la isla, sirve para orientarse.
  { x: 20, z: 130, radius: 92, height: 150, sharpness: 1.7 },
  { x: 62, z: 122, radius: 50, height: 88, sharpness: 1.5 },
  { x: -52, z: 142, radius: 62, height: 78, sharpness: 1.4 },
  { x: 108, z: 132, radius: 52, height: 62, sharpness: 1.4 },
  // Sierra occidental, que cierra el valle.
  { x: -168, z: 22, radius: 44, height: 58, sharpness: 1.3 },
  { x: -166, z: -38, radius: 36, height: 38, sharpness: 1.2 },
  // Peñón entre las ruinas y el centro.
  { x: 62, z: 14, radius: 26, height: 34, sharpness: 1.2 },
  { x: 156, z: -62, radius: 34, height: 40, sharpness: 1.3 },
];

/** Río: `height` es la superficie del agua y siempre baja hacia el mar. */
export const RIVER: readonly PathNode[] = [
  { x: -24, z: 84, height: 24 },
  { x: -36, z: 56, height: 14 },
  { x: -46, z: 26, height: 9.6 },
  { x: -48, z: 4, height: 8.6 },
  { x: -54, z: -20, height: 6.8 },
  { x: -52, z: -38, height: 6 },
  { x: -84, z: -56, height: 4 },
  { x: -124, z: -66, height: 2 },
  { x: -160, z: -84, height: 0.6 },
  { x: -186, z: -93, height: -0.2 },
];

export const RIVER_HALF_WIDTH = 3.4;
export const RIVER_DEPTH = 0.6;

/** Agujas de roca en el mar: x, z, radio y altura. */
export const SEA_STACKS: readonly (readonly [number, number, number, number])[] = [
  [-70, -214, 7, 20],
  [-52, -226, 4, 11],
  [150, -190, 9, 34],
  [166, -176, 5, 17],
  [230, -40, 10, 46],
  [244, -18, 5, 20],
  [232, 110, 12, 58],
  [120, 226, 9, 40],
  [-40, 240, 13, 64],
  [-170, 180, 10, 44],
  [-236, -30, 7, 30],
  [-247, -126, 9, 27],
  [340, 160, 34, 120],
  [-360, 210, 40, 140],
  [-372, -70, 28, 74],
  [310, -290, 30, 88],
];

/** Origen y orientación (en radianes) de una estructura; `y` es la altura de su suelo. */
export interface Site {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export const GATE_SITE: Site = { x: 5, y: 6.5, z: -122, yaw: 0.08 };
/** La fachada mira al camino, que llega desde el suroeste. */
export const TEMPLE_SITE: Site = { x: 117, y: 15, z: -11, yaw: 0.92 };
export const SHRINE_SITE: Site = { x: 50, y: 42, z: 86, yaw: 0.35 };
/** El trono mira a la entrada desde el borde del acantilado. */
export const THRONE_SITE: Site = {
  x: 152 + Math.sin(Math.PI * 0.2) * 32,
  y: 22,
  z: 66 + Math.cos(Math.PI * 0.2) * 32,
  yaw: Math.PI * 1.2,
};

export const BRIDGES: readonly { name: string; x: number; z: number; yaw: number; length: number }[] = [
  { name: "southBridge", x: -51.5, z: -38.2, yaw: -0.91, length: 17 },
  { name: "northBridge", x: -48, z: 4, yaw: -1.63, length: 17 },
];

/** Pasarelas de madera entre dos orillas; `end` puede quedar en el mar. `deck` es la altura del tablado. */
export const PIERS: readonly { name: string; start: { x: number; z: number }; end: { x: number; z: number }; deck: number; width: number }[] = [
  { name: "boardwalk", start: { x: -119, z: -124.5 }, end: toIslet(0, 47), deck: 1.5, width: 3.4 },
  { name: "jetty", start: toIslet(-43, 21.5), end: toIslet(-68, 34), deck: 1.3, width: 2.8 },
];

export interface CheckpointSite {
  id: string;
  name: string;
  x: number;
  z: number;
}

/** El primero es el de inicio. */
export const CHECKPOINT_SITES: readonly CheckpointSite[] = [
  { id: "beach", name: "Playa del Naufragio", x: 7, z: -166 },
  { id: "plains", name: "Llanura de los Vientos", x: 20, z: -98 },
  { id: "farm", name: "Círculo de los Ecos", x: -62, z: -88 },
  { id: "valley", name: "Valle de las Raíces", x: -98, z: 10 },
  { id: "cloister", name: "Antesala del Claustro", x: -112, z: 48 },
  { id: "swift", name: "Embarcadero de la Isla", ...toIslet(6.5, 41) },
  { id: "ruins", name: "Templo Olvidado", x: 94, z: -8 },
  { id: "colossus", name: "Mirador del Coloso", x: 131, z: 33 },
  { id: "mountain", name: "Santuario del Pico", x: 36, z: 84 },
];

/** Distancia de un punto a una línea quebrada y altura interpolada en el punto más cercano. */
export function projectOnPath(
  nodes: readonly PathNode[],
  x: number,
  z: number,
): { distance: number; height: number } {
  let distance = Infinity;
  let height = 0;
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1];
    const b = nodes[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(
      1,
      Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)),
    );
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d >= distance) continue;
    distance = d;
    height = a.height + (b.height - a.height) * t;
  }
  return { distance, height };
}

/** Distancia al camino más cercano. */
export function getPathDistance(x: number, z: number): number {
  return PATHS.reduce((best, path) => Math.min(best, projectOnPath(path, x, z).distance), Infinity);
}

export function getZone(id: SectorId): Zone {
  const zone = ZONES.find((candidate) => candidate.id === id);
  if (!zone) throw new Error(`Falta la zona "${id}".`);
  return zone;
}

/** Zona en cuya explanada, o justo a su lado, está un punto; null entre zonas. */
export function getEnteredZone(x: number, z: number): Zone | null {
  return ZONES.find((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius + 5) ?? null;
}

/** Sector al que pertenece un punto: su explanada o, si no está en ninguna, la más cercana. */
export function getZoneAt(x: number, z: number): Zone {
  let best = ZONES[0];
  let bestDistance = Infinity;
  for (const zone of ZONES) {
    const distance = Math.hypot(x - zone.x, z - zone.z) - zone.radius;
    if (distance >= bestDistance) continue;
    best = zone;
    bestDistance = distance;
  }
  return best;
}
