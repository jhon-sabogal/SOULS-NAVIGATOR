import type { InputManager } from "@/input/InputManager";
import { addStyles, createElement } from "./theme";

/** Pantalla completa de la interfaz, sobre el escenario. */
export abstract class Screen {
  protected readonly root: HTMLElement;

  constructor(className: string, styles: string) {
    addStyles(styles);
    this.root = createElement(`ui ui-screen ${className}`, document.body);
  }

  public open(): void {
    this.root.classList.add("open");
  }

  public close(): void {
    this.root.classList.remove("open");
  }

  /** Atiende a la entrada; se llama en cada fotograma mientras es la pantalla activa. */
  public abstract update(input: InputManager, dt: number): void;

  public dispose(): void {
    this.root.remove();
  }
}
