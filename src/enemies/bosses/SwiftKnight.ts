import { hold, type StrikeClip } from "@/characters/Pose";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { BossDefinition, BossManeuver, BossStrike } from "./BossTypes";
import { createSwiftStates } from "./KnightStates";
import {
  BACK_KICK, CHOP, createSpin, CUT_LEFT, CUT_RIGHT, DEADLY_SWEEP, DIAGONAL_LEFT, DIAGONAL_RIGHT, FIERCE_STANCE, LEAP,
  LOW_KICK, PIERCE, ROUNDHOUSE, STANCE, THRUST, THRUST_KICK, UPPERCUT,
} from "./SwiftClips";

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

/** Las patadas alcanzan menos que la espada, pero lo acercan. */
const kick = (
  clip: StrikeClip,
  attack: Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "recoverySeconds"> & Partial<AttackDefinition>,
  distance = 1.4,
): BossStrike =>
  strike(clip, { range: 1.75, arcDegrees: 130, ...attack }, { isKick: true, advance: { distance, from: 0.6, to: 1.4 } });

const HIGH_KICK = kick(ROUNDHOUSE, { id: "swift_roundhouse", damage: 13, windupSeconds: 0.52, recoverySeconds: 0.8 });
const SWEEP_KICK = kick(LOW_KICK, { id: "swift_lowKick", damage: 14, windupSeconds: 0.44, recoverySeconds: 0.95, arcDegrees: 200 });
const HEEL_KICK = kick(BACK_KICK, { id: "swift_backKick", damage: 12, windupSeconds: 0.4, recoverySeconds: 0.8 });
const PUSH_KICK = kick(
  THRUST_KICK,
  { id: "swift_pushKick", kind: "heavy", damage: 22, windupSeconds: 0.6, recoverySeconds: 1.25, range: 1.95, arcDegrees: 50 },
  2.6,
);

/** Cortes de la floritura: poco daño cada uno y muy seguidos. */
const FLURRY = { damage: 9, recoverySeconds: LINK, activeSeconds: 0.1 };
const FLURRY_MOVE = { advance: { distance: 1.3, from: 0.4, to: 1.5 }, turnRate: 9 };

const LEAP_CUT = strike(
  LEAP,
  { id: "swift_leap", kind: "heavy", damage: 24, windupSeconds: 0.85, recoverySeconds: 0.95, range: 2.3, arcDegrees: 80 },
  { advance: { distance: 6.5, from: 0.5, to: 1 }, leapHeight: 1.3, lockAt: 0.5, impact: "landing" },
);

