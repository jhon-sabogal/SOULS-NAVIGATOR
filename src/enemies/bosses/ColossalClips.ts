import { createKeyBuilder, type Pose, type StrikeClip } from "@/characters/Pose";

/** Posturas y golpes del Caballero Colosal. */

/** Guardia de la primera fase: encorvado por el peso, con el mandoble casi arrastrando. */
export const STANCE: Pose = {
  hipX: 0, hipY: -0.035, hipZ: 0,
  lean: 24, twist: 12, tilt: 4, headPitch: -8, headYaw: -8,
  armYaw: 58, reach: 0.26, gripY: 0.34,
  bladeYaw: 30, bladePitch: 21, bladeRoll: 0,
  twoHanded: 0, offX: -0.26, offY: -0.06, offZ: 0.14,
  footLX: -0.12, footLZ: 0.08, footLY: 0, footRX: 0.13, footRZ: -0.09, footRY: 0,
  spin: 0,
};

/** Guardia de la segunda: erguido, con el mandoble al hombro y las dos manos en él. */
export const FIERCE_STANCE: Pose = {
  ...STANCE,
  hipY: -0.05, lean: 16, twist: 22, tilt: 0, headPitch: -6, headYaw: -18,
  armYaw: 34, reach: 0.2, gripY: 0.58, bladeYaw: 158, bladePitch: -34, twoHanded: 1,
  footLZ: 0.12, footRZ: -0.13,
};

const key = createKeyBuilder({ ...STANCE, twoHanded: 1 });

/** Alza el mandoble sobre la cabeza, lo sostiene y lo deja caer. */
export const OVERHEAD: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.5, "smooth", { hipY: 0, hipZ: -0.03, lean: -8, twist: 4, tilt: 0, armYaw: 8, reach: 0.12, gripY: 1.0, bladeYaw: 2, bladePitch: -112, headPitch: 4, headYaw: 0 }),
    key(0.88, "linear", { hipY: 0.01, hipZ: -0.045, lean: -14, twist: 4, tilt: 0, armYaw: 8, reach: 0.1, gripY: 1.02, bladeYaw: 2, bladePitch: -126, headPitch: 8, headYaw: 0 }),
    key(1, "in", { hipY: -0.07, hipZ: 0.06, lean: 38, twist: 0, tilt: 0, armYaw: 4, reach: 0.33, gripY: 0.42, bladeYaw: 0, bladePitch: 14, headPitch: -18, headYaw: 0, footLZ: 0.17 }),
    key(1.4, "out", { hipY: -0.1, hipZ: 0.07, lean: 46, twist: 0, tilt: 0, armYaw: 4, reach: 0.31, gripY: 0.25, bladeYaw: 0, bladePitch: 17, headPitch: -22, headYaw: 0, footLZ: 0.17 }),
    key(2.4, "linear", { hipY: -0.1, hipZ: 0.07, lean: 47, twist: 0, tilt: 0, armYaw: 4, reach: 0.31, gripY: 0.24, bladeYaw: 0, bladePitch: 17, headPitch: -20, headYaw: 0, footLZ: 0.17 }),
  ],
};

/** Barrido de derecha a izquierda a la altura del pecho del jugador. */
export const SWEEP_LEFT: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipY: -0.05, hipZ: -0.02, lean: 14, twist: 62, tilt: 6, armYaw: 98, reach: 0.28, gripY: 0.44, bladeYaw: 138, bladePitch: 2, bladeRoll: 90, headYaw: -48 }),
    key(0.88, "linear", { hipY: -0.06, hipZ: -0.025, lean: 14, twist: 70, tilt: 8, armYaw: 106, reach: 0.28, gripY: 0.44, bladeYaw: 152, bladePitch: 2, bladeRoll: 90, headYaw: -54 }),
    key(1, "in", { hipY: -0.08, hipZ: 0.03, lean: 26, twist: 22, tilt: 0, armYaw: 52, reach: 0.33, gripY: 0.34, bladeYaw: 58, bladePitch: 9, bladeRoll: 90, headYaw: -14, footLZ: 0.14 }),
    key(1.9, "linear", { hipY: -0.09, hipZ: 0.04, lean: 28, twist: -46, tilt: -4, armYaw: -42, reach: 0.32, gripY: 0.33, bladeYaw: -86, bladePitch: 9, bladeRoll: 90, headYaw: 30, footLZ: 0.14 }),
    key(2.3, "out", { hipY: -0.09, hipZ: 0.03, lean: 26, twist: -56, tilt: -6, armYaw: -56, reach: 0.29, gripY: 0.33, bladeYaw: -122, bladePitch: 10, bladeRoll: 90, headYaw: 38, footLZ: 0.14 }),
  ],
};

