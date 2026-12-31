/** Tras perder el equilibrio aguanta firme este tiempo: no se le puede encadenar sin fin. */
const RESIST_SECONDS = 3;
/** Sin recibir golpes durante este tiempo, vuelve a estar entero. */
const RECOVER_SECONDS = 4;

/** Aguante de un enemigo: cada golpe lo gasta y, al agotarse, pierde el equilibrio. */
export class Poise {
  private value: number;
  private resistTime = 0;
  private calmTime = 0;

  constructor(private readonly max: number) {
    this.value = max;
  }

  public update(dt: number): void {
    this.resistTime = Math.max(0, this.resistTime - dt);
    this.calmTime += dt;
    if (this.calmTime > RECOVER_SECONDS) this.value = this.max;
  }

  /** Encaja un golpe; devuelve true si lo desequilibra. */
  public take(force: number): boolean {
    this.calmTime = 0;
    if (this.resistTime > 0) return false;
    this.value -= force;
    if (this.value > 0) return false;
    this.value = this.max;
    this.resistTime = RESIST_SECONDS;
    return true;
  }

  public reset(): void {
    this.value = this.max;
    this.resistTime = 0;
  }
}
