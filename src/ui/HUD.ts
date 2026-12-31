import { GameConfig } from "@/core/GameConfig";
import type { Opponent } from "@/combat/Opponent";
import type { Boss } from "@/enemies/bosses/Boss";
import { SPELLS } from "@/magic/Spells";
import type { Player } from "@/player/Player";
import { WEAPON_ORDER } from "@/player/PlayerWeapons";
import type { ProgressionSystem } from "@/progression/ProgressionSystem";
import type { SpellType, WeaponType } from "@/types";

const STYLES = `
.hud { position: fixed; inset: 0; pointer-events: none; font-family: Georgia, serif; color: #f0e9d8; }
.hud-player { position: absolute; top: 24px; left: 24px; display: grid; gap: 6px; }
.hud-enemy { position: absolute; bottom: 40px; left: 50%; transform: translateX(-50%); width: min(520px, 70vw); }
.hud-enemy p { margin-bottom: 4px; font-size: 16px; text-shadow: 0 1px 3px #000; }
.hud-boss { position: absolute; bottom: 44px; left: 50%; transform: translateX(-50%); width: min(780px, 80vw);
  opacity: 0; transition: opacity 0.9s; }
.hud-boss.visible { opacity: 1; }
.hud-boss-title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;
  font-size: 21px; letter-spacing: 1px; text-shadow: 0 1px 4px #000; }
.hud-boss-phases { display: flex; gap: 9px; margin-right: 4px; }
.hud-boss-phases i { width: 11px; height: 11px; transform: rotate(45deg); border: 1px solid rgba(240, 233, 216, 0.7);
  background: rgba(10, 12, 16, 0.75); transition: background 0.4s, box-shadow 0.4s; }
.hud-boss-phases i.active { background: #d25cff; box-shadow: 0 0 9px #d25cff; }
.hud-boss-bar { position: relative; height: 17px; overflow: hidden; background: rgba(10, 12, 16, 0.8);
  border: 1px solid rgba(240, 233, 216, 0.5); }
.hud-boss-bar div { position: absolute; left: 0; top: 0; height: 100%; }
.hud-boss-lost { background: #d9b25f; }
.hud-boss-health { background: linear-gradient(#b83a3a, #7e2020); }
.hud-boss.enraged .hud-boss-bar { border-color: #d25cff; box-shadow: 0 0 12px rgba(210, 92, 255, 0.55); }
.hud-boss.enraged .hud-boss-health { background: linear-gradient(#c93a86, #7c1f6b); }
.hud-boss-bar .hud-boss-half { left: 50%; width: 2px; margin-left: -1px; background: rgba(240, 233, 216, 0.75); }
.hud-bar { height: 14px; background: rgba(10, 12, 16, 0.75); border: 1px solid rgba(240, 233, 216, 0.45); }
.hud-bar.thin { height: 8px; width: 200px; }
.hud-fill { height: 100%; width: 100%; }
.hud-health { background: #a83232; }
.hud-stamina { background: #4f9150; }
.hud-stamina.exhausted { background: #6d6d6d; }
.hud-ultimate { background: #a07c2c; }
.hud-ultimate.ready { background: #ffd35c; box-shadow: 0 0 10px #ffd35c; }
.hud-slots { display: flex; gap: 6px; margin-top: 4px; }
.hud-slot { position: relative; padding: 4px 8px; font-size: 13px; overflow: hidden; opacity: 0.6;
  background: rgba(10, 12, 16, 0.75); border: 1px solid rgba(240, 233, 216, 0.3); }
.hud-slot b { margin-right: 5px; color: #ffd98a; }
.hud-slot.active { opacity: 1; border-color: #ffd98a; }
.hud-cooldown { position: absolute; left: 0; bottom: 0; width: 100%; height: 0; background: rgba(120, 150, 200, 0.5); }
.hud-progress { position: absolute; right: 24px; bottom: 24px; text-align: right; font-size: 18px; text-shadow: 0 1px 3px #000; }
.hud-prompt { position: absolute; bottom: 22%; width: 100%; text-align: center; font-size: 19px; text-shadow: 0 1px 4px #000; }
.hud-message { position: absolute; top: 24%; width: 100%; text-align: center; font-size: 30px;
  text-shadow: 0 2px 6px #000; opacity: 0; transition: opacity 0.25s; }
.hud-message.visible { opacity: 1; transition: none; }
.hud-sector { position: absolute; top: 12%; width: 100%; text-align: center; font-size: 34px; letter-spacing: 3px;
  text-shadow: 0 2px 8px #000; opacity: 0; transition: opacity 0.8s; }
.hud-sector.visible { opacity: 1; }
`;

