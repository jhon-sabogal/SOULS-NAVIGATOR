import { createKeyBuilder, type Pose, type StrikeClip } from "@/characters/Pose";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { BossDefinition, BossManeuver, BossStrike } from "./BossTypes";
import { createSwiftStates } from "./KnightStates";

/** Guardia de la primera fase: agazapado, con la espada baja y la punta hacia el jugador. */
const STANCE: Pose = {
  hipX: 0, hipY: -0.05, hipZ: 0,
  lean: 16, twist: 24, tilt: 0, headPitch: -8, headYaw: -14,
  armYaw: 62, reach: 0.21, gripY: 0.47,
  bladeYaw: 8, bladePitch: 12, bladeRoll: 0,
  twoHanded: 0, offX: -0.2, offY: 0.08, offZ: 0.13,
  footLX: -0.08, footLZ: 0.13, footLY: 0, footRX: 0.1, footRZ: -0.15, footRY: 0,
  spin: 0,
};

/** Guardia de la segunda: más baja, con la hoja alta junto al yelmo, lista para clavar. */
const FIERCE_STANCE: Pose = {
  ...STANCE,
  hipY: -0.1, lean: 26, twist: 42, headYaw: -28, headPitch: -14,
  armYaw: 78, reach: 0.2, gripY: 0.76, bladeYaw: 2, bladePitch: 6,
  offX: -0.13, offY: 0.13, offZ: 0.22,
  footLZ: 0.19, footRZ: -0.2,
};

const key = createKeyBuilder(STANCE);

/** Corte de derecha a izquierda. */
const CUT_LEFT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.62, "smooth", { hipZ: -0.03, hipY: -0.07, twist: 62, lean: 10, armYaw: 108, reach: 0.27, gripY: 0.63, bladeYaw: 150, bladePitch: -10, bladeRoll: 90, headYaw: -44 }),
    key(0.86, "linear", { hipZ: -0.035, hipY: -0.075, twist: 67, lean: 9, armYaw: 113, reach: 0.27, gripY: 0.635, bladeYaw: 160, bladePitch: -12, bladeRoll: 90, headYaw: -48 }),
    key(1, "in", { hipZ: 0.05, hipY: -0.08, twist: 6, lean: 20, armYaw: 34, reach: 0.33, gripY: 0.6, bladeYaw: 26, bladePitch: 0, bladeRoll: 90, footLZ: 0.2, headYaw: -6 }),
    key(1.6, "linear", { hipZ: 0.06, hipY: -0.08, twist: -44, lean: 20, armYaw: -46, reach: 0.3, gripY: 0.57, bladeYaw: -92, bladePitch: 4, bladeRoll: 90, footLZ: 0.2, headYaw: 30 }),
    key(2.2, "out", { hipZ: 0.05, hipY: -0.08, twist: -54, lean: 18, armYaw: -60, reach: 0.27, gripY: 0.55, bladeYaw: -124, bladePitch: 8, bladeRoll: 90, footLZ: 0.2, headYaw: 40 }),
  ],
};

/** Corte de izquierda a derecha, con el brazo cruzado por delante. */
const CUT_RIGHT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.6, "smooth", { hipZ: -0.01, hipY: -0.08, twist: -58, lean: 14, armYaw: -58, reach: 0.24, gripY: 0.66, bladeYaw: -142, bladePitch: -12, bladeRoll: 90, footLZ: 0.2, headYaw: 44 }),
    key(0.84, "linear", { hipZ: -0.01, hipY: -0.085, twist: -62, lean: 14, armYaw: -62, reach: 0.24, gripY: 0.665, bladeYaw: -150, bladePitch: -13, bladeRoll: 90, footLZ: 0.2, headYaw: 47 }),
    key(1, "in", { hipZ: 0.05, hipY: -0.08, twist: -4, lean: 20, armYaw: 4, reach: 0.34, gripY: 0.62, bladeYaw: -20, bladePitch: 0, bladeRoll: 90, footRZ: 0.05, headYaw: 4 }),
    key(1.6, "linear", { hipZ: 0.05, hipY: -0.08, twist: 44, lean: 18, armYaw: 76, reach: 0.33, gripY: 0.6, bladeYaw: 92, bladePitch: 2, bladeRoll: 90, footRZ: 0.05, headYaw: -30 }),
    key(2.2, "out", { hipZ: 0.04, hipY: -0.07, twist: 54, lean: 16, armYaw: 92, reach: 0.31, gripY: 0.58, bladeYaw: 122, bladePitch: 6, bladeRoll: 90, footRZ: 0.05, headYaw: -40 }),
  ],
};

