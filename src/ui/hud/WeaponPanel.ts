import type { InputManager } from "@/input/InputManager";
import type { GameAction } from "@/input/GamepadInput";
import { SPELLS } from "@/magic/Spells";
import type { PlayerCombat } from "@/player/PlayerCombat";
import { WEAPON_ORDER } from "@/player/PlayerWeapons";
import type { SpellType, WeaponType } from "@/types";
import { SPELL_ICONS, WEAPON_ICONS } from "../icons";
import { addStyles, createElement, createIcon, setText } from "../theme";
import { Gauge } from "./Gauge";
import { restart } from "./PlayerBars";

const STYLES = `
.hud-weapon { position: absolute; right: 2.4em; bottom: 2em; display: flex; flex-direction: column; align-items: flex-end; transition: opacity 0.5s; }
.hud-arsenal { display: flex; align-items: center; }
.hud-medal { position: relative; width: 3em; height: 3em; margin: 0 0.75em; color: rgba(244, 235, 214, 0.75); opacity: 0; transform: translateX(1.2em);
  transition: opacity 0.18s, transform 0.18s, width 0.14s, height 0.14s; }
.hud-medal::before { content: ""; position: absolute; inset: 8%; transform: rotate(45deg); background: rgba(8, 11, 18, 0.72);
  border: 1px solid rgba(214, 180, 112, 0.45); }
.hud-medal svg { position: absolute; inset: 14%; width: 72%; height: 72%; overflow: visible; }
.hud-medal b { position: absolute; left: 50%; bottom: -0.75em; transform: translateX(-50%); min-width: 1.5em; font-weight: normal; font-size: 0.8em; text-align: center;
  color: var(--ivory); }
/* Carga de la definitiva de las armas que no se llevan. */
.hud-medal i { position: absolute; left: 50%; top: -0.35em; width: 0.42em; height: 0.42em; margin-left: -0.21em; transform: rotate(45deg); background: transparent; }
.hud-medal.charged i { background: #ffd98a; box-shadow: 0 0 0.5em #ffd98a; }
.hud-arsenal.open .hud-medal { opacity: 0.8; transform: none; }
.hud-medal.active, .hud-arsenal.open .hud-medal.active { order: 9; width: 4.9em; height: 4.9em; margin: 0 0.2em 0 0.9em; color: #fff3d6; opacity: 1; transform: none; }
.hud-medal.active::before { border: 2px solid rgba(230, 194, 122, 0.9); box-shadow: 0 0 0 1px rgba(5, 8, 14, 0.7), 0 0 0 4px rgba(8, 11, 18, 0.5); }
.hud-medal.active svg { filter: drop-shadow(0 0.06em 0.12em #05080e); }
.hud-medal.active b, .hud-medal.active i { display: none; }
.hud-medal.changed { animation: hud-changed 0.55s ease-out; }
@keyframes hud-changed { 0% { filter: brightness(2.6) drop-shadow(0 0 0.8em #ffe7b0); } 100% { filter: none; } }
.hud-weapon.ready .hud-medal.active::before { animation: hud-ready 1.7s ease-in-out infinite; }
@keyframes hud-ready { 50% { border-color: #fff1c9; box-shadow: 0 0 0 1px rgba(5, 8, 14, 0.7), 0 0 1.3em rgba(255, 214, 122, 0.85); } }
.hud-weapon-name { margin: 0 0.4em 0.75em 0; font-size: 1.05em; letter-spacing: 0.06em; opacity: 0; transition: opacity 0.5s; }
.hud-weapon-name.visible { opacity: 1; transition: opacity 0.1s; }
.hud-ultimate { position: relative; width: 11.5em; height: 0.62em; margin-top: 0.95em; background: rgba(8, 11, 18, 0.72);
  clip-path: polygon(0.62em 0, 100% 0, calc(100% - 0.62em) 100%, 0 100%); }
.hud-ultimate .hud-fill { inset: 1px 0; transform-origin: 100% 50%; background: linear-gradient(180deg, #d5fff8 0%, #4fd9d3 45%, #1b8f9e 100%); }
.hud-ultimate::after { content: ""; position: absolute; inset: 0; opacity: 0;
  background: linear-gradient(105deg, transparent 38%, rgba(255, 255, 255, 0.9) 50%, transparent 62%) 130% 0 / 240% 100% no-repeat; }
.hud-weapon.ready .hud-ultimate .hud-fill { background: linear-gradient(180deg, #fffbe9 0%, #ffd873 45%, #d99a2b 100%); }
.hud-weapon.ready .hud-ultimate::after { opacity: 1; animation: hud-sheen 2.3s ease-in-out infinite; }
@keyframes hud-sheen { 0%, 35% { background-position: 130% 0; } 85%, 100% { background-position: -60% 0; } }
.hud-ultimate-frame { filter: drop-shadow(0 0 1px #05080e) drop-shadow(0 0 0.25em rgba(127, 243, 228, calc(var(--flow, 0) * 0.9))); }
.hud-weapon.ready .hud-ultimate-frame { filter: drop-shadow(0 0 0.45em rgba(255, 205, 100, 0.85)); }
.hud-ultimate-hint { height: 1.5em; margin: 0.35em 0.2em 0 0; font-size: 0.86em; opacity: 0; transition: opacity 0.3s; }
.hud-weapon.ready .hud-ultimate-hint { opacity: 1; }
.hud-spells { display: flex; gap: 0.95em; margin: 0 0.2em 0.7em 0; }
.hud-spells[hidden] { display: none; }
.hud-spell { position: relative; width: 2.35em; height: 2.35em; background: rgba(8, 11, 18, 0.72); border: 1px solid rgba(214, 180, 112, 0.45); }
.hud-spell svg { position: absolute; inset: 14%; width: 72%; height: 72%; }
.hud-spell .cooldown { position: absolute; inset: 0; transform-origin: 50% 0; background: rgba(5, 8, 14, 0.78); }
.hud-spell b { position: absolute; left: 50%; bottom: -1.45em; transform: translateX(-50%); font-weight: normal; font-size: 0.74em; white-space: nowrap;
  color: var(--muted); }
.hud-spells { padding-bottom: 1em; }
.hud-spell.projectile { color: #b9ccff; } .hud-spell.fire { color: #ff9a4d; } .hud-spell.electricity { color: #d3c2ff; } .hud-spell.heal { color: #8df0a4; }
`;

