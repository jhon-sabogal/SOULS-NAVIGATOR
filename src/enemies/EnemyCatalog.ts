import type { AttackDefinition } from "@/combat/AttackTypes";
import type { Substance } from "@/combat/Opponent";
import type { FootworkDefinition, HopDirection } from "./Footwork";
import type { PatternRule } from "./PatternPicker";

export type EnemyType = "stalker" | "guardian" | "colossus" | "spectre";

/**
 * Cómo reacciona al jugador: `hunt` lo detecta de lejos y lo persigue mucho, `guard` defiende su
 * zona y vuelve pronto, y `ambush` espera agazapado hasta tenerlo encima.
 */
export type EnemyBehavior = "hunt" | "guard" | "ambush";

/** Un golpe, o un salto para recolocarse entre dos. */
export type EnemyStep = AttackDefinition | { hop: HopDirection };

/** Uno o varios pasos encadenados, siempre los mismos. */
export interface EnemyPattern extends PatternRule {
  steps: readonly EnemyStep[];
}

/** Distancias en metros, tiempos en segundos y velocidades en metros por segundo. */
export interface EnemyDefinition {
  name: string;
  substance: Substance;
  maxHealth: number;
  /** Fuerza de los golpes que aguanta antes de perder el equilibrio. */
  poise: number;
  /** Experiencia que da al derrotarlo. */
  experience: number;
  height: number;
  radius: number;
  turnRate: number;
  returnSpeed: number;
  aggroDistance: number;
  loseDistance: number;
  /** Máximo que se aleja de su sitio antes de volver. */
  leashDistance: number;
  footwork: FootworkDefinition;
  /** Cómo reacciona saltando; los que no lo tienen aguantan de frente. */
  reflexes?: {
    /** Probabilidad de apartarse al ver venir un golpe, y de hacerlo tras terminar los suyos. */
    dodgeChance: number;
    afterCombo: number;
    cooldownSeconds: number;
    /** No deja que el jugador se le acerque más que esto. */
    keepAway?: number;
  };
  /** Distancia mínima al jugador al avanzar con un golpe. */
  lungeStopDistance: number;
  /** Avance de la preparación (0 a 1) a partir del cual la dirección del golpe ya no cambia. */
  lockAt: number;
  /** Pausa entre patrones. */
  rest: { min: number; max: number };
  patterns: readonly EnemyPattern[];
}

const attack = (
  definition: Pick<
    AttackDefinition,
    "id" | "damage" | "windupSeconds" | "recoverySeconds" | "range" | "arcDegrees"
  > &
    Partial<AttackDefinition>,
): AttackDefinition => ({
  kind: "light",
  staminaCost: 0,
  activeSeconds: 0.15,
  isParryable: true,
  ...definition,
});

const HOP_BACK: EnemyStep = { hop: "back" };
const HOP_SIDE: EnemyStep = { hop: "side" };

// --- Acechador ------------------------------------------------------------------------------------

const CLAW = attack({
  id: "stalker_claw",
  damage: 10,
  windupSeconds: 0.46,
  activeSeconds: 0.12,
  recoverySeconds: 0.1,
  range: 1.9,
  arcDegrees: 110,
  lungeDistance: 3.2,
  lungeFrom: 0.2,
});
/** Enlazan con otro golpe: preparación corta y casi sin recuperación. */
const CLAW_LEFT = { ...CLAW, id: "stalker_claw_left", windupSeconds: 0.32 };
const CLAW_RIGHT = { ...CLAW, id: "stalker_claw_right", windupSeconds: 0.32 };
const CLAW_END = {
  ...CLAW,
  id: "stalker_claw_end",
  damage: 14,
  windupSeconds: 0.44,
  recoverySeconds: 0.95,
};
/** Cuando el combo parecía terminado, se yergue despacio y descarga las dos garras. */
const CLAW_LATE = { ...CLAW_END, id: "stalker_claw_late", damage: 17, windupSeconds: 0.82 };
const POUNCE = attack({
  id: "stalker_pounce",
  damage: 15,
  windupSeconds: 0.56,
  activeSeconds: 0.28,
  recoverySeconds: 0.14,
  range: 1.6,
  arcDegrees: 90,
  lungeDistance: 6,
});
const POUNCE_END = { ...POUNCE, id: "stalker_pounce_end", windupSeconds: 0.5, recoverySeconds: 0.8 };

// --- Guardián -------------------------------------------------------------------------------------

