import { createElement } from "../theme";

/** Relleno de una barra, de 0 a 1. Solo toca el DOM cuando cambia. */
export class Gauge {
  private readonly fill: HTMLElement;
  private ratio = -1;

  constructor(parent: HTMLElement, className: string) {
    this.fill = createElement(`hud-fill ${className}`, parent, undefined, "i");
  }

  public set(ratio: number): void {
    const value = Math.round(Math.min(1, Math.max(0, ratio)) * 1000) / 1000;
    if (value === this.ratio) return;
    this.ratio = value;
    this.fill.style.transform = `scaleX(${value})`;
  }
}

/** Vida recién perdida: se queda un instante detrás de la real y luego la alcanza. */
export class PendingLoss {
  private value = 1;
  private hold = 0;
  private last = 1;

  /** `speed` es la parte de la barra que se vacía por segundo tras `holdSeconds`. */
  constructor(
    private readonly holdSeconds: number,
    private readonly speed: number,
  ) {}

  public update(dt: number, ratio: number): number {
    if (ratio < this.last) this.hold = this.holdSeconds;
    this.last = ratio;
    this.hold -= dt;
    if (this.hold <= 0) this.value -= this.speed * dt;
    this.value = Math.max(ratio, this.value);
    return this.value;
  }

  public reset(ratio: number): void {
    this.value = ratio;
    this.last = ratio;
    this.hold = 0;
  }
}
