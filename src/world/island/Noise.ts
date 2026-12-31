/** Valor pseudoaleatorio de 0 a 1 para una celda entera: siempre el mismo, para que la isla no cambie. */
export function hash2(x: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido suave de 0 a 1. */
export function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const top = hash2(ix, iz) * (1 - u) + hash2(ix + 1, iz) * u;
  const bottom = hash2(ix, iz + 1) * (1 - u) + hash2(ix + 1, iz + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Varias capas de ruido cada vez más finas, de 0 a 1. */
export function fbm(x: number, z: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * 2 ** i + i * 17.3, z * 2 ** i - i * 9.1) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
  }
  return sum / total;
}

/** Ruido con crestas afiladas, de 0 a 1: da aristas y grietas a las montañas. */
export function ridged(x: number, z: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    const n = noise2(x * 2 ** i + i * 31.7, z * 2 ** i + i * 11.9);
    sum += (1 - Math.abs(n * 2 - 1)) ** 2 * amplitude;
    total += amplitude;
    amplitude *= 0.5;
  }
  return sum / total;
}

/** 0 por debajo de `from`, 1 por encima de `to` y transición suave entre ambos. */
export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Generador de números aleatorios reproducible. */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
