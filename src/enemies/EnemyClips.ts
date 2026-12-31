import type { Stride } from "@/characters/HumanoidAnimator";
import { type ClipKey, createKeyBuilder, hold, type Pose, type StrikeClip } from "@/characters/Pose";
import type { EnemyType } from "./EnemyCatalog";

export interface EnemyStrike extends StrikeClip {
  /** Con qué golpea, para dibujar su estela. */
  trail?: "weapon" | "rightClaw" | "leftClaw" | "claws";
  /**
   * Golpe contra el suelo: instante (1 = empieza el golpe, 2 = termina), metros por delante y fuerza,
   * de 0 a 1, con que tiembla todo alrededor.
   */
  impact?: { at: 1 | 2; forward: number; power: number };
  /** Zona que se señala en rojo mientras lo prepara; `radius` es el alcance del ataque si se omite. */
  mark?: { forward: number; radius?: number };
}

export interface EnemyMoves {
  stride: Stride;
  /** En su puesto, en combate y persiguiendo al jugador. */
  calm: Pose;
  guard: Pose;
  chase: Pose;
  /** Agazapado, a la espera de que alguien pase. */
  hidden: Pose;
  /** Acaba de ver al jugador. */
  notice: readonly ClipKey[];
  /** Salto para apartarse, hacia atrás o de lado. */
  hop: readonly ClipKey[];
  /** Tras un parry: el arma sale desviada y tarda en recomponerse. */
  vulnerable: readonly ClipKey[];
  stunned: readonly ClipKey[];
  death: readonly ClipKey[];
  /** Parte de la caída en que suelta el arma. */
  dropAt: number;
  /** Por identificador del ataque. */
  strikes: Readonly<Record<string, EnemyStrike>>;
}

const BASE: Pose = {
  hipX: 0, hipY: 0, hipZ: 0, lean: 0, twist: 0, tilt: 0, headPitch: 0, headYaw: 0,
  armYaw: 60, reach: 0.2, gripY: 0.45, bladeYaw: 0, bladePitch: 0, bladeRoll: 0,
  twoHanded: 0, offX: -0.15, offY: -0.07, offZ: 0.03,
  footLX: -0.07, footLZ: 0, footLY: 0, footRX: 0.07, footRZ: 0, footRY: 0, spin: 0,
};

/** El mismo golpe, aguantado en alto: llega cuando ya parecía que no. */
const delay = (strike: EnemyStrike): EnemyStrike => ({ ...strike, ...hold(strike) });

// --- Acechador: pegado al suelo, rápido y nervioso ------------------------------------------------

const STALKER_GUARD: Pose = {
  ...BASE, hipY: -0.105, hipZ: -0.03, lean: 48, twist: 8, headPitch: -32, headYaw: -7,
  armYaw: 38, reach: 0.27, gripY: 0.34, offX: -0.17, offY: 0.03, offZ: 0.25,
  footLX: -0.09, footLZ: 0.1, footRX: 0.09, footRZ: -0.1,
};
const STALKER_CALM: Pose = {
  ...STALKER_GUARD, hipY: -0.09, lean: 54, twist: 0, headPitch: -26, headYaw: 0,
  armYaw: 40, reach: 0.22, gripY: 0.23, offX: -0.13, offY: -0.06, offZ: 0.25, footLZ: 0.06, footRZ: -0.06,
};
const stalker = createKeyBuilder(STALKER_GUARD);

const CLAW_RIGHT: EnemyStrike = {
  trail: "rightClaw",
  recoverFrom: 0.35,
  keys: [
    stalker(0.6, "smooth", { hipY: -0.13, hipZ: -0.06, lean: 32, twist: 56, tilt: 8, headPitch: -22, headYaw: -48, armYaw: 122, reach: 0.38, gripY: 0.66, offX: -0.08, offY: 0.06, offZ: 0.33 }),
    stalker(0.86, "linear", { hipY: -0.14, hipZ: -0.07, lean: 31, twist: 62, tilt: 9, headPitch: -22, headYaw: -53, armYaw: 128, reach: 0.38, gripY: 0.69, offX: -0.08, offY: 0.06, offZ: 0.33 }),
    stalker(1, "in", { hipY: -0.1, hipZ: 0.08, lean: 50, twist: 8, headYaw: -6, armYaw: 42, reach: 0.44, gripY: 0.52, offX: -0.24, offY: 0.04, offZ: 0.1, footLZ: 0.2, footRZ: -0.16 }),
    stalker(1.9, "linear", { hipY: -0.11, hipZ: 0.08, lean: 55, twist: -46, tilt: -6, headYaw: 38, armYaw: -36, reach: 0.36, gripY: 0.31, offX: -0.28, offY: 0.1, offZ: -0.05, footLZ: 0.2, footRZ: -0.16 }),
    stalker(2.3, "out", { hipY: -0.12, hipZ: 0.06, lean: 54, twist: -54, tilt: -8, headYaw: 45, armYaw: -50, reach: 0.32, gripY: 0.27, offX: -0.28, offY: 0.1, offZ: -0.05, footLZ: 0.2, footRZ: -0.16 }),
  ],
};
const CLAW_LEFT: EnemyStrike = {
  trail: "leftClaw",
  recoverFrom: 0.35,
  keys: [
    stalker(0.6, "smooth", { hipY: -0.13, hipZ: 0.02, lean: 34, twist: -54, tilt: -8, headPitch: -24, headYaw: 46, armYaw: 8, reach: 0.32, gripY: 0.44, offX: -0.34, offY: 0.3, offZ: 0.04, footLZ: 0.02, footRZ: 0.06 }),
    stalker(0.84, "linear", { hipY: -0.14, hipZ: 0.01, lean: 33, twist: -60, tilt: -9, headPitch: -24, headYaw: 51, armYaw: 8, reach: 0.32, gripY: 0.44, offX: -0.35, offY: 0.33, offZ: 0, footLZ: 0.02, footRZ: 0.06 }),
    stalker(1, "in", { hipY: -0.1, hipZ: 0.08, lean: 50, twist: -4, headYaw: 4, armYaw: 70, reach: 0.27, gripY: 0.36, offX: -0.15, offY: 0.14, offZ: 0.4, footLZ: -0.14, footRZ: 0.19 }),
    stalker(1.9, "linear", { hipY: -0.11, hipZ: 0.08, lean: 55, twist: 46, tilt: 6, headYaw: -38, armYaw: 104, reach: 0.27, gripY: 0.4, offX: 0.12, offY: -0.02, offZ: 0.33, footLZ: -0.14, footRZ: 0.19 }),
    stalker(2.3, "out", { hipY: -0.12, hipZ: 0.06, lean: 54, twist: 54, tilt: 8, headYaw: -45, armYaw: 110, reach: 0.27, gripY: 0.4, offX: 0.18, offY: -0.05, offZ: 0.28, footLZ: -0.14, footRZ: 0.19 }),
  ],
};
/** Se yergue con los dos brazos en alto y los deja caer cruzados. */
const CLAW_CROSS: EnemyStrike = {
  trail: "claws",
  recoverFrom: 0.5,
  keys: [
    stalker(0.6, "smooth", { hipY: -0.01, hipZ: -0.06, lean: 6, twist: 0, headPitch: -4, headYaw: 0, armYaw: 66, reach: 0.27, gripY: 1.03, offX: -0.27, offY: 0.42, offZ: 0.04, footRZ: -0.13 }),
    stalker(0.86, "linear", { hipY: 0, hipZ: -0.08, lean: 0, twist: 0, headPitch: 0, headYaw: 0, armYaw: 72, reach: 0.27, gripY: 1.06, offX: -0.28, offY: 0.44, offZ: -0.02, footRZ: -0.13 }),
    stalker(1, "in", { hipY: -0.13, hipZ: 0.09, lean: 56, twist: 0, headYaw: 0, armYaw: 14, reach: 0.43, gripY: 0.42, offX: -0.08, offY: 0.08, offZ: 0.42, footLZ: 0.21, footRZ: -0.18 }),
    stalker(1.7, "out", { hipY: -0.18, hipZ: 0.09, lean: 68, twist: 0, headPitch: -40, headYaw: 0, armYaw: -16, reach: 0.34, gripY: 0.1, offX: 0.08, offY: 0.0, offZ: 0.38, footLZ: 0.21, footRZ: -0.18 }),
    stalker(2.5, "linear", { hipY: -0.185, hipZ: 0.09, lean: 70, twist: 0, headPitch: -40, headYaw: 0, armYaw: -18, reach: 0.33, gripY: 0.09, offX: 0.08, offY: 0, offZ: 0.37, footLZ: 0.21, footRZ: -0.18 }),
  ],
};
/** Se encoge como un muelle y salta con las garras por delante. */
const POUNCE: EnemyStrike = {
  trail: "claws",
  recoverFrom: 0.5,
  impact: { at: 2, forward: 0.4, power: 0.12 },
  keys: [
    stalker(0.62, "smooth", { hipY: -0.24, hipZ: -0.12, lean: 62, twist: 0, headPitch: -52, headYaw: 0, armYaw: 26, reach: 0.27, gripY: 0.08, offX: -0.12, offY: 0.02, offZ: 0.34, footLZ: 0.0, footRZ: -0.1 }),
    stalker(0.9, "linear", { hipY: -0.265, hipZ: -0.15, lean: 60, twist: 0, headPitch: -52, headYaw: 0, armYaw: 26, reach: 0.25, gripY: 0.08, offX: -0.12, offY: 0.0, offZ: 0.33, footLZ: 0.0, footRZ: -0.1 }),
    stalker(1.08, "in", { hipY: -0.02, hipZ: 0.05, lean: 58, twist: 0, headPitch: -46, headYaw: 0, armYaw: 34, reach: 0.34, gripY: 0.72, offX: -0.2, offY: 0.24, offZ: 0.28, footLZ: -0.22, footRZ: -0.3 }),
    stalker(1.45, "out", { hipY: 0.12, hipZ: 0.05, lean: 70, twist: 0, headPitch: -54, headYaw: 0, armYaw: 22, reach: 0.4, gripY: 0.8, offX: -0.16, offY: 0.24, offZ: 0.36, footLZ: -0.26, footLY: 0.24, footRZ: -0.34, footRY: 0.2 }),
    stalker(2, "in", { hipY: -0.17, hipZ: 0.07, lean: 62, twist: 0, headPitch: -44, headYaw: 0, armYaw: 8, reach: 0.4, gripY: 0.16, offX: -0.04, offY: 0.0, offZ: 0.4, footLZ: 0.16, footRZ: -0.12 }),
    stalker(2.5, "out", { hipY: -0.2, hipZ: 0.05, lean: 64, twist: 0, headPitch: -44, headYaw: 0, armYaw: 6, reach: 0.38, gripY: 0.08, offX: -0.04, offY: -0.02, offZ: 0.37, footLZ: 0.16, footRZ: -0.12 }),
  ],
};

