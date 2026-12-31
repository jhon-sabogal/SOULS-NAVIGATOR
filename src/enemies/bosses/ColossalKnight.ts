import type { AttackDefinition } from "@/combat/AttackTypes";
import type { BossDefinition, BossManeuver, BossStrike } from "./BossTypes";
import { createKeyBuilder, type KnightPose, type StrikeClip } from "./KnightPose";
import { createColossalStates } from "./KnightStates";

/** Guardia de la primera fase: encorvado por el peso, con el mandoble casi arrastrando. */
const STANCE: KnightPose = {
  hipX: 0, hipY: -0.035, hipZ: 0,
  lean: 24, twist: 12, tilt: 4, headPitch: -8, headYaw: -8,
  armYaw: 58, reach: 0.26, gripY: 0.34,
  bladeYaw: 30, bladePitch: 21, bladeRoll: 0,
  twoHanded: 0, offX: -0.26, offY: -0.06, offZ: 0.14,
  footLX: -0.12, footLZ: 0.08, footLY: 0, footRX: 0.13, footRZ: -0.09, footRY: 0,
  spin: 0,
};

/** Guardia de la segunda: erguido, con el mandoble al hombro y las dos manos en él. */
const FIERCE_STANCE: KnightPose = {
  ...STANCE,
  hipY: -0.05, lean: 16, twist: 22, tilt: 0, headPitch: -6, headYaw: -18,
  armYaw: 34, reach: 0.2, gripY: 0.58, bladeYaw: 158, bladePitch: -34, twoHanded: 1,
  footLZ: 0.12, footRZ: -0.13,
};

const key = createKeyBuilder({ ...STANCE, twoHanded: 1 });

/** Alza el mandoble sobre la cabeza, lo sostiene y lo deja caer. */
const OVERHEAD: StrikeClip = {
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
const SWEEP_LEFT: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipY: -0.05, hipZ: -0.02, lean: 14, twist: 62, tilt: 6, armYaw: 98, reach: 0.28, gripY: 0.44, bladeYaw: 138, bladePitch: 2, bladeRoll: 90, headYaw: -48 }),
    key(0.88, "linear", { hipY: -0.06, hipZ: -0.025, lean: 14, twist: 70, tilt: 8, armYaw: 106, reach: 0.28, gripY: 0.44, bladeYaw: 152, bladePitch: 2, bladeRoll: 90, headYaw: -54 }),
    key(1, "in", { hipY: -0.08, hipZ: 0.03, lean: 26, twist: 22, tilt: 0, armYaw: 52, reach: 0.33, gripY: 0.34, bladeYaw: 58, bladePitch: 9, bladeRoll: 90, headYaw: -14, footLZ: 0.14 }),
    key(1.9, "linear", { hipY: -0.09, hipZ: 0.04, lean: 28, twist: -46, tilt: -4, armYaw: -42, reach: 0.32, gripY: 0.33, bladeYaw: -86, bladePitch: 9, bladeRoll: 90, headYaw: 30, footLZ: 0.14 }),
    key(2.3, "out", { hipY: -0.09, hipZ: 0.03, lean: 26, twist: -56, tilt: -6, armYaw: -56, reach: 0.29, gripY: 0.33, bladeYaw: -122, bladePitch: 10, bladeRoll: 90, headYaw: 38, footLZ: 0.14 }),
  ],
};

/** Diagonal descendente desde el hombro derecho. */
const DIAGONAL_LEFT: StrikeClip = {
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
const DIAGONAL_RIGHT: StrikeClip = {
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
const POUND: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipY: 0, hipZ: -0.02, lean: 2, twist: 0, tilt: 0, armYaw: 4, reach: 0.2, gripY: 0.8, bladeYaw: 86, bladePitch: -6, bladeRoll: 0, headPitch: 6, headYaw: 0 }),
    key(0.86, "linear", { hipY: 0.01, hipZ: -0.03, lean: -4, twist: 0, tilt: 0, armYaw: 4, reach: 0.18, gripY: 0.86, bladeYaw: 90, bladePitch: -8, bladeRoll: 0, headPitch: 10, headYaw: 0 }),
    key(1, "in", { hipY: -0.15, hipZ: 0.05, lean: 52, twist: 0, tilt: 0, armYaw: 2, reach: 0.34, gripY: 0.09, bladeYaw: 90, bladePitch: 0, bladeRoll: 0, headPitch: -26, headYaw: 0, footLZ: 0.1 }),
    key(2.35, "linear", { hipY: -0.155, hipZ: 0.05, lean: 53, twist: 0, tilt: 0, armYaw: 2, reach: 0.34, gripY: 0.085, bladeYaw: 90, bladePitch: 0, bladeRoll: 0, headPitch: -24, headYaw: 0, footLZ: 0.1 }),
  ],
};

