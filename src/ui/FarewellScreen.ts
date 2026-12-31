import { Screen } from "./Screen";
import { createElement, createRule, setText } from "./theme";

const STYLES = `
.farewell-screen { display: grid; place-content: center; text-align: center; background: #05070c; }
.farewell-screen.open { transition: opacity 0.6s; }
.farewell-screen .ui-rule { margin: 0.7em 0; }
`;

/** Lo que queda al salir si el navegador no permite que el juego cierre la pestaña. */
export class FarewellScreen extends Screen {
  private readonly message: HTMLElement;

  constructor(private readonly onReturn: () => void) {
    super("farewell-screen", STYLES);
    createElement("ui-heading", this.root, "Hasta la próxima travesía", "h2");
    createRule(this.root);
    this.message = createElement("", this.root, "", "p");
    createElement("ui-hints", this.root, "Pulsa cualquier tecla o haz clic para volver al menú", "p");
  }

  public show(hasSave: boolean): void {
    setText(this.message, `${hasSave ? "Tu partida está guardada: ya" : "Ya"} puedes cerrar esta pestaña.`);
    this.open();
    // Cualquier entrada vale, y aquí no hay opciones que elegir.
    setTimeout(() => {
      window.addEventListener("keydown", this.leave);
      window.addEventListener("pointerdown", this.leave);
    }, 400);
  }

  public update(): void {}

  private readonly leave = (): void => {
    window.removeEventListener("keydown", this.leave);
    window.removeEventListener("pointerdown", this.leave);
    this.onReturn();
  };
}
