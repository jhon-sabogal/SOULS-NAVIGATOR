import { Color3, type Mesh, type Scene, type StandardMaterial } from "@babylonjs/core";
import { ArmorKit } from "@/characters/ArmorKit";
import { Cape } from "@/characters/Cape";
import type { Bone, HumanoidRig, Proportions } from "@/characters/HumanoidRig";
import { ArmorMaterial, createEnergyMaterial, metal } from "@/characters/Materials";
import type { WeaponType } from "@/types";

export interface WeaponModel {
  meshes: Mesh[];
  /** Runas, filo o cristal: se avivan con la definitiva cargada. */
  energy: StandardMaterial;
  /** Principio y final de la hoja, en metros desde la empuñadura. */
  blade: { from: number; to: number };
}

export interface PlayerModel {
  body: Mesh[];
  /** Tela, cuero y metal; se tiñe al recibir un golpe. */
  material: ArmorMaterial;
  /** Brújula del pecho. */
  energy: StandardMaterial;
  cape: Cape;
  /** Frasco en la mano izquierda; solo se ve al beber. */
  flask: Mesh[];
  weapons: Record<WeaponType, WeaponModel>;
}

export const PLAYER_PROPORTIONS: Omit<Proportions, "height"> = {
  hipHeight: 0.52, hipWidth: 0.052, thigh: 0.245, shin: 0.238, ankle: 0.04,
  waist: 0.05, shoulderHeight: 0.222, shoulderWidth: 0.1, upperArm: 0.158, forearm: 0.158,
  neckHeight: 0.268, neckForward: 0.01, gripSpacing: 0.075,
};

const TEAL = new Color3(0.05, 0.4, 0.47);
const DEEP = new Color3(0.04, 0.26, 0.35);
const IVORY = new Color3(0.86, 0.79, 0.64);
const GOLD = metal(0.9, 0.66, 0.26, 0.7);
const LEATHER = new Color3(0.4, 0.24, 0.15);
const DARK = new Color3(0.2, 0.17, 0.24);
const STEEL = metal(0.68, 0.73, 0.82);
const SKIN = new Color3(0.88, 0.63, 0.48);
const HAIR = new Color3(0.28, 0.15, 0.1);
const CORAL = new Color3(0.95, 0.42, 0.22);
const WOOD = new Color3(0.5, 0.32, 0.2);
const GLASS = new Color3(0.86, 0.12, 0.16);

/** El navegante: túnica turquesa con ribetes dorados, capucha, bufanda coral y una brújula que brilla. */
export function createPlayerModel(scene: Scene, rig: HumanoidRig): PlayerModel {
  const material = new ArmorMaterial("playerBodyMat", scene, 0.16);
  const energy = createEnergyMaterial("playerEnergyMat", scene);
  const { height } = rig.proportions;
  const kit = new ArmorKit(scene, height, 23);
  const body: Mesh[] = [];
  const attach = (bone: Bone): void => {
    body.push(...kit.attach(`player_${bone}Mesh`, rig.bones[bone], material, energy));
  };
  buildTrunk(kit, attach);
  buildHead(kit, attach);
  buildLimbs(kit, attach);

  kit
    .drum([0, -0.178, 0.026], [0.032, 0.032], [0.036, 0.036], 0.034, GLASS, 7)
    .drum([0, -0.155, 0.026], [0.036, 0.036], [0.016, 0.016], 0.014, GLASS, 7)
    .drum([0, -0.143, 0.026], [0.015, 0.015], [0.017, 0.017], 0.014, WOOD, 6);
  const flask = kit.attach("playerFlask", rig.bones.forearmL, material, energy);
  for (const mesh of flask) mesh.setEnabled(false);

  const createWeapon = (type: WeaponType, blade: readonly [number, number]): WeaponModel => {
    const steel = new ArmorMaterial(`${type}Mat`, scene, type === "wand" ? 0.1 : 0.45);
    const glow = createEnergyMaterial(`${type}EnergyMat`, scene);
    const meshes = kit.attach(type, rig.bones.weapon, steel, glow);
    return { meshes, energy: glow, blade: { from: blade[0] * height, to: blade[1] * height } };
  };
  buildGreatsword(kit);
  const greatsword = createWeapon("greatsword", [0.08, 0.88]);
  buildRapier(kit);
  const rapier = createWeapon("rapier", [0.06, 0.74]);
  buildWand(kit);
  const wand = createWeapon("wand", [0.2, 0.47]);

  return {
    body,
    material,
    energy,
    cape: new Cape("playerCape", scene, rig, {
      width: 0.082, bottomWidth: 0.13, length: 0.47, back: 0.066, color: DEEP, hem: new Color3(0.76, 0.56, 0.22),
    }),
    flask,
    weapons: { greatsword, rapier, wand },
  };
}

