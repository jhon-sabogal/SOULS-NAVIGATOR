import { type ClipKey, createKeyBuilder, type Pose, type StrikeClip } from "@/characters/Pose";
import type { WeaponType } from "@/types";

/** Cómo se lleva y se maneja cada arma. */
export interface WeaponStyle {
  /** Explorando, en guardia y corriendo. */
  calm: Pose;
  guard: Pose;
  run: Pose;
  /** Corriendo en guardia, si no suelta la mano libre; si se omite, corre como siempre. */
  guardRun?: Pose;
  /** De 0 a 1, la ventana del parry; de 1 a 2, la recuperación si no ha llegado ningún golpe. */
  parry: readonly ClipKey[];
  /** Lo que sigue a un parry logrado. */
  deflect: readonly ClipKey[];
  /** De dónde saca el arma al cambiar a ella. */
  draw: readonly ClipKey[];
}

const STANDING: Pose = {
  hipX: 0, hipY: -0.004, hipZ: 0,
  lean: 3, twist: 6, tilt: 0, headPitch: -1, headYaw: -4,
  armYaw: 60, reach: 0.18, gripY: 0.47,
  bladeYaw: 14, bladePitch: 30, bladeRoll: 0,
  twoHanded: 0, offX: -0.145, offY: -0.075, offZ: 0.03,
  footLX: -0.06, footLZ: 0.035, footLY: 0, footRX: 0.064, footRZ: -0.04, footRY: 0,
  spin: 0,
};
const SPREAD = { footLX: -0.07, footLZ: 0.1, footRX: 0.08, footRZ: -0.12 };

// --- Espada pesada: lenta, amplia y con todo el cuerpo -------------------------------------------

/** Apoyada en el hombro. */
const GREATSWORD_CALM: Pose = {
  ...STANDING, armYaw: 26, reach: 0.17, gripY: 0.69, bladeYaw: 172, bladePitch: -36,
};
const GREATSWORD_GUARD: Pose = {
  ...STANDING, ...SPREAD, hipY: -0.04, lean: 11, twist: 26, headYaw: -21, headPitch: -5,
  armYaw: 34, reach: 0.2, gripY: 0.51, bladeYaw: -8, bladePitch: -34, twoHanded: 1,
};
const heavy = createKeyBuilder(GREATSWORD_GUARD);

/** La hoja sale del hombro, tira del cuerpo entero y lo arrastra más allá del golpe. */
const GREATSWORD_LIGHT: StrikeClip = {
  recoverFrom: 0.52,
  keys: [
    heavy(0.42, "smooth", { hipZ: -0.02, hipY: -0.03, twist: 58, lean: 2, tilt: 5, armYaw: 92, reach: 0.2, gripY: 0.7, bladeYaw: 158, bladePitch: -34, bladeRoll: 50, headYaw: -44 }),
    heavy(0.8, "smooth", { hipZ: -0.035, hipY: -0.075, twist: 78, lean: 9, tilt: 9, armYaw: 116, reach: 0.25, gripY: 0.58, bladeYaw: 160, bladePitch: -10, bladeRoll: 82, headYaw: -60, footLZ: 0.08, footRZ: -0.16 }),
    heavy(1, "in", { hipZ: 0.06, hipY: -0.085, twist: 16, lean: 23, armYaw: 42, reach: 0.32, gripY: 0.56, bladeYaw: 42, bladePitch: 2, bladeRoll: 88, headYaw: -10, footLZ: 0.22, footRZ: -0.17 }),
    heavy(1.7, "linear", { hipZ: 0.075, hipY: -0.09, twist: -50, lean: 26, tilt: -7, armYaw: -46, reach: 0.31, gripY: 0.47, bladeYaw: -92, bladePitch: 10, bladeRoll: 90, headYaw: 36, footLZ: 0.22, footRZ: -0.15 }),
    heavy(2.2, "out", { hipX: -0.02, hipZ: 0.07, hipY: -0.095, twist: -74, lean: 24, tilt: -11, armYaw: -70, reach: 0.27, gripY: 0.42, bladeYaw: -146, bladePitch: 17, bladeRoll: 90, headYaw: 54, footLZ: 0.22, footRZ: -0.08 }),
    heavy(2.5, "smooth", { hipX: -0.015, hipZ: 0.05, hipY: -0.09, twist: -68, lean: 24, tilt: -9, armYaw: -66, reach: 0.25, gripY: 0.41, bladeYaw: -140, bladePitch: 18, bladeRoll: 90, headYaw: 50, headPitch: 6, footLZ: 0.22, footRZ: -0.08 }),
  ],
};

/** Revés: sale cuando el tajo anterior ha dejado la espada a la izquierda. */
const GREATSWORD_BACKHAND: StrikeClip = {
  recoverFrom: 0.52,
  keys: [
    heavy(0.75, "smooth", { hipZ: -0.03, hipY: -0.08, twist: -74, lean: 11, tilt: -10, armYaw: -64, reach: 0.24, gripY: 0.58, bladeYaw: -158, bladePitch: -10, bladeRoll: 90, headYaw: 56, footLZ: 0.16, footRZ: -0.13 }),
    heavy(1, "in", { hipZ: 0.06, hipY: -0.085, twist: -8, lean: 23, armYaw: 2, reach: 0.32, gripY: 0.57, bladeYaw: -36, bladePitch: 2, bladeRoll: 90, headYaw: 6, footLZ: -0.07, footRZ: 0.17 }),
    heavy(1.7, "linear", { hipZ: 0.07, hipY: -0.09, twist: 52, lean: 24, tilt: 7, armYaw: 80, reach: 0.31, gripY: 0.5, bladeYaw: 98, bladePitch: 8, bladeRoll: 90, headYaw: -36, footLZ: -0.07, footRZ: 0.17 }),
    heavy(2.3, "out", { hipX: 0.02, hipZ: 0.06, hipY: -0.09, twist: 74, lean: 21, tilt: 11, armYaw: 104, reach: 0.28, gripY: 0.46, bladeYaw: 146, bladePitch: 15, bladeRoll: 90, headYaw: -54, headPitch: 4, footLZ: -0.01, footRZ: 0.17 }),
  ],
};

