import type { InputManager } from "@/input/InputManager";
import type { ProgressionSystem } from "@/progression/ProgressionSystem";
import type { AttributeType } from "@/types";

const STYLES = `
.rest-menu { position: fixed; inset: 0; display: none; place-items: center; background: rgba(6, 8, 12, 0.6);
  font-family: Georgia, serif; color: #f0e9d8; }
.rest-menu.open { display: grid; }
.rest-panel { width: min(420px, 90vw); padding: 24px; background: rgba(14, 17, 23, 0.95);
  border: 1px solid rgba(255, 217, 138, 0.5); }
.rest-panel h2 { margin-bottom: 12px; font-size: 24px; font-weight: normal; color: #ffd98a; }
.rest-panel p { margin-bottom: 6px; font-size: 16px; }
.rest-option { display: block; width: 100%; margin-top: 10px; padding: 10px 14px; text-align: left;
  font: inherit; font-size: 17px; color: inherit; cursor: pointer; background: rgba(240, 233, 216, 0.06);
  border: 1px solid rgba(240, 233, 216, 0.25); }
.rest-option.selected { border-color: #ffd98a; background: rgba(255, 217, 138, 0.16); }
.rest-option.unavailable { color: rgba(240, 233, 216, 0.45); }
.rest-panel small { display: block; margin-top: 16px; font-size: 13px; color: rgba(240, 233, 216, 0.6); }
`;

const ATTRIBUTES: readonly [AttributeType, string][] = [
  ["health", "Vida"],
  ["stamina", "Stamina"],
];

interface Option {
  element: HTMLButtonElement;
  /** null es la opción de levantarse. */
  attribute: AttributeType | null;
  label: string;
}

export interface RestMenuCallbacks {
  onUpgrade: (attribute: AttributeType) => void;
  onRefused: () => void;
  onClose: () => void;
}

/** Menú del punto de descanso para subir de nivel, con ratón, teclado o mando. */
export class RestMenu {
  private readonly root = document.createElement("div");
  private readonly style = document.createElement("style");
  private readonly levelText = document.createElement("p");
  private readonly costText = document.createElement("p");
  private readonly options: Option[];
  private selected = 0;
  private opened = false;

  constructor(
    private readonly progression: ProgressionSystem,
    private readonly callbacks: RestMenuCallbacks,
  ) {
    this.style.textContent = STYLES;
    document.head.append(this.style);
    this.root.className = "rest-menu";

    const panel = document.createElement("div");
    panel.className = "rest-panel";
    const title = document.createElement("h2");
    title.textContent = "Punto de descanso";
    const help = document.createElement("small");
    help.textContent = "W / S o cruceta para elegir · Enter o A para aceptar · G o B para levantarse";
    panel.append(title, this.levelText, this.costText);
    this.options = [
      ...ATTRIBUTES.map(([attribute, label]) => this.addOption(panel, attribute, label)),
      this.addOption(panel, null, "Levantarse"),
    ];
    panel.append(help);
    this.root.append(panel);
    document.body.append(this.root);
  }

  public get isOpen(): boolean {
    return this.opened;
  }

  public open(): void {
    this.opened = true;
    this.selected = 0;
    this.root.classList.add("open");
    this.refresh();
  }

  public close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.root.classList.remove("open");
    this.callbacks.onClose();
  }

  public update(input: InputManager): void {
    const step =
      Number(input.wasActionPressed("menuDown")) - Number(input.wasActionPressed("menuUp"));
    if (step !== 0) {
      this.select((this.selected + step + this.options.length) % this.options.length);
    }
    if (input.wasActionPressed("confirm")) this.activate(this.selected);
    else if (input.wasActionPressed("cancel")) this.close();
  }

  public dispose(): void {
    this.root.remove();
    this.style.remove();
  }

  private addOption(
    parent: HTMLElement,
    attribute: AttributeType | null,
    label: string,
  ): Option {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "rest-option";
    // Sin foco: si no, Enter y Espacio activarían el botón además de la acción de confirmar.
    element.tabIndex = -1;
    element.addEventListener("mousedown", (event) => event.preventDefault());
    const option = { element, attribute, label };
    element.addEventListener("mouseenter", () => this.select(this.options.indexOf(option)));
    element.addEventListener("click", () => this.activate(this.options.indexOf(option)));
    parent.append(element);
    return option;
  }

  private select(index: number): void {
    this.selected = index;
    this.refresh();
  }

  private activate(index: number): void {
    this.selected = index;
    const { attribute } = this.options[index];
    if (!attribute) {
      this.close();
      return;
    }
    if (this.progression.upgrade(attribute)) this.callbacks.onUpgrade(attribute);
    else this.callbacks.onRefused();
    this.refresh();
  }

  private refresh(): void {
    const { levels, experience } = this.progression;
    this.levelText.textContent = `Nivel ${levels.level} · Experiencia ${experience.current}`;
    this.costText.textContent = `Siguiente nivel: ${levels.nextLevelCost} de experiencia`;
    this.options.forEach(({ element, attribute, label }, index) => {
      element.classList.toggle("selected", index === this.selected);
      if (!attribute) {
        element.textContent = label;
        return;
      }
      const isMaxed = levels.isMaxed(attribute);
      element.classList.toggle("unavailable", !this.progression.canUpgrade(attribute));
      element.textContent = isMaxed
        ? `${label} ${levels.getStatMax(attribute)} (máximo)`
        : `Mejorar ${label}: ${levels.getStatMax(attribute)} → ${levels.getStatMax(attribute, 1)}`;
    });
  }
}
