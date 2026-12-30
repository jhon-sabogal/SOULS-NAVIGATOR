/**
 * Entrada unificada de teclado y ratón. Es la única fuente de entrada del juego.
 * La compatibilidad con mando (Gamepad API) se añadirá aquí más adelante.
 */
export class InputManager {
  private readonly keys = new Set<string>();
  private readonly pressedKeys = new Set<string>();
  private readonly pressedButtons = new Set<number>();
  private pointerLockFailed = false;
  private lookX = 0;
  private lookY = 0;
  private wheel = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    window.addEventListener("mousemove", this.handleMouseMove);
    document.addEventListener("pointerlockchange", this.handlePointerLockChange);
    document.addEventListener("pointerlockerror", this.handlePointerLockError);
    canvas.addEventListener("mousedown", this.handleMouseDown);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.handleContextMenu);
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!event.repeat) this.pressedKeys.add(event.code);
    this.keys.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  // Sin esto, una tecla soltada fuera de la ventana quedaría "pulsada" para siempre.
  private readonly handleBlur = (): void => {
    this.keys.clear();
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    // Evita el autodesplazamiento del navegador con el botón central.
    if (event.button === 1) event.preventDefault();

    if (document.pointerLockElement !== this.canvas) {
      // El clic que captura el ratón no debe atacar, salvo que la captura no esté disponible.
      const isCaptureClick = !this.pointerLockFailed && event.button !== 1;
      Promise.resolve(this.canvas.requestPointerLock()).catch(this.handlePointerLockError);
      if (isCaptureClick) return;
    }
    this.pressedButtons.add(event.button);
  };

  private readonly handlePointerLockChange = (): void => {
    if (document.pointerLockElement === this.canvas) this.pointerLockFailed = false;
  };

  // Puede rechazarse (p. ej. justo tras pulsar Esc); queda el arrastre como alternativa.
  private readonly handlePointerLockError = (): void => {
    this.pointerLockFailed = true;
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    const isLocked = document.pointerLockElement === this.canvas;
    const isDragging = event.buttons !== 0 && event.target === this.canvas;
    if (!isLocked && !isDragging) return;
    this.lookX += event.movementX;
    this.lookY += event.movementY;
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.wheel += Math.sign(event.deltaY);
  };

  // El clic derecho queda reservado para el ataque fuerte.
  private readonly handleContextMenu = (event: MouseEvent): void => event.preventDefault();

  public isKeyDown(code: string): boolean {
    return this.keys.has(code);
  }

  public isRunning(): boolean {
    return this.isKeyDown("ShiftLeft") || this.isKeyDown("ShiftRight");
  }

  /** Dirección de movimiento: x = derecha, y = adelante. Longitud máxima 1, también en diagonal. */
  public getMoveAxis(): { x: number; y: number } {
    const axis = (positive: string[], negative: string[]): number =>
      Number(positive.some((k) => this.keys.has(k))) - Number(negative.some((k) => this.keys.has(k)));

    const x = axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]);
    const y = axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]);
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  /** True solo en el fotograma en que se pulsó la tecla. */
  public wasKeyPressed(code: string): boolean {
    return this.pressedKeys.has(code);
  }

  /** True solo en el fotograma en que se pulsó el botón (0 izquierdo, 1 central, 2 derecho). */
  public wasButtonPressed(button: number): boolean {
    return this.pressedButtons.has(button);
  }

  public getLookDelta(): { x: number; y: number } {
    return { x: this.lookX, y: this.lookY };
  }

  public getWheelSteps(): number {
    return this.wheel;
  }

  /** Limpia los eventos puntuales; llamar una vez al final de cada fotograma. */
  public endFrame(): void {
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    this.pressedButtons.clear();
    this.pressedKeys.clear();
  }

  public dispose(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    window.removeEventListener("mousemove", this.handleMouseMove);
    document.removeEventListener("pointerlockchange", this.handlePointerLockChange);
    document.removeEventListener("pointerlockerror", this.handlePointerLockError);
    this.canvas.removeEventListener("mousedown", this.handleMouseDown);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.keys.clear();
    this.endFrame();
  }
}
