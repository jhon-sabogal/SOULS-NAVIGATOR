import type { InputManager } from "@/input/InputManager";
import { EMBLEM } from "./icons";
import { createMenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, createIcon, createRule, setText } from "./theme";

const STYLES = `
.main-menu { transition-duration: 0.7s; background:
  linear-gradient(90deg, rgba(6, 10, 18, 0.72) 0%, rgba(6, 10, 18, 0.46) 26%, rgba(6, 10, 18, 0) 58%),
  linear-gradient(0deg, rgba(6, 10, 18, 0.5) 0%, rgba(6, 10, 18, 0) 26%); }
.main-menu.open { transition-duration: 0.9s; }
.main-column { position: absolute; left: clamp(1.4em, 8vw, 9em); top: 50%; transform: translateY(-52%); width: max-content; max-width: 88vw; }
.game-title { display: flex; flex-direction: column; font-weight: normal; line-height: 1; }
.game-title .souls { display: flex; align-items: center; font-size: clamp(3.2rem, 13.5vh, 8.4rem); letter-spacing: 0.05em; }
.game-title .letters, .game-title .navigator { color: transparent; -webkit-background-clip: text; background-clip: text;
  background-image: linear-gradient(180deg, #fffaf0 8%, #f7e2b0 42%, #c0924c 56%, #f3d9a0 82%); }
.game-title .souls { filter: drop-shadow(0 0.03em 0.05em rgba(5, 8, 14, 0.75)) drop-shadow(0 0 0.22em rgba(5, 8, 14, 0.5)); }
.game-title .emblem { width: 0.94em; height: 0.94em; margin: 0 0.05em 0 0.01em; color: #f3d9a0; }
.game-title .emblem svg { display: block; width: 100%; height: 100%; }
.game-title .navigator { margin: 0.2em 0 0 0.12em; font-size: clamp(1.15rem, 4.3vh, 2.7rem); letter-spacing: 0.56em; text-transform: uppercase;
  filter: drop-shadow(0 0.05em 0.1em rgba(5, 8, 14, 0.85)); }
.main-column .ui-rule { margin: 1.3em 0 1.5em; max-width: 26em; }
.main-column .ui-item { font-size: 1.5em; text-shadow: 0 0.06em 0.3em rgba(5, 8, 14, 0.9); }
.main-column .ui-item.selected { text-shadow: 0 0.06em 0.3em rgba(5, 8, 14, 0.9), 0 0 0.9em rgba(255, 214, 138, 0.75); }
.main-column .ui-item small { margin-left: 1em; font-size: 0.58em; letter-spacing: 0.03em; color: var(--muted); }
.main-question { max-width: 24em; margin: 0 0 0.9em 0.4em; font-size: 1.1em; text-shadow: 0 0.06em 0.3em #05080e; }
.main-menu [hidden] { display: none; }
.main-footer { position: absolute; left: clamp(1.4em, 8vw, 9em); right: 1.6em; bottom: 1.5em; display: flex; justify-content: space-between;
  text-shadow: 0 1px 4px #05080e; }
@media (max-aspect-ratio: 1/1) {
  .main-menu { background: linear-gradient(0deg, rgba(6, 10, 18, 0.75), rgba(6, 10, 18, 0.25)); }
  .main-column { left: 50%; transform: translate(-50%, -52%); }
}
`;

export interface MainMenuCallbacks {
  onNewGame: () => void;
  onContinue: () => void;
  onOptions: () => void;
  onQuit: () => void;
  /** Se ha elegido otra opción; 0 es la primera. */
  onSelect: (index: number) => void;
}

/** Primera pantalla: título y opciones sobre la isla en movimiento. */
export class MainMenu extends Screen {
  private readonly question: HTMLElement;
  private readonly saveNote: HTMLElement;
  private readonly hints: HTMLElement;
  private readonly panels: readonly [HTMLElement, HTMLElement];
  private readonly options: MenuList;
  private readonly confirmation: MenuList;
  private hasSave = false;
  private isConfirming = false;

  constructor(
    callbacks: MainMenuCallbacks,
    private readonly play: (sound: MenuSound) => void,
  ) {
    super("main-menu", STYLES);
    const column = createElement("main-column", this.root);
    this.createTitle(column);
    createRule(column);

    const options = createElement("ui-list", column, undefined, "nav");
    const continueItem = createMenuItem(options, "Continuar", callbacks.onContinue, () => this.hasSave);
    this.saveNote = createElement("", continueItem.element, undefined, "small");
    const items = [
      createMenuItem(options, "Nueva partida", () => (this.hasSave ? this.setConfirming(true) : callbacks.onNewGame())),
      continueItem,
      createMenuItem(options, "Opciones", callbacks.onOptions),
      createMenuItem(options, "Salir", callbacks.onQuit),
    ];
    options.prepend(items[0].element);
    this.options = new MenuList(items, play, callbacks.onSelect);

    const confirmation = createElement("", column);
    this.question = createElement("main-question", confirmation, undefined, "p");
    const answers = createElement("ui-list", confirmation);
    this.confirmation = new MenuList(
      [
        createMenuItem(answers, "Conservar mi partida", () => this.setConfirming(false)),
        createMenuItem(answers, "Empezar de cero", callbacks.onNewGame),
      ],
      play,
    );
    this.panels = [options, confirmation];

    const footer = createElement("main-footer ui-hints", this.root);
    this.hints = createElement("", footer, undefined, "span");
    this.setConfirming(false);
  }

  /** `saveNote` resume la partida guardada; null si no hay ninguna. */
  public show(saveNote: string | null): void {
    this.hasSave = saveNote !== null;
    setText(this.saveNote, saveNote ?? "");
    setText(this.question, `Se perderá la partida guardada${saveNote ? ` (${saveNote})` : ""}. ¿Seguro que quieres empezar otra?`);
    this.setConfirming(false);
    this.options.select(this.hasSave ? 1 : 0, true);
    this.options.refresh();
    this.open();
  }

  public update(input: InputManager): void {
    const isGamepad = input.lastDevice === "gamepad";
    setText(this.hints, isGamepad ? `${input.getHint("confirm")} aceptar` : "Ratón, o flechas y Enter");
    if (!this.isConfirming) {
      this.options.update(input);
    } else if (input.wasActionPressed("cancel")) {
      this.play("menuBack");
      this.setConfirming(false);
    } else {
      this.confirmation.update(input);
    }
  }

  private setConfirming(isConfirming: boolean): void {
    this.isConfirming = isConfirming;
    this.panels[0].hidden = isConfirming;
    this.panels[1].hidden = !isConfirming;
    if (isConfirming) this.confirmation.select(0, true);
  }

  /** La O de SOULS es el emblema del juego. */
  private createTitle(parent: HTMLElement): void {
    const title = createElement("game-title", parent, undefined, "h1");
    title.setAttribute("aria-label", "Souls Navigator");
    const souls = createElement("souls", title, undefined, "span");
    createElement("letters", souls, "S", "span");
    createIcon("emblem", EMBLEM, souls);
    createElement("letters", souls, "ULS", "span");
    createElement("navigator", title, "Navigator", "span");
  }
}