/** Golpe lateral con el que termina la embestida; llega ya con el arma atrás. */
const CHARGE_CUT: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.8, "smooth", { hipY: -0.07, hipZ: 0, lean: 26, twist: 66, tilt: 8, armYaw: 104, reach: 0.29, gripY: 0.38, bladeYaw: 148, bladePitch: 6, bladeRoll: 90, headYaw: -50, footLZ: 0.15 }),
    key(1, "in", { hipY: -0.09, hipZ: 0.05, lean: 34, twist: 16, tilt: 0, armYaw: 44, reach: 0.34, gripY: 0.32, bladeYaw: 48, bladePitch: 9, bladeRoll: 90, headYaw: -10, footLZ: 0.2 }),
    key(1.9, "linear", { hipY: -0.1, hipZ: 0.05, lean: 34, twist: -48, tilt: -6, armYaw: -46, reach: 0.32, gripY: 0.32, bladeYaw: -92, bladePitch: 9, bladeRoll: 90, headYaw: 32, footLZ: 0.2 }),
    key(2.3, "out", { hipY: -0.1, hipZ: 0.04, lean: 32, twist: -58, tilt: -8, armYaw: -58, reach: 0.29, gripY: 0.32, bladeYaw: -126, bladePitch: 10, bladeRoll: 90, headYaw: 38, footLZ: 0.2 }),
  ],
};

/** Levanta la pierna derecha y la deja caer. */
const STOMP: StrikeClip = {
  recoverFrom: 0.4,
  keys: [
    key(0.55, "smooth", { hipX: -0.04, hipY: 0, hipZ: -0.02, lean: 6, twist: -8, tilt: -10, armYaw: 74, reach: 0.3, gripY: 0.5, bladeYaw: 74, bladePitch: 24, twoHanded: 0, offX: -0.32, offY: 0.14, offZ: 0.02, footRX: 0.1, footRZ: 0.1, footRY: 0.2, headPitch: 6 }),
    key(0.86, "linear", { hipX: -0.045, hipY: 0.01, hipZ: -0.03, lean: 2, twist: -10, tilt: -12, armYaw: 76, reach: 0.3, gripY: 0.52, bladeYaw: 76, bladePitch: 24, twoHanded: 0, offX: -0.33, offY: 0.16, offZ: 0.02, footRX: 0.1, footRZ: 0.12, footRY: 0.24, headPitch: 8 }),
    key(1, "in", { hipX: 0.03, hipY: -0.1, hipZ: 0.03, lean: 30, twist: 6, tilt: 8, armYaw: 66, reach: 0.27, gripY: 0.32, bladeYaw: 58, bladePitch: 18, twoHanded: 0, offX: -0.28, offY: 0.02, offZ: 0.12, footRX: 0.12, footRZ: 0.12, headPitch: -12 }),
    key(2.2, "linear", { hipX: 0.03, hipY: -0.11, hipZ: 0.03, lean: 32, twist: 6, tilt: 8, armYaw: 66, reach: 0.27, gripY: 0.31, bladeYaw: 58, bladePitch: 17, twoHanded: 0, offX: -0.28, offY: 0, offZ: 0.12, footRX: 0.12, footRZ: 0.12, headPitch: -12 }),
  ],
};

