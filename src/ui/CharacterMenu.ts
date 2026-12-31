import type { InputManager } from "@/input/InputManager";
import type { Player } from "@/player/Player";
import { ATTRIBUTES, computeStats, type DerivedStats } from "@/progression/Attributes";
import type { ProgressionSystem } from "@/progression/ProgressionSystem";
import type { AttributeType } from "@/types";
import { EXPERIENCE_ICON, WEAPON_ICONS } from "./icons";
import { createMenuItem, type MenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, createIcon, setText } from "./theme";

const STYLES = `
.character-menu { background: linear-gradient(90deg, rgba(6, 9, 15, 0) 24%, rgba(6, 9, 15, 0.5) 52%, rgba(6, 9, 15, 0.78) 100%); }
.character-panel { position: absolute; right: clamp(0.8em, 5vw, 6em); top: 50%; transform: translateY(-50%); width: min(39em, 95vw); max-height: 96vh;
  padding: 1.2em 1.7em 1em; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--bronze) transparent; }
.character-head { display: flex; justify-content: space-between; align-items: baseline; }
.character-level { font-size: 1.5em; color: var(--gold-light); }
.character-experience { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 0.3em 0.6em; margin: 0.6em 0 0.8em; }
.character-experience .icon { width: 1.5em; height: 1.5em; color: var(--energy); }
.character-experience .icon svg { display: block; }
.character-track { grid-column: 1 / -1; height: 4px; background: rgba(244, 235, 214, 0.16); }
.character-track i { display: block; height: 100%; background: var(--energy); }
.character-row { display: grid; grid-template-columns: 1fr 3.6em 9.4em 2em; align-items: center; gap: 0.5em; width: 100%; padding: 0.27em 0.3em 0.27em 1.6em;
  font-size: 1.1em; transform: none !important; }
.character-row.selected { background: linear-gradient(90deg, rgba(230, 194, 122, 0.14), rgba(230, 194, 122, 0.02)); }
.character-row .points { text-align: center; white-space: nowrap; color: var(--muted); }
.character-row .value { text-align: right; }
.character-row .value b, .character-row .points b { font-weight: normal; color: var(--energy); }
.character-row button { width: 1.6em; height: 1.6em; padding: 0; font: inherit; line-height: 1; color: #10131b; background: var(--energy); border: 0; cursor: pointer; }
.character-row:not(.affordable) button { visibility: hidden; }
.character-row.derived { cursor: default; opacity: 0.8; }
.character-caption { padding: 0 0.3em 0.2em 1.85em; }
.character-caption, .character-row { grid-template-columns: 1fr 3.6em 9.4em 2em; }
.character-caption.ui-hints { display: grid; gap: 0.5em; }
.character-caption span:nth-child(2) { text-align: center; }
.character-caption span:nth-child(3) { text-align: right; }
.character-note { min-height: 1.5em; margin: 0.5em 0 0.7em 1.75em; color: var(--muted); }
.character-equipment { display: grid; grid-template-columns: auto 1fr; gap: 0 1.2em; padding: 0.8em 0 0.5em; border-top: 1px solid rgba(151, 115, 63, 0.6);
  border-bottom: 1px solid rgba(151, 115, 63, 0.6); }
.character-weapon-icon { grid-row: 1 / 4; align-self: center; width: 4.6em; height: 4.6em; color: var(--gold-light); }
.character-weapon-icon svg { display: block; overflow: visible; }
.character-equipment h3 { font-weight: normal; font-size: 1.25em; letter-spacing: 0.05em; color: var(--gold-light); }
.character-equipment h3 small { margin-left: 0.7em; font-size: 0.72em; letter-spacing: 0.02em; color: var(--muted); }
.character-equipment b { font-weight: normal; color: var(--ivory); }
.character-equipment p { color: var(--muted); }
.character-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 0.5em; }
`;

const percent = (ratio: number, sign: string): string => `${sign}${Math.round(ratio * 1000) / 10} %`.replace(".", ",");
const round = (value: number): string => String(Math.round(value * 10) / 10).replace(".", ",");

