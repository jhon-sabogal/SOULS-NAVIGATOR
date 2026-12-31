import { hold, type StrikeClip } from "@/characters/Pose";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { BossDefinition, BossManeuver, BossStep, BossStrike } from "./BossTypes";
import {
  BODY_SPIN, CATACLYSM, CHARGE_CUT, DIAGONAL_LEFT, DIAGONAL_RIGHT, exhale, FIERCE_STANCE, GREAT_THRUST, LEAP_SLAM,
  OVERHEAD, POUND, QUICK_SWEEP, SEISMIC_STOMP, STANCE, STOMP, SWEEP_LEFT, SWEEP_RIGHT, TURN_SWEEP,
} from "./ColossalClips";
import { createColossalStates } from "./KnightStates";

type Timing = Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "recoverySeconds"> & Partial<AttackDefinition>;
type Movement = Partial<Omit<BossStrike, "kind" | "attack" | "clip">>;

/** Cada golpe entra con dos zancadas: pasear a su alrededor no basta para que falle. */
const strike = (clip: StrikeClip, attack: Timing, options: Movement = {}): BossStrike => ({
  kind: "strike",
  clip,
  turnRate: 2.1,
  lockAt: 0.82,
  advance: { distance: 2.8, from: 0.35, to: 1.15 },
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

/** Tres ritmos que nunca cambian: rápido, con el arma baja; normal, al hombro; y retrasado, en alto y quieta. */
const QUICK = 0.8;
const NORMAL = 1.05;
const LATE = 1.65;
/** Lo que tarda en empezar el siguiente golpe de una combinación. */
const LINK = 0.2;

const BLADE = { impact: "blade" } as const;

const VERTICAL = strike(
  OVERHEAD,
  { id: "colossal_vertical", damage: 40, windupSeconds: NORMAL, recoverySeconds: 1.6, range: 5.5, area: { shape: "lane", halfWidth: 0.75 } },
  BLADE,
);
const LATE_VERTICAL = strike(
  hold(OVERHEAD),
  { ...VERTICAL.attack, id: "colossal_lateVertical", damage: 45, windupSeconds: LATE, recoverySeconds: 1.8 },
  { ...BLADE, tempo: "late", lockAt: 0.88, advance: { distance: 3, from: 0.78, to: 1.15 } },
);
const SWEEP = strike(SWEEP_LEFT, {
  id: "colossal_sweep", damage: 34, windupSeconds: NORMAL, activeSeconds: 0.24, recoverySeconds: 1.25, arcDegrees: 220,
});
const BACK_SWEEP = strike(SWEEP_RIGHT, { ...SWEEP.attack, id: "colossal_backSweep" });
const LATE_SWEEP = strike(
  hold(SWEEP_RIGHT),
  { ...SWEEP.attack, id: "colossal_lateSweep", damage: 38, windupSeconds: LATE, recoverySeconds: 1.6 },
  { tempo: "late", lockAt: 0.88, advance: { distance: 3, from: 0.78, to: 1.15 } },
);
const FAST_SWEEP = strike(
  QUICK_SWEEP,
  { id: "colossal_quickSweep", damage: 27, windupSeconds: QUICK, activeSeconds: 0.2, recoverySeconds: 1.1, range: 4.7, arcDegrees: 170 },
  { tempo: "quick" },
);
const DIAGONAL = strike(
  DIAGONAL_LEFT,
  { id: "colossal_diagonal", damage: 36, windupSeconds: NORMAL, recoverySeconds: 1.25, arcDegrees: 90 },
  BLADE,
);
const COUNTER_DIAGONAL = strike(DIAGONAL_RIGHT, { ...DIAGONAL.attack, id: "colossal_counterDiagonal" }, BLADE);
/** Llega más lejos que ningún otro golpe, pero en línea recta. */
const THRUST = strike(
  GREAT_THRUST,
  { id: "colossal_thrust", damage: 36, windupSeconds: NORMAL, activeSeconds: 0.18, recoverySeconds: 1.4, range: 6.4, area: { shape: "lane", halfWidth: 0.75 } },
  { advance: { distance: 4.2, from: 0.66, to: 1.2 } },
);
const GROUND_POUND = strike(
  POUND,
  { id: "colossal_pound", damage: 30, windupSeconds: NORMAL, activeSeconds: 0.34, recoverySeconds: 1.35, range: 5.4, arcDegrees: 360, area: { shape: "wave", forward: 1.7 } },
  { advance: { distance: 1.6, from: 0.4, to: 1 }, impact: "pound" },
);
const STAMP = strike(
  STOMP,
  { id: "colossal_stomp", damage: 26, windupSeconds: QUICK, activeSeconds: 0.2, recoverySeconds: 0.95, range: 3.4, arcDegrees: 360, area: { shape: "wave", forward: 0.3 } },
  { advance: undefined, isKick: true, impact: "stomp", tempo: "quick" },
);
const WHIRL = strike(
  BODY_SPIN,
  { id: "colossal_bodySpin", damage: 38, windupSeconds: NORMAL, activeSeconds: 0.5, recoverySeconds: 1.4, arcDegrees: 360 },
  { advance: { distance: 3, from: 0.4, to: 1.5 } },
);
/** La segunda vuelta sale del impulso de la primera y se abre más: retroceder no basta. */
const WIDE_WHIRL = strike(
  BODY_SPIN,
  { ...WHIRL.attack, id: "colossal_wideSpin", windupSeconds: QUICK, range: 5.8 },
  { advance: { distance: 4, from: 0.2, to: 1.6 }, tempo: "quick" },
);
const CHARGE: BossManeuver = {
  kind: "maneuver",
  move: "rush",
  prepareSeconds: 0.6,
  seconds: 2.6,
  recoverySeconds: 0,
  speed: 7.4,
  turnRate: 1.9,
  stopDistance: 5.6,
};
const CHARGE_SWING = strike(
  CHARGE_CUT,
  { id: "colossal_chargeCut", damage: 36, windupSeconds: 0.6, activeSeconds: 0.22, recoverySeconds: 1.45, range: 4.8, arcDegrees: 180 },
  { advance: { distance: 3, from: 0, to: 1.2 } },
);
/** Cae con todo su peso, y la onda sigue corriendo cuando ya ha aterrizado. */
const LEAP = strike(
  LEAP_SLAM,
  { id: "colossal_leap", damage: 40, windupSeconds: 1.35, activeSeconds: 0.38, recoverySeconds: 1.35, range: 5.6, arcDegrees: 360, area: { shape: "wave", forward: 2.6 } },
  { turnRate: 2.6, lockAt: 0.62, advance: { distance: 9.5, from: 0.43, to: 1 }, leapHeight: 2.3, impact: "quake" },
);
/** Parte el suelo: la grieta corre en línea recta hasta el otro lado de la arena. */
const RIFT = strike(
  OVERHEAD,
  { id: "colossal_rift", damage: 32, windupSeconds: 1.2, activeSeconds: 0.85, recoverySeconds: 1.5, range: 22, area: { shape: "rift", halfWidth: 0.8, from: 4.2 } },
  { turnRate: 2.4, lockAt: 0.86, advance: { distance: 1, from: 0.4, to: 0.9 }, impact: "rift" },
);

/** Enlaza con el siguiente golpe: no clava el arma y el filo sigue encendido. */
const link = (step: BossStrike): BossStrike => ({
  ...step,
  isLink: true,
  attack: { ...step.attack, id: `${step.attack.id}_link`, recoverySeconds: LINK },
});

/** Estos ya terminan hundidos en el suelo. */
const GROUNDED: readonly StrikeClip[] = [POUND, STOMP, LEAP_SLAM];
/** El último golpe: clava la punta, el filo se apaga y se le oye jadear. Es el momento de castigarlo. */
const finish = (step: BossStrike): BossStrike =>
  GROUNDED.includes(step.clip) ? step : { ...step, clip: exhale(step.clip) };

/** Encadena los golpes; solo el último deja un hueco de verdad. */
const combo = (...steps: BossStep[]): BossStep[] => {
  const last = steps.map(({ kind }) => kind).lastIndexOf("strike");
  return steps.map((step, i) => (step.kind !== "strike" ? step : i < last ? link(step) : finish(step)));
};

/** Golpe con onda que solo se evita moviéndose. */
const special = (
  clip: StrikeClip,
  attack: Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "activeSeconds" | "recoverySeconds" | "range">,
  forward: number,
  options: Movement,
): BossStrike =>
  strike(
    clip,
    { ...attack, kind: "special", arcDegrees: 360, area: { shape: "wave", forward }, isParryable: false },
    { advance: undefined, turnRate: 0.8, lockAt: 0.6, ...options },
  );
/** Cada golpe de la secuencia abre una onda mayor, siempre al mismo compás. */
const quake = (index: 1 | 2 | 3, windupSeconds: number, range: number, recoverySeconds: number): BossStrike =>
  special(
    POUND,
    { id: `colossal_quake${index}`, damage: 26, windupSeconds, activeSeconds: range * 0.07, recoverySeconds, range },
    1.7,
    { impact: "pound", isLink: index < 3 },
  );

const NEAR = { minDistance: 0, maxDistance: 6.4 };
const FAR = { minDistance: 7, maxDistance: 60 };
const LEAPING = { minDistance: 5.5, maxDistance: 13 };

/**
 * Jefe 2: enorme, lento y devastador. Pone a prueba la paciencia, la distancia y la stamina.
 * No corre más en la segunda fase: aprieta con más alcance, más daño y combinaciones más largas.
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
    walkSpeed: 3.4,
    runSpeed: 5.2,
    strafeSpeed: 1.3,
    acceleration: 6,
    turnRate: 2.1,
    near: 0,
    far: 3.4,
    run: 8,
  },
  rest: { 1: [0.4, 0.85], 2: [0.25, 0.6] },
  // Más alcance y daño, pero ni un golpe más rápido: sigue siendo una mole.
  phaseTwo: { windup: 1, damage: 1.15, range: 1.1, speed: 1 },
  awakenSeconds: 2.6,
  transitionSeconds: 4.4,
  deathSeconds: 4.6,
  minResumeWindup: 1,
  specialGapSeconds: 28,
  chase: {
    step: { kind: "maneuver", move: "rush", prepareSeconds: 0.12, seconds: 0.9, recoverySeconds: 0, speed: 6.6, turnRate: 2.4, stopDistance: 5 },
    beyond: 7.2,
  },
  punish: { reactionSeconds: 0.2, cooldownSeconds: 8 },
  rearGuard: {
    step: finish(
      strike(
        TURN_SWEEP,
        { id: "colossal_rearSweep", damage: 30, windupSeconds: 0.9, activeSeconds: 0.24, recoverySeconds: 1.35, range: 5, arcDegrees: 220 },
        { turnRate: 4, advance: undefined },
      ),
    ),
    afterSeconds: 1.6,
    angleDegrees: 110,
    maxDistance: 6.5,
  },
  patterns: [
    // Golpes sueltos: pocos, para que no se sepa cuándo viene una combinación.
    { id: "vertical", steps: combo(VERTICAL), phases: [1], ...NEAR, weight: 1.2, cooldownSeconds: 7 },
    { id: "lateVertical", steps: combo(LATE_VERTICAL), phases: [1, 2], ...NEAR, weight: 1.2, cooldownSeconds: 11 },
    { id: "quickSweep", steps: combo(FAST_SWEEP), phases: [1, 2], ...NEAR, weight: 1.4, cooldownSeconds: 7, isPunish: true },
    { id: "stomp", steps: combo(STAMP), phases: [1, 2], minDistance: 0, maxDistance: 3.3, maxAngle: 180, weight: 2.2, cooldownSeconds: 7 },
    { id: "thrust", steps: combo(THRUST), phases: [1], minDistance: 4.5, maxDistance: 10, weight: 2, cooldownSeconds: 8, isPunish: true },

    // Combinaciones de dos y tres golpes, con los tres ritmos mezclados.
    { id: "verticalSweep", steps: combo(VERTICAL, SWEEP), phases: [1], ...NEAR, weight: 2.2, cooldownSeconds: 8 },
    { id: "twinSweep", steps: combo(FAST_SWEEP, BACK_SWEEP), phases: [1], ...NEAR, weight: 2.2, cooldownSeconds: 8 },
    { id: "diagonalStomp", steps: combo(DIAGONAL, { ...STAMP, onlyWithin: 5.5 }), phases: [1], ...NEAR, weight: 1.8, cooldownSeconds: 9 },
    // El último llega tarde: quien responde al ver levantar el arma, falla.
    { id: "sweepLate", steps: combo(SWEEP, LATE_VERTICAL), phases: [1], ...NEAR, weight: 2.2, cooldownSeconds: 10 },
    { id: "crossedVertical", steps: combo(DIAGONAL, COUNTER_DIAGONAL, LATE_VERTICAL), phases: [1, 2], ...NEAR, weight: 2.4, cooldownSeconds: 11 },
    { id: "stompSpin", steps: combo(STAMP, WHIRL), phases: [1], minDistance: 0, maxDistance: 4.6, maxAngle: 120, weight: 2.2, cooldownSeconds: 10 },
    { id: "poundCharge", steps: combo(GROUND_POUND, CHARGE, CHARGE_SWING), phases: [1, 2], minDistance: 1.5, maxDistance: 7, weight: 1.8, cooldownSeconds: 15 },
    { id: "thrustSweep", steps: combo(THRUST, BACK_SWEEP), phases: [1, 2], minDistance: 4, maxDistance: 10, weight: 2.2, cooldownSeconds: 10, isPunish: true },

    // De lejos: alejarse tampoco es descansar.
    { id: "charge", steps: combo(CHARGE, CHARGE_SWING), phases: [1], ...FAR, weight: 2.4, cooldownSeconds: 7, isPunish: true },
    { id: "chargeSlam", steps: combo(CHARGE, CHARGE_SWING, VERTICAL), phases: [1, 2], ...FAR, weight: 2.6, cooldownSeconds: 9, isPunish: true },
    { id: "leap", steps: combo(LEAP, FAST_SWEEP), phases: [1], ...LEAPING, weight: 2.8, cooldownSeconds: 11, isPunish: true },
    { id: "rift", steps: combo(RIFT), phases: [1], minDistance: 8, maxDistance: 24, weight: 1.6, cooldownSeconds: 14, isPunish: true },

    // Segunda fase: cadenas de cuatro y cinco golpes, al mismo ritmo.
    { id: "avalanche", steps: combo(FAST_SWEEP, BACK_SWEEP, DIAGONAL, COUNTER_DIAGONAL, LATE_VERTICAL), phases: [2], ...NEAR, weight: 2.6, cooldownSeconds: 15 },
    { id: "stompSpinSweep", steps: combo(STAMP, WHIRL, BACK_SWEEP), phases: [2], minDistance: 0, maxDistance: 5, maxAngle: 120, weight: 2.6, cooldownSeconds: 11 },
    { id: "whirlwind", steps: combo(WHIRL, WIDE_WHIRL, VERTICAL), phases: [2], ...NEAR, weight: 2.4, cooldownSeconds: 12 },
    { id: "verticalLateSweep", steps: combo(VERTICAL, FAST_SWEEP, LATE_SWEEP), phases: [2], ...NEAR, weight: 2.4, cooldownSeconds: 11 },
    { id: "thrustSpin", steps: combo(THRUST, WHIRL, LATE_VERTICAL), phases: [2], minDistance: 4, maxDistance: 10, weight: 2, cooldownSeconds: 13 },
    { id: "leapTwice", steps: combo(LEAP, LEAP, FAST_SWEEP), phases: [2], ...LEAPING, weight: 3, cooldownSeconds: 14, isPunish: true },
    { id: "riftCharge", steps: combo(RIFT, CHARGE, CHARGE_SWING, FAST_SWEEP), phases: [2], minDistance: 8, maxDistance: 24, weight: 2.4, cooldownSeconds: 14, isPunish: true },

    // Especiales: el espacio entre dos cualesquiera lo marca `specialGapSeconds`.
    {
      id: "cataclysm",
      steps: [
        special(
          CATACLYSM,
          { id: "colossal_cataclysm", damage: 62, windupSeconds: 2.5, activeSeconds: 0.9, recoverySeconds: 3.4, range: 14 },
          3.4,
          { impact: "cataclysm" },
        ),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 11,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 84,
    },
    {
      id: "quakes",
      steps: [quake(1, 1.8, 6, 0.35), quake(2, 1, 8.5, 0.35), quake(3, 1, 11, 2.8)],
      phases: [2],
      minDistance: 0,
      maxDistance: 9,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 84,
    },
    {
      id: "seismicStomp",
      steps: [
        special(
          SEISMIC_STOMP,
          { id: "colossal_seismicStomp", damage: 44, windupSeconds: 1.6, activeSeconds: 0.5, recoverySeconds: 2.6, range: 8 },
          0.3,
          { isKick: true, impact: "quake" },
        ),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 7,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 84,
    },
  ],
};