type Attach = (bone: Bone) => void;

function buildTrunk(kit: ArmorKit, attach: Attach): void {
  kit
    .drum([0, 0, 0], [0.13, 0.1], [0.116, 0.088], 0.09, DARK)
    .drum([0, 0.036, 0], [0.128, 0.1], [0.124, 0.096], 0.026, LEATHER)
    .plate([0, 0.036, 0.05], [0.03, 0.008], [0.03, 0.008], 0.028, GOLD)
    // Faldones de la túnica, abiertos por delante.
    .plate([0.036, -0.048, 0.054], [0.068, 0.01], [0.056, 0.01], 0.15, TEAL, [-0.16, 0.16, 0.05])
    .plate([-0.036, -0.048, 0.054], [0.068, 0.01], [0.056, 0.01], 0.15, TEAL, [-0.16, -0.16, -0.05])
    .plate([0.074, -0.044, 0], [0.086, 0.01], [0.07, 0.01], 0.14, TEAL, [-0.2, 1.57, 0])
    .plate([-0.074, -0.044, 0], [0.086, 0.01], [0.07, 0.01], 0.14, TEAL, [-0.2, -1.57, 0])
    .plate([0, -0.052, -0.056], [0.13, 0.01], [0.1, 0.01], 0.16, TEAL, [-0.16, Math.PI, 0])
    .plate([0.041, -0.119, 0.066], [0.071, 0.012], [0.07, 0.012], 0.014, GOLD, [-0.16, 0.16, 0.05])
    .plate([-0.041, -0.119, 0.066], [0.071, 0.012], [0.07, 0.012], 0.014, GOLD, [-0.16, -0.16, -0.05])
    .plate([0.088, -0.108, 0], [0.09, 0.012], [0.088, 0.012], 0.014, GOLD, [-0.2, 1.57, 0])
    .plate([-0.088, -0.108, 0], [0.09, 0.012], [0.088, 0.012], 0.014, GOLD, [-0.2, -1.57, 0])
    .plate([0, -0.126, -0.068], [0.134, 0.012], [0.132, 0.012], 0.014, GOLD, [-0.16, Math.PI, 0])
    // Bolsa a la derecha y frasco de poción a la izquierda.
    .plate([0.078, 0.004, 0.026], [0.026, 0.044], [0.024, 0.038], 0.046, LEATHER, [0, 0, 0.12])
    .drum([-0.08, 0.0, 0.03], [0.03, 0.03], [0.034, 0.034], 0.034, GLASS, 7)
    .drum([-0.08, 0.026, 0.03], [0.018, 0.018], [0.016, 0.016], 0.02, WOOD, 6);
  attach("pelvis");

  kit
    .drum([0, 0.045, 0], [0.118, 0.09], [0.13, 0.098], 0.09, TEAL)
    .drum([0, 0.14, 0], [0.13, 0.098], [0.178, 0.116], 0.11, TEAL)
    .drum([0, 0.212, 0], [0.178, 0.116], [0.11, 0.096], 0.036, TEAL)
    // Pechera de cuero con cantos dorados y correa cruzada.
    .plate([0, 0.148, 0.053], [0.078, 0.014], [0.118, 0.018], 0.1, LEATHER, [0.1, 0, 0])
    .plate([0, 0.2, 0.057], [0.12, 0.016], [0.116, 0.016], 0.01, GOLD, [0.1, 0, 0])
    .plate([0, 0.098, 0.05], [0.074, 0.016], [0.078, 0.016], 0.01, GOLD, [0.1, 0, 0])
    .plate([0.012, 0.07, 0.051], [0.022, 0.01], [0.022, 0.01], 0.14, LEATHER, [0.02, 0, -0.9])
    .plate([0, 0.13, -0.057], [0.02, 0.01], [0.02, 0.01], 0.22, LEATHER, [0, 0, 0.75])
    // Brújula.
    .drum([0, 0.156, 0.066], [0.05, 0.05], [0.05, 0.05], 0.01, GOLD, 10, [1.67, 0, 0])
    .crystal([[0, 0.13, 0.071, 0.0008], [0, 0.156, 0.0735, 0.0058], [0, 0.182, 0.0705, 0.0008]])
    .crystal([[-0.018, 0.156, 0.072, 0.0008], [0, 0.156, 0.0735, 0.0045], [0.018, 0.156, 0.072, 0.0008]])
    // Bufanda, anudada a un lado y con las puntas a la espalda.
    .limb([[0, 0.21, 0, 0.022], [0, 0.275, 0.006, 0.022]], SKIN, 7)
    .drum([0, 0.232, 0.004], [0.128, 0.118], [0.1, 0.1], 0.03, CORAL, 9, [0.12, 0, 0.06])
    .drum([0, 0.252, 0.004], [0.108, 0.106], [0.082, 0.086], 0.026, CORAL, 9, [0.05, 0, -0.08])
    .dome([0.04, 0.238, -0.046], [0.034, 0.032, 0.03], CORAL)
    .limb([[0.04, 0.236, -0.05, 0.012], [0.052, 0.17, -0.088, 0.017], [0.05, 0.09, -0.098, 0.006]], CORAL, 4)
    .limb([[0.036, 0.236, -0.05, 0.01], [0.024, 0.19, -0.086, 0.014], [0.018, 0.13, -0.096, 0.005]], CORAL, 4);
  attach("torso");
}

