/** Cuándo se puede elegir un patrón. */
export interface PatternRule {
  id: string;
  /** Distancias al jugador, de centro a centro, entre las que se puede elegir. */
  minDistance: number;
  maxDistance: number;
  /** Desvío máximo del jugador respecto al frente, en grados; 60 si se omite. */
  maxAngle?: number;
  /** Probabilidad relativa frente a los demás patrones disponibles. */
  weight: number;
  cooldownSeconds: number;
}

const DEFAULT_MAX_ANGLE = 60;
/** Peso que conserva el penúltimo patrón usado; el último no se repite. */
const RECENT_WEIGHT = 0.4;

/**
 * Elige qué patrón toca según la distancia y la posición del jugador. Varía el orden, pero cada
 * patrón es siempre idéntico, y evita repetir los recientes.
 */
export class PatternPicker<T extends PatternRule> {
  private readonly cooldowns = new Map<string, number>();
  private recent: string[] = [];

  constructor(private readonly random: () => number = Math.random) {}

  public update(dt: number): void {
    for (const [id, time] of this.cooldowns) this.cooldowns.set(id, time - dt);
  }

  /** `angle` es el desvío en radianes. Devuelve null si ninguno encaja. */
  public choose(patterns: readonly T[], distance: number, angle: number): T | null {
    const available = patterns.filter(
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
    this.recent = [chosen.id, this.recent[0]];
    return chosen;
  }

  /** Aparta un patrón durante al menos este tiempo. */
  public delay(id: string, seconds: number): void {
    this.cooldowns.set(id, Math.max(seconds, this.cooldowns.get(id) ?? 0));
  }

  public reset(): void {
    this.cooldowns.clear();
    this.recent = [];
  }
}
