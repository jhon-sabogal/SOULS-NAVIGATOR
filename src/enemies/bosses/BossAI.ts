import { PatternPicker } from "../PatternPicker";
import type { BossDefinition, BossPattern, BossPhase, BossStep } from "./BossTypes";

export interface BossView {
  phase: BossPhase;
  /** Distancia al jugador, de centro a centro. */
  distance: number;
  /** Desvío del jugador respecto al frente del jefe, en radianes. */
  angle: number;
  /** El jugador se está curando: castigarlo va antes que descansar. */
  isPunishing: boolean;
}

/** Elige qué patrón toca según la fase, la distancia y la posición del jugador, y cuándo descansar. */
export class BossAI {
  private readonly patterns: Record<BossPhase, readonly BossPattern[]>;
  private readonly picker: PatternPicker<BossPattern>;
  private restTime = 0;

  constructor(
    private readonly definition: BossDefinition,
    private readonly random: () => number = Math.random,
  ) {
    const { patterns } = definition;
    this.picker = new PatternPicker(random);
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
    this.picker.update(dt);
  }

  /** Devuelve el patrón que debe empezar, o null si aún no toca o no hay ninguno que encaje. */
  public choose({ phase, distance, angle, isPunishing }: BossView): BossPattern | null {
    if (this.isResting && !isPunishing) return null;
    const patterns = this.patterns[phase];
    const options = isPunishing ? patterns.filter(({ isPunish }) => isPunish) : patterns;
    const chosen = this.picker.choose(options, distance, angle);
    if (chosen && isSpecial(chosen)) this.delaySpecials(phase);
    return chosen;
  }

  /** Empieza la pausa que sigue a un patrón. */
  public rest(phase: BossPhase): void {
    const [min, max] = this.definition.rest[phase];
    this.restTime = min + (max - min) * this.random();
  }

  /** Da por terminada la pausa. */
  public hurry(): void {
    this.restTime = 0;
  }

  /** Aparta un patrón durante un tiempo, para que no aparezca nada más cambiar de fase. */
  public delay(id: string, seconds: number): void {
    this.picker.delay(id, seconds);
  }

  /** Entre dos especiales cualesquiera siempre hay un buen rato de combate normal. */
  private delaySpecials(phase: BossPhase): void {
    const { specialGapSeconds = 0 } = this.definition;
    for (const pattern of this.patterns[phase]) {
      if (isSpecial(pattern)) this.picker.delay(pattern.id, specialGapSeconds);
    }
  }

  public reset(): void {
    this.picker.reset();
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
