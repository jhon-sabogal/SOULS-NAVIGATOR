/**
 * Postura completa de un personaje. Los ángulos van en grados y las posiciones, en fracciones de su
 * altura, para que las dos escalas se escriban igual. +Z es hacia delante y +X, su derecha.
 */
export interface Pose {
  /** Desplazamiento de la cadera respecto a estar de pie. */
  hipX: number;
  hipY: number;
  hipZ: number;
  /** Torso: inclinación hacia delante, giro a la derecha y ladeo a la derecha. */
  lean: number;
  twist: number;
  tilt: number;
  headPitch: number;
  headYaw: number;
  /** Mano derecha: ángulo alrededor del cuerpo, distancia a su eje y altura. */
  armYaw: number;
  reach: number;
  gripY: number;
  /** Hoja: giro a la derecha, punta hacia abajo y giro sobre sí misma (90 = filo horizontal). */
  bladeYaw: number;
  bladePitch: number;
  bladeRoll: number;
  /** 1 = la mano izquierda también sujeta la empuñadura; 0 = queda libre en `off`. */
  twoHanded: number;
  /** Mano izquierda libre, respecto a la cintura. */
  offX: number;
  offY: number;
  offZ: number;
  /** Pies: a un lado, adelante y levantado. */
  footLX: number;
  footLZ: number;
  footLY: number;
  footRX: number;
  footRZ: number;
  footRY: number;
  /** Giro del cuerpo entero sobre su eje. */
  spin: number;
}

/** Cómo se llega a una postura: suave, acelerando, frenando o a ritmo constante. */
export type Ease = "smooth" | "in" | "out" | "linear";

export interface ClipKey {
  /** En los golpes, de 0 a 1 es la preparación, de 1 a 2 el golpe y de 2 a 3 la recuperación. */
  at: number;
  pose: Pose;
  ease: Ease;
}

export interface StrikeClip {
  keys: readonly ClipKey[];
  /** Momento de la recuperación (0 a 1) en que empieza a volver a la guardia. */
  recoverFrom: number;
}

const POSE_KEYS = [
  "hipX", "hipY", "hipZ", "lean", "twist", "tilt", "headPitch", "headYaw", "armYaw", "reach", "gripY",
  "bladeYaw", "bladePitch", "bladeRoll", "twoHanded", "offX", "offY", "offZ", "footLX", "footLZ",
  "footLY", "footRX", "footRZ", "footRY", "spin",
] as const satisfies readonly (keyof Pose)[];

const EASES: Record<Ease, (t: number) => number> = {
  smooth: (t) => t * t * (3 - 2 * t),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) ** 2,
  linear: (t) => t,
};

/** Mezcla dos posturas y deja el resultado en `target`. */
export function blendPose(from: Pose, to: Pose, t: number, target: Pose): void {
  for (const key of POSE_KEYS) target[key] = from[key] + (to[key] - from[key]) * t;
}

/** Postura de un clip en el instante `at`; `start` es la que tenía al empezar. */
export function sampleClip(keys: readonly ClipKey[], start: Pose, at: number, target: Pose): void {
  let previous = start;
  let previousAt = 0;
  for (const { at: keyAt, pose, ease } of keys) {
    if (at < keyAt) {
      blendPose(previous, pose, EASES[ease]((at - previousAt) / (keyAt - previousAt)), target);
      return;
    }
    previous = pose;
    previousAt = keyAt;
  }
  blendPose(previous, previous, 0, target);
}

/** Crea fotogramas clave que solo indican lo que cambia respecto a una postura base. */
export function createKeyBuilder(base: Pose) {
  return (at: number, ease: Ease, changes: Partial<Pose>): ClipKey => ({
    at,
    ease,
    pose: { ...base, ...changes },
  });
}

/** Lleva el arma atrás enseguida y la aguanta quieta: el golpe llega cuando ya parecía que no. */
export const hold = ({ keys, recoverFrom }: StrikeClip): StrikeClip => ({
  recoverFrom,
  keys: keys.map((frame, index) => (frame.at >= 1 ? frame : { ...frame, at: index === 0 ? 0.36 : 0.9 })),
});
