import { Color3, type Mesh, type Scene, StandardMaterial } from "@babylonjs/core";
import { ArmorKit } from "./ArmorKit";
import type { BossId } from "./BossTypes";
import { Cape } from "./Cape";
import type { KnightProportions, KnightRig } from "./KnightRig";

export interface KnightModel {
  armor: Mesh[];
  /** Metal y tela; se tiñe según el estado. */
  armorMaterial: StandardMaterial;
  /** Grietas, ojos y huecos: la corrupción. */
  energyMaterial: StandardMaterial;
  /** Vetas de la hoja, que avisan del tipo de golpe. */
  edgeMaterial: StandardMaterial;
  cape: Cape;
  /** Principio y final de la hoja, en metros desde la empuñadura. */
  blade: { from: number; to: number };
}

export const KNIGHT_PROPORTIONS: Record<BossId, Omit<KnightProportions, "height">> = {
  swiftKnight: {
    hipHeight: 0.51, hipWidth: 0.062, thigh: 0.25, shin: 0.235, ankle: 0.04,
    waist: 0.055, shoulderHeight: 0.235, shoulderWidth: 0.108, upperArm: 0.165, forearm: 0.17,
    neckHeight: 0.285, neckForward: 0.012, gripSpacing: 0.075,
  },
  colossalKnight: {
    hipHeight: 0.43, hipWidth: 0.09, thigh: 0.205, shin: 0.195, ankle: 0.045,
    waist: 0.05, shoulderHeight: 0.255, shoulderWidth: 0.17, upperArm: 0.19, forearm: 0.2,
    neckHeight: 0.29, neckForward: 0.055, gripSpacing: 0.12,
  },
};

/** Oscuridad que se ve entre las piezas: dentro no hay nadie. */
const VOID = new Color3(0.045, 0.035, 0.07);

/** Construye la armadura sobre el esqueleto. */
export function createKnightModel(id: BossId, name: string, scene: Scene, rig: KnightRig): KnightModel {
  const armorMaterial = new StandardMaterial(`${name}ArmorMat`, scene);
  armorMaterial.specularColor = new Color3(0.32, 0.32, 0.36);
  armorMaterial.specularPower = 28;
  const createGlow = (suffix: string): StandardMaterial => {
    const material = new StandardMaterial(`${name}${suffix}`, scene);
    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.disableLighting = true;
    material.fogEnabled = false;
    return material;
  };
  const energyMaterial = createGlow("EnergyMat");
  const edgeMaterial = createGlow("EdgeMat");
  const { height } = rig.proportions;
  const kit = new ArmorKit(scene, height, id === "swiftKnight" ? 41 : 97);
  const armor: Mesh[] = [];
  const attach = (bone: keyof KnightRig["bones"], energy = energyMaterial): void => {
    const [plates] = kit.attach(`${name}_${bone}Mesh`, rig.bones[bone], armorMaterial, energy);
    armor.push(plates);
  };

  if (id === "swiftKnight") buildSwift(kit, attach, edgeMaterial);
  else buildColossal(kit, attach, edgeMaterial);

  const isSwift = id === "swiftKnight";
  return {
    armor,
    armorMaterial,
    energyMaterial,
    edgeMaterial,
    cape: new Cape(`${name}Cape`, scene, rig, isSwift
      ? { width: 0.085, bottomWidth: 0.15, length: 0.6, back: 0.075, color: new Color3(0.4, 0.07, 0.13) }
      : { width: 0.15, bottomWidth: 0.2, length: 0.52, back: 0.15, color: new Color3(0.23, 0.17, 0.27) }),
    blade: isSwift ? { from: 0.08 * height, to: 0.73 * height } : { from: 0.12 * height, to: 0.76 * height },
  };
}

type Attach = (bone: keyof KnightRig["bones"], energy?: StandardMaterial) => void;

