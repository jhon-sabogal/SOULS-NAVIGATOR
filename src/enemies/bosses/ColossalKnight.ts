import { hold, type StrikeClip } from "@/characters/Pose";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { BossDefinition, BossManeuver, BossStrike } from "./BossTypes";
import {
  BODY_SPIN, carry, CATACLYSM, CHARGE_CUT, DIAGONAL_LEFT, DIAGONAL_RIGHT, exhale, FIERCE_STANCE, OVERHEAD, POUND,
  QUICK_SWEEP, SEISMIC_STOMP, STANCE, STOMP, SWEEP_LEFT, TURN_SWEEP,
} from "./ColossalClips";
import { createColossalStates } from "./KnightStates";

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

/** Enlaza con el siguiente golpe: el arma sigue en alto y el filo, encendido. */
const link = (step: BossStrike, recoverySeconds = 0.45): BossStrike => ({
  ...step,
  isLink: true,
  clip: carry(step.clip),
  attack: { ...step.attack, id: `${step.attack.id}_link`, recoverySeconds },
});

const BLADE = { impact: "blade" } as const;

// Tres ritmos que nunca cambian: rápido (0,85 s, arma baja), normal (1,1-1,2 s, arma al hombro) y
// retrasado (1,7 s, arma en alto y quieta).
const VERTICAL = strike(exhale(OVERHEAD), {
  id: "colossal_vertical",
  damage: 36,
  windupSeconds: 1.2,
  recoverySeconds: 1.8,
  range: 5.5,
  area: { shape: "lane", halfWidth: 0.7 },
}, BLADE);
const LATE_VERTICAL = strike(
  exhale(hold(OVERHEAD)),
  { ...VERTICAL.attack, id: "colossal_lateVertical", damage: 40, windupSeconds: 1.7, recoverySeconds: 2 },
  { ...BLADE, tempo: "late", advance: { distance: 1.8, from: 0.88, to: 1.2 } },
);
const SWEEP = strike(exhale(SWEEP_LEFT), {
  id: "colossal_sweep",
  damage: 30,
  windupSeconds: 1.1,
  activeSeconds: 0.24,
  recoverySeconds: 1.4,
  arcDegrees: 220,
});
const FAST_SWEEP = strike(
  QUICK_SWEEP,
  { id: "colossal_quickSweep", damage: 24, windupSeconds: 0.85, activeSeconds: 0.2, recoverySeconds: 1.3, range: 4.7, arcDegrees: 170 },
  { tempo: "quick" },
);
const DIAGONAL = strike(exhale(DIAGONAL_LEFT), {
  id: "colossal_diagonal",
  damage: 33,
  windupSeconds: 1.1,
  recoverySeconds: 1.4,
  arcDegrees: 90,
}, BLADE);
const COUNTER_DIAGONAL = strike(exhale(DIAGONAL_RIGHT), {
  id: "colossal_counterDiagonal",
  damage: 33,
  windupSeconds: 1.1,
  recoverySeconds: 1.4,
  arcDegrees: 90,
}, BLADE);
const GROUND_POUND = strike(
  POUND,
  {
    id: "colossal_pound",
    damage: 26,
    windupSeconds: 1.1,
    activeSeconds: 0.34,
    recoverySeconds: 1.5,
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
    windupSeconds: 0.85,
    activeSeconds: 0.2,
    recoverySeconds: 1.1,
    range: 3.2,
    arcDegrees: 360,
    area: { shape: "wave", forward: 0.3 },
  },
  { advance: undefined, isKick: true, impact: "stomp", tempo: "quick" },
);
const WHIRL = strike(
  exhale(BODY_SPIN),
  { id: "colossal_bodySpin", damage: 34, windupSeconds: 1.1, activeSeconds: 0.5, recoverySeconds: 1.6, arcDegrees: 360 },
  { advance: { distance: 1.6, from: 0.8, to: 1.4 } },
);
const CHARGE: BossManeuver = {
  kind: "maneuver",
  move: "rush",
  prepareSeconds: 0.8,
  seconds: 2.5,
  recoverySeconds: 0,
  speed: 6.4,
  turnRate: 1.8,
  stopDistance: 5.2,
};
const CHARGE_SWING = strike(
  exhale(CHARGE_CUT),
  { id: "colossal_chargeCut", damage: 34, windupSeconds: 0.6, activeSeconds: 0.22, recoverySeconds: 1.7, range: 4.8, arcDegrees: 180 },
  { advance: { distance: 2.4, from: 0, to: 1.2 } },
);

/** Golpe con onda que solo se evita moviéndose. */
const special = (
  clip: StrikeClip,
  attack: Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "activeSeconds" | "recoverySeconds" | "range">,
  forward: number,
  options: Partial<Omit<BossStrike, "kind" | "attack" | "clip">>,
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
    { id: `colossal_quake${index}`, damage: 24, windupSeconds, activeSeconds: range * 0.07, recoverySeconds, range },
    1.7,
    { impact: "pound", isLink: index < 3 },
  );