/** El barrido de vuelta, de izquierda a derecha. */
export const SWEEP_RIGHT: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipY: -0.05, hipZ: -0.01, lean: 14, twist: -56, tilt: -6, armYaw: -48, reach: 0.27, gripY: 0.46, bladeYaw: -132, bladePitch: 2, bladeRoll: 90, headYaw: 42, footLZ: 0.13 }),
    key(0.88, "linear", { hipY: -0.06, hipZ: -0.015, lean: 14, twist: -63, tilt: -8, armYaw: -55, reach: 0.27, gripY: 0.46, bladeYaw: -147, bladePitch: 2, bladeRoll: 90, headYaw: 47, footLZ: 0.13 }),
    key(1, "in", { hipY: -0.08, hipZ: 0.03, lean: 26, twist: -16, tilt: 0, armYaw: 0, reach: 0.33, gripY: 0.35, bladeYaw: -44, bladePitch: 9, bladeRoll: 90, headYaw: 8, footRZ: 0.05 }),
    key(1.9, "linear", { hipY: -0.09, hipZ: 0.04, lean: 28, twist: 46, tilt: 4, armYaw: 78, reach: 0.32, gripY: 0.34, bladeYaw: 96, bladePitch: 9, bladeRoll: 90, headYaw: -30, footRZ: 0.05 }),
    key(2.3, "out", { hipY: -0.09, hipZ: 0.03, lean: 26, twist: 56, tilt: 6, armYaw: 94, reach: 0.29, gripY: 0.34, bladeYaw: 128, bladePitch: 10, bladeRoll: 90, headYaw: -38, footRZ: 0.05 }),
  ],
};

/** Lleva el mandoble atrás, a la altura de la cintura, y clava todo su peso tras la punta. */
export const GREAT_THRUST: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.5, "smooth", { hipY: -0.05, hipZ: -0.04, lean: 10, twist: 52, tilt: 4, armYaw: 104, reach: 0.23, gripY: 0.55, bladeYaw: 4, bladePitch: 3, headYaw: -42, headPitch: -8, footLZ: 0.13, footRZ: -0.16 }),
    key(0.88, "linear", { hipY: -0.07, hipZ: -0.06, lean: 8, twist: 60, tilt: 5, armYaw: 112, reach: 0.22, gripY: 0.56, bladeYaw: 3, bladePitch: 2, headYaw: -48, headPitch: -8, footLZ: 0.13, footRZ: -0.18 }),
    key(1, "in", { hipY: -0.11, hipZ: 0.09, lean: 34, twist: -12, tilt: 0, armYaw: 10, reach: 0.38, gripY: 0.4, bladeYaw: 0, bladePitch: 5, headYaw: 10, headPitch: -20, footLZ: 0.26, footRZ: -0.22 }),
    key(2.2, "out", { hipY: -0.12, hipZ: 0.1, lean: 37, twist: -16, tilt: 0, armYaw: 8, reach: 0.39, gripY: 0.37, bladeYaw: 0, bladePitch: 7, headYaw: 13, headPitch: -22, footLZ: 0.26, footRZ: -0.22 }),
  ],
};

