import { Color3, type Color4 } from "@babylonjs/core";
import type { ArmorKit, Point } from "@/characters/ArmorKit";
import { skin } from "@/characters/Materials";
import type { Layer, SculptedShape } from "@/characters/Sculptor";
import { fbm, smoothstep } from "@/world/island/Noise";

/** Fracción de la altura que mide un centímetro de la cara. */
const CENTIMETER = 0.0069;

export const FLESH = new Color3(0.84, 0.62, 0.51);
const SHADOW = new Color3(0.58, 0.36, 0.3);
const BLUSH = new Color3(0.86, 0.48, 0.43);
const LIPS = new Color3(0.66, 0.2, 0.25);
const INK = new Color3(0.07, 0.05, 0.06);
const HAIR = new Color3(0.2, 0.115, 0.08);
const LIGHT_HAIR = new Color3(0.4, 0.25, 0.16);
const DARK_HAIR = new Color3(0.085, 0.05, 0.04);

/** Cara redonda de mejillas llenas, nariz corta, labios gruesos y una papada que la une al pecho. */
const FACE: SculptedShape = {
  squareness: 2.1,
  tone: skin(FLESH),
  sections: [
    [-11, 11.5, 7, -9.5],
    [-7, 11, 8.4, -9],
    [-3.6, 10.4, 10.2, -8.6],
    [-1, 9.8, 9.6, -8.4],
    [1.5, 9.9, 9.8, -8.6],
    [5, 10.4, 10.1, -9],
    [8.5, 10.1, 9.7, -9.4],
    [12, 9.2, 9.1, -9.6],
    [15.5, 8.4, 8.9, -9.4],
    [19, 7, 7.2, -8.2],
    [21.6, 4.6, 4.4, -5.6],
    [22.8, 0.1, -0.7, -0.9],
  ],
  brushes: [
    // Mejillas altas y llenas.
    { at: [5.4, 7.2], radius: [4.2, 3.8], push: [0.5, 0, 1.5] },
    { at: [2.6, 8], to: [4, 4.8], radius: 0.85, push: [0, 0, -0.6] },
    { at: [3.1, 11.5], radius: [2.7, 1.5], push: [0, 0, -1.15] },
    { at: [1, 13.6], to: [5.6, 13.9], radius: 1.4, push: [0, 0, 0.45] },
    // Nariz corta y redonda.
    { at: [0, 12], to: [0, 8.6], radius: [1.4, 1.4], push: [0, 0, 0.95] },
    { at: [0, 8.3], radius: [2.2, 1.7], push: [0, 0, 1.35] },
    { at: [1.35, 8], radius: [1.05, 0.95], push: [0.25, 0, 0.95] },
    // Labios gruesos con media sonrisa.
    { at: [0, 4.9], radius: [3.6, 2.4], push: [0, 0, 0.7] },
    { at: [0.5, 5.9], to: [2.2, 5.5], radius: 0.7, push: [0, 0, 0.55] },
    { at: [0, 4.2], to: [1.8, 4.5], radius: 0.95, push: [0, 0, 0.75] },
    { at: [0, 5.1], to: [2.8, 5.3], radius: 0.42, push: [0, 0, -0.5] },
    { at: [3.4, 5.7], radius: 0.8, push: [0, 0, -0.5] },
    // Mentón pequeño y, debajo, la papada.
    { at: [0, 2.9], radius: [2.4, 0.7], push: [0, 0, -0.4] },
    { at: [0, 1.3], radius: [2.8, 1.7], push: [0, 0, 1.15] },
    { at: [0, -0.9], to: [6.6, 0.8], radius: [2, 1.05], push: [0, 0, -1.2] },
    { at: [0, -3.8], to: [5, -3.2], radius: [5, 2.6], push: [0, 0, 1.4] },
    { at: [0, -7.2], to: [7, -6.4], radius: [2, 0.9], push: [0, 0, -0.8] },
    { at: [1.8, 10.2], to: [4.4, 10.3], radius: 0.5, push: [0, 0, 0.25] },
  ],
  stains: [
    { at: [5.4, 7.6], radius: [3.6, 2.8], color: BLUSH, strength: 0.75 },
    { at: [0, 8.4], radius: [1.9, 1.3], color: BLUSH, strength: 0.45 },
    { at: [0, 1.4], radius: [2.6, 1.5], color: BLUSH, strength: 0.3 },
    { at: [0, -0.9], to: [6.6, 0.8], radius: [2, 0.8], color: SHADOW, strength: 0.6 },
    { at: [0, -7.2], to: [7, -6.4], radius: [2, 0.7], color: SHADOW, strength: 0.5 },
    { at: [2.6, 8], to: [4, 4.8], radius: 0.6, color: SHADOW, strength: 0.35 },
    { at: [3.2, 12.2], radius: [2.9, 1.5], color: new Color3(0.42, 0.2, 0.26), strength: 0.8 },
    { at: [0.8, 7.55], radius: [0.6, 0.4], color: SHADOW.scale(0.45), strength: 0.9 },
    { at: [0.4, 5.75], to: [2.4, 5.4], radius: 0.62, color: LIPS, hardness: 0.7 },
    { at: [0, 4.35], to: [1.9, 4.75], radius: 0.8, color: LIPS, hardness: 0.7 },
    { at: [0, 5.1], to: [3, 5.35], radius: 0.24, color: LIPS.scale(0.35), hardness: 0.5 },
  ],
};

