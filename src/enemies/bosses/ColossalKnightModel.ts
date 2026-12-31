import { Color3, type StandardMaterial } from "@babylonjs/core";
import type { ArmorKit } from "@/characters/ArmorKit";
import { metal, skin } from "@/characters/Materials";
import type { Layer, SculptedShape } from "@/characters/Sculptor";
import { smoothstep } from "@/world/island/Noise";
import { buildColossalHead, FLESH } from "./ColossalKnightHead";
import { addRing, type Attach, VOID } from "./KnightParts";

const SKIN = skin(FLESH);
const FOLD = skin(FLESH.scale(0.84));
const IRON = metal(0.42, 0.4, 0.44, 0.7);
const DARK = metal(0.25, 0.24, 0.29, 0.55);
const GOLD = metal(0.66, 0.49, 0.24, 0.8);
const CLOTH = new Color3(0.38, 0.12, 0.18);
const LEATHER = new Color3(0.24, 0.15, 0.11);

/** Pecho, vientre y costados en un solo volumen, en centésimas de su altura: el vientre manda y cuelga. */
const TRUNK: SculptedShape = {
  squareness: 2.1,
  tone: CLOTH,
  sections: [
    [-14, 13, 11, -11],
    [-11.5, 20, 21, -14.5],
    [-8, 24, 27.5, -16.5],
    [-3.5, 26, 30.5, -17.5],
    [1.5, 26.2, 30.5, -17.5],
    [6, 25, 27, -17],
    [10, 23.4, 22.5, -16.5],
    [15, 23, 20, -16],
    [20, 21.6, 17, -15],
    [25, 18, 12.5, -12.5],
    [29, 12, 9, -10],
    [33, 8.4, 7.4, -8.4],
  ],
  brushes: [
    // El pecho descansa sobre el vientre, y este, partido por la cintura, cae sobre el cinturón.
    { at: [6, 14.5], radius: [15, 7.5], push: [0.8, -0.6, 4.4] },
    { at: [0, 8.6], to: [19, 9.6], radius: [4, 2.6], push: [0, 0, -2.6] },
    { at: [0, 0], radius: [19, 9], push: [0, 0, 2.4] },
    { at: [21.5, 4.6], radius: [5, 1.8], push: [-1.2, 0, -0.8] },
    { at: [22, 9.4], radius: [5, 1.8], push: [-1.2, 0, -0.8] },
    { at: [0, -2], radius: [2, 1.8], push: [0, 0, -1.3] },
    // Pliegues de la tela, que tira hacia los lados.
    { at: [6, 3.4], to: [21, 6.6], radius: 1.1, push: [0, 0, -0.7] },
    { at: [8, -4.4], to: [22, -1], radius: 1.1, push: [0, 0, -0.6] },
    { at: [7, -0.6], to: [20, 2.6], radius: 0.9, push: [0, 0, 0.5] },
  ],
  stains: [
    { at: [0, 32], radius: [18, 7], color: FLESH, hardness: 0.8 },
    { at: [0, 8.6], to: [19, 9.6], radius: [4, 2], color: CLOTH.scale(0.55), strength: 0.8 },
    { at: [6, 3.4], to: [21, 6.6], radius: 0.9, color: CLOTH.scale(0.6), strength: 0.55 },
    { at: [8, -4.4], to: [22, -1], radius: 0.9, color: CLOTH.scale(0.6), strength: 0.55 },
    { at: [0, 8], to: [0, -9], radius: 1.5, color: new Color3(0.52, 0.38, 0.19), hardness: 0.8 },
  ],
};

/** Medio peto que solo alcanza a cubrir el pecho; el lado izquierdo está reventado. */
const BREASTPLATE: Layer = {
  relief: 0.25,
  getThickness: (at) => getPlateEdge(at),
  getColor: (at, strand) => (getPlateEdge(at) < 1.2 ? GOLD : strand > 0.62 ? DARK : IRON),
};

function getPlateEdge([x, y, z]: readonly [number, number, number]): number {
  const bite = Math.hypot((x + 16.5) / 6.4, (y - 22.5) / 5) + 0.16 * Math.sin(x * 1.9 + y * 2.7);
  const top = 27.2 - 2.6 * smoothstep(9, 0, Math.abs(x)) * smoothstep(0, 6, z);
  const bottom = 11.4 + 1.6 * smoothstep(4, 15, Math.abs(x));
  return Math.min(1.7, (top - y) * 0.9, (y - bottom) * 0.9, z > 0 ? (bite - 1) * 5 : 2);
}

