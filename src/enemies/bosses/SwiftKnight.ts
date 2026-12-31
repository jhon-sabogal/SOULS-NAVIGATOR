import { hold, type StrikeClip } from "@/characters/Pose";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { BossDefinition, BossManeuver, BossStep, BossStrike } from "./BossTypes";
import { createSwiftStates } from "./KnightStates";
import {
  AFTERSHOCK, BACK_KICK, CHOP, createSpin, CUT_LEFT, CUT_RIGHT, DEADLY_SWEEP, DIAGONAL_LEFT, DIAGONAL_RIGHT, DIVE_KICK,
  DOUBLE_THROW, FAN_THROW, FIERCE_STANCE, LEAP, LEAPING_THROW, LOW_KICK, PIERCE, ROUNDHOUSE, STANCE, SUMMON, THRUST,
  THRUST_KICK, UPPERCUT, UPPERCUT_RIGHT,
} from "./SwiftClips";

type Timing = Pick<AttackDefinition, "id" | "damage" | "windupSeconds" | "recoverySeconds"> & Partial<AttackDefinition>;
type Movement = Partial<Omit<BossStrike, "kind" | "attack" | "clip">>;

/** Cada corte entra con un impulso que alcanza a quien pasea a su alrededor o retrocede andando. */
const strike = (clip: StrikeClip, attack: Timing, options: Movement = {}): BossStrike => ({
  kind: "strike",
  clip,
  turnRate: 8,
  lockAt: 0.8,
  advance: { distance: 2.7, from: 0.45, to: 1.5 },
  ...options,
  attack: {
    kind: "light",
    staminaCost: 0,
    activeSeconds: 0.12,
    range: 4.1,
    arcDegrees: 150,
    isParryable: true,
    ...attack,
  },
});

/** Recuperación de los golpes que enlazan con otro. */
const LINK = 0.05;

/** Enlaza con otro golpe, con la preparación que le toque en esa combinación. */
const link = (step: BossStrike, windupSeconds: number, changes: Partial<AttackDefinition> = {}): BossStrike => ({
  ...step,
  isLink: true,
  attack: { ...step.attack, id: `${step.attack.id}_link`, windupSeconds, recoverySeconds: LINK, ...changes },
});

// --- Espada: los remates ligeros apenas lo frenan; los pesados son el turno del jugador -----------------

const SLASH = strike(CUT_LEFT, { id: "swift_slash", damage: 18, windupSeconds: 0.46, recoverySeconds: 0.6 });
const BACKHAND = strike(CUT_RIGHT, { id: "swift_backhand", damage: 18, windupSeconds: 0.4, recoverySeconds: 0.62 });
const DIAGONAL = strike(DIAGONAL_LEFT, { id: "swift_diagonal", damage: 17, windupSeconds: 0.5, recoverySeconds: 0.85, arcDegrees: 110 });
const RISE = strike(UPPERCUT, { id: "swift_uppercut", damage: 15, windupSeconds: 0.5, recoverySeconds: 0.8, arcDegrees: 90 });
const RISE_BACK = strike(UPPERCUT_RIGHT, { id: "swift_uppercutBack", damage: 15, windupSeconds: 0.4, recoverySeconds: 0.8, arcDegrees: 90 });
const CLEAVE = strike(CHOP, { id: "swift_return", kind: "heavy", damage: 20, windupSeconds: 0.48, recoverySeconds: 1.1, arcDegrees: 60, range: 4.2 });
/** Aguanta la espada quieta en lo alto: quien se precipita recibe el golpe. */
const LATE_CLEAVE = strike(
  hold(CHOP),
  { id: "swift_chop", kind: "heavy", damage: 23, windupSeconds: 0.98, recoverySeconds: 1.3, arcDegrees: 60, range: 4.2 },
  { advance: { distance: 3.1, from: 0.84, to: 1.5 }, lockAt: 0.86 },
);

/** La estocada llega lejos, pero en línea recta: se esquiva de lado. */
const createStab = (id: string, windupSeconds: number, distance = 5): BossStrike =>
  strike(
    THRUST,
    {
      id,
      damage: 22,
      windupSeconds,
      activeSeconds: 0.14,
      recoverySeconds: 1,
      range: 4.5,
      arcDegrees: 40,
      area: { shape: "lane", halfWidth: 0.45 },
      isThrust: true,
    },
    { advance: { distance, from: 0.82, to: 1.5 }, lockAt: 0.76 },
  );