/** Diagonal descendente desde el hombro derecho. */
const DIAGONAL_LEFT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.62, "smooth", { hipZ: -0.02, hipY: -0.03, twist: 44, lean: 4, armYaw: 78, reach: 0.17, gripY: 0.94, bladeYaw: 125, bladePitch: -58, bladeRoll: 45, headYaw: -30 }),
    key(0.86, "linear", { hipZ: -0.025, hipY: -0.03, twist: 48, lean: 2, armYaw: 82, reach: 0.17, gripY: 0.95, bladeYaw: 132, bladePitch: -60, bladeRoll: 45, headYaw: -33 }),
    key(1, "in", { hipZ: 0.06, hipY: -0.08, twist: 2, lean: 24, armYaw: 22, reach: 0.34, gripY: 0.68, bladeYaw: 16, bladePitch: -6, bladeRoll: 45, footLZ: 0.22, headYaw: 0 }),
    key(1.6, "linear", { hipZ: 0.07, hipY: -0.1, twist: -36, lean: 28, armYaw: -34, reach: 0.31, gripY: 0.45, bladeYaw: -48, bladePitch: 34, bladeRoll: 45, footLZ: 0.22, headYaw: 24 }),
    key(2.2, "out", { hipZ: 0.06, hipY: -0.1, twist: -44, lean: 28, armYaw: -46, reach: 0.27, gripY: 0.4, bladeYaw: -78, bladePitch: 36, bladeRoll: 45, footLZ: 0.22, headYaw: 30 }),
  ],
};

/** Diagonal descendente desde el hombro izquierdo. */
const DIAGONAL_RIGHT: StrikeClip = {
  recoverFrom: 0.45,
  keys: [
    key(0.6, "smooth", { hipZ: 0, hipY: -0.03, twist: -46, lean: 6, armYaw: -40, reach: 0.17, gripY: 0.9, bladeYaw: -128, bladePitch: -56, bladeRoll: -45, footLZ: 0.2, headYaw: 34 }),
    key(0.84, "linear", { hipZ: 0, hipY: -0.03, twist: -50, lean: 5, armYaw: -44, reach: 0.17, gripY: 0.91, bladeYaw: -134, bladePitch: -58, bladeRoll: -45, footLZ: 0.2, headYaw: 37 }),
    key(1, "in", { hipZ: 0.06, hipY: -0.08, twist: 0, lean: 24, armYaw: 6, reach: 0.34, gripY: 0.68, bladeYaw: -14, bladePitch: -6, bladeRoll: -45, footRZ: 0.08, headYaw: 0 }),
    key(1.6, "linear", { hipZ: 0.06, hipY: -0.1, twist: 38, lean: 26, armYaw: 62, reach: 0.32, gripY: 0.46, bladeYaw: 56, bladePitch: 32, bladeRoll: -45, footRZ: 0.08, headYaw: -26 }),
    key(2.2, "out", { hipZ: 0.05, hipY: -0.1, twist: 46, lean: 26, armYaw: 78, reach: 0.29, gripY: 0.42, bladeYaw: 84, bladePitch: 34, bladeRoll: -45, footRZ: 0.08, headYaw: -32 }),
  ],
};

/** Descendente vertical, para cerrar combinaciones. */
const CHOP: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.6, "smooth", { hipZ: -0.02, hipY: -0.01, twist: 14, lean: -10, armYaw: 24, reach: 0.11, gripY: 1.02, bladeYaw: 4, bladePitch: -128, twoHanded: 1, headPitch: 6, headYaw: -10 }),
    key(0.84, "linear", { hipZ: -0.03, hipY: 0, twist: 14, lean: -13, armYaw: 24, reach: 0.1, gripY: 1.03, bladeYaw: 4, bladePitch: -136, twoHanded: 1, headPitch: 8, headYaw: -10 }),
    key(1, "in", { hipZ: 0.07, hipY: -0.1, twist: 0, lean: 32, armYaw: 8, reach: 0.34, gripY: 0.62, bladeYaw: 0, bladePitch: 2, twoHanded: 1, footLZ: 0.24, headPitch: -16, headYaw: 0 }),
    key(1.5, "linear", { hipZ: 0.08, hipY: -0.13, twist: -4, lean: 38, armYaw: 6, reach: 0.32, gripY: 0.4, bladeYaw: 0, bladePitch: 28, twoHanded: 1, footLZ: 0.24, headPitch: -20, headYaw: 0 }),
  ],
};

