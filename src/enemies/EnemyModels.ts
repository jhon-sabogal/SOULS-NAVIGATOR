import { Color3, type Mesh, type Scene, type StandardMaterial } from "@babylonjs/core";
import { ArmorKit } from "@/characters/ArmorKit";
import type { Bone, HumanoidRig, Proportions } from "@/characters/HumanoidRig";
import { ArmorMaterial, createEnergyMaterial, metal } from "@/characters/Materials";
import { SkinnedModel } from "@/characters/SkinnedModel";
import type { EnemyType } from "./EnemyCatalog";

export interface EnemyModel {
  meshes: { armor: Mesh; lights: Mesh };
  /** Cuerpo entero; se tiñe según el estado. */
  material: ArmorMaterial;
  /** Ojos, grietas y cristales. */
  energy: StandardMaterial;
}

export interface EnemyLook {
  proportions: Proportions;
  /** Metros que flota sobre el suelo. */
  hover: number;
  /** Brillo propio del cuerpo y de sus luces cuando no pasa nada. */
  bodyGlow: Color3;
  lightGlow: Color3;
  shine: number;
  build: (kit: ArmorKit, attach: Attach) => void;
}

type Attach = (bone: Bone) => void;

const SIDES = [["L", -1], ["R", 1]] as const;

/** Medidas y aspecto de cada arquetipo. La altura es la del esqueleto estirado. */
export const ENEMY_LOOKS: Record<EnemyType, EnemyLook> = {
  stalker: {
    proportions: {
      height: 2.2, hipHeight: 0.47, hipWidth: 0.058, thigh: 0.25, shin: 0.24, ankle: 0.04,
      waist: 0.05, shoulderHeight: 0.19, shoulderWidth: 0.09, upperArm: 0.185, forearm: 0.2,
      neckHeight: 0.235, neckForward: 0.055, gripSpacing: 0.05,
    },
    hover: 0,
    bodyGlow: Color3.Black(),
    lightGlow: new Color3(1, 0.82, 0.28),
    shine: 0.12,
    build: buildStalker,
  },
  guardian: {
    proportions: {
      height: 2.2, hipHeight: 0.49, hipWidth: 0.06, thigh: 0.235, shin: 0.225, ankle: 0.045,
      waist: 0.05, shoulderHeight: 0.225, shoulderWidth: 0.125, upperArm: 0.16, forearm: 0.165,
      neckHeight: 0.268, neckForward: 0.012, gripSpacing: 0.065,
    },
    hover: 0,
    bodyGlow: Color3.Black(),
    lightGlow: new Color3(0.5, 0.95, 0.85),
    shine: 0.36,
    build: buildGuardian,
  },
  colossus: {
    proportions: {
      height: 3.2, hipHeight: 0.37, hipWidth: 0.1, thigh: 0.175, shin: 0.165, ankle: 0.05,
      waist: 0.05, shoulderHeight: 0.3, shoulderWidth: 0.225, upperArm: 0.2, forearm: 0.215,
      neckHeight: 0.33, neckForward: 0.1, gripSpacing: 0.1,
    },
    hover: 0,
    bodyGlow: Color3.Black(),
    lightGlow: new Color3(0.42, 1, 0.62),
    shine: 0.05,
    build: buildColossus,
  },
  spectre: {
    proportions: {
      height: 2.1, hipHeight: 0.46, hipWidth: 0.03, thigh: 0.2, shin: 0.23, ankle: 0.02,
      waist: 0.05, shoulderHeight: 0.2, shoulderWidth: 0.085, upperArm: 0.155, forearm: 0.165,
      neckHeight: 0.25, neckForward: 0.012, gripSpacing: 0.12,
    },
    hover: 0.3,
    bodyGlow: new Color3(0.27, 0.25, 0.44),
    lightGlow: new Color3(0.75, 0.93, 1),
    shine: 0.1,
    build: buildSpectre,
  },
};

/** Construye cada arquetipo una sola vez y reparte copias. */
export class EnemyModelFactory {
  private readonly molds = new Map<EnemyType, SkinnedModel>();