function buildHead(kit: ArmorKit, attach: Attach): void {
  kit
    .dome([0, 0.07, 0.004], [0.09, 0.118, 0.1], SKIN)
    .limb([[0, 0.032, 0.03, 0.02], [0, 0.022, 0.04, 0.008]], SKIN, 6)
    .limb([[0, 0.077, 0.05, 0.004], [0, 0.058, 0.061, 0.007]], SKIN, 4)
    .dome([0.02, 0.077, 0.0475], [0.013, 0.012, 0.008], DARK)
    .dome([-0.02, 0.077, 0.0475], [0.013, 0.012, 0.008], DARK)
    .plate([0.021, 0.089, 0.049], [0.022, 0.006], [0.022, 0.006], 0.005, HAIR, [0, 0.2, 0.1])
    .plate([-0.021, 0.089, 0.049], [0.022, 0.006], [0.022, 0.006], 0.005, HAIR, [0, -0.2, -0.1])
    // Flequillo que asoma por la capucha.
    .limb([[0.03, 0.125, 0.03, 0.02], [0.012, 0.112, 0.052, 0.012], [-0.012, 0.094, 0.058, 0.002]], HAIR, 5)
    .limb([[0.01, 0.13, 0.03, 0.02], [0.036, 0.108, 0.044, 0.012], [0.046, 0.08, 0.042, 0.002]], HAIR, 5)
    .limb([[-0.02, 0.128, 0.028, 0.018], [-0.038, 0.104, 0.04, 0.011], [-0.046, 0.074, 0.036, 0.002]], HAIR, 5)
    // Capucha con el borde dorado y la punta caída.
    .dome([0, 0.078, -0.018], [0.128, 0.156, 0.126], DEEP)
    .limb([[0, 0.13, -0.05, 0.045], [0, 0.1, -0.1, 0.026], [0, 0.045, -0.128, 0.004]], DEEP, 6)
    .drum([0, 0.016, -0.01], [0.13, 0.116], [0.118, 0.11], 0.03, DEEP, 9)
    .limb([[0.044, 0.012, 0.036, 0.009], [0.06, 0.06, 0.03, 0.0105], [0.05, 0.116, 0.028, 0.0105], [0.02, 0.15, 0.03, 0.0105], [-0.02, 0.15, 0.03, 0.0105], [-0.05, 0.116, 0.028, 0.0105], [-0.06, 0.06, 0.03, 0.0105], [-0.044, 0.012, 0.036, 0.009]], TEAL, 5)
    .limb([[0.05, 0.02, 0.045, 0.0035], [0.064, 0.062, 0.039, 0.0038], [0.053, 0.119, 0.037, 0.0038], [0.021, 0.155, 0.039, 0.0038], [-0.021, 0.155, 0.039, 0.0038], [-0.053, 0.119, 0.037, 0.0038], [-0.064, 0.062, 0.039, 0.0038], [-0.05, 0.02, 0.045, 0.0035]], GOLD, 4);
  attach("head");
}

