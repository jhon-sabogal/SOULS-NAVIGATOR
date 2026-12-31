import { addStyles, createElement } from "./theme";

const SECONDS = 0.45;
const STYLES = `
.screen-fade { position: fixed; inset: 0; z-index: 50; background: #05070c; opacity: 0; pointer-events: none;
  transition: opacity ${SECONDS}s ease-in-out; }
.screen-fade.covered { opacity: 1; pointer-events: auto; }
`;

/** Fundido a negro breve para cambiar de escena sin que se vea el salto. */
export class ScreenFade {
  private readonly root: HTMLElement;

  constructor() {
    addStyles(STYLES);
    this.root = createElement("screen-fade", document.body);
  }

  public async cover(): Promise<void> {
    this.root.classList.add("covered");
    await wait();
  }

  public async reveal(): Promise<void> {
    this.root.classList.remove("covered");
    await wait();
  }

  public dispose(): void {
    this.root.remove();
  }
}

function wait(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, SECONDS * 1000);
  });
}
