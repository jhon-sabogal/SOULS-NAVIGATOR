import { DynamicTexture, type Scene } from "@babylonjs/core";

/** Punto difuminado, para chispas, polvo y destellos. */
export const DOT_STOPS: readonly [number, number][] = [
  [0, 1],
  [0.35, 0.7],
  [1, 0],
];

/** Textura circular blanca; cada parada es [radio, opacidad] de 0 a 1. */
export function createRadialTexture(
  name: string,
  scene: Scene,
  stops: readonly [number, number][],
): DynamicTexture {
  const size = 128;
  const texture = new DynamicTexture(name, size, scene, false);
  texture.hasAlpha = true;
  const context = texture.getContext() as CanvasRenderingContext2D;
  const center = size / 2;
  const gradient = context.createRadialGradient(center, center, 0, center, center, center);
  for (const [offset, alpha] of stops) {
    gradient.addColorStop(offset, `rgba(255, 255, 255, ${alpha})`);
  }
  context.clearRect(0, 0, size, size);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  texture.update();
  return texture;
}