function buildLimbs(kit: ArmorKit, attach: Attach): void {
  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    kit.limb([[0, 0.006, 0, 0.034], [0, -0.075, 0, 0.034], [0, -0.16, 0, 0.026]], IVORY, 7);
    if (side === "L") {
      // Solo el hombro que va por delante lleva armadura.
      kit
        .dome([-0.012, 0.008, 0], [0.104, 0.08, 0.106], GOLD, [0, 0, 0.28])
        .drum([-0.018, -0.026, 0], [0.09, 0.096], [0.1, 0.104], 0.026, STEEL, 8, [0, 0, -0.14])
        .drum([-0.014, -0.05, 0], [0.078, 0.084], [0.088, 0.094], 0.022, GOLD, 8, [0, 0, -0.1]);
    } else {
      kit
        .dome([0.008, 0.004, 0], [0.082, 0.07, 0.086], TEAL, [0, 0, -0.2])
        .drum([0.01, -0.03, 0], [0.076, 0.08], [0.082, 0.086], 0.012, GOLD, 8, [0, 0, 0.12]);
    }
    attach(`upperArm${side}`);

    kit
      .limb([[0, 0.004, 0, 0.027], [0, -0.06, 0, 0.028], [0, -0.15, 0, 0.02]], IVORY, 7)
      .drum([0, -0.095, 0], [0.046, 0.05], [0.062, 0.064], 0.078, LEATHER, 7)
      .drum([0, -0.057, 0], [0.064, 0.066], [0.064, 0.066], 0.01, GOLD, 7)
      .drum([0, -0.134, 0], [0.048, 0.052], [0.048, 0.052], 0.01, GOLD, 7)
      .plate([0, -0.158, 0.002], [0.036, 0.04], [0.04, 0.044], 0.036, LEATHER)
      // Dedos cerrados sobre la empuñadura.
      .plate([0, -0.175, 0.012], [0.034, 0.028], [0.036, 0.034], 0.024, LEATHER)
      .limb([[sign * -0.018, -0.158, 0.014, 0.008], [sign * -0.008, -0.172, 0.028, 0.006]], LEATHER, 5);
    attach(`forearm${side}`);

    kit
      .limb([[0, 0.012, 0, 0.05], [0, -0.1, 0.002, 0.046], [0, -0.245, 0, 0.034]], DARK, 7)
      .drum([0, -0.13, 0], [0.09, 0.092], [0.094, 0.096], 0.016, LEATHER, 7, [0, 0, sign * 0.1]);
    attach(`thigh${side}`);

    kit
      .limb([[0, 0, 0, 0.034], [0, -0.07, -0.004, 0.036], [0, -0.235, 0, 0.026]], DARK, 7)
      .drum([0, -0.142, -0.002], [0.06, 0.064], [0.084, 0.088], 0.17, LEATHER, 8)
      .drum([0, -0.058, -0.002], [0.086, 0.09], [0.094, 0.098], 0.022, IVORY, 8)
      .dome([0, 0.002, 0.018], [0.062, 0.07, 0.052], GOLD)
      .drum([0, -0.19, 0], [0.066, 0.07], [0.068, 0.072], 0.012, GOLD, 8);
    attach(`shin${side}`);

    kit
      .dome([0, 0.002, -0.006], [0.06, 0.058, 0.074], LEATHER)
      .plate([0, -0.02, 0.022], [0.058, 0.12], [0.046, 0.078], 0.034, LEATHER)
      .dome([0, -0.022, 0.066], [0.056, 0.034, 0.05], LEATHER)
      .plate([0, -0.036, 0.024], [0.064, 0.136], [0.062, 0.132], 0.008, DARK);
    attach(`foot${side}`);
  }
}