const SINGLE = { minDistance: 1.5, maxDistance: 5.8 };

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
  // Más alcance y daño, pero ni un golpe más rápido: sigue siendo una mole.
  phaseTwo: { windup: 1, damage: 1.15, range: 1.1, speed: 1 },
  awakenSeconds: 2.6,
  transitionSeconds: 4.4,
  deathSeconds: 4.6,
  minResumeWindup: 1,
  specialGapSeconds: 34,
  rearGuard: {
    step: strike(
      exhale(TURN_SWEEP),
      { id: "colossal_rearSweep", damage: 28, windupSeconds: 0.9, activeSeconds: 0.24, recoverySeconds: 1.5, range: 5, arcDegrees: 220 },
      { turnRate: 4, advance: undefined },
    ),
    afterSeconds: 2.5,
    angleDegrees: 110,
    maxDistance: 6.5,
  },
  patterns: [
    // Primera fase: golpes sueltos y parejas bien separadas.
    { id: "vertical", steps: [VERTICAL], phases: [1, 2], ...SINGLE, weight: 2, cooldownSeconds: 5 },
    { id: "lateVertical", steps: [LATE_VERTICAL], phases: [1, 2], ...SINGLE, weight: 1.6, cooldownSeconds: 9 },
    { id: "sweep", steps: [SWEEP], phases: [1], minDistance: 0, maxDistance: 5.8, maxAngle: 100, weight: 2, cooldownSeconds: 5 },
    { id: "quickSweep", steps: [FAST_SWEEP], phases: [1, 2], minDistance: 0, maxDistance: 5, weight: 2, cooldownSeconds: 6 },
    { id: "diagonal", steps: [DIAGONAL], phases: [1], ...SINGLE, weight: 1.6, cooldownSeconds: 6 },
    { id: "counterDiagonal", steps: [COUNTER_DIAGONAL], phases: [1], ...SINGLE, weight: 1.6, cooldownSeconds: 6 },
    { id: "pound", steps: [GROUND_POUND], phases: [1], minDistance: 0, maxDistance: 5.5, maxAngle: 90, weight: 1.4, cooldownSeconds: 10 },
    { id: "stomp", steps: [STAMP], phases: [1, 2], minDistance: 0, maxDistance: 3.1, maxAngle: 180, weight: 2.4, cooldownSeconds: 8 },
    { id: "charge", steps: [CHARGE, CHARGE_SWING], phases: [1], minDistance: 7.5, maxDistance: 60, weight: 4, cooldownSeconds: 5 },
    { id: "verticalSweep", steps: [link(VERTICAL), SWEEP], phases: [1], ...SINGLE, weight: 2.4, cooldownSeconds: 8 },
    { id: "diagonalStomp", steps: [link(DIAGONAL), { ...STAMP, onlyWithin: 5 }], phases: [1], ...SINGLE, weight: 2, cooldownSeconds: 9 },
    // El vertical llega tarde: quien responde al levantar el arma, falla.
    { id: "sweepLate", steps: [link(SWEEP), LATE_VERTICAL], phases: [1], minDistance: 0, maxDistance: 5.8, weight: 2.4, cooldownSeconds: 10 },
    { id: "poundCharge", steps: [link(GROUND_POUND, 0.7), CHARGE, CHARGE_SWING], phases: [1, 2], minDistance: 1.5, maxDistance: 7, weight: 2.6, cooldownSeconds: 14 },

    // Segunda fase: cadenas más largas y con más alcance, al mismo ritmo.
    { id: "crossedVertical", steps: [link(DIAGONAL), link(COUNTER_DIAGONAL), { ...LATE_VERTICAL, attack: { ...LATE_VERTICAL.attack, recoverySeconds: 2.2 } }], phases: [2], minDistance: 1.5, maxDistance: 6.2, weight: 3, cooldownSeconds: 9 },
    { id: "stompSpin", steps: [link(STAMP), WHIRL], phases: [2], minDistance: 0, maxDistance: 5, maxAngle: 120, weight: 2.8, cooldownSeconds: 9 },
    { id: "chargeSlam", steps: [CHARGE, link(CHARGE_SWING), { ...VERTICAL, attack: { ...VERTICAL.attack, recoverySeconds: 2 } }], phases: [2], minDistance: 6.5, maxDistance: 60, weight: 4, cooldownSeconds: 8 },

    // Especiales: el espacio entre dos cualesquiera lo marca `specialGapSeconds`.
    {
      id: "cataclysm",
      steps: [
        special(
          CATACLYSM,
          { id: "colossal_cataclysm", damage: 60, windupSeconds: 2.5, activeSeconds: 0.9, recoverySeconds: 3.4, range: 14 },
          3.4,
          { impact: "cataclysm" },
        ),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 11,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 100,
    },
    {
      id: "quakes",
      steps: [quake(1, 1.8, 6, 0.35), quake(2, 1, 8.5, 0.35), quake(3, 1, 11, 2.8)],
      phases: [2],
      minDistance: 0,
      maxDistance: 9,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 100,
    },
    {
      id: "seismicStomp",
      steps: [
        special(
          SEISMIC_STOMP,
          { id: "colossal_seismicStomp", damage: 42, windupSeconds: 1.6, activeSeconds: 0.5, recoverySeconds: 2.6, range: 8 },
          0.3,
          { isKick: true, impact: "quake" },
        ),
      ],
      phases: [2],
      minDistance: 0,
      maxDistance: 7,
      maxAngle: 180,
      weight: 6,
      cooldownSeconds: 100,
    },
  ],
};
