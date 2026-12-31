import { ACTION_LABELS, type BindableAction, getKeyLabel } from "@/input/Bindings";
import type { InputManager } from "@/input/InputManager";
import type { QualityLevel, Settings, SettingsData } from "@/systems/Settings";
import { createMenuItem, type MenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, setText } from "./theme";

const STYLES = `
.options-menu { display: grid; place-items: center; background: rgba(6, 9, 15, 0.55); }
.options-panel { display: flex; flex-direction: column; width: min(46em, 94vw); height: min(40em, 90vh); padding: 1.5em 1.8em 1.1em; }
.options-tabs { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2em 1.6em; padding-bottom: 0.7em;
  border-bottom: 1px solid rgba(151, 115, 63, 0.6); }
.options-tabs h2 { margin-right: auto; }
.options-tab { padding: 0.2em 0.1em; font: inherit; font-size: 1.1em; letter-spacing: 0.06em; color: var(--muted); background: none; border: 0;
  border-bottom: 2px solid transparent; cursor: pointer; }
.options-tab.active { color: var(--gold-light); border-color: var(--gold); }
.options-page { flex: 1; min-height: 0; padding: 0.8em 0.4em 0.4em 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--bronze) transparent; }
.options-page:not(.active) { display: none; }
.option-row { display: grid; grid-template-columns: 1fr minmax(11em, 0.9fr); align-items: center; gap: 1em; width: 100%; padding: 0.42em 0.8em 0.42em 1.5em;
  font-size: 1.08em; transform: none !important; }
.option-row.selected { background: linear-gradient(90deg, rgba(230, 194, 122, 0.14), rgba(230, 194, 122, 0.02)); }
.option-row small { display: block; font-size: 0.76em; letter-spacing: 0.02em; color: var(--muted); text-shadow: none; }
.option-choice { display: flex; justify-content: space-between; align-items: center; }
.option-choice button { width: 1.9em; font: inherit; color: var(--gold); background: none; border: 0; cursor: pointer; }
.option-slider { display: grid; grid-template-columns: 1fr 3.4em; align-items: center; gap: 0.8em; text-align: right; }
.option-track { position: relative; height: 1.5em; cursor: pointer; touch-action: none; }
.option-track::before { content: ""; position: absolute; left: 0; right: 0; top: calc(50% - 2px); height: 4px; background: rgba(244, 235, 214, 0.18); }
.option-track i { position: absolute; left: 0; top: calc(50% - 2px); height: 4px; background: var(--gold); }
.option-track b { position: absolute; top: 50%; width: 0.72em; height: 0.72em; margin-left: -0.36em; transform: translateY(-50%) rotate(45deg); background: var(--gold-light); }
.option-keys { display: grid; grid-template-rows: repeat(10, auto); grid-auto-flow: column; grid-auto-columns: 1fr; column-gap: 1.2em; margin: 0.6em 0; }
.option-keys .option-row { grid-template-columns: 1fr auto; padding: 0.2em 0.6em 0.2em 1.4em; font-size: 1em; }
.option-keys .ui-key { margin: 0; min-width: 4.2em; }
.option-row.waiting .ui-key { color: #10131b; background: var(--gold-light); }
.options-note { margin: 0.8em 0 0.5em 1.5em; }
.options-footer { padding-top: 0.7em; border-top: 1px solid rgba(151, 115, 63, 0.6); }
@media (max-width: 720px) { .option-keys { grid-template-rows: repeat(20, auto); } }
`;

const QUALITY_LABELS: readonly [QualityLevel, string][] = [
  ["low", "Baja"],
  ["medium", "Media"],
  ["high", "Alta"],
];
const YES_NO: readonly [boolean, string][] = [
  [false, "No"],
  [true, "Sí"],
];
const KEYS_PER_COLUMN = 10;

type NumberSetting = { [K in keyof SettingsData]: SettingsData[K] extends number ? K : never }[keyof SettingsData];

interface Tab {
  button: HTMLButtonElement;
  page: HTMLElement;
  items: MenuItem[];
  list: MenuList;
}

/** Ajustes de gráficos, sonido y controles. Cada cambio se aplica y se guarda al momento. */
export class OptionsMenu extends Screen {
  private readonly tabs: Tab[] = [];
  private readonly tabBar: HTMLElement;
  private readonly body: HTMLElement;
  private readonly hints: HTMLElement;
  /** Repintan cada control con el valor actual. */
  private readonly refreshers: (() => void)[] = [];
  private active = 0;
  private waitingRow: HTMLElement | null = null;

