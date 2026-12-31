import type { InputManager } from "@/input/InputManager";
import { createElement } from "./theme";

export type MenuSound = "menuMove" | "menuSelect" | "menuBack" | "refused";

export interface MenuItem {
  element: HTMLElement;
  /** Si no se puede usar ahora, se muestra apagada; disponible si se omite. */
  isEnabled?: () => boolean;
  /** Apagada tampoco se puede señalar: no tiene nada que contar. */
  isSkippable?: boolean;
  onActivate?: () => void;
  /** Izquierda (-1) o derecha (1): deslizadores y selectores. */
  onAdjust?: (step: number) => void;
}

/** Opciones que se recorren igual con teclado, mando y ratón. */
export class MenuList {
  private index = 0;

  constructor(
    private readonly items: readonly MenuItem[],
    private readonly play: (sound: MenuSound) => void,
    private readonly onSelect?: (index: number) => void,
  ) {
    items.forEach(({ element }, index) => {
      // Sin foco: si no, Enter y Espacio activarían el botón además de la acción de confirmar.
      element.tabIndex = -1;
      element.addEventListener("mousedown", (event) => event.preventDefault());
      element.addEventListener("mousemove", () => {
        if (this.canSelect(index)) this.select(index);
      });
      element.addEventListener("click", (event) => {
        if (!this.canSelect(index)) return;
        this.select(index);
        // Los botones de dentro de la fila tienen su propia acción.
        if (!(event.target as HTMLElement).closest("[data-own-click]")) this.activate();
      });
    });
    this.refresh();
  }

  public get selected(): number {
    return this.index;
  }

  public select(index: number, isSilent = false): void {
    if (index === this.index) return;
    this.index = index;
    if (!isSilent) this.play("menuMove");
    this.refresh();
    this.items[index].element.scrollIntoView({ block: "nearest" });
    this.onSelect?.(index);
  }

  /** Repasa cuáles están disponibles y cuál está elegida. */
  public refresh(): void {
    this.items.forEach(({ element, isEnabled }, index) => {
      element.classList.toggle("selected", index === this.index);
      element.classList.toggle("disabled", isEnabled?.() === false);
    });
  }

  public update(input: InputManager): void {
    const { x, y } = input.getMenuStep();
    if (y !== 0) this.move(y);
    if (x !== 0) this.items[this.index].onAdjust?.(x);
    if (input.wasActionPressed("confirm")) this.activate();
  }

  private canSelect(index: number): boolean {
    const { isEnabled, isSkippable } = this.items[index];
    return !isSkippable || isEnabled?.() !== false;
  }

  private move(step: number): void {
    const count = this.items.length;
    let index = this.index;
    do index = (index + step + count) % count;
    while (!this.canSelect(index) && index !== this.index);
    this.select(index);
  }

  private activate(): void {
    const { isEnabled, onActivate } = this.items[this.index];
    if (!onActivate) return;
    if (isEnabled?.() === false) {
      this.play("refused");
      return;
    }
    this.play("menuSelect");
    onActivate();
    this.refresh();
  }
}

/** Opción de solo texto. */
export function createMenuItem(
  parent: HTMLElement,
  label: string,
  onActivate: () => void,
  isEnabled?: () => boolean,
): MenuItem {
  const element = createElement("ui-item", parent, label, "button");
  element.type = "button";
  return { element, onActivate, isEnabled, isSkippable: true };
}
