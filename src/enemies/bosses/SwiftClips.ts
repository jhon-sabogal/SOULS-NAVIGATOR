import { type ClipKey, createKeyBuilder, type Pose, type StrikeClip } from "@/characters/Pose";

/**
 * Posturas y golpes del Caballero Veloz. Prepara con la espada en alto, a la vista, pero golpea hacia abajo:
 * quien tiene delante no le llega a la cintura.
 */

/** Guardia de la primera fase: agazapado, con la espada baja y la punta hacia el jugador. */
export const STANCE: Pose = {
  hipX: 0, hipY: -0.05, hipZ: 0,
  lean: 20, twist: 24, tilt: 0, headPitch: -8, headYaw: -14,
  armYaw: 62, reach: 0.21, gripY: 0.47,
  bladeYaw: 8, bladePitch: 12, bladeRoll: 0,
  twoHanded: 0, offX: -0.2, offY: 0.08, offZ: 0.13,
  footLX: -0.08, footLZ: 0.13, footLY: 0, footRX: 0.1, footRZ: -0.15, footRY: 0,
  spin: 0,
};

/** Guardia de la segunda: más baja, con la hoja alta junto al yelmo, lista para clavar. */
export const FIERCE_STANCE: Pose = {
  ...STANCE,
  hipY: -0.1, lean: 26, twist: 42, headYaw: -28, headPitch: -14,
  armYaw: 78, reach: 0.2, gripY: 0.76, bladeYaw: 2, bladePitch: 6,
  offX: -0.13, offY: 0.13, offZ: 0.22,
  footLZ: 0.19, footRZ: -0.2,
};

const key = createKeyBuilder(STANCE);

/** Corte de derecha a izquierda. */
export const CUT_LEFT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.62, "smooth", { hipZ: -0.03, hipY: -0.07, twist: 62, lean: 10, armYaw: 108, reach: 0.27, gripY: 0.63, bladeYaw: 150, bladePitch: -10, bladeRoll: 90, headYaw: -44 }),
    key(0.86, "linear", { hipZ: -0.035, hipY: -0.075, twist: 67, lean: 9, armYaw: 113, reach: 0.27, gripY: 0.635, bladeYaw: 160, bladePitch: -12, bladeRoll: 90, headYaw: -48 }),
    key(1, "in", { hipZ: 0.05, hipY: -0.13, twist: 6, lean: 32, armYaw: 34, reach: 0.33, gripY: 0.47, bladeYaw: 26, bladePitch: 19, bladeRoll: 90, footLZ: 0.2, headYaw: -6 }),
    key(1.6, "linear", { hipZ: 0.06, hipY: -0.13, twist: -44, lean: 32, armYaw: -46, reach: 0.3, gripY: 0.45, bladeYaw: -92, bladePitch: 21, bladeRoll: 90, footLZ: 0.2, headYaw: 30 }),
    key(2.2, "out", { hipZ: 0.05, hipY: -0.11, twist: -54, lean: 27, armYaw: -60, reach: 0.27, gripY: 0.46, bladeYaw: -124, bladePitch: 18, bladeRoll: 90, footLZ: 0.2, headYaw: 40 }),
  ],
};

/** Corte de izquierda a derecha, con el brazo cruzado por delante. */
export const CUT_RIGHT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.6, "smooth", { hipZ: -0.01, hipY: -0.08, twist: -58, lean: 14, armYaw: -58, reach: 0.24, gripY: 0.66, bladeYaw: -142, bladePitch: -12, bladeRoll: 90, footLZ: 0.2, headYaw: 44 }),
    key(0.84, "linear", { hipZ: -0.01, hipY: -0.085, twist: -62, lean: 14, armYaw: -62, reach: 0.24, gripY: 0.665, bladeYaw: -150, bladePitch: -13, bladeRoll: 90, footLZ: 0.2, headYaw: 47 }),
    key(1, "in", { hipZ: 0.05, hipY: -0.13, twist: -4, lean: 32, armYaw: 4, reach: 0.34, gripY: 0.48, bladeYaw: -20, bladePitch: 19, bladeRoll: 90, footRZ: 0.05, headYaw: 4 }),
    key(1.6, "linear", { hipZ: 0.05, hipY: -0.13, twist: 44, lean: 30, armYaw: 76, reach: 0.33, gripY: 0.46, bladeYaw: 92, bladePitch: 21, bladeRoll: 90, footRZ: 0.05, headYaw: -30 }),
    key(2.2, "out", { hipZ: 0.04, hipY: -0.1, twist: 54, lean: 25, armYaw: 92, reach: 0.31, gripY: 0.47, bladeYaw: 122, bladePitch: 18, bladeRoll: 90, footRZ: 0.05, headYaw: -40 }),
  ],
};