/** Elegante y afilado: yelmo alado con penacho, hombreras desiguales y capa hecha jirones. */
function buildSwift(kit: ArmorKit, attach: Attach, edge: StandardMaterial): void {
  const steel = new Color3(0.6, 0.64, 0.73);
  const dark = new Color3(0.3, 0.32, 0.4);
  const gold = new Color3(0.78, 0.6, 0.28);
  const cloth = new Color3(0.42, 0.08, 0.14);
  const leather = new Color3(0.22, 0.15, 0.14);

  kit
    .drum([0, 0.01, 0], [0.12, 0.09], [0.1, 0.08], 0.09, VOID)
    .drum([0, 0.036, 0], [0.142, 0.112], [0.138, 0.108], 0.02, gold)
    // Escarcelas; falta una y otra está partida.
    .plate([0.05, -0.035, 0.05], [0.07, 0.012], [0.05, 0.012], 0.12, steel, [-0.2, 0.5, 0])
    .plate([-0.05, -0.02, 0.05], [0.062, 0.012], [0.05, 0.012], 0.085, steel, [-0.2, -0.5, 0.06])
    .plate([0.08, -0.04, -0.005], [0.075, 0.012], [0.05, 0.012], 0.13, dark, [-0.24, 1.57, 0])
    .plate([-0.08, -0.04, -0.005], [0.075, 0.012], [0.05, 0.012], 0.13, dark, [-0.24, -1.57, 0])
    .plate([0.045, -0.035, -0.055], [0.066, 0.012], [0.05, 0.012], 0.12, steel, [-0.2, 2.6, 0])
    .plate([0, -0.09, 0.062], [0.036, 0.006], [0.05, 0.006], 0.22, cloth, [-0.06, 0, 0])
    .glow([[-0.05, 0.012, 0.045], [-0.02, 0.0, 0.052], [0.02, 0.01, 0.05]], 0.0035);
  attach("pelvis");

  kit
    .drum([0, 0.035, 0], [0.095, 0.075], [0.115, 0.085], 0.1, VOID)
    .drum([0, 0.025, 0], [0.126, 0.1], [0.132, 0.104], 0.02, dark)
    .drum([0, 0.056, 0], [0.132, 0.102], [0.142, 0.108], 0.02, steel, 8, [0.05, 0, 0.07])
    .drum([0, 0.15, 0], [0.14, 0.108], [0.205, 0.138], 0.135, steel)
    .drum([0, 0.22, 0], [0.205, 0.138], [0.13, 0.11], 0.035, steel)
    // Quilla central y ribete, restos de los adornos.
    .plate([0, 0.15, 0.066], [0.016, 0.03], [0.034, 0.03], 0.13, gold, [0.12, 0, 0])
    .plate([0.052, 0.185, 0.063], [0.055, 0.016], [0.07, 0.016], 0.055, dark, [0.1, 0.32, -0.12])
    .plate([-0.052, 0.178, 0.061], [0.05, 0.016], [0.07, 0.016], 0.05, dark, [0.06, -0.32, 0.3])
    .drum([0, 0.25, 0], [0.108, 0.1], [0.08, 0.082], 0.045, gold)
    .drum([0, 0.262, 0], [0.066, 0.066], [0.06, 0.06], 0.05, VOID)
    .glow([[-0.028, 0.205, 0.071], [-0.045, 0.17, 0.066], [-0.03, 0.14, 0.063], [-0.052, 0.105, 0.052]], 0.0042)
    .glow([[-0.03, 0.14, 0.063], [-0.008, 0.12, 0.074]], 0.0034)
    .glow([[0.06, 0.13, 0.05], [0.074, 0.16, 0.046], [0.066, 0.196, 0.056]], 0.0036)
    .glow([[-0.04, 0.078, 0.042], [0, 0.084, 0.054], [0.04, 0.078, 0.042]], 0.0045)
    .glow([[0.03, 0.2, -0.064], [0.012, 0.16, -0.062], [0.034, 0.12, -0.054]], 0.0042);
  attach("torso");

  kit
    .limb([[0, -0.03, 0, 0.026], [0, 0.05, 0.005, 0.03]], VOID)
    .dome([0, 0.075, -0.002], [0.112, 0.138, 0.136], steel)
    .plate([0, 0.032, 0.012], [0.06, 0.06], [0.104, 0.1], 0.05, dark)
    // Visera en pico.
    .limb([[0, 0.052, 0.025, 0.05], [0, 0.036, 0.1, 0.006]], steel, 6)
    .plate([0, 0.083, 0.052], [0.104, 0.034], [0.1, 0.03], 0.015, VOID)
    .plate([0, 0.1, 0.053], [0.106, 0.036], [0.09, 0.028], 0.018, gold, [0.12, 0, 0])
    .plate([0, 0.147, -0.004], [0.014, 0.13], [0.006, 0.08], 0.03, gold)
    // Penacho.
    .limb([[0, 0.15, 0.03, 0.012], [0, 0.205, -0.015, 0.024], [0, 0.2, -0.085, 0.024], [0, 0.13, -0.14, 0.016], [0, 0.05, -0.155, 0.003]], cloth, 5)
    // Ala izquierda entera y derecha partida.
    .limb([[-0.055, 0.075, 0, 0.012], [-0.082, 0.135, -0.03, 0.013], [-0.088, 0.215, -0.075, 0.002]], gold, 4)
    .limb([[-0.056, 0.068, -0.01, 0.01], [-0.082, 0.115, -0.045, 0.011], [-0.09, 0.17, -0.095, 0.002]], gold, 4)
    .limb([[-0.056, 0.06, -0.02, 0.009], [-0.078, 0.09, -0.055, 0.01], [-0.086, 0.12, -0.105, 0.002]], gold, 4)
    .limb([[0.055, 0.075, 0, 0.012], [0.078, 0.122, -0.024, 0.011]], gold, 4)
    .limb([[0.056, 0.062, -0.015, 0.01], [0.08, 0.095, -0.05, 0.007]], gold, 4)
    .glow([[-0.044, 0.083, 0.066], [-0.014, 0.081, 0.073]], 0.0052)
    .glow([[0.044, 0.083, 0.066], [0.014, 0.081, 0.073]], 0.0052)
    .glow([[0.03, 0.142, 0.034], [0.046, 0.115, 0.03], [0.038, 0.098, 0.044]], 0.003);
  attach("head");

  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    const isLeft = side === "L";
    const size = isLeft ? 1.18 : 0.95;
    kit
      .limb([[0, 0, 0, 0.033], [0, -0.165, 0, 0.026]], VOID)
      .dome([sign * 0.012, 0.004, 0], [0.118 * size, 0.1 * size, 0.124 * size], steel, [0, 0, sign * -0.25])
      .drum([sign * 0.016, -0.036, 0], [0.1 * size, 0.108 * size], [0.112 * size, 0.118 * size], 0.028, dark, 8, [0, 0, sign * 0.12])
      .drum([sign * 0.012, -0.064, 0], [0.082 * size, 0.09 * size], [0.096 * size, 0.102 * size], 0.026, gold, 8, [0, 0, sign * 0.1])
      .drum([0, -0.115, 0], [0.062, 0.066], [0.07, 0.074], 0.056, dark, 7);
    if (isLeft) {
      kit
        .limb([[-0.05, 0.04, 0.01, 0.018], [-0.085, 0.095, 0, 0.012], [-0.088, 0.15, -0.012, 0.001]], gold, 5)
        .limb([[-0.055, 0.03, -0.03, 0.014], [-0.09, 0.07, -0.05, 0.009], [-0.098, 0.115, -0.066, 0.001]], gold, 5);
    }
    kit.glow([[sign * 0.05, 0.03, 0.044], [sign * 0.066, 0, 0.04], [sign * 0.056, -0.022, 0.05]], 0.0036);
    attach(`upperArm${side}`);

    kit
      .limb([[0, 0.01, 0, 0.026], [0, -0.17, 0, 0.022]], VOID)
      .dome([0, 0, -0.008], [0.064, 0.066, 0.07], gold)
      .limb([[0, 0, -0.03, 0.016], [0, 0.012, -0.075, 0.001]], gold, 5)
      .drum([0, -0.088, 0], [0.054, 0.058], [0.074, 0.078], 0.11, steel, 7)
      .drum([0, -0.143, 0], [0.066, 0.068], [0.056, 0.06], 0.016, gold, 7)
      .plate([0, -0.172, 0.004], [0.044, 0.05], [0.05, 0.058], 0.05, dark)
      .glow([[0.02, -0.05, 0.034], [0.008, -0.08, 0.034], [0.022, -0.115, 0.03]], 0.0032);
    attach(`forearm${side}`);

    kit
      .limb([[0, 0.01, 0, 0.044], [0, -0.25, 0, 0.034]], VOID)
      .drum([0, -0.1, 0.004], [0.084, 0.09], [0.106, 0.112], 0.15, steel, 7)
      .drum([0, -0.185, 0.004], [0.088, 0.094], [0.08, 0.086], 0.016, gold, 7)
      .glow([[sign * 0.03, -0.05, 0.048], [sign * 0.012, -0.09, 0.05], [sign * 0.032, -0.13, 0.042]], 0.0034);
    attach(`thigh${side}`);

    kit
      .limb([[0, 0, 0, 0.034], [0, -0.235, 0, 0.026]], VOID)
      .dome([0, 0, 0.012], [0.078, 0.082, 0.086], gold)
      .limb([[0, 0.008, 0.045, 0.02], [0, 0.03, 0.085, 0.001]], gold, 5)
      .drum([0, -0.125, 0.002], [0.062, 0.068], [0.09, 0.094], 0.17, steel, 7)
      .plate([0, -0.125, 0.043], [0.012, 0.014], [0.018, 0.018], 0.16, gold, [-0.06, 0, 0]);
    attach(`shin${side}`);

    kit
      .dome([0, 0.002, -0.004], [0.066, 0.06, 0.08], dark)
      .plate([0, -0.02, 0.024], [0.066, 0.13], [0.05, 0.08], 0.038, steel)
      .limb([[0, -0.022, 0.07, 0.026], [0, -0.032, 0.135, 0.002]], steel, 5);
    attach(`foot${side}`);
  }

  kit
    .limb([[0, 0, -0.095, 0.011], [0, 0, 0.055, 0.012]], leather, 6)
    .dome([0, 0, -0.105], [0.034, 0.034, 0.034], gold)
    .limb([[0, -0.085, 0.085, 0.004], [0, -0.05, 0.062, 0.012], [0, 0, 0.056, 0.015], [0, 0.05, 0.062, 0.012], [0, 0.085, 0.085, 0.004]], gold, 5)
    // Hoja mellada: los tramos no terminan de encajar.
    .blade([[0.06, 0.05, 0], [0.24, 0.046, 0], [0.245, 0.038, 0.004], [0.4, 0.042, 0.001], [0.405, 0.034, -0.004], [0.6, 0.034, 0], [0.73, 0.002, 0]], 0.014, new Color3(0.72, 0.75, 0.84))
    .glow([[0, 0, 0.075], [0.0005, 0.004, 0.2], [0, -0.004, 0.33], [0.0005, 0.003, 0.46], [0, 0, 0.6]], 0.0095);
  attach("sword", edge);
}