/** La alza con todo el cuerpo y la deja caer hasta que se hunde en el suelo; luego tiene que arrancarla. */
const GREATSWORD_HEAVY: StrikeClip = {
  recoverFrom: 0.6,
  keys: [
    heavy(0.3, "smooth", { hipY: -0.09, hipZ: -0.02, lean: 16, twist: 30, armYaw: 60, reach: 0.22, gripY: 0.5, bladeYaw: 60, bladePitch: 6, headYaw: -24, footLZ: 0.08, footRZ: -0.15 }),
    heavy(0.72, "smooth", { hipY: 0.01, hipZ: -0.045, lean: -15, twist: 12, armYaw: 18, reach: 0.1, gripY: 1.02, bladeYaw: 4, bladePitch: -124, headPitch: 8, headYaw: -9, footLZ: 0.09, footRZ: -0.15 }),
    heavy(0.88, "linear", { hipY: 0.015, hipZ: -0.055, lean: -20, twist: 12, armYaw: 18, reach: 0.09, gripY: 1.04, bladeYaw: 4, bladePitch: -142, headPitch: 11, headYaw: -9, footLY: 0.05, footLZ: 0.13, footRZ: -0.15 }),
    heavy(1, "in", { hipY: -0.13, hipZ: 0.08, lean: 38, twist: 0, armYaw: 6, reach: 0.33, gripY: 0.46, bladeYaw: 0, bladePitch: 12, headPitch: -18, headYaw: 0, footLZ: 0.27, footRZ: -0.2 }),
    heavy(1.35, "out", { hipY: -0.18, hipZ: 0.09, lean: 50, twist: -2, armYaw: 4, reach: 0.31, gripY: 0.3, bladeYaw: 0, bladePitch: 19, headPitch: -22, headYaw: 0, footLZ: 0.27, footRZ: -0.2 }),
    heavy(2.3, "linear", { hipY: -0.18, hipZ: 0.09, lean: 51, twist: -2, armYaw: 4, reach: 0.31, gripY: 0.29, bladeYaw: 0, bladePitch: 19, headPitch: -18, headYaw: 0, footLZ: 0.27, footRZ: -0.2 }),
    heavy(2.6, "smooth", { hipY: -0.13, hipZ: 0.03, lean: 32, twist: 8, armYaw: 10, reach: 0.25, gripY: 0.36, bladeYaw: 2, bladePitch: 14, headPitch: -10, headYaw: -4, footLZ: 0.27, footRZ: -0.2 }),
  ],
};

/** Reúne la energía en la hoja, salta y parte el suelo. */
const GREATSWORD_ULTIMATE: StrikeClip = {
  recoverFrom: 0.6,
  keys: [
    heavy(0.28, "smooth", { hipY: -0.05, lean: 4, twist: 0, armYaw: 6, reach: 0.21, gripY: 0.64, bladeYaw: 0, bladePitch: -88, headPitch: -2, headYaw: 0 }),
    heavy(0.48, "linear", { hipY: -0.18, lean: 22, twist: 10, armYaw: 20, reach: 0.2, gripY: 0.52, bladeYaw: 20, bladePitch: -70, headPitch: -12, headYaw: -6 }),
    heavy(0.74, "out", { hipY: 0.36, hipZ: 0, lean: -16, twist: 0, armYaw: 6, reach: 0.1, gripY: 1.38, bladeYaw: 0, bladePitch: -112, headPitch: 6, headYaw: 0, footLY: 0.4, footLZ: 0.06, footRY: 0.32, footRZ: -0.17 }),
    heavy(0.9, "linear", { hipY: 0.37, hipZ: 0.01, lean: -22, twist: 0, armYaw: 6, reach: 0.09, gripY: 1.4, bladeYaw: 0, bladePitch: -140, headPitch: 12, headYaw: 0, footLY: 0.41, footLZ: 0.09, footRY: 0.34, footRZ: -0.19 }),
    heavy(1, "in", { hipY: -0.21, hipZ: 0.05, lean: 48, twist: 0, armYaw: 2, reach: 0.33, gripY: 0.3, bladeYaw: 0, bladePitch: 19, headPitch: -24, headYaw: 0, footLZ: 0.24, footRZ: -0.22 }),
    heavy(2.55, "linear", { hipY: -0.22, hipZ: 0.05, lean: 50, twist: 0, armYaw: 2, reach: 0.33, gripY: 0.29, bladeYaw: 0, bladePitch: 19, headPitch: -14, headYaw: 0, footLZ: 0.24, footRZ: -0.22 }),
  ],
};

// --- Katana: de lado, precisa y siempre lista para el siguiente corte -----------------------------

const RAPIER_CALM: Pose = { ...STANDING, twist: 2, armYaw: 64, gripY: 0.475, bladeYaw: 16, bladePitch: 32 };
const RAPIER_GUARD: Pose = {
  ...STANDING, hipY: -0.05, lean: 5, twist: -46, headYaw: 44, headPitch: -2,
  armYaw: 12, reach: 0.27, gripY: 0.575, bladeYaw: 2, bladePitch: -5,
  offX: -0.12, offY: 0.17, offZ: -0.13,
  footLX: -0.05, footLZ: -0.12, footRX: 0.035, footRZ: 0.13,
};
const RAPIER_RUN: Pose = {
  ...RAPIER_CALM, lean: 17, headPitch: -10, armYaw: 86, reach: 0.2, gripY: 0.5, bladeYaw: 14, bladePitch: 14, offX: -0.14, offY: 0.04, offZ: 0.07,
};
const light = createKeyBuilder(RAPIER_GUARD);