/** Diagonal descendente desde el hombro derecho. */
export const DIAGONAL_LEFT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.62, "smooth", { hipZ: -0.02, hipY: -0.03, twist: 44, lean: 4, armYaw: 78, reach: 0.17, gripY: 0.94, bladeYaw: 125, bladePitch: -58, bladeRoll: 45, headYaw: -30 }),
    key(0.86, "linear", { hipZ: -0.025, hipY: -0.03, twist: 48, lean: 2, armYaw: 82, reach: 0.17, gripY: 0.95, bladeYaw: 132, bladePitch: -60, bladeRoll: 45, headYaw: -33 }),
    key(1, "in", { hipZ: 0.06, hipY: -0.11, twist: 2, lean: 30, armYaw: 22, reach: 0.34, gripY: 0.58, bladeYaw: 16, bladePitch: 10, bladeRoll: 45, footLZ: 0.22, headYaw: 0 }),
    key(1.6, "linear", { hipZ: 0.07, hipY: -0.1, twist: -36, lean: 34, armYaw: -34, reach: 0.31, gripY: 0.42, bladeYaw: -48, bladePitch: 32, bladeRoll: 45, footLZ: 0.22, headYaw: 24 }),
    key(2.2, "out", { hipZ: 0.06, hipY: -0.1, twist: -44, lean: 28, armYaw: -46, reach: 0.27, gripY: 0.4, bladeYaw: -78, bladePitch: 36, bladeRoll: 45, footLZ: 0.22, headYaw: 30 }),
  ],
};

/** Diagonal descendente desde el hombro izquierdo. */
export const DIAGONAL_RIGHT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.6, "smooth", { hipZ: 0, hipY: -0.03, twist: -46, lean: 6, armYaw: -40, reach: 0.17, gripY: 0.9, bladeYaw: -128, bladePitch: -56, bladeRoll: -45, footLZ: 0.2, headYaw: 34 }),
    key(0.84, "linear", { hipZ: 0, hipY: -0.03, twist: -50, lean: 5, armYaw: -44, reach: 0.17, gripY: 0.91, bladeYaw: -134, bladePitch: -58, bladeRoll: -45, footLZ: 0.2, headYaw: 37 }),
    key(1, "in", { hipZ: 0.06, hipY: -0.11, twist: 0, lean: 30, armYaw: 6, reach: 0.34, gripY: 0.58, bladeYaw: -14, bladePitch: 10, bladeRoll: -45, footRZ: 0.08, headYaw: 0 }),
    key(1.6, "linear", { hipZ: 0.06, hipY: -0.1, twist: 38, lean: 32, armYaw: 62, reach: 0.32, gripY: 0.43, bladeYaw: 56, bladePitch: 31, bladeRoll: -45, footRZ: 0.08, headYaw: -26 }),
    key(2.2, "out", { hipZ: 0.05, hipY: -0.1, twist: 46, lean: 26, armYaw: 78, reach: 0.29, gripY: 0.42, bladeYaw: 84, bladePitch: 34, bladeRoll: -45, footRZ: 0.08, headYaw: -32 }),
  ],
};

/** Descendente vertical, para cerrar combinaciones. */
export const CHOP: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.6, "smooth", { hipZ: -0.02, hipY: -0.01, twist: 14, lean: -10, armYaw: 24, reach: 0.11, gripY: 1.02, bladeYaw: 4, bladePitch: -128, twoHanded: 1, headPitch: 6, headYaw: -10 }),
    key(0.84, "linear", { hipZ: -0.03, hipY: 0, twist: 14, lean: -13, armYaw: 24, reach: 0.1, gripY: 1.03, bladeYaw: 4, bladePitch: -136, twoHanded: 1, headPitch: 8, headYaw: -10 }),
    key(1, "in", { hipZ: 0.07, hipY: -0.1, twist: 0, lean: 36, armYaw: 8, reach: 0.34, gripY: 0.56, bladeYaw: 0, bladePitch: 14, twoHanded: 1, footLZ: 0.24, headPitch: -16, headYaw: 0 }),
    key(1.5, "linear", { hipZ: 0.08, hipY: -0.13, twist: -4, lean: 38, armYaw: 6, reach: 0.32, gripY: 0.4, bladeYaw: 0, bladePitch: 28, twoHanded: 1, footLZ: 0.24, headPitch: -20, headYaw: 0 }),
  ],
};

