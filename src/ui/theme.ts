/** Colores, letra y piezas comunes de toda la interfaz: piedra oscura, oro viejo y marfil. */
const THEME = `
:root {
  --ivory: #f4ebd6;
  --muted: rgba(244, 235, 214, 0.62);
  --gold: #e6c27a;
  --gold-light: #ffe7b0;
  --bronze: #97733f;
  --ink: rgba(8, 11, 18, 0.84);
  --energy: #7ff3e4;
  --danger: #e2574b;
  --ui-font: "Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", Georgia, serif;
}
.ui { font-family: var(--ui-font); font-size: clamp(13px, 1.95vh, 21px); line-height: 1.35; color: var(--ivory);
  user-select: none; }
.ui *, .ui { box-sizing: border-box; }
.ui-screen { position: fixed; inset: 0; opacity: 0; visibility: hidden; transition: opacity 0.25s, visibility 0s 0.25s; }
.ui-screen.open { opacity: 1; visibility: visible; transition: opacity 0.25s; }
.ui-heading { font-weight: normal; font-size: 1.75em; letter-spacing: 0.12em; color: var(--gold-light); }
.ui-rule { display: flex; align-items: center; gap: 0.7em; height: 1em; color: var(--bronze); }
.ui-rule::before, .ui-rule::after { content: ""; flex: 1; height: 1px; background: currentColor; opacity: 0.75; }
.ui-rule i { width: 0.42em; height: 0.42em; transform: rotate(45deg); background: var(--gold); }
.ui-list { display: flex; flex-direction: column; align-items: flex-start; }
.ui-item { position: relative; padding: 0.34em 0.4em 0.34em 1.5em; font: inherit; font-size: 1.25em; letter-spacing: 0.06em;
  text-align: left; color: var(--ivory); background: none; border: 0; cursor: pointer; opacity: 0.8;
  transition: color 0.16s, opacity 0.16s, transform 0.16s, text-shadow 0.16s; }
.ui-item::before { content: ""; position: absolute; left: 0.35em; top: 50%; width: 0.42em; height: 0.42em;
  background: var(--gold-light); transform: translateY(-50%) rotate(45deg) scale(0); transition: transform 0.16s; }
.ui-item.selected { color: var(--gold-light); opacity: 1; transform: translateX(0.25em); text-shadow: 0 0 0.9em rgba(255, 214, 138, 0.65); }
.ui-item.selected::before { transform: translateY(-50%) rotate(45deg) scale(1); box-shadow: 0 0 0.7em var(--gold); }
.ui-item.disabled { opacity: 0.32; cursor: default; }
.ui-item.disabled.selected { opacity: 0.5; color: var(--ivory); text-shadow: none; }
.ui-hints { font-size: 0.82em; letter-spacing: 0.04em; color: var(--muted); }
.ui-key { display: inline-block; min-width: 1.7em; padding: 0.06em 0.45em; margin-right: 0.3em; text-align: center; color: var(--ivory);
  background: rgba(8, 11, 18, 0.62); border: 1px solid rgba(230, 194, 122, 0.45); border-radius: 0.2em; }
.ui-panel { background: linear-gradient(180deg, rgba(14, 18, 28, 0.9), rgba(8, 10, 16, 0.94)); border: 1px solid rgba(151, 115, 63, 0.75);
  box-shadow: 0 0 0 4px rgba(8, 10, 16, 0.55), 0 1.4em 4em rgba(0, 0, 0, 0.5); }
@media (prefers-reduced-motion: reduce) { .ui *, .ui { transition-duration: 0.01s !important; animation-duration: 0.01s !important; } }
`;

const added = new Set<string>();

/** Añade una hoja de estilos una sola vez, junto con la común. */
export function addStyles(css: string): void {
  for (const text of [THEME, css]) {
    if (added.has(text)) continue;
    added.add(text);
    const style = document.createElement("style");
    style.textContent = text;
    document.head.append(style);
  }
}

/** Crea un elemento con su clase y, si se indican, su contenedor y su texto. */
export function createElement<K extends keyof HTMLElementTagNameMap = "div">(
  className: string,
  parent?: HTMLElement,
  text?: string,
  tag: K = "div" as K,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  parent?.append(element);
  return element;
}

/** Inserta un dibujo SVG de icons.ts. */
export function createIcon(className: string, svg: string, parent?: HTMLElement): HTMLElement {
  const element = createElement(className, parent, undefined, "span");
  element.innerHTML = svg;
  return element;
}

/** Línea con un rombo en el centro. */
export function createRule(parent: HTMLElement): HTMLElement {
  const rule = createElement("ui-rule", parent);
  rule.append(document.createElement("i"));
  return rule;
}

/** Cambia el texto solo si es distinto: escribir en el DOM en cada fotograma es caro. */
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}