const RAPIER_THRUST: StrikeClip = {
  recoverFrom: 0.3,
  keys: [
    light(0.6, "smooth", { hipZ: -0.02, twist: -22, armYaw: 48, reach: 0.17, gripY: 0.59, bladeYaw: 1, bladePitch: -1, headYaw: 20 }),
    light(1, "in", { hipZ: 0.08, hipY: -0.09, lean: 20, twist: -58, armYaw: 5, reach: 0.42, gripY: 0.64, bladeYaw: 0, bladePitch: 0, headYaw: 52, headPitch: -8, offX: -0.1, offY: 0.09, offZ: -0.22, footRZ: 0.28, footLZ: -0.2 }),
    light(2.2, "linear", { hipZ: 0.085, hipY: -0.095, lean: 21, twist: -59, armYaw: 5, reach: 0.43, gripY: 0.635, bladeYaw: 0, bladePitch: 1, headYaw: 53, headPitch: -8, offX: -0.1, offY: 0.09, offZ: -0.23, footRZ: 0.28, footLZ: -0.2 }),
  ],
};

const RAPIER_CUT: StrikeClip = {
  recoverFrom: 0.3,
  keys: [
    light(0.65, "smooth", { hipZ: 0.01, twist: -70, lean: 8, armYaw: -34, reach: 0.21, gripY: 0.7, bladeYaw: -124, bladePitch: -20, bladeRoll: 90, headYaw: 62 }),
    light(1, "in", { hipZ: 0.05, hipY: -0.07, twist: -30, lean: 12, armYaw: 14, reach: 0.37, gripY: 0.65, bladeYaw: -26, bladePitch: -2, bladeRoll: 90, headYaw: 28, footRZ: 0.21, footLZ: -0.16 }),
    light(1.8, "linear", { hipZ: 0.05, hipY: -0.07, twist: 12, lean: 12, armYaw: 58, reach: 0.37, gripY: 0.6, bladeYaw: 78, bladePitch: 5, bladeRoll: 90, headYaw: -8, footRZ: 0.21, footLZ: -0.16 }),
    light(2.3, "out", { hipZ: 0.04, hipY: -0.07, twist: 20, lean: 11, armYaw: 68, reach: 0.34, gripY: 0.58, bladeYaw: 102, bladePitch: 8, bladeRoll: 90, headYaw: -14, footRZ: 0.21, footLZ: -0.16 }),
  ],
};

/** Hace un molinete, carga y se tira a fondo. */
const RAPIER_FINISHER: StrikeClip = {
  recoverFrom: 0.42,
  keys: [
    light(0.36, "smooth", { hipY: -0.03, twist: 0, armYaw: 56, reach: 0.22, gripY: 0.72, bladeYaw: 24, bladePitch: -84, headYaw: 0 }),
    light(0.76, "smooth", { hipZ: -0.05, hipY: -0.11, lean: 8, twist: 30, armYaw: 116, reach: 0.17, gripY: 0.62, bladeYaw: 1, bladePitch: 0, headYaw: -24, offX: -0.07, offY: 0.15, offZ: 0.25 }),
    light(1, "in", { hipZ: 0.13, hipY: -0.16, lean: 28, twist: -60, armYaw: 4, reach: 0.46, gripY: 0.61, bladeYaw: 0, bladePitch: 0, headYaw: 54, headPitch: -12, offX: -0.1, offY: 0.05, offZ: -0.27, footRZ: 0.37, footLZ: -0.3 }),
    light(2.35, "linear", { hipZ: 0.135, hipY: -0.165, lean: 29, twist: -61, armYaw: 4, reach: 0.465, gripY: 0.605, bladeYaw: 0, bladePitch: 1, headYaw: 55, headPitch: -12, offX: -0.1, offY: 0.05, offZ: -0.28, footRZ: 0.37, footLZ: -0.3 }),
  ],
};

/** Se agazapa y sale disparado con el brazo extendido. */
const RAPIER_LUNGE: StrikeClip = {
  recoverFrom: 0.48,
  keys: [
    light(0.6, "smooth", { hipZ: -0.07, hipY: -0.15, lean: 20, twist: 34, armYaw: 120, reach: 0.18, gripY: 0.55, bladeYaw: 1, bladePitch: 0, headYaw: -28, headPitch: -10, offX: -0.06, offY: 0.13, offZ: 0.27, footRZ: 0.08, footLZ: -0.17 }),
    light(0.88, "linear", { hipZ: -0.08, hipY: -0.165, lean: 22, twist: 38, armYaw: 124, reach: 0.18, gripY: 0.545, bladeYaw: 1, bladePitch: 0, headYaw: -31, headPitch: -11, offX: -0.06, offY: 0.13, offZ: 0.28, footRZ: 0.08, footLZ: -0.17 }),
    light(1.05, "in", { hipZ: 0.13, hipY: -0.1, lean: 40, twist: -56, armYaw: 4, reach: 0.47, gripY: 0.63, bladeYaw: 0, bladePitch: 0, headYaw: 50, headPitch: -20, offX: -0.12, offY: 0.05, offZ: -0.29, footRZ: 0.32, footRY: 0.05, footLZ: -0.38, footLY: 0.06 }),
    light(2, "linear", { hipZ: 0.13, hipY: -0.18, lean: 34, twist: -58, armYaw: 4, reach: 0.47, gripY: 0.58, bladeYaw: 0, bladePitch: 0, headYaw: 52, headPitch: -16, offX: -0.12, offY: 0.05, offZ: -0.29, footRZ: 0.38, footLZ: -0.33 }),
    light(2.4, "linear", { hipZ: 0.13, hipY: -0.185, lean: 34, twist: -58, armYaw: 4, reach: 0.465, gripY: 0.575, bladeYaw: 0, bladePitch: 1, headYaw: 52, headPitch: -15, offX: -0.12, offY: 0.05, offZ: -0.29, footRZ: 0.38, footLZ: -0.33 }),
  ],
};