export const THRUST: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipZ: -0.05, hipY: -0.09, twist: 62, lean: 12, armYaw: 128, reach: 0.17, gripY: 0.6, bladeYaw: 2, bladePitch: 10, headYaw: -48, offX: -0.1, offY: 0.16, offZ: 0.26, footRZ: -0.2 }),
    key(0.86, "linear", { hipZ: -0.06, hipY: -0.1, twist: 67, lean: 11, armYaw: 134, reach: 0.18, gripY: 0.6, bladeYaw: 1, bladePitch: 12, headYaw: -52, offX: -0.1, offY: 0.16, offZ: 0.27, footRZ: -0.21 }),
    key(1, "in", { hipZ: 0.1, hipY: -0.19, twist: -20, lean: 46, armYaw: 10, reach: 0.38, gripY: 0.36, bladeYaw: 0, bladePitch: 16, headYaw: 14, offX: -0.24, offY: 0.1, offZ: -0.12, footLZ: 0.32, footRZ: -0.28 }),
    key(2.2, "out", { hipZ: 0.11, hipY: -0.2, twist: -24, lean: 48, armYaw: 8, reach: 0.39, gripY: 0.34, bladeYaw: 0, bladePitch: 16, headYaw: 17, offX: -0.24, offY: 0.1, offZ: -0.14, footLZ: 0.32, footRZ: -0.28 }),
  ],
};

/** Flexiona las piernas, vuela con la espada en alto y golpea al caer. */
export const LEAP: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.3, "smooth", { hipY: -0.2, lean: 34, twist: 20, armYaw: 80, reach: 0.24, gripY: 0.42, bladeYaw: 60, bladePitch: 24, headPitch: -22, footLZ: 0.1, footRZ: -0.12 }),
    key(0.46, "linear", { hipY: -0.22, lean: 37, twist: 22, armYaw: 84, reach: 0.24, gripY: 0.4, bladeYaw: 62, bladePitch: 26, headPitch: -25, footLZ: 0.1, footRZ: -0.12 }),
    key(0.68, "out", { hipY: 0, lean: -12, twist: 10, armYaw: 26, reach: 0.12, gripY: 1.04, bladeYaw: 3, bladePitch: -130, twoHanded: 1, footLZ: 0.12, footLY: 0.12, footRZ: -0.2, footRY: 0.07 }),
    key(0.84, "linear", { hipY: 0, lean: -10, twist: 8, armYaw: 24, reach: 0.12, gripY: 1.04, bladeYaw: 3, bladePitch: -128, twoHanded: 1, footLZ: 0.16, footLY: 0.1, footRZ: -0.18, footRY: 0.09 }),
    key(1, "in", { hipY: -0.17, hipZ: 0.05, lean: 36, twist: 0, armYaw: 8, reach: 0.34, gripY: 0.5, bladeYaw: 0, bladePitch: 18, twoHanded: 1, footLZ: 0.24, footRZ: -0.16, headPitch: -18 }),
    key(1.5, "linear", { hipY: -0.21, hipZ: 0.06, lean: 42, twist: -4, armYaw: 6, reach: 0.31, gripY: 0.36, bladeYaw: 0, bladePitch: 26, twoHanded: 1, footLZ: 0.24, footRZ: -0.16, headPitch: -22 }),
  ],
};

/** Giro completo con el brazo extendido; se encadenan varios seguidos. */
export const createSpin = (from: number, isFirst: boolean): StrikeClip => ({
  recoverFrom: 0.4,
  keys: [
    ...(isFirst
      ? [
          key(0.6, "smooth", { hipY: -0.12, twist: 70, lean: 14, armYaw: 112, reach: 0.28, gripY: 0.56, bladeYaw: 140, bladePitch: 2, bladeRoll: 90, headYaw: -50 }),
          key(0.8, "linear", { hipY: -0.13, twist: 74, lean: 14, armYaw: 116, reach: 0.28, gripY: 0.56, bladeYaw: 146, bladePitch: 2, bladeRoll: 90, headYaw: -52 }),
        ]
      : []),
    key(1, isFirst ? "in" : "linear", { spin: from - 120, hipY: -0.15, twist: 20, lean: 20, armYaw: 78, reach: 0.35, gripY: 0.45, bladeYaw: 88, bladePitch: 17, bladeRoll: 90, headYaw: -10, offX: -0.28, offY: 0.16, offZ: 0 }),
    key(2, "linear", { spin: from - 360, hipY: -0.15, twist: 16, lean: 18, armYaw: 80, reach: 0.35, gripY: 0.45, bladeYaw: 90, bladePitch: 17, bladeRoll: 90, headYaw: -8, offX: -0.28, offY: 0.16, offZ: 0 }),
  ],
});

