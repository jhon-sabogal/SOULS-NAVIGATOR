import type { Boss } from "@/enemies/bosses/Boss";
import { addStyles, createElement, setText } from "../theme";
import { Gauge, PendingLoss } from "./Gauge";

const STYLES = `
.hud-boss { position: absolute; bottom: 2.9em; left: 50%; transform: translateX(-50%); width: min(50em, calc(100vw - 34em));
  min-width: min(20em, 60vw); opacity: 0; transition: opacity 0.9s; }
.hud-boss.visible { opacity: 1; }
.hud-boss-title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35em; font-size: 1.35em; letter-spacing: 0.07em; }
.hud-boss-phases { display: flex; gap: 0.6em; margin-right: 0.3em; }
.hud-boss-phases i { width: 0.55em; height: 0.55em; transform: rotate(45deg); border: 1px solid rgba(244, 235, 214, 0.7); background: rgba(8, 11, 18, 0.75);
  transition: background 0.4s, box-shadow 0.4s; }
.hud-boss-phases i.active { background: #d25cff; box-shadow: 0 0 0.6em #d25cff; }
.hud-boss-bar { position: relative; height: 0.95em; overflow: hidden; background: rgba(8, 11, 18, 0.8); border: 1px solid rgba(214, 180, 112, 0.6); }
.hud-boss .lost { background: #ffdca6; }
.hud-boss .now { background: linear-gradient(180deg, #d2574c, #9c2229 45%, #6d1420); }
.hud-boss.enraged .hud-boss-bar { border-color: #d25cff; box-shadow: 0 0 0.8em rgba(210, 92, 255, 0.55); }
.hud-boss.enraged .now { background: linear-gradient(180deg, #e65aa8, #a3267c 45%, #6a1560); }
/* La mitad: ahí cambia de fase. */
.hud-boss-half { position: absolute; left: 50%; top: 0; width: 2px; height: 100%; margin-left: -1px; background: rgba(244, 235, 214, 0.75); }
@media (max-width: 760px) { .hud-boss { top: 6.4em; bottom: auto; width: 86vw; } }
`;

/** Vida del jefe, su nombre y su fase, abajo en el centro. */
export class BossBar {
  private readonly root: HTMLElement;
  private readonly name: HTMLElement;
  private readonly phases: readonly HTMLElement[];
  private readonly now: Gauge;
  private readonly lost: Gauge;
  private readonly pending = new PendingLoss(0.35, 0.3);
  /** Se sigue mostrando mientras la barra se desvanece. */
  private boss: Boss | null = null;

  constructor(parent: HTMLElement) {
    addStyles(STYLES);
    this.root = createElement("hud-boss", parent);
    const title = createElement("hud-boss-title", this.root);
    this.name = createElement("", title, "", "span");
    const marks = createElement("hud-boss-phases", title, undefined, "span");
    this.phases = [1, 2].map(() => createElement("", marks, undefined, "i"));
    const bar = createElement("hud-boss-bar", this.root);
    this.lost = new Gauge(bar, "lost");
    this.now = new Gauge(bar, "now");
    createElement("hud-boss-half", bar);
  }

  public update(dt: number, boss: Boss | null): void {
    if (boss && boss !== this.boss) this.pending.reset(1);
    this.boss = boss ?? this.boss;
    this.root.classList.toggle("visible", boss !== null);
    if (!this.boss) return;
    const { name, health, phase } = this.boss;
    const ratio = health.current / health.max;
    this.now.set(ratio);
    this.lost.set(this.pending.update(dt, ratio));
    setText(this.name, name);
    this.root.classList.toggle("enraged", phase === 2);
    this.phases.forEach((mark, index) => mark.classList.toggle("active", index < phase));
  }
}
