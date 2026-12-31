import { Color3, type Color4 } from "@babylonjs/core";
import type { ArmorKit, Point } from "@/characters/ArmorKit";
import { skin } from "@/characters/Materials";
import type { Layer, SculptedShape } from "@/characters/Sculptor";
import { fbm, smoothstep } from "@/world/island/Noise";
import { addRing } from "./KnightParts";

type Metals = Record<"steel" | "dark" | "gold", Color4>;

/** Fracción de la altura que mide un centímetro de la cara: algo mayor de lo natural, para reconocerlo. */
const CENTIMETER = 0.0073;

const TONE = new Color3(0.86, 0.64, 0.52);
const SHADOW = new Color3(0.56, 0.35, 0.27);
const FLUSH = new Color3(0.87, 0.54, 0.43);
const STUBBLE = new Color3(0.69, 0.56, 0.49);
const LIPS = new Color3(0.68, 0.37, 0.31);
const BROW = new Color3(0.15, 0.11, 0.09);
const SILVER = new Color3(0.68, 0.67, 0.65);
const PALE = new Color3(0.93, 0.92, 0.88);
const CHARCOAL = new Color3(0.16, 0.155, 0.155);
const LINEN = new Color3(0.86, 0.84, 0.8);

/** Cara larga, frente alta con surcos, cejas rectas y pobladas y pliegues marcados junto a la boca. */
const FACE: SculptedShape = {
  squareness: 2.4,
  tone: skin(TONE),
  sections: [
    [-10, 6.3, 3.4, -7.6],
    [-4, 5.6, 3.4, -7.4],
    [-1.4, 5.3, 4.8, -7.2],
    [-0.2, 5, 7.6, -7.2],
    [1.2, 5.3, 8.9, -7.3],
    [3.2, 5.9, 9.2, -7.6],
    [6, 6.4, 9.1, -8.2],
    [9, 6.8, 9, -9],
    [12, 6.9, 8.9, -9.6],
    [15, 6.9, 9.1, -9.8],
    [18, 6.7, 8.6, -9.5],
    [20.5, 5.8, 6.9, -8.2],
    [22.3, 4, 4.2, -5.8],
    [23.3, 0.1, -0.6, -0.8],
  ],
  brushes: [
    // Arco de las cejas, bajo y casi recto, y cuencas hundidas.
    { at: [1, 13], to: [5, 13.1], radius: 1.4, push: [0, 0, 0.8] },
    { at: [2.7, 11.5], radius: [2.4, 1.35], push: [0, 0, -1.45] },
    { at: [0, 12.9], radius: [1.2, 1.2], push: [0, 0, -0.3] },
    // Nariz larga y recta, de punta ancha.
    { at: [0, 12.6], to: [0, 8.2], radius: [1.4, 1.4], push: [0, 0, 1.5] },
    { at: [0, 10.2], to: [0, 8.2], radius: [1.45, 1.4], push: [0, 0, 1] },
    { at: [0, 8.2], radius: [1.8, 1.25], push: [0, 0, 1.35] },
    { at: [1.3, 7.9], radius: [1, 0.9], push: [0.25, 0, 1.15] },
    { at: [0, 6.8], radius: [1.6, 0.65], push: [0, 0, -0.35] },
    // Pómulos, y el pliegue que baja de la nariz a la boca.
    { at: [4.5, 9.7], radius: [2.1, 1.5], push: [0.3, 0, 0.6] },
    { at: [3.4, 7.6], to: [4.3, 4.4], radius: 1.5, push: [0.1, 0, 0.6] },
    { at: [1.9, 8.1], to: [3.2, 5.2], radius: 0.8, push: [0, 0, -0.62] },
    { at: [3.3, 4.6], to: [3.5, 2.8], radius: 0.7, push: [0, 0, -0.35] },
    { at: [5.4, 6.4], radius: [1.3, 2], push: [-0.3, 0, -0.3] },
    // Boca ancha de labios finos, con una comisura algo levantada.
    { at: [0, 5.1], radius: [3.2, 1.9], push: [0, 0, 0.45] },
    { at: [0, 5.55], to: [2, 5.4], radius: 0.45, push: [0, 0, 0.16] },
    { at: [0, 4.5], to: [1.6, 4.65], radius: 0.6, push: [0, 0, 0.3] },
    { at: [0, 5.1], to: [2.7, 5.2], radius: 0.42, push: [0, 0, -0.34] },
    // Mentón ancho y mandíbula marcada.
    { at: [0, 3.4], radius: [2.1, 0.7], push: [0, 0, -0.45] },
    { at: [0.9, 1.5], radius: [2.1, 1.6], push: [0, 0, 0.75] },
    { at: [0, 1.4], radius: [0.55, 1], push: [0, 0, -0.3] },
    { at: [5, 2.8], radius: [1.7, 2.1], push: [0.55, 0, 0.3] },
    // Surcos de la frente, entrecejo y bolsas de los ojos.
    { at: [0, 15.3], to: [3.6, 15.6], radius: 0.45, push: [0, 0, -0.28] },
    { at: [0, 16.5], to: [3.8, 16.7], radius: 0.45, push: [0, 0, -0.28] },
    { at: [0, 17.7], to: [3, 17.8], radius: 0.42, push: [0, 0, -0.22] },
    { at: [0.7, 12.9], to: [0.9, 14.1], radius: 0.42, push: [0, 0, -0.32] },
    { at: [1.7, 10.2], to: [4, 10.3], radius: 0.55, push: [0, 0, 0.4] },
    { at: [1.6, 9.6], to: [4, 9.5], radius: 0.42, push: [0, 0, -0.26] },
    { at: [6.2, 15.6], radius: [1.3, 2], push: [-0.3, 0, -0.3] },
  ],
  stains: [
    { at: [4.3, 8.8], radius: [2.6, 2.3], color: FLUSH, strength: 0.6 },
    { at: [0, 8.4], radius: [1.9, 1.4], color: FLUSH, strength: 0.65 },
    { at: [0, 16.2], radius: [5, 2.6], color: FLUSH, strength: 0.4 },
    { at: [0, 1.6], to: [5, 3], radius: 2.3, color: STUBBLE, strength: 0.6 },
    { at: [0, 6.6], to: [2.2, 6.2], radius: 0.8, color: STUBBLE, strength: 0.6 },
    { at: [2.7, 11.6], radius: [2.4, 1.3], color: SHADOW, strength: 0.75 },
    { at: [1.9, 8.1], to: [3.3, 5], radius: 0.6, color: SHADOW, strength: 0.55 },
    { at: [3.3, 4.6], to: [3.5, 3], radius: 0.5, color: SHADOW, strength: 0.35 },
    { at: [0.75, 7.35], radius: [0.6, 0.4], color: new Color3(0.2, 0.09, 0.07), strength: 0.95 },
    { at: [0, 15.3], to: [3.6, 15.6], radius: 0.4, color: SHADOW, strength: 0.5 },
    { at: [0, 16.5], to: [3.8, 16.7], radius: 0.4, color: SHADOW, strength: 0.5 },
    { at: [0, 17.7], to: [3, 17.8], radius: 0.38, color: SHADOW, strength: 0.4 },
    { at: [1.7, 9.7], to: [4, 9.6], radius: 0.4, color: SHADOW, strength: 0.4 },
    { at: [0, 5.4], to: [1.9, 5.3], radius: 0.42, color: LIPS, hardness: 0.5 },
    { at: [0, 4.65], to: [1.6, 4.8], radius: 0.5, color: LIPS, hardness: 0.5 },
  ],
};