/** Cómo se muestra lo que da cada atributo. */
const VALUES: Record<AttributeType | "regen", (stats: DerivedStats) => string> = {
  health: ({ maxHealth }) => round(maxHealth),
  stamina: ({ maxStamina }) => round(maxStamina),
  regen: ({ staminaRegen }) => `${round(staminaRegen)} /s`,
  strength: ({ power }) => percent(power.greatsword - 1, "+"),
  dexterity: ({ power }) => percent(power.rapier - 1, "+"),
  magic: ({ power }) => percent(power.wand - 1, "+"),
  defense: ({ damageReduction }) => percent(damageReduction, "−"),
};

interface Row {
  type: AttributeType | "regen";
  element: HTMLElement;
  points: HTMLElement;
  value: HTMLElement;
}

export interface CharacterMenuCallbacks {
  onUpgrade: () => void;
  onClose: () => void;
}

/** Nivel, atributos y equipo. El personaje se ve al lado, en su propio escenario. */
export class CharacterMenu extends Screen {
  private readonly level: HTMLElement;
  private readonly experience: HTMLElement;
  private readonly affordable: HTMLElement;
  private readonly track: HTMLElement;
  private readonly note: HTMLElement;
  private readonly hints: HTMLElement;
  private readonly weaponIcon: HTMLElement;
  private readonly weaponName: HTMLElement;
  private readonly weaponStats: HTMLElement;
  private readonly ultimate: HTMLElement;
  private readonly rows: Row[] = [];
  private readonly list: MenuList;

  constructor(
    private readonly player: Player,
    private readonly progression: ProgressionSystem,
    private readonly callbacks: CharacterMenuCallbacks,
    private readonly play: (sound: MenuSound) => void,
  ) {
    super("character-menu", STYLES);
    const panel = createElement("character-panel ui-panel", this.root);
    const head = createElement("character-head", panel);
    createElement("ui-heading", head, "Personaje", "h2");
    this.level = createElement("character-level", head, undefined, "span");

    const experience = createElement("character-experience", panel);
    createIcon("icon", EXPERIENCE_ICON, experience);
    this.experience = createElement("", experience, undefined, "span");
    this.affordable = createElement("ui-hints", experience, undefined, "span");
    this.track = document.createElement("i");
    createElement("character-track", experience).append(this.track);

    const caption = createElement("character-caption ui-hints", panel);
    for (const text of ["Atributo", "Puntos", "Valor"]) createElement("", caption, text, "span");
    const items: MenuItem[] = [];
    for (const { type, name } of ATTRIBUTES) {
      const row = this.addRow(panel, type, name);
      const button = createElement("", row.element, "+", "button");
      button.tabIndex = -1;
      button.title = "Mejorar";
      button.addEventListener("click", () => this.upgrade(type));
      items.push({ element: row.element, onActivate: () => this.upgrade(type) });
      // No se elige: sube a la vez que la stamina.
      if (type === "stamina") this.addRow(panel, "regen", "Regeneración de stamina").element.classList.add("derived");
    }
    this.note = createElement("character-note", panel, undefined, "p");

    const equipment = createElement("character-equipment", panel);
    this.weaponIcon = createElement("character-weapon-icon", equipment);
    this.weaponName = createElement("", equipment, undefined, "h3");
    this.weaponStats = createElement("", equipment, undefined, "p");
    this.ultimate = createElement("", equipment, undefined, "p");

    const footer = createElement("character-footer", panel);
    items.push(createMenuItem(footer, "Volver", callbacks.onClose));
    this.hints = createElement("ui-hints", footer, undefined, "span");
    this.list = new MenuList(items, play, () => this.refresh());
  }

  public override open(): void {
    super.open();
    this.list.select(0, true);
    this.refresh();
  }

