import { type ClipKey, createKeyBuilder, type KnightPose } from "./KnightPose";

/** Animaciones que no son golpes. Sus instantes van de 0 a 1 sobre la duración de cada estado. */
export interface KnightStates {
  /** Postura en la que espera al jugador. */
  dormant: KnightPose;
  awaken: readonly ClipKey[];
  transition: readonly ClipKey[];
  /** Tras un parry: el arma sale desviada y el cuerpo pierde el equilibrio. */
  vulnerable: readonly ClipKey[];
  stunned: readonly ClipKey[];
  death: readonly ClipKey[];
  /** Momento de la muerte en que suelta el arma. */
  swordDropAt: number;
  sidestepLeft: readonly ClipKey[];
  sidestepRight: readonly ClipKey[];
  retreat: readonly ClipKey[];
  rush: readonly ClipKey[];
}

export function createSwiftStates(stance: KnightPose, fierceStance: KnightPose): KnightStates {
  const key = createKeyBuilder(stance);
  const fierce = createKeyBuilder(fierceStance);
  // Una rodilla en tierra, apoyado en la espada clavada.
  const dormant: KnightPose = {
    ...stance,
    hipY: -0.235, hipZ: -0.02, lean: 24, twist: 6, headPitch: 26, headYaw: 0,
    armYaw: 16, reach: 0.25, gripY: 0.56, bladeYaw: 0, bladePitch: 88, twoHanded: 0.9,
    footLX: -0.1, footLZ: 0.14, footRX: 0.09, footRZ: -0.24,
  };
  const loose = { twoHanded: 0, offX: -0.3, offY: 0.04, offZ: 0.06 };
  return {
    dormant,
    awaken: [
      key(0.25, "smooth", { ...dormant, headPitch: -12, lean: 18 }),
      key(0.55, "smooth", { hipY: -0.02, lean: 4, twist: 10, armYaw: 40, reach: 0.24, gripY: 0.62, bladeYaw: 10, bladePitch: 70, headPitch: -4 }),
      // Un corte seco al aire antes de ponerse en guardia.
      key(0.72, "in", { hipY: -0.06, lean: 16, twist: 48, armYaw: 98, reach: 0.3, gripY: 0.5, bladeYaw: 118, bladePitch: 26, bladeRoll: 90, headYaw: -36 }),
      key(1, "out", {}),
    ],
    transition: [
      key(0.16, "smooth", { hipY: -0.03, lean: 14, twist: 4, headPitch: 30, headYaw: 0, armYaw: 46, reach: 0.19, gripY: 0.42, bladeYaw: 14, bladePitch: 46, offX: -0.24, offY: -0.08, offZ: 0.08 }),
      key(0.52, "linear", { hipY: -0.075, lean: 24, twist: 0, headPitch: 40, headYaw: 0, armYaw: 44, reach: 0.18, gripY: 0.38, bladeYaw: 12, bladePitch: 50, offX: -0.24, offY: -0.1, offZ: 0.1 }),
      // Estallido: abre los brazos y alza la cabeza.
      key(0.62, "out", { hipY: 0.005, lean: -16, twist: 6, headPitch: -26, headYaw: 0, armYaw: 84, reach: 0.34, gripY: 0.7, bladeYaw: 74, bladePitch: -40, offX: -0.42, offY: 0.24, offZ: 0 }),
      key(0.8, "linear", { hipY: 0, lean: -18, twist: 6, headPitch: -28, headYaw: 0, armYaw: 86, reach: 0.34, gripY: 0.72, bladeYaw: 78, bladePitch: -44, offX: -0.43, offY: 0.26, offZ: 0 }),
      fierce(1, "smooth", {}),
    ],
    vulnerable: [
      key(0.07, "out", { hipZ: -0.08, hipY: -0.03, lean: -20, twist: 52, tilt: 12, headPitch: -16, headYaw: -30, armYaw: 104, reach: 0.36, gripY: 0.84, bladeYaw: 128, bladePitch: -48, ...loose, offY: 0.2, footRZ: -0.28, footLY: 0.03 }),
      key(0.24, "smooth", { hipZ: -0.1, hipY: -0.09, lean: 4, twist: 38, tilt: 16, headPitch: 14, headYaw: -18, armYaw: 94, reach: 0.34, gripY: 0.44, bladeYaw: 104, bladePitch: 34, ...loose, footRZ: -0.26 }),
      key(0.5, "smooth", { hipZ: -0.06, hipY: -0.15, lean: 30, twist: 18, tilt: 8, headPitch: 26, headYaw: -6, armYaw: 74, reach: 0.28, gripY: 0.34, bladeYaw: 66, bladePitch: 30, ...loose, offY: -0.04, offZ: 0.16, footRZ: -0.24 }),
      key(0.8, "smooth", { hipZ: -0.05, hipY: -0.155, lean: 33, twist: 14, tilt: 5, headPitch: 28, headYaw: -4, armYaw: 72, reach: 0.27, gripY: 0.33, bladeYaw: 62, bladePitch: 30, ...loose, offY: -0.06, offZ: 0.18, footRZ: -0.24 }),
      key(1, "in", {}),
    ],
    stunned: [
      key(0.2, "out", { hipY: -0.08, lean: 26, twist: 4, headPitch: 24, headYaw: 0, armYaw: 60, reach: 0.22, gripY: 0.4, bladeYaw: 34, bladePitch: 38, ...loose, offY: -0.04, offZ: 0.14 }),
    ],
    death: [
      key(0.06, "out", { hipZ: -0.06, lean: -18, twist: 30, headPitch: -20, armYaw: 96, reach: 0.34, gripY: 0.66, bladeYaw: 104, bladePitch: -20, ...loose, offY: 0.16 }),
      key(0.24, "smooth", { hipY: -0.06, lean: 10, twist: 4, tilt: 8, headPitch: 20, headYaw: 0, armYaw: 62, reach: 0.24, gripY: 0.4, bladeYaw: 50, bladePitch: 36, ...loose }),
      key(0.4, "in", { hipY: -0.245, hipZ: -0.02, lean: 14, twist: 0, tilt: 4, headPitch: 30, headYaw: 0, armYaw: 56, reach: 0.2, gripY: 0.3, bladeYaw: 40, bladePitch: 30, twoHanded: 0, offX: -0.24, offY: -0.12, offZ: 0.06, footLX: -0.09, footLZ: -0.2, footRX: 0.1, footRZ: -0.24 }),
      key(0.62, "linear", { hipY: -0.25, hipZ: -0.02, lean: 20, twist: 0, tilt: 0, headPitch: 38, headYaw: 0, armYaw: 54, reach: 0.18, gripY: 0.27, bladeYaw: 40, bladePitch: 30, twoHanded: 0, offX: -0.23, offY: -0.14, offZ: 0.08, footLX: -0.09, footLZ: -0.2, footRX: 0.1, footRZ: -0.24 }),
      key(0.8, "in", { hipY: -0.4, hipZ: 0.05, lean: 87, twist: 4, tilt: 0, headPitch: -8, headYaw: 24, armYaw: 34, reach: 0.44, gripY: 0.05, bladeYaw: 40, bladePitch: 0, twoHanded: 0, offX: -0.24, offY: 0.42, offZ: 0.05, footLX: -0.12, footLZ: -0.36, footRX: 0.12, footRZ: -0.42 }),
      key(1, "out", { hipY: -0.41, hipZ: 0.05, lean: 89, twist: 5, tilt: 0, headPitch: -8, headYaw: 28, armYaw: 34, reach: 0.45, gripY: 0.045, bladeYaw: 40, bladePitch: 0, twoHanded: 0, offX: -0.25, offY: 0.43, offZ: 0.05, footLX: -0.13, footLZ: -0.37, footRX: 0.13, footRZ: -0.43 }),
    ],
    swordDropAt: 0.3,
    sidestepLeft: [
      key(0.3, "out", { hipY: -0.13, tilt: -20, lean: 20, twist: 34, armYaw: 84, reach: 0.27, gripY: 0.42, bladeYaw: 40, bladePitch: 14, footLX: -0.2, footRX: 0.02, footRY: 0.03 }),
      key(1, "smooth", { hipY: -0.09, tilt: 6, lean: 18, twist: 30, armYaw: 76, reach: 0.25, gripY: 0.46, bladeYaw: 26, bladePitch: 12 }),
    ],
    sidestepRight: [
      key(0.3, "out", { hipY: -0.13, tilt: 20, lean: 20, twist: 8, armYaw: 70, reach: 0.27, gripY: 0.42, bladeYaw: 30, bladePitch: 14, footRX: 0.22, footLX: 0, footLY: 0.03 }),
      key(1, "smooth", { hipY: -0.09, tilt: -6, lean: 18, twist: 20, armYaw: 68, reach: 0.25, gripY: 0.46, bladeYaw: 22, bladePitch: 12 }),
    ],
    retreat: [
      key(0.25, "out", { hipY: -0.06, lean: -10, twist: 16, armYaw: 44, reach: 0.28, gripY: 0.56, bladeYaw: 6, bladePitch: -6, offX: -0.32, offY: 0.14, offZ: 0, footLZ: 0.2, footLY: 0.05, footRZ: -0.2 }),
      key(0.6, "in", { hipY: -0.14, lean: 24, twist: 22, armYaw: 58, reach: 0.24, gripY: 0.42, bladeYaw: 8, bladePitch: 12, footLZ: 0.2, footRZ: -0.24 }),
    ],
    rush: [
      key(1, "smooth", { hipY: -0.1, lean: 40, twist: 34, armYaw: 128, reach: 0.31, gripY: 0.44, bladeYaw: 162, bladePitch: 12, headPitch: -26, headYaw: -20, offX: -0.18, offY: 0.12, offZ: 0.2 }),
    ],
  };
}