const SPELL_ACTIONS: readonly [SpellType, GameAction][] = [
  ["projectile", "lightAttack"],
  ["fire", "heavyAttack"],
  ["electricity", "electricity"],
  ["heal", "heal"],
];

/** Segundos que se muestran las demás armas y el nombre tras un cambio. */
const ARSENAL_SECONDS = 2.2;

interface SpellSlot {
  spell: SpellType;
  action: GameAction;
  cooldown: HTMLElement;
  key: HTMLElement;
  ratio: number;
}

/** Arma equipada, su definitiva y, con la varita, los hechizos. Las otras armas solo salen al cambiar. */
export class WeaponPanel {
  private readonly root: HTMLElement;
  private readonly arsenal: HTMLElement;
  private readonly medals = new Map<WeaponType, { element: HTMLElement; key: HTMLElement }>();
  private readonly name: HTMLElement;
  private readonly charge: Gauge;
  private readonly frame: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly spellRow: HTMLElement;
  private readonly spells: SpellSlot[];
  private shown: WeaponType | null = null;
  private arsenalTime = 0;
  private flow = -1;

  constructor(parent: HTMLElement) {
    addStyles(STYLES);
    this.root = createElement("hud-weapon", parent);
    this.spellRow = createElement("hud-spells", this.root);
    this.spells = SPELL_ACTIONS.map(([spell, action]) => {
      const slot = createElement(`hud-spell ${spell}`, this.spellRow);
      slot.title = SPELLS[spell].name;
      createIcon("", SPELL_ICONS[spell], slot);
      const cooldown = createElement("cooldown", slot);
      return { spell, action, cooldown, key: createElement("", slot, "", "b"), ratio: -1 };
    });
    this.name = createElement("hud-weapon-name", this.root);
    this.arsenal = createElement("hud-arsenal", this.root);
    for (const type of WEAPON_ORDER) {
      const element = createIcon("hud-medal", WEAPON_ICONS[type], this.arsenal);
      element.append(document.createElement("i"));
      this.medals.set(type, { element, key: createElement("", element, "", "b") });
    }
    this.frame = createElement("hud-ultimate-frame", this.root);
    this.charge = new Gauge(createElement("hud-ultimate", this.frame), "charge");
    this.hint = createElement("hud-ultimate-hint", this.root);
  }

  public update(dt: number, combat: PlayerCombat, input: InputManager): void {
    const { active } = combat.weapons;
    if (active.type !== this.shown) this.showWeapon(active.type, active.name);
    this.arsenalTime -= dt;
    this.arsenal.classList.toggle("open", this.arsenalTime > 0);
    this.name.classList.toggle("visible", this.arsenalTime > 0);

    const { ultimate, rhythm } = combat;
    this.charge.set(ultimate.current / ultimate.max);
    this.root.classList.toggle("ready", ultimate.isReady);
    if (rhythm.level !== this.flow) {
      this.flow = rhythm.level;
      this.frame.style.setProperty("--flow", String(this.flow));
    }
    if (ultimate.isReady) setText(this.hint, `${input.getHint("ultimate")} · ${active.ultimateName}`);
    if (this.arsenalTime > 0) this.updateMedals(combat, input);

    this.spellRow.hidden = active.type !== "wand";
    if (active.type === "wand") this.updateSpells(combat, input);
  }

  /** Muestra las tres armas un momento; también al empezar una partida. */
  public openArsenal(): void {
    this.arsenalTime = ARSENAL_SECONDS;
  }

  private showWeapon(type: WeaponType, name: string): void {
    const isFirst = this.shown === null;
    this.shown = type;
    setText(this.name, name);
    for (const [other, { element }] of this.medals) element.classList.toggle("active", other === type);
    const medal = this.medals.get(type);
    if (medal && !isFirst) restart(medal.element, "changed");
    this.openArsenal();
  }

  private updateMedals({ ultimates }: PlayerCombat, input: InputManager): void {
    const isGamepad = input.lastDevice === "gamepad";
    for (const [type, { element, key }] of this.medals) {
      // Con el mando se cambia hacia los lados, no con una tecla por arma.
      setText(key, isGamepad ? "" : input.getHint(type));
      element.classList.toggle("charged", ultimates[type].isReady);
    }
  }

  private updateSpells({ spells }: PlayerCombat, input: InputManager): void {
    for (const slot of this.spells) {
      setText(slot.key, input.getHint(slot.action));
      const ratio = Math.round(spells.getCooldownRatio(slot.spell) * 100) / 100;
      if (ratio === slot.ratio) continue;
      slot.ratio = ratio;
      slot.cooldown.style.transform = `scaleY(${ratio})`;
    }
  }
}