  constructor(
    private readonly settings: Settings,
    private readonly input: InputManager,
    private readonly onClose: () => void,
    private readonly play: (sound: MenuSound) => void,
  ) {
    super("options-menu", STYLES);
    const panel = createElement("options-panel ui-panel", this.root);
    this.tabBar = createElement("options-tabs", panel);
    createElement("ui-heading", this.tabBar, "Opciones", "h2");
    this.body = createElement("", panel);
    this.body.style.display = "contents";
    this.hints = createElement("options-footer ui-hints", panel);

    this.addTab("Gráficos", (page) => this.createGraphics(page));
    this.addTab("Sonido", (page) => this.createSound(page));
    this.addTab("Controles", (page) => this.createControls(page));
    settings.subscribe(() => this.refresh());
    this.showTab(0);
  }

  public override open(): void {
    super.open();
    this.showTab(this.active);
  }

  public update(input: InputManager): void {
    setText(
      this.hints,
      `${input.getHint("previousTab")} / ${input.getHint("nextTab")} cambiar de página · ← → ajustar · ${input.getHint("cancel")} volver`,
    );
    if (input.isCapturingKey) return;
    if (input.wasActionPressed("cancel")) {
      this.play("menuBack");
      this.onClose();
      return;
    }
    const step = Number(input.wasActionPressed("nextTab")) - Number(input.wasActionPressed("previousTab"));
    if (step !== 0) {
      this.play("menuMove");
      this.showTab((this.active + step + this.tabs.length) % this.tabs.length);
      return;
    }
    this.tabs[this.active].list.update(input);
  }

  private refresh(): void {
    for (const refresh of this.refreshers) refresh();
    for (const { list } of this.tabs) list.refresh();
  }

  private showTab(index: number): void {
    this.active = index;
    this.tabs.forEach(({ button, page }, i) => {
      button.classList.toggle("active", i === index);
      page.classList.toggle("active", i === index);
    });
  }

  private addTab(label: string, fill: (page: HTMLElement) => MenuItem[]): void {
    const index = this.tabs.length;
    const button = createElement("options-tab", this.tabBar, label, "button");
    button.tabIndex = -1;
    button.addEventListener("click", () => {
      this.play("menuMove");
      this.showTab(index);
    });
    const page = createElement("options-page", this.body);
    const items = fill(page);
    items.push(createMenuItem(page, "Volver", this.onClose));
    this.tabs.push({ button, page, items, list: new MenuList(items, this.play) });
  }

  private createGraphics(page: HTMLElement): MenuItem[] {
    return [
      this.addChoice(page, "Calidad", "Sombras, vegetación, niebla y partículas", "quality", QUALITY_LABELS),
      this.addChoice(page, "Resplandor", "Halo de la magia, las hogueras y las runas", "bloom", YES_NO),
      this.addChoice(page, "Resolución automática", "Baja la nitidez si el juego no va fluido", "adaptiveResolution", YES_NO),
      this.addChoice(page, "Sacudida de cámara", "Con los golpes fuertes y los pasos de los jefes", "cameraShake", YES_NO),
    ];
  }

  private createSound(page: HTMLElement): MenuItem[] {
    return [
      this.addSlider(page, "Volumen general", "masterVolume", 0, 1),
      this.addSlider(page, "Música", "musicVolume", 0, 1),
      this.addSlider(page, "Efectos y combate", "effectsVolume", 0, 1),
      this.addSlider(page, "Sonidos del entorno", "ambienceVolume", 0, 1),
    ];
  }

  private createControls(page: HTMLElement): MenuItem[] {
    const items = [
      this.addSlider(page, "Sensibilidad del ratón", "mouseSensitivity", 0.2, 3),
      this.addSlider(page, "Sensibilidad del mando", "gamepadSensitivity", 0.2, 3),
      this.addChoice(page, "Invertir eje vertical", "", "invertY", YES_NO),
    ];
    const first = items.length;
    const keys = createElement("option-keys", page);
    const actions = Object.keys(ACTION_LABELS) as BindableAction[];
    for (const action of actions) items.push(this.addKey(keys, action, first));
    items.push(createMenuItem(page, "Restablecer teclas", () => this.settings.resetKeys()));
    createElement(
      "options-note ui-hints",
      page,
      "Mando (Xbox): RB ataque · RT fuerte · LT parry · B rodar o correr · Y definitiva · LB electricidad · X poción · cruceta ↑ curar, ← → arma · R3 fijar · A interactuar · Vista personaje · Menú pausa",
      "p",
    );
    return items;
  }