/** Hoja ancha y pesada con runas a lo largo del vaceo. */
function buildGreatsword(kit: ArmorKit): void {
  kit
    .limb([[0, 0, -0.125, 0.0095], [0, 0, 0.05, 0.011]], LEATHER, 6)
    .dome([0, 0, -0.136], [0.036, 0.036, 0.03], GOLD)
    .limb([[0, -0.115, 0.085, 0.005], [0, -0.07, 0.06, 0.012], [0, 0, 0.056, 0.017], [0, 0.07, 0.06, 0.012], [0, 0.115, 0.085, 0.005]], GOLD, 5)
    .blade([[0.06, 0.07, 0], [0.13, 0.088, 0], [0.5, 0.08, 0], [0.76, 0.074, 0], [0.88, 0.002, 0]], 0.019, STEEL)
    .blade([[0.06, 0.03, 0], [0.42, 0.022, 0], [0.5, 0.002, 0]], 0.026, DARK)
    .crystal([[0, 0, 0.1, 0.0125], [0, 0, 0.14, 0.0135], [0, 0, 0.15, 0.002]])
    .crystal([[0, 0, 0.17, 0.0125], [0, 0, 0.22, 0.0132], [0, 0, 0.23, 0.002]])
    .crystal([[0, 0, 0.25, 0.012], [0, 0, 0.31, 0.0125], [0, 0, 0.32, 0.002]])
    .crystal([[0, 0, 0.34, 0.0115], [0, 0, 0.41, 0.011], [0, 0, 0.43, 0.001]]);
}

/** Hoja fina de cazoleta dorada. */
function buildRapier(kit: ArmorKit): void {
  kit
    .limb([[0, 0, -0.05, 0.0085], [0, 0, 0.03, 0.0085]], LEATHER, 6)
    .dome([0, 0, -0.058], [0.024, 0.024, 0.024], GOLD)
    .dome([0, 0, 0.038], [0.074, 0.074, 0.03], GOLD)
    .limb([[-0.056, 0, 0.034, 0.0045], [0.056, 0, 0.034, 0.0045]], GOLD, 5)
    .limb([[0, -0.034, 0.04, 0.0045], [0, -0.046, 0, 0.0045], [0, -0.03, -0.045, 0.0045]], GOLD, 5)
    .blade([[0.045, 0.017, 0], [0.45, 0.012, 0], [0.7, 0.008, 0], [0.74, 0.001, 0]], 0.0085, STEEL.scale(1.15))
    .crystal([[0, 0, 0.055, 0.0062], [0, 0, 0.2, 0.0052], [0, 0, 0.26, 0.001]]);
}

/** Rama viva y retorcida que sujeta un cristal entre sus brotes. */
function buildWand(kit: ArmorKit): void {
  const leaf = new Color3(0.36, 0.62, 0.24);
  kit
    .limb([[0, 0, -0.17, 0.007], [0.004, -0.003, -0.08, 0.0105], [0, 0, 0.02, 0.0115], [-0.006, 0.005, 0.13, 0.0115], [0.004, -0.004, 0.24, 0.013], [0, 0, 0.33, 0.0165]], WOOD, 6)
    .limb([[-0.005, 0.004, 0.1, 0.008], [-0.022, 0.018, 0.15, 0.005], [-0.026, 0.03, 0.19, 0.001]], WOOD, 4)
    .drum([0, 0, 0.03], [0.03, 0.03], [0.03, 0.03], 0.012, GOLD, 7, [Math.PI / 2, 0, 0])
    .drum([0, 0, -0.05], [0.027, 0.027], [0.027, 0.027], 0.01, GOLD, 7, [Math.PI / 2, 0, 0])
    .plate([-0.03, 0.036, 0.185], [0.002, 0.02], [0.002, 0.004], 0.026, leaf, [0.5, 0.3, 0.5])
    .plate([-0.012, 0.03, 0.17], [0.002, 0.016], [0.002, 0.003], 0.022, leaf, [-0.6, 0.2, -0.3]);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    const at = (radius: number, z: number, width: number): [number, number, number, number] => 
      [Math.cos(angle + z) * radius, Math.sin(angle + z) * radius, z, width];
    kit.limb([at(0.006, 0.32, 0.009), at(0.036, 0.37, 0.0085), at(0.04, 0.42, 0.0065), at(0.018, 0.475, 0.001)], WOOD, 5);
  }
  kit.crystal([[0, 0, 0.35, 0.004], [0, 0, 0.39, 0.0235], [0, 0, 0.41, 0.0235], [0, 0, 0.465, 0.001]], 6);
}