  constructor(private readonly scene: Scene) {}

  public create(type: EnemyType, id: string, rig: HumanoidRig): EnemyModel {
    const { shine, bodyGlow, lightGlow } = ENEMY_LOOKS[type];
    const material = new ArmorMaterial(`${id}Mat`, this.scene, shine);
    const energy = createEnergyMaterial(`${id}EnergyMat`, this.scene);
    material.emissiveColor.copyFrom(bodyGlow);
    energy.emissiveColor.copyFrom(lightGlow);
    return { meshes: this.getMold(type).create(id, rig, material, energy), material, energy };
  }

  private getMold(type: EnemyType): SkinnedModel {
    let mold = this.molds.get(type);
    if (!mold) {
      const { proportions, build } = ENEMY_LOOKS[type];
      const kit = new ArmorKit(this.scene, proportions.height, type.length * 13);
      const created = new SkinnedModel(type, this.scene);
      build(kit, (bone) => created.attach(kit, bone));
      this.molds.set(type, created);
      mold = created;
    }
    return mold;
  }
}

/** Cazador de los valles: encorvado, de brazos largos, con púas en el lomo y una cola que lo equilibra. */
function buildStalker(kit: ArmorKit, attach: Attach): void {
  const skin = new Color3(0.13, 0.5, 0.47);
  const dark = new Color3(0.08, 0.25, 0.33);
  const belly = new Color3(0.56, 0.74, 0.56);
  const horn = new Color3(0.9, 0.84, 0.68);
  const mane = new Color3(0.86, 0.36, 0.2);

  kit
    .drum([0, 0, 0], [0.092, 0.084], [0.1, 0.088], 0.1, skin, 7)
    .limb([[0, 0.012, -0.03, 0.04], [0, 0.012, -0.12, 0.031], [0, -0.025, -0.225, 0.022], [0, -0.035, -0.33, 0.013], [0, 0.005, -0.43, 0.002]], skin, 6)
    .limb([[0, 0.04, -0.075, 0.012], [0, 0.085, -0.115, 0.001]], mane, 4)
    .limb([[0, 0.028, -0.15, 0.011], [0, 0.066, -0.195, 0.001]], mane, 4)
    .limb([[0, 0, -0.225, 0.009], [0, 0.03, -0.27, 0.001]], mane, 4);
  attach("pelvis");

  kit
    .limb([[0, -0.02, 0, 0.05], [0, 0.07, -0.01, 0.056], [0, 0.16, -0.008, 0.08], [0, 0.215, 0.012, 0.055]], skin, 8)
    .limb([[0, 0.01, 0.03, 0.028], [0, 0.09, 0.034, 0.036], [0, 0.165, 0.05, 0.04]], belly, 6)
    .limb([[0, 0.19, 0.01, 0.05], [0, 0.245, 0.055, 0.036]], skin, 7);
  // Crin de púas a lo largo del lomo.
  [[0.03, 0.05], [0.085, 0.07], [0.14, 0.088], [0.19, 0.09], [0.225, 0.072]].forEach(([y, length], i) => {
    const back = -0.05 - 0.02 * Math.sin(y * 14);
    kit.limb([[0, y, back, 0.017], [0, y + length * 0.45, back - length * 0.55, 0.011], [0, y + length, back - length * 0.75, 0.001]], i % 2 ? mane : dark, 4);
  });
  attach("torso");

  kit
    .dome([0, 0.035, 0.018], [0.092, 0.084, 0.124], skin)
    .limb([[0, 0.04, 0.05, 0.036], [0, 0.018, 0.14, 0.019]], skin, 6)
    .limb([[0, 0.004, 0.035, 0.028], [0, -0.016, 0.118, 0.012]], belly, 6)
    .limb([[0, 0.062, 0.05, 0.016], [0, 0.045, 0.105, 0.007]], dark, 4);
  for (const [, sign] of SIDES) {
    kit
      .limb([[sign * 0.03, 0.066, 0, 0.018], [sign * 0.062, 0.118, -0.05, 0.013], [sign * 0.07, 0.19, -0.115, 0.001]], horn, 5)
      .limb([[sign * 0.044, 0.035, -0.005, 0.014], [sign * 0.085, 0.05, -0.055, 0.001]], dark, 4)
      .limb([[sign * 0.012, 0.012, 0.118, 0.0042], [sign * 0.012, -0.012, 0.122, 0.0006]], horn, 4)
      .limb([[sign * 0.018, 0.014, 0.092, 0.0038], [sign * 0.018, -0.008, 0.096, 0.0006]], horn, 4)
      .glow([[sign * 0.041, 0.05, 0.05], [sign * 0.026, 0.053, 0.079]], 0.0082);
  }
  attach("head");

  for (const [side, sign] of SIDES) {
    kit
      .limb([[0, 0.006, 0, 0.036], [0, -0.09, 0, 0.031], [0, -0.185, 0, 0.022]], skin, 7)
      .limb([[sign * 0.012, 0.018, -0.01, 0.018], [sign * 0.045, 0.06, -0.045, 0.001]], mane, 4);
    attach(`upperArm${side}`);

    kit
      .limb([[0, 0.004, 0, 0.024], [0, -0.09, 0, 0.028], [0, -0.195, 0, 0.018]], dark, 7)
      .limb([[0, 0.004, -0.014, 0.014], [0, 0.04, -0.07, 0.001]], horn, 4)
      .dome([0, -0.212, 0.004], [0.052, 0.046, 0.058], dark);
    for (const finger of [-1, 0, 1]) {
      kit.limb([[finger * 0.017, -0.222, 0.008, 0.0095], [finger * 0.028, -0.275, 0.026, 0.0075], [finger * 0.032, -0.345, 0.012, 0.0008]], horn, 4);
    }
    attach(`forearm${side}`);

    kit.limb([[0, 0.012, 0, 0.058], [0, -0.1, 0.006, 0.052], [0, -0.25, 0, 0.028]], skin, 7);
    attach(`thigh${side}`);

    kit
      .limb([[0, 0.004, 0, 0.03], [0, -0.07, -0.012, 0.032], [0, -0.24, 0, 0.016]], dark, 7)
      .limb([[0, -0.05, -0.03, 0.012], [0, -0.02, -0.085, 0.001]], mane, 4);
    attach(`shin${side}`);

    kit.limb([[0, 0.004, -0.012, 0.022], [0, -0.02, 0.05, 0.024]], dark, 6);
    for (const toe of [-1, 0, 1]) {
      kit.limb([[toe * 0.018, -0.018, 0.045, 0.012], [toe * 0.03, -0.028, 0.085, 0.009], [toe * 0.034, -0.036, 0.115, 0.001]], toe === 0 ? horn : horn.scale(0.92), 4);
    }
    attach(`foot${side}`);
  }
}

