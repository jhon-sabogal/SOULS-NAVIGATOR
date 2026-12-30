/** Vida de cualquier entidad (jugador o enemigo). */
export class HealthSystem {
  private value: number;

  constructor(public readonly max: number) {
    this.value = max;
  }

  public get current(): number {
    return this.value;
  }

  public get isDead(): boolean {
    return this.value <= 0;
  }

  public takeDamage(amount: number): void {
    this.value = Math.max(0, this.value - Math.max(0, amount));
  }

  public heal(amount: number): void {
    if (this.isDead) return;
    this.value = Math.min(this.max, this.value + Math.max(0, amount));
  }

  public reset(): void {
    this.value = this.max;
  }
}
