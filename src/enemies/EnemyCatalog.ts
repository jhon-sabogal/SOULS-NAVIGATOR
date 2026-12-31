import type { AttackDefinition } from "@/combat/AttackTypes";
import type { Substance } from "@/combat/Opponent";

export type EnemyType = "stalker" | "guardian" | "colossus" | "spectre";

/**
 * Cómo reacciona al jugador: `hunt` lo detecta de lejos y lo persigue mucho, `guard` defiende su
 * zona y vuelve pronto, y `ambush` espera agazapado hasta tenerlo encima.
 */
export type EnemyBehavior = "hunt" | "guard" | "ambush";

/** Uno o varios ataques encadenados. */
export type AttackSequence = readonly AttackDefinition[];

/** Distancias en metros, tiempos en segundos y velocidades en metros por segundo. */
export interface EnemyDefinition {
  name: string;
  substance: Substance;
  maxHealth: number;
  /** Experiencia que da al derrotarlo. */
  experience: number;
  height: number;
  radius: number;
  turnRate: number;
  chaseSpeed: number;
  returnSpeed: number;
  aggroDistance: number;
  loseDistance: number;
  /** Máximo que se aleja de su sitio antes de volver. */
  leashDistance: number;
  /** Se detiene a esta distancia del jugador. */
  stopDistance: number;
  /** Si se indica, retrocede cuando el jugador se acerca más que esto. */
  retreatDistance?: number;
  /** Distancia mínima al jugador durante un salto. */
  lungeStopDistance: number;
  meleeTriggerDistance: number;
  comboMaxDistance: number;
  attackCooldownSeconds: number;
  /** Secuencias cuerpo a cuerpo, siempre en el mismo orden para que se puedan aprender. */
  melee: readonly AttackSequence[];
  /** Ataque para cuando el jugador está lejos. */
  longRange: {
    attack: AttackDefinition;
    minDistance: number;
    maxDistance: number;
    cooldownSeconds: number;
  };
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

const CLAW = attack({
  id: "stalker_claw",
  damage: 11,
  windupSeconds: 0.55,
  activeSeconds: 0.12,
  recoverySeconds: 0.6,
  range: 1.9,
  arcDegrees: 110,
});
/** Enlazan con otro golpe: preparación corta y casi sin recuperación. */
const CLAW_LINK = { ...CLAW, id: "stalker_claw_link", damage: 9, recoverySeconds: 0.12 };
const CLAW_FOLLOW = { ...CLAW_LINK, id: "stalker_claw_follow", windupSeconds: 0.38 };
const CLAW_END = {
  ...CLAW,
  id: "stalker_claw_end",
  damage: 13,
  windupSeconds: 0.45,
  recoverySeconds: 1.1,
};

const SLASH = attack({
  id: "guardian_slash",
  damage: 18,
  windupSeconds: 0.75,
  recoverySeconds: 0.8,
  range: 2.4,
  arcDegrees: 120,
});
const SLASH_LINK = { ...SLASH, id: "guardian_slash_link", damage: 14, recoverySeconds: 0.15 };
const SLASH_END = { ...SLASH, id: "guardian_slash_end", windupSeconds: 0.55, recoverySeconds: 1 };
const OVERHEAD = attack({
  id: "guardian_overhead",
  kind: "heavy",
  damage: 28,
  windupSeconds: 1.05,
  recoverySeconds: 1,
  range: 2.6,
  arcDegrees: 70,
});

const SLAM = attack({
  id: "colossus_slam",
  kind: "heavy",
  damage: 32,
  windupSeconds: 1.2,
  activeSeconds: 0.18,
  recoverySeconds: 1.3,
  range: 3.7,
  arcDegrees: 80,
});

const SPECTRE_TOUCH = attack({
  id: "spectre_touch",
  damage: 14,
  windupSeconds: 0.7,
  recoverySeconds: 0.8,
  range: 2.2,
  arcDegrees: 120,
});

export const ENEMY_CATALOG: Record<EnemyType, EnemyDefinition> = {
  /** Ágil: poca vida, combos rápidos y saltos. */
  stalker: {
    name: "Acechador",
    substance: "flesh",
    maxHealth: 90,
    experience: 35,
    height: 1.9,
    radius: 0.38,
    turnRate: 9,
    chaseSpeed: 5.4,
    returnSpeed: 4,
    aggroDistance: 11,
    loseDistance: 20,
    leashDistance: 26,
    stopDistance: 1.6,
    lungeStopDistance: 1.1,
    meleeTriggerDistance: 2.1,
    comboMaxDistance: 3.4,
    attackCooldownSeconds: 1.1,
    melee: [[CLAW_LINK, CLAW_END], [CLAW], [CLAW_LINK, CLAW_FOLLOW, CLAW_END]],
    longRange: {
      attack: attack({
        id: "stalker_pounce",
        damage: 15,
        windupSeconds: 0.65,
        activeSeconds: 0.28,
        recoverySeconds: 0.9,
        range: 1.6,
        arcDegrees: 80,
        lungeDistance: 5,
      }),
      minDistance: 3.6,
      maxDistance: 7,
      cooldownSeconds: 5,
    },
  },
  /** Humanoide: alterna golpes rápidos y lentos. */
  guardian: {
    name: "Guardián Antiguo",
    substance: "metal",
    maxHealth: 220,
    experience: 70,
    height: 2.2,
    radius: 0.48,
    turnRate: 6,
    chaseSpeed: 3.8,
    returnSpeed: 3,
    aggroDistance: 10,
    loseDistance: 18,
    leashDistance: 22,
    stopDistance: 1.9,
    lungeStopDistance: 1.3,
    meleeTriggerDistance: 2.5,
    comboMaxDistance: 4,
    attackCooldownSeconds: 0.8,
    melee: [
      [SLASH],
      [OVERHEAD],
      [SLASH_LINK, SLASH_END],
      [SLASH],
      [
        // No admite parry: se señala en rojo y hay que apartarse.
        attack({
          id: "guardian_crush",
          kind: "special",
          damage: 38,
          windupSeconds: 1.4,
          recoverySeconds: 1.3,
          range: 2.8,
          arcDegrees: 90,
          isParryable: false,
        }),
      ],
    ],
    longRange: {
      attack: {
        ...OVERHEAD,
        id: "guardian_leap",
        damage: 24,
        windupSeconds: 0.85,
        activeSeconds: 0.25,
        range: 1.9,
        lungeDistance: 3.6,
      },
      minDistance: 3.4,
      maxDistance: 5.5,
      cooldownSeconds: 6,
    },
  },
  /** Pesado: lento, muy resistente y con golpes de área amplia. */
  colossus: {
    name: "Coloso Musgoso",
    substance: "stone",
    maxHealth: 380,
    experience: 130,
    height: 3.2,
    radius: 0.95,
    turnRate: 3.2,
    chaseSpeed: 2.7,
    returnSpeed: 2.4,
    aggroDistance: 11,
    loseDistance: 19,
    leashDistance: 20,
    stopDistance: 2.6,
    lungeStopDistance: 1.9,
    meleeTriggerDistance: 3.4,
    comboMaxDistance: 5,
    attackCooldownSeconds: 1.3,
    melee: [
      [SLAM],
      [
        attack({
          id: "colossus_sweep",
          kind: "heavy",
          damage: 26,
          windupSeconds: 1.1,
          activeSeconds: 0.22,
          recoverySeconds: 1.2,
          range: 3.8,
          arcDegrees: 200,
        }),
      ],
      [SLAM],
      [
        attack({
          id: "colossus_quake",
          kind: "special",
          damage: 38,
          windupSeconds: 1.7,
          recoverySeconds: 1.7,
          range: 5,
          arcDegrees: 360,
          isParryable: false,
        }),
      ],
    ],
    longRange: {
      attack: {
        ...SLAM,
        id: "colossus_charge",
        damage: 28,
        windupSeconds: 1.1,
        activeSeconds: 0.4,
        range: 2.8,
        lungeDistance: 4.5,
      },
      minDistance: 4.8,
      maxDistance: 8,
      cooldownSeconds: 8,
    },
  },
  /** Fantástico: flota, guarda las distancias y lanza orbes que se pueden desviar con parry. */
  spectre: {
    name: "Espectro Lúcido",
    substance: "ghost",
    maxHealth: 110,
    experience: 60,
    height: 2.1,
    radius: 0.42,
    turnRate: 7,
    chaseSpeed: 3.6,
    returnSpeed: 3.4,
    aggroDistance: 16,
    loseDistance: 25,
    leashDistance: 24,
    stopDistance: 9,
    retreatDistance: 5.5,
    lungeStopDistance: 1.2,
    meleeTriggerDistance: 2.4,
    comboMaxDistance: 4,
    attackCooldownSeconds: 1,
    melee: [
      [SPECTRE_TOUCH],
      [SPECTRE_TOUCH],
      [
        attack({
          id: "spectre_nova",
          kind: "special",
          damage: 24,
          windupSeconds: 1.2,
          recoverySeconds: 1.6,
          range: 3.2,
          arcDegrees: 360,
          isParryable: false,
        }),
      ],
    ],
    longRange: {
      attack: attack({
        id: "spectre_orb",
        damage: 16,
        windupSeconds: 0.9,
        recoverySeconds: 0.7,
        range: 22,
        arcDegrees: 0,
        orbSpeed: 11,
      }),
      minDistance: 3,
      maxDistance: 17,
      cooldownSeconds: 2.6,
    },
  },
};
