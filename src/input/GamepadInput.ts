import { GameConfig } from "@/core/GameConfig";
import { getButtonLabel } from "./Bindings";

export type GameAction =
  | "lightAttack"
  | "heavyAttack"
  | "parry"
  | "dodge"
  | "lockOn"
  | "ultimate"
  | "electricity"
  | "heal"
  | "greatsword"
  | "rapier"
  | "wand"
  | "nextWeapon"
  | "previousWeapon"
  | "potion"
  | "interact"
  | "character"
  | "pause"
  | "previousTab"
  | "nextTab"
  | "confirm"
  | "cancel";

/** Índices del mapeo estándar de la Gamepad API (nombres de Xbox / PlayStation). */
const BUTTON = {
  /** B / Círculo: toque para esquivar, mantener para correr. */
  dodgeOrRun: 1,
} as const;

/** Distribución de Dark Souls 2. */
const ACTION_BUTTONS: Partial<Record<GameAction, number>> = {
  lightAttack: 5, // RB / R1
  heavyAttack: 7, // RT / R2
  parry: 6, // LT / L2
  lockOn: 11, // pulsar el stick derecho / R3
  potion: 2, // X / Cuadrado
  heal: 12, // cruceta arriba
  interact: 0, // A / Cruz
  character: 8, // Vista / Create
  pause: 9, // Menú / Options
  previousTab: 4,
  nextTab: 5,
  confirm: 0,
  cancel: 1,
  ultimate: 3, // Y / Triángulo
  electricity: 4, // LB / L1
  previousWeapon: 14, // cruceta izquierda
  nextWeapon: 15, // cruceta derecha
};

const DPAD = { up: 12, down: 13, left: 14, right: 15 } as const;

interface Stick {
  x: number;
  y: number;
}

/**
 * Lee el mando una vez por fotograma. Si hay varios conectados, usa el último que se haya tocado.
 */
export class GamepadInput {
  private gamepad: Gamepad | null = null;
  private held = new Set<number>();
  private pressed = new Set<number>();
  /** Tiempo que lleva pulsado el botón de esquivar o correr. */
  private dodgeHeldTime = 0;
  private dodgeTapped = false;

  public update(dt: number): void {
    const previousIndex = this.gamepad?.index;
    this.gamepad = this.findActiveGamepad();
    this.pressed.clear();
    this.dodgeTapped = false;
    if (!this.gamepad) {
      this.held.clear();
      this.dodgeHeldTime = 0;
      return;
    }

    const wasHeld = this.held;
    const { triggerPressThreshold, triggerReleaseThreshold } = GameConfig.gamepad;
    this.held = new Set<number>();
    this.gamepad.buttons.forEach((button, index) => {
      // Dos umbrales: un gatillo a medio apretar no debe disparar varias veces.
      const threshold = wasHeld.has(index) ? triggerReleaseThreshold : triggerPressThreshold;
      if (button.value > threshold) this.held.add(index);
    });

    // Lo que ya estuviera pulsado al conectar o cambiar de mando no cuenta como acción.
    if (this.gamepad.index !== previousIndex) {
      this.dodgeHeldTime = this.held.has(BUTTON.dodgeOrRun) ? Infinity : 0;
      return;
    }
    for (const index of this.held) if (!wasHeld.has(index)) this.pressed.add(index);
    this.updateDodge(dt);
  }

  /** Como en Dark Souls, se esquiva al soltar: hasta entonces no se sabe si se quería correr. */
  private updateDodge(dt: number): void {
    if (this.held.has(BUTTON.dodgeOrRun)) {
      this.dodgeHeldTime += dt;
      return;
    }
    this.dodgeTapped =
      this.dodgeHeldTime > 0 && this.dodgeHeldTime < GameConfig.gamepad.dodgeTapSeconds;
    this.dodgeHeldTime = 0;
  }

  /** Al soltar B no se esquivará: ya se ha usado para otra cosa, como cerrar un menú. */
  public ignoreHeldDodge(): void {
    if (this.dodgeHeldTime > 0) this.dodgeHeldTime = Infinity;
  }

  public get isRunning(): boolean {
    return this.dodgeHeldTime >= GameConfig.gamepad.dodgeTapSeconds;
  }

  public get hasAnyButtonHeld(): boolean {
    return this.held.size > 0;
  }

  /** Hay un botón pulsado o un stick movido. */
  public get isInUse(): boolean {
    const move = this.getMove();
    const look = this.getLook();
    return this.hasAnyButtonHeld || Math.hypot(move.x, move.y) + Math.hypot(look.x, look.y) > 0.2;
  }

  /** Nombre del botón de una acción, según la marca del mando. */
  public getLabel(action: GameAction): string {
    const button = action === "dodge" ? BUTTON.dodgeOrRun : ACTION_BUTTONS[action];
    const isPlayStation = /054c|dualsense|dualshock|playstation/i.test(this.gamepad?.id ?? "");
    return button === undefined ? "" : getButtonLabel(button, isPlayStation);
  }

  /** Cruceta o stick izquierdo para moverse por los menús: x = derecha, y = abajo. */
  public getMenuDirection(): Stick {
    const move = this.getMove();
    const axis = (positive: number, negative: number, stick: number): number =>
      Number(this.held.has(positive)) - Number(this.held.has(negative)) || (Math.abs(stick) > 0.55 ? Math.sign(stick) : 0);
    return { x: axis(DPAD.right, DPAD.left, move.x), y: axis(DPAD.down, DPAD.up, -move.y) };
  }

  public wasActionPressed(action: GameAction): boolean {
    if (action === "dodge") return this.dodgeTapped;
    const button = ACTION_BUTTONS[action];
    return button !== undefined && this.pressed.has(button);
  }

  /** Stick izquierdo: x = derecha, y = adelante. */
  public getMove(): Stick {
    const { x, y } = this.readStick(0);
    return { x, y: -y };
  }

  /** Stick derecho: x = derecha, y = abajo. Curva suave para apuntar fino cerca del centro. */
  public getLook(): Stick {
    const { x, y } = this.readStick(2);
    const length = Math.hypot(x, y);
    return { x: x * length, y: y * length };
  }

  private readStick(firstAxis: number): Stick {
    const x = this.gamepad?.axes[firstAxis] ?? 0;
    const y = this.gamepad?.axes[firstAxis + 1] ?? 0;
    const length = Math.hypot(x, y);
    const { stickDeadZone, stickOuterDeadZone } = GameConfig.gamepad;
    if (length <= stickDeadZone) return { x: 0, y: 0 };
    // Reescala para que el movimiento empiece en 0 al salir de la zona muerta, sin salto.
    const range = 1 - stickDeadZone - stickOuterDeadZone;
    const scaled = Math.min(1, (length - stickDeadZone) / range);
    return { x: (x / length) * scaled, y: (y / length) * scaled };
  }

  private findActiveGamepad(): Gamepad | null {
    let active: Gamepad | null = null;
    for (const gamepad of navigator.getGamepads()) {
      // Sin mapeo estándar los botones estarían cambiados de sitio.
      if (!gamepad?.connected || gamepad.mapping !== "standard") continue;
      if (!active || gamepad.timestamp > active.timestamp) active = gamepad;
    }
    return active;
  }
}