/** Alza la hoja y encadena siete cortes de lado a lado, cada uno en su diagonal. */
function createKatanaDance(): StrikeClip {
  // Cuánto baja cada corte de un lado al otro: positivo si cae, negativo si sube.
  const drops = [0.2, -0.16, 0.05, 0.24, -0.2, -0.04, 0.12];
  const cuts = drops.length;
  const pose = (i: number, side: number, progress: number): Partial<Pose> => {
    const isLast = i === cuts - 1;
    const yaw = side * (isLast ? 128 : 104) * -progress;
    const step = i % 2 ? 0.17 : 0.24;
    return {
      hipZ: isLast ? 0.09 : 0.05, hipY: isLast ? -0.14 : -0.085, lean: isLast ? 24 : 16, tilt: side * progress * -7,
      twist: -22 + yaw * 0.36, headYaw: 20 - yaw * 0.3, headPitch: -8,
      armYaw: 14 + yaw * 0.52, reach: 0.39 - 0.07 * Math.abs(progress), gripY: 0.63 - drops[i] * progress,
      bladeYaw: yaw, bladePitch: drops[i] * 95 * progress, bladeRoll: 90,
      offX: -0.13, offY: 0.1, offZ: -0.17, footRZ: isLast ? 0.3 : step, footLZ: isLast ? -0.26 : step - 0.38,
    };
  };
  const keys: ClipKey[] = [
    light(0.4, "smooth", { hipY: -0.01, lean: 0, twist: -24, armYaw: 10, reach: 0.2, gripY: 0.69, bladeYaw: 0, bladePitch: -88, headYaw: 22, offX: -0.1, offY: 0.12, offZ: 0.1 }),
    light(0.68, "linear", { hipY: -0.01, lean: 0, twist: -24, armYaw: 10, reach: 0.2, gripY: 0.7, bladeYaw: 0, bladePitch: -90, headYaw: 22, offX: -0.1, offY: 0.12, offZ: 0.1 }),
    light(0.92, "smooth", pose(0, 1, -1)),
  ];
  for (let i = 0; i < cuts; i++) {
    const side = i % 2 ? -1 : 1;
    keys.push(light(1 + (i + 0.06) / cuts, "in", pose(i, side, 0)), light(1 + (i + 0.5) / cuts, "out", pose(i, side, 1)));
    // La muñeca se da la vuelta y la hoja ya está armada para volver.
    if (i < cuts - 1) keys.push(light(1 + (i + 0.72) / cuts, "smooth", pose(i + 1, -side, -1)));
  }
  keys.push(light(2.45, "linear", pose(cuts - 1, 1, 1.06)));
  return { recoverFrom: 0.5, keys };
}

// --- Bastón: brazos, manos y cuerpo dirigen la magia ----------------------------------------------

const WAND_CALM: Pose = { ...STANDING, armYaw: 50, reach: 0.18, gripY: 0.5, bladeYaw: 12, bladePitch: -44 };
const WAND_GUARD: Pose = {
  ...STANDING, ...SPREAD, hipY: -0.03, lean: 6, twist: 24, headYaw: -20, headPitch: -3,
  armYaw: 44, reach: 0.21, gripY: 0.58, bladeYaw: -8, bladePitch: -40,
  offX: -0.05, offY: 0.13, offZ: 0.2,
};
const magic = createKeyBuilder(WAND_GUARD);

const WAND_PROJECTILE: StrikeClip = {
  recoverFrom: 0.35,
  keys: [
    magic(0.65, "smooth", { hipZ: -0.03, twist: 52, lean: -2, armYaw: 100, reach: 0.22, gripY: 0.76, bladeYaw: 118, bladePitch: -58, headYaw: -40, offX: -0.03, offY: 0.17, offZ: 0.26 }),
    magic(1, "in", { hipZ: 0.05, hipY: -0.05, twist: -20, lean: 16, armYaw: 6, reach: 0.38, gripY: 0.67, bladeYaw: 0, bladePitch: -2, headYaw: 16, headPitch: -6, offX: -0.18, offY: 0.04, offZ: -0.1, footLZ: 0.17 }),
    magic(2.1, "out", { hipZ: 0.05, hipY: -0.05, twist: -26, lean: 17, armYaw: 0, reach: 0.37, gripY: 0.63, bladeYaw: -6, bladePitch: 12, headYaw: 21, headPitch: -6, offX: -0.18, offY: 0.03, offZ: -0.12, footLZ: 0.17 }),
  ],
};

/** Del otro lado, para no repetir siempre el mismo gesto. */
const WAND_PROJECTILE_BACK: StrikeClip = {
  recoverFrom: 0.35,
  keys: [
    magic(0.65, "smooth", { hipZ: -0.02, twist: -40, lean: 0, armYaw: -34, reach: 0.22, gripY: 0.74, bladeYaw: -104, bladePitch: -54, headYaw: 34, offX: -0.2, offY: 0.02, offZ: 0.04 }),
    magic(1, "in", { hipZ: 0.05, hipY: -0.05, twist: 16, lean: 15, armYaw: 16, reach: 0.38, gripY: 0.68, bladeYaw: 0, bladePitch: -2, headYaw: -12, headPitch: -6, offX: -0.14, offY: 0.12, offZ: 0.16, footLZ: 0.17 }),
    magic(2.1, "out", { hipZ: 0.05, hipY: -0.05, twist: 24, lean: 15, armYaw: 30, reach: 0.37, gripY: 0.65, bladeYaw: 16, bladePitch: 6, headYaw: -18, headPitch: -6, offX: -0.14, offY: 0.12, offZ: 0.16, footLZ: 0.17 }),
  ],
};