/** Centinela de las ruinas: bronce con pátina, hombreras de acero y crin roja. */
function buildGuardian(kit: ArmorKit, attach: Attach): void {
  const bronze = metal(0.78, 0.53, 0.25, 0.85);
  const patina = metal(0.24, 0.55, 0.49, 0.45);
  const steel = metal(0.6, 0.64, 0.72);
  const cloth = new Color3(0.68, 0.13, 0.13);
  const dark = new Color3(0.15, 0.12, 0.15);
  const leather = new Color3(0.33, 0.2, 0.14);

  kit
    .drum([0, 0, 0], [0.15, 0.12], [0.135, 0.11], 0.1, dark)
    .drum([0, 0.04, 0], [0.168, 0.138], [0.162, 0.132], 0.03, bronze)
    .dome([0, 0.04, 0.067], [0.05, 0.05, 0.022], patina)
    .plate([0, -0.105, 0.08], [0.085, 0.01], [0.11, 0.01], 0.24, cloth, [-0.08, 0, 0])
    .plate([0, -0.226, 0.0895], [0.09, 0.014], [0.09, 0.014], 0.014, bronze, [-0.08, 0, 0])
    .plate([0, -0.105, -0.078], [0.14, 0.01], [0.12, 0.01], 0.25, cloth, [-0.1, Math.PI, 0]);
  for (const [, sign] of SIDES) {
    [0.72, 1.3, 1.9, 2.5].forEach((angle, i) => {
      const yaw = angle * sign;
      kit.plate([Math.sin(yaw) * 0.08, -0.052, Math.cos(yaw) * 0.066], [0.056, 0.012], [0.046, 0.012], 0.13, i % 2 ? leather : bronze, [-0.2, yaw, 0]);
    });
  }
  attach("pelvis");

  kit
    .drum([0, 0.036, 0], [0.13, 0.105], [0.152, 0.115], 0.085, dark)
    .drum([0, 0.14, 0], [0.156, 0.12], [0.23, 0.15], 0.135, bronze)
    .drum([0, 0.216, 0], [0.23, 0.15], [0.13, 0.11], 0.036, bronze)
    // Músculos grabados en la coraza y un sol en el pecho.
    .dome([0.05, 0.168, 0.06], [0.096, 0.074, 0.05], bronze)
    .dome([-0.05, 0.168, 0.06], [0.096, 0.074, 0.05], bronze)
    .plate([0, 0.1, 0.062], [0.055, 0.018], [0.075, 0.018], 0.055, patina, [0.08, 0, 0])
    .plate([0, 0.15, -0.066], [0.07, 0.016], [0.13, 0.016], 0.12, patina, [-0.08, 0, 0])
    .drum([0, 0.238, 0], [0.115, 0.105], [0.09, 0.085], 0.03, patina)
    .limb([[0, 0.22, 0, 0.032], [0, 0.285, 0.006, 0.027]], dark)
    .crystal([[0, 0.146, 0.086, 0.001], [0, 0.17, 0.092, 0.0085], [0, 0.194, 0.083, 0.001]])
    .crystal([[-0.022, 0.17, 0.086, 0.001], [0, 0.17, 0.092, 0.006], [0.022, 0.17, 0.086, 0.001]]);
  attach("torso");

  kit
    .limb([[0, -0.03, 0, 0.026], [0, 0.04, 0, 0.032]], dark)
    .dome([0, 0.072, -0.002], [0.108, 0.138, 0.13], bronze)
    .plate([0, 0.026, 0.012], [0.07, 0.078], [0.102, 0.104], 0.056, bronze)
    .plate([0, 0.068, 0.053], [0.09, 0.03], [0.09, 0.03], 0.017, dark)
    .plate([0, 0.044, 0.066], [0.012, 0.018], [0.02, 0.02], 0.062, patina)
    .plate([0, 0.092, 0.054], [0.104, 0.038], [0.088, 0.03], 0.018, patina, [0.1, 0, 0])
    // Crin de un lado a otro del yelmo.
    .plate([0, 0.146, -0.006], [0.018, 0.13], [0.014, 0.1], 0.02, patina)
    .limb([[0, 0.12, 0.066, 0.013], [0, 0.186, 0.036, 0.022], [0, 0.2, -0.036, 0.025], [0, 0.156, -0.105, 0.023], [0, 0.07, -0.14, 0.016], [0, -0.03, -0.145, 0.003]], cloth, 5)
    .glow([[-0.038, 0.068, 0.0665], [-0.013, 0.067, 0.071]], 0.0058)
    .glow([[0.038, 0.068, 0.0665], [0.013, 0.067, 0.071]], 0.0058);
  attach("head");

  for (const [side, sign] of SIDES) {
    kit
      .limb([[0, 0, 0, 0.034], [0, -0.16, 0, 0.027]], leather)
      .dome([sign * 0.014, 0.006, 0], [0.13, 0.104, 0.134], steel, [0, 0, sign * -0.26])
      .drum([sign * 0.019, -0.036, 0], [0.106, 0.114], [0.122, 0.128], 0.028, bronze, 8, [0, 0, sign * 0.12])
      .drum([sign * 0.012, -0.062, 0], [0.088, 0.094], [0.102, 0.108], 0.024, steel, 8, [0, 0, sign * 0.1])
      .drum([0, -0.11, 0], [0.066, 0.07], [0.074, 0.078], 0.05, cloth, 7);
    attach(`upperArm${side}`);

    kit
      .limb([[0, 0.008, 0, 0.028], [0, -0.165, 0, 0.022]], leather)
      .drum([0, -0.085, 0], [0.054, 0.058], [0.076, 0.08], 0.1, bronze, 7)
      .drum([0, -0.036, 0], [0.078, 0.082], [0.078, 0.082], 0.013, patina, 7)
      .plate([0, -0.17, 0.004], [0.046, 0.05], [0.052, 0.058], 0.05, dark)
      .plate([0, -0.186, 0.02], [0.042, 0.02], [0.046, 0.024], 0.026, dark);
    attach(`forearm${side}`);

    kit
      .limb([[0, 0.012, 0, 0.054], [0, -0.235, 0, 0.038]], leather, 7)
      .drum([0, -0.13, 0.002], [0.088, 0.094], [0.104, 0.112], 0.09, bronze, 7);
    attach(`thigh${side}`);

    kit
      .limb([[0, 0, 0, 0.036], [0, -0.225, 0, 0.027]], dark)
      .dome([0, 0.002, 0.014], [0.08, 0.086, 0.086], bronze)
      .drum([0, -0.12, 0.002], [0.064, 0.072], [0.094, 0.1], 0.165, bronze, 7)
      .plate([0, -0.12, 0.046], [0.012, 0.014], [0.022, 0.018], 0.15, patina, [-0.06, 0, 0]);
    attach(`shin${side}`);

    kit
      .dome([0, 0.002, -0.006], [0.07, 0.064, 0.086], leather)
      .plate([0, -0.022, 0.026], [0.07, 0.136], [0.054, 0.086], 0.042, bronze)
      .plate([0, -0.041, 0.026], [0.076, 0.146], [0.074, 0.142], 0.009, dark);
    attach(`foot${side}`);
  }

  // Sable curvo, más ancho cerca de la punta.
  kit
    .limb([[0, 0, -0.095, 0.0115], [0, 0, 0.05, 0.0125]], leather)
    .dome([0, 0, -0.106], [0.038, 0.038, 0.038], bronze)
    .limb([[0, -0.075, 0.075, 0.006], [0, 0, 0.052, 0.017], [0, 0.075, 0.04, 0.008]], bronze, 5)
    .blade([[0.06, 0.052, 0], [0.2, 0.052, 0.002], [0.34, 0.068, -0.004], [0.5, 0.094, -0.012], [0.6, 0.07, 0.006], [0.665, 0.003, 0.038]], 0.017, steel)
    .glow([[0, 0.004, 0.08], [0, 0.006, 0.3], [0, 0.002, 0.46]], 0.0098);
  attach("weapon");
}