// --- Guardián: marcial, con los pies bien plantados -----------------------------------------------

const GUARDIAN_GUARD: Pose = {
  ...BASE, hipY: -0.035, lean: 9, twist: 24, headPitch: -4, headYaw: -21,
  armYaw: 56, reach: 0.27, gripY: 0.52, bladeYaw: -14, bladePitch: -24,
  offX: -0.15, offY: 0.07, offZ: 0.17,
  footLX: -0.085, footLZ: 0.1, footRX: 0.095, footRZ: -0.11,
};
/** Inmóvil, con las manos sobre el pomo del sable clavado. */
const GUARDIAN_CALM: Pose = {
  ...BASE, hipY: -0.004, lean: 3, headPitch: 7,
  armYaw: 3, reach: 0.17, gripY: 0.655, bladeYaw: 0, bladePitch: 89, bladeRoll: 90, twoHanded: 1,
  footLX: -0.09, footLZ: 0.01, footRX: 0.09, footRZ: -0.01,
};
const guardian = createKeyBuilder(GUARDIAN_GUARD);

const SLASH_LEFT: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.45,
  keys: [
    guardian(0.52, "smooth", { hipZ: -0.025, hipY: -0.05, lean: 4, twist: 62, tilt: 6, headYaw: -50, armYaw: 116, reach: 0.31, gripY: 0.68, bladeYaw: 142, bladePitch: -28, bladeRoll: 70, offX: -0.1, offY: 0.13, offZ: 0.23 }),
    guardian(0.87, "linear", { hipZ: -0.035, hipY: -0.055, lean: 3, twist: 69, tilt: 7, headYaw: -56, armYaw: 122, reach: 0.31, gripY: 0.7, bladeYaw: 152, bladePitch: -30, bladeRoll: 70, offX: -0.1, offY: 0.13, offZ: 0.23 }),
    guardian(1, "in", { hipZ: 0.045, hipY: -0.065, lean: 17, twist: 16, headYaw: -10, armYaw: 48, reach: 0.37, gripY: 0.57, bladeYaw: 48, bladePitch: 0, bladeRoll: 88, offX: -0.2, offY: 0.08, offZ: 0.06, footLZ: 0.19, footRZ: -0.15 }),
    guardian(1.9, "linear", { hipZ: 0.05, hipY: -0.07, lean: 19, twist: -42, tilt: -5, headYaw: 30, armYaw: -30, reach: 0.34, gripY: 0.49, bladeYaw: -84, bladePitch: 8, bladeRoll: 90, offX: -0.25, offY: 0.08, offZ: -0.06, footLZ: 0.19, footRZ: -0.15 }),
    guardian(2.35, "out", { hipZ: 0.045, hipY: -0.07, lean: 18, twist: -52, tilt: -6, headYaw: 38, armYaw: -46, reach: 0.3, gripY: 0.47, bladeYaw: -120, bladePitch: 12, bladeRoll: 90, offX: -0.25, offY: 0.08, offZ: -0.06, footLZ: 0.19, footRZ: -0.15 }),
  ],
};
/** Revés que aprovecha dónde quedó el sable. */
const SLASH_RIGHT: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.45,
  keys: [
    guardian(0.6, "smooth", { hipZ: -0.01, hipY: -0.055, lean: 8, twist: -58, tilt: -6, headYaw: 46, armYaw: -52, reach: 0.27, gripY: 0.66, bladeYaw: -146, bladePitch: -24, bladeRoll: 90, offX: -0.22, offY: 0.04, offZ: -0.08, footLZ: 0.15 }),
    guardian(0.86, "linear", { hipZ: -0.015, hipY: -0.06, lean: 7, twist: -64, tilt: -7, headYaw: 51, armYaw: -57, reach: 0.27, gripY: 0.68, bladeYaw: -154, bladePitch: -26, bladeRoll: 90, offX: -0.22, offY: 0.04, offZ: -0.08, footLZ: 0.15 }),
    guardian(1, "in", { hipZ: 0.05, hipY: -0.065, lean: 17, twist: -10, headYaw: 8, armYaw: 0, reach: 0.37, gripY: 0.57, bladeYaw: -40, bladePitch: 0, bladeRoll: 90, offX: -0.22, offY: 0.08, offZ: 0, footLZ: -0.05, footRZ: 0.16 }),
    guardian(1.9, "linear", { hipZ: 0.05, hipY: -0.07, lean: 18, twist: 46, tilt: 5, headYaw: -34, armYaw: 78, reach: 0.36, gripY: 0.52, bladeYaw: 92, bladePitch: 6, bladeRoll: 90, offX: -0.18, offY: 0.1, offZ: 0.12, footLZ: -0.05, footRZ: 0.16 }),
    guardian(2.35, "out", { hipZ: 0.045, hipY: -0.07, lean: 17, twist: 56, tilt: 6, headYaw: -42, armYaw: 96, reach: 0.33, gripY: 0.5, bladeYaw: 126, bladePitch: 10, bladeRoll: 90, offX: -0.18, offY: 0.1, offZ: 0.12, footLZ: -0.05, footRZ: 0.16 }),
  ],
};
const CHOP: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.5,
  impact: { at: 1, forward: 1.9, power: 0.16 },
  keys: [
    guardian(0.5, "smooth", { hipY: 0, hipZ: -0.03, lean: -9, twist: 8, headPitch: 4, headYaw: -6, armYaw: 14, reach: 0.12, gripY: 1.0, bladeYaw: 4, bladePitch: -118, twoHanded: 1, footLZ: 0.07 }),
    guardian(0.88, "linear", { hipY: 0.004, hipZ: -0.042, lean: -14, twist: 8, headPitch: 7, headYaw: -6, armYaw: 14, reach: 0.1, gripY: 1.02, bladeYaw: 4, bladePitch: -132, twoHanded: 1, footLZ: 0.07 }),
    guardian(1, "in", { hipY: -0.09, hipZ: 0.07, lean: 32, twist: 0, headPitch: -16, headYaw: 0, armYaw: 6, reach: 0.34, gripY: 0.5, bladeYaw: 0, bladePitch: 9, twoHanded: 1, footLZ: 0.22, footRZ: -0.17 }),
    guardian(1.5, "out", { hipY: -0.13, hipZ: 0.075, lean: 42, twist: 0, headPitch: -20, headYaw: 0, armYaw: 5, reach: 0.32, gripY: 0.31, bladeYaw: 0, bladePitch: 23, twoHanded: 1, footLZ: 0.22, footRZ: -0.17 }),
    guardian(2.45, "linear", { hipY: -0.13, hipZ: 0.075, lean: 43, twist: 0, headPitch: -18, headYaw: 0, armYaw: 5, reach: 0.32, gripY: 0.305, bladeYaw: 0, bladePitch: 23, twoHanded: 1, footLZ: 0.22, footRZ: -0.17 }),
  ],
};
/** Recoge el sable atrás, muy agachado, y salta para descargarlo con todo su peso. */
const CRUSH: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.6,
  impact: { at: 1, forward: 1.7, power: 0.42 },
  mark: { forward: 1.6, radius: 1.6 },
  keys: [
    guardian(0.3, "smooth", { hipY: -0.15, hipZ: -0.06, lean: 30, twist: 62, headPitch: -12, headYaw: -52, armYaw: 128, reach: 0.31, gripY: 0.33, bladeYaw: 172, bladePitch: 8, bladeRoll: 90, offX: -0.05, offY: 0.1, offZ: 0.27, footLZ: 0.15, footRZ: -0.17 }),
    guardian(0.74, "linear", { hipY: -0.18, hipZ: -0.075, lean: 34, twist: 72, headPitch: -14, headYaw: -60, armYaw: 134, reach: 0.31, gripY: 0.31, bladeYaw: 182, bladePitch: 6, bladeRoll: 90, offX: -0.04, offY: 0.1, offZ: 0.28, footLZ: 0.15, footRZ: -0.17 }),
    guardian(0.9, "out", { hipY: 0.12, hipZ: 0, lean: -12, twist: 6, headPitch: 4, headYaw: -4, armYaw: 10, reach: 0.11, gripY: 1.12, bladeYaw: 0, bladePitch: -122, twoHanded: 1, footLZ: 0.08, footLY: 0.14, footRZ: -0.13, footRY: 0.11 }),
    guardian(1, "in", { hipY: -0.21, hipZ: 0.05, lean: 48, twist: 0, headPitch: -24, headYaw: 0, armYaw: 2, reach: 0.33, gripY: 0.28, bladeYaw: 0, bladePitch: 21, twoHanded: 1, footLZ: 0.22, footRZ: -0.2 }),
    guardian(2.6, "linear", { hipY: -0.215, hipZ: 0.05, lean: 50, twist: 0, headPitch: -16, headYaw: 0, armYaw: 2, reach: 0.33, gripY: 0.27, bladeYaw: 0, bladePitch: 21, twoHanded: 1, footLZ: 0.22, footRZ: -0.2 }),
  ],
};
const LEAP: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.5,
  impact: { at: 2, forward: 1.5, power: 0.26 },
  keys: [
    guardian(0.6, "smooth", { hipY: -0.16, hipZ: -0.05, lean: 28, twist: 34, headPitch: -14, headYaw: -30, armYaw: 104, reach: 0.27, gripY: 0.5, bladeYaw: 150, bladePitch: -22, offX: -0.1, offY: 0.09, offZ: 0.24, footLZ: 0.12, footRZ: -0.15 }),
    guardian(0.9, "linear", { hipY: -0.18, hipZ: -0.06, lean: 31, twist: 36, headPitch: -15, headYaw: -32, armYaw: 107, reach: 0.27, gripY: 0.5, bladeYaw: 153, bladePitch: -23, offX: -0.1, offY: 0.09, offZ: 0.24, footLZ: 0.12, footRZ: -0.15 }),
    guardian(1.08, "in", { hipY: 0, hipZ: 0.02, lean: 16, twist: 10, headYaw: -8, armYaw: 26, reach: 0.15, gripY: 0.94, bladeYaw: 8, bladePitch: -112, twoHanded: 1, footLZ: 0.12, footLY: 0.05, footRZ: -0.24 }),
    guardian(1.5, "out", { hipY: 0.15, hipZ: 0.02, lean: 4, twist: 4, headPitch: -8, headYaw: -3, armYaw: 10, reach: 0.11, gripY: 1.14, bladeYaw: 0, bladePitch: -126, twoHanded: 1, footLZ: 0.16, footLY: 0.2, footRZ: -0.15, footRY: 0.17 }),
    guardian(2, "in", { hipY: -0.18, hipZ: 0.06, lean: 44, twist: 0, headPitch: -22, headYaw: 0, armYaw: 3, reach: 0.33, gripY: 0.33, bladeYaw: 0, bladePitch: 21, twoHanded: 1, footLZ: 0.22, footRZ: -0.2 }),
    guardian(2.5, "linear", { hipY: -0.185, hipZ: 0.06, lean: 46, twist: 0, headPitch: -20, headYaw: 0, armYaw: 3, reach: 0.33, gripY: 0.32, bladeYaw: 0, bladePitch: 21, twoHanded: 1, footLZ: 0.22, footRZ: -0.2 }),
  ],
};

