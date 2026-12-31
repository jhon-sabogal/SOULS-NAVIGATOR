import { Color3, type StandardMaterial } from "@babylonjs/core";
import type { ArmorKit, Finish } from "@/characters/ArmorKit";
import type { Bone } from "@/characters/HumanoidRig";

/** Une las piezas acumuladas y las cuelga de un hueso. */
export type Attach = (bone: Bone, energy?: StandardMaterial) => void;

/** Oscuridad que se ve entre las piezas: la armadura está hueca. */
export const VOID = new Color3(0.045, 0.035, 0.07);

interface Ring {
  y: number;
  /** Radios a los lados y delante. */
  radius: readonly [number, number];
  /** Tramo que cubre, en grados: 0 es el frente y 90, la derecha. */
  from: number;
  to: number;
  count: number;
  height: number;
  thickness: number;
  color: Finish;
  /** Grados que se abre hacia abajo. */
  flare?: number;
  z?: number;
}

/** Lamas que rodean la cabeza o el cuerpo dejando un hueco: yelmos abiertos, cinturones y faldares. */
export function addRing(kit: ArmorKit, { y, radius, from, to, count, height, thickness, color, flare = 0, z = 0 }: Ring): ArmorKit {
  const step = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const angle = ((from + step * (i + 0.5)) * Math.PI) / 180;
    const width = 2.12 * Math.max(radius[0], radius[1]) * Math.sin((Math.abs(step) * Math.PI) / 360);
    kit.plate(
      [Math.sin(angle) * radius[0], y, z + Math.cos(angle) * radius[1]],
      [width * (1 + flare * 0.004), thickness],
      [width, thickness],
      height,
      color,
      [(-flare * Math.PI) / 180, angle, 0],
    );
  }
  return kit;
}
