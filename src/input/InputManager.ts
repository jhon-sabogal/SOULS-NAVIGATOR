import { GameConfig } from "@/core/GameConfig";
import { GamepadInput, type GameAction } from "./GamepadInput";

const ACTION_KEYS: Partial<Record<GameAction, readonly string[]>> = {
  parry: ["KeyQ"],
  dodge: ["Space"],
  ultimate: ["KeyR"],
  electricity: ["KeyF"],
  heal: ["KeyC"],
  potion: ["KeyE"],
  interact: ["KeyG"],
  greatsword: ["Digit1"],
  rapier: ["Digit2"],
  wand: ["Digit3"],
  menuUp: ["KeyW", "ArrowUp"],
  menuDown: ["KeyS", "ArrowDown"],
  confirm: ["Enter", "NumpadEnter", "Space"],
  cancel: ["Escape", "KeyG"],
};

/** 0 izquierdo, 1 central, 2 derecho. */
const ACTION_MOUSE_BUTTONS: Partial<Record<GameAction, number>> = {
  lightAttack: 0,
  lockOn: 1,
  heavyAttack: 2,
};

/**
 * Entrada unificada de teclado, ratón y mando, utilizables a la vez.
 * Es la única fuente de entrada del juego.
 */
export class InputManager {
  private readonly gamepad = new GamepadInput();
  private readonly keys = new Set<string>();
  private readonly pressedKeys = new Set<string>();
  private readonly pressedButtons = new Set<number>();
  private pointerLockFailed = false;
  private lookX = 0;
  private lookY = 0;
  private wheel = 0;
  /** El ratón estaba capturado al abrir un menú, así que hay que recuperarlo al cerrarlo. */
  private shouldRecapture = false;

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
      this.requestCapture();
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

  /** Libera el ratón para usar un menú. */
  public enterMenu(): void {
    this.shouldRecapture = document.pointerLockElement === this.canvas;
    if (this.shouldRecapture) document.exitPointerLock();
  }

  /** Vuelve al juego; si el navegador no deja capturar el ratón, bastará con un clic. */
  public exitMenu(): void {
    this.gamepad.ignoreHeldDodge();
    if (this.shouldRecapture) this.requestCapture();
  }

  private requestCapture(): void {
    Promise.resolve(this.canvas.requestPointerLock()).catch(this.handlePointerLockError);
  }

  /** Lee el mando; llamar una vez al principio de cada fotograma. */
  public update(dt: number): void {
    this.gamepad.update(dt);
  }

  /** True mientras haya algún botón del mando pulsado. */
  public get isGamepadActive(): boolean {
    return this.gamepad.hasAnyButtonHeld;
  }

  public isKeyDown(code: string): boolean {
    return this.keys.has(code);
  }

  public isRunning(): boolean {
    return this.isKeyDown("ShiftLeft") || this.isKeyDown("ShiftRight") || this.gamepad.isRunning;
  }

  /**
   * Dirección de movimiento: x = derecha, y = adelante. Longitud máxima 1, también en diagonal;
   * con el stick a medio recorrido se camina más despacio.
   */
  public getMoveAxis(): { x: number; y: number } {
    const axis = (positive: string[], negative: string[]): number =>
      Number(positive.some((k) => this.keys.has(k))) - Number(negative.some((k) => this.keys.has(k)));

    const stick = this.gamepad.getMove();
    const x = axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]) + stick.x;
    const y = axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]) + stick.y;
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  /** True solo en el fotograma en que se pulsó la acción, con cualquier dispositivo. */
  public wasActionPressed(action: GameAction): boolean {
    const keys = ACTION_KEYS[action];
    const button = ACTION_MOUSE_BUTTONS[action];
    return (
      (keys !== undefined && keys.some((key) => this.pressedKeys.has(key))) ||
      (button !== undefined && this.pressedButtons.has(button)) ||
      this.gamepad.wasActionPressed(action)
    );
  }

  /** Giro de cámara de este fotograma, en radianes: x = derecha, y = abajo. */
  public getLookDelta(dt: number): { x: number; y: number } {
    const { mouseSensitivity } = GameConfig.camera;
    const { lookSpeedX, lookSpeedY } = GameConfig.gamepad;
    const stick = this.gamepad.getLook();
    return {
      x: this.lookX * mouseSensitivity + stick.x * lookSpeedX * dt,
      y: this.lookY * mouseSensitivity + stick.y * lookSpeedY * dt,
    };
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