/** Recoge el fuego desde abajo, lo alza con las dos manos y lo arroja. */
const WAND_FIRE: StrikeClip = {
  recoverFrom: 0.42,
  keys: [
    magic(0.36, "smooth", { hipY: -0.1, hipZ: -0.02, lean: 18, twist: 34, armYaw: 78, reach: 0.25, gripY: 0.46, bladeYaw: 46, bladePitch: -12, headYaw: -26, offX: 0.02, offY: 0.0, offZ: 0.2 }),
    magic(0.78, "smooth", { hipY: 0.01, hipZ: -0.03, lean: -12, twist: 6, armYaw: 22, reach: 0.13, gripY: 0.98, bladeYaw: 0, bladePitch: -104, headPitch: 4, headYaw: -4, offX: -0.1, offY: 0.39, offZ: 0.12 }),
    magic(0.9, "linear", { hipY: 0.01, hipZ: -0.04, lean: -15, twist: 6, armYaw: 22, reach: 0.12, gripY: 0.99, bladeYaw: 0, bladePitch: -112, headPitch: 6, headYaw: -4, offX: -0.1, offY: 0.39, offZ: 0.1 }),
    magic(1, "in", { hipY: -0.1, hipZ: 0.07, lean: 30, twist: -10, armYaw: 6, reach: 0.39, gripY: 0.62, bladeYaw: 0, bladePitch: 4, headPitch: -14, headYaw: 8, offX: -0.08, offY: 0.17, offZ: 0.3, footLZ: 0.22, footRZ: -0.17 }),
    magic(2.35, "linear", { hipY: -0.105, hipZ: 0.07, lean: 32, twist: -10, armYaw: 6, reach: 0.39, gripY: 0.6, bladeYaw: 0, bladePitch: 6, headPitch: -14, headYaw: 8, offX: -0.08, offY: 0.16, offZ: 0.3, footLZ: 0.22, footRZ: -0.17 }),
  ],
};

/** Dibuja un círculo sobre la cabeza y señala al enemigo. */
const WAND_LIGHTNING: StrikeClip = {
  recoverFrom: 0.38,
  keys: [
    magic(0.4, "smooth", { hipY: 0, lean: -7, twist: 30, armYaw: 44, reach: 0.18, gripY: 0.95, bladeYaw: 60, bladePitch: -62, headYaw: -20, headPitch: 2, offX: -0.2, offY: 0.1, offZ: 0.12 }),
    magic(0.66, "linear", { hipY: 0.005, lean: -9, twist: 6, armYaw: -6, reach: 0.17, gripY: 1, bladeYaw: -60, bladePitch: -62, headYaw: -4, headPitch: 4, offX: -0.18, offY: 0.16, offZ: 0.16 }),
    magic(0.86, "linear", { hipY: 0.005, lean: -11, twist: 16, armYaw: 26, reach: 0.12, gripY: 1.02, bladeYaw: 30, bladePitch: -110, headYaw: -10, headPitch: 6, offX: -0.12, offY: 0.2, offZ: 0.2 }),
    magic(1, "in", { hipY: -0.06, hipZ: 0.05, lean: 18, twist: -4, armYaw: 6, reach: 0.39, gripY: 0.71, bladeYaw: 0, bladePitch: 1, headYaw: 4, headPitch: -8, offX: -0.11, offY: 0.21, offZ: 0.3, footLZ: 0.18 }),
    magic(2.3, "linear", { hipY: -0.06, hipZ: 0.05, lean: 18, twist: -4, armYaw: 6, reach: 0.39, gripY: 0.7, bladeYaw: 0, bladePitch: 1, headYaw: 4, headPitch: -8, offX: -0.11, offY: 0.2, offZ: 0.3, footLZ: 0.18 }),
  ],
};

/** Se recoge sobre el bastón y lo alza al terminar. */
const WAND_HEAL: StrikeClip = {
  recoverFrom: 0.3,
  keys: [
    magic(0.3, "smooth", { hipY: -0.035, lean: 9, twist: 0, armYaw: 6, reach: 0.2, gripY: 0.6, bladeYaw: 0, bladePitch: -88, twoHanded: 1, headPitch: 16, headYaw: 0 }),
    magic(0.86, "linear", { hipY: -0.05, lean: 11, twist: 0, armYaw: 6, reach: 0.2, gripY: 0.62, bladeYaw: 0, bladePitch: -88, twoHanded: 1, headPitch: 20, headYaw: 0 }),
    magic(1, "out", { hipY: 0, lean: -7, twist: 0, armYaw: 10, reach: 0.17, gripY: 0.93, bladeYaw: 0, bladePitch: -92, twoHanded: 0, headPitch: -16, headYaw: 0, offX: -0.24, offY: 0.18, offZ: 0.1 }),
    magic(2.2, "linear", { hipY: 0, lean: -8, twist: 0, armYaw: 10, reach: 0.17, gripY: 0.94, bladeYaw: 0, bladePitch: -92, twoHanded: 0, headPitch: -16, headYaw: 0, offX: -0.26, offY: 0.2, offZ: 0.08 }),
  ],
};

/** Se eleva un palmo y dirige la tormenta, alternando el bastón y la mano libre. */
function createWandStorm(): StrikeClip {
  const floating = { hipY: 0.075, footLY: 0.1, footLZ: 0.04, footRY: 0.06, footRZ: -0.09 };
  const keys: ClipKey[] = [
    magic(0.35, "smooth", { hipY: -0.09, lean: 16, twist: 0, armYaw: 60, reach: 0.24, gripY: 0.46, bladeYaw: 50, bladePitch: -10, headPitch: 6, headYaw: 0, offX: -0.2, offY: -0.04, offZ: 0.14 }),
    magic(0.8, "out", { ...floating, lean: -9, twist: 0, armYaw: 76, reach: 0.3, gripY: 0.98, bladeYaw: 60, bladePitch: -58, headPitch: -4, headYaw: 0, offX: -0.3, offY: 0.34, offZ: 0.08 }),
  ];
  const casts = 8;
  for (let i = 0; i < casts; i++) {
    keys.push(
      magic(1 + (i + 0.1) / casts, "in", i % 2 === 0
        ? { ...floating, lean: 12, twist: -24, armYaw: 6, reach: 0.38, gripY: 0.76, bladeYaw: 0, bladePitch: -6, headYaw: 20, headPitch: -6, offX: -0.26, offY: 0.16, offZ: -0.1 }
        : { ...floating, lean: 10, twist: 26, armYaw: 62, reach: 0.25, gripY: 0.92, bladeYaw: 50, bladePitch: -66, headYaw: -22, headPitch: -6, offX: -0.1, offY: 0.21, offZ: 0.32 }),
    );
  }
  keys.push(magic(2.25, "smooth", { hipY: -0.08, lean: 14, twist: 10, armYaw: 40, gripY: 0.6, bladeYaw: 10, bladePitch: -30, headPitch: 4, headYaw: -8, offX: -0.12, offY: 0.04, offZ: 0.18 }));
  return { recoverFrom: 0.4, keys };
}

