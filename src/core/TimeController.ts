export interface TimeEffect {
  /** Velocidad del tiempo durante el efecto: 0.1 = diez veces más lento. */
  scale: number;
  holdSeconds: number;
  /** Tiempo que tarda en volver a la velocidad normal; 0 = de golpe. */
  recoverySeconds: number;
}

/**
 * Escala de tiempo global para los impactos (hitstop) y la ralentización del parry.
 * Las duraciones se miden en tiempo real.
 */
export class TimeController {
  private effect: TimeEffect | null = null;
  private elapsed = 0;

  /** Inicia un efecto, salvo que haya uno más intenso todavía en marcha. */
  public trigger(effect: TimeEffect): void {
    if (this.effect && this.elapsed < this.effect.holdSeconds && this.effect.scale < effect.scale) {
      return;
    }
    this.effect = effect;
    this.elapsed = 0;
  }

  public update(rawDeltaSeconds: number): number {
    const scale = this.getScale();
    if (this.effect) {
      this.elapsed += rawDeltaSeconds;
      if (this.elapsed >= this.effect.holdSeconds + this.effect.recoverySeconds) this.reset();
    }
    return rawDeltaSeconds * scale;
  }

  public getScale(): number {
    if (!this.effect) return 1;
    const { scale, holdSeconds, recoverySeconds } = this.effect;
    if (this.elapsed < holdSeconds) return scale;
    const t = recoverySeconds > 0 ? (this.elapsed - holdSeconds) / recoverySeconds : 1;
    return scale + (1 - scale) * Math.min(1, t * t);
  }

  public reset(): void {
    this.effect = null;
    this.elapsed = 0;
  }
}