export function createColossalStates(stance: KnightPose, fierceStance: KnightPose): KnightStates {
  const key = createKeyBuilder(stance);
  const fierce = createKeyBuilder(fierceStance);
  // De pie, dormido sobre el mandoble clavado en el suelo.
  const dormant: KnightPose = {
    ...stance,
    hipY: -0.05, lean: 22, twist: 0, tilt: 0, headPitch: 30, headYaw: 0,
    armYaw: 0, reach: 0.31, gripY: 0.55, bladeYaw: 0, bladePitch: 89, bladeRoll: 90, twoHanded: 1,
    footLX: -0.14, footLZ: 0.02, footRX: 0.14, footRZ: 0,
  };
  const planted = { ...dormant, bladePitch: 89 };
  return {
    dormant,
    awaken: [
      key(0.3, "smooth", { ...planted, headPitch: -10, lean: 16 }),
      key(0.42, "linear", { ...planted, headPitch: -12, lean: 14, hipY: -0.03 }),
      key(0.68, "smooth", { hipY: 0, lean: 6, twist: 8, tilt: 0, armYaw: 24, reach: 0.27, gripY: 0.72, bladeYaw: 14, bladePitch: 30, twoHanded: 1, headPitch: -4 }),
      key(1, "in", {}),
    ],
    transition: [
      key(0.14, "smooth", { ...planted, gripY: 0.64, headPitch: 8, lean: 14 }),
      key(0.2, "in", { ...planted, gripY: 0.53, headPitch: 24, lean: 28, hipY: -0.08 }),
      key(0.5, "linear", { ...planted, gripY: 0.53, headPitch: 34, lean: 34, hipY: -0.11 }),
      // Estallido.
      key(0.56, "out", { ...planted, gripY: 0.55, headPitch: -26, lean: 4, hipY: 0 }),
      key(0.68, "linear", { ...planted, gripY: 0.55, headPitch: -28, lean: 2, hipY: 0 }),
      key(0.86, "smooth", { hipY: 0, lean: -4, twist: 8, tilt: 0, armYaw: 14, reach: 0.18, gripY: 0.9, bladeYaw: 40, bladePitch: -80, twoHanded: 1, headPitch: -10 }),
      fierce(1, "smooth", {}),
    ],
    vulnerable: [
      key(0.09, "out", { hipZ: -0.05, hipY: -0.01, lean: -10, twist: 40, tilt: 14, headPitch: -12, headYaw: -20, armYaw: 86, reach: 0.34, gripY: 0.76, bladeYaw: 108, bladePitch: -44, twoHanded: 0, offX: -0.36, offY: 0.16, offZ: 0.04, footRZ: -0.17 }),
      key(0.28, "smooth", { hipZ: -0.05, hipY: -0.08, lean: 16, twist: 30, tilt: 22, headPitch: 12, headYaw: -12, armYaw: 82, reach: 0.33, gripY: 0.36, bladeYaw: 86, bladePitch: 21, twoHanded: 0, offX: -0.34, offY: 0.04, offZ: 0.1, footRZ: -0.17 }),
      // Hinca una rodilla: la cabeza queda más cerca del suelo.
      key(0.46, "in", { hipZ: -0.03, hipY: -0.18, lean: 40, twist: 10, tilt: 10, headPitch: 18, headYaw: 0, armYaw: 70, reach: 0.29, gripY: 0.25, bladeYaw: 62, bladePitch: 16, twoHanded: 0, offX: -0.24, offY: -0.02, offZ: 0.26, footRZ: -0.2, footLZ: 0.1 }),
      key(0.8, "smooth", { hipZ: -0.03, hipY: -0.185, lean: 43, twist: 9, tilt: 9, headPitch: 20, headYaw: 0, armYaw: 70, reach: 0.29, gripY: 0.25, bladeYaw: 62, bladePitch: 16, twoHanded: 0, offX: -0.24, offY: -0.03, offZ: 0.27, footRZ: -0.2, footLZ: 0.1 }),
      key(1, "smooth", {}),
    ],
    stunned: [
      key(0.25, "out", { hipY: -0.09, lean: 36, tilt: 6, headPitch: 20, gripY: 0.3, bladePitch: 19, offZ: 0.2 }),
    ],
    death: [
      key(0.08, "out", { hipZ: -0.05, lean: -8, twist: 26, headPitch: -16, armYaw: 78, reach: 0.34, gripY: 0.56, bladeYaw: 90, bladePitch: 0, offX: -0.36, offY: 0.14, offZ: 0.02 }),
      key(0.24, "smooth", { hipY: -0.07, lean: 22, twist: 8, tilt: 16, headPitch: 14, armYaw: 64, reach: 0.28, gripY: 0.32, bladeYaw: 62, bladePitch: 18 }),
      key(0.42, "in", { hipY: -0.215, hipZ: -0.02, lean: 28, twist: 0, tilt: 8, headPitch: 22, headYaw: 0, armYaw: 58, reach: 0.24, gripY: 0.24, bladeYaw: 60, bladePitch: 14, offX: -0.27, offY: -0.08, offZ: 0.14, footLX: -0.13, footLZ: -0.16, footRX: 0.14, footRZ: -0.2 }),
      key(0.68, "linear", { hipY: -0.22, hipZ: -0.02, lean: 34, twist: 0, tilt: 2, headPitch: 34, headYaw: 0, armYaw: 56, reach: 0.23, gripY: 0.21, bladeYaw: 60, bladePitch: 14, offX: -0.27, offY: -0.1, offZ: 0.16, footLX: -0.13, footLZ: -0.16, footRX: 0.14, footRZ: -0.2 }),
      key(0.84, "in", { hipY: -0.29, hipZ: 0.05, lean: 82, twist: 6, tilt: 0, headPitch: -10, headYaw: 24, armYaw: 36, reach: 0.46, gripY: 0.06, bladeYaw: 60, bladePitch: 0, offX: -0.3, offY: 0.36, offZ: 0.1, footLX: -0.16, footLZ: -0.3, footRX: 0.16, footRZ: -0.34 }),
      key(1, "out", { hipY: -0.3, hipZ: 0.05, lean: 84, twist: 7, tilt: 0, headPitch: -10, headYaw: 28, armYaw: 36, reach: 0.47, gripY: 0.055, bladeYaw: 60, bladePitch: 0, offX: -0.3, offY: 0.37, offZ: 0.1, footLX: -0.16, footLZ: -0.31, footRX: 0.16, footRZ: -0.35 }),
    ],
    swordDropAt: 0.34,
    sidestepLeft: [key(1, "smooth", {})],
    sidestepRight: [key(1, "smooth", {})],
    retreat: [key(1, "smooth", {})],
    rush: [
      key(1, "smooth", { hipY: -0.06, hipZ: 0.03, lean: 40, twist: 40, tilt: 0, armYaw: 104, reach: 0.31, gripY: 0.3, bladeYaw: 146, bladePitch: 10, headPitch: -24, headYaw: -26, twoHanded: 0, offX: -0.2, offY: 0.06, offZ: 0.26 }),
    ],
  };
}