const SLASH = attack({
  id: "guardian_slash",
  damage: 16,
  windupSeconds: 0.62,
  recoverySeconds: 0.12,
  range: 2.4,
  arcDegrees: 120,
  lungeDistance: 3.4,
  lungeFrom: 0.25,
});
const SLASH_BACK = { ...SLASH, id: "guardian_slash_back", windupSeconds: 0.44 };
const SLASH_END = {
  ...SLASH,
  id: "guardian_slash_end",
  damage: 19,
  windupSeconds: 0.52,
  recoverySeconds: 0.9,
};
/** Mismo tajo, pero aguanta el sable atrás: castiga a quien se adelanta. */
const SLASH_LATE = { ...SLASH, id: "guardian_slash_late", damage: 21, windupSeconds: 1.05, recoverySeconds: 0.9 };
/** Entra corriendo y corta al llegar. */
const DASH_CUT = {
  ...SLASH,
  id: "guardian_dash_cut",
  windupSeconds: 0.68,
  activeSeconds: 0.18,
  lungeDistance: 5.6,
  lungeFrom: 0.2,
};
const OVERHEAD = attack({
  id: "guardian_overhead",
  kind: "heavy",
  damage: 27,
  windupSeconds: 0.86,
  recoverySeconds: 0.95,
  range: 2.6,
  arcDegrees: 70,
  lungeDistance: 3.4,
  lungeFrom: 0.35,
});
const OVERHEAD_LATE = { ...OVERHEAD, id: "guardian_overhead_late", damage: 30, windupSeconds: 1.3 };
const GUARDIAN_LEAP = {
  ...OVERHEAD,
  id: "guardian_leap",
  damage: 24,
  windupSeconds: 0.74,
  activeSeconds: 0.27,
  recoverySeconds: 0.2,
  range: 1.9,
  lungeDistance: 5.6,
  lungeFrom: 1,
};
/** No admite parry: se señala en rojo y hay que apartarse. */
const CRUSH = attack({
  id: "guardian_crush",
  kind: "special",
  damage: 40,
  windupSeconds: 1.3,
  recoverySeconds: 1.2,
  range: 2.8,
  arcDegrees: 90,
  lungeDistance: 2.2,
  lungeFrom: 0.74,
  isParryable: false,
});

// --- Coloso ---------------------------------------------------------------------------------------

const SLAM = attack({
  id: "colossus_slam",
  kind: "heavy",
  damage: 34,
  windupSeconds: 1.05,
  activeSeconds: 0.18,
  recoverySeconds: 1.1,
  range: 3.7,
  arcDegrees: 80,
  lungeDistance: 2.8,
  lungeFrom: 0.3,
});
const SLAM_LINK = { ...SLAM, id: "colossus_slam_link", recoverySeconds: 0.25 };
const SWEEP = attack({
  id: "colossus_sweep",
  kind: "heavy",
  damage: 26,
  windupSeconds: 0.98,
  activeSeconds: 0.22,
  recoverySeconds: 0.2,
  range: 3.8,
  arcDegrees: 200,
  lungeDistance: 2.6,
  lungeFrom: 0.3,
});
/** Aprovecha la inercia del barrido para volver con el tronco. */
const SWEEP_BACK = { ...SWEEP, id: "colossus_sweep_back", windupSeconds: 0.72 };
const SWEEP_END = { ...SWEEP_BACK, id: "colossus_sweep_end", recoverySeconds: 1.1 };
const CHARGE = attack({
  id: "colossus_charge",
  kind: "heavy",
  damage: 30,
  windupSeconds: 0.95,
  activeSeconds: 0.58,
  recoverySeconds: 0.25,
  range: 2.8,
  arcDegrees: 90,
  lungeDistance: 8.4,
});
const QUAKE = attack({
  id: "colossus_quake",
  kind: "special",
  damage: 40,
  windupSeconds: 1.6,
  recoverySeconds: 1.6,
  range: 5,
  arcDegrees: 360,
  isParryable: false,
});

// --- Espectro -------------------------------------------------------------------------------------