  public update(input: InputManager): void {
    const isGamepad = input.lastDevice === "gamepad";
    setText(this.hints, isGamepad ? `${input.getHint("confirm")} mejorar · ${input.getHint("cancel")} volver` : "Enter mejorar · Esc volver");
    if (input.wasActionPressed("cancel") || input.wasActionPressed("character") || input.wasActionPressed("pause")) {
      this.play("menuBack");
      this.callbacks.onClose();
      return;
    }
    this.list.update(input);
  }

  /** Lo que se mejora se nota en el siguiente golpe: los valores salen del mismo sitio que usa el combate. */
  private upgrade(type: AttributeType): void {
    if (this.progression.upgrade(type)) this.callbacks.onUpgrade();
    else this.play("refused");
    this.refresh();
  }

  private addRow(parent: HTMLElement, type: Row["type"], name: string): Row {
    const element = createElement(type === "regen" ? "character-row" : "ui-item character-row", parent);
    // Un clic en la fila solo la elige; para gastar experiencia hay que pulsar el botón.
    element.dataset.ownClick = "";
    createElement("", element, name, "span");
    const row = {
      type,
      element,
      points: createElement("points", element, undefined, "span"),
      value: createElement("value", element, undefined, "span"),
    };
    this.rows.push(row);
    return row;
  }

  private refresh(): void {
    // La primera vez se llama desde el constructor de la lista.
    if (!this.list) return;
    const { levels, experience } = this.progression;
    const selected = ATTRIBUTES[this.list.selected];
    setText(this.level, `Nivel ${levels.level}`);
    setText(this.experience, `Experiencia ${experience.current} / ${levels.nextLevelCost}`);
    const canPay = experience.current >= levels.nextLevelCost;
    setText(this.affordable, canPay ? "Puedes subir de nivel" : `Faltan ${levels.nextLevelCost - experience.current}`);
    this.track.style.width = `${Math.min(1, experience.current / levels.nextLevelCost) * 100}%`;

    const current = computeStats(levels.attributes);
    const next = selected && !levels.isMaxed(selected.type) ? computeStats(levels.getRaised(selected.type)) : current;
    for (const { type, element, points, value } of this.rows) {
      const format = VALUES[type];
      this.showChange(value, format(current), format(next));
      if (type === "regen") continue;
      const count = levels.attributes[type];
      this.showChange(points, String(count), String(count + Number(type === selected?.type && !levels.isMaxed(type))));
      element.classList.toggle("affordable", this.progression.canUpgrade(type));
    }
    setText(this.note, selected ? this.describe(selected.type, selected.effect) : "");
    this.refreshEquipment(current);
  }

  private describe(type: AttributeType, effect: string): string {
    const { levels } = this.progression;
    if (levels.isMaxed(type)) return `${effect}. Está al máximo.`;
    return `${effect}. Un punto cuesta ${levels.nextLevelCost} de experiencia.`;
  }

  private showChange(element: HTMLElement, current: string, next: string): void {
    element.replaceChildren(current);
    if (next === current) return;
    element.append(" → ");
    createElement("", element, next, "b");
  }

  private refreshEquipment({ power }: DerivedStats): void {
    const { weapons, ultimates } = this.player.combat;
    const { type, name, category, attacks, ultimateName, ultimateDescription } = weapons.active;
    const [light] = attacks.light;
    const { heavy } = attacks;
    this.weaponIcon.innerHTML = WEAPON_ICONS[type];
    this.weaponName.replaceChildren(name);
    createElement("", this.weaponName, category, "small");
    const [lightLabel, heavyLabel] = type === "wand" ? ["proyectil", "fuego"] : ["normal", "fuerte"];
    this.weaponStats.innerHTML =
      `Daño <b>${round(light.damage * power[type])}</b> ${lightLabel}, <b>${round(heavy.damage * power[type])}</b> ${heavyLabel}` +
      ` · Stamina <b>${light.staminaCost}</b> y <b>${heavy.staminaCost}</b>`;
    const charge = Math.floor((ultimates[type].current / ultimates[type].max) * 100);
    this.ultimate.innerHTML = `Definitiva: <b>${ultimateName}</b> (${charge} %). ${ultimateDescription}.`;
  }
}