// --- Parry, reacción y desenvainado de cada arma --------------------------------------------------

export const WEAPON_STYLES: Record<WeaponType, WeaponStyle> = {
  greatsword: {
    calm: GREATSWORD_CALM,
    guard: GREATSWORD_GUARD,
    run: { ...GREATSWORD_CALM, lean: 15, twist: 4, headPitch: -9, gripY: 0.66, bladePitch: -30, offY: 0.03, offZ: 0.07 },
    // Cruza la hoja delante y la sostiene con la otra mano: aguanta el golpe de frente.
    parry: [
      heavy(0.28, "out", { hipZ: 0.03, hipY: -0.06, lean: 8, twist: -12, armYaw: 46, reach: 0.25, gripY: 0.57, bladeYaw: -72, bladePitch: -33, bladeRoll: 15, twoHanded: 0, offX: -0.085, offY: 0.15, offZ: 0.225, headYaw: 8, footLZ: 0.15, footRZ: -0.15 }),
      heavy(1, "linear", { hipZ: 0.045, hipY: -0.065, lean: 11, twist: -14, armYaw: 46, reach: 0.275, gripY: 0.58, bladeYaw: -74, bladePitch: -34, bladeRoll: 15, twoHanded: 0, offX: -0.085, offY: 0.155, offZ: 0.24, headYaw: 10, footLZ: 0.15, footRZ: -0.15 }),
      heavy(1.45, "smooth", { hipZ: 0.05, hipY: -0.08, lean: 22, twist: -30, armYaw: 20, reach: 0.27, gripY: 0.42, bladeYaw: -58, bladePitch: 18, headYaw: 20, footLZ: 0.16, footRZ: -0.15 }),
      heavy(2, "smooth", {}),
    ],
    // Aparta el arma enemiga de un empellón.
    deflect: [
      heavy(0.22, "out", { hipZ: 0.08, hipY: -0.07, lean: 22, twist: 26, armYaw: 60, reach: 0.34, gripY: 0.72, bladeYaw: 34, bladePitch: -34, bladeRoll: 60, headYaw: -20, footLZ: 0.23, footRZ: -0.17 }),
      heavy(1, "out", { hipZ: 0.07, hipY: -0.07, lean: 19, twist: 40, armYaw: 80, reach: 0.31, gripY: 0.68, bladeYaw: 76, bladePitch: -26, bladeRoll: 70, headYaw: -32, footLZ: 0.23, footRZ: -0.17 }),
    ],
    draw: [heavy(0.4, "out", { lean: 8, twist: 30, armYaw: 132, reach: 0.11, gripY: 0.84, bladeYaw: 176, bladePitch: -58, twoHanded: 0, headYaw: -24 })],
  },
  rapier: {
    calm: RAPIER_CALM,
    guard: RAPIER_GUARD,
    run: RAPIER_RUN,
    // La mano izquierda sigue a la espalda, igual que en guardia.
    guardRun: { ...RAPIER_RUN, offX: -0.03, offY: 0.13, offZ: -0.135 },
    // Un giro corto de muñeca que se lleva la punta enemiga.
    parry: [
      light(0.28, "out", { lean: 2, twist: -38, armYaw: -12, reach: 0.25, gripY: 0.6, bladeYaw: 26, bladePitch: -60, headYaw: 36 }),
      light(1, "linear", { lean: 3, twist: -36, armYaw: -2, reach: 0.27, gripY: 0.615, bladeYaw: 4, bladePitch: -64, headYaw: 34 }),
      light(1.4, "smooth", { hipZ: 0.02, lean: 10, twist: -20, armYaw: 40, reach: 0.27, gripY: 0.5, bladeYaw: 54, bladePitch: 14, headYaw: 20 }),
      light(2, "smooth", {}),
    ],
    deflect: [
      light(0.2, "out", { hipZ: 0.02, lean: 6, twist: -12, armYaw: 46, reach: 0.32, gripY: 0.67, bladeYaw: 64, bladePitch: -34, headYaw: 12, footRZ: 0.17 }),
      light(1, "smooth", { hipZ: -0.04, hipY: -0.09, lean: 7, twist: 16, armYaw: 98, reach: 0.19, gripY: 0.64, bladeYaw: 3, bladePitch: -3, headYaw: -10, offX: -0.08, offY: 0.14, offZ: 0.22 }),
    ],
    draw: [light(0.4, "out", { lean: 8, twist: -26, armYaw: -58, reach: 0.13, gripY: 0.53, bladeYaw: -150, bladePitch: 32, headYaw: 20 })],
  },
  wand: {
    calm: WAND_CALM,
    guard: WAND_GUARD,
    run: { ...WAND_CALM, lean: 15, headPitch: -9, armYaw: 72, reach: 0.2, gripY: 0.53, bladeYaw: 8, bladePitch: -16, offX: -0.14, offY: 0.04, offZ: 0.07 },
    // Planta el bastón entre los dos, con la palma detrás de la piedra.
    parry: [
      magic(0.28, "out", { hipZ: 0.02, hipY: -0.05, lean: 5, twist: 0, armYaw: 8, reach: 0.28, gripY: 0.53, bladeYaw: 0, bladePitch: -86, headYaw: 0, offX: -0.03, offY: 0.17, offZ: 0.21 }),
      magic(1, "linear", { hipZ: 0.03, hipY: -0.055, lean: 8, twist: 0, armYaw: 7, reach: 0.31, gripY: 0.54, bladeYaw: 0, bladePitch: -84, headYaw: 0, offX: -0.03, offY: 0.18, offZ: 0.235 }),
      magic(1.45, "smooth", { hipZ: 0.03, hipY: -0.07, lean: 18, twist: 10, armYaw: 30, reach: 0.27, gripY: 0.46, bladeYaw: 10, bladePitch: -20, headYaw: -6, offX: -0.16, offY: -0.02, offZ: 0.14 }),
      magic(2, "smooth", {}),
    ],
    // El choque de energía le abre los brazos.
    deflect: [
      magic(0.2, "out", { hipZ: -0.04, hipY: -0.04, lean: -9, twist: 14, armYaw: 66, reach: 0.32, gripY: 0.78, bladeYaw: 44, bladePitch: -48, headYaw: -10, headPitch: 4, offX: -0.29, offY: 0.2, offZ: 0.12, footRZ: -0.18 }),
      magic(1, "smooth", { hipZ: -0.02, hipY: -0.04, lean: 0, twist: 20, armYaw: 60, reach: 0.27, gripY: 0.68, bladeYaw: 20, bladePitch: -44, headYaw: -16, offX: -0.2, offY: 0.14, offZ: 0.16, footRZ: -0.16 }),
    ],
    draw: [magic(0.4, "out", { lean: 8, twist: 24, armYaw: 116, reach: 0.15, gripY: 0.5, bladeYaw: 168, bladePitch: 38, headYaw: -18 })],
  },
};