/** Gólem de las colinas: peñascos que se sostienen unos a otros, cubiertos de musgo. */
function buildColossus(kit: ArmorKit, attach: Attach): void {
  const stone = new Color3(0.56, 0.52, 0.57);
  const shade = new Color3(0.42, 0.39, 0.45);
  const moss = new Color3(0.36, 0.62, 0.22);
  const bark = new Color3(0.42, 0.29, 0.2);
  const crown = new Color3(0.95, 0.52, 0.24);

  kit
    .rock([0, 0, 0], [0.145, 0.09, 0.115], 3, shade)
    .rock([0.09, -0.015, 0.07], [0.06, 0.06, 0.05], 21, stone)
    .rock([-0.08, 0, 0.075], [0.07, 0.05, 0.05], 8, moss);
  attach("pelvis");

  kit
    .rock([0, 0.045, 0], [0.13, 0.08, 0.11], 5, shade)
    .rock([0, 0.175, 0.005], [0.215, 0.15, 0.16], 1, stone)
    .rock([0.1, 0.15, 0.1], [0.1, 0.09, 0.075], 27, stone.scale(1.08))
    .rock([-0.105, 0.165, 0.095], [0.1, 0.1, 0.075], 31, stone.scale(1.04))
    // Hombros y joroba, donde ha arraigado la hierba.
    .rock([0, 0.285, -0.07], [0.225, 0.08, 0.14], 4, moss)
    .rock([-0.13, 0.27, 0.03], [0.09, 0.055, 0.09], 14, moss.scale(0.88))
    .rock([0.05, 0.2, -0.15], [0.14, 0.12, 0.08], 12, shade)
    // Un arbolillo que le ha crecido en la espalda.
    .limb([[-0.09, 0.3, -0.12, 0.024], [-0.115, 0.42, -0.15, 0.016], [-0.09, 0.52, -0.16, 0.009]], bark, 6)
    .limb([[-0.112, 0.4, -0.148, 0.011], [-0.17, 0.47, -0.17, 0.005]], bark, 5)
    .rock([-0.085, 0.575, -0.165], [0.105, 0.075, 0.1], 17, crown)
    .rock([-0.175, 0.505, -0.18], [0.06, 0.045, 0.058], 19, crown.scale(0.9))
    .limb([[0.13, 0.32, -0.08, 0.004], [0.15, 0.4, -0.1, 0.001]], moss, 4)
    .limb([[0.1, 0.33, -0.05, 0.004], [0.095, 0.4, -0.04, 0.001]], moss, 4)
    .glow([[-0.03, 0.27, 0.15], [0.012, 0.215, 0.176], [-0.012, 0.165, 0.18], [0.022, 0.11, 0.155]], 0.0095)
    .glow([[0.012, 0.215, 0.176], [0.055, 0.225, 0.168]], 0.007)
    .glow([[-0.012, 0.165, 0.18], [-0.05, 0.13, 0.166]], 0.007);
  attach("torso");

  kit
    .rock([0, 0.02, 0.005], [0.078, 0.068, 0.078], 7, stone.scale(1.12))
    .rock([0, 0.066, 0.02], [0.072, 0.03, 0.066], 10, moss)
    .rock([0, -0.024, 0.045], [0.055, 0.034, 0.045], 25, shade)
    .limb([[-0.055, 0.036, 0.062, 0.016], [0, 0.044, 0.08, 0.018], [0.055, 0.036, 0.062, 0.016]], shade, 5)
    .crystal([[-0.036, 0.014, 0.066, 0.004], [-0.034, 0.014, 0.083, 0.011]], 5)
    .crystal([[0.036, 0.014, 0.066, 0.004], [0.034, 0.014, 0.083, 0.011]], 5);
  attach("head");

  for (const [side, sign] of SIDES) {
    kit
      .rock([sign * 0.012, 0.01, 0], [0.105, 0.09, 0.105], side === "L" ? 9 : 11, stone)
      .rock([sign * 0.02, 0.062, -0.012], [0.09, 0.04, 0.088], 13, moss)
      .rock([0, -0.115, 0], [0.066, 0.085, 0.07], 15, shade)
      .glow([[sign * 0.05, -0.05, 0.075], [sign * 0.02, -0.09, 0.075], [sign * 0.035, -0.14, 0.065]], 0.007);
    attach(`upperArm${side}`);

    kit
      .rock([0, -0.09, 0], [0.085, 0.115, 0.088], side === "L" ? 16 : 18, stone)
      .rock([sign * 0.03, -0.05, -0.05], [0.05, 0.06, 0.045], 20, moss)
      .rock([0, -0.215, 0.004], [0.078, 0.062, 0.08], 22, shade)
      .rock([0.03, -0.235, 0.05], [0.03, 0.034, 0.034], 24, stone)
      .rock([-0.03, -0.235, 0.05], [0.03, 0.034, 0.034], 26, stone);
    attach(`forearm${side}`);

    kit
      .rock([0, -0.07, 0.004], [0.088, 0.105, 0.09], 28, stone)
      .rock([sign * 0.05, -0.03, 0], [0.05, 0.05, 0.06], 30, moss);
    attach(`thigh${side}`);

    kit
      .rock([0, -0.08, 0], [0.078, 0.105, 0.08], 32, shade)
      .rock([0, 0, 0.035], [0.055, 0.055, 0.05], 34, stone);
    attach(`shin${side}`);

    kit
      .rock([0, -0.012, 0.022], [0.095, 0.044, 0.125], 36, stone)
      .rock([0.04, -0.028, 0.115], [0.034, 0.026, 0.036], 38, shade)
      .rock([-0.03, -0.028, 0.12], [0.038, 0.026, 0.036], 40, shade);
    attach(`foot${side}`);
  }

  // Tronco arrancado de cuajo con un peñasco preso entre las raíces.
  kit
    .limb([[0, 0, -0.16, 0.028], [0.004, 0, 0.05, 0.032], [-0.004, 0.004, 0.28, 0.042], [0, 0, 0.44, 0.056]], bark, 7)
    .rock([0, 0, 0.52], [0.12, 0.115, 0.13], 42, shade)
    .rock([0.02, 0.06, 0.5], [0.08, 0.04, 0.08], 44, moss)
    .glow([[0.11, 0.02, 0.46], [0.122, -0.015, 0.52], [0.1, 0.02, 0.58]], 0.0085)
    .glow([[-0.11, -0.02, 0.46], [-0.122, 0.015, 0.52], [-0.1, -0.02, 0.58]], 0.0085);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const at = (radius: number, z: number, width: number): [number, number, number, number] =>
      [Math.cos(angle + z * 1.5) * radius, Math.sin(angle + z * 1.5) * radius, z, width];
    kit.limb([at(0.045, 0.4, 0.02), at(0.125, 0.48, 0.015), at(0.128, 0.56, 0.01), at(0.075, 0.645, 0.002)], bark, 5);
  }
  attach("weapon");
}