/** Alza la espada mientras se carga, la lleva atrás y sale disparado. */
export const PIERCE: StrikeClip = {
  recoverFrom: 0.72,
  keys: [
    key(0.22, "smooth", { hipY: 0, lean: -4, twist: 8, armYaw: 22, reach: 0.17, gripY: 0.98, bladeYaw: 0, bladePitch: -88, headPitch: -20, headYaw: -4, offX: -0.26, offY: 0.02, offZ: 0.02 }),
    key(0.6, "linear", { hipY: 0.005, lean: -6, twist: 8, armYaw: 22, reach: 0.17, gripY: 1.0, bladeYaw: 0, bladePitch: -90, headPitch: -22, headYaw: -4, offX: -0.28, offY: 0.02, offZ: 0.0 }),
    key(0.78, "smooth", { hipY: -0.17, hipZ: -0.06, lean: 24, twist: 66, armYaw: 130, reach: 0.19, gripY: 0.56, bladeYaw: 1, bladePitch: 8, headYaw: -50, headPitch: -12, offX: -0.08, offY: 0.14, offZ: 0.28, footLZ: 0.2, footRZ: -0.24 }),
    key(0.97, "linear", { hipY: -0.19, hipZ: -0.07, lean: 26, twist: 70, armYaw: 134, reach: 0.2, gripY: 0.55, bladeYaw: 0, bladePitch: 9, headYaw: -53, headPitch: -14, offX: -0.08, offY: 0.14, offZ: 0.29, footLZ: 0.2, footRZ: -0.25 }),
    key(1.05, "in", { hipY: -0.19, hipZ: 0.12, lean: 50, twist: -22, armYaw: 9, reach: 0.4, gripY: 0.35, bladeYaw: 0, bladePitch: 13, headYaw: 16, headPitch: -28, offX: -0.26, offY: 0.08, offZ: -0.2, footLZ: 0.3, footRZ: -0.36, footRY: 0.05 }),
    key(2, "linear", { hipY: -0.2, hipZ: 0.12, lean: 50, twist: -24, armYaw: 8, reach: 0.4, gripY: 0.34, bladeYaw: 0, bladePitch: 14, headYaw: 17, headPitch: -28, offX: -0.26, offY: 0.08, offZ: -0.2, footLZ: 0.32, footRZ: -0.34 }),
    // Se queda clavado, recuperando el aliento.
    key(2.25, "out", { hipY: -0.2, hipZ: 0.05, lean: 50, twist: 4, armYaw: 20, reach: 0.3, gripY: 0.34, bladeYaw: 6, bladePitch: 24, headYaw: 0, headPitch: 14, offX: -0.18, offY: -0.02, offZ: 0.16, footLZ: 0.28, footRZ: -0.24 }),
  ],
};

/** Tajo ascendente: la hoja roza el suelo y acaba por encima del yelmo. */
export const UPPERCUT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.6, "smooth", { hipZ: -0.02, hipY: -0.17, twist: 52, lean: 30, armYaw: 116, reach: 0.27, gripY: 0.36, bladeYaw: 150, bladePitch: 22, headYaw: -40, headPitch: -20, footLZ: 0.2 }),
    key(0.86, "linear", { hipZ: -0.02, hipY: -0.19, twist: 56, lean: 32, armYaw: 120, reach: 0.27, gripY: 0.34, bladeYaw: 156, bladePitch: 24, headYaw: -42, headPitch: -22, footLZ: 0.2 }),
    key(1, "in", { hipZ: 0.05, hipY: -0.1, twist: 10, lean: 14, armYaw: 26, reach: 0.34, gripY: 0.5, bladeYaw: 14, bladePitch: 14, footLZ: 0.23, headYaw: 0 }),
    key(1.6, "linear", { hipZ: 0.06, hipY: 0.01, twist: -20, lean: -8, armYaw: -6, reach: 0.3, gripY: 0.9, bladeYaw: -6, bladePitch: -62, footLZ: 0.23, headPitch: -4 }),
    key(2.2, "out", { hipZ: 0.05, hipY: 0.02, twist: -28, lean: -12, armYaw: -14, reach: 0.2, gripY: 1.02, bladeYaw: -12, bladePitch: -112, footLZ: 0.23, headPitch: 2 }),
  ],
};