/** Montaña de placas de hierro superpuestas, con corona rota y lanzas clavadas en la espalda. */
function buildColossal(kit: ArmorKit, attach: Attach, edge: StandardMaterial): void {
  const iron = new Color3(0.42, 0.4, 0.44);
  const dark = new Color3(0.25, 0.24, 0.29);
  const gold = new Color3(0.66, 0.49, 0.24);
  const rust = new Color3(0.44, 0.3, 0.24);
  const cloth = new Color3(0.26, 0.19, 0.3);
  const wood = new Color3(0.4, 0.29, 0.2);

  kit
    .drum([0, 0.005, 0], [0.2, 0.16], [0.18, 0.15], 0.11, VOID)
    .drum([0, 0.045, 0], [0.25, 0.2], [0.24, 0.195], 0.032, gold)
    .plate([0.075, -0.05, 0.088], [0.11, 0.022], [0.09, 0.022], 0.16, iron, [-0.22, 0.42, 0])
    .plate([-0.075, -0.035, 0.088], [0.1, 0.022], [0.09, 0.022], 0.12, rust, [-0.26, -0.42, 0.1])
    .plate([0.128, -0.055, 0], [0.13, 0.022], [0.09, 0.022], 0.18, dark, [-0.26, 1.57, 0])
    .plate([-0.128, -0.055, 0], [0.13, 0.022], [0.09, 0.022], 0.18, iron, [-0.26, -1.57, 0])
    .plate([0.075, -0.045, -0.09], [0.11, 0.022], [0.09, 0.022], 0.15, iron, [-0.2, 2.7, 0])
    .plate([-0.075, -0.045, -0.09], [0.11, 0.022], [0.09, 0.022], 0.15, dark, [-0.2, -2.7, 0])
    .plate([0, -0.12, 0.106], [0.07, 0.01], [0.1, 0.01], 0.28, cloth, [-0.05, 0, 0])
    .glow([[-0.09, 0.02, 0.075], [-0.03, 0.005, 0.088], [0.03, 0.022, 0.088], [0.09, 0.01, 0.07]], 0.006);
  attach("pelvis");

  kit
    .drum([0, 0.035, 0], [0.2, 0.16], [0.24, 0.19], 0.12, VOID)
    .drum([0, 0.022, 0], [0.25, 0.2], [0.26, 0.21], 0.03, dark)
    .drum([0, 0.066, 0], [0.26, 0.21], [0.285, 0.225], 0.03, iron, 8, [0.06, 0, 0.06])
    .drum([0, 0.175, 0.005], [0.285, 0.225], [0.4, 0.28], 0.17, iron)
    .drum([0, 0.28, 0], [0.4, 0.28], [0.24, 0.2], 0.05, dark)
    // Joroba de placas a la espalda.
    .dome([0, 0.235, -0.09], [0.34, 0.2, 0.2], iron, [0.2, 0, 0])
    .plate([0, 0.15, -0.135], [0.12, 0.03], [0.2, 0.03], 0.15, dark, [-0.15, 0, 0])
    // Petos superpuestos; el izquierdo está arrancado y deja ver el hueco.
    .plate([0.088, 0.205, 0.122], [0.13, 0.03], [0.17, 0.03], 0.12, iron, [0.1, 0.3, -0.06])
    .plate([0.07, 0.122, 0.116], [0.12, 0.028], [0.14, 0.028], 0.08, dark, [-0.05, 0.26, 0.05])
    .plate([-0.12, 0.238, 0.108], [0.09, 0.03], [0.14, 0.03], 0.06, rust, [0.16, -0.34, 0.28])
    .dome([-0.085, 0.155, 0.1], [0.15, 0.14, 0.075], VOID)
    .plate([0, 0.19, 0.142], [0.022, 0.03], [0.05, 0.03], 0.17, gold, [0.06, 0, 0])
    .drum([0, 0.3, 0.02], [0.23, 0.21], [0.19, 0.18], 0.055, gold)
    .drum([0, 0.31, 0.03], [0.13, 0.13], [0.12, 0.12], 0.07, VOID)
    // Lanzas rotas de combates que nadie recuerda.
    .limb([[0.09, 0.24, -0.13, 0.009], [0.17, 0.46, -0.3, 0.008]], wood, 5)
    .limb([[-0.06, 0.22, -0.15, 0.009], [-0.04, 0.42, -0.36, 0.008], [-0.03, 0.44, -0.375, 0.001]], wood, 5)
    .limb([[-0.13, 0.26, -0.1, 0.008], [-0.24, 0.4, -0.22, 0.007]], wood, 5)
    .glow([[-0.13, 0.2, 0.128], [-0.09, 0.165, 0.14], [-0.115, 0.13, 0.132], [-0.06, 0.1, 0.128]], 0.009)
    .glow([[-0.09, 0.165, 0.14], [-0.045, 0.185, 0.136]], 0.007)
    .glow([[-0.115, 0.13, 0.132], [-0.145, 0.105, 0.112]], 0.006)
    .glow([[0.15, 0.26, 0.112], [0.12, 0.2, 0.128], [0.15, 0.15, 0.116]], 0.006)
    .glow([[0.06, 0.29, -0.16], [0.02, 0.24, -0.185], [0.07, 0.18, -0.178], [0.04, 0.12, -0.155]], 0.008)
    .glow([[-0.1, 0.084, 0.082], [0, 0.09, 0.112], [0.1, 0.084, 0.082]], 0.007);
  attach("torso");

  kit
    .limb([[0, -0.05, -0.02, 0.055], [0, 0.03, 0, 0.05]], VOID)
    .drum([0, 0.062, 0.004], [0.13, 0.142], [0.118, 0.13], 0.125, iron, 8)
    .drum([0, 0.135, 0.004], [0.118, 0.13], [0.05, 0.06], 0.03, dark, 8)
    .drum([0, 0.004, 0.006], [0.146, 0.158], [0.132, 0.144], 0.022, gold, 8)
    .drum([0, 0.116, 0.004], [0.136, 0.148], [0.14, 0.152], 0.022, gold, 8)
    // Rendija en cruz.
    .plate([0, 0.078, 0.066], [0.112, 0.02], [0.112, 0.02], 0.017, VOID)
    .plate([0, 0.048, 0.07], [0.015, 0.02], [0.015, 0.02], 0.06, VOID)
    .plate([0, 0.1, 0.072], [0.03, 0.016], [0.02, 0.014], 0.03, gold)
    // Corona: algunas puntas se han roto.
    .limb([[0, 0.12, 0.076, 0.013], [0, 0.205, 0.088, 0.001]], gold, 4)
    .limb([[0.052, 0.12, 0.05, 0.012], [0.066, 0.186, 0.06, 0.001]], gold, 4)
    .limb([[-0.052, 0.12, 0.05, 0.012], [-0.058, 0.148, 0.054, 0.008]], gold, 4)
    .limb([[0.07, 0.12, -0.012, 0.012], [0.088, 0.17, -0.014, 0.001]], gold, 4)
    .limb([[-0.07, 0.12, -0.012, 0.012], [-0.09, 0.19, -0.014, 0.001]], gold, 4)
    .limb([[0.034, 0.12, -0.064, 0.012], [0.04, 0.145, -0.074, 0.007]], gold, 4)
    .limb([[-0.034, 0.12, -0.064, 0.012], [-0.044, 0.18, -0.08, 0.001]], gold, 4)
    .glow([[-0.046, 0.078, 0.0755], [-0.016, 0.076, 0.079]], 0.0072)
    .glow([[0.046, 0.078, 0.0755], [0.016, 0.076, 0.079]], 0.0072)
    .glow([[-0.03, 0.11, 0.072], [-0.044, 0.05, 0.07], [-0.03, 0.02, 0.074]], 0.0032);
  attach("head");

  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    const isLeft = side === "L";
    kit
      .limb([[0, 0, 0, 0.06], [0, -0.19, 0, 0.05]], VOID)
      .dome([sign * 0.03, 0.03, 0], [0.235, 0.17, 0.24], iron, [0, 0, sign * -0.3])
      .drum([sign * 0.038, -0.03, 0], [0.205, 0.215], [0.225, 0.232], 0.05, dark, 8, [0, 0, sign * 0.14])
      .drum([sign * 0.032, -0.078, 0], [0.175, 0.185], [0.198, 0.206], 0.046, isLeft ? iron : rust, 8, [0, 0, sign * 0.12])
      .drum([sign * 0.03, 0.062, 0], [0.2, 0.205], [0.17, 0.176], 0.018, gold, 8, [0, 0, sign * -0.3])
      .drum([0, -0.135, 0], [0.12, 0.125], [0.13, 0.135], 0.07, dark, 7);
    if (isLeft) {
      kit
        .limb([[-0.085, 0.07, 0.03, 0.03], [-0.15, 0.13, 0.03, 0.022], [-0.175, 0.215, 0.015, 0.001]], gold, 5)
        .limb([[-0.09, 0.055, -0.055, 0.026], [-0.155, 0.095, -0.075, 0.018], [-0.19, 0.16, -0.1, 0.001]], gold, 5);
    } else {
      kit.limb([[0.085, 0.07, 0.02, 0.03], [0.12, 0.105, 0.02, 0.02]], gold, 5);
    }
    kit
      .glow([[sign * 0.06, 0.09, 0.082], [sign * 0.09, 0.05, 0.1], [sign * 0.07, 0.01, 0.112], [sign * 0.1, -0.03, 0.095]], 0.007)
      .glow([[sign * 0.09, 0.05, 0.1], [sign * 0.13, 0.03, 0.07]], 0.005);
    attach(`upperArm${side}`);

    kit
      .limb([[0, 0.02, 0, 0.05], [0, -0.2, 0, 0.044]], VOID)
      .dome([0, 0, -0.01], [0.125, 0.125, 0.135], gold)
      .limb([[0, 0.005, -0.055, 0.03], [0, 0.03, -0.12, 0.001]], gold, 5)
      .drum([0, -0.105, 0], [0.112, 0.118], [0.15, 0.156], 0.13, iron, 8)
      .drum([0, -0.168, 0], [0.134, 0.138], [0.118, 0.122], 0.022, gold, 8)
      .plate([0, -0.205, 0.004], [0.09, 0.095], [0.1, 0.108], 0.066, dark)
      .plate([0, -0.215, 0.05], [0.082, 0.03], [0.09, 0.03], 0.034, iron, [0.3, 0, 0])
      .glow([[0.03, -0.055, 0.072], [0.008, -0.1, 0.07], [0.04, -0.14, 0.058]], 0.006);
    attach(`forearm${side}`);

    kit
      .limb([[0, 0.02, 0, 0.08], [0, -0.205, 0, 0.062]], VOID)
      .drum([0, -0.085, 0.004], [0.155, 0.165], [0.185, 0.195], 0.14, iron, 8)
      .drum([0, -0.16, 0.004], [0.165, 0.172], [0.15, 0.158], 0.024, dark, 8)
      .glow([[sign * 0.05, -0.03, 0.084], [sign * 0.02, -0.075, 0.088], [sign * 0.055, -0.12, 0.074]], 0.006);
    attach(`thigh${side}`);

    kit
      .limb([[0, 0, 0, 0.06], [0, -0.195, 0, 0.05]], VOID)
      .dome([0, 0, 0.022], [0.145, 0.14, 0.15], gold)
      .limb([[0, 0.012, 0.08, 0.034], [0, 0.045, 0.14, 0.001]], gold, 5)
      .drum([0, -0.11, 0.002], [0.13, 0.14], [0.168, 0.174], 0.15, iron, 8)
      .plate([0, -0.11, 0.08], [0.028, 0.02], [0.04, 0.026], 0.14, gold, [-0.08, 0, 0])
      .glow([[sign * 0.055, -0.07, 0.066], [sign * 0.035, -0.11, 0.07], [sign * 0.058, -0.15, 0.054]], 0.005);
    attach(`shin${side}`);

    kit
      .dome([0, 0.004, -0.006], [0.13, 0.1, 0.15], dark)
      .plate([0, -0.022, 0.03], [0.14, 0.24], [0.105, 0.15], 0.046, iron)
      .plate([0, -0.026, 0.13], [0.12, 0.06], [0.08, 0.03], 0.034, gold);
    attach(`foot${side}`);
  }

  kit
    .limb([[0, 0, -0.17, 0.016], [0, 0, 0.09, 0.018]], new Color3(0.2, 0.14, 0.12), 6)
    .dome([0, 0, -0.185], [0.055, 0.055, 0.055], gold)
    .limb([[0, -0.13, 0.115, 0.014], [0, 0, 0.1, 0.03], [0, 0.13, 0.115, 0.014]], gold, 5)
    .plate([0, 0, 0.105], [0.05, 0.07], [0.05, 0.07], 0.08, dark)
    // Una losa de hierro mellada, más ancha hacia la punta.
    .blade(
      [[0.12, 0.1, 0], [0.27, 0.112, 0], [0.275, 0.094, 0.008], [0.43, 0.118, 0.002], [0.436, 0.1, -0.01], [0.58, 0.13, 0], [0.585, 0.114, 0.007], [0.69, 0.122, 0], [0.76, 0.012, 0.03]],
      0.036,
      new Color3(0.46, 0.45, 0.5),
    )
    .glow([[0, 0, 0.14], [0.001, 0.012, 0.26], [0, -0.012, 0.38], [0.001, 0.01, 0.5], [0, 0, 0.66]], 0.0225);
  attach("sword", edge);
}