// --- Coloso: cada gesto mueve toneladas -----------------------------------------------------------

const COLOSSUS_GUARD: Pose = {
  ...BASE, hipY: -0.02, lean: 20, twist: 10, headPitch: -12, headYaw: -8,
  armYaw: 58, reach: 0.36, gripY: 0.37, bladeYaw: 22, bladePitch: 22,
  offX: -0.3, offY: -0.03, offZ: 0.17,
  footLX: -0.125, footLZ: 0.07, footRX: 0.13, footRZ: -0.07,
};
/** Encorvado sobre el tronco, como una roca más del paisaje. */
const COLOSSUS_CALM: Pose = {
  ...COLOSSUS_GUARD, hipY: -0.045, lean: 27, twist: 0, headPitch: 14, headYaw: 0,
  armYaw: 42, reach: 0.38, gripY: 0.42, bladeYaw: 10, bladePitch: 52, offX: -0.26, offY: -0.13, offZ: 0.12, footLZ: 0.02, footRZ: 0,
};
const colossus = createKeyBuilder(COLOSSUS_GUARD);

const SLAM: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.5,
  impact: { at: 1, forward: 2.7, power: 0.6 },
  keys: [
    colossus(0.5, "smooth", { hipY: 0.005, hipZ: -0.03, lean: -10, twist: 6, headPitch: 6, headYaw: -4, armYaw: 10, reach: 0.15, gripY: 1.04, bladeYaw: 2, bladePitch: -112, twoHanded: 1 }),
    colossus(0.88, "linear", { hipY: 0.01, hipZ: -0.045, lean: -16, twist: 6, headPitch: 10, headYaw: -4, armYaw: 10, reach: 0.12, gripY: 1.07, bladeYaw: 2, bladePitch: -126, twoHanded: 1 }),
    colossus(1, "in", { hipY: -0.06, hipZ: 0.05, lean: 42, twist: 0, headPitch: -18, headYaw: 0, armYaw: 4, reach: 0.4, gripY: 0.36, bladeYaw: 0, bladePitch: 16, twoHanded: 1, footLZ: 0.13, footRZ: -0.1 }),
    colossus(1.4, "out", { hipY: -0.08, hipZ: 0.05, lean: 48, twist: 0, headPitch: -20, headYaw: 0, armYaw: 4, reach: 0.38, gripY: 0.27, bladeYaw: 0, bladePitch: 18, twoHanded: 1, footLZ: 0.13, footRZ: -0.1 }),
    colossus(2.45, "linear", { hipY: -0.08, hipZ: 0.05, lean: 49, twist: 0, headPitch: -18, headYaw: 0, armYaw: 4, reach: 0.38, gripY: 0.265, bladeYaw: 0, bladePitch: 18, twoHanded: 1, footLZ: 0.13, footRZ: -0.1 }),
  ],
};
const SWEEP: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.5,
  keys: [
    colossus(0.55, "smooth", { hipY: -0.04, hipZ: -0.02, lean: 14, twist: 60, tilt: 7, headYaw: -48, armYaw: 106, reach: 0.4, gripY: 0.5, bladeYaw: 140, bladePitch: -4, bladeRoll: 90, offX: -0.18, offY: 0.03, offZ: 0.27 }),
    colossus(0.88, "linear", { hipY: -0.045, hipZ: -0.03, lean: 13, twist: 68, tilt: 8, headYaw: -55, armYaw: 113, reach: 0.4, gripY: 0.51, bladeYaw: 152, bladePitch: -5, bladeRoll: 90, offX: -0.18, offY: 0.03, offZ: 0.27 }),
    colossus(1, "in", { hipY: -0.06, hipZ: 0.03, lean: 28, twist: 24, headYaw: -18, armYaw: 60, reach: 0.44, gripY: 0.39, bladeYaw: 66, bladePitch: 6, bladeRoll: 90, offX: -0.3, offY: 0.06, offZ: 0.06, footLZ: 0.12 }),
    colossus(1.9, "linear", { hipY: -0.065, hipZ: 0.035, lean: 30, twist: -46, tilt: -6, headYaw: 32, armYaw: -34, reach: 0.41, gripY: 0.36, bladeYaw: -80, bladePitch: 7, bladeRoll: 90, offX: -0.34, offY: 0.1, offZ: -0.08, footLZ: 0.12 }),
    colossus(2.35, "out", { hipY: -0.065, hipZ: 0.03, lean: 28, twist: -56, tilt: -8, headYaw: 40, armYaw: -48, reach: 0.37, gripY: 0.36, bladeYaw: -114, bladePitch: 9, bladeRoll: 90, offX: -0.34, offY: 0.1, offZ: -0.08, footLZ: 0.12 }),
  ],
};
/** Vuelve con el tronco desde donde lo dejó el barrido. */
const SWEEP_BACK: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.5,
  keys: [
    colossus(0.58, "smooth", { hipY: -0.05, hipZ: -0.015, lean: 18, twist: -58, tilt: -7, headYaw: 44, armYaw: -50, reach: 0.36, gripY: 0.47, bladeYaw: -138, bladePitch: -4, bladeRoll: 90, offX: -0.32, offY: 0.06, offZ: -0.06, footLZ: 0.1 }),
    colossus(0.88, "linear", { hipY: -0.055, hipZ: -0.02, lean: 17, twist: -65, tilt: -8, headYaw: 50, armYaw: -56, reach: 0.36, gripY: 0.48, bladeYaw: -148, bladePitch: -5, bladeRoll: 90, offX: -0.32, offY: 0.06, offZ: -0.06, footLZ: 0.1 }),
    colossus(1, "in", { hipY: -0.06, hipZ: 0.03, lean: 28, twist: -18, headYaw: 14, armYaw: -4, reach: 0.43, gripY: 0.4, bladeYaw: -54, bladePitch: 6, bladeRoll: 90, offX: -0.3, offY: 0.06, offZ: 0, footLZ: -0.02, footRZ: 0.1 }),
    colossus(1.9, "linear", { hipY: -0.065, hipZ: 0.035, lean: 29, twist: 44, tilt: 6, headYaw: -32, armYaw: 76, reach: 0.42, gripY: 0.38, bladeYaw: 88, bladePitch: 7, bladeRoll: 90, offX: -0.26, offY: 0.08, offZ: 0.12, footLZ: -0.02, footRZ: 0.1 }),
    colossus(2.35, "out", { hipY: -0.065, hipZ: 0.03, lean: 27, twist: 54, tilt: 8, headYaw: -40, armYaw: 92, reach: 0.39, gripY: 0.38, bladeYaw: 120, bladePitch: 9, bladeRoll: 90, offX: -0.26, offY: 0.08, offZ: 0.12, footLZ: -0.02, footRZ: 0.1 }),
  ],
};
/** Alza el tronco atravesado y golpea el suelo con él y con las dos manos. */
const QUAKE: EnemyStrike = {
  recoverFrom: 0.62,
  impact: { at: 1, forward: 0, power: 1 },
  mark: { forward: 0 },
  keys: [
    colossus(0.22, "smooth", { hipY: -0.09, lean: 36, twist: 0, headPitch: -10, headYaw: 0, armYaw: 40, reach: 0.33, gripY: 0.2, bladeYaw: -88, bladePitch: 0, offX: -0.24, offY: -0.08, offZ: 0.28 }),
    colossus(0.58, "smooth", { hipY: 0.01, hipZ: -0.03, lean: -10, twist: 0, headPitch: -8, headYaw: 0, armYaw: 62, reach: 0.27, gripY: 1.14, bladeYaw: -88, bladePitch: 0, offX: -0.27, offY: 0.52, offZ: 0.06 }),
    colossus(0.9, "linear", { hipY: 0.02, hipZ: -0.045, lean: -17, twist: 0, headPitch: -4, headYaw: 0, armYaw: 66, reach: 0.27, gripY: 1.16, bladeYaw: -88, bladePitch: 0, offX: -0.27, offY: 0.54, offZ: 0.03, footLY: 0.05 }),
    colossus(1, "in", { hipY: -0.13, hipZ: 0.03, lean: 62, twist: 0, headPitch: -30, headYaw: 0, armYaw: 34, reach: 0.42, gripY: 0.09, bladeYaw: -88, bladePitch: 0, offX: -0.24, offY: 0.0, offZ: 0.43, footLX: -0.15, footRX: 0.15 }),
    colossus(2.6, "linear", { hipY: -0.135, hipZ: 0.03, lean: 64, twist: 0, headPitch: -24, headYaw: 0, armYaw: 34, reach: 0.42, gripY: 0.085, bladeYaw: -88, bladePitch: 0, offX: -0.24, offY: -0.01, offZ: 0.43, footLX: -0.15, footRX: 0.15 }),
  ],
};
/** Se lanza con el hombro por delante y aplasta al llegar. */
const CHARGE: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.5,
  impact: { at: 2, forward: 2.2, power: 0.62 },
  keys: [
    colossus(0.6, "smooth", { hipY: -0.075, hipZ: -0.05, lean: 34, twist: 46, headPitch: -22, headYaw: -40, armYaw: 122, reach: 0.38, gripY: 0.42, bladeYaw: 158, bladePitch: 2, offX: -0.2, offY: 0.06, offZ: 0.3, footLZ: 0.09, footRZ: -0.12 }),
    colossus(0.9, "linear", { hipY: -0.09, hipZ: -0.065, lean: 37, twist: 50, headPitch: -24, headYaw: -44, armYaw: 126, reach: 0.38, gripY: 0.42, bladeYaw: 163, bladePitch: 0, offX: -0.2, offY: 0.06, offZ: 0.3, footLZ: 0.09, footRZ: -0.12 }),
    colossus(1.35, "out", { hipY: 0.05, hipZ: 0.04, lean: 30, twist: 30, headPitch: -20, headYaw: -26, armYaw: 70, reach: 0.3, gripY: 0.86, bladeYaw: 100, bladePitch: -56, offX: -0.24, offY: 0.1, offZ: 0.26, footLZ: 0.12, footLY: 0.1, footRZ: -0.16, footRY: 0.08 }),
    colossus(1.62, "linear", { hipY: 0.06, hipZ: 0.04, lean: 14, twist: 12, headPitch: -10, headYaw: -10, armYaw: 16, reach: 0.17, gripY: 1.05, bladeYaw: 6, bladePitch: -106, twoHanded: 1, footLZ: 0.14, footLY: 0.1, footRZ: -0.13, footRY: 0.07 }),
    colossus(2, "in", { hipY: -0.09, hipZ: 0.05, lean: 48, twist: 0, headPitch: -20, headYaw: 0, armYaw: 4, reach: 0.39, gripY: 0.27, bladeYaw: 0, bladePitch: 18, twoHanded: 1, footLZ: 0.14, footRZ: -0.11 }),
    colossus(2.5, "linear", { hipY: -0.095, hipZ: 0.05, lean: 50, twist: 0, headPitch: -18, headYaw: 0, armYaw: 4, reach: 0.38, gripY: 0.26, bladeYaw: 0, bladePitch: 18, twoHanded: 1, footLZ: 0.14, footRZ: -0.11 }),
  ],
};