/** Se hunde, salta con el mandoble sobre la cabeza y cae con todo encima. */
export const LEAP_SLAM: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.28, "smooth", { hipY: -0.19, hipZ: -0.02, lean: 38, twist: 18, tilt: 0, armYaw: 44, reach: 0.28, gripY: 0.3, bladeYaw: 44, bladePitch: 18, headPitch: -26, headYaw: -10, footLZ: 0.13, footRZ: -0.13 }),
    key(0.43, "linear", { hipY: -0.215, hipZ: -0.02, lean: 43, twist: 20, tilt: 0, armYaw: 46, reach: 0.28, gripY: 0.28, bladeYaw: 46, bladePitch: 19, headPitch: -30, headYaw: -11, footLZ: 0.13, footRZ: -0.13 }),
    key(0.62, "out", { hipY: 0.01, hipZ: 0, lean: -8, twist: 4, tilt: 0, armYaw: 8, reach: 0.13, gripY: 0.98, bladeYaw: 2, bladePitch: -112, headPitch: 6, headYaw: 0, footLZ: 0.13, footLY: 0.09, footRZ: -0.12, footRY: 0.06 }),
    key(0.86, "linear", { hipY: 0.02, hipZ: 0, lean: -17, twist: 4, tilt: 0, armYaw: 8, reach: 0.1, gripY: 1.04, bladeYaw: 2, bladePitch: -132, headPitch: 12, headYaw: 0, footLZ: 0.16, footLY: 0.12, footRZ: -0.17, footRY: 0.13 }),
    key(1, "in", { hipY: -0.16, hipZ: 0.07, lean: 48, twist: 0, tilt: 0, armYaw: 4, reach: 0.33, gripY: 0.25, bladeYaw: 0, bladePitch: 17, headPitch: -24, headYaw: 0, footLZ: 0.22, footRZ: -0.17 }),
    key(1.6, "out", { hipY: -0.19, hipZ: 0.07, lean: 55, twist: 0, tilt: 0, armYaw: 4, reach: 0.32, gripY: 0.18, bladeYaw: 0, bladePitch: 19, headPitch: -22, headYaw: 0, footLZ: 0.22, footRZ: -0.17 }),
    key(2.45, "linear", { hipY: -0.185, hipZ: 0.07, lean: 54, twist: 0, tilt: 0, armYaw: 4, reach: 0.32, gripY: 0.18, bladeYaw: 0, bladePitch: 19, headPitch: -14, headYaw: 0, footLZ: 0.22, footRZ: -0.17 }),
  ],
};

/** Diagonal descendente desde el hombro derecho. */
export const DIAGONAL_LEFT: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.52, "smooth", { hipY: -0.01, hipZ: -0.02, lean: 2, twist: 36, tilt: 10, armYaw: 56, reach: 0.17, gripY: 0.86, bladeYaw: 118, bladePitch: -52, bladeRoll: 45, headYaw: -26 }),
    key(0.88, "linear", { hipY: -0.01, hipZ: -0.03, lean: -2, twist: 42, tilt: 12, armYaw: 60, reach: 0.17, gripY: 0.88, bladeYaw: 128, bladePitch: -56, bladeRoll: 45, headYaw: -30 }),
    key(1, "in", { hipY: -0.06, hipZ: 0.05, lean: 32, twist: 4, tilt: 0, armYaw: 18, reach: 0.33, gripY: 0.48, bladeYaw: 14, bladePitch: 6, bladeRoll: 45, headYaw: 0, footLZ: 0.16 }),
    key(1.5, "linear", { hipY: -0.1, hipZ: 0.06, lean: 40, twist: -28, tilt: -8, armYaw: -24, reach: 0.31, gripY: 0.27, bladeYaw: -38, bladePitch: 18, bladeRoll: 45, headYaw: 20, footLZ: 0.16 }),
    key(2.3, "out", { hipY: -0.1, hipZ: 0.05, lean: 40, twist: -34, tilt: -10, armYaw: -32, reach: 0.29, gripY: 0.26, bladeYaw: -54, bladePitch: 18, bladeRoll: 45, headYaw: 24, footLZ: 0.16 }),
  ],
};