const STAB = createStab("swift_thrust", 0.54);

/** Cortes de la floritura: poco daño cada uno y muy seguidos. */
const FLURRY = [CUT_LEFT, CUT_RIGHT, DIAGONAL_LEFT, DIAGONAL_RIGHT, CUT_LEFT].map((clip, i) =>
  strike(
    clip,
    { id: `swift_flurry${i + 1}`, damage: 9, windupSeconds: i === 0 ? 0.5 : 0.33, activeSeconds: 0.1, recoverySeconds: LINK },
    { isLink: true, turnRate: 10, advance: { distance: 2.3, from: 0.3, to: 1.5 } },
  ),
);

/** Vueltas de espada sin pausa; cada una lo acerca más. */
const createSpins = (count: number, damage: number): BossStrike[] =>
  Array.from({ length: count }, (_, i) =>
    strike(
      createSpin(0, i === 0),
      {
        id: `swift_dance${i + 1}`,
        damage,
        windupSeconds: i === 0 ? 0.66 : 0.3,
        activeSeconds: 0.14,
        recoverySeconds: 0.03,
        range: 4.1,
        arcDegrees: 360,
      },
      { isLink: true, turnRate: 6, advance: i === 0 ? { distance: 4.2, from: 0.6, to: 2 } : { distance: 2, from: 0.1, to: 2 } },
    ),
  );
/** La última vuelta se abre mucho más: retroceder no basta. */
const WIDE_SPIN = strike(
  createSpin(0, false),
  { id: "swift_wideSpin", damage: 20, windupSeconds: 0.4, activeSeconds: 0.14, recoverySeconds: 1.15, range: 4.7, arcDegrees: 360 },
  { turnRate: 6, advance: { distance: 3.8, from: 0.1, to: 1.6 } },
);
/** Barrido rojo a ras de suelo que cierra la danza: hay que rodar o alejarse. */
const RED_SWEEP = strike(
  DEADLY_SWEEP,
  {
    id: "swift_deadlySweep",
    kind: "special",
    damage: 32,
    windupSeconds: 0.95,
    activeSeconds: 0.2,
    recoverySeconds: 1.6,
    range: 5.6,
    arcDegrees: 360,
    area: { shape: "wave", forward: 0 },
    isParryable: false,
  },
  { advance: undefined },
);

// --- Patadas: alcanzan menos que la espada, pero lo acercan ---------------------------------------------

const kick = (clip: StrikeClip, attack: Timing, distance = 2.4): BossStrike =>
  strike(clip, { range: 3.1, arcDegrees: 130, ...attack }, { isKick: true, advance: { distance, from: 0.45, to: 1.4 } });

const HIGH_KICK = kick(ROUNDHOUSE, { id: "swift_roundhouse", damage: 13, windupSeconds: 0.52, recoverySeconds: 0.8 });
const SWEEP_KICK = kick(LOW_KICK, { id: "swift_lowKick", damage: 14, windupSeconds: 0.42, recoverySeconds: 0.66, arcDegrees: 200 });
const HEEL_KICK = kick(BACK_KICK, { id: "swift_backKick", damage: 12, windupSeconds: 0.4, recoverySeconds: 0.8 });
const PUSH_KICK = kick(
  THRUST_KICK,
  { id: "swift_pushKick", kind: "heavy", damage: 23, windupSeconds: 0.56, recoverySeconds: 1.2, range: 3.4, arcDegrees: 50 },
  3.4,
);

// --- Por el aire -------------------------------------------------------------------------------------