// --- Espectro: ingrávido, dirige la luz con el báculo ---------------------------------------------

const SPECTRE_GUARD: Pose = {
  ...BASE, lean: 7, twist: 16, headPitch: -4, headYaw: -14,
  armYaw: 52, reach: 0.27, gripY: 0.56, bladeYaw: -6, bladePitch: -62,
  offX: -0.12, offY: 0.13, offZ: 0.21,
  footLX: -0.024, footLZ: -0.05, footLY: 0.02, footRX: 0.024, footRZ: -0.12, footRY: 0.04,
};
const SPECTRE_CALM: Pose = {
  ...SPECTRE_GUARD, lean: 3, twist: 6, headPitch: 8, headYaw: -4, armYaw: 48, reach: 0.21, gripY: 0.54,
  bladeYaw: 0, bladePitch: -88, offX: -0.1, offY: 0.06, offZ: 0.15,
};
const SPECTRE_CHASE: Pose = {
  ...SPECTRE_GUARD, lean: 26, headPitch: -16, armYaw: 66, reach: 0.25, bladePitch: -40, offX: -0.2, offY: 0.05, offZ: 0.04,
  footLZ: -0.26, footLY: 0.1, footRZ: -0.34, footRY: 0.13,
};
const spectre = createKeyBuilder(SPECTRE_GUARD);