/** El segundo tajo ascendente, de izquierda a derecha. */
export const UPPERCUT_RIGHT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.6, "smooth", { hipZ: 0, hipY: -0.17, twist: -50, lean: 30, armYaw: -50, reach: 0.25, gripY: 0.37, bladeYaw: -148, bladePitch: 22, headYaw: 38, headPitch: -20, footLZ: 0.2 }),
    key(0.86, "linear", { hipZ: 0, hipY: -0.19, twist: -54, lean: 32, armYaw: -54, reach: 0.25, gripY: 0.35, bladeYaw: -155, bladePitch: 24, headYaw: 41, headPitch: -22, footLZ: 0.2 }),
    key(1, "in", { hipZ: 0.05, hipY: -0.1, twist: -8, lean: 14, armYaw: 8, reach: 0.34, gripY: 0.5, bladeYaw: -14, bladePitch: 14, footRZ: 0.07, headYaw: 0 }),
    key(1.6, "linear", { hipZ: 0.06, hipY: 0.01, twist: 26, lean: -8, armYaw: 46, reach: 0.3, gripY: 0.9, bladeYaw: 18, bladePitch: -62, footRZ: 0.07, headPitch: -4 }),
    key(2.2, "out", { hipZ: 0.05, hipY: 0.02, twist: 34, lean: -12, armYaw: 58, reach: 0.2, gripY: 1.02, bladeYaw: 26, bladePitch: -112, footRZ: 0.07, headPitch: 2 }),
  ],
};

/** Con la hoja aún clavada la hunde de golpe, y el suelo responde a su alrededor. */
export const AFTERSHOCK: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.5, "smooth", { hipY: -0.2, hipZ: 0.05, lean: 30, twist: 0, armYaw: 6, reach: 0.27, gripY: 0.56, bladeYaw: 0, bladePitch: 74, twoHanded: 1, headPitch: -20, headYaw: 0, footLZ: 0.22, footRZ: -0.2 }),
    key(0.86, "linear", { hipY: -0.17, hipZ: 0.04, lean: 22, twist: 0, armYaw: 6, reach: 0.27, gripY: 0.64, bladeYaw: 0, bladePitch: 78, twoHanded: 1, headPitch: -16, headYaw: 0, footLZ: 0.22, footRZ: -0.2 }),
    key(1, "in", { hipY: -0.28, hipZ: 0.05, lean: 46, twist: 0, armYaw: 6, reach: 0.28, gripY: 0.36, bladeYaw: 0, bladePitch: 82, twoHanded: 1, headPitch: -30, headYaw: 0, footLZ: 0.24, footRZ: -0.24 }),
    key(2.3, "linear", { hipY: -0.285, hipZ: 0.05, lean: 48, twist: 0, armYaw: 6, reach: 0.28, gripY: 0.35, bladeYaw: 0, bladePitch: 82, twoHanded: 1, headPitch: -26, headYaw: 0, footLZ: 0.24, footRZ: -0.24 }),
  ],
};

// Al lanzar, la espada queda baja y a un lado: lo que amenaza es la mano izquierda.
const toss = (at: number, ease: ClipKey["ease"], changes: Partial<Pose>): ClipKey =>
  key(at, ease, { armYaw: 96, reach: 0.27, gripY: 0.44, bladeYaw: 128, bladePitch: 26, ...changes });

/** Dos cuchillas seguidas con la mano libre: una de revés y otra al volver el brazo. */
export const DOUBLE_THROW: StrikeClip = {
  recoverFrom: 0.3,
  keys: [
    toss(0.6, "smooth", { hipY: -0.06, twist: 44, lean: 8, headYaw: -38, offX: 0.1, offY: 0.24, offZ: 0.12, footLZ: 0.16 }),
    toss(0.88, "linear", { hipY: -0.07, twist: 50, lean: 6, headYaw: -43, offX: 0.13, offY: 0.25, offZ: 0.1, footLZ: 0.16 }),
    toss(1, "in", { hipY: -0.06, twist: -4, lean: 20, headYaw: 4, offX: -0.16, offY: 0.22, offZ: 0.42, footLZ: 0.2 }),
    toss(1.2, "out", { hipY: -0.06, twist: -26, lean: 18, headYaw: 22, offX: -0.42, offY: 0.16, offZ: 0.2, footLZ: 0.2 }),
    toss(1.4, "smooth", { hipY: -0.05, twist: 20, lean: 8, headYaw: -18, offX: -0.18, offY: 0.42, offZ: -0.04, footLZ: 0.2 }),
    toss(1.52, "in", { hipY: -0.07, twist: -10, lean: 24, headYaw: 8, offX: -0.14, offY: 0.2, offZ: 0.43, footLZ: 0.2 }),
    toss(2, "out", { hipY: -0.08, twist: -30, lean: 26, headYaw: 26, offX: -0.24, offY: -0.02, offZ: 0.3, footLZ: 0.2 }),
  ],
};