/** Longitud en píxeles de las barras sin mejoras. */
const BAR_WIDTH = 280;

const WEAPON_LABELS: Record<WeaponType, string> = {
  greatsword: "Espada",
  rapier: "Florete",
  wand: "Varita",
};

const SPELL_KEYS: readonly [SpellType, string][] = [
  ["projectile", "Clic izq."],
  ["fire", "Clic der."],
  ["electricity", "F"],
  ["heal", "C"],
];

interface SpellSlot {
  element: HTMLElement;
  cooldown: HTMLElement;
}

/** Barras, arma y hechizos del jugador, vida del enemigo y mensajes de combate. */
export class HUD {
  private readonly root = document.createElement("div");
  private readonly style = document.createElement("style");
  private readonly playerHealth: HTMLElement;
  private readonly playerStamina: HTMLElement;
  private readonly playerUltimate: HTMLElement;
  private readonly weaponSlots = new Map<WeaponType, HTMLElement>();
  private readonly spellRow: HTMLElement;
  private readonly spellSlots = new Map<SpellType, SpellSlot>();
  private readonly potionSlot: HTMLElement;
  private readonly potionCount = document.createElement("span");
  private readonly progress: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly enemyHealth: HTMLElement;
  private readonly enemyPanel: HTMLElement;
  private readonly message: HTMLElement;
  private readonly sector: HTMLElement;
  private readonly enemyName = document.createElement("p");
  private readonly bossPanel: HTMLElement;
  private readonly bossName = document.createElement("span");
  private readonly bossPhases = [document.createElement("i"), document.createElement("i")];
  private readonly bossHealth: HTMLElement;
  private readonly bossLost: HTMLElement;
  /** Se sigue mostrando mientras la barra se desvanece. */
  private boss: Boss | null = null;
  private bossLostRatio = 1;
  private messageTime = 0;
  private sectorTime = 0;

  constructor() {
    this.style.textContent = STYLES;
    document.head.append(this.style);

    this.root.className = "hud";
    const playerPanel = this.addElement(this.root, "hud-player");
    this.playerHealth = this.addBar(playerPanel, "hud-health");
    this.playerStamina = this.addBar(playerPanel, "hud-stamina");
    this.playerUltimate = this.addBar(playerPanel, "hud-ultimate", "hud-bar thin");

    const weaponRow = this.addElement(playerPanel, "hud-slots");
    WEAPON_ORDER.forEach((type, index) => {
      this.weaponSlots.set(type, this.addSlot(weaponRow, String(index + 1), WEAPON_LABELS[type]));
    });
    this.potionSlot = this.addSlot(weaponRow, "E", "Poción ×");
    this.potionSlot.append(this.potionCount);
    this.spellRow = this.addElement(playerPanel, "hud-slots");
    for (const [spell, key] of SPELL_KEYS) {
      const element = this.addSlot(this.spellRow, key, SPELLS[spell].name);
      this.spellSlots.set(spell, { element, cooldown: this.addElement(element, "hud-cooldown") });
    }

    this.enemyPanel = this.addElement(this.root, "hud-enemy");
    this.enemyPanel.append(this.enemyName);
    this.enemyHealth = this.addBar(this.enemyPanel, "hud-health");
    this.bossPanel = this.addElement(this.root, "hud-boss");
    const bossTitle = this.addElement(this.bossPanel, "hud-boss-title");
    const phases = document.createElement("span");
    phases.className = "hud-boss-phases";
    phases.append(...this.bossPhases);
    bossTitle.append(this.bossName, phases);
    const bossBar = this.addElement(this.bossPanel, "hud-boss-bar");
    this.bossLost = this.addElement(bossBar, "hud-boss-lost");
    this.bossHealth = this.addElement(bossBar, "hud-boss-health");
    // Marca de la mitad: ahí cambia de fase.
    this.addElement(bossBar, "hud-boss-half");
    this.progress = this.addElement(this.root, "hud-progress");
    this.prompt = this.addElement(this.root, "hud-prompt");
    this.message = this.addElement(this.root, "hud-message");
    this.sector = this.addElement(this.root, "hud-sector");
    document.body.append(this.root);
  }

  public showMessage(text: string, color: string, seconds = 1): void {
    this.message.textContent = text;
    this.message.style.color = color;
    this.message.classList.add("visible");
    this.messageTime = seconds;
  }

  /** Título del sector al que se acaba de llegar. */
  public showSector(name: string): void {
    this.sector.textContent = name;
    this.sector.classList.add("visible");
    this.sectorTime = 3;
  }