/** Pelo corto plateado, peinado hacia atrás con volumen; oscuro en la raíz y con entradas. */
const HAIR: Layer = {
  relief: 0.95,
  // Arriba, de la frente a la nuca; por los lados y detrás, corto y peinado hacia abajo.
  getStrand([x, y, z]) {
    const swept = fbm(x * 1.05 + 60, z * 0.15 + 40, 3);
    const short = fbm(Math.atan2(z + 2, x) * 13 + y * 0.32 + 20, y * 0.16 + 40, 3);
    return swept + (0.5 + (short - 0.5) * 0.55 - swept) * smoothstep(19.6, 16.6, y);
  },
  getThickness([x, y, z]) {
    const side = Math.abs(x);
    // La línea del pelo sube en las entradas y baja por la patilla hasta la oreja.
    const front = 18.7 + 0.7 * smoothstep(1.5, 4, side) - 0.5 * smoothstep(0.5, -2.5, x) - 8.6 * smoothstep(5, 6.8, side);
    const line = front + (1.6 - front) * smoothstep(-1.2, -3.4, z);
    const volume = 0.42 + 1.75 * smoothstep(16.5, 20.5, y) + 0.5 * smoothstep(-5, -9, z) * smoothstep(5, 9, y);
    return Math.min(volume, (y - line) * 0.8);
  },
  getColor([x, y, z], strand) {
    const top = smoothstep(16, 21, y);
    const light = Color3.Lerp(SILVER, PALE, smoothstep(0.48, 0.66, strand));
    // Más oscuro arriba, a su derecha y en la raíz de cada mechón.
    const dark = smoothstep(0.58, 0.4, strand) * (0.6 + 0.4 * top * smoothstep(-3, 4, x)) + 0.25 * smoothstep(3, -6, z);
    return Color3.Lerp(light, CHARCOAL, Math.min(0.88, dark));
  },
};

