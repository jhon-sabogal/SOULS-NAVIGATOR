/** Tras pulsar Esc, el navegador niega la captura durante algo más de un segundo: se reintenta. */
const RETRY_SECONDS = 2.5;
const RETRY_INTERVAL = 0.25;

/** Captura del ratón para mover la cámara. */
export class PointerCapture {
  private isWanted = false;
  private isPending = false;
  private retryTime = 0;
  private wait = 0;
  private failed = false;

  /** `onLost` avisa cuando se pierde sin haberlo pedido: con Esc o al cambiar de ventana. */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onLost: () => void,
  ) {
    document.addEventListener("pointerlockchange", this.handleChange);
    document.addEventListener("pointerlockerror", this.handleError);
  }

  public get isActive(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** El navegador no la concede; queda arrastrar con un botón pulsado como alternativa. */
  public get isUnavailable(): boolean {
    return this.failed && !this.isActive;
  }

  /** Debe llamarse a raíz de un clic o de una tecla. */
  public request(): void {
    if (this.isActive) return;
    this.isWanted = true;
    this.retryTime = RETRY_SECONDS;
    this.attempt();
  }

  public release(): void {
    this.isWanted = false;
    if (this.isActive) document.exitPointerLock();
  }

  public update(dt: number): void {
    if (!this.isWanted || this.isActive || this.isPending || this.retryTime <= 0) return;
    this.retryTime -= dt;
    this.wait -= dt;
    if (this.retryTime <= 0) this.failed = true;
    else if (this.wait <= 0) this.attempt();
  }

  public dispose(): void {
    document.removeEventListener("pointerlockchange", this.handleChange);
    document.removeEventListener("pointerlockerror", this.handleError);
    this.release();
  }

  private attempt(): void {
    this.isPending = true;
    this.wait = RETRY_INTERVAL;
    // Los navegadores antiguos no devuelven una promesa: avisan solo con los eventos.
    Promise.resolve(this.canvas.requestPointerLock())
      .catch(() => undefined)
      .finally(() => {
        this.isPending = false;
      });
  }

  private readonly handleChange = (): void => {
    this.isPending = false;
    if (this.isActive) {
      this.failed = false;
      // Se abrió un menú mientras el navegador la concedía.
      if (!this.isWanted) document.exitPointerLock();
      return;
    }
    if (!this.isWanted) return;
    this.isWanted = false;
    this.onLost();
  };

  private readonly handleError = (): void => {
    this.isPending = false;
  };
}
