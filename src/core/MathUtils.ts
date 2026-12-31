/** Factor de interpolación exponencial, independiente de los FPS. */
export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

export function randomBetween({ min, max }: { min: number; max: number }): number {
  return min + Math.random() * (max - min);
}

/** Interpola entre dos ángulos (radianes) por el camino más corto. */
export function lerpAngle(from: number, to: number, t: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}