const TOUCH: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.45,
  keys: [
    spectre(0.52, "smooth", { hipZ: -0.04, lean: 0, twist: 60, tilt: 6, headYaw: -48, armYaw: 112, reach: 0.31, gripY: 0.7, bladeYaw: 138, bladePitch: -34, offX: -0.08, offY: 0.15, offZ: 0.25 }),
    spectre(0.86, "linear", { hipZ: -0.055, lean: -2, twist: 67, tilt: 7, headYaw: -54, armYaw: 118, reach: 0.31, gripY: 0.72, bladeYaw: 148, bladePitch: -36, offX: -0.08, offY: 0.15, offZ: 0.25 }),
    spectre(1, "in", { hipZ: 0.05, lean: 16, twist: 14, headYaw: -10, armYaw: 46, reach: 0.38, gripY: 0.58, bladeYaw: 46, bladePitch: -2, offX: -0.24, offY: 0.1, offZ: 0.02, footLZ: -0.14, footRZ: -0.2 }),
    spectre(1.9, "linear", { hipZ: 0.05, lean: 18, twist: -44, headYaw: 32, armYaw: -30, reach: 0.35, gripY: 0.5, bladeYaw: -84, bladePitch: 6, offX: -0.28, offY: 0.14, offZ: -0.1, footLZ: -0.14, footRZ: -0.2 }),
    spectre(2.35, "out", { hipZ: 0.04, lean: 17, twist: -54, headYaw: 40, armYaw: -44, reach: 0.31, gripY: 0.49, bladeYaw: -114, bladePitch: 8, offX: -0.28, offY: 0.14, offZ: -0.1, footLZ: -0.14, footRZ: -0.2 }),
  ],
};
/** Se pliega sobre el báculo, acumula la luz y se abre de golpe. */
const NOVA: EnemyStrike = {
  recoverFrom: 0.5,
  impact: { at: 1, forward: 0, power: 0.3 },
  mark: { forward: 0 },
  keys: [
    spectre(0.35, "smooth", { hipY: -0.02, lean: 26, twist: 0, headPitch: 22, headYaw: 0, armYaw: 12, reach: 0.19, gripY: 0.58, bladeYaw: 0, bladePitch: -88, offX: 0.0, offY: 0.1, offZ: 0.17, footLZ: 0.02, footLY: 0.14, footRZ: -0.02, footRY: 0.17 }),
    spectre(0.9, "linear", { hipY: 0.05, lean: 36, twist: 0, headPitch: 30, headYaw: 0, armYaw: 12, reach: 0.17, gripY: 0.62, bladeYaw: 0, bladePitch: -88, offX: 0.0, offY: 0.09, offZ: 0.16, footLZ: 0.05, footLY: 0.24, footRZ: 0, footRY: 0.27 }),
    spectre(1, "out", { hipY: 0.07, lean: -22, twist: 0, headPitch: -20, headYaw: 0, armYaw: 84, reach: 0.38, gripY: 0.9, bladeYaw: 78, bladePitch: -58, offX: -0.42, offY: 0.3, offZ: 0.02, footLZ: -0.1, footRZ: -0.16 }),
    spectre(2.4, "smooth", { hipY: 0.0, lean: -10, twist: 0, headPitch: -8, headYaw: 0, armYaw: 80, reach: 0.34, gripY: 0.66, bladeYaw: 66, bladePitch: -40, offX: -0.36, offY: 0.14, offZ: 0.06 }),
  ],
};
/** Alza el báculo, reúne la luz en la punta y la arroja. */
const ORB: EnemyStrike = {
  recoverFrom: 0.4,
  keys: [
    spectre(0.45, "smooth", { hipY: 0.02, hipZ: -0.03, lean: -8, twist: 26, headYaw: -20, armYaw: 48, reach: 0.22, gripY: 0.92, bladeYaw: 10, bladePitch: -82, offX: -0.16, offY: 0.26, offZ: 0.2 }),
    spectre(0.86, "linear", { hipY: 0.04, hipZ: -0.05, lean: -13, twist: 34, headYaw: -27, armYaw: 62, reach: 0.21, gripY: 0.95, bladeYaw: 40, bladePitch: -106, offX: -0.14, offY: 0.27, offZ: 0.22 }),
    spectre(1, "in", { hipZ: 0.05, lean: 20, twist: -18, headYaw: 14, headPitch: -8, armYaw: 8, reach: 0.4, gripY: 0.66, bladeYaw: 0, bladePitch: -4, offX: -0.24, offY: 0.06, offZ: -0.1, footLZ: -0.16, footRZ: -0.24 }),
    spectre(2.3, "linear", { hipZ: 0.045, lean: 19, twist: -20, headYaw: 16, headPitch: -8, armYaw: 6, reach: 0.4, gripY: 0.64, bladeYaw: -2, bladePitch: 0, offX: -0.24, offY: 0.05, offZ: -0.1, footLZ: -0.14, footRZ: -0.22 }),
  ],
};