const LEAP_CUT = strike(
  LEAP,
  { id: "swift_leap", kind: "heavy", damage: 24, windupSeconds: 0.82, recoverySeconds: 0.95, range: 4, arcDegrees: 80 },
  { advance: { distance: 8, from: 0.48, to: 1 }, leapHeight: 2.2, lockAt: 0.64, impact: "landing" },
);
/** Sube, se queda suspendido corrigiendo la dirección y cae en picado con el talón por delante. */
const DIVE = strike(
  DIVE_KICK,
  { id: "swift_dive", kind: "heavy", damage: 24, windupSeconds: 0.98, activeSeconds: 0.14, recoverySeconds: 0.95, range: 3.2, arcDegrees: 110 },
  { advance: { distance: 8.8, from: 0.22, to: 1.05 }, leapHeight: 3.6, leapHang: 0.36, lockAt: 0.72, isKick: true, impact: "landing" },
);
/** Con la hoja clavada tras el salto, el suelo responde: caer no era el final. */
const SHOCK = strike(
  AFTERSHOCK,
  { id: "swift_aftershock", damage: 17, windupSeconds: 0.5, activeSeconds: 0.3, recoverySeconds: 1.1, range: 5.4, arcDegrees: 360, area: { shape: "wave", forward: 1.9 } },
  { advance: undefined, impact: "pound" },
);

// --- Cuchillas ---------------------------------------------------------------------------------------

const KNIVES = { damage: 9, recoverySeconds: 0.12, range: 20, orbSpeed: 22, orbLead: 0.85, isBlade: true };
const THROW = strike(
  DOUBLE_THROW,
  { ...KNIVES, id: "swift_knives", windupSeconds: 0.5, activeSeconds: 0.44, hitCount: 2 },
  { advance: undefined, isLink: true },
);
/** Las lanza mientras salta hacia atrás. */
const LEAPING_KNIVES = strike(
  LEAPING_THROW,
  { ...KNIVES, id: "swift_leapingKnives", windupSeconds: 0.55, activeSeconds: 0.44, hitCount: 2 },
  { advance: { distance: -4.4, from: 0.36, to: 1.7 }, leapHeight: 1.7, isLink: true },
);
/** Abanicos que cubren los lados: el segundo tapa los huecos del primero. */
const createFan = (count: number, windupSeconds: number): BossStrike =>
  strike(
    FAN_THROW,
    { ...KNIVES, id: `swift_knifeFan${count}`, damage: 10, windupSeconds, activeSeconds: 0.1, recoverySeconds: 0.16, orbSpeed: 19, orbLead: 0.35, orbFan: { count, degrees: 13 } },
    { advance: undefined, isLink: true },
  );
/** Quedan suspendidas sobre él y salen de una en una mientras sigue atacando. */
const PHANTOM_BLADES = strike(
  SUMMON,
  {
    ...KNIVES,
    id: "swift_phantomBlades",
    damage: 11,
    windupSeconds: 0.7,
    activeSeconds: 0.1,
    recoverySeconds: 0.12,
    orbSpeed: 21,
    orbFan: { count: 5, degrees: 0 },
    orbHover: { delaySeconds: 1.1, gapSeconds: 0.62 },
  },
  { advance: undefined, isLink: true },
);

// --- Desplazamientos ---------------------------------------------------------------------------------

/** Se deshace en sombra y rodea al jugador; la hoja sigue a la vista y delata por dónde va. */
const SHADOW_STEP: BossManeuver = { kind: "maneuver", move: "shadow", prepareSeconds: 0.24, seconds: 0.6, recoverySeconds: 0.05, speed: 18 };
const SIDESTEP: BossManeuver = { kind: "maneuver", move: "sidestep", prepareSeconds: 0.04, seconds: 0.28, recoverySeconds: 0.02, speed: 14 };
const RETREAT: BossManeuver = { kind: "maneuver", move: "retreat", prepareSeconds: 0.03, seconds: 0.3, recoverySeconds: 0.2, speed: 14 };
/** Salto atrás del que sale atacando. */
const HOP_BACK: BossManeuver = { ...RETREAT, seconds: 0.26, recoverySeconds: 0.02, speed: 14 };
const DASH: BossManeuver = { kind: "maneuver", move: "rush", prepareSeconds: 0.18, seconds: 1.2, recoverySeconds: 0, speed: 14.5, turnRate: 4, stopDistance: 4.4 };
const DASH_CUT = strike(
  DIAGONAL_LEFT,
  { id: "swift_dashCut", damage: 22, windupSeconds: 0.4, recoverySeconds: 1, arcDegrees: 110 },
  { advance: { distance: 3, from: 0, to: 1.4 } },
);