// --- Lo que se hace igual con cualquier arma, adaptado a su guardia -------------------------------

/** Encaja el golpe y se recompone; `side` es hacia dónde lo tuerce, -1 o 1. */
export const createStagger = (stance: Pose, side: 1 | -1): readonly ClipKey[] => {
  const key = createKeyBuilder({ ...stance, twoHanded: 0 });
  return [
    key(0.24, "out", { hipZ: -0.06, hipY: -0.05, lean: -17, twist: 26 * side, tilt: 7 * side, headPitch: -16, headYaw: 12 * side, armYaw: 82, reach: 0.27, gripY: 0.55, bladeYaw: 58, bladePitch: 12, offX: -0.25, offY: 0.13, offZ: 0.07, footLZ: 0.05, footRZ: -0.22 }),
    key(1, "smooth", { hipZ: -0.03, hipY: -0.07, lean: 9, twist: 14 * side, headPitch: 2, headYaw: -4 * side, armYaw: 66, reach: 0.23, gripY: 0.5, bladeYaw: 34, bladePitch: 14, offX: -0.18, offY: 0.04, offZ: 0.12, footLZ: 0.06, footRZ: -0.18 }),
  ];
};

/** La mano izquierda toma el frasco del cinturón, bebe de un trago y lo guarda. */
export const createDrink = (stance: Pose): StrikeClip => {
  const key = createKeyBuilder({ ...stance, twoHanded: 0, twist: -8, headYaw: 6, lean: 4 });
  return {
    recoverFrom: 0.55,
    keys: [
      key(0.24, "smooth", { offX: -0.1, offY: -0.045, offZ: 0.05, headPitch: 10 }),
      key(0.62, "smooth", { offX: -0.015, offY: 0.24, offZ: 0.15, headPitch: -6, lean: 0 }),
      key(0.92, "smooth", { offX: 0.012, offY: 0.292, offZ: 0.135, headPitch: -24, lean: -8 }),
      key(2, "linear", { offX: 0.012, offY: 0.295, offZ: 0.13, headPitch: -27, lean: -9 }),
      key(2.5, "smooth", { offX: -0.11, offY: 0.02, offZ: 0.08, headPitch: 2, lean: 3 }),
    ],
  };
};

/** Zambullida, ovillo y salida en cuclillas; el giro lo pone el animador. */
export const createRoll = (stance: Pose): readonly ClipKey[] => {
  // El arma cruzada gira sobre sí misma, sin rozar el suelo.
  const key = createKeyBuilder({ ...stance, twoHanded: 0, twist: 0, tilt: 0, headYaw: 0, bladeYaw: 86, bladePitch: 0 });
  const ball = { hipY: -0.27, hipZ: -0.11, lean: 104, headPitch: 34, armYaw: 32, reach: 0.17, gripY: 0.16, offX: -0.07, offY: 0.14, offZ: 0.1, footLX: -0.05, footLZ: -0.02, footLY: 0.02, footRX: 0.05, footRZ: 0.02, footRY: 0.02 };
  return [
    key(0.16, "out", { hipY: -0.18, hipZ: -0.02, lean: 62, headPitch: 20, armYaw: 30, reach: 0.24, gripY: 0.28, offX: -0.1, offY: 0.16, offZ: 0.18, footLZ: 0.05, footRZ: -0.12 }),
    key(0.34, "smooth", ball),
    key(0.7, "linear", ball),
    key(0.88, "smooth", { hipY: -0.22, hipZ: -0.02, lean: 42, headPitch: -10, armYaw: 46, reach: 0.23, gripY: 0.34, bladeYaw: 60, bladePitch: 6, offX: -0.15, offY: 0.04, offZ: 0.16, footLZ: 0.12, footRZ: -0.12 }),
    key(1, "smooth", { hipY: -0.13, lean: 28, headPitch: -8, armYaw: 52, reach: 0.22, gripY: 0.42, bladeYaw: 40, bladePitch: 8, offX: -0.15, offY: 0, offZ: 0.12, footLZ: 0.1, footRZ: -0.12 }),
  ];
};