const [ORB_RAISE, ORB_CHARGE, ORB_THROW, ORB_END] = ORB.keys;
/** Recoge el báculo a medias entre un orbe y el siguiente. */
const ORB_RELOAD = { hipY: 0.02, hipZ: 0, lean: 4, twist: 20, headYaw: -14, armYaw: 40, reach: 0.26, gripY: 0.82, bladeYaw: 14, bladePitch: -62, offX: -0.2, offY: 0.16, offZ: 0.08 };
/** Tres lanzamientos seguidos, a golpe de báculo. */
const VOLLEY: EnemyStrike = {
  recoverFrom: 0.4,
  keys: [
    ORB_RAISE, ORB_CHARGE, ORB_THROW,
    spectre(1.22, "smooth", ORB_RELOAD), { ...ORB_THROW, at: 1.34 },
    spectre(1.56, "smooth", ORB_RELOAD), { ...ORB_THROW, at: 1.68 },
    ORB_END,
  ],
};
/** Barre el aire con el báculo y siembra un abanico de orbes. */
const FAN: EnemyStrike = {
  trail: "weapon",
  recoverFrom: 0.45,
  keys: [
    spectre(0.45, "smooth", { hipY: 0.03, hipZ: -0.04, lean: -6, twist: 62, tilt: 6, headYaw: -50, armYaw: 112, reach: 0.3, gripY: 0.9, bladeYaw: 128, bladePitch: -46, offX: -0.3, offY: 0.2, offZ: 0.12 }),
    spectre(0.88, "linear", { hipY: 0.05, hipZ: -0.055, lean: -9, twist: 72, tilt: 8, headYaw: -58, armYaw: 120, reach: 0.3, gripY: 0.94, bladeYaw: 142, bladePitch: -50, offX: -0.32, offY: 0.22, offZ: 0.1 }),
    spectre(1, "in", { hipZ: 0.05, lean: 16, twist: 4, headYaw: -2, armYaw: 28, reach: 0.4, gripY: 0.68, bladeYaw: 18, bladePitch: -6, offX: -0.28, offY: 0.1, offZ: -0.04, footLZ: -0.14, footRZ: -0.22 }),
    spectre(1.8, "out", { hipZ: 0.05, lean: 17, twist: -46, headYaw: 34, armYaw: -36, reach: 0.36, gripY: 0.62, bladeYaw: -88, bladePitch: 2, offX: -0.3, offY: 0.14, offZ: -0.1, footLZ: -0.14, footRZ: -0.22 }),
    spectre(2.4, "linear", { hipZ: 0.04, lean: 15, twist: -50, headYaw: 38, armYaw: -40, reach: 0.34, gripY: 0.6, bladeYaw: -98, bladePitch: 4, offX: -0.3, offY: 0.14, offZ: -0.1, footLZ: -0.12, footRZ: -0.2 }),
  ],
};

