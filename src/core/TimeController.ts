/**
 * Controla la escala de tiempo global para hitstop y ralentizaciones breves (p. ej. al lograr un parry).
 */
export class TimeController {
  private timeScale = 1;
  private hitstopTimer = 0;

  public triggerHitstop(durationSeconds: number, scale = 0.1): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, durationSeconds);
    this.timeScale = Math.min(this.timeScale, scale);
  }

  public update(rawDeltaSeconds: number): number {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDeltaSeconds;
      if (this.hitstopTimer <= 0) {
        this.hitstopTimer = 0;
        this.timeScale = 1;
      }
    }
    return rawDeltaSeconds * this.timeScale;
  }

  public getScale(): number {
    return this.timeScale;
  }

  public reset(): void {
    this.hitstopTimer = 0;
    this.timeScale = 1;
  }
}