const THRUST: StrikeClip = {
  recoverFrom: 0.5,
  keys: [
    key(0.55, "smooth", { hipZ: -0.05, hipY: -0.09, twist: 62, lean: 12, armYaw: 128, reach: 0.17, gripY: 0.64, bladeYaw: 2, bladePitch: 0, headYaw: -48, offX: -0.1, offY: 0.16, offZ: 0.26, footRZ: -0.2 }),
    key(0.86, "linear", { hipZ: -0.06, hipY: -0.1, twist: 67, lean: 11, armYaw: 134, reach: 0.18, gripY: 0.64, bladeYaw: 1, bladePitch: 0, headYaw: -52, offX: -0.1, offY: 0.16, offZ: 0.27, footRZ: -0.21 }),
    key(1, "in", { hipZ: 0.1, hipY: -0.12, twist: -20, lean: 30, armYaw: 10, reach: 0.42, gripY: 0.62, bladeYaw: 0, bladePitch: 1, headYaw: 14, offX: -0.24, offY: 0.1, offZ: -0.12, footLZ: 0.32, footRZ: -0.28 }),
    key(2.2, "out", { hipZ: 0.11, hipY: -0.13, twist: -24, lean: 32, armYaw: 8, reach: 0.43, gripY: 0.6, bladeYaw: 0, bladePitch: 3, headYaw: 17, offX: -0.24, offY: 0.1, offZ: -0.14, footLZ: 0.32, footRZ: -0.28 }),
  ],
};

/** Flexiona las piernas, vuela con la espada en alto y golpea al caer. */
const LEAP: StrikeClip = {
  recoverFrom: 0.55,
  keys: [
    key(0.3, "smooth", { hipY: -0.2, lean: 34, twist: 20, armYaw: 80, reach: 0.24, gripY: 0.42, bladeYaw: 60, bladePitch: 24, headPitch: -22, footLZ: 0.1, footRZ: -0.12 }),
    key(0.46, "linear", { hipY: -0.22, lean: 37, twist: 22, armYaw: 84, reach: 0.24, gripY: 0.4, bladeYaw: 62, bladePitch: 26, headPitch: -25, footLZ: 0.1, footRZ: -0.12 }),
    key(0.68, "out", { hipY: 0, lean: -12, twist: 10, armYaw: 26, reach: 0.12, gripY: 1.04, bladeYaw: 3, bladePitch: -130, twoHanded: 1, footLZ: 0.12, footLY: 0.12, footRZ: -0.2, footRY: 0.07 }),
    key(0.84, "linear", { hipY: 0, lean: -10, twist: 8, armYaw: 24, reach: 0.12, gripY: 1.04, bladeYaw: 3, bladePitch: -128, twoHanded: 1, footLZ: 0.16, footLY: 0.1, footRZ: -0.18, footRY: 0.09 }),
    key(1, "in", { hipY: -0.17, hipZ: 0.05, lean: 36, twist: 0, armYaw: 8, reach: 0.34, gripY: 0.56, bladeYaw: 0, bladePitch: 8, twoHanded: 1, footLZ: 0.24, footRZ: -0.16, headPitch: -18 }),
    key(1.5, "linear", { hipY: -0.21, hipZ: 0.06, lean: 42, twist: -4, armYaw: 6, reach: 0.31, gripY: 0.36, bladeYaw: 0, bladePitch: 26, twoHanded: 1, footLZ: 0.24, footRZ: -0.16, headPitch: -22 }),
  ],
};

/** Giro completo con el brazo extendido; se encadenan varios seguidos. */
const createSpin = (from: number, isFirst: boolean): StrikeClip => ({
  recoverFrom: 0.4,
  keys: [
    ...(isFirst
      ? [
          key(0.6, "smooth", { hipY: -0.12, twist: 70, lean: 14, armYaw: 112, reach: 0.28, gripY: 0.56, bladeYaw: 140, bladePitch: 2, bladeRoll: 90, headYaw: -50 }),
          key(0.8, "linear", { hipY: -0.13, twist: 74, lean: 14, armYaw: 116, reach: 0.28, gripY: 0.56, bladeYaw: 146, bladePitch: 2, bladeRoll: 90, headYaw: -52 }),
        ]
      : []),
    key(1, isFirst ? "in" : "linear", { spin: from - 120, hipY: -0.12, twist: 20, lean: 12, armYaw: 78, reach: 0.35, gripY: 0.58, bladeYaw: 88, bladePitch: 0, bladeRoll: 90, headYaw: -10, offX: -0.28, offY: 0.16, offZ: 0 }),
    key(2, "linear", { spin: from - 360, hipY: -0.11, twist: 16, lean: 10, armYaw: 80, reach: 0.35, gripY: 0.58, bladeYaw: 90, bladePitch: 0, bladeRoll: 90, headYaw: -8, offX: -0.28, offY: 0.16, offZ: 0 }),
  ],
});

