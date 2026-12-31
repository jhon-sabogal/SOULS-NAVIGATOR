import type { InputManager } from "@/input/InputManager";
import { createMenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, createRule, setText } from "./theme";

const STYLES = `
.pause-menu { background: linear-gradient(90deg, rgba(6, 9, 15, 0.86) 0%, rgba(6, 9, 15, 0.62) 38%, rgba(6, 9, 15, 0.38) 100%); }
.pause-column { position: absolute; left: clamp(1.4em, 8vw, 9em); top: 50%; transform: translateY(-54%); width: min(24em, 88vw); }
.pause-column .ui-rule { margin: 0.5em 0 0.9em; }
.pause-column .ui-item { font-size: 1.4em; }
.pause-note { min-height: 2.8em; margin: 1.1em 0 0 0.4em; }
`;

export interface PauseMenuCallbacks {
  onResume: () => void;
  onCharacter: () => void;
  onOptions: () => void;
  onQuit: () => void;
}

/** Pausa: el mundo se detiene detrás. */
export class PauseMenu extends Screen {
  private readonly list: MenuList;
  private readonly note: HTMLElement;

  constructor(
    private readonly callbacks: PauseMenuCallbacks,
    private readonly play: (sound: MenuSound) => void,
  ) {
    super("pause-menu", STYLES);
    const column = createElement("pause-column", this.root);
    createElement("ui-heading", column, "Pausa", "h2");
    createRule(column);
    const options = createElement("ui-list", column, undefined, "nav");
    const entries: readonly [string, string, () => void][] = [
      ["Continuar", "", callbacks.onResume],
      ["Personaje", "Nivel, atributos y equipo", callbacks.onCharacter],
      ["Opciones", "Gráficos, sonido y controles", callbacks.onOptions],
      [
        "Volver al menú principal",
        "Tu progreso se guarda. Al continuar aparecerás en el último punto de descanso.",
        callbacks.onQuit,
      ],
    ];
    this.note = createElement("pause-note ui-hints", column, undefined, "p");
    this.list = new MenuList(
      entries.map(([label, , onActivate]) => createMenuItem(options, label, onActivate)),
      play,
      (index) => setText(this.note, entries[index][1]),
    );
  }

  /** Abre con "Continuar" elegido. */
  public show(): void {
    this.list.select(0, true);
    this.open();
  }

  public update(input: InputManager): void {
    if (input.wasActionPressed("cancel") || input.wasActionPressed("pause")) {
      this.play("menuBack");
      this.callbacks.onResume();
      return;
    }
    this.list.update(input);
  }
}
