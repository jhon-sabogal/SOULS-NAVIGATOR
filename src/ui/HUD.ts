import type { HealthSystem } from "@/combat/HealthSystem";
import type { StaminaSystem } from "@/combat/StaminaSystem";

const STYLES = `
.hud { position: fixed; inset: 0; pointer-events: none; font-family: Georgia, serif; color: #f0e9d8; }
.hud-player { position: absolute; top: 24px; left: 24px; display: grid; gap: 6px; }
.hud-enemy { position: absolute; bottom: 40px; left: 50%; transform: translateX(-50%); width: min(520px, 70vw); }
.hud-enemy p { margin-bottom: 4px; font-size: 16px; text-shadow: 0 1px 3px #000; }
.hud-bar { height: 14px; background: rgba(10, 12, 16, 0.75); border: 1px solid rgba(240, 233, 216, 0.45); }
.hud-player .hud-bar { width: 280px; }
.hud-fill { height: 100%; width: 100%; }
.hud-health { background: #a83232; }
.hud-stamina { background: #4f9150; }
.hud-stamina.exhausted { background: #6d6d6d; }
.hud-message { position: absolute; top: 24%; width: 100%; text-align: center; font-size: 30px;
  text-shadow: 0 2px 6px #000; opacity: 0; transition: opacity 0.25s; }
.hud-message.visible { opacity: 1; transition: none; }
`;

/** Barras de vida y stamina del jugador, vida del enemigo y mensajes de combate. */
export class HUD {
  private readonly root = document.createElement("div");
  private readonly style = document.createElement("style");
  private readonly playerHealth: HTMLElement;
  private readonly playerStamina: HTMLElement;
  private readonly enemyHealth: HTMLElement;
  private readonly enemyPanel: HTMLElement;
  private readonly message: HTMLElement;
  private messageTime = 0;

  constructor() {
    this.style.textContent = STYLES;
    document.head.append(this.style);

    this.root.className = "hud";
    const playerPanel = this.addElement(this.root, "hud-player");
    this.playerHealth = this.addBar(playerPanel, "hud-health");
    this.playerStamina = this.addBar(playerPanel, "hud-stamina");
    this.enemyPanel = this.addElement(this.root, "hud-enemy");
    const enemyName = document.createElement("p");
    enemyName.textContent = "Enemigo de prueba";
    this.enemyPanel.append(enemyName);
    this.enemyHealth = this.addBar(this.enemyPanel, "hud-health");
    this.message = this.addElement(this.root, "hud-message");
    document.body.append(this.root);
  }

  public showMessage(text: string, color: string, seconds = 1): void {
    this.message.textContent = text;
    this.message.style.color = color;
    this.message.classList.add("visible");
    this.messageTime = seconds;
  }

  public update(
    dt: number,
    health: HealthSystem,
    stamina: StaminaSystem,
    /** null si no hay ningún enemigo combatiendo. */
    enemyHealth: HealthSystem | null,
  ): void {
    this.setFill(this.playerHealth, health);
    this.setFill(this.playerStamina, stamina);
    this.playerStamina.classList.toggle("exhausted", stamina.isExhausted);
    if (enemyHealth) this.setFill(this.enemyHealth, enemyHealth);
    this.enemyPanel.style.visibility = enemyHealth ? "visible" : "hidden";

    if (this.messageTime > 0) {
      this.messageTime -= dt;
      if (this.messageTime <= 0) this.message.classList.remove("visible");
    }
  }

  public dispose(): void {
    this.root.remove();
    this.style.remove();
  }

  private setFill(element: HTMLElement, stat: { current: number; max: number }): void {
    element.style.width = `${(stat.current / stat.max) * 100}%`;
  }

  private addBar(parent: HTMLElement, fillClass: string): HTMLElement {
    return this.addElement(this.addElement(parent, "hud-bar"), `hud-fill ${fillClass}`);
  }

  private addElement(parent: HTMLElement, className: string): HTMLElement {
    const element = document.createElement("div");
    element.className = className;
    parent.append(element);
    return element;
  }
}