const ORB = attack({
  id: "spectre_orb",
  damage: 14,
  windupSeconds: 0.78,
  recoverySeconds: 0.12,
  range: 22,
  arcDegrees: 0,
  orbSpeed: 13,
});
/** Apunta hacia donde el jugador se mueve. */
const ORB_AHEAD = { ...ORB, id: "spectre_orb_ahead", windupSeconds: 0.52, recoverySeconds: 0.55, orbLead: 1 };
const VOLLEY = {
  ...ORB,
  id: "spectre_volley",
  damage: 11,
  windupSeconds: 0.9,
  activeSeconds: 1.05,
  recoverySeconds: 0.6,
  hitCount: 3,
  orbLead: 0.95,
};
const FAN = { ...ORB, id: "spectre_fan", damage: 13, windupSeconds: 1, recoverySeconds: 0.6, orbFan: { count: 3, degrees: 15 } };
const TOUCH = attack({
  id: "spectre_touch",
  damage: 15,
  windupSeconds: 0.54,
  recoverySeconds: 0.2,
  range: 2.2,
  arcDegrees: 130,
  lungeDistance: 2.4,
  lungeFrom: 0.3,
});
const NOVA = attack({
  id: "spectre_nova",
  kind: "special",
  damage: 26,
  windupSeconds: 1.15,
  recoverySeconds: 0.9,
  range: 3.4,
  arcDegrees: 360,
  isParryable: false,
});

