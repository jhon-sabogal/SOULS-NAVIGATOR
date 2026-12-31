import { GameConfig } from "@/core/GameConfig";
import type { PlayerStats } from "@/player/PlayerStats";
import { addStyles, createElement } from "../theme";
import { Gauge, PendingLoss } from "./Gauge";

const STYLES = `
.hud-player { position: absolute; top: 2em; left: 2.2em; display: grid; gap: 0.42em; transition: opacity 0.5s; }
.hud-bar { position: relative; background: rgba(8, 11, 18, 0.66); border: 1px solid rgba(214, 180, 112, 0.5);
  box-shadow: 0 0 0 1px rgba(5, 8, 14, 0.55), 0 0.1em 0.6em rgba(5, 8, 14, 0.4); }
.hud-fill { position: absolute; inset: 1px; transform-origin: 0 50%; }
/* Remate de metal gastado, como los herrajes de las ruinas. */
.hud-player .hud-bar::before { content: ""; position: absolute; z-index: 1; left: -0.42em; top: 50%; width: 0.72em; height: 0.72em;
  transform: translateY(-50%) rotate(45deg); background: linear-gradient(135deg, #f0d49a, #8a6735 60%, #5d4524); box-shadow: 0 0 0 1px rgba(5, 8, 14, 0.7); }
.hud-player .hud-bar::after { content: ""; position: absolute; right: -3px; top: -2px; bottom: -2px; width: 3px; background: linear-gradient(#e6c27a, #7a5a2d); }
.hud-health { height: 1.02em; }
.hud-health .now { background: linear-gradient(180deg, #ff6157 0%, #dc2430 40%, #a30f22 100%); }
.hud-health .lost { background: #ffdca6; }
.hud-health.low { animation: hud-low 1.1s ease-in-out infinite; }
@keyframes hud-low { 50% { box-shadow: 0 0 0 1px rgba(5, 8, 14, 0.55), 0 0 0.9em rgba(255, 60, 50, 0.85); } }
.hud-health.healed .now { animation: hud-healed 0.7s ease-out; }
@keyframes hud-healed { 0% { filter: brightness(1.9) saturate(0.7); } 100% { filter: none; } }
.hud-stamina { height: 0.66em; }
.hud-stamina .now { background: linear-gradient(180deg, #e0f27a 0%, #a5cc3f 45%, #71991f 100%); }
.hud-stamina.exhausted { border-color: #e59a3c; animation: hud-exhausted 0.5s ease-in-out infinite alternate; }
.hud-stamina.exhausted .now { background: repeating-linear-gradient(115deg, #8c8578 0 0.3em, #6a6459 0.3em 0.6em); }
@keyframes hud-exhausted { to { border-color: rgba(229, 154, 60, 0.35); } }
/* Hasta aquí hay que recuperar para volver a actuar. */
.hud-stamina s { position: absolute; top: -2px; bottom: -2px; width: 2px; background: #ffc46b; opacity: 0; }
.hud-stamina.exhausted s { opacity: 1; }
.hud-stamina.denied { animation: hud-denied 0.3s; }
@keyframes hud-denied { 25% { transform: translateX(-0.25em); } 60% { transform: translateX(0.2em); } }
`;

/** Longitud de las barras sin mejoras, en em. */
const HEALTH_WIDTH = 19;
const STAMINA_WIDTH = 16;
const LOW_HEALTH = 0.28;

/** Vida y stamina, arriba a la izquierda. */
export class PlayerBars {
  private readonly health: HTMLElement;
  private readonly stamina: HTMLElement;
  private readonly healthNow: Gauge;
  private readonly healthLost: Gauge;
  private readonly staminaNow: Gauge;
  private readonly pending = new PendingLoss(0.5, 0.75);
  private lastHealth = 1;
  private lengths = "";

  constructor(parent: HTMLElement) {
    addStyles(STYLES);
    const panel = createElement("hud-player", parent);
    this.health = createElement("hud-bar hud-health", panel);
    this.healthLost = new Gauge(this.health, "lost");
    this.healthNow = new Gauge(this.health, "now");
    this.stamina = createElement("hud-bar hud-stamina", panel);
    this.staminaNow = new Gauge(this.stamina, "now");
    const threshold = createElement("", this.stamina, undefined, "s");
    threshold.style.left = `${GameConfig.player.exhaustionRecoveryRatio * 100}%`;
  }

  public update(dt: number, { health, stamina }: PlayerStats): void {
    const ratio = health.current / health.max;
    this.healthNow.set(ratio);
    this.healthLost.set(this.pending.update(dt, ratio));
    this.health.classList.toggle("low", ratio > 0 && ratio <= LOW_HEALTH);
    if (ratio > this.lastHealth + 0.02) restart(this.health, "healed");
    this.lastHealth = ratio;

    this.staminaNow.set(stamina.current / stamina.max);
    this.stamina.classList.toggle("exhausted", stamina.isExhausted);
    this.updateLengths(health.max / GameConfig.player.maxHealth, stamina.max / GameConfig.player.maxStamina);
  }

  /** Se ha pedido algo que exige una stamina que no queda. */
  public denyStamina(): void {
    restart(this.stamina, "denied");
  }

  /** Las barras se alargan al mejorar el atributo. */
  private updateLengths(health: number, stamina: number): void {
    const lengths = `${health}/${stamina}`;
    if (lengths === this.lengths) return;
    this.lengths = lengths;
    this.health.style.width = `min(${HEALTH_WIDTH * health}em, 78vw)`;
    this.stamina.style.width = `min(${STAMINA_WIDTH * stamina}em, 74vw)`;
  }
}

/** Vuelve a lanzar una animación CSS aunque la anterior no haya acabado. */
export function restart(element: HTMLElement, className: string): void {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}
