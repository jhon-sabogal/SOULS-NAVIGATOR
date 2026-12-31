import type { InputManager } from "@/input/InputManager";
import { createMenuItem, MenuList, type MenuSound } from "./MenuList";
import { Screen } from "./Screen";
import { createElement, setText } from "./theme";

const STYLES = `
.death-screen { background:
  radial-gradient(ellipse at 50% 46%, rgba(4, 3, 6, 0.42) 0%, rgba(4, 3, 6, 0.8) 62%, rgba(3, 2, 4, 0.96) 100%);
  transition: opacity 0.4s, visibility 0s 0.4s; }
.death-screen.open { transition: opacity 2.4s ease-in 0.35s; }
.death-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; padding: 0 1em 6vh; }
.death-title { font-weight: normal; font-size: clamp(2.6rem, 10.5vh, 6.6rem); line-height: 1.1; letter-spacing: 0.2em; margin-right: -0.2em;
  color: transparent; -webkit-background-clip: text; background-clip: text;
  background-image: linear-gradient(180deg, #e8b3a4 5%, #b8473c 48%, #6d1f1f 90%); }
.death-screen.open .death-title { animation: death-title 3.4s ease-out both; }
@keyframes death-title { 0%, 22% { opacity: 0; transform: scale(0.94); } 100% { opacity: 1; transform: scale(1); } }
.death-loss { min-height: 1.5em; margin: 0.6em 0 1.6em; font-size: 1.1em; color: var(--muted); transition: opacity 0.6s; }
.death-options { align-items: center; transition: opacity 0.6s; }
.death-options .ui-item { font-size: 1.35em; padding-right: 1.5em; }
.death-options .ui-item.selected { transform: none; }
.death-screen:not(.ready) .death-options, .death-screen:not(.ready) .death-loss { opacity: 0; }
.death-screen:not(.ready) .death-options { pointer-events: none; }
`;

/** Lo que tardan en salir las opciones; se puede adelantar con la tecla de aceptar. */
const READY_SECONDS = 2.4;

export interface DeathScreenCallbacks {
  onRetry: () => void;
  onQuit: () => void;
}

/** Derrota: la escena se apaga poco a poco y solo queda un mensaje breve. */
export class DeathScreen extends Screen {
  private readonly loss: HTMLElement;
  private readonly list: MenuList;
  private time = 0;

  constructor(callbacks: DeathScreenCallbacks, play: (sound: MenuSound) => void) {
    super("death-screen", STYLES);
    const center = createElement("death-center", this.root);
    createElement("death-title", center, "HAS CAÍDO", "h2");
    this.loss = createElement("death-loss", center, undefined, "p");
    const options = createElement("ui-list death-options", center, undefined, "nav");
    this.list = new MenuList(
      [
        createMenuItem(options, "Reintentar", callbacks.onRetry),
        createMenuItem(options, "Volver al menú principal", callbacks.onQuit),
      ],
      play,
    );
  }

  public show(lostExperience: number): void {
    setText(this.loss, lostExperience > 0 ? `${lostExperience} de experiencia te espera donde has caído` : "");
    this.time = 0;
    this.root.classList.remove("ready");
    this.list.select(0, true);
    this.open();
  }

  public update(input: InputManager, dt: number): void {
    this.time += dt;
    if (this.root.classList.contains("ready")) {
      this.list.update(input);
      return;
    }
    // El primer instante no cuenta: puede ser la última pulsación del combate.
    const isSkipping = this.time > 0.8 && input.wasActionPressed("confirm");
    if (isSkipping || this.time >= READY_SECONDS) this.root.classList.add("ready");
  }
}