/** Alza la espada mientras se carga, la lleva atrás y sale disparado. */
const PIERCE: StrikeClip = {
  recoverFrom: 0.72,
  keys: [
    key(0.22, "smooth", { hipY: 0, lean: -4, twist: 8, armYaw: 22, reach: 0.17, gripY: 0.98, bladeYaw: 0, bladePitch: -88, headPitch: -20, headYaw: -4, offX: -0.26, offY: 0.02, offZ: 0.02 }),
    key(0.6, "linear", { hipY: 0.005, lean: -6, twist: 8, armYaw: 22, reach: 0.17, gripY: 1.0, bladeYaw: 0, bladePitch: -90, headPitch: -22, headYaw: -4, offX: -0.28, offY: 0.02, offZ: 0.0 }),
    key(0.78, "smooth", { hipY: -0.17, hipZ: -0.06, lean: 24, twist: 66, armYaw: 130, reach: 0.19, gripY: 0.56, bladeYaw: 1, bladePitch: 0, headYaw: -50, headPitch: -12, offX: -0.08, offY: 0.14, offZ: 0.28, footLZ: 0.2, footRZ: -0.24 }),
    key(0.97, "linear", { hipY: -0.19, hipZ: -0.07, lean: 26, twist: 70, armYaw: 134, reach: 0.2, gripY: 0.55, bladeYaw: 0, bladePitch: 0, headYaw: -53, headPitch: -14, offX: -0.08, offY: 0.14, offZ: 0.29, footLZ: 0.2, footRZ: -0.25 }),
    key(1.05, "in", { hipY: -0.17, hipZ: 0.12, lean: 44, twist: -22, armYaw: 9, reach: 0.44, gripY: 0.55, bladeYaw: 0, bladePitch: 0, headYaw: 16, headPitch: -28, offX: -0.26, offY: 0.08, offZ: -0.2, footLZ: 0.3, footRZ: -0.36, footRY: 0.05 }),
    key(2, "linear", { hipY: -0.18, hipZ: 0.12, lean: 44, twist: -24, armYaw: 8, reach: 0.44, gripY: 0.53, bladeYaw: 0, bladePitch: 1, headYaw: 17, headPitch: -28, offX: -0.26, offY: 0.08, offZ: -0.2, footLZ: 0.32, footRZ: -0.34 }),
    // Se queda clavado, recuperando el aliento.
    key(2.25, "out", { hipY: -0.2, hipZ: 0.05, lean: 50, twist: 4, armYaw: 20, reach: 0.3, gripY: 0.34, bladeYaw: 6, bladePitch: 24, headYaw: 0, headPitch: 14, offX: -0.18, offY: -0.02, offZ: 0.16, footLZ: 0.28, footRZ: -0.24 }),
  ],
};

const strike = (
  clip: StrikeClip,
  attack: Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "recoverySeconds"> & Partial<AttackDefinition>,
  options: Partial<Omit<BossStrike, "kind" | "attack" | "clip">> = {},
): BossStrike => ({
  kind: "strike",
  clip,
  turnRate: 7,
  lockAt: 0.75,
  advance: { distance: 1.1, from: 0.75, to: 1.5 },
  ...options,
  attack: {
    kind: "light",
    staminaCost: 0,
    activeSeconds: 0.12,
    range: 2.35,
    arcDegrees: 150,
    isParryable: true,
    ...attack,
  },
});

/** Recuperación de los golpes que enlazan con otro. */
const LINK = 0.07;

const link = (step: BossStrike, windupSeconds: number): BossStrike => ({
  ...step,
  isLink: true,
  attack: { ...step.attack, id: `${step.attack.id}_link`, windupSeconds, recoverySeconds: LINK },
});