/** La cara va al descubierto: del yelmo solo quedan la gola, abierta como un cuello, y dos alas. */
export function buildSwiftHead(kit: ArmorKit, { steel, dark, gold }: Metals): void {
  kit.scaled(CENTIMETER, [0, 0.018, 0.004], (head) => {
    const face = head.sculpt(FACE, HAIR);
    const on = (x: number, y: number, out: number, radius: number): readonly [number, number, number, number] => [...face.at(x, y, out), radius];
    for (const side of [-1, 1]) {
      // Ojos entornados bajo el párpado, con el iris claro y una chispa de lo que lo mueve.
      const [ex, ey, ez] = face.at(side * 2.65, 11.4);
      head
        .dome([ex, ey, ez - 0.2], [2.7, 1.45, 1.5], skin(new Color3(0.86, 0.82, 0.78)), [0, side * 0.2, 0])
        .dome([ex, ey + 0.05, ez + 0.36], [1.1, 1.1, 0.6], skin(new Color3(0.26, 0.23, 0.18)))
        .dome([ex, ey + 0.05, ez + 0.56], [0.55, 0.55, 0.32], skin(new Color3(0.03, 0.03, 0.04)))
        .limb([on(side * 1.1, 11.25, 0.42, 0.14), on(side * 1.6, 11.8, 0.72, 0.26), on(side * 2.3, 12.1, 0.88, 0.32), on(side * 3.1, 12.1, 0.88, 0.32), on(side * 3.8, 11.8, 0.78, 0.26), on(side * 4.4, 11.3, 0.5, 0.12)], skin(TONE.scale(0.84)), 8)
        .limb([on(side * 1.2, 11.1, 0.42, 0.1), on(side * 1.9, 10.75, 0.72, 0.18), on(side * 2.7, 10.62, 0.82, 0.2), on(side * 3.5, 10.75, 0.72, 0.17), on(side * 4.3, 11.15, 0.5, 0.08)], skin(TONE.scale(0.92)), 8)
        // Cejas pobladas y casi rectas, pegadas al ojo.
        .limb([on(side * 0.95, 12.75, 0.08, 0.3), on(side * 1.6, 12.95, 0.14, 0.48), on(side * 2.5, 13.12, 0.18, 0.54), on(side * 3.4, 13.28, 0.2, 0.5), on(side * 4.3, 13.2, 0.2, 0.36), on(side * 5.3, 12.75, 0.18, 0.12)], BROW, 7)
        .glow([[ex - side * 0.25, ey + 0.2, ez + 0.72], [ex + side * 0.15, ey + 0.2, ez + 0.72]], 0.12)
        // Orejas grandes, algo separadas.
        .dome([side * 7.35, 10.2, -0.9], [1.5, 5.4, 3.2], skin(TONE.scale(0.97)), [0.15, side * 0.5, side * 0.12])
        .dome([side * 7.75, 10.4, -0.5], [0.9, 3.3, 1.8], skin(SHADOW), [0.15, side * 0.5, side * 0.12]);
    }
    head
      // La raya de la boca, con media sonrisa.
      .limb([on(-2.8, 5, 0.12, 0.1), on(-1.9, 5.02, 0.14, 0.16), on(-0.9, 5.05, 0.14, 0.17), on(0, 5.08, 0.14, 0.17), on(1, 5.1, 0.14, 0.17), on(2, 5.18, 0.14, 0.16), on(2.9, 5.45, 0.12, 0.09)], skin(new Color3(0.3, 0.13, 0.11)), 4)
      // Grietas: la piel es otra coraza, y debajo no queda nadie.
      .glow([on(5.9, 15.8, 0.05, 0), on(5, 14.6, 0.05, 0), on(5.6, 12.4, 0.05, 0), on(4.9, 10.6, 0.05, 0), on(5.5, 8.8, 0.05, 0)].map(toPoint), 0.13)
      .glow([on(4.9, 10.6, 0.05, 0), on(4.1, 9.7, 0.05, 0)].map(toPoint), 0.1)
      .glow([on(5, 1.4, 0.05, 0), on(4.2, 2.6, 0.05, 0), on(4.6, 4.2, 0.05, 0), on(4, 5.4, 0.05, 0)].map(toPoint), 0.13);
    // Camisa de lino abierta, con el cuello levantado.
    addRing(head, { y: -5.4, radius: [7.4, 6.4], from: 48, to: 312, count: 12, height: 5.4, thickness: 0.5, color: LINEN, flare: -10, z: -1.6 });
    for (const side of [-1, 1]) {
      head.plate([side * 4.1, -6.2, 3.5], [1.2, 0.5], [4.6, 0.5], 6.4, LINEN, [0.18, side * 0.62, side * 0.3]);
    }
  });

  addRing(kit, { y: -0.012, radius: [0.098, 0.1], from: 62, to: 298, count: 8, height: 0.056, thickness: 0.011, color: steel, flare: -16, z: -0.008 });
  addRing(kit, { y: 0.016, radius: [0.107, 0.109], from: 62, to: 298, count: 8, height: 0.013, thickness: 0.015, color: gold, flare: -16, z: -0.008 });
  addRing(kit, { y: -0.036, radius: [0.092, 0.092], from: 50, to: 310, count: 8, height: 0.022, thickness: 0.014, color: dark, z: -0.008 });
  kit
    // Ala izquierda entera y derecha partida.
    .limb([[-0.092, 0, -0.03, 0.014], [-0.14, 0.066, -0.066, 0.016], [-0.16, 0.176, -0.11, 0.002]], gold, 4)
    .limb([[-0.092, -0.008, -0.044, 0.013], [-0.134, 0.04, -0.086, 0.014], [-0.154, 0.116, -0.138, 0.002]], gold, 4)
    .limb([[-0.09, -0.018, -0.056, 0.012], [-0.124, 0.014, -0.1, 0.013], [-0.142, 0.056, -0.156, 0.002]], gold, 4)
    .limb([[0.092, 0, -0.03, 0.014], [0.136, 0.058, -0.06, 0.012]], gold, 4)
    .limb([[0.092, -0.01, -0.048, 0.013], [0.13, 0.022, -0.09, 0.008]], gold, 4);
}

const toPoint = ([x, y, z]: readonly [number, number, number, number]): Point => [x, y, z];