/** Reúne toda la energía en la hoja, muy despacio, y parte el suelo. */
const CATACLYSM: StrikeClip = {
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

const strike = (
  clip: StrikeClip,
  attack: Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "recoverySeconds"> & Partial<AttackDefinition>,
  options: Partial<Omit<BossStrike, "kind" | "attack" | "clip">> = {},
): BossStrike => ({
  kind: "strike",
  clip,
  turnRate: 1.7,
  lockAt: 0.8,
  advance: { distance: 1.4, from: 0.7, to: 1.2 },
  ...options,
  attack: {
    kind: "heavy",
    staminaCost: 0,
    activeSeconds: 0.16,
    range: 5,
    arcDegrees: 80,
    isParryable: true,
    ...attack,
  },
});

/** Enlaza con el siguiente golpe dejando una separación que se aprecia. */
const link = (step: BossStrike, recoverySeconds = 0.4): BossStrike => ({
  ...step,
  isLink: true,
  attack: { ...step.attack, id: `${step.attack.id}_link`, recoverySeconds },
});

const VERTICAL = strike(OVERHEAD, {
  id: "colossal_vertical",
  damage: 36,
  windupSeconds: 1.2,
  recoverySeconds: 1.8,
  range: 5.5,
  area: { shape: "lane", halfWidth: 0.7 },
}, { impact: "blade" });
const SWEEP = strike(SWEEP_LEFT, {
  id: "colossal_sweep",
  damage: 30,
  windupSeconds: 1.1,
  activeSeconds: 0.24,
  recoverySeconds: 1.4,
  arcDegrees: 220,
});
const DIAGONAL = strike(DIAGONAL_LEFT, {
  id: "colossal_diagonal",
  damage: 33,
  windupSeconds: 1.1,
  recoverySeconds: 1.4,
  arcDegrees: 90,
}, { impact: "blade" });
const COUNTER_DIAGONAL = strike(DIAGONAL_RIGHT, {
  id: "colossal_counterDiagonal",
  damage: 33,
  windupSeconds: 0.95,
  recoverySeconds: 1.6,
  arcDegrees: 90,
}, { impact: "blade" });
const GROUND_POUND = strike(
  POUND,
  {
    id: "colossal_pound",
    damage: 26,
    windupSeconds: 1,
    activeSeconds: 0.34,
    recoverySeconds: 1.3,
    range: 5.2,
    arcDegrees: 360,
    area: { shape: "wave", forward: 1.7 },
  },
  { advance: { distance: 0.6, from: 0.7, to: 1 }, impact: "pound" },
);
const STAMP = strike(
  STOMP,
  {
    id: "colossal_stomp",
    damage: 24,
    windupSeconds: 0.78,
    activeSeconds: 0.2,
    recoverySeconds: 1.1,
    range: 3.2,
    arcDegrees: 360,
    area: { shape: "wave", forward: 0.3 },
  },
  { advance: undefined, impact: "stomp" },
);
const CHARGE: BossManeuver = {
  kind: "maneuver",
  move: "rush",
  prepareSeconds: 0.75,
  seconds: 1.9,
  recoverySeconds: 0,
  speed: 8.4,
  stopDistance: 5.2,
};
const CHARGE_SWING = strike(
  CHARGE_CUT,
  { id: "colossal_chargeCut", damage: 34, windupSeconds: 0.55, activeSeconds: 0.22, recoverySeconds: 1.7, range: 4.8, arcDegrees: 180 },
  { advance: { distance: 2.4, from: 0, to: 1.2 } },
);

/**
 * Jefe 2: enorme, lento y devastador. Pone a prueba la paciencia, la distancia y la stamina.
 * Distancias en metros, tiempos en segundos y daño sobre los 100 puntos de vida iniciales.
 */
export const COLOSSAL_KNIGHT: BossDefinition = {
  id: "colossalKnight",
  name: "Caballero Colosal",
  arena: "colossusArena",
  arenaRadius: 26,
  awakenDistance: 15,
  maxHealth: 1650,
  experience: 1500,
  height: 5.2,
  radius: 1.25,
  isMassive: true,
  stances: { 1: STANCE, 2: FIERCE_STANCE },
  states: createColossalStates(STANCE, FIERCE_STANCE),
  movement: {
    walkSpeed: 2.7,
    runSpeed: 3.6,
    strafeSpeed: 0,
    acceleration: 5,
    turnRate: 1.9,
    near: 2.6,
    far: 3.4,
    run: 9,
  },
  rest: { 1: [0.8, 1.4], 2: [0.6, 1.1] },
  phaseTwo: { windup: 0.95, damage: 1.15, range: 1.06, speed: 1.12 },
  awakenSeconds: 2.6,
  transitionSeconds: 4.4,
  deathSeconds: 4.6,
  minResumeWindup: 1,
  patterns: [
    // Primera fase: golpes sueltos y parejas bien separadas.
    { id: "vertical", steps: [VERTICAL], phases: [1, 2], minDistance: 1.5, maxDistance: 6, weight: 2.5, cooldownSeconds: 3 },
    { id: "sweep", steps: [SWEEP], phases: [1], minDistance: 0, maxDistance: 5.8, maxAngle: 100, weight: 2.5, cooldownSeconds: 3 },
    { id: "diagonal", steps: [DIAGONAL], phases: [1], minDistance: 1.5, maxDistance: 5.8, weight: 2, cooldownSeconds: 4 },
    { id: "pound", steps: [GROUND_POUND], phases: [1, 2], minDistance: 0, maxDistance: 5.5, maxAngle: 90, weight: 2, cooldownSeconds: 6 },
    { id: "stomp", steps: [STAMP], phases: [1, 2], minDistance: 0, maxDistance: 3.1, maxAngle: 180, weight: 3, cooldownSeconds: 5 },
    { id: "charge", steps: [CHARGE, CHARGE_SWING], phases: [1, 2], minDistance: 7.5, maxDistance: 60, weight: 4, cooldownSeconds: 5 },
    { id: "verticalSweep", steps: [link(VERTICAL), SWEEP], phases: [1], minDistance: 1.5, maxDistance: 5.8, weight: 2.5, cooldownSeconds: 7 },
    { id: "diagonalStomp", steps: [link(DIAGONAL), { ...STAMP, onlyWithin: 3.6 }], phases: [1, 2], minDistance: 1.5, maxDistance: 5.5, weight: 2, cooldownSeconds: 7 },
    { id: "poundCharge", steps: [link(GROUND_POUND, 0.7), { ...CHARGE, prepareSeconds: 0.6 }, CHARGE_SWING], phases: [1], minDistance: 2, maxDistance: 7, weight: 1.6, cooldownSeconds: 11 },

    // Segunda fase: más alcance, más daño y cadenas más largas.
    {
      id: "tripleSlam",
      steps: [
        link(VERTICAL),
        link(SWEEP),
        { ...VERTICAL, attack: { ...VERTICAL.attack, id: "colossal_quickVertical", windupSeconds: 0.85, recoverySeconds: 2 } },
      ],
      phases: [2],
      minDistance: 1.5,
      maxDistance: 6.4,
      weight: 3,
      cooldownSeconds: 8,
    },
    { id: "sweepStomp", steps: [link(SWEEP), { ...STAMP, onlyWithin: 4 }], phases: [2], minDistance: 0, maxDistance: 6.2, maxAngle: 100, weight: 2.6, cooldownSeconds: 5 },
    {
      id: "chargeSlam",
      steps: [CHARGE, link(CHARGE_SWING, 0.45), VERTICAL],
      phases: [2],
      minDistance: 6,
      maxDistance: 60,
      weight: 4,
      cooldownSeconds: 8,
    },
    { id: "crossedDiagonals", steps: [link(DIAGONAL), COUNTER_DIAGONAL], phases: [2], minDistance: 1.5, maxDistance: 6.2, weight: 2.8, cooldownSeconds: 6 },
    {
      id: "cataclysm",
      steps: [
        strike(
          CATACLYSM,
          {
            id: "colossal_cataclysm",
            kind: "special",
            damage: 60,
            windupSeconds: 2.5,
            activeSeconds: 0.9,
            recoverySeconds: 3.4,
            range: 14,
            arcDegrees: 360,
            area: { shape: "wave", forward: 3.4 },
            isParryable: false,
          },
          { advance: undefined, turnRate: 0.8, lockAt: 0.6, impact: "cataclysm" },
        ),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 11,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 30,
    },
  ],
};