const thrustAttack = {
  id: "swift_thrust",
  damage: 22,
  windupSeconds: 0.6,
  activeSeconds: 0.14,
  recoverySeconds: 1.05,
  range: 2.5,
  arcDegrees: 40,
  area: { shape: "lane", halfWidth: 0.3 },
  isThrust: true,
} as const;
const thrustMove = { advance: { distance: 3.6, from: 0.84, to: 1.5 }, lockAt: 0.72 };

const SLASH = strike(CUT_LEFT, { id: "swift_slash", damage: 18, windupSeconds: 0.5, recoverySeconds: 0.75 });
const STAB = strike(THRUST, thrustAttack, thrustMove);
const DIAGONAL = strike(DIAGONAL_LEFT, { id: "swift_diagonal", damage: 17, windupSeconds: 0.5, recoverySeconds: 0.8, arcDegrees: 110 });
const BACKHAND = strike(CUT_RIGHT, { id: "swift_backhand", damage: 18, windupSeconds: 0.42, recoverySeconds: 0.95 });

const SPIN_ATTACK = { damage: 17, windupSeconds: 0.3, activeSeconds: 0.14, recoverySeconds: 0.03, range: 2.4, arcDegrees: 360 };
const SPIN_MOVE = { advance: { distance: 0.9, from: 0.2, to: 2 }, turnRate: 3 };

const SIDESTEP: BossManeuver = {
  kind: "maneuver",
  move: "sidestep",
  prepareSeconds: 0.08,
  seconds: 0.34,
  recoverySeconds: 0.04,
  speed: 9,
};

const RETREAT: BossManeuver = {
  kind: "maneuver",
  move: "retreat",
  prepareSeconds: 0.04,
  seconds: 0.32,
  recoverySeconds: 0.45,
  speed: 11,
};

/**
 * Jefe 1: pequeño, técnico y muy rápido. Pone a prueba los reflejos y la lectura de combinaciones.
 * Distancias en metros, tiempos en segundos y daño sobre los 100 puntos de vida iniciales.
 */
