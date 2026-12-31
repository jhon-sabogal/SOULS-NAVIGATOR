import type { InputManager } from "@/input/InputManager";
import type { PlayerCombat } from "@/player/PlayerCombat";
import { POTION_ICON } from "../icons";
import { addStyles, createElement, createIcon, setText } from "../theme";
import { restart } from "./PlayerBars";

const STYLES = `
.hud-potion { position: absolute; left: 2.2em; bottom: 2em; display: grid; grid-template-columns: auto auto; align-items: end; gap: 0 0.5em; transition: opacity 0.5s; }
.hud-potion-flask { width: 3.3em; height: 3.3em; filter: drop-shadow(0 0.08em 0.2em #05080e); }
.hud-potion-flask svg { display: block; overflow: visible; }
.hud-potion .potion-liquid { fill: #ff8a2a; transform-origin: 50% 92%; transition: transform 0.35s ease-in, fill 0.3s; }
.hud-potion-count { font-size: 1.95em; line-height: 1.05; }
.hud-potion-key { grid-column: 1; margin-top: 0.4em; font-size: 0.82em; text-align: center; color: var(--muted); }
.hud-potion.used .hud-potion-flask { animation: hud-potion-used 0.75s ease-in-out; }
.hud-potion.used .hud-potion-count { animation: hud-potion-count 0.5s ease-out; }
@keyframes hud-potion-used { 25% { transform: rotate(-38deg) translateY(-0.25em); } 60% { transform: rotate(-46deg) translateY(-0.3em); } }
@keyframes hud-potion-count { 0% { transform: scale(1.5); color: #ffb56b; } 100% { transform: none; } }
.hud-potion.empty .hud-potion-flask { opacity: 0.45; filter: grayscale(1); }
.hud-potion.empty .hud-potion-count { color: var(--danger); }
.hud-potion.denied { animation: hud-denied 0.3s; }
`;

/** Pociones que quedan, abajo a la izquierda. Siempre visible. */
export class PotionCounter {
  private readonly root: HTMLElement;
  private readonly liquid: SVGElement | null;
  private readonly count: HTMLElement;
  private readonly key: HTMLElement;
  private shown = -1;
  private level = -1;

  constructor(parent: HTMLElement) {
    addStyles(STYLES);
    this.root = createElement("hud-potion", parent);
    const flask = createIcon("hud-potion-flask", POTION_ICON, this.root);
    this.liquid = flask.querySelector(".potion-liquid");
    this.count = createElement("hud-potion-count", this.root, "", "span");
    this.key = createElement("hud-potion-key", this.root, "", "span");
  }

  public update({ potions, attack }: PlayerCombat, input: InputManager): void {
    setText(this.key, input.getHint("potion"));
    // Baja en cuanto empieza a beber; si lo interrumpen antes del trago, la poción no se ha gastado.
    const isDrinking = attack.current?.usesPotion === true && attack.phase === "windup";
    const remaining = potions.remaining - Number(isDrinking && potions.remaining > 0);
    if (remaining === this.shown && potions.max === this.level) return;
    if (remaining < this.shown) restart(this.root, "used");
    this.shown = remaining;
    this.level = potions.max;
    setText(this.count, String(remaining));
    this.root.classList.toggle("empty", remaining === 0);
    if (this.liquid) this.liquid.style.transform = `scaleY(${potions.max > 0 ? remaining / potions.max : 0})`;
  }

  /** Se ha intentado beber sin que quedaran. */
  public deny(): void {
    restart(this.root, "denied");
  }
}