/** Vigía de las cumbres: un manto vacío que flota, con máscara de luz y un aro dorado. */
function buildSpectre(kit: ArmorKit, attach: Attach): void {
  const veil = new Color3(0.5, 0.38, 0.92);
  const deep = new Color3(0.29, 0.21, 0.62);
  const gold = metal(1, 0.8, 0.42, 0.7);
  const mask = metal(0.9, 0.93, 1, 0.5);

  kit
    .drum([0, 0.02, 0], [0.14, 0.12], [0.115, 0.098], 0.09, veil, 9)
    .drum([0, 0.05, 0], [0.124, 0.106], [0.12, 0.102], 0.022, gold, 9)
    .drum([0, -0.085, -0.004], [0.225, 0.2], [0.142, 0.122], 0.13, veil, 9);
  // Bajos deshilachados.
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    const length = 0.1 + 0.07 * ((i * 5) % 4);
    kit.limb([[x * 0.092, -0.14, z * 0.08, 0.04], [x * 0.108, -0.17 - length * 0.5, z * 0.092 - 0.02, 0.026], [x * 0.1, -0.17 - length, z * 0.082 - 0.06, 0.001]], i % 2 ? deep : veil, 4);
  }
  attach("pelvis");

  kit
    .drum([0, 0.07, 0], [0.105, 0.09], [0.14, 0.1], 0.13, veil, 9)
    .drum([0, 0.165, 0], [0.14, 0.1], [0.16, 0.112], 0.07, veil, 9)
    // Esclavina con ribete dorado.
    .drum([0, 0.19, 0], [0.235, 0.175], [0.1, 0.09], 0.075, deep, 9)
    .drum([0, 0.155, 0], [0.24, 0.18], [0.236, 0.176], 0.012, gold, 9)
    .plate([0, 0.09, 0.052], [0.03, 0.012], [0.05, 0.012], 0.1, gold, [0.06, 0, 0])
    .crystal([[0, 0.112, 0.062, 0.001], [0, 0.145, 0.086, 0.015], [0, 0.182, 0.078, 0.001]], 5);
  attach("torso");

  kit
    .dome([0, 0.062, -0.012], [0.12, 0.148, 0.13], deep)
    .limb([[0, 0.1, -0.05, 0.045], [0, 0.11, -0.12, 0.025], [0, 0.075, -0.18, 0.003]], deep, 6)
    .drum([0, 0.0, -0.004], [0.12, 0.11], [0.112, 0.11], 0.04, deep, 9)
    .dome([0, 0.058, 0.022], [0.082, 0.112, 0.082], mask)
    .limb([[0, 0.028, 0.055, 0.016], [0, -0.002, 0.056, 0.002]], mask, 5)
    .plate([0, 0.095, 0.062], [0.01, 0.008], [0.02, 0.008], 0.04, gold, [-0.25, 0, 0])
    .glow([[-0.031, 0.062, 0.058], [-0.012, 0.055, 0.065]], 0.0055)
    .glow([[0.031, 0.062, 0.058], [0.012, 0.055, 0.065]], 0.0055);
  // Aro de luz detrás de la cabeza, con tres puntas.
  const sides = 18;
  const ring = Array.from({ length: sides + 1 }, (_, i): [number, number, number, number] => {
    const angle = (i / sides) * Math.PI * 2;
    return [Math.sin(angle) * 0.15, 0.07 + Math.cos(angle) * 0.15, -0.085, 0.0058];
  });
  kit.crystal(ring, 4);
  for (const angle of [-0.75, 0, 0.75]) {
    const [x, y] = [Math.sin(angle), Math.cos(angle)];
    kit.crystal([[x * 0.155, 0.07 + y * 0.155, -0.085, 0.009], [x * 0.215, 0.07 + y * 0.215, -0.09, 0.0006]], 4);
  }
  attach("head");

  for (const [side, sign] of SIDES) {
    kit
      .limb([[0, 0.004, 0, 0.034], [0, -0.155, 0, 0.034]], veil, 7)
      .dome([sign * 0.004, 0.002, 0], [0.075, 0.066, 0.078], deep);
    attach(`upperArm${side}`);

    // Mangas que se abren en la muñeca.
    kit
      .limb([[0, 0.012, 0, 0.034], [0, -0.07, -0.006, 0.04], [0, -0.145, -0.014, 0.058]], veil, 8)
      .limb([[0, -0.1, -0.045, 0.024], [0, -0.21, -0.075, 0.002]], deep, 5)
      .limb([[0, -0.13, 0, 0.014], [0, -0.17, 0.004, 0.019]], mask, 6);
    for (const finger of [-1, 0, 1]) {
      kit.limb([[finger * 0.011, -0.172, 0.008, 0.0062], [finger * 0.017, -0.205, 0.022, 0.0048], [finger * 0.017, -0.232, 0.014, 0.0006]], mask, 4);
    }
    attach(`forearm${side}`);

    // Las piernas son dos colas del manto, que se quedan atrás al moverse.
    kit.limb([[0, 0.02, 0, 0.078], [0, -0.1, 0, 0.07], [0, -0.2, 0, 0.056]], side === "L" ? veil : deep, 7);
    attach(`thigh${side}`);
    kit.limb([[0, 0.02, 0, 0.055], [0, -0.1, -0.01, 0.036], [0, -0.23, 0, 0.002]], side === "L" ? veil : deep, 7);
    attach(`shin${side}`);
  }

  // Báculo: un aro dorado que sostiene un orbe.
  kit
    .limb([[0, 0, -0.36, 0.0055], [0, 0, 0, 0.0085], [0, 0, 0.36, 0.0085]], gold, 6)
    .dome([0, 0, -0.005], [0.03, 0.03, 0.05], deep)
    .crystal([[0, 0, 0.425, 0.002], [0, 0, 0.445, 0.024], [0, 0, 0.475, 0.024], [0, 0, 0.495, 0.002]], 6);
  const hoop = Array.from({ length: 11 }, (_, i): [number, number, number, number] => {
    const angle = 0.35 + (i / 10) * (Math.PI * 2 - 0.7);
    return [0, Math.sin(angle) * 0.062, 0.46 - Math.cos(angle) * 0.085, 0.0072];
  });
  kit.limb([[0, 0, 0.35, 0.009], hoop[0]], gold, 5).limb(hoop, gold, 5).limb([[0, 0, 0.35, 0.009], hoop[10]], gold, 5);
  attach("weapon");
}
