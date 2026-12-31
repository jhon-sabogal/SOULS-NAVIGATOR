/** Experiencia sin gastar: se gana al derrotar enemigos, paga las mejoras y se pierde al morir. */
export class ExperienceSystem {
  private amount = 0;

  public get current(): number {
    return this.amount;
  }

  public set(amount: number): void {
    this.amount = amount;
  }

  public add(amount: number): void {
    this.amount += amount;
  }

  /** Devuelve false si no alcanza. */
  public trySpend(cost: number): boolean {
    if (this.amount < cost) return false;
    this.amount -= cost;
    return true;
  }
}