  /** Indica una acción disponible aquí, o la oculta si es null. */
  public setPrompt(text: string | null): void {
    this.setText(this.prompt, text ?? "");
  }

  /** `enemy` es el que se muestra abajo, o null si no hay ninguno combatiendo; el jefe tiene prioridad. */
  public update(
    dt: number,
    { stats, combat }: Player,
    { levels, experience }: ProgressionSystem,
    enemy: Opponent | null,
    boss: Boss | null,
  ): void {
    this.setFill(this.playerHealth, stats.health);
    this.setFill(this.playerStamina, stats.stamina);
    this.setBarLength(this.playerHealth, stats.health.max / GameConfig.player.maxHealth);
    this.setBarLength(this.playerStamina, stats.stamina.max / GameConfig.player.maxStamina);
    this.setText(this.progress, `Nivel ${levels.level} · Experiencia ${experience.current}`);
    this.setText(this.potionCount, String(combat.potions.remaining));
    this.potionSlot.classList.toggle("active", combat.potions.remaining > 0);
    this.playerStamina.classList.toggle("exhausted", stats.stamina.isExhausted);
    this.setFill(this.playerUltimate, combat.ultimate);
    this.playerUltimate.classList.toggle("ready", combat.ultimate.isReady);

    const activeType = combat.weapons.active.type;
    for (const [type, slot] of this.weaponSlots) {
      slot.classList.toggle("active", type === activeType);
    }
    this.spellRow.style.visibility = activeType === "wand" ? "visible" : "hidden";
    for (const [spell, { element, cooldown }] of this.spellSlots) {
      const ratio = combat.spells.getCooldownRatio(spell);
      element.classList.toggle("active", ratio <= 0);
      cooldown.style.height = `${ratio * 100}%`;
    }

    if (enemy) {
      this.setFill(this.enemyHealth, enemy.health);
      this.setText(this.enemyName, enemy.name);
    }
    this.enemyPanel.style.visibility = enemy && !boss ? "visible" : "hidden";
    this.updateBoss(dt, boss);

    if (this.sectorTime > 0) {
      this.sectorTime -= dt;
      if (this.sectorTime <= 0) this.sector.classList.remove("visible");
    }
    if (this.messageTime > 0) {
      this.messageTime -= dt;
      if (this.messageTime <= 0) this.message.classList.remove("visible");
    }
  }

  private updateBoss(dt: number, boss: Boss | null): void {
    if (boss && boss !== this.boss) this.bossLostRatio = 1;
    this.boss = boss ?? this.boss;
    this.bossPanel.classList.toggle("visible", boss !== null);
    if (!this.boss) return;
    const { name, health, phase } = this.boss;
    const ratio = health.current / health.max;
    // La vida recién perdida tarda un poco en vaciarse, para que se vea cuánto ha quitado el golpe.
    this.bossLostRatio = Math.max(ratio, this.bossLostRatio - dt * 0.12);
    this.setText(this.bossName, name);
    this.bossHealth.style.width = `${ratio * 100}%`;
    this.bossLost.style.width = `${this.bossLostRatio * 100}%`;
    this.bossPanel.classList.toggle("enraged", phase === 2);
    this.bossPhases.forEach((mark, index) => mark.classList.toggle("active", index < phase));
  }

  public dispose(): void {
    this.root.remove();
    this.style.remove();
  }

  private setFill(element: HTMLElement, stat: { current: number; max: number }): void {
    element.style.width = `${(stat.current / stat.max) * 100}%`;
  }

  /** Las barras se alargan al mejorar la estadística. */
  private setBarLength(fill: HTMLElement, ratio: number): void {
    if (fill.parentElement) fill.parentElement.style.width = `min(${BAR_WIDTH * ratio}px, 80vw)`;
  }

  private setText(element: HTMLElement, text: string): void {
    if (element.textContent !== text) element.textContent = text;
  }

  private addBar(parent: HTMLElement, fillClass: string, barClass = "hud-bar"): HTMLElement {
    return this.addElement(this.addElement(parent, barClass), `hud-fill ${fillClass}`);
  }

  private addSlot(parent: HTMLElement, key: string, label: string): HTMLElement {
    const slot = this.addElement(parent, "hud-slot");
    const keyElement = document.createElement("b");
    keyElement.textContent = key;
    slot.append(keyElement, label);
    return slot;
  }

  private addElement(parent: HTMLElement, className: string): HTMLElement {
    const element = document.createElement("div");
    element.className = className;
    parent.append(element);
    return element;
  }
}