/** Diagonal descendente desde el hombro izquierdo. */
export const DIAGONAL_RIGHT: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.52, "smooth", { hipY: -0.01, hipZ: 0, lean: 6, twist: -40, tilt: -10, armYaw: -30, reach: 0.18, gripY: 0.84, bladeYaw: -122, bladePitch: -50, bladeRoll: -45, headYaw: 30, footLZ: 0.14 }),
    key(0.88, "linear", { hipY: -0.01, hipZ: 0, lean: 3, twist: -46, tilt: -12, armYaw: -34, reach: 0.18, gripY: 0.86, bladeYaw: -130, bladePitch: -54, bladeRoll: -45, headYaw: 34, footLZ: 0.14 }),
    key(1, "in", { hipY: -0.06, hipZ: 0.05, lean: 32, twist: 0, tilt: 0, armYaw: 6, reach: 0.33, gripY: 0.48, bladeYaw: -12, bladePitch: 6, bladeRoll: -45, headYaw: 0, footRZ: 0.05 }),
    key(1.5, "linear", { hipY: -0.1, hipZ: 0.06, lean: 38, twist: 30, tilt: 8, armYaw: 48, reach: 0.31, gripY: 0.27, bladeYaw: 42, bladePitch: 18, bladeRoll: -45, headYaw: -20, footRZ: 0.05 }),
    key(2.3, "out", { hipY: -0.1, hipZ: 0.05, lean: 38, twist: 36, tilt: 10, armYaw: 58, reach: 0.29, gripY: 0.26, bladeYaw: 58, bladePitch: 18, bladeRoll: -45, headYaw: -24, footRZ: 0.05 }),
  ],
};

/** Estrella el pomo y el plano de la hoja contra el suelo, delante de los pies. */
export const POUND: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipY: 0, hipZ: -0.02, lean: 2, twist: 0, tilt: 0, armYaw: 4, reach: 0.2, gripY: 0.8, bladeYaw: 86, bladePitch: -6, bladeRoll: 0, headPitch: 6, headYaw: 0 }),
    key(0.86, "linear", { hipY: 0.01, hipZ: -0.03, lean: -4, twist: 0, tilt: 0, armYaw: 4, reach: 0.18, gripY: 0.86, bladeYaw: 90, bladePitch: -8, bladeRoll: 0, headPitch: 10, headYaw: 0 }),
    key(1, "in", { hipY: -0.15, hipZ: 0.05, lean: 52, twist: 0, tilt: 0, armYaw: 2, reach: 0.34, gripY: 0.09, bladeYaw: 90, bladePitch: 0, bladeRoll: 0, headPitch: -26, headYaw: 0, footLZ: 0.1 }),
    key(2.35, "linear", { hipY: -0.155, hipZ: 0.05, lean: 53, twist: 0, tilt: 0, armYaw: 2, reach: 0.34, gripY: 0.085, bladeYaw: 90, bladePitch: 0, bladeRoll: 0, headPitch: -24, headYaw: 0, footLZ: 0.1 }),
  ],
};

/** Golpe lateral con el que termina la embestida; llega ya con el arma atrás. */
export const CHARGE_CUT: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.8, "smooth", { hipY: -0.07, hipZ: 0, lean: 26, twist: 66, tilt: 8, armYaw: 104, reach: 0.29, gripY: 0.38, bladeYaw: 148, bladePitch: 6, bladeRoll: 90, headYaw: -50, footLZ: 0.15 }),
    key(1, "in", { hipY: -0.09, hipZ: 0.05, lean: 34, twist: 16, tilt: 0, armYaw: 44, reach: 0.34, gripY: 0.32, bladeYaw: 48, bladePitch: 9, bladeRoll: 90, headYaw: -10, footLZ: 0.2 }),
    key(1.9, "linear", { hipY: -0.1, hipZ: 0.05, lean: 34, twist: -48, tilt: -6, armYaw: -46, reach: 0.32, gripY: 0.32, bladeYaw: -92, bladePitch: 9, bladeRoll: 90, headYaw: 32, footLZ: 0.2 }),
    key(2.3, "out", { hipY: -0.1, hipZ: 0.04, lean: 32, twist: -58, tilt: -8, armYaw: -58, reach: 0.29, gripY: 0.32, bladeYaw: -126, bladePitch: 10, bladeRoll: 90, headYaw: 38, footLZ: 0.2 }),
  ],
};