export const SWIFT_KNIGHT: BossDefinition = {
  id: "swiftKnight",
  name: "Caballero Veloz",
  arena: "swiftArena",
  arenaRadius: 19.5,
  awakenDistance: 12,
  maxHealth: 1300,
  experience: 1200,
  height: 2,
  radius: 0.45,
  isMassive: false,
  stances: { 1: STANCE, 2: FIERCE_STANCE },
  states: createSwiftStates(STANCE, FIERCE_STANCE),
  movement: {
    walkSpeed: 3.4,
    runSpeed: 7.2,
    strafeSpeed: 2.3,
    acceleration: 11,
    turnRate: 8,
    near: 2.8,
    far: 4.2,
    run: 6.5,
  },
  rest: { 1: [0.6, 1.1], 2: [0.35, 0.75] },
  phaseTwo: { windup: 0.88, damage: 1.15, range: 1, speed: 1.1 },
  awakenSeconds: 1.7,
  transitionSeconds: 2.8,
  deathSeconds: 3.4,
  retreat: { step: RETREAT, triggerDistance: 3.4, reactionSeconds: 0.12, cooldownSeconds: 5.5 },
  minResumeWindup: 0.5,
  patterns: [
    // Primera fase: golpes sueltos y combinaciones cortas.
    { id: "slash", steps: [SLASH], phases: [1], minDistance: 0, maxDistance: 3.6, weight: 3, cooldownSeconds: 1.5 },
    { id: "thrust", steps: [STAB], phases: [1, 2], minDistance: 3, maxDistance: 6.2, weight: 3, cooldownSeconds: 3 },
    { id: "doubleCut", steps: [link(DIAGONAL, 0.5), BACKHAND], phases: [1], minDistance: 0, maxDistance: 3.6, weight: 3, cooldownSeconds: 3 },
    {
      id: "tripleCut",
      steps: [
        link({ ...SLASH, attack: { ...SLASH.attack, damage: 12 } }, 0.48),
        link(strike(THRUST, { ...thrustAttack, damage: 14 }, { advance: { distance: 1.6, from: 0.84, to: 1.5 } }), 0.4),
        strike(DIAGONAL_LEFT, { id: "swift_tripleEnd", damage: 20, windupSeconds: 0.46, recoverySeconds: 1.15, arcDegrees: 110 }),
      ],
      phases: [1, 2],
      minDistance: 0,
      maxDistance: 3.6,
      weight: 3,
      cooldownSeconds: 5,
    },
    {
      id: "leap",
      steps: [
        strike(
          LEAP,
          { id: "swift_leap", kind: "heavy", damage: 24, windupSeconds: 0.85, recoverySeconds: 0.95, range: 2.3, arcDegrees: 80 },
          { advance: { distance: 6.5, from: 0.5, to: 1 }, leapHeight: 1.3, lockAt: 0.5, impact: "landing" },
        ),
      ],
      phases: [1, 2],
      minDistance: 4,
      maxDistance: 8.5,
      weight: 3,
      cooldownSeconds: 5,
    },
    { id: "flankSlash", steps: [SIDESTEP, SLASH], phases: [1], minDistance: 1.5, maxDistance: 5, weight: 1.6, cooldownSeconds: 7 },
    { id: "flankThrust", steps: [SIDESTEP, STAB], phases: [1, 2], minDistance: 2.5, maxDistance: 5.5, weight: 1.4, cooldownSeconds: 8 },

    // Segunda fase: secuencias largas y más presión.
    {
      id: "fourCuts",
      steps: [
        link({ ...SLASH, attack: { ...SLASH.attack, damage: 12 } }, 0.5),
        link({ ...strike(DIAGONAL_RIGHT, { id: "swift_diagonalRight", damage: 14, windupSeconds: 0.42, recoverySeconds: LINK, arcDegrees: 110 }) }, 0.42),
        link({ ...SLASH, attack: { ...SLASH.attack, damage: 12 } }, 0.42),
        // El último llega algo más tarde: hay que mantener el ritmo hasta el final.
        strike(CHOP, { id: "swift_chop", kind: "heavy", damage: 22, windupSeconds: 0.62, recoverySeconds: 1.25, arcDegrees: 70, range: 2.4 }),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 3.8,
      weight: 3,
      cooldownSeconds: 6,
    },
    {
      id: "doubleThrust",
      steps: [
        link(STAB, 0.55),
        { ...RETREAT, recoverySeconds: 0.05 },
        strike(THRUST, { ...thrustAttack, id: "swift_secondThrust", windupSeconds: 0.62 }, { ...thrustMove, advance: { distance: 4.6, from: 0.84, to: 1.5 } }),
      ],
      phases: [2],
      minDistance: 2.4,
      maxDistance: 6.2,
      weight: 2.6,
      cooldownSeconds: 6,
    },
    {
      id: "whirl",
      steps: [
        strike(createSpin(0, true), { ...SPIN_ATTACK, id: "swift_spin1", windupSeconds: 0.66 }, { ...SPIN_MOVE, isLink: true, turnRate: 6, advance: { distance: 1.4, from: 0.75, to: 2 } }),
        strike(createSpin(0, false), { ...SPIN_ATTACK, id: "swift_spin2" }, { ...SPIN_MOVE, isLink: true }),
        strike(createSpin(0, false), { ...SPIN_ATTACK, id: "swift_spin3", recoverySeconds: 1.1 }, SPIN_MOVE),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 3.6,
      weight: 2.4,
      cooldownSeconds: 8,
    },
    {
      id: "dashCut",
      steps: [
        { kind: "maneuver", move: "rush", prepareSeconds: 0.28, seconds: 1.1, recoverySeconds: 0, speed: 11, stopDistance: 3 },
        strike(DIAGONAL_LEFT, { id: "swift_dashCut", damage: 23, windupSeconds: 0.42, recoverySeconds: 1, arcDegrees: 110 }, { advance: { distance: 2.2, from: 0, to: 1.4 } }),
      ],
      phases: [2],
      minDistance: 5,
      maxDistance: 40,
      weight: 4,
      cooldownSeconds: 4,
    },
    {
      id: "pierce",
      steps: [
        strike(
          PIERCE,
          {
            id: "swift_pierce",
            kind: "special",
            damage: 42,
            windupSeconds: 1.45,
            activeSeconds: 0.24,
            recoverySeconds: 2.1,
            range: 1.9,
            arcDegrees: 30,
            area: { shape: "lane", halfWidth: 0.45 },
            isParryable: false,
          },
          { turnRate: 5, lockAt: 0.8, advance: { distance: 12, from: 1, to: 2, passesThrough: true } },
        ),
      ],
      phases: [2],
      minDistance: 2,
      maxDistance: 11,
      weight: 5,
      cooldownSeconds: 24,
    },
  ],
};