export const ENEMY_CATALOG: Record<EnemyType, EnemyDefinition> = {
  /** Ágil: poca vida, no para quieto, encadena garras y entra y sale a saltos. */
  stalker: {
    name: "Acechador",
    substance: "flesh",
    maxHealth: 95,
    poise: 30,
    experience: 35,
    height: 1.9,
    radius: 0.38,
    turnRate: 10,
    returnSpeed: 4,
    aggroDistance: 11,
    loseDistance: 20,
    leashDistance: 26,
    footwork: { orbitDistance: 3.7, orbitSpeed: 3.5, runSpeed: 7.4, reach: 1.9, hop: { speed: 9.5, seconds: 0.3 } },
    reflexes: { dodgeChance: 0.42, afterCombo: 0.55, cooldownSeconds: 2.6 },
    lungeStopDistance: 1.1,
    lockAt: 0.86,
    rest: { min: 0.35, max: 0.95 },
    patterns: [
      { id: "claws", steps: [CLAW, CLAW_LEFT, CLAW_END], minDistance: 0, maxDistance: 2.9, weight: 3, cooldownSeconds: 0 },
      { id: "flurry", steps: [CLAW, CLAW_LEFT, CLAW_RIGHT, CLAW_LEFT, CLAW_LATE], minDistance: 0, maxDistance: 2.9, weight: 2, cooldownSeconds: 7 },
      { id: "hitAndRun", steps: [CLAW, HOP_BACK, POUNCE_END], minDistance: 0, maxDistance: 2.9, weight: 2, cooldownSeconds: 6 },
      { id: "flank", steps: [HOP_SIDE, CLAW, CLAW_END], minDistance: 1.6, maxDistance: 4.4, weight: 2, cooldownSeconds: 5 },
      { id: "pounce", steps: [POUNCE, CLAW_LEFT, CLAW_END], minDistance: 3.4, maxDistance: 8, weight: 4, cooldownSeconds: 4.5 },
    ],
  },
  /** Humanoide: alterna golpes rápidos, golpes que aguanta y algún salto. */
  guardian: {
    name: "Guardián Antiguo",
    substance: "metal",
    maxHealth: 220,
    poise: 70,
    experience: 70,
    height: 2.2,
    radius: 0.48,
    turnRate: 7,
    returnSpeed: 3,
    aggroDistance: 10,
    loseDistance: 18,
    leashDistance: 22,
    footwork: { orbitDistance: 3.6, orbitSpeed: 2.6, runSpeed: 6.4, reach: 2.3, hop: { speed: 7.5, seconds: 0.34 } },
    reflexes: { dodgeChance: 0.24, afterCombo: 0.25, cooldownSeconds: 4 },
    lungeStopDistance: 1.3,
    lockAt: 0.82,
    rest: { min: 0.45, max: 1.1 },
    patterns: [
      { id: "double", steps: [SLASH, SLASH_END], minDistance: 0, maxDistance: 3.2, weight: 3, cooldownSeconds: 0 },
      { id: "triple", steps: [SLASH, SLASH_BACK, OVERHEAD], minDistance: 0, maxDistance: 3.2, weight: 3, cooldownSeconds: 5 },
      { id: "feint", steps: [SLASH, SLASH_BACK, SLASH_LATE], minDistance: 0, maxDistance: 3.2, weight: 2, cooldownSeconds: 6 },
      { id: "overhead", steps: [OVERHEAD_LATE], minDistance: 0, maxDistance: 3.2, weight: 1.5, cooldownSeconds: 6 },
      { id: "backAndLeap", steps: [SLASH, HOP_BACK, GUARDIAN_LEAP, SLASH_END], minDistance: 0, maxDistance: 3, weight: 1.5, cooldownSeconds: 9 },
      { id: "dashCut", steps: [DASH_CUT, SLASH_END], minDistance: 3, maxDistance: 4.7, weight: 3, cooldownSeconds: 4 },
      { id: "leap", steps: [GUARDIAN_LEAP, SLASH_END], minDistance: 4.4, maxDistance: 7, weight: 2, cooldownSeconds: 6 },
      { id: "crush", steps: [CRUSH], minDistance: 0, maxDistance: 3.4, weight: 1, cooldownSeconds: 15 },
    ],
  },
  /** Pesado: lento y muy resistente; siempre avanza y barre a quien intenta rodearlo. */
  colossus: {
    name: "Coloso Musgoso",
    substance: "stone",
    maxHealth: 380,
    poise: 170,
    experience: 130,
    height: 3.2,
    radius: 0.95,
    turnRate: 3.6,
    returnSpeed: 2.4,
    aggroDistance: 11,
    loseDistance: 19,
    leashDistance: 20,
    footwork: { orbitDistance: 3.2, orbitSpeed: 1.5, runSpeed: 4.1, reach: 2.9 },
    lungeStopDistance: 1.9,
    lockAt: 0.72,
    rest: { min: 0.6, max: 1.2 },
    patterns: [
      { id: "slam", steps: [SLAM], minDistance: 0, maxDistance: 4.8, weight: 1.5, cooldownSeconds: 0 },
      { id: "sweeps", steps: [SWEEP, SWEEP_END], minDistance: 0, maxDistance: 4.6, maxAngle: 110, weight: 3, cooldownSeconds: 0 },
      { id: "sweepsAndSlam", steps: [SWEEP, SWEEP_BACK, SLAM], minDistance: 0, maxDistance: 4.6, maxAngle: 110, weight: 2.5, cooldownSeconds: 7 },
      { id: "slamAndSweep", steps: [SLAM_LINK, SWEEP_END], minDistance: 0, maxDistance: 4.8, weight: 2.5, cooldownSeconds: 4 },
      { id: "charge", steps: [CHARGE, SWEEP_END], minDistance: 4.6, maxDistance: 9.5, weight: 3, cooldownSeconds: 6 },
      { id: "quake", steps: [QUAKE], minDistance: 0, maxDistance: 4.2, maxAngle: 180, weight: 1.3, cooldownSeconds: 14 },
    ],
  },
  /** Fantástico: flota sin parar a media distancia y lanza orbes que se pueden desviar con parry. */
  spectre: {
    name: "Espectro Lúcido",
    substance: "ghost",
    maxHealth: 110,
    poise: 36,
    experience: 60,
    height: 2.1,
    radius: 0.42,
    turnRate: 8,
    returnSpeed: 3.4,
    aggroDistance: 16,
    loseDistance: 25,
    leashDistance: 24,
    footwork: { orbitDistance: 8.5, orbitSpeed: 3.3, runSpeed: 4.8, reach: 8, hop: { speed: 11, seconds: 0.42 } },
    reflexes: { dodgeChance: 0.35, afterCombo: 0, cooldownSeconds: 4.2, keepAway: 3.6 },
    lungeStopDistance: 1.2,
    lockAt: 0.85,
    rest: { min: 0.4, max: 1 },
    patterns: [
      { id: "orbs", steps: [ORB, ORB_AHEAD], minDistance: 3.6, maxDistance: 17, weight: 2.5, cooldownSeconds: 0 },
      { id: "volley", steps: [VOLLEY], minDistance: 3.6, maxDistance: 17, weight: 2.5, cooldownSeconds: 4 },
      { id: "fan", steps: [FAN], minDistance: 3.6, maxDistance: 13, weight: 2, cooldownSeconds: 5 },
      { id: "drift", steps: [HOP_SIDE, ORB_AHEAD], minDistance: 3.6, maxDistance: 14, weight: 1.5, cooldownSeconds: 6 },
      { id: "touch", steps: [TOUCH, HOP_BACK], minDistance: 0, maxDistance: 3.6, weight: 3, cooldownSeconds: 0 },
      { id: "nova", steps: [NOVA, HOP_BACK], minDistance: 0, maxDistance: 3.4, weight: 1.5, cooldownSeconds: 11 },
    ],
  },
};
