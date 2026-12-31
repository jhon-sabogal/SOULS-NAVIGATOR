import type { BossDefinition, BossPattern, BossPhase, BossStep } from "./BossTypes";

export interface BossView {
  phase: BossPhase;
  /** Distancia al jugador, de centro a centro. */
  distance: number;
  /** Desvío del jugador respecto al frente del jefe, en radianes. */
  angle: number;
}

const DEFAULT_MAX_ANGLE = 60;
/** Peso que conserva el penúltimo patrón usado; el último no se repite. */
const RECENT_WEIGHT = 0.4;

/**
 * Elige qué patrón toca según la fase, la distancia y la posición del jugador. Varía el orden, pero
 * cada patrón es siempre idéntico, y evita repetir los recientes.
 */
export class BossAI {
  private readonly patterns: Record<BossPhase, readonly BossPattern[]>;
  private readonly cooldowns = new Map<string, number>();
  private recent: string[] = [];
  private restTime = 0;

  constructor(
    private readonly definition: BossDefinition,
    private readonly random: () => number = Math.random,
  ) {
    const { patterns } = definition;
    this.patterns = {
      1: patterns.filter(({ phases }) => phases.includes(1)),
      2: patterns
        .filter(({ phases }) => phases.includes(2))
        .map((pattern) => ({
          ...pattern,
          steps: pattern.steps.map((step) => scaleStep(step, definition.phaseTwo)),
        })),
    };
  }

  /** Está dejando un respiro entre patrones. */
  public get isResting(): boolean {
    return this.restTime > 0;
  }

  public update(dt: number): void {
    this.restTime = Math.max(0, this.restTime - dt);
    for (const [id, time] of this.cooldowns) this.cooldowns.set(id, time - dt);
  }

  /** Devuelve el patrón que debe empezar, o null si aún no toca o no hay ninguno que encaje. */
  public choose({ phase, distance, angle }: BossView): BossPattern | null {
    if (this.isResting) return null;
    const available = this.patterns[phase].filter(
      ({ id, minDistance, maxDistance, maxAngle = DEFAULT_MAX_ANGLE }) =>
        distance >= minDistance &&
        distance <= maxDistance &&
        Math.abs(angle) <= (maxAngle * Math.PI) / 180 &&
        (this.cooldowns.get(id) ?? 0) <= 0,
    );
    const fresh = available.filter(({ id }) => id !== this.recent[0]);
    // Repetir es mejor que quedarse sin hacer nada.
    const options = fresh.length > 0 ? fresh : available;
    const weights = options.map(({ id, weight }) =>
      id === this.recent[1] ? weight * RECENT_WEIGHT : weight,
    );
    let roll = this.random() * weights.reduce((sum, weight) => sum + weight, 0);
    const chosen = options.find((_, index) => (roll -= weights[index]) < 0) ?? null;
    if (!chosen) return null;
    this.cooldowns.set(chosen.id, chosen.cooldownSeconds);
    if (isSpecial(chosen)) this.delaySpecials(phase);
    this.recent = [chosen.id, this.recent[0]];
    return chosen;
  }

  /** Empieza la pausa que sigue a un patrón. */
  public rest(phase: BossPhase): void {
    const [min, max] = this.definition.rest[phase];
    this.restTime = min + (max - min) * this.random();
  }

  /** Aparta un patrón durante un tiempo, para que no aparezca nada más cambiar de fase. */
  public delay(id: string, seconds: number): void {
    this.cooldowns.set(id, seconds);
  }

  /** Entre dos especiales cualesquiera siempre hay un buen rato de combate normal. */
  private delaySpecials(phase: BossPhase): void {
    const { specialGapSeconds = 0 } = this.definition;
    for (const pattern of this.patterns[phase]) {
      if (!isSpecial(pattern)) continue;
      this.cooldowns.set(pattern.id, Math.max(specialGapSeconds, this.cooldowns.get(pattern.id) ?? 0));
    }
  }

  public reset(): void {
    this.cooldowns.clear();
    this.recent = [];
    this.restTime = 0;
  }
}

/** Contiene algún golpe que no admite parry. */
export function isSpecial({ steps }: BossPattern): boolean {
  return steps.some((step) => step.kind === "strike" && !step.attack.isParryable);
}

/** Los ataques especiales no cambian: su señal siempre debe durar lo mismo. */
export function scaleStep(step: BossStep, scale: BossDefinition["phaseTwo"]): BossStep {
  if (step.kind === "maneuver") return { ...step, speed: step.speed * scale.speed };
  if (!step.attack.isParryable) return step;
  const { attack } = step;
  return {
    ...step,
    attack: {
      ...attack,
      windupSeconds: attack.windupSeconds * scale.windup,
      damage: Math.round(attack.damage * scale.damage),
      range: attack.range * scale.range,
    },
  };
}