/** Mechones que salen de la raya y caen a los lados. */
const fallStrand = ([x, y, z]: Point): number => fbm(z * 1.05 + 50, (Math.abs(x) - y) * 0.09 + 40, 3);
/** Los de la melena bajan casi rectos, con algo de onda. */
const hangStrand = ([x, y, z]: Point): number => fbm(Math.atan2(z + 5, x) * 9 + Math.sin(y * 0.22) * 0.7 + 60, y * 0.045 + 40, 3);

const getHairColor = (_: Point, strand: number): Color3 =>
  strand > 0.5 ? Color3.Lerp(HAIR, LIGHT_HAIR, smoothstep(0.5, 0.72, strand)) : Color3.Lerp(HAIR, DARK_HAIR, smoothstep(0.5, 0.32, strand));

/** Raya en medio: despeja la frente y tapa las sienes. */
const SCALP: Layer = {
  relief: 0.9,
  getStrand: fallStrand,
  getColor: getHairColor,
  getThickness([x, y, z]) {
    const side = Math.abs(x);
    const line = 18.4 - 1.6 * smoothstep(1, 5, side) - 13 * smoothstep(5.6, 8.6, side);
    const part = 1 - 0.75 * smoothstep(0.9, 0.1, side) * smoothstep(-6, 2, z);
    return Math.min(1.7 * part, (y - (z > -1 ? line : -6)) * 0.8);
  },
};

const MANE: SculptedShape = {
  squareness: 2.2,
  tone: HAIR,
  detail: { rows: 44, front: 24, back: 30 },
  sections: [
    [-42, 3, -6, -12],
    [-38, 10, -5, -16],
    [-28, 16, -4, -18],
    [-16, 17.6, -2.5, -17.5],
    [-6, 15.6, 0.5, -15.5],
    [3, 13.4, 3, -14],
    [11, 12.4, 4, -13.6],
    [17, 11, 4, -12.6],
    [21, 8.4, 3.4, -10],
    [24, 4.6, 1.6, -6.4],
    [25.2, 0.1, -1.9, -2.1],
  ],
};

/** Mechón ancho que cae por delante del hombro. */
const LOCK: SculptedShape = {
  squareness: 2,
  tone: HAIR,
  detail: { rows: 34, front: 12, back: 10 },
  sections: [[-31, 0.3, 0.3, -0.3], [-26, 2.4, 1.5, -1.6], [-16, 4, 2.4, -2.6], [-6, 3.9, 2.6, -2.8], [4, 3.1, 2.4, -2.8], [12, 2.3, 1.8, -2.4], [17, 0.4, 0.3, -0.3]],
};

const strands = (relief: number, getStrand: (at: Point) => number): Layer => ({ relief, getStrand, getColor: getHairColor, getThickness: () => 0.9 });