/** Levanta la pierna derecha y la deja caer. */
export const STOMP: StrikeClip = {
  recoverFrom: 0.4,
  keys: [
    key(0.55, "smooth", { hipX: -0.04, hipY: 0, hipZ: -0.02, lean: 6, twist: -8, tilt: -10, armYaw: 74, reach: 0.3, gripY: 0.5, bladeYaw: 74, bladePitch: 24, twoHanded: 0, offX: -0.32, offY: 0.14, offZ: 0.02, footRX: 0.1, footRZ: 0.1, footRY: 0.2, headPitch: 6 }),
    key(0.86, "linear", { hipX: -0.045, hipY: 0.01, hipZ: -0.03, lean: 2, twist: -10, tilt: -12, armYaw: 76, reach: 0.3, gripY: 0.52, bladeYaw: 76, bladePitch: 24, twoHanded: 0, offX: -0.33, offY: 0.16, offZ: 0.02, footRX: 0.1, footRZ: 0.12, footRY: 0.24, headPitch: 8 }),
    key(1, "in", { hipX: 0.03, hipY: -0.1, hipZ: 0.03, lean: 30, twist: 6, tilt: 8, armYaw: 66, reach: 0.27, gripY: 0.32, bladeYaw: 58, bladePitch: 18, twoHanded: 0, offX: -0.28, offY: 0.02, offZ: 0.12, footRX: 0.12, footRZ: 0.12, headPitch: -12 }),
    key(2.2, "linear", { hipX: 0.03, hipY: -0.11, hipZ: 0.03, lean: 32, twist: 6, tilt: 8, armYaw: 66, reach: 0.27, gripY: 0.31, bladeYaw: 58, bladePitch: 17, twoHanded: 0, offX: -0.28, offY: 0, offZ: 0.12, footRX: 0.12, footRZ: 0.12, headPitch: -12 }),
  ],
};

/** Reúne toda la energía en la hoja, muy despacio, y parte el suelo. */
export const CATACLYSM: StrikeClip = {
  recoverFrom: 0.82,
  keys: [
    key(0.34, "smooth", { hipY: -0.02, hipZ: 0, lean: 8, twist: 0, tilt: 0, armYaw: 4, reach: 0.22, gripY: 0.62, bladeYaw: 0, bladePitch: -86, headPitch: -10, headYaw: 0 }),
    key(0.62, "smooth", { hipY: 0.01, hipZ: -0.02, lean: -8, twist: 0, tilt: 0, armYaw: 4, reach: 0.13, gripY: 1.02, bladeYaw: 0, bladePitch: -94, headPitch: -6, headYaw: 0 }),
    key(0.93, "linear", { hipY: 0.02, hipZ: -0.05, lean: -16, twist: 0, tilt: 0, armYaw: 4, reach: 0.1, gripY: 1.05, bladeYaw: 0, bladePitch: -122, headPitch: 0, headYaw: 0 }),
    key(1, "in", { hipY: -0.13, hipZ: 0.08, lean: 50, twist: 0, tilt: 0, armYaw: 2, reach: 0.33, gripY: 0.24, bladeYaw: 0, bladePitch: 18, headPitch: -24, headYaw: 0, footLZ: 0.2, footRZ: -0.16 }),
    key(2, "linear", { hipY: -0.15, hipZ: 0.08, lean: 54, twist: 0, tilt: 0, armYaw: 2, reach: 0.32, gripY: 0.2, bladeYaw: 0, bladePitch: 21, headPitch: -20, headYaw: 0, footLZ: 0.2, footRZ: -0.16 }),
    key(2.75, "linear", { hipY: -0.16, hipZ: 0.07, lean: 57, twist: 0, tilt: 0, armYaw: 2, reach: 0.32, gripY: 0.2, bladeYaw: 0, bladePitch: 21, headPitch: 4, headYaw: 0, footLZ: 0.2, footRZ: -0.16 }),
  ],
};

