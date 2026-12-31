/** Vida de cualquier entidad (jugador o enemigo). */
export class HealthSystem {
  /** La vida no baja de aquí: los jefes lo usan para no saltarse su cambio de fase. */
  public minimum = 0;
  private value: number;

  constructor(private maximum: number) {
    this.value = maximum;
  }

  public get max(): number {
    return this.maximum;
  }

  /** Cambia el máximo; lo que aumente también se suma a la vida actual. */
  public setMax(max: number): void {
    const increase = Math.max(0, max - this.maximum);
    this.maximum = max;
    if (!this.isDead) this.value = Math.min(max, this.value + increase);
  }

  public get current(): number {
    return this.value;
  }

  public get isDead(): boolean {
    return this.value <= 0;
  }

  public takeDamage(amount: number): void {
    this.value = Math.max(this.minimum, this.value - Math.max(0, amount));
  }

  public heal(amount: number): void {
    if (this.isDead) return;
    this.value = Math.min(this.max, this.value + Math.max(0, amount));
  }

  public reset(): void {
    this.value = this.max;
  }
}