/** Cara ancha y segura bajo una corona rota, con la melena suelta sobre los hombros. */
export function buildColossalHead(kit: ArmorKit, gold: Color4): void {
  kit.scaled(CENTIMETER, [0, 0.012, 0.002], (head) => {
    const face = head.sculpt(FACE, SCALP);
    const on = (x: number, y: number, out: number, radius: number): readonly [number, number, number, number] => [...face.at(x, y, out), radius];
    head.sculpt(MANE, strands(1.5, hangStrand));
    for (const side of [-1, 1]) {
      const [ex, ey, ez] = face.at(side * 3.15, 11.4);
      head
        .scaled(1, [side * 12.4, -1, 3.6], (lock) => lock.sculpt(LOCK, strands(0.9, ([x, y]) => fbm(x * 0.9 + Math.sin(y * 0.3) * 0.5 + 30, y * 0.05 + 30, 3))))
        // Ojos grandes, con el párpado pintado y la línea alargada hacia la sien.
        .dome([ex, ey, ez - 0.25], [3.1, 1.75, 1.6], skin(new Color3(0.9, 0.87, 0.84)), [0, side * 0.25, 0])
        .dome([ex, ey + 0.05, ez + 0.36], [1.35, 1.35, 0.6], skin(new Color3(0.2, 0.12, 0.08)))
        .dome([ex, ey + 0.05, ez + 0.56], [0.65, 0.65, 0.32], skin(INK))
        .glow([[ex - side * 0.3, ey + 0.25, ez + 0.74], [ex + side * 0.15, ey + 0.25, ez + 0.74]], 0.14)
        .limb([on(side * 1.35, 11.3, 0.45, 0.14), on(side * 2.1, 12.05, 0.85, 0.26), on(side * 3.2, 12.3, 0.95, 0.32), on(side * 4.2, 12.05, 0.8, 0.28), on(side * 5, 11.75, 0.5, 0.2), on(side * 6.2, 12.6, 0.25, 0.05)], skin(INK), 8)
        .limb([on(side * 1.4, 11.15, 0.42, 0.07), on(side * 2.2, 10.65, 0.7, 0.13), on(side * 3.2, 10.45, 0.8, 0.15), on(side * 4.1, 10.7, 0.68, 0.13), on(side * 4.9, 11.4, 0.45, 0.08)], skin(FLESH.scale(0.72)), 7)
        // Cejas finas y muy arqueadas: mira por encima del hombro.
        .limb([on(side * 1.3, 13.6, 0.1, 0.26), on(side * 2.8, 14.5, 0.14, 0.32), on(side * 4.5, 14.9, 0.14, 0.26), on(side * 6.3, 13.8, 0.12, 0.07)], DARK_HAIR, 7)
        // Aretes de oro que asoman entre el pelo.
        .drum([side * 9.9, 3.6, 5.6], [2.6, 0.7], [2.6, 0.7], 0.6, gold, 10, [0, side * 0.5, 0]);
    }
    head
      // La raya de la boca, con media sonrisa de quien ya se sabe el final.
      .limb([on(-3, 5.35, 0.1, 0.07), on(-2, 5.12, 0.14, 0.13), on(-0.9, 5.08, 0.14, 0.15), on(0, 5, 0.14, 0.15), on(0.9, 5.08, 0.14, 0.15), on(2, 5.2, 0.14, 0.13), on(3.2, 5.8, 0.1, 0.07)], skin(LIPS.scale(0.3)), 5)
      .glow([on(-7, 15.8, 0.05, 0), on(-5.9, 14, 0.05, 0), on(-6.8, 11.4, 0.05, 0), on(-5.9, 9, 0.05, 0), on(-7, 6.4, 0.05, 0)].map(toPoint), 0.17)
      .glow([on(-5.9, 9, 0.05, 0), on(-4.6, 7.8, 0.05, 0)].map(toPoint), 0.13)
      .glow([on(5, -5, 0.05, 0), on(3.6, -3.4, 0.05, 0), on(4.8, -1.8, 0.05, 0)].map(toPoint), 0.18)
      // Corona: algunas puntas se han roto.
      .drum([0, 19.6, -2.6], [20.6, 21.6], [21.6, 22.6], 2.8, gold, 14, [-0.1, 0, 0]);
    for (const [angle, length] of [[0, 9.5], [38, 7], [-38, 3], [78, 6], [-78, 7.5], [140, 3], [-140, 6.5]]) {
      const [sin, cos] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
      const isBroken = length < 4;
      const y = 20.6 + cos * 1.1;
      head.limb([[sin * 10.4, y, -2.6 + cos * 10.9, 1.7], [sin * 11.6, y + length, -2.6 + cos * 12, isBroken ? 1 : 0.1]], gold, 5);
    }
  });
}

const toPoint = ([x, y, z]: readonly [number, number, number, number]): Point => [x, y, z];
