import { GameConfig } from "@/core/GameConfig";
import type { Settings } from "@/systems/Settings";
import { type BindableAction, getKeyLabel, isBindableAction } from "./Bindings";
import { GamepadInput, type GameAction } from "./GamepadInput";
import { PointerCapture } from "./PointerCapture";

/** Teclas fijas de los menús, y Esc, que siempre pausa. */
const MENU_KEYS: Partial<Record<GameAction, readonly string[]>> = {
  pause: ["Escape"],
  previousTab: ["KeyQ", "PageUp"],
  nextTab: ["KeyE", "PageDown"],
  confirm: ["Enter", "NumpadEnter", "Space"],
  cancel: ["Escape", "Backspace"],
};

/** Al mantener una dirección en un menú: espera inicial y ritmo de repetición. */
const REPEAT_DELAY = 0.38;
const REPEAT_INTERVAL = 0.09;

export type InputDevice = "keyboard" | "gamepad";

/**
 * Entrada unificada de teclado, ratón y mando, utilizables a la vez.
 * Es la única fuente de entrada del juego.
 */
export class InputManager {
  private readonly gamepad = new GamepadInput();
  private readonly pointer: PointerCapture;
  /** Teclas y botones del ratón ("Mouse0") mantenidos, y los pulsados en este fotograma. */
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private wheel = 0;
  private device: InputDevice = "keyboard";
  private interrupted = false;
  private readonly pointerPosition = { x: 0, y: 0 };
  private menuDirection = { x: 0, y: 0 };
  private menuStep = { x: 0, y: 0 };
  private menuRepeat = Infinity;
  private onCapture: ((code: string | null) => void) | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly settings: Settings,
  ) {
    this.pointer = new PointerCapture(canvas, () => {
      this.interrupted = true;
    });
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    window.addEventListener("mousemove", this.handleMouseMove);
    window.addEventListener("mousedown", this.handleAnyMouseDown, { capture: true });
    window.addEventListener("mouseup", this.handleMouseUp);
    canvas.addEventListener("mousedown", this.handleMouseDown);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    window.addEventListener("contextmenu", this.handleContextMenu);
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.onCapture) {
      event.preventDefault();
      this.finishCapture(event.code === "Escape" ? null : event.code);
      return;
    }
    // Tab movería el foco y Retroceso saldría de la página en algunos navegadores.
    if (event.code === "Tab" || event.code === "Backspace") event.preventDefault();
    this.device = "keyboard";
    if (!event.repeat) this.pressed.add(event.code);
    this.held.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.held.delete(event.code);
  };

  // Sin esto, una tecla soltada fuera de la ventana quedaría "pulsada" para siempre.
  private readonly handleBlur = (): void => {
    this.held.clear();
    this.interrupted = true;
  };

  private readonly handleAnyMouseDown = (event: MouseEvent): void => {
    this.device = "keyboard";
    if (!this.onCapture) return;
    event.preventDefault();
    event.stopPropagation();
    this.finishCapture(`Mouse${event.button}`);
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    // Evita el autodesplazamiento del navegador con el botón central.
    if (event.button === 1) event.preventDefault();
    if (!this.pointer.isActive) {
      // El clic que captura el ratón no debe atacar, salvo que la captura no esté disponible.
      const isCaptureClick = !this.pointer.isUnavailable && event.button !== 1;
      this.pointer.request();
      if (isCaptureClick) return;
    }
    this.pressed.add(`Mouse${event.button}`);
    this.held.add(`Mouse${event.button}`);
  };

  private readonly handleMouseUp = (event: MouseEvent): void => {
    this.held.delete(`Mouse${event.button}`);
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    this.pointerPosition.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointerPosition.y = (event.clientY / window.innerHeight) * 2 - 1;
    const isDragging = event.buttons !== 0 && event.target === this.canvas;
    if (!this.pointer.isActive && !isDragging) return;
    this.device = "keyboard";
    this.lookX += event.movementX;
    this.lookY += event.movementY;
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.wheel += Math.sign(event.deltaY);
  };

  // El clic derecho queda reservado para el juego.
  private readonly handleContextMenu = (event: MouseEvent): void => event.preventDefault();

  /** Libera el ratón para usar un menú. */
  public enterMenu(): void {
    this.pointer.release();
    // Lo que ya se mantuviera pulsado no debe mover la selección.
    this.menuRepeat = Infinity;
  }

  /** Vuelve al juego; si el navegador no deja capturar el ratón, bastará con un clic. */
  public exitMenu(): void {
    this.gamepad.ignoreHeldDodge();
    this.interrupted = false;
    if (this.device === "keyboard") this.pointer.request();
  }

  /** Espera a la siguiente tecla o botón del ratón; null si se cancela con Esc. */
  public captureKey(onKey: (code: string | null) => void): void {
    this.onCapture = onKey;
  }

  public get isCapturingKey(): boolean {
    return this.onCapture !== null;
  }

  private finishCapture(code: string | null): void {
    const { onCapture } = this;
    this.onCapture = null;
    onCapture?.(code);
  }

  /** Lee el mando; llamar una vez al principio de cada fotograma. */
  public update(dt: number): void {
    this.gamepad.update(dt);
    this.pointer.update(dt);
    if (this.gamepad.isInUse) this.device = "gamepad";
    this.updateMenuStep(dt);
  }

  private updateMenuStep(dt: number): void {
    const stick = this.gamepad.getMenuDirection();
    const axis = (positive: string[], negative: string[]): number =>
      Number(positive.some((key) => this.held.has(key))) - Number(negative.some((key) => this.held.has(key)));
    const x = axis(["ArrowRight", "KeyD"], ["ArrowLeft", "KeyA"]) || stick.x;
    const y = axis(["ArrowDown", "KeyS"], ["ArrowUp", "KeyW"]) || stick.y;
    this.menuStep = { x: 0, y: 0 };
    if (x !== this.menuDirection.x || y !== this.menuDirection.y) {
      this.menuDirection = { x, y };
      this.menuStep = { x, y };
      this.menuRepeat = REPEAT_DELAY;
      return;
    }
    this.menuRepeat -= dt;
    if (this.menuRepeat > 0) return;
    this.menuStep = { x, y };
    this.menuRepeat = REPEAT_INTERVAL;
  }

  /** Paso pedido en un menú en este fotograma: x = derecha, y = abajo. */
  public getMenuStep(): { x: number; y: number } {
    return this.menuStep;
  }

  /** True mientras haya algún botón del mando pulsado. */
  public get isGamepadActive(): boolean {
    return this.gamepad.hasAnyButtonHeld;
  }

  /** Se ha perdido el ratón o la ventana en este fotograma: conviene pausar. */
  public get wasInterrupted(): boolean {
    return this.interrupted;
  }

  /** Posición del ratón en la ventana: x = derecha, y = abajo, de -1 a 1. */
  public get pointerOffset(): Readonly<{ x: number; y: number }> {
    return this.pointerPosition;
  }

  /** Lo último que se ha usado, para que los avisos nombren la tecla o el botón correctos. */
  public get lastDevice(): InputDevice {
    return this.device;
  }

  /** Tecla o botón de una acción, con el nombre que ve el jugador. */
  public getHint(action: GameAction): string {
    if (this.device === "gamepad") return this.gamepad.getLabel(action);
    if (isBindableAction(action)) return getKeyLabel(this.settings.values.keys[action]);
    return getKeyLabel(MENU_KEYS[action]?.[0] ?? "");
  }

  public isRunning(): boolean {
    return this.isHeld("run") || this.gamepad.isRunning;
  }

  /**
   * Dirección de movimiento: x = derecha, y = adelante. Longitud máxima 1, también en diagonal;
   * con el stick a medio recorrido se camina más despacio.
   */
  public getMoveAxis(): { x: number; y: number } {
    const axis = (positive: BindableAction, positiveArrow: string, negative: BindableAction, negativeArrow: string): number =>
      Number(this.isHeld(positive) || this.held.has(positiveArrow)) -
      Number(this.isHeld(negative) || this.held.has(negativeArrow));
    const stick = this.gamepad.getMove();
    const x = axis("right", "ArrowRight", "left", "ArrowLeft") + stick.x;
    const y = axis("forward", "ArrowUp", "backward", "ArrowDown") + stick.y;
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  /** True solo en el fotograma en que se pulsó la acción, con cualquier dispositivo. */
  public wasActionPressed(action: GameAction): boolean {
    if (this.gamepad.wasActionPressed(action)) return true;
    if (MENU_KEYS[action]?.some((key) => this.pressed.has(key))) return true;
    return isBindableAction(action) && this.pressed.has(this.settings.values.keys[action]);
  }

  /** Giro de cámara de este fotograma, en radianes: x = derecha, y = abajo. */
  public getLookDelta(dt: number): { x: number; y: number } {
    const { mouseSensitivity, gamepadSensitivity, invertY } = this.settings.values;
    const { lookSpeedX, lookSpeedY } = GameConfig.gamepad;
    const mouse = GameConfig.camera.mouseSensitivity * mouseSensitivity;
    const stick = this.gamepad.getLook();
    const x = this.lookX * mouse + stick.x * lookSpeedX * gamepadSensitivity * dt;
    const y = this.lookY * mouse + stick.y * lookSpeedY * gamepadSensitivity * dt;
    return { x, y: invertY ? -y : y };
  }

  public getWheelSteps(): number {
    return this.wheel;
  }

  /** Limpia los eventos puntuales; llamar una vez al final de cada fotograma. */
  public endFrame(): void {
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    this.pressed.clear();
    this.interrupted = false;
  }

  public dispose(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    window.removeEventListener("mousemove", this.handleMouseMove);
    window.removeEventListener("mousedown", this.handleAnyMouseDown, { capture: true });
    window.removeEventListener("mouseup", this.handleMouseUp);
    this.canvas.removeEventListener("mousedown", this.handleMouseDown);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    window.removeEventListener("contextmenu", this.handleContextMenu);
    this.pointer.dispose();
    this.held.clear();
    this.endFrame();
  }

  private isHeld(action: BindableAction): boolean {
    return this.held.has(this.settings.values.keys[action]);
  }
}