/** Tajo rápido: el mandoble sale de abajo, casi sin levantarse. */
export const QUICK_SWEEP: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.5, "smooth", { hipY: -0.1, hipZ: -0.02, lean: 30, twist: 50, tilt: 10, armYaw: 96, reach: 0.27, gripY: 0.27, bladeYaw: 122, bladePitch: 15, bladeRoll: 70, headYaw: -44, headPitch: -16 }),
    key(0.86, "linear", { hipY: -0.115, hipZ: -0.025, lean: 32, twist: 57, tilt: 12, armYaw: 103, reach: 0.27, gripY: 0.26, bladeYaw: 134, bladePitch: 15, bladeRoll: 70, headYaw: -50, headPitch: -18 }),
    key(1, "in", { hipY: -0.09, hipZ: 0.03, lean: 28, twist: 18, tilt: 2, armYaw: 48, reach: 0.33, gripY: 0.3, bladeYaw: 54, bladePitch: 11, bladeRoll: 76, headYaw: -12, footLZ: 0.16 }),
    key(1.9, "linear", { hipY: -0.05, hipZ: 0.04, lean: 16, twist: -44, tilt: -6, armYaw: -40, reach: 0.32, gripY: 0.46, bladeYaw: -80, bladePitch: -8, bladeRoll: 84, headYaw: 28, footLZ: 0.16 }),
    key(2.3, "out", { hipY: -0.06, hipZ: 0.03, lean: 18, twist: -54, tilt: -8, armYaw: -54, reach: 0.29, gripY: 0.46, bladeYaw: -114, bladePitch: -6, bladeRoll: 84, headYaw: 36, footLZ: 0.16 }),
  ],
};

/** Cubre su espalda: el cuerpo gira paso a paso arrastrando el arma y barre al encararse. */
export const TURN_SWEEP: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.35, "smooth", { hipY: -0.06, lean: 22, twist: 40, tilt: 8, armYaw: 94, reach: 0.28, gripY: 0.32, bladeYaw: 128, bladePitch: 13, bladeRoll: 90, headYaw: -40, footLX: -0.14, footLZ: 0.1, footLY: 0.06 }),
    key(0.62, "smooth", { hipY: -0.08, lean: 24, twist: 56, tilt: 8, armYaw: 102, reach: 0.28, gripY: 0.34, bladeYaw: 142, bladePitch: 11, bladeRoll: 90, headYaw: -48, footLX: -0.13, footLZ: 0.13, footRZ: -0.06, footRY: 0.06 }),
    key(0.88, "linear", { hipY: -0.09, lean: 24, twist: 64, tilt: 8, armYaw: 106, reach: 0.28, gripY: 0.35, bladeYaw: 150, bladePitch: 9, bladeRoll: 90, headYaw: -52, footLZ: 0.13 }),
    ...SWEEP_LEFT.keys.slice(2),
  ],
};