const CLOSE = { minDistance: 0, maxDistance: 5.8 };
const LEAPING = { minDistance: 5, maxDistance: 11 };
const FAR = { minDistance: 6.6, maxDistance: 40 };

const danceOfDeath = (cuts: number): BossStep[] => [...createSpins(cuts, 12), RED_SWEEP];

/**
 * Jefe 1: larguirucho, técnico y muy rápido; dos veces y media más alto que el jugador. Pone a prueba los
 * reflejos y la lectura de combinaciones: sus golpes bajan hasta quien tiene delante.
 * No deja de cambiar de sitio: entra, encadena, se aparta y vuelve por otro ángulo.
 * Distancias en metros, tiempos en segundos y daño sobre los 100 puntos de vida iniciales.
 */
export const SWIFT_KNIGHT: BossDefinition = {
  id: "swiftKnight",
  name: "Caballero Veloz",
  arena: "swiftArena",
  arenaRadius: 19.5,
  awakenDistance: 13,
  maxHealth: 1500,
  experience: 1740,
  height: 4.5,
  radius: 0.85,
  isMassive: false,
  stances: { 1: STANCE, 2: FIERCE_STANCE },
  states: createSwiftStates(STANCE, FIERCE_STANCE),
  movement: {
    walkSpeed: 5.6,
    runSpeed: 10,
    strafeSpeed: 4.8,
    acceleration: 20,
    turnRate: 10,
    near: 3.8,
    far: 5.6,
    run: 7.6,
  },
  rest: { 1: [0.05, 0.28], 2: [0, 0.12] },
  phaseTwo: { windup: 0.88, damage: 1.15, range: 1, speed: 1.1 },
  awakenSeconds: 1.7,
  transitionSeconds: 2.8,
  deathSeconds: 3.4,
  specialGapSeconds: 16,
  chase: {
    step: { kind: "maneuver", move: "rush", prepareSeconds: 0.06, seconds: 0.6, recoverySeconds: 0, speed: 15, turnRate: 9, stopDistance: 4 },
    beyond: 6.4,
  },
  punish: { reactionSeconds: 0.12, cooldownSeconds: 6 },
  retreat: { step: RETREAT, triggerDistance: 4.6, reactionSeconds: 0.1, cooldownSeconds: 5, counter: [STAB] },
  evade: { step: SIDESTEP, minDistance: 6, reactionSeconds: 0.18, cooldownSeconds: 3.2 },
  reposition: [SIDESTEP, HOP_BACK, null, SIDESTEP, SIDESTEP],
  patterns: [
    // Golpes sueltos y combinaciones de dos o tres: mantienen la presión entre las largas.
    { id: "slash", steps: [SLASH], phases: [1], ...CLOSE, weight: 0.8, cooldownSeconds: 4 },
    { id: "thrust", steps: [STAB], phases: [1, 2], minDistance: 4.2, maxDistance: 8.4, weight: 1.8, cooldownSeconds: 4, isPunish: true },
    { id: "doubleCut", steps: [link(DIAGONAL, 0.46), BACKHAND], phases: [1], ...CLOSE, weight: 1.6, cooldownSeconds: 3.5 },
    // Empieza igual que la anterior, pero todavía queda una estocada.
    { id: "doubleCutThrust", steps: [link(DIAGONAL, 0.46), link(BACKHAND, 0.38), createStab("swift_lastThrust", 0.52)], phases: [1, 2], ...CLOSE, weight: 2.2, cooldownSeconds: 6 },
    {
      id: "tripleCut",
      steps: [
        link(SLASH, 0.44, { damage: 12 }),
        link(createStab("swift_shortThrust", 0.38, 3), 0.38, { damage: 14 }),
        strike(DIAGONAL_LEFT, { id: "swift_tripleEnd", damage: 20, windupSeconds: 0.42, recoverySeconds: 1.1, arcDegrees: 110 }),
      ],
      phases: [1, 2],
      ...CLOSE,
      weight: 2.2,
      cooldownSeconds: 6,
    },
    {
      // Tras el primer corte aguanta la espada quieta: quien se precipita recibe el segundo.
      id: "lateCut",
      steps: [
        link(SLASH, 0.44, { damage: 12 }),
        strike(hold(CUT_RIGHT), { id: "swift_lateCut", damage: 21, windupSeconds: 0.92, recoverySeconds: 1.05 }, { advance: { distance: 3.1, from: 0.84, to: 1.5 }, lockAt: 0.86 }),
      ],
      phases: [1, 2],
      ...CLOSE,
      weight: 2,
      cooldownSeconds: 7,
    },
    // Tres cortes a toda velocidad y uno que cierra: la floritura de la segunda fase, en pequeño.
    { id: "quickCuts", steps: [FLURRY[0], FLURRY[1], FLURRY[2], BACKHAND], phases: [1], ...CLOSE, weight: 2.4, cooldownSeconds: 7 },
    // Un tajo por cada lado y la estocada: entre uno y otro cambia de sitio.
    { id: "crossCuts", steps: [link(SLASH, 0.42), SIDESTEP, link(BACKHAND, 0.38), SIDESTEP, STAB], phases: [1, 2], ...CLOSE, weight: 2.4, cooldownSeconds: 8 },
    // Dos tajos que suben y uno que baja.
    { id: "risingCuts", steps: [link(RISE, 0.46), link(RISE_BACK, 0.38), CLEAVE], phases: [1, 2], ...CLOSE, weight: 2.2, cooldownSeconds: 7 },
    { id: "hitAndRun", steps: [link(SLASH, 0.42), HOP_BACK, createStab("swift_returnThrust", 0.46, 5.2)], phases: [1, 2], ...CLOSE, weight: 2, cooldownSeconds: 8 },
    { id: "flankSlash", steps: [SIDESTEP, link(SLASH, 0.4), BACKHAND], phases: [1], minDistance: 2, maxDistance: 7, weight: 1.8, cooldownSeconds: 7 },
    { id: "flankThrust", steps: [SIDESTEP, STAB], phases: [1, 2], minDistance: 3.4, maxDistance: 7.8, weight: 1.3, cooldownSeconds: 8 },

    // Patadas: alto y bajo, y la cadena de cinco.
    { id: "highLowKicks", steps: [link(HIGH_KICK, 0.48), SWEEP_KICK], phases: [1], ...CLOSE, weight: 2, cooldownSeconds: 5 },
    {
      id: "kickChain",
      steps: [link(HIGH_KICK, 0.48), link(HEEL_KICK, 0.38), link(SWEEP_KICK, 0.4), link({ ...HIGH_KICK, attack: { ...HIGH_KICK.attack, id: "swift_roundhouse2" } }, 0.4), PUSH_KICK],
      phases: [1, 2],
      ...CLOSE,
      weight: 2.2,
      cooldownSeconds: 10,
    },

    // Por el aire: aterrizar nunca es el final.
    { id: "leapKick", steps: [link(LEAP_CUT, 0.78), SWEEP_KICK], phases: [1], ...LEAPING, weight: 2.4, cooldownSeconds: 6 },
    { id: "leapUppercut", steps: [link(LEAP_CUT, 0.78), link(RISE, 0.4), CLEAVE], phases: [1, 2], ...LEAPING, weight: 2, cooldownSeconds: 9 },
    { id: "knifeDive", steps: [LEAPING_KNIVES, link(DIVE, 0.92), SWEEP_KICK], phases: [1, 2], minDistance: 1.8, maxDistance: 8.4, weight: 2.2, cooldownSeconds: 11 },

    // De lejos: nadie descansa a distancia.
    { id: "dashCut", steps: [DASH, link(DASH_CUT, 0.38), BACKHAND], phases: [1], ...FAR, weight: 3.6, cooldownSeconds: 4, isPunish: true },
    { id: "knives", steps: [THROW, DASH, DASH_CUT], phases: [1], minDistance: 7.4, maxDistance: 22, weight: 2.4, cooldownSeconds: 9, isPunish: true },
    { id: "dive", steps: [link(DIVE, 0.92), BACKHAND], phases: [1], minDistance: 6, maxDistance: 12, weight: 1.8, cooldownSeconds: 9, isPunish: true },
    // Cuatro vueltas y el barrido rojo; en la segunda fase, cinco.
    { id: "deadlySpin", steps: danceOfDeath(4), phases: [1], minDistance: 2, maxDistance: 7.6, weight: 2.2, cooldownSeconds: 26 },

    // Segunda fase: cadenas largas, varias amenazas a la vez y apenas un respiro.
    {
      // Cinco cortes seguidos, una pausa y el golpe que cierra.
      id: "flourish",
      steps: [...FLURRY, LATE_CLEAVE],
      phases: [2],
      ...CLOSE,
      weight: 2.6,
      cooldownSeconds: 10,
    },
    {
      // Dos barridos bajos seguidos y una patada que se hace esperar.
      id: "kickStorm",
      steps: [
        link(HIGH_KICK, 0.47),
        link(SWEEP_KICK, 0.41),
        link({ ...SWEEP_KICK, attack: { ...SWEEP_KICK.attack, id: "swift_lowKick2" } }, 0.38),
        link(HEEL_KICK, 0.39),
        { ...PUSH_KICK, clip: hold(THRUST_KICK), attack: { ...PUSH_KICK.attack, id: "swift_latePushKick", windupSeconds: 0.95 } },
      ],
      phases: [2],
      ...CLOSE,
      weight: 2.4,
      cooldownSeconds: 11,
    },
    { id: "leapShock", steps: [link(LEAP_CUT, 0.78), link(SHOCK, 0.48), link(RISE, 0.4), CLEAVE], phases: [2], ...LEAPING, weight: 2.8, cooldownSeconds: 9 },
    { id: "shadowThrust", steps: [SHADOW_STEP, link(createStab("swift_shadowThrust", 0.78), 0.78), BACKHAND], phases: [2], minDistance: 2, maxDistance: 10, weight: 2.2, cooldownSeconds: 12, isPunish: true },
    { id: "shadowFlurry", steps: [SHADOW_STEP, FLURRY[0], FLURRY[1], FLURRY[2], SIDESTEP, STAB], phases: [2], minDistance: 2, maxDistance: 10, weight: 2.2, cooldownSeconds: 14 },
    {
      id: "thrustDance",
      steps: [link(STAB, 0.52), HOP_BACK, link(createStab("swift_secondThrust", 0.5, 5), 0.5), SIDESTEP, createStab("swift_thirdThrust", 0.55, 5.4)],
      phases: [2],
      minDistance: 3.4,
      maxDistance: 8.4,
      weight: 2.4,
      cooldownSeconds: 9,
    },
    { id: "whirl", steps: [link(SLASH, 0.43, { damage: 12 }), createSpins(1, 16)[0], WIDE_SPIN], phases: [2], ...CLOSE, weight: 2.2, cooldownSeconds: 9 },
    { id: "deadlySpin5", steps: danceOfDeath(5), phases: [2], minDistance: 2, maxDistance: 7.6, weight: 3, cooldownSeconds: 20 },
    { id: "dashCombo", steps: [DASH, link(DASH_CUT, 0.39), link(BACKHAND, 0.39), SWEEP_KICK], phases: [2], ...FAR, weight: 3.6, cooldownSeconds: 4, isPunish: true },
    { id: "knifeStorm", steps: [createFan(5, 0.54), createFan(4, 0.42), DASH, link(DASH_CUT, 0.39), BACKHAND], phases: [2], minDistance: 6, maxDistance: 22, weight: 2.8, cooldownSeconds: 11, isPunish: true },
    { id: "phantomBlades", steps: [PHANTOM_BLADES, link(SLASH, 0.47), link(BACKHAND, 0.41), STAB], phases: [2], minDistance: 2, maxDistance: 12, weight: 2.6, cooldownSeconds: 17 },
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
            range: 3.6,
            arcDegrees: 30,
            area: { shape: "lane", halfWidth: 0.6 },
            isParryable: false,
          },
          { turnRate: 5, lockAt: 0.8, advance: { distance: 12, from: 1, to: 2, passesThrough: true } },
        ),
      ],
      phases: [2],
      minDistance: 2,
      maxDistance: 11,
      weight: 4,
      cooldownSeconds: 26,
    },
  ],
};
