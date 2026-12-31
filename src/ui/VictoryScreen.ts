import type { InputManager } from "@/input/InputManager";
import { createMenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, createRule, setText } from "./theme";

const STYLES = `
.victory-screen { background: linear-gradient(0deg, rgba(6, 8, 14, 0.9) 0%, rgba(6, 8, 14, 0.62) 34%, rgba(6, 8, 14, 0) 66%); }
.victory-screen.open { transition: opacity 1.1s; }
.victory-center { position: absolute; left: 0; right: 0; bottom: 6vh; display: flex; flex-direction: column; align-items: center; text-align: center; }
.victory-boss { font-size: 1.35em; letter-spacing: 0.16em; color: var(--ivory); }
.victory-title { font-weight: normal; font-size: clamp(2.3rem, 9vh, 5.6rem); line-height: 1.15; letter-spacing: 0.16em; margin-right: -0.16em;
  color: transparent; -webkit-background-clip: text; background-clip: text;
  background-image: linear-gradient(180deg, #fffaf0 8%, #f7e2b0 45%, #c0924c 62%, #f3d9a0 88%);
  filter: drop-shadow(0 0 0.25em rgba(255, 205, 120, 0.35)); }
.victory-screen.open .victory-title { animation: victory-title 1.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
@keyframes victory-title { 0% { opacity: 0; letter-spacing: 0.34em; } 100% { opacity: 1; letter-spacing: 0.16em; } }
.victory-screen .ui-rule { width: min(34em, 80vw); margin: 0.5em 0 0.7em; }
.victory-rewards { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.2em 2.4em; margin-bottom: 1em; font-size: 1.15em; color: var(--gold-light); }
.victory-options { flex-direction: row; flex-wrap: wrap; justify-content: center; gap: 0 1.6em; }
.victory-options .ui-item.selected { transform: none; }
`;

export interface Victory {
  bossName: string;
  experience: number;
  /** Lo que se gana además de la experiencia. */
  rewards: readonly string[];
}

export interface VictoryScreenCallbacks {
  onContinue: () => void;
  onQuit: () => void;
}

/** Victoria sobre un jefe: ocupa solo la parte baja, para que se vea su cuerpo en la arena. */
export class VictoryScreen extends Screen {
  private readonly bossName: HTMLElement;
  private readonly rewards: HTMLElement;
  private readonly list: MenuList;
  private time = 0;

  constructor(callbacks: VictoryScreenCallbacks, play: (sound: MenuSound) => void) {
    super("victory-screen", STYLES);
    const center = createElement("victory-center", this.root);
    this.bossName = createElement("victory-boss", center, undefined, "p");
    createElement("victory-title", center, "ALMA LIBERADA", "h2");
    createRule(center);
    this.rewards = createElement("victory-rewards", center);
    const options = createElement("ui-list victory-options", center, undefined, "nav");
    const items = [
      createMenuItem(options, "Continuar", callbacks.onContinue),
      createMenuItem(options, "Volver al menú principal", callbacks.onQuit),
    ];
    // Van una al lado de la otra: también se eligen con izquierda y derecha.
    for (const item of items) item.onAdjust = () => this.list.select(1 - this.list.selected);
    this.list = new MenuList(items, play);
  }

  public show({ bossName, experience, rewards }: Victory): void {
    setText(this.bossName, bossName);
    this.rewards.replaceChildren();
    for (const reward of [`+${experience} de experiencia`, ...rewards]) {
      createElement("", this.rewards, reward, "span");
    }
    this.time = 0;
    this.list.select(0, true);
    this.open();
  }

  public update(input: InputManager, dt: number): void {
    this.time += dt;
    // Un instante de margen: quien venía atacando no debe cerrarla sin querer.
    if (this.time > 0.7) this.list.update(input);
  }
}
