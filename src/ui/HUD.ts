import type { Opponent } from "@/combat/Opponent";
import type { Boss } from "@/enemies/bosses/Boss";
import type { GameAction } from "@/input/GamepadInput";
import type { InputManager } from "@/input/InputManager";
import type { Player } from "@/player/Player";
import { BossBar } from "./hud/BossBar";
import { Gauge } from "./hud/Gauge";
import { PlayerBars, restart } from "./hud/PlayerBars";
import { PotionCounter } from "./hud/PotionCounter";
import { WeaponPanel } from "./hud/WeaponPanel";
import { EXPERIENCE_ICON } from "./icons";
import { addStyles, createElement, createIcon, createRule, setText } from "./theme";

const STYLES = `
/* El halo oscuro hace legible el texto sobre la arena, la nieve o el cielo. */
.hud { position: fixed; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.4s;
  text-shadow: 0 0 2px rgba(5, 8, 14, 0.95), 0 1px 3px rgba(5, 8, 14, 0.95), 0 0 9px rgba(5, 8, 14, 0.65); }
.hud.visible { opacity: 1; }
/* Explorando sin nada que vigilar, todo se atenúa. */
.hud.calm .hud-player { opacity: 0.38; }
.hud.calm .hud-weapon, .hud.calm .hud-potion { opacity: 0.6; }
.hud-experience { position: absolute; top: 1.8em; right: 2.2em; display: flex; align-items: center; gap: 0.4em; font-size: 1.05em; opacity: 0.75; transition: opacity 0.6s; }
.hud-experience .icon { width: 1.25em; height: 1.25em; color: var(--energy); }
.hud-experience .icon svg { display: block; }
.hud-experience.gained { animation: hud-gained 2.2s ease-out; }
@keyframes hud-gained { 0%, 60% { opacity: 1; } }
.hud-gain { position: absolute; right: 0; top: 1.5em; color: var(--energy); opacity: 0; }
.hud-experience.gained .hud-gain { animation: hud-gain 2.2s ease-out; }
@keyframes hud-gain { 0% { opacity: 0; transform: translateY(0.7em); } 15%, 65% { opacity: 1; transform: none; } 100% { opacity: 0; } }
.hud-enemy { position: absolute; bottom: 3.4em; left: 50%; transform: translateX(-50%); width: min(24em, 38vw); opacity: 0; transition: opacity 0.35s; }
.hud-enemy.visible { opacity: 1; }
.hud-enemy p { margin-bottom: 0.2em; letter-spacing: 0.04em; }
.hud-enemy .hud-bar { height: 0.58em; border-color: rgba(214, 180, 112, 0.35); }
.hud-enemy .now { background: linear-gradient(180deg, #d2574c, #9c2229 60%, #7a1820); }
.hud-prompt { position: absolute; bottom: 21%; width: 100%; font-size: 1.2em; text-align: center; }
.hud-prompt[hidden] { display: none; }
.hud-message { position: absolute; top: 23%; width: 100%; padding: 0 1em; text-align: center; font-size: 1.9em; letter-spacing: 0.03em; opacity: 0; transition: opacity 0.25s; }
.hud-message.visible { opacity: 1; transition: none; }
.hud-sector { position: absolute; top: 11%; left: 50%; transform: translateX(-50%); text-align: center; opacity: 0; transition: opacity 0.9s; }
.hud-sector.visible { opacity: 1; }
.hud-sector p { font-size: 2.3em; letter-spacing: 0.16em; margin-right: -0.16em; white-space: nowrap; color: #fff3d8; }
/* En ventanas estrechas no cabe abajo entre las pociones y el arma. */
@media (max-width: 760px) { .hud-enemy { top: 6.4em; bottom: auto; width: 78vw; } .hud-sector { top: 19%; } .hud-sector p { font-size: 1.6em; white-space: normal; } }
`;

export interface HudState {
  player: Player;
  experience: number;
  /** Enemigo común que se muestra abajo, o null. */
  enemy: Opponent | null;
  /** Tiene prioridad sobre `enemy`. */
  boss: Boss | null;
  isInCombat: boolean;
}

/** Segundos sin combate ni nada que recuperar antes de atenuarse. */
const CALM_SECONDS = 3.5;