/** El mismo lanzamiento mientras salta hacia atrás, con las piernas recogidas. */
export const LEAPING_THROW: StrikeClip = {
  recoverFrom: 0.4,
  keys: [
    toss(0.32, "smooth", { hipY: -0.2, lean: 30, twist: 30, headYaw: -26, headPitch: -20, offX: 0.04, offY: 0.14, offZ: 0.18, footLZ: 0.12, footRZ: -0.1 }),
    toss(0.8, "out", { hipY: 0.01, lean: -10, twist: 48, headYaw: -42, offX: 0.12, offY: 0.27, offZ: 0.1, footLZ: 0.2, footLY: 0.16, footRZ: 0.02, footRY: 0.22 }),
    toss(1, "in", { hipY: 0, lean: 8, twist: -4, headYaw: 4, offX: -0.16, offY: 0.22, offZ: 0.42, footLZ: 0.18, footLY: 0.17, footRZ: -0.06, footRY: 0.24 }),
    toss(1.2, "out", { hipY: 0, lean: 6, twist: -26, headYaw: 22, offX: -0.42, offY: 0.16, offZ: 0.2, footLZ: 0.18, footLY: 0.15, footRZ: -0.1, footRY: 0.22 }),
    toss(1.4, "smooth", { hipY: 0, lean: 2, twist: 20, headYaw: -18, offX: -0.18, offY: 0.42, offZ: -0.04, footLZ: 0.16, footLY: 0.09, footRZ: -0.14, footRY: 0.14 }),
    toss(1.52, "in", { hipY: -0.03, lean: 20, twist: -10, headYaw: 8, offX: -0.14, offY: 0.2, offZ: 0.43, footLZ: 0.16, footLY: 0.05, footRZ: -0.18, footRY: 0.08 }),
    toss(1.7, "in", { hipY: -0.2, lean: 34, twist: -22, headYaw: 18, headPitch: -20, offX: -0.24, offY: 0, offZ: 0.3, footLZ: 0.2, footRZ: -0.24 }),
    toss(2.4, "out", { hipY: -0.16, lean: 30, twist: -10, headYaw: 8, headPitch: -16, offX: -0.24, offY: 0, offZ: 0.26, footLZ: 0.2, footRZ: -0.22 }),
  ],
};

/** Un solo gesto amplio, de derecha a izquierda, que suelta el abanico entero. */
export const FAN_THROW: StrikeClip = {
  recoverFrom: 0.35,
  keys: [
    toss(0.55, "smooth", { hipY: -0.11, twist: 58, lean: 22, headYaw: -48, headPitch: -12, offX: 0.17, offY: 0.1, offZ: 0.05, footLZ: 0.18 }),
    toss(0.88, "linear", { hipY: -0.13, twist: 66, lean: 24, headYaw: -54, headPitch: -14, offX: 0.19, offY: 0.1, offZ: 0.02, footLZ: 0.18 }),
    toss(1, "in", { hipY: -0.07, twist: 4, lean: 16, headYaw: -2, offX: -0.12, offY: 0.22, offZ: 0.44, footLZ: 0.24 }),
    toss(1.8, "out", { hipY: -0.06, twist: -44, lean: 12, headYaw: 38, offX: -0.5, offY: 0.24, offZ: 0.08, footLZ: 0.24 }),
    toss(2.4, "linear", { hipY: -0.06, twist: -48, lean: 13, headYaw: 40, offX: -0.5, offY: 0.21, offZ: 0.04, footLZ: 0.24 }),
  ],
};

/** Recoge la sombra contra el pecho y abre los brazos: las cuchillas se alzan sobre él. */
export const SUMMON: StrikeClip = {
  recoverFrom: 0.35,
  keys: [
    key(0.5, "smooth", { hipY: -0.13, lean: 34, twist: 6, headPitch: 22, headYaw: 0, armYaw: 40, reach: 0.2, gripY: 0.44, bladeYaw: 20, bladePitch: 34, offX: -0.02, offY: 0.08, offZ: 0.2 }),
    key(0.8, "linear", { hipY: -0.15, lean: 37, twist: 6, headPitch: 26, headYaw: 0, armYaw: 40, reach: 0.19, gripY: 0.42, bladeYaw: 20, bladePitch: 36, offX: 0, offY: 0.07, offZ: 0.19 }),
    key(1, "in", { hipY: 0.005, lean: -14, twist: 4, headPitch: -20, headYaw: 0, armYaw: 82, reach: 0.34, gripY: 0.72, bladeYaw: 72, bladePitch: -38, offX: -0.42, offY: 0.28, offZ: 0.02 }),
    key(2.2, "linear", { hipY: 0, lean: -16, twist: 4, headPitch: -22, headYaw: 0, armYaw: 84, reach: 0.34, gripY: 0.74, bladeYaw: 74, bladePitch: -42, offX: -0.43, offY: 0.3, offZ: 0.02 }),
  ],
};