/** Se deshace en sombra y rodea al jugador; la hoja sigue a la vista y delata por dónde va. */
const SHADOW_STEP: BossManeuver = {
  kind: "maneuver",
  move: "shadow",
  prepareSeconds: 0.28,
  seconds: 0.62,
  recoverySeconds: 0.06,
  speed: 15,
};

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
  maxHealth: 1500,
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
  rest: { 1: [0.5, 0.95], 2: [0.3, 0.65] },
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
    // Alto y bajo: la segunda patada llega desde el suelo.
    { id: "highLowKicks", steps: [link(HIGH_KICK, 0.52), SWEEP_KICK], phases: [1], minDistance: 0, maxDistance: 3.4, weight: 3, cooldownSeconds: 4 },
    {
      // Tras el primer corte aguanta la espada quieta: quien se precipita recibe el segundo.
      id: "lateCut",
      steps: [
        link({ ...SLASH, attack: { ...SLASH.attack, damage: 12 } }, 0.48),
        strike(hold(CUT_RIGHT), { id: "swift_lateCut", damage: 20, windupSeconds: 0.92, recoverySeconds: 1.05 }, { advance: { distance: 1.6, from: 0.88, to: 1.5 } }),
      ],
      phases: [1],
      minDistance: 0,
      maxDistance: 3.6,
      weight: 2.4,
      cooldownSeconds: 6,
    },
    { id: "leap", steps: [LEAP_CUT], phases: [1], minDistance: 4, maxDistance: 8.5, weight: 3, cooldownSeconds: 5 },
    {
      id: "leapKick",
      steps: [link(LEAP_CUT, 0.85), { ...SWEEP_KICK, onlyWithin: 4 }],
      phases: [1],
      minDistance: 4,
      maxDistance: 8.5,
      weight: 2,
      cooldownSeconds: 8,
    },
    { id: "flankSlash", steps: [SIDESTEP, SLASH], phases: [1], minDistance: 1.5, maxDistance: 5, weight: 1.6, cooldownSeconds: 7 },
    { id: "flankThrust", steps: [SIDESTEP, STAB], phases: [1, 2], minDistance: 2.5, maxDistance: 5.5, weight: 1.4, cooldownSeconds: 8 },

    // Segunda fase: secuencias largas y más presión.
    {
      // Cinco cortes seguidos, una pausa y el golpe que cierra.
      id: "flourish",
      steps: [
        link(strike(CUT_LEFT, { ...FLURRY, id: "swift_flurry1", windupSeconds: 0.55 }, FLURRY_MOVE), 0.55),
        link(strike(CUT_RIGHT, { ...FLURRY, id: "swift_flurry2", windupSeconds: 0.34 }, FLURRY_MOVE), 0.34),
        link(strike(DIAGONAL_LEFT, { ...FLURRY, id: "swift_flurry3", windupSeconds: 0.34 }, FLURRY_MOVE), 0.34),
        link(strike(DIAGONAL_RIGHT, { ...FLURRY, id: "swift_flurry4", windupSeconds: 0.34 }, FLURRY_MOVE), 0.34),
        link(strike(CUT_LEFT, { ...FLURRY, id: "swift_flurry5", windupSeconds: 0.34 }, FLURRY_MOVE), 0.34),
        strike(hold(CHOP), { id: "swift_chop", kind: "heavy", damage: 22, windupSeconds: 1, recoverySeconds: 1.35, arcDegrees: 70, range: 2.4 }, { advance: { distance: 2, from: 0.86, to: 1.5 } }),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 3.8,
      weight: 3,
      cooldownSeconds: 9,
    },
    {
      id: "kickChain",
      steps: [
        link(HIGH_KICK, 0.52),
        link(HEEL_KICK, 0.42),
        link(SWEEP_KICK, 0.44),
        link({ ...HIGH_KICK, attack: { ...HIGH_KICK.attack, id: "swift_roundhouse2" } }, 0.44),
        PUSH_KICK,
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 3.4,
      weight: 2.8,
      cooldownSeconds: 9,
    },
    {
      // Caer no lo detiene: sube con un tajo y baja con otro.
      id: "leapUppercut",
      steps: [
        link(LEAP_CUT, 0.85),
        { ...link(strike(UPPERCUT, { id: "swift_uppercut", damage: 15, windupSeconds: 0.46, recoverySeconds: LINK, arcDegrees: 80 }), 0.46), onlyWithin: 4.5 },
        strike(CHOP, { id: "swift_return", kind: "heavy", damage: 19, windupSeconds: 0.5, recoverySeconds: 1.2, arcDegrees: 70, range: 2.4 }),
      ],
      phases: [2],
      minDistance: 4,
      maxDistance: 8.5,
      weight: 3,
      cooldownSeconds: 7,
    },
    {
      id: "shadowThrust",
      steps: [
        SHADOW_STEP,
        strike(THRUST, { ...thrustAttack, id: "swift_shadowThrust", windupSeconds: 0.82 }, { ...thrustMove, turnRate: 10 }),
      ],
      phases: [2],
      minDistance: 1.5,
      maxDistance: 8,
      weight: 2.6,
      cooldownSeconds: 11,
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
      // La primera vuelta es corta y la segunda se abre: retroceder no basta.
      id: "whirl",
      steps: [
        strike(createSpin(0, true), { ...SPIN_ATTACK, id: "swift_spin1", windupSeconds: 0.66, range: 2.2 }, { ...SPIN_MOVE, isLink: true, turnRate: 6 }),
        strike(createSpin(0, false), { ...SPIN_ATTACK, id: "swift_wideSpin", damage: 20, windupSeconds: 0.4, recoverySeconds: 1.15, range: 2.7 }, { ...SPIN_MOVE, turnRate: 6, advance: { distance: 3, from: 0.1, to: 1.6 } }),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 3.6,
      weight: 2,
      cooldownSeconds: 8,
    },
    {
      // Entra girando y termina con un barrido rojo a ras de suelo.
      id: "deadlySpin",
      steps: [
        strike(createSpin(0, true), { ...SPIN_ATTACK, id: "swift_dance1", damage: 12, windupSeconds: 0.7 }, { ...SPIN_MOVE, isLink: true, turnRate: 6, advance: { distance: 3.4, from: 0.7, to: 2 } }),
        strike(createSpin(0, false), { ...SPIN_ATTACK, id: "swift_dance2", damage: 12 }, { ...SPIN_MOVE, isLink: true }),
        strike(createSpin(0, false), { ...SPIN_ATTACK, id: "swift_dance3", damage: 12 }, { ...SPIN_MOVE, isLink: true }),
        strike(
          DEADLY_SWEEP,
          {
            id: "swift_deadlySweep",
            kind: "special",
            damage: 30,
            windupSeconds: 0.95,
            activeSeconds: 0.2,
            recoverySeconds: 1.6,
            range: 3.6,
            arcDegrees: 360,
            area: { shape: "wave", forward: 0 },
            isParryable: false,
          },
          { advance: undefined },
        ),
      ],
      phases: [2],
      minDistance: 1.5,
      maxDistance: 5.5,
      weight: 2.6,
      cooldownSeconds: 14,
    },
    {
      id: "dashCut",
      steps: [
        { kind: "maneuver", move: "rush", prepareSeconds: 0.28, seconds: 1.1, recoverySeconds: 0, speed: 11, turnRate: 3, stopDistance: 3 },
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
