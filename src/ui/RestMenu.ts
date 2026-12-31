import type { InputManager } from "@/input/InputManager";
import { createMenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, createRule, setText } from "./theme";

const STYLES = `
.rest-menu { background: linear-gradient(270deg, rgba(6, 9, 15, 0.8) 0%, rgba(6, 9, 15, 0.5) 30%, rgba(6, 9, 15, 0) 62%); }
.rest-column { position: absolute; right: clamp(1.4em, 7vw, 8em); top: 50%; transform: translateY(-54%); width: min(21em, 88vw); }
.rest-column .ui-rule { margin: 0.5em 0 0.8em; }
.rest-column p { margin: 0 0 1.1em 0.1em; color: var(--muted); }
.rest-column .ui-item { font-size: 1.35em; }
`;

export interface RestMenuCallbacks {
  onCharacter: () => void;
  onLeave: () => void;
}

/** Descanso junto a una hoguera: el personaje se sienta y el mundo sigue detrás. */
export class RestMenu extends Screen {
  private readonly title: HTMLElement;
  private readonly list: MenuList;

  constructor(
    private readonly callbacks: RestMenuCallbacks,
    private readonly play: (sound: MenuSound) => void,
  ) {
    super("rest-menu", STYLES);
    const column = createElement("rest-column", this.root);
    this.title = createElement("ui-heading", column, undefined, "h2");
    createRule(column);
    createElement("", column, "Vida, stamina, magia y pociones recuperadas. Los enemigos han vuelto a sus puestos.", "p");
    const options = createElement("ui-list", column, undefined, "nav");
    this.list = new MenuList(
      [
        createMenuItem(options, "Mejorar al personaje", callbacks.onCharacter),
        createMenuItem(options, "Levantarse", callbacks.onLeave),
      ],
      play,
    );
  }

  public show(placeName: string): void {
    setText(this.title, placeName);
    this.list.select(0, true);
    this.open();
  }

  public update(input: InputManager): void {
    // La misma tecla con la que se ha sentado también lo levanta.
    if (input.wasActionPressed("cancel") || (input.lastDevice === "keyboard" && input.wasActionPressed("interact"))) {
      this.play("menuBack");
      this.callbacks.onLeave();
      return;
    }
    this.list.update(input);
  }
}