/** Aprovecha el pisotón para lanzar el cuerpo entero en una vuelta. */
export const BODY_SPIN: StrikeClip = {
  recoverFrom: 0.6,
  keys: [
    ...SWEEP_LEFT.keys.slice(0, 2),
    key(1, "in", { hipY: -0.08, hipZ: 0.02, lean: 24, twist: 26, armYaw: 58, reach: 0.34, gripY: 0.34, bladeYaw: 64, bladePitch: 9, bladeRoll: 90, headYaw: -12, footLX: -0.13, footLZ: 0.06, footRX: 0.13, footRZ: -0.06 }),
    key(1.5, "linear", { spin: -180, hipY: -0.06, lean: 20, twist: 6, armYaw: 50, reach: 0.35, gripY: 0.36, bladeYaw: 56, bladePitch: 7, bladeRoll: 90, headYaw: -8, footLX: -0.13, footLZ: 0.04, footLY: 0.05, footRX: 0.13, footRZ: -0.04 }),
    key(2, "linear", { spin: -360, hipY: -0.09, lean: 28, twist: -30, armYaw: -22, reach: 0.33, gripY: 0.33, bladeYaw: -54, bladePitch: 9, bladeRoll: 90, headYaw: 22, footLZ: 0.15 }),
    key(2.35, "out", { spin: -360, hipY: -0.1, lean: 32, twist: -54, tilt: -6, armYaw: -54, reach: 0.29, gripY: 0.32, bladeYaw: -118, bladePitch: 11, bladeRoll: 90, headYaw: 36, footLZ: 0.15 }),
  ],
};

/** Levanta la rodilla hasta la cintura, se queda ahí y descarga todo su peso. */
export const SEISMIC_STOMP: StrikeClip = {
  recoverFrom: 0.7,
  keys: [
    key(0.45, "smooth", { hipX: -0.05, hipY: 0.01, hipZ: -0.03, lean: -2, twist: -12, tilt: -14, armYaw: 84, reach: 0.33, gripY: 0.58, bladeYaw: 86, bladePitch: 24, twoHanded: 0, offX: -0.38, offY: 0.26, offZ: 0, footRX: 0.11, footRZ: 0.14, footRY: 0.3, headPitch: 8 }),
    key(0.92, "linear", { hipX: -0.055, hipY: 0.02, hipZ: -0.05, lean: -12, twist: -14, tilt: -16, armYaw: 88, reach: 0.34, gripY: 0.62, bladeYaw: 90, bladePitch: 26, twoHanded: 0, offX: -0.4, offY: 0.32, offZ: 0, footRX: 0.11, footRZ: 0.16, footRY: 0.36, headPitch: 12 }),
    key(1, "in", { hipX: 0.04, hipY: -0.17, hipZ: 0.04, lean: 38, twist: 8, tilt: 10, armYaw: 70, reach: 0.28, gripY: 0.27, bladeYaw: 60, bladePitch: 15, twoHanded: 0, offX: -0.3, offY: -0.02, offZ: 0.16, footRX: 0.13, footRZ: 0.13, headPitch: -16 }),
    key(2.4, "linear", { hipX: 0.04, hipY: -0.18, hipZ: 0.04, lean: 42, twist: 8, tilt: 10, armYaw: 70, reach: 0.28, gripY: 0.26, bladeYaw: 60, bladePitch: 14, twoHanded: 0, offX: -0.28, offY: -0.05, offZ: 0.18, footRX: 0.13, footRZ: 0.13, headPitch: 6 }),
  ],
};

/** El último golpe: clava la punta, se apoya en ella y recupera el aliento. */
export const exhale = (clip: StrikeClip): StrikeClip => {
  const spent: Partial<Pose> = {
    hipY: -0.08, hipZ: 0.01, lean: 38, twist: 4, tilt: 0, armYaw: 20, reach: 0.3, gripY: 0.36, bladeYaw: 8, bladePitch: 34,
    bladeRoll: 0, headYaw: 0, headPitch: 18, footLZ: 0.13, footRZ: -0.12, spin: clip.keys[clip.keys.length - 1].pose.spin,
  };
  return {
    recoverFrom: 0.74,
    keys: [
      ...clip.keys.filter(({ at }) => at <= 2),
      key(2.14, "out", clip.keys[clip.keys.length - 1].pose),
      key(2.38, "smooth", spent),
      key(2.56, "smooth", { ...spent, lean: 32, hipY: -0.065, headPitch: 10 }),
      key(2.74, "smooth", { ...spent, lean: 40, hipY: -0.085, headPitch: 20 }),
    ],
  };
};
