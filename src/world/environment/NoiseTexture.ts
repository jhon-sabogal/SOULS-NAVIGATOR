import { Constants, RawTexture, type Scene, Texture } from "@babylonjs/core";
import { hash2 } from "../island/Noise";

const SIZE = 256;

/** Ruido suave que se repite cada `period` celdas, para que la textura no tenga costuras. */
function tileableNoise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const x0 = ix % period;
  const x1 = (ix + 1) % period;
  const y0 = (iy % period) + seed;
  const y1 = ((iy + 1) % period) + seed;
  const top = hash2(x0, y0) * (1 - u) + hash2(x1, y0) * u;
  const bottom = hash2(x0, y1) * (1 - u) + hash2(x1, y1) * u;
  return top * (1 - v) + bottom * v;
}

function layers(u: number, v: number, period: number, octaves: number, seed: number, isRidged = false): number {
  let sum = 0;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    const scale = period * 2 ** i;
    const n = tileableNoise(u * scale, v * scale, scale, seed + i * 211);
    const weight = 0.5 ** i;
    sum += (isRidged ? 1 - Math.abs(n * 2 - 1) : n) * weight;
    total += weight;
  }
  return sum / total;
}

/**
 * Ruido repetible que comparten el cielo, el agua y las superficies: manchas grandes (R), detalle
 * medio (G), grietas (B) y grano fino (A).
 */
export function createNoiseTexture(scene: Scene): RawTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const index = (y * SIZE + x) * 4;
      data[index] = layers(u, v, 4, 5, 1000) * 255;
      data[index + 1] = layers(u, v, 12, 4, 3000) * 255;
      data[index + 2] = layers(u, v, 6, 3, 5000, true) ** 3 * 255;
      data[index + 3] = layers(u, v, 48, 2, 7000) * 255;
    }
  }
  const texture = new RawTexture(
    data,
    SIZE,
    SIZE,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  texture.name = "noiseTexture";
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}