/** Lamas de la espalda, montadas unas sobre otras. */
const BACKPLATES: Layer = {
  getThickness: ([x, y, z]) => Math.min(1.1 + 0.8 * (((y + 20) / 4.6) % 1), (4 - z) * 0.5, (11.5 - y) * 0.8, (y + 5) * 0.8, 30 - Math.abs(x)),
  getColor: ([, y]) => (((y + 20) / 4.6) % 1 > 0.86 ? GOLD : Math.floor((y + 20) / 4.6) % 2 ? DARK : IRON),
};

/** Cinturón ancho que sostiene el vientre por debajo. */
const BELT: Layer = {
  getThickness: ([, y, z]) => Math.min(1.5, (1.9 - Math.abs(y + 8.6 + 0.9 * smoothstep(0, 20, z))) * 1.6),
  getColor: () => LEATHER,
};

/**
 * Mole coronada: un cuerpo enorme y blando que ninguna armadura abarca del todo, de porte seguro. Lleva la
 * que tiene como puede: medio peto, faldar de lamas bajo el vientre, brazos al aire y lanzas viejas clavadas
 * en la espalda.
 */
export function buildColossalKnight(kit: ArmorKit, attach: Attach, edge: StandardMaterial): void {
  const rust = metal(0.44, 0.3, 0.24, 0.2);
  const wood = new Color3(0.4, 0.29, 0.2);
  const skirt = CLOTH.scale(0.82);

  // Caderas anchas, con el faldar por debajo del vientre.
  kit
    .loft([[-0.13, 0.36, 0.3, 0.004], [-0.09, 0.45, 0.37, 0], [-0.03, 0.47, 0.385, 0], [0.03, 0.45, 0.36, 0.004], [0.08, 0.4, 0.31, 0.008]], skirt, { sides: 24, isSmooth: true })
    .plate([0, -0.15, 0.192], [0.13, 0.012], [0.16, 0.012], 0.24, CLOTH, [-0.08, 0, 0])
    .plate([0, -0.16, 0.199], [0.05, 0.01], [0.075, 0.01], 0.2, GOLD, [-0.08, 0, 0])
    .plate([0, -0.15, -0.18], [0.24, 0.012], [0.27, 0.012], 0.24, CLOTH, [0.1, 0, 0]);
  addRing(kit, { y: -0.075, radius: [0.243, 0.203], from: 26, to: 154, count: 5, height: 0.15, thickness: 0.018, color: IRON, flare: 14 });
  addRing(kit, { y: -0.07, radius: [0.243, 0.203], from: -154, to: -26, count: 5, height: 0.13, thickness: 0.018, color: DARK, flare: 14 });
  addRing(kit, { y: -0.128, radius: [0.258, 0.218], from: 40, to: 140, count: 4, height: 0.08, thickness: 0.016, color: rust, flare: 18 });
  addRing(kit, { y: -0.122, radius: [0.258, 0.218], from: -112, to: -40, count: 3, height: 0.08, thickness: 0.016, color: IRON, flare: 18 });
  kit.glow([[0.226, -0.02, 0.086], [0.242, -0.07, 0.074], [0.232, -0.12, 0.108]], 0.006);
  attach("pelvis");

  kit.scaled(0.01, [0, 0, 0], (body) => {
    const trunk = body.sculpt(TRUNK, BREASTPLATE, BACKPLATES, BELT);
    const on = (x: number, y: number, out = 0.1): readonly [number, number, number] => trunk.at(x, y, out);
    for (const y of [6, 1.6, -3, -7]) body.dome(on(0, y, 0.2), [3, 3, 1.8], GOLD);
    const [, buckleY, buckleZ] = on(0, -10, 1.6);
    body
      .drum([0, buckleY, buckleZ], [10, 7], [10, 7], 1.8, GOLD, 10, [1.15, 0, 0])
      .drum([0, buckleY - 0.3, buckleZ + 0.8], [5.6, 3.8], [5.6, 3.8], 1.8, DARK, 8, [1.15, 0, 0])
      // Lo que asoma por el roto del peto y las grietas del cuerpo.
      .dome(on(-14.5, 21.8, -2), [9, 7, 4.4], VOID)
      .glow([on(-17.4, 20, 0.7), on(-14.6, 21.6, 0.8), on(-12.6, 19.4, 0.9), on(-9.4, 18.6, 1.8), on(-7.6, 15.4, 1.8)], 0.7)
      .glow([on(-14.6, 21.6, 0.8), on(-11.4, 23.8, 1.2)], 0.55)
      .glow([on(17, 7.4), on(20, 3.2), on(17.6, -0.4), on(19.4, -4)], 0.6)
      .glow([on(-18.6, 6.8), on(-15.4, 2.6), on(-19, -1.8)], 0.6)
      .glow([on(12, 24, 1.8), on(9.6, 21, 1.8), on(12.4, 17.6, 1.8), on(10.6, 14.4, 1.8)], 0.5);
  });
  kit
    .drum([0, 0.302, -0.002], [0.24, 0.22], [0.2, 0.19], 0.026, GOLD, 16)
    // Lanzas rotas de combates que nadie recuerda.
    .limb([[0.1, 0.22, -0.13, 0.009], [0.19, 0.45, -0.32, 0.008]], wood, 5)
    .limb([[-0.06, 0.2, -0.15, 0.009], [-0.04, 0.4, -0.38, 0.008], [-0.03, 0.42, -0.395, 0.001]], wood, 5)
    .limb([[-0.14, 0.25, -0.1, 0.008], [-0.26, 0.38, -0.24, 0.007]], wood, 5)
    .glow([[0.07, 0.27, -0.135], [0.03, 0.22, -0.165], [0.08, 0.16, -0.18], [0.05, 0.1, -0.19]], 0.008);
  attach("torso");

  buildColossalHead(kit, GOLD);
  attach("head");

  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    const isLeft = side === "L";
    // Brazos gruesos y blandos al aire; las hombreras se quedan cortas.
    kit
      .loft([[-0.215, 0.07, 0.07, 0], [-0.2, 0.128, 0.13, 0], [-0.165, 0.168, 0.176, -0.008], [-0.11, 0.196, 0.212, -0.016], [-0.05, 0.2, 0.212, -0.012], [0.01, 0.188, 0.196, -0.004], [0.05, 0.13, 0.14, 0], [0.07, 0.03, 0.03, 0]], SKIN, { sides: 20, isSmooth: true })
      .dome([sign * 0.018, 0.042, 0], [0.216, 0.13, 0.226], IRON, [0, 0, sign * -0.34])
      .drum([sign * 0.026, 0, 0], [0.206, 0.216], [0.214, 0.222], 0.036, DARK, 10, [0, 0, sign * 0.1])
      .drum([sign * 0.022, 0.07, 0], [0.18, 0.19], [0.15, 0.16], 0.018, GOLD, 10, [0, 0, sign * -0.34])
      .drum([0, -0.142, -0.01], [0.184, 0.196], [0.194, 0.206], 0.02, LEATHER, 16);
    if (isLeft) {
      kit
        .drum([sign * 0.024, -0.036, 0], [0.2, 0.212], [0.21, 0.222], 0.034, IRON, 10, [0, 0, sign * 0.1])
        .limb([[-0.08, 0.07, 0.03, 0.028], [-0.14, 0.1, 0.03, 0.02], [-0.18, 0.16, 0.015, 0.001]], GOLD, 5)
        .limb([[-0.085, 0.055, -0.055, 0.024], [-0.145, 0.09, -0.075, 0.016], [-0.18, 0.15, -0.1, 0.001]], GOLD, 5);
    } else {
      kit.limb([[0.08, 0.07, 0.02, 0.028], [0.112, 0.1, 0.02, 0.019]], GOLD, 5);
    }
    kit.glow([[sign * 0.055, 0.09, 0.08], [sign * 0.085, 0.05, 0.1], [sign * 0.066, 0.01, 0.112]], 0.007).glow([[sign * 0.05, -0.05, 0.085], [sign * 0.07, -0.085, 0.066], [sign * 0.05, -0.12, 0.076]], 0.0045);
    attach(`upperArm${side}`);

    kit
      .loft([[-0.205, 0.088, 0.088, 0], [-0.18, 0.11, 0.114, 0], [-0.12, 0.152, 0.158, -0.002], [-0.06, 0.172, 0.18, -0.006], [-0.01, 0.156, 0.16, -0.002], [0.03, 0.08, 0.08, 0]], SKIN, { sides: 18, isSmooth: true })
      .drum([0, -0.13, 0], [0.128, 0.134], [0.164, 0.17], 0.09, IRON, 10)
      .drum([0, -0.082, 0], [0.166, 0.172], [0.172, 0.178], 0.016, GOLD, 10)
      .drum([0, -0.178, 0], [0.12, 0.124], [0.13, 0.134], 0.016, GOLD, 10)
      // Manos carnosas, con los dedos cerrados sobre lo que agarran.
      .loft([[-0.268, 0.03, 0.03, 0.014], [-0.25, 0.08, 0.088, 0.012], [-0.222, 0.1, 0.106, 0.008], [-0.192, 0.09, 0.094, 0.002]], SKIN, { sides: 14, isSmooth: true });
    for (const finger of [-1.5, -0.5, 0.5, 1.5]) {
      kit.limb([[finger * 0.022, -0.222, 0.04, 0.0125], [finger * 0.022, -0.25, 0.058, 0.013], [finger * 0.021, -0.266, 0.036, 0.0115]], FOLD, 7);
    }
    kit
      .limb([[sign * -0.042, -0.2, 0.02, 0.02], [sign * -0.046, -0.226, 0.054, 0.015]], SKIN, 8)
      .glow([[0.034, -0.095, 0.078], [0.012, -0.13, 0.078], [0.04, -0.158, 0.062]], 0.006);
    attach(`forearm${side}`);

    // Muslos anchos bajo un calzón de tela, con quijotes solo por delante.
    kit
      .loft([[-0.215, 0.13, 0.136, 0], [-0.19, 0.196, 0.2, 0], [-0.13, 0.25, 0.256, 0], [-0.05, 0.282, 0.286, -0.004], [0.03, 0.26, 0.26, 0], [0.07, 0.12, 0.12, 0]], skirt, { sides: 20, isSmooth: true })
      .plate([sign * 0.034, -0.1, 0.124], [0.13, 0.022], [0.16, 0.024], 0.14, IRON, [0.12, sign * 0.28, 0])
      .plate([sign * 0.124, -0.1, 0.03], [0.13, 0.02], [0.15, 0.022], 0.13, DARK, [0.1, sign * 1.35, 0])
      .drum([0, -0.176, 0], [0.206, 0.212], [0.226, 0.232], 0.022, LEATHER, 16)
      .glow([[sign * 0.05, -0.05, 0.137], [sign * 0.024, -0.095, 0.141], [sign * 0.058, -0.14, 0.125]], 0.006);
    attach(`thigh${side}`);

    kit
      .loft([[-0.205, 0.108, 0.112, 0], [-0.16, 0.14, 0.15, -0.006], [-0.09, 0.186, 0.2, -0.014], [-0.02, 0.176, 0.18, -0.004], [0.03, 0.09, 0.09, 0]], skirt, { sides: 18, isSmooth: true })
      .dome([0, 0, 0.03], [0.17, 0.15, 0.164], GOLD)
      .limb([[0, 0.012, 0.09, 0.034], [0, 0.045, 0.15, 0.001]], GOLD, 5)
      .drum([0, -0.115, 0.002], [0.152, 0.16], [0.206, 0.214], 0.14, IRON, 10)
      .plate([0, -0.112, 0.096], [0.028, 0.02], [0.04, 0.026], 0.14, GOLD, [-0.1, 0, 0])
      .glow([[sign * 0.06, -0.07, 0.074], [sign * 0.04, -0.11, 0.076], [sign * 0.062, -0.15, 0.058]], 0.005);
    attach(`shin${side}`);

    kit
      .dome([0, 0.004, -0.006], [0.14, 0.1, 0.156], DARK)
      .plate([0, -0.022, 0.03], [0.15, 0.24], [0.115, 0.15], 0.046, IRON)
      .plate([0, -0.026, 0.13], [0.13, 0.06], [0.09, 0.03], 0.034, GOLD);
    attach(`foot${side}`);
  }

  kit
    .limb([[0, 0, -0.17, 0.016], [0, 0, 0.09, 0.018]], new Color3(0.2, 0.14, 0.12), 6)
    .dome([0, 0, -0.185], [0.055, 0.055, 0.055], GOLD)
    .limb([[0, -0.13, 0.115, 0.014], [0, 0, 0.1, 0.03], [0, 0.13, 0.115, 0.014]], GOLD, 5)
    .plate([0, 0, 0.105], [0.05, 0.07], [0.05, 0.07], 0.08, DARK)
    // Una losa de hierro mellada, más ancha hacia la punta.
    .blade(
      [[0.12, 0.1, 0], [0.27, 0.112, 0], [0.275, 0.094, 0.008], [0.43, 0.118, 0.002], [0.436, 0.1, -0.01], [0.58, 0.13, 0], [0.585, 0.114, 0.007], [0.69, 0.122, 0], [0.76, 0.012, 0.03]],
      0.036,
      metal(0.46, 0.45, 0.5, 0.85),
    )
    .glow([[0, 0, 0.14], [0.001, 0.012, 0.26], [0, -0.012, 0.38], [0.001, 0.01, 0.5], [0, 0, 0.66]], 0.0225);
  attach("weapon", edge);
}
