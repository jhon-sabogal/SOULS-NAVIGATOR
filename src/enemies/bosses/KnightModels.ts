import { Color3, type Mesh, type Scene, type StandardMaterial } from "@babylonjs/core";
import { ArmorKit } from "@/characters/ArmorKit";
import { Cape } from "@/characters/Cape";
import type { HumanoidRig, Proportions } from "@/characters/HumanoidRig";
import { ArmorMaterial, createEnergyMaterial } from "@/characters/Materials";
import type { BossId } from "./BossTypes";
import { buildColossalKnight } from "./ColossalKnightModel";
import { buildSwiftKnight } from "./SwiftKnightModel";

export interface KnightModel {
  armor: Mesh[];
  /** Metal y tela; su aura dice en qué estado está. */
  armorMaterial: ArmorMaterial;
  /** Grietas, ojos y huecos: la corrupción. */
  energyMaterial: StandardMaterial;
  /** Vetas de la hoja, que avisan del tipo de golpe. */
  edgeMaterial: StandardMaterial;
  cape: Cape;
  /** Principio y final de la hoja, en metros desde la empuñadura. */
  blade: { from: number; to: number };
}

export const KNIGHT_PROPORTIONS: Record<BossId, Omit<Proportions, "height">> = {
  swiftKnight: {
    hipHeight: 0.51, hipWidth: 0.062, thigh: 0.25, shin: 0.235, ankle: 0.04,
    waist: 0.055, shoulderHeight: 0.235, shoulderWidth: 0.108, upperArm: 0.165, forearm: 0.17,
    neckHeight: 0.285, neckForward: 0.012, gripSpacing: 0.075,
  },
  colossalKnight: {
    hipHeight: 0.43, hipWidth: 0.118, thigh: 0.205, shin: 0.195, ankle: 0.045,
    waist: 0.05, shoulderHeight: 0.255, shoulderWidth: 0.212, upperArm: 0.19, forearm: 0.2,
    neckHeight: 0.32, neckForward: 0.03, gripSpacing: 0.12, girth: 0.33,
  },
};

/** Construye la armadura sobre el esqueleto. */
export function createKnightModel(id: BossId, name: string, scene: Scene, rig: HumanoidRig): KnightModel {
  const armorMaterial = new ArmorMaterial(`${name}ArmorMat`, scene, 0.33);
  const energyMaterial = createEnergyMaterial(`${name}EnergyMat`, scene);
  const edgeMaterial = createEnergyMaterial(`${name}EdgeMat`, scene);
  const { height } = rig.proportions;
  const kit = new ArmorKit(scene, height, id === "swiftKnight" ? 41 : 97);
  const armor: Mesh[] = [];
  const attach = (bone: keyof HumanoidRig["bones"], energy = energyMaterial): void => {
    const [plates] = kit.attach(`${name}_${bone}Mesh`, rig.bones[bone], armorMaterial, energy);
    armor.push(plates);
  };

  if (id === "swiftKnight") buildSwiftKnight(kit, attach, edgeMaterial);
  else buildColossalKnight(kit, attach, edgeMaterial);

  const isSwift = id === "swiftKnight";
  return {
    armor,
    armorMaterial,
    energyMaterial,
    edgeMaterial,
    cape: new Cape(`${name}Cape`, scene, rig, isSwift
      ? { width: 0.085, bottomWidth: 0.15, length: 0.6, back: 0.075, color: new Color3(0.4, 0.07, 0.13) }
      : { width: 0.16, bottomWidth: 0.24, length: 0.56, back: 0.17, color: new Color3(0.23, 0.17, 0.27) }),
    blade: isSwift ? { from: 0.08 * height, to: 0.66 * height } : { from: 0.12 * height, to: 0.76 * height },
  };
}