export const ENEMY_MOVES: Record<EnemyType, EnemyMoves> = {
  stalker: {
    stride: { length: 0.25, lift: 0.06, runLift: 0.13, maxCadence: 2.9, sway: 2 },
    calm: STALKER_CALM,
    guard: STALKER_GUARD,
    chase: {
      ...STALKER_GUARD, hipY: -0.08, lean: 64, headPitch: -44, twist: 0, headYaw: 0,
      armYaw: 122, reach: 0.26, gripY: 0.4, offX: -0.16, offY: -0.04, offZ: -0.06,
    },
    hidden: {
      ...STALKER_GUARD, hipY: -0.27, hipZ: -0.1, lean: 80, twist: 0, headPitch: -38, headYaw: 0,
      armYaw: 24, reach: 0.3, gripY: 0.03, offX: -0.14, offY: 0.04, offZ: 0.27, footLX: -0.11, footLZ: 0.04, footRX: 0.11, footRZ: -0.04,
    },
    // Se yergue, abre los brazos y chilla.
    notice: [
      stalker(0.35, "out", { hipY: -0.03, hipZ: -0.05, lean: 14, twist: 0, headPitch: -20, headYaw: 0, armYaw: 78, reach: 0.34, gripY: 0.62, offX: -0.34, offY: 0.18, offZ: 0.08 }),
      stalker(0.7, "linear", { hipY: -0.03, hipZ: -0.05, lean: 12, twist: 0, headPitch: -24, headYaw: 0, armYaw: 82, reach: 0.35, gripY: 0.65, offX: -0.36, offY: 0.2, offZ: 0.06 }),
    ],
    // Bote felino, siempre de cara al jugador.
    hop: [
      stalker(0.14, "out", { hipY: -0.17, lean: 44, twist: 0, headPitch: -30, headYaw: 0, armYaw: 60, reach: 0.3, gripY: 0.3, offX: -0.24, offY: 0, offZ: 0.2 }),
      stalker(0.5, "out", { hipY: 0.03, hipZ: 0.03, lean: 38, twist: 0, headPitch: -28, headYaw: 0, armYaw: 76, reach: 0.34, gripY: 0.5, offX: -0.32, offY: 0.16, offZ: 0.1, footLZ: 0.2, footLY: 0.15, footRZ: 0.06, footRY: 0.12 }),
      stalker(0.86, "in", { hipY: -0.21, lean: 58, twist: 0, headPitch: -42, headYaw: 0, armYaw: 40, reach: 0.3, gripY: 0.1, offX: -0.18, offY: 0, offZ: 0.3, footLZ: 0.16, footRZ: -0.12 }),
      stalker(1, "smooth", { hipY: -0.17, lean: 54 }),
    ],
    vulnerable: [
      stalker(0.08, "out", { hipY: -0.03, hipZ: -0.12, lean: 2, twist: 34, tilt: 14, headPitch: -26, headYaw: 10, armYaw: 108, reach: 0.36, gripY: 0.86, offX: -0.34, offY: 0.28, offZ: 0, footRZ: -0.24 }),
      stalker(0.28, "smooth", { hipY: -0.16, hipZ: -0.09, lean: 40, twist: 20, tilt: 12, headPitch: 14, headYaw: 6, armYaw: 72, reach: 0.31, gripY: 0.16, offX: -0.24, offY: 0.0, offZ: 0.22, footRZ: -0.22 }),
      stalker(0.55, "smooth", { hipY: -0.2, hipZ: -0.07, lean: 56, twist: 8, tilt: 6, headPitch: 18, headYaw: -8, armYaw: 56, reach: 0.31, gripY: 0.05, offX: -0.18, offY: 0.0, offZ: 0.3, footRZ: -0.2 }),
      stalker(0.82, "smooth", { hipY: -0.2, hipZ: -0.07, lean: 58, twist: 4, tilt: -4, headPitch: 12, headYaw: 10, armYaw: 54, reach: 0.31, gripY: 0.05, offX: -0.18, offY: 0.0, offZ: 0.3, footRZ: -0.2 }),
      stalker(1, "in", {}),
    ],
    stunned: [stalker(1, "out", { hipY: -0.17, lean: 58, tilt: 8, headPitch: 14, headYaw: 12, armYaw: 60, reach: 0.28, gripY: 0.12, offX: -0.2, offY: 0, offZ: 0.26 })],
    // Encaja el último golpe, se le doblan las patas y cae de costado.
    death: [
      stalker(0.12, "out", { hipY: -0.03, hipZ: -0.1, lean: 0, twist: 28, tilt: 8, headPitch: -34, headYaw: 0, armYaw: 98, reach: 0.36, gripY: 0.76, offX: -0.34, offY: 0.24, offZ: 0 }),
      stalker(0.42, "in", { hipY: -0.24, hipZ: -0.06, lean: 38, twist: 16, tilt: 30, headPitch: 4, headYaw: 0, armYaw: 78, reach: 0.34, gripY: 0.14, offX: -0.2, offY: -0.02, offZ: 0.22, footRZ: -0.18 }),
      stalker(0.78, "in", { hipY: -0.385, hipZ: 0, lean: 76, twist: 24, tilt: 30, headPitch: 22, headYaw: 10, armYaw: 54, reach: 0.42, gripY: 0.03, offX: -0.1, offY: 0.16, offZ: 0.1, footLX: -0.03, footLZ: -0.24, footRX: 0.18, footRZ: -0.3 }),
      stalker(1, "out", { hipY: -0.395, hipZ: 0, lean: 80, twist: 26, tilt: 32, headPitch: 24, headYaw: 12, armYaw: 54, reach: 0.42, gripY: 0.025, offX: -0.1, offY: 0.16, offZ: 0.11, footLX: -0.03, footLZ: -0.26, footRX: 0.18, footRZ: -0.32 }),
    ],
    dropAt: 1,
    strikes: {
      stalker_claw: CLAW_RIGHT,
      stalker_claw_left: CLAW_LEFT,
      stalker_claw_right: CLAW_RIGHT,
      stalker_claw_end: CLAW_CROSS,
      stalker_claw_late: delay(CLAW_CROSS),
      stalker_pounce: POUNCE,
      stalker_pounce_end: POUNCE,
    },
  },
  guardian: {
    stride: { length: 0.19, lift: 0.06, runLift: 0.11, maxCadence: 2.1, sway: 2.2 },
    calm: GUARDIAN_CALM,
    guard: GUARDIAN_GUARD,
    chase: { ...GUARDIAN_GUARD, lean: 19, twist: 14, headPitch: -10, headYaw: -12, armYaw: 98, reach: 0.27, gripY: 0.44, bladeYaw: 156, bladePitch: 6, offX: -0.16, offY: 0.04, offZ: 0.1 },
    hidden: { ...GUARDIAN_CALM, hipY: -0.2, lean: 26, headPitch: 20, gripY: 0.655, footLZ: 0.12, footRZ: -0.18 },
    // Arranca el sable del suelo y lo apunta al intruso.
    notice: [
      guardian(0.4, "out", { hipY: -0.01, lean: -2, twist: 18, headPitch: -8, headYaw: -16, armYaw: 40, reach: 0.27, gripY: 0.84, bladeYaw: 6, bladePitch: -62, offX: -0.18, offY: 0, offZ: 0.08 }),
      guardian(0.75, "smooth", { hipY: -0.03, lean: 8, twist: -6, headPitch: -6, headYaw: 4, armYaw: 18, reach: 0.34, gripY: 0.7, bladeYaw: 0, bladePitch: -4, offX: -0.18, offY: 0.02, offZ: 0.04 }),
    ],
    // Paso atrás sin bajar el sable.
    hop: [
      guardian(0.16, "out", { hipY: -0.09, lean: 17, footLZ: 0.16, footRZ: -0.08 }),
      guardian(0.5, "out", { hipY: 0, hipZ: 0.03, lean: 1, twist: 30, headYaw: -26, armYaw: 66, gripY: 0.56, footLZ: 0.22, footLY: 0.07, footRZ: 0.03, footRY: 0.06 }),
      guardian(0.86, "in", { hipY: -0.11, lean: 21, footLZ: 0.17, footRZ: -0.19 }),
      guardian(1, "smooth", { hipY: -0.07, lean: 14 }),
    ],
    vulnerable: [
      guardian(0.08, "out", { hipY: -0.03, hipZ: -0.08, lean: -18, twist: 50, tilt: 12, headPitch: -14, headYaw: -28, armYaw: 104, reach: 0.36, gripY: 0.86, bladeYaw: 126, bladePitch: -46, offX: -0.3, offY: 0.2, offZ: 0.02, footRZ: -0.27, footLY: 0.03 }),
      guardian(0.26, "smooth", { hipY: -0.09, hipZ: -0.09, lean: 6, twist: 36, tilt: 14, headPitch: 14, headYaw: -18, armYaw: 92, reach: 0.34, gripY: 0.42, bladeYaw: 100, bladePitch: 34, offX: -0.28, offY: 0.04, offZ: 0.08, footRZ: -0.25 }),
      guardian(0.5, "smooth", { hipY: -0.15, hipZ: -0.06, lean: 32, twist: 16, tilt: 7, headPitch: 26, headYaw: -6, armYaw: 72, reach: 0.29, gripY: 0.33, bladeYaw: 62, bladePitch: 30, offX: -0.2, offY: -0.05, offZ: 0.18, footRZ: -0.23 }),
      guardian(0.82, "smooth", { hipY: -0.155, hipZ: -0.05, lean: 35, twist: 12, tilt: 4, headPitch: 28, headYaw: -4, armYaw: 70, reach: 0.28, gripY: 0.32, bladeYaw: 58, bladePitch: 30, offX: -0.19, offY: -0.07, offZ: 0.2, footRZ: -0.23 }),
      guardian(1, "in", {}),
    ],
    stunned: [guardian(1, "out", { hipY: -0.09, lean: 27, twist: 6, tilt: 6, headPitch: 24, headYaw: 0, armYaw: 62, reach: 0.25, gripY: 0.38, bladeYaw: 36, bladePitch: 36, offX: -0.21, offY: -0.04, offZ: 0.15 })],
    death: [
      guardian(0.1, "out", { hipZ: -0.06, hipY: -0.03, lean: -17, twist: 30, headPitch: -20, armYaw: 96, reach: 0.34, gripY: 0.66, bladeYaw: 104, bladePitch: -20, offX: -0.3, offY: 0.17, offZ: 0.04 }),
      guardian(0.38, "in", { hipY: -0.24, hipZ: -0.02, lean: 12, twist: 4, tilt: 4, headPitch: 28, headYaw: 0, armYaw: 62, reach: 0.24, gripY: 0.3, bladeYaw: 46, bladePitch: 28, offX: -0.23, offY: -0.1, offZ: 0.06, footLZ: -0.18, footRZ: -0.22 }),
      guardian(0.55, "linear", { hipY: -0.243, hipZ: -0.02, lean: 20, twist: 0, tilt: 2, headPitch: 36, headYaw: 0, armYaw: 60, reach: 0.22, gripY: 0.26, bladeYaw: 46, bladePitch: 28, offX: -0.22, offY: -0.12, offZ: 0.08, footLZ: -0.18, footRZ: -0.22 }),
      guardian(0.84, "in", { hipY: -0.39, hipZ: 0.05, lean: 85, twist: 6, tilt: 0, headPitch: -4, headYaw: 26, armYaw: 36, reach: 0.44, gripY: 0.05, offX: -0.24, offY: 0.4, offZ: 0.05, footLX: -0.11, footLZ: -0.35, footRX: 0.12, footRZ: -0.41 }),
      guardian(1, "out", { hipY: -0.4, hipZ: 0.05, lean: 88, twist: 7, tilt: 0, headPitch: -4, headYaw: 30, armYaw: 36, reach: 0.45, gripY: 0.045, offX: -0.25, offY: 0.41, offZ: 0.05, footLX: -0.12, footLZ: -0.36, footRX: 0.13, footRZ: -0.42 }),
    ],
    dropAt: 0.4,
    strikes: {
      guardian_slash: SLASH_LEFT,
      guardian_slash_back: SLASH_RIGHT,
      guardian_slash_end: SLASH_RIGHT,
      guardian_slash_late: delay(SLASH_LEFT),
      guardian_dash_cut: SLASH_LEFT,
      guardian_overhead: CHOP,
      guardian_overhead_late: delay(CHOP),
      guardian_crush: CRUSH,
      guardian_leap: LEAP,
    },
  },
  colossus: {
    stride: { length: 0.16, lift: 0.055, maxCadence: 1.25, sway: 5 },
    calm: COLOSSUS_CALM,
    guard: COLOSSUS_GUARD,
    chase: { ...COLOSSUS_GUARD, lean: 27, headPitch: -18, armYaw: 72, bladeYaw: 40 },
    hidden: { ...COLOSSUS_CALM, hipY: -0.12, lean: 44, headPitch: 24 },
    // Endereza la espalda y se golpea el pecho.
    notice: [
      colossus(0.4, "smooth", { hipY: 0, lean: -4, twist: 6, headPitch: -16, headYaw: 0, armYaw: 72, reach: 0.38, gripY: 0.46, offX: -0.34, offY: 0.24, offZ: 0.14 }),
      colossus(0.62, "in", { hipY: 0, lean: -2, twist: 12, headPitch: -20, headYaw: -4, armYaw: 72, reach: 0.38, gripY: 0.46, offX: -0.06, offY: 0.16, offZ: 0.27 }),
      colossus(0.85, "linear", { hipY: 0, lean: 0, twist: 12, headPitch: -20, headYaw: -4, armYaw: 72, reach: 0.38, gripY: 0.46, offX: -0.07, offY: 0.15, offZ: 0.27 }),
    ],
    hop: [],
    vulnerable: [
      colossus(0.1, "out", { hipY: 0, hipZ: -0.05, lean: -12, twist: 36, tilt: 13, headPitch: -10, headYaw: -16, armYaw: 92, reach: 0.4, gripY: 0.84, bladeYaw: 112, bladePitch: -44, offX: -0.38, offY: 0.2, offZ: 0.04, footRZ: -0.14 }),
      colossus(0.3, "smooth", { hipY: -0.05, hipZ: -0.04, lean: 16, twist: 26, tilt: 18, headPitch: 14, headYaw: -10, armYaw: 86, reach: 0.4, gripY: 0.36, bladeYaw: 84, bladePitch: 24, offX: -0.34, offY: 0.04, offZ: 0.14, footRZ: -0.14 }),
      colossus(0.48, "in", { hipY: -0.135, hipZ: -0.02, lean: 42, twist: 10, tilt: 8, headPitch: 18, headYaw: 0, armYaw: 70, reach: 0.38, gripY: 0.24, bladeYaw: 58, bladePitch: 12, offX: -0.27, offY: -0.02, offZ: 0.32, footRZ: -0.16, footLZ: 0.08 }),
      colossus(0.82, "smooth", { hipY: -0.14, hipZ: -0.02, lean: 45, twist: 9, tilt: 7, headPitch: 20, headYaw: 0, armYaw: 70, reach: 0.38, gripY: 0.24, bladeYaw: 58, bladePitch: 12, offX: -0.27, offY: -0.03, offZ: 0.33, footRZ: -0.16, footLZ: 0.08 }),
      colossus(1, "smooth", {}),
    ],
    stunned: [colossus(1, "out", { hipY: -0.07, lean: 38, tilt: 7, headPitch: 22, headYaw: 0, gripY: 0.3, bladePitch: 14, offX: -0.28, offY: -0.04, offZ: 0.24 })],
    death: [
      colossus(0.12, "out", { hipZ: -0.05, lean: -8, twist: 22, headPitch: -14, armYaw: 82, reach: 0.4, gripY: 0.6, bladeYaw: 86, bladePitch: -8, offX: -0.38, offY: 0.16, offZ: 0.04 }),
      colossus(0.42, "in", { hipY: -0.165, hipZ: -0.02, lean: 26, twist: 4, tilt: 7, headPitch: 20, headYaw: 0, armYaw: 64, reach: 0.34, gripY: 0.25, bladeYaw: 54, bladePitch: 10, offX: -0.28, offY: -0.08, offZ: 0.18, footLZ: -0.12, footRZ: -0.16 }),
      colossus(0.6, "linear", { hipY: -0.17, hipZ: -0.02, lean: 32, twist: 0, tilt: 2, headPitch: 28, headYaw: 0, armYaw: 62, reach: 0.33, gripY: 0.22, bladeYaw: 54, bladePitch: 10, offX: -0.28, offY: -0.1, offZ: 0.2, footLZ: -0.12, footRZ: -0.16 }),
      colossus(0.84, "in", { hipY: -0.21, hipZ: 0.05, lean: 80, twist: 6, tilt: 0, headPitch: -8, headYaw: 18, armYaw: 40, reach: 0.5, gripY: 0.08, offX: -0.32, offY: 0.36, offZ: 0.12, footLX: -0.16, footLZ: -0.24, footRX: 0.16, footRZ: -0.28 }),
      colossus(1, "out", { hipY: -0.22, hipZ: 0.05, lean: 83, twist: 7, tilt: 0, headPitch: -8, headYaw: 20, armYaw: 40, reach: 0.5, gripY: 0.075, offX: -0.32, offY: 0.37, offZ: 0.12, footLX: -0.16, footLZ: -0.25, footRX: 0.16, footRZ: -0.29 }),
    ],
    dropAt: 0.44,
    strikes: {
      colossus_slam: SLAM,
      colossus_slam_link: SLAM,
      colossus_sweep: SWEEP,
      colossus_sweep_back: SWEEP_BACK,
      colossus_sweep_end: SWEEP_BACK,
      colossus_quake: QUAKE,
      colossus_charge: CHARGE,
    },
  },
  spectre: {
    stride: { length: 0.1, lift: 0, maxCadence: 1, sway: 0 },
    calm: SPECTRE_CALM,
    guard: SPECTRE_GUARD,
    chase: SPECTRE_CHASE,
    hidden: SPECTRE_CALM,
    // Alza la máscara y abre los brazos.
    notice: [
      spectre(0.45, "out", { hipY: 0.04, lean: -8, twist: 0, headPitch: -10, headYaw: 0, armYaw: 76, reach: 0.32, gripY: 0.68, bladeYaw: 30, bladePitch: -76, offX: -0.32, offY: 0.18, offZ: 0.1 }),
      spectre(0.75, "linear", { hipY: 0.05, lean: -10, twist: 0, headPitch: -12, headYaw: 0, armYaw: 78, reach: 0.33, gripY: 0.7, bladeYaw: 34, bladePitch: -76, offX: -0.34, offY: 0.2, offZ: 0.08 }),
    ],
    // Se deja llevar hacia atrás, con el manto por delante.
    hop: [
      spectre(0.3, "out", { hipY: 0.03, lean: -15, headPitch: 7, armYaw: 40, reach: 0.22, gripY: 0.66, bladePitch: -82, offX: -0.1, offY: 0.16, offZ: 0.2, footLZ: 0.18, footLY: 0.08, footRZ: 0.12, footRY: 0.12 }),
      spectre(0.72, "linear", { hipY: 0.03, lean: -17, headPitch: 8, armYaw: 38, reach: 0.22, gripY: 0.68, bladePitch: -84, offX: -0.1, offY: 0.17, offZ: 0.2, footLZ: 0.21, footLY: 0.1, footRZ: 0.15, footRY: 0.14 }),
      spectre(1, "smooth", {}),
    ],
    vulnerable: [
      spectre(0.1, "out", { hipY: 0.03, hipZ: -0.12, lean: -28, twist: 40, tilt: 18, headPitch: -20, headYaw: -10, armYaw: 104, reach: 0.36, gripY: 0.82, bladeYaw: 120, bladePitch: -50, offX: -0.34, offY: 0.22, offZ: 0, footLZ: 0.1, footRZ: 0.06, footLY: 0.05, footRY: 0.08 }),
      spectre(0.36, "smooth", { hipY: -0.1, hipZ: -0.06, lean: 22, twist: 20, tilt: 12, headPitch: 24, headYaw: 0, armYaw: 78, reach: 0.28, gripY: 0.38, bladeYaw: 70, bladePitch: 34, offX: -0.2, offY: -0.04, offZ: 0.14 }),
      spectre(0.8, "smooth", { hipY: -0.13, hipZ: -0.04, lean: 34, twist: 12, tilt: -6, headPitch: 28, headYaw: 6, armYaw: 72, reach: 0.27, gripY: 0.34, bladeYaw: 60, bladePitch: 34, offX: -0.17, offY: -0.05, offZ: 0.18 }),
      spectre(1, "in", {}),
    ],
    stunned: [spectre(1, "out", { hipY: -0.08, lean: 28, tilt: 10, headPitch: 24, headYaw: 0, armYaw: 64, reach: 0.25, gripY: 0.42, bladeYaw: 40, bladePitch: 24, offX: -0.18, offY: -0.03, offZ: 0.16 })],
    // La luz lo abandona y el manto se desploma vacío.
    death: [
      spectre(0.32, "out", { hipY: 0.1, lean: -26, twist: 0, headPitch: -30, headYaw: 0, armYaw: 90, reach: 0.36, gripY: 0.8, bladeYaw: 84, bladePitch: -40, offX: -0.38, offY: 0.22, offZ: 0 }),
      spectre(0.5, "linear", { hipY: 0.1, lean: -28, twist: 0, headPitch: -34, headYaw: 0, armYaw: 92, reach: 0.36, gripY: 0.8, bladeYaw: 84, bladePitch: -30, offX: -0.38, offY: 0.2, offZ: 0 }),
      spectre(0.86, "in", { hipY: -0.33, lean: 40, twist: 10, headPitch: 40, headYaw: 0, armYaw: 60, reach: 0.24, gripY: 0.1, offX: -0.16, offY: -0.04, offZ: 0.16, footLX: -0.06, footLZ: -0.2, footLY: 0, footRX: 0.08, footRZ: -0.26, footRY: 0 }),
      spectre(1, "out", { hipY: -0.4, lean: 66, twist: 14, headPitch: 34, headYaw: 14, armYaw: 56, reach: 0.3, gripY: 0.03, offX: -0.16, offY: 0.02, offZ: 0.16, footLX: -0.08, footLZ: -0.24, footLY: 0, footRX: 0.1, footRZ: -0.3, footRY: 0 }),
    ],
    dropAt: 0.5,
    strikes: {
      spectre_touch: TOUCH,
      spectre_nova: NOVA,
      spectre_orb: ORB,
      spectre_orb_ahead: ORB,
      spectre_volley: VOLLEY,
      spectre_fan: FAN,
    },
  },
};
