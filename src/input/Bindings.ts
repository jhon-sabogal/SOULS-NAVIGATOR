/** Teclas y botones del ratón de cada acción; se pueden cambiar en Opciones. */
export const DEFAULT_KEYS = {
  forward: "KeyW",
  backward: "KeyS",
  left: "KeyA",
  right: "KeyD",
  run: "ShiftLeft",
  dodge: "Space",
  lightAttack: "Mouse0",
  heavyAttack: "Mouse2",
  parry: "KeyQ",
  lockOn: "Mouse1",
  ultimate: "KeyR",
  electricity: "KeyF",
  heal: "KeyC",
  potion: "KeyE",
  interact: "KeyG",
  greatsword: "Digit1",
  rapier: "Digit2",
  wand: "Digit3",
  character: "Tab",
  pause: "KeyP",
} as const;

export type BindableAction = keyof typeof DEFAULT_KEYS;

export type KeyBindings = Record<BindableAction, string>;

export const ACTION_LABELS: Record<BindableAction, string> = {
  forward: "Avanzar",
  backward: "Retroceder",
  left: "Izquierda",
  right: "Derecha",
  run: "Correr",
  dodge: "Rodar / esquivar",
  lightAttack: "Ataque normal",
  heavyAttack: "Ataque fuerte",
  parry: "Parry",
  lockOn: "Fijar objetivo",
  ultimate: "Definitiva",
  electricity: "Electricidad",
  heal: "Curación mágica",
  potion: "Beber poción",
  interact: "Interactuar",
  greatsword: "Espada pesada",
  rapier: "Florete",
  wand: "Varita",
  character: "Personaje",
  pause: "Pausa",
};

export const isBindableAction = (action: string): action is BindableAction => action in DEFAULT_KEYS;

const KEY_LABELS: Record<string, string> = {
  Mouse0: "Clic izq.",
  Mouse1: "Rueda",
  Mouse2: "Clic der.",
  Mouse3: "Ratón 4",
  Mouse4: "Ratón 5",
  Space: "Espacio",
  ShiftLeft: "Shift",
  ShiftRight: "Shift der.",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl der.",
  AltLeft: "Alt",
  AltRight: "AltGr",
  Tab: "Tab",
  Enter: "Enter",
  Escape: "Esc",
  Backspace: "Retroceso",
  CapsLock: "Bloq Mayús",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Semicolon: "Ñ",
};

/** Nombre corto de una tecla o botón del ratón. */
export function getKeyLabel(code: string): string {
  return KEY_LABELS[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");
}

const XBOX_LABELS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Vista", "Menú", "L3", "R3", "↑", "↓", "←", "→"];
const PLAYSTATION_LABELS = ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create", "Options", "L3", "R3", "↑", "↓", "←", "→"];

/** Nombre de un botón del mapeo estándar, según la marca del mando. */
export function getButtonLabel(index: number, isPlayStation: boolean): string {
  return (isPlayStation ? PLAYSTATION_LABELS : XBOX_LABELS)[index] ?? "";
}