export const createBackstep = (stance: Pose): readonly ClipKey[] => {
  const key = createKeyBuilder(stance);
  return [
    key(0.16, "out", { hipY: -0.09, lean: stance.lean + 8, footLZ: 0.16, footRZ: 0.02 }),
    key(0.45, "out", { hipY: 0.02, lean: stance.lean + 3, footLZ: 0.13, footLY: 0.07, footRZ: -0.07, footRY: 0.09 }),
    key(0.8, "in", { hipY: -0.1, lean: stance.lean + 9, footLZ: 0.14, footRZ: -0.17 }),
    key(1, "smooth", { hipY: -0.07, lean: stance.lean + 5, footLZ: 0.13, footRZ: -0.15 }),
  ];
};

/** Momento de la caída en que suelta el arma. */
export const DEATH_DROP_AT = 0.4;

/** Se le doblan las rodillas y cae de bruces. */
export const createDeath = (stance: Pose): readonly ClipKey[] => {
  const key = createKeyBuilder({ ...stance, twoHanded: 0, twist: 0, headYaw: 0, footLX: -0.06, footRX: 0.065 });
  const knees = { hipY: -0.262, hipZ: -0.03, footLZ: -0.2, footRZ: -0.22 };
  return [
    key(0.14, "out", { hipZ: -0.05, hipY: -0.05, lean: -15, headPitch: -20, armYaw: 80, reach: 0.25, gripY: 0.5, bladeYaw: 64, bladePitch: 24, offX: -0.21, offY: 0.06, offZ: 0.1, footLZ: 0.05, footRZ: -0.16 }),
    key(0.4, "in", { ...knees, lean: 12, headPitch: 22, armYaw: 84, reach: 0.21, gripY: 0.27, bladeYaw: 70, bladePitch: 10, offX: -0.15, offY: -0.1, offZ: 0.05 }),
    key(0.6, "linear", { ...knees, lean: 22, tilt: 5, headPitch: 30, armYaw: 84, reach: 0.21, gripY: 0.24, bladeYaw: 70, bladePitch: 10, offX: -0.15, offY: -0.1, offZ: 0.06 }),
    key(0.88, "in", { hipY: -0.445, hipZ: 0.02, lean: 84, tilt: 3, headPitch: 28, headYaw: 30, armYaw: 40, reach: 0.4, gripY: 0.035, offX: -0.17, offY: 0.24, offZ: 0.03, footLZ: -0.41, footLX: -0.08, footRZ: -0.44, footRX: 0.07 }),
    key(1, "out", { hipY: -0.452, hipZ: 0.02, lean: 87, tilt: 3, headPitch: 32, headYaw: 34, armYaw: 40, reach: 0.4, gripY: 0.03, offX: -0.17, offY: 0.24, offZ: 0.04, footLZ: -0.41, footLX: -0.08, footRZ: -0.44, footRX: 0.07 }),
  ];
};

/** Se sienta junto al fuego con el arma sobre las piernas. */
export const createRest = (stance: Pose): readonly ClipKey[] => {
  const key = createKeyBuilder({ ...stance, twoHanded: 0, twist: 0 });
  return [
    key(0.45, "smooth", { hipY: -0.22, hipZ: -0.05, lean: 34, headPitch: 6, armYaw: 60, reach: 0.22, gripY: 0.34, bladeYaw: -20, bladePitch: 6, offX: -0.15, offY: 0, offZ: 0.14, footLZ: 0.1, footRZ: 0.02 }),
    key(1, "smooth", { hipY: -0.405, hipZ: -0.12, lean: 17, twist: 4, headPitch: 9, headYaw: -6, armYaw: 40, reach: 0.2, gripY: 0.23, bladeYaw: -74, bladePitch: -2, bladeRoll: 0, offX: -0.1, offY: 0.02, offZ: 0.17, footLX: -0.1, footLZ: 0.14, footRX: 0.1, footRZ: 0.17 }),
  ];
};

export const createFall = (stance: Pose): readonly ClipKey[] => [
  createKeyBuilder(stance)(1, "out", { hipY: 0.01, lean: 10, twoHanded: 0, twist: 8, armYaw: 86, reach: 0.27, gripY: 0.68, bladeYaw: 70, bladePitch: -12, offX: -0.28, offY: 0.21, offZ: 0.05, footLZ: 0.1, footLY: 0.09, footRZ: -0.13, footRY: 0.15 }),
];

export const createLanding = (stance: Pose): readonly ClipKey[] => {
  const key = createKeyBuilder(stance);
  return [
    key(0.35, "out", { hipY: -0.19, lean: 34, headPitch: -10, footLZ: 0.1, footRZ: -0.12 }),
    key(1, "smooth", { hipY: -0.05, lean: stance.lean + 5, footLZ: 0.08, footRZ: -0.1 }),
  ];
};

/** Por identificador del ataque. Con varias opciones, se alternan al encadenar. */
export const ATTACK_CLIPS: Readonly<Record<string, readonly StrikeClip[]>> = {
  greatsword_light: [GREATSWORD_LIGHT, GREATSWORD_BACKHAND],
  greatsword_dash: [GREATSWORD_LIGHT],
  greatsword_heavy: [GREATSWORD_HEAVY],
  greatsword_ultimate: [GREATSWORD_ULTIMATE],
  rapier_thrust: [RAPIER_THRUST],
  rapier_cut: [RAPIER_CUT],
  rapier_finisher: [RAPIER_FINISHER],
  rapier_dash: [RAPIER_LUNGE],
  rapier_lunge: [RAPIER_LUNGE],
  rapier_ultimate: [createKatanaDance()],
  spell_projectile: [WAND_PROJECTILE, WAND_PROJECTILE_BACK],
  spell_fire: [WAND_FIRE],
  spell_electricity: [WAND_LIGHTNING],
  spell_heal: [WAND_HEAL],
  wand_ultimate: [createWandStorm()],
};