// En las patadas la espada queda recogida a un lado, para que no parezca que va a cortar.
const kick = (at: number, ease: ClipKey["ease"], changes: Partial<Pose>): ClipKey =>
  key(at, ease, { armYaw: 118, reach: 0.25, gripY: 0.62, bladeYaw: 165, bladePitch: 34, offX: -0.22, offY: 0.17, offZ: 0.16, footLX: 0, footLZ: 0, ...changes });

/** Patada circular a la altura del pecho. */
export const ROUNDHOUSE: StrikeClip = {
  recoverFrom: 0.35,
  keys: [
    kick(0.55, "smooth", { spin: 78, hipY: -0.05, lean: -4, tilt: -10, headYaw: -58, footRX: 0.12, footRZ: 0.06, footRY: 0.2 }),
    kick(0.85, "linear", { spin: 86, hipY: -0.05, lean: -6, tilt: -14, headYaw: -62, footRX: 0.13, footRZ: 0.1, footRY: 0.27 }),
    kick(1, "in", { spin: 30, hipY: -0.05, lean: -16, tilt: -20, headYaw: -20, footRX: 0.06, footRZ: 0.46, footRY: 0.27 }),
    kick(1.7, "linear", { spin: -50, hipY: -0.05, lean: -14, tilt: -18, headYaw: 40, footRX: 0.05, footRZ: 0.45, footRY: 0.24 }),
    kick(2.2, "out", { spin: -84, hipY: -0.06, lean: 6, headYaw: 58, footRX: 0.12, footRZ: 0.14, footRY: 0.08 }),
  ],
};

/** Agachado, barre las piernas con una vuelta completa. */
export const LOW_KICK: StrikeClip = {
  recoverFrom: 0.4,
  keys: [
    kick(0.55, "smooth", { spin: 110, hipY: -0.24, lean: 34, headYaw: -60, headPitch: -20, gripY: 0.5, footRX: 0.14, footRZ: -0.06 }),
    kick(0.85, "linear", { spin: 118, hipY: -0.27, lean: 38, headYaw: -62, headPitch: -24, gripY: 0.48, footRX: 0.15, footRZ: -0.05 }),
    kick(1, "in", { spin: 40, hipY: -0.28, lean: 24, headYaw: -20, headPitch: -14, gripY: 0.48, footRX: 0.05, footRZ: 0.45, footRY: 0.03 }),
    kick(2, "linear", { spin: -150, hipY: -0.28, lean: 24, headYaw: 40, headPitch: -14, gripY: 0.48, footRX: 0.05, footRZ: 0.45, footRY: 0.03 }),
    kick(2.4, "out", { spin: -200, hipY: -0.2, lean: 26, gripY: 0.5, footRX: 0.12, footRZ: -0.1 }),
  ],
};

/** Gira de espaldas y suelta el talón. */
export const BACK_KICK: StrikeClip = {
  recoverFrom: 0.35,
  keys: [
    kick(0.5, "smooth", { spin: -110, hipY: -0.07, lean: 12, headYaw: 66, footRX: 0.05, footRZ: 0.1, footRY: 0.14 }),
    kick(0.85, "linear", { spin: -230, hipY: -0.05, lean: 2, tilt: -12, headYaw: -60, footRX: 0.06, footRZ: 0.12, footRY: 0.3 }),
    kick(1, "in", { spin: -310, hipY: -0.04, lean: -14, tilt: -16, headYaw: -30, footRX: 0.04, footRZ: 0.47, footRY: 0.27 }),
    kick(1.8, "linear", { spin: -400, hipY: -0.04, lean: -12, tilt: -14, headYaw: 36, footRX: 0.04, footRZ: 0.45, footRY: 0.24 }),
    kick(2.3, "out", { spin: -424, hipY: -0.06, lean: 8, headYaw: 40, footRX: 0.12, footRZ: 0.12, footRY: 0.04 }),
  ],
};

