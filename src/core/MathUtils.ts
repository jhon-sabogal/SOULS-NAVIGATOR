/** Factor de interpolación exponencial, independiente de los FPS. */
export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

/** Paso suave de 0 a 1: arranca y termina despacio. */
export function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function randomBetween({ min, max }: { min: number; max: number }): number {
  return min + Math.random() * (max - min);
}

/** Interpola entre dos ángulos (radianes) por el camino más corto. */
export function lerpAngle(from: number, to: number, t: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}