/** Interfaz durante la partida. Cada pieza vive en ui/hud. */
export class HUD {
  private readonly root: HTMLElement;
  private readonly bars: PlayerBars;
  private readonly weapon: WeaponPanel;
  private readonly potions: PotionCounter;
  private readonly bossBar: BossBar;
  private readonly experience: HTMLElement;
  private readonly experienceTotal: HTMLElement;
  private readonly gain: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly promptKey: HTMLElement;
  private readonly promptText: HTMLElement;
  private readonly enemyPanel: HTMLElement;
  private readonly enemyName: HTMLElement;
  private readonly enemyHealth: Gauge;
  private readonly message: HTMLElement;
  private readonly sector: HTMLElement;
  private readonly sectorName: HTMLElement;
  private readonly input: InputManager;
  private messageTime = 0;
  private sectorTime = 0;
  private calmTime = 0;

  constructor(input: InputManager) {
    this.input = input;
    addStyles(STYLES);
    this.root = createElement("ui hud", document.body);
    this.bars = new PlayerBars(this.root);
    this.weapon = new WeaponPanel(this.root);
    this.potions = new PotionCounter(this.root);
    this.bossBar = new BossBar(this.root);

    this.experience = createElement("hud-experience", this.root);
    createIcon("icon", EXPERIENCE_ICON, this.experience);
    this.experienceTotal = createElement("", this.experience, "", "span");
    this.gain = createElement("hud-gain", this.experience, "", "span");

    this.enemyPanel = createElement("hud-enemy", this.root);
    this.enemyName = createElement("", this.enemyPanel, "", "p");
    this.enemyHealth = new Gauge(createElement("hud-bar", this.enemyPanel), "now");

    this.prompt = createElement("hud-prompt", this.root);
    this.promptKey = createElement("ui-key", this.prompt, "", "span");
    this.promptText = createElement("", this.prompt, "", "span");
    this.prompt.hidden = true;
    this.message = createElement("hud-message", this.root);
    this.sector = createElement("hud-sector", this.root);
    this.sectorName = createElement("", this.sector, "", "p");
    createRule(this.sector);
  }

  public setVisible(isVisible: boolean): void {
    this.root.classList.toggle("visible", isVisible);
  }

  public showMessage(text: string, color: string, seconds = 1): void {
    this.message.textContent = text;
    this.message.style.color = color;
    this.message.classList.add("visible");
    this.messageTime = seconds;
  }

  /** Título del lugar al que se acaba de llegar. */
  public showSector(name: string): void {
    setText(this.sectorName, name);
    this.sector.classList.add("visible");
    this.sectorTime = 3;
  }

  /** Lo que se puede hacer aquí, con su tecla; null lo oculta. */
  public setPrompt(action: GameAction | null, text = ""): void {
    this.prompt.hidden = action === null;
    if (!action) return;
    setText(this.promptKey, this.input.getHint(action));
    setText(this.promptText, text);
  }

  public showGain(experience: number): void {
    setText(this.gain, `+${experience}`);
    restart(this.experience, "gained");
  }

  /** Señala en su sitio por qué no se ha podido hacer algo. */
  public deny(resource: "stamina" | "potion"): void {
    if (resource === "stamina") this.bars.denyStamina();
    else this.potions.deny();
  }

  /** Quita los avisos pendientes y vuelve a presentar las armas. */
  public reset(): void {
    this.messageTime = 0;
    this.message.classList.remove("visible");
    this.setPrompt(null);
    this.weapon.openArsenal();
  }

  public update(dt: number, { player, experience, enemy, boss, isInCombat }: HudState): void {
    const { stats, combat } = player;
    this.bars.update(dt, stats);
    this.weapon.update(dt, combat, this.input);
    this.potions.update(combat, this.input);
    this.bossBar.update(dt, boss);
    setText(this.experienceTotal, String(experience));

    if (enemy) {
      this.enemyHealth.set(enemy.health.current / enemy.health.max);
      setText(this.enemyName, enemy.name);
    }
    this.enemyPanel.classList.toggle("visible", enemy !== null && !boss);

    const isResting = stats.health.current >= stats.health.max && stats.stamina.current >= stats.stamina.max;
    this.calmTime = isInCombat || !isResting ? 0 : this.calmTime + dt;
    this.root.classList.toggle("calm", this.calmTime > CALM_SECONDS);
    this.updateTimers(dt);
  }

  public dispose(): void {
    this.root.remove();
  }

  private updateTimers(dt: number): void {
    if (this.sectorTime > 0) {
      this.sectorTime -= dt;
      if (this.sectorTime <= 0) this.sector.classList.remove("visible");
    }
    if (this.messageTime > 0) {
      this.messageTime -= dt;
      if (this.messageTime <= 0) this.message.classList.remove("visible");
    }
  }
}