/** Recoge la rodilla al pecho y empuja de frente con toda la pierna. */
export const THRUST_KICK: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    kick(0.5, "smooth", { hipY: -0.05, hipZ: -0.05, lean: 8, headPitch: -10, footLZ: -0.02, footRX: 0.05, footRZ: 0.16, footRY: 0.32 }),
    kick(0.86, "linear", { hipY: -0.06, hipZ: -0.08, lean: 2, headPitch: -8, footLZ: -0.02, footRX: 0.05, footRZ: 0.12, footRY: 0.37 }),
    kick(1, "in", { hipY: -0.04, hipZ: 0.05, lean: -20, headPitch: 14, footLZ: -0.04, footRX: 0.03, footRZ: 0.56, footRY: 0.25 }),
    kick(2.1, "out", { hipY: -0.04, hipZ: 0.06, lean: -20, headPitch: 14, footLZ: -0.04, footRX: 0.03, footRZ: 0.55, footRY: 0.23 }),
    kick(2.5, "out", { hipY: -0.08, hipZ: 0.05, lean: 12, footRX: 0.1, footRZ: 0.26 }),
  ],
};

/** Salta muy alto, se queda suspendido con las rodillas recogidas y cae en picado con el talón por delante. */
export const DIVE_KICK: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    kick(0.2, "smooth", { hipY: -0.22, lean: 34, headPitch: -26, footLX: -0.08, footLZ: 0.1, footRX: 0.1, footRZ: -0.1 }),
    kick(0.42, "out", { hipY: 0.01, lean: 6, headPitch: -4, offX: -0.4, offY: 0.3, offZ: 0, footLZ: 0.12, footLY: 0.2, footRX: 0.05, footRZ: 0.08, footRY: 0.24 }),
    kick(0.72, "linear", { hipY: 0.01, lean: -8, headPitch: 14, offX: -0.42, offY: 0.34, offZ: -0.02, footLZ: 0.1, footLY: 0.24, footRX: 0.05, footRZ: 0.1, footRY: 0.28 }),
    kick(0.84, "in", { hipY: 0, lean: -32, headPitch: 26, offX: -0.4, offY: 0.3, offZ: -0.08, footLX: -0.05, footLZ: 0.02, footLY: 0.24, footRX: 0.03, footRZ: 0.52, footRY: 0.14 }),
    kick(1.05, "linear", { hipY: -0.02, lean: -30, headPitch: 24, offX: -0.4, offY: 0.28, offZ: -0.08, footLX: -0.05, footLZ: -0.02, footLY: 0.18, footRX: 0.03, footRZ: 0.5, footRY: 0.06 }),
    kick(1.7, "out", { hipY: -0.23, lean: 30, headPitch: -16, footLX: -0.09, footLZ: -0.14, footRX: 0.08, footRZ: 0.3 }),
    kick(2.4, "linear", { hipY: -0.24, lean: 33, headPitch: -14, footLX: -0.09, footLZ: -0.14, footRX: 0.08, footRZ: 0.3 }),
  ],
};

/** Rodilla en tierra y hoja a ras de suelo; después, una vuelta entera. */
export const DEADLY_SWEEP: StrikeClip = {
  recoverFrom: 0.6,
  keys: [
    key(0.35, "smooth", { hipY: -0.26, lean: 36, twist: 62, armYaw: 118, reach: 0.3, gripY: 0.3, bladeYaw: 158, bladePitch: 8, bladeRoll: 90, headYaw: -52, headPitch: -26, offX: -0.24, offY: 0.02, offZ: 0.18, footLX: -0.1, footLZ: 0.2, footRX: 0.1, footRZ: -0.2 }),
    key(0.92, "linear", { hipY: -0.29, lean: 40, twist: 72, armYaw: 126, reach: 0.3, gripY: 0.27, bladeYaw: 170, bladePitch: 7, bladeRoll: 90, headYaw: -60, headPitch: -28, offX: -0.24, offY: 0.02, offZ: 0.18, footLX: -0.1, footLZ: 0.2, footRX: 0.1, footRZ: -0.2 }),
    key(1, "in", { spin: -40, hipY: -0.28, lean: 30, twist: 24, armYaw: 80, reach: 0.38, gripY: 0.25, bladeYaw: 90, bladePitch: 5, bladeRoll: 90, headYaw: -10, offX: -0.28, offY: 0.12, offZ: 0 }),
    key(2, "linear", { spin: -360, hipY: -0.28, lean: 30, twist: 10, armYaw: 70, reach: 0.38, gripY: 0.25, bladeYaw: 80, bladePitch: 5, bladeRoll: 90, headYaw: -6, offX: -0.28, offY: 0.12, offZ: 0 }),
    key(2.3, "out", { spin: -380, hipY: -0.26, lean: 40, twist: -20, armYaw: 10, reach: 0.32, gripY: 0.28, bladeYaw: -20, bladePitch: 12, bladeRoll: 90, headPitch: 10, offX: -0.2, offY: 0, offZ: 0.1 }),
  ],
};