  private addRow(parent: HTMLElement, label: string, note = ""): HTMLElement {
    const row = createElement("ui-item option-row", parent);
    const text = createElement("", row, label, "span");
    if (note) createElement("", text, note, "small");
    return row;
  }

  private addChoice<K extends "quality" | "bloom" | "adaptiveResolution" | "cameraShake" | "invertY">(
    page: HTMLElement,
    label: string,
    note: string,
    key: K,
    options: readonly [SettingsData[K], string][],
  ): MenuItem {
    const element = this.addRow(page, label, note);
    const control = createElement("option-choice", element);
    const move = (step: number): void => {
      const current = options.findIndex(([value]) => value === this.settings.values[key]);
      const [value] = options[(current + step + options.length) % options.length];
      this.settings.set(key, value);
      this.play("menuMove");
    };
    const arrow = (text: string, step: number): void => {
      const button = createElement("", control, text, "button");
      button.tabIndex = -1;
      button.dataset.ownClick = "";
      button.addEventListener("click", () => move(step));
    };
    arrow("‹", -1);
    const value = createElement("", control, "", "span");
    arrow("›", 1);
    this.refreshers.push(() => {
      setText(value, options.find(([option]) => option === this.settings.values[key])?.[1] ?? "");
    });
    return { element, onAdjust: move, onActivate: () => move(1) };
  }

  private addSlider(page: HTMLElement, label: string, key: NumberSetting, min: number, max: number): MenuItem {
    const element = this.addRow(page, label);
    const control = createElement("option-slider", element);
    const track = createElement("option-track", control);
    track.dataset.ownClick = "";
    const fill = document.createElement("i");
    const handle = document.createElement("b");
    track.append(fill, handle);
    const value = createElement("", control, "", "span");
    const step = (max - min) / 20;
    const set = (next: number): void => {
      const rounded = Math.round(Math.min(max, Math.max(min, next)) * 100) / 100;
      if (rounded === this.settings.values[key]) return;
      this.settings.set(key, rounded);
      // Se oye al momento cómo queda el volumen.
      this.play("menuMove");
    };
    const drag = (event: PointerEvent): void => {
      const { left, width } = track.getBoundingClientRect();
      const ratio = (event.clientX - left) / width;
      set(min + Math.round((ratio * (max - min)) / step) * step);
    };
    track.addEventListener("pointerdown", (event) => {
      track.setPointerCapture(event.pointerId);
      drag(event);
    });
    track.addEventListener("pointermove", (event) => {
      if (track.hasPointerCapture(event.pointerId)) drag(event);
    });
    this.refreshers.push(() => {
      const current = this.settings.values[key];
      const percent = `${((current - min) / (max - min)) * 100}%`;
      fill.style.width = percent;
      handle.style.left = percent;
      setText(value, `${Math.round(current * 100)} %`);
    });
    return { element, onAdjust: (direction) => set(this.settings.values[key] + direction * step) };
  }

  /** Fila para reasignar una tecla: al aceptar, espera a la siguiente que se pulse. */
  private addKey(parent: HTMLElement, action: BindableAction, first: number): MenuItem {
    const element = this.addRow(parent, ACTION_LABELS[action]);
    const key = createElement("ui-key", element, "", "span");
    this.refreshers.push(() => {
      setText(key, this.waitingRow === element ? "Pulsa…" : getKeyLabel(this.settings.values.keys[action]));
      element.classList.toggle("waiting", this.waitingRow === element);
    });
    return {
      element,
      onActivate: () => {
        this.waitingRow = element;
        this.refresh();
        this.input.captureKey((code) => {
          this.waitingRow = null;
          if (code) this.settings.bind(action, code);
          else this.refresh();
        });
      },
      onAdjust: () => {
        const { list, items } = this.tabs[this.active];
        const position = list.selected - first;
        const target = position < KEYS_PER_COLUMN ? position + KEYS_PER_COLUMN : position - KEYS_PER_COLUMN;
        if (items[first + target]) list.select(first + target);
      },
    };
  }
}
