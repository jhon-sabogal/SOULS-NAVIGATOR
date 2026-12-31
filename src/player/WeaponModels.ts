import { Color3, type Mesh, type Scene, StandardMaterial, TransformNode } from "@babylonjs/core";
import { ArmorKit, type Point } from "@/characters/ArmorKit";
import type { HumanoidRig } from "@/characters/HumanoidRig";
import { ArmorMaterial, createEnergyMaterial, metal } from "@/characters/Materials";
import type { WeaponType } from "@/types";

export interface WeaponModel {
  meshes: Mesh[];
  /** Fisura, acanaladura o corazón de la piedra: se avivan con la definitiva cargada. */
  energy: StandardMaterial;
  /** Principio y final de lo que golpea o lanza, en metros desde la empuñadura. */
  blade: { from: number; to: number };
  /** Vetas que la magia recorre al lanzar un hechizo. */
  veins?: StandardMaterial;
  gem?: { shell: StandardMaterial; /** Burbujas que giran dentro. */ heart: TransformNode };
}

/** Color de la energía de cada arma. */
export const WEAPON_ENERGY: Record<WeaponType, Color3> = {
  greatsword: new Color3(0.72, 0.86, 1),
  rapier: new Color3(0.46, 0.14, 0.95),
  wand: new Color3(0.12, 0.36, 1),
};

/** Curva de la katana: cuánto sube la hoja a cada distancia de la mano. */
const getBend = (z: number): number => 0.11 * z * z;

/** Lomo de la katana, de la guarda a la punta: por ahí corre su aura. */
export const getSpine = (t: number): Point => {
  const z = 0.07 + 0.57 * t;
  return [0, getBend(z) + 0.011, z];
};

/** Raíz del bastón, de la mano a la piedra. */
export const getRootLine = (t: number): Point => {
  const z = 0.08 + 0.44 * t;
  const [x, y] = getRootCenter(z);
  return [x, y + 0.01, z];
};

/** Las tres armas, colgadas de la mano, y la vaina en la cadera izquierda. */
export function createWeaponModels(scene: Scene, rig: HumanoidRig): Record<WeaponType, WeaponModel> {
  const { height } = rig.proportions;
  const kit = new ArmorKit(scene, height, 41);
  const finish = (type: WeaponType, blade: readonly [number, number], shine: number): WeaponModel => {
    const surface = new ArmorMaterial(`${type}Mat`, scene, shine);
    const energy = createEnergyMaterial(`${type}EnergyMat`, scene);
    const meshes = kit.attach(type, rig.bones.weapon, surface, energy);
    return { meshes, energy, blade: { from: blade[0] * height, to: blade[1] * height } };
  };

  buildGreatsword(kit);
  const greatsword = finish("greatsword", [0.08, 0.94], 0.3);

  buildKatana(kit);
  const rapier = finish("rapier", [0.06, 0.66], 0.6);
  const hip = new TransformNode("scabbard", scene);
  hip.parent = rig.bones.pelvis;
  hip.position.set(-0.088 * height, 0.035 * height, 0.075 * height);
  hip.rotation.set(0.42, Math.PI + 0.16, 0);
  buildScabbard(kit);
  rapier.meshes.push(...kit.attach("scabbard", hip, new ArmorMaterial("scabbardMat", scene, 0.5), rapier.energy));

  buildStaff(kit);
  const wand = finish("wand", [0.3, 0.65], 0.08);
  const veins = createEnergyMaterial("staffVeinsMat", scene);
  buildVeins(kit);
  wand.meshes.push(...kit.attach("staffVeins", rig.bones.weapon, veins, veins));
  return { greatsword, rapier, wand: { ...wand, veins, gem: addGem(kit, scene, rig, wand.meshes) } };
}

/** Una plancha de hierro con filo: ni adornos ni punta fina, solo peso y golpes encajados. */
function buildGreatsword(kit: ArmorKit): void {
  const iron = metal(0.2, 0.21, 0.24, 0.4);
  const edge = metal(0.56, 0.59, 0.65, 0.75);
  const fitting = metal(0.13, 0.13, 0.15, 0.3);
  const wrap = new Color3(0.24, 0.17, 0.13);
  kit
    .limb([[0, 0, -0.165, 0.0125], [0, 0, 0.05, 0.0135]], wrap, 6)
    .drum([0, 0, -0.172], [0.036, 0.036], [0.04, 0.04], 0.022, fitting, 6, [Math.PI / 2, 0, 0])
    // Protección sencilla: un bloque.
    .slab([[0.044, -0.068, 0.068], [0.066, -0.068, 0.068]], [0.034, 0.034], fitting)
    .slab([[0.066, -0.046, 0.05], [0.85, -0.046, 0.05], [0.925, -0.046, -0.034]], [0.025, 0.025], iron)
    // Refuerzo junto a la mano, donde el acero es más grueso.
    .slab([[0.066, -0.03, 0.034], [0.15, -0.024, 0.028]], [0.033, 0.033], fitting)
    // Filo principal, mellado, y el del otro canto, que baja por el bisel.
    .slab([
      [0.075, -0.066, -0.046], [0.25, -0.067, -0.046], [0.262, -0.057, -0.046], [0.276, -0.067, -0.046], [0.47, -0.067, -0.046],
      [0.48, -0.06, -0.046], [0.5, -0.067, -0.046], [0.66, -0.066, -0.046], [0.672, -0.054, -0.046], [0.69, -0.066, -0.046], [0.94, -0.066, -0.046],
    ], [0.0015, 0.025], edge)
    .slab([[0.075, 0.05, 0.068], [0.38, 0.05, 0.068], [0.39, 0.05, 0.061], [0.405, 0.05, 0.068], [0.85, 0.05, 0.068], [0.945, -0.046, -0.028]], [0.025, 0.0015], edge);
  for (let i = 0; i < 9; i++) {
    const z = -0.15 + i * 0.021;
    kit.drum([0, 0, z], [0.031, 0.031], [0.031, 0.031], 0.007, wrap.scale(1.5), 6, [Math.PI / 2, 0.16, 0]);
  }
  // Arañazos de toda una vida, en las dos caras.
  const scratches: [number, number, number, number][] = [
    [0.2, 0.03, 0.29, 0.004], [0.24, 0.036, 0.3, 0.018], [0.36, -0.03, 0.42, -0.012], [0.45, 0.02, 0.6, 0.038],
    [0.52, -0.035, 0.57, 0.004], [0.63, 0.01, 0.7, -0.03], [0.68, 0.034, 0.79, 0.016], [0.76, -0.034, 0.84, -0.018],
  ];
  for (const side of [-1, 1]) {
    for (const [fromZ, fromY, toZ, toY] of scratches) {
      const x = 0.0126 * side;
      kit.limb([[x, fromY * side, fromZ, 0.0007], [x, (fromY + toY) * 0.5 * side, (fromZ + toZ) / 2, 0.0015], [x, toY * side, toZ, 0.0005]], edge, 4);
    }
    // Una fisura casi apagada: solo arde con la definitiva cargada.
    kit.glow([[0.0127 * side, -0.004, 0.16], [0.0127 * side, 0.01, 0.25], [0.0127 * side, -0.006, 0.33], [0.0127 * side, 0.006, 0.46], [0.0127 * side, -0.002, 0.56]], 0.0022);
  }
}

/** Hoja curva y estrecha, empuñadura lila y una guarda de tres pétalos. */
function buildKatana(kit: ArmorKit): void {
  const spine = metal(0.26, 0.24, 0.33, 0.8);
  const edge = metal(0.84, 0.84, 0.95, 1);
  const gold = metal(0.86, 0.64, 0.28, 0.8);
  const lilac = new Color3(0.56, 0.4, 0.82);
  const dark = new Color3(0.2, 0.1, 0.34);
  const stations = [0.045, 0.13, 0.21, 0.29, 0.37, 0.45, 0.53, 0.6];
  kit
    .limb([[0, 0.004, -0.115, 0.0088], [0, 0, 0, 0.0092], [0, 0, 0.036, 0.0092]], dark, 7)
    .dome([0, 0.005, -0.12], [0.023, 0.026, 0.016], gold)
    .drum([0, 0, 0.0445], [0.021, 0.024], [0.021, 0.024], 0.009, gold, 8, [Math.PI / 2, 0, 0])
    // Lomo oscuro y filo pulido, con la línea del temple ondulada.
    .slab([...stations.map((z, i): Point => [z, getBend(z) - 0.001 + (i % 2 ? 0.002 : -0.0015), getBend(z) + 0.0125]), [0.658, getBend(0.66) + 0.008, getBend(0.66) + 0.0105]], [0.0072, 0.0052], spine)
    .slab([...stations.map((z, i): Point => [z, getBend(z) - 0.0115, getBend(z) - 0.001 + (i % 2 ? 0.002 : -0.0015)]), [0.66, getBend(0.66) + 0.007, getBend(0.66) + 0.0085]], [0.0008, 0.0072], edge);
  // Trenzado: rombos claros a los dos lados.
  for (let i = 0; i < 7; i++) {
    const z = -0.1 + i * 0.0205;
    kit.drum([0, 0.002, z], [0.0205, 0.0215], [0.0205, 0.0215], 0.0105, lilac, 7, [Math.PI / 2, 0, i % 2 ? 0.25 : -0.25]);
    for (const side of [-1, 1]) kit.plate([0.0098 * side, 0.002, z + 0.0102], [0.0025, 0.008], [0.0025, 0.008], 0.008, gold, [Math.PI / 4, 0, 0]);
  }
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI / 2 + (i / 3) * Math.PI * 2;
    const at = (radius: number, z: number): Point => [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
    kit
      .drum(at(0.0185, 0.038), [0.036, 0.036], [0.036, 0.036], 0.006, gold, 9, [Math.PI / 2, 0, 0])
      .drum(at(0.0205, 0.038), [0.019, 0.019], [0.019, 0.019], 0.0075, dark, 9, [Math.PI / 2, 0, 0]);
  }
  for (const side of [-1, 1]) {
    kit.glow([0.06, 0.15, 0.24, 0.33, 0.4].map((z): Point => [0.0034 * side, getBend(z) + 0.0045, z]), 0.0012);
  }
}

/** Laca violeta con conteras doradas y unos pétalos cerca de la boca. */
function buildScabbard(kit: ArmorKit): void {
  const lacquer = metal(0.22, 0.09, 0.38, 0.45);
  const gold = metal(0.86, 0.64, 0.28, 0.8);
  const petal = new Color3(0.72, 0.56, 0.95);
  const section = (z: number, half: number): Point => [z, getBend(z) - half, getBend(z) + half];
  kit
    .slab([0, 0.12, 0.24, 0.36, 0.48, 0.58].map((z) => section(z, 0.0165)), [0.016, 0.02], lacquer)
    .slab([section(-0.004, 0.0185), section(0.018, 0.0185)], [0.021, 0.024], gold)
    .slab([section(0.13, 0.0178), section(0.139, 0.0178)], [0.019, 0.023], gold)
    .slab([section(0.56, 0.0178), section(0.592, 0.0165)], [0.018, 0.022], gold)
    .limb([[0, 0.018, 0.12, 0.004], [0.006, 0.035, 0.09, 0.004], [0, 0.02, 0.05, 0.004]], petal, 5);
  for (const side of [-1, 1]) {
    for (const [z, y] of [[0.19, 0.006], [0.215, -0.004], [0.235, 0.008]]) {
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2 + z * 9;
        kit.plate([0.0096 * side, getBend(z) + y + Math.cos(angle) * 0.0032, z + Math.sin(angle) * 0.0032], [0.0015, 0.0048], [0.0015, 0.0022], 0.0052, petal, [angle, 0, 0]);
      }
    }
  }
}

/** Trazado de la raíz: se retuerce como creció. */
const ROOT: readonly (readonly [number, number, number, number])[] = [
  [0.002, -0.004, -0.29, 0.0065], [-0.006, 0.004, -0.23, 0.0095], [0.004, 0.006, -0.15, 0.0108], [0, 0, -0.06, 0.0112], [0, 0, 0.06, 0.0112],
  [-0.008, 0.007, 0.16, 0.0118], [0.006, 0.004, 0.26, 0.0124], [0.009, -0.007, 0.36, 0.0136], [-0.002, -0.006, 0.44, 0.0158], [0, 0, 0.5, 0.0195],
];
const GEM_Z = 0.588;

/** Raíz antigua que se abre para abrazar la piedra. */
function buildStaff(kit: ArmorKit): void {
  const bark = new Color3(0.34, 0.215, 0.135);
  const pale = new Color3(0.52, 0.355, 0.225);
  const bronze = metal(0.56, 0.42, 0.24, 0.5);
  const cord = new Color3(0.22, 0.3, 0.42);
  kit
    .limb(ROOT, bark, 7)
    // Rama cortada, nudos y un brote que aún vive.
    .rock([-0.012, 0.012, 0.165], [0.012, 0.011, 0.016], 5, bark)
    .rock([0.012, -0.011, 0.335], [0.011, 0.012, 0.017], 8, pale)
    .rock([-0.007, 0.008, -0.2], [0.0095, 0.009, 0.013], 3, bark)
    .limb([[0.006, 0.006, 0.27, 0.0075], [0.024, 0.024, 0.31, 0.005], [0.027, 0.036, 0.35, 0.001]], bark, 5)
    .plate([0.031, 0.04, 0.342], [0.002, 0.017], [0.002, 0.003], 0.024, new Color3(0.27, 0.5, 0.33), [0.7, 0.3, 0.5])
    .drum([0, 0, 0.088], [0.029, 0.029], [0.027, 0.027], 0.011, bronze, 8, [Math.PI / 2, 0, 0])
    .drum([0, 0, -0.088], [0.027, 0.027], [0.029, 0.029], 0.011, bronze, 8, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) kit.drum([0, 0, -0.066 + i * 0.019], [0.0265, 0.0265], [0.0265, 0.0265], 0.012, cord, 7, [Math.PI / 2, 0, i * 0.4]);
  kit.crystal([[0, 0, GEM_Z - 0.042, 0.002], [0, 0, GEM_Z - 0.01, 0.017], [0, 0, GEM_Z + 0.012, 0.017], [0, 0, GEM_Z + 0.046, 0.001]], 6);
  // Una segunda raíz sube enroscada a la primera.
  kit.limb(Array.from({ length: 15 }, (_, i) => {
    const z = 0.11 + i * 0.028;
    const angle = i * 0.62;
    const [x, y] = getRootCenter(z);
    return [x + Math.cos(angle) * 0.0135, y + Math.sin(angle) * 0.0135, z, 0.0042 + i * 0.00012] as const;
  }), pale, 5);
  // Garras desiguales: la mayor pasa por encima de la piedra.
  const claws: [number, number, number, number][] = [[1.57, 0.057, 0.708, 0.0104], [3.5, 0.052, 0.645, 0.0088], [5.3, 0.054, 0.625, 0.0092], [0.2, 0.049, 0.585, 0.0066]];
  for (const [angle, width, top, thickness] of claws) {
    const at = (radius: number, z: number, size: number, turn = 0): [number, number, number, number] =>
      [Math.cos(angle + turn) * radius, Math.sin(angle + turn) * radius, z, size];
    const middle = (0.5 + top) / 2;
    kit.limb([
      at(0.007, 0.475, thickness), at(width * 0.72, 0.52, thickness), at(width, middle, thickness * 0.86, 0.12),
      at(width * 0.82, top - 0.018, thickness * 0.6, 0.24), at(width * 0.32, top, 0.001, 0.36),
    ], angle === 3.5 ? pale : bark, 6);
  }
}

/** Centro de la raíz a una altura. */
function getRootCenter(z: number): [number, number] {
  const next = Math.max(1, ROOT.findIndex((point) => point[2] >= z));
  const [a, b] = [ROOT[next - 1], ROOT[next]];
  const t = (z - a[2]) / (b[2] - a[2]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Hilos por los que la energía sube de la mano a la piedra. */
function buildVeins(kit: ArmorKit): void {
  for (const phase of [0.5, 3.4]) {
    kit.glow(Array.from({ length: 13 }, (_, i): Point => {
      const z = 0.1 + i * 0.033;
      const [x, y] = getRootCenter(z);
      const angle = phase + Math.sin(i * 0.9) * 0.55 + i * 0.12;
      return [x + Math.cos(angle) * 0.0136, y + Math.sin(angle) * 0.0136, z];
    }), 0.0019);
  }
}

/** Piedra tallada y translúcida, con un corazón de luz y burbujas dentro. */
function addGem(kit: ArmorKit, scene: Scene, rig: HumanoidRig, meshes: Mesh[]): NonNullable<WeaponModel["gem"]> {
  const { weapon } = rig.bones;
  const { height } = rig.proportions;
  const heart = new TransformNode("staffHeart", scene);
  heart.parent = weapon;
  heart.position.z = GEM_Z * height;
  const light = createEnergyMaterial("staffBubblesMat", scene);
  light.emissiveColor.set(0.62, 0.86, 1);
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const radius = 0.019 + (i % 3) * 0.005;
    const [x, y, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius, -0.03 + i * 0.0098];
    kit.crystal([[x, y, z - 0.005, 0.0006], [x, y, z, 0.0032 + (i % 2) * 0.0016], [x, y, z + 0.005, 0.0006]], 5);
  }
  meshes.push(...kit.attach("staffBubbles", heart, light, light));

  const shell = new StandardMaterial("staffGemMat", scene);
  shell.diffuseColor = new Color3(0.03, 0.13, 0.62);
  shell.specularColor = new Color3(0.9, 0.95, 1);
  shell.specularPower = 60;
  shell.alpha = 0.62;
  kit.crystal([[0, 0, GEM_Z - 0.066, 0.009], [0, 0, GEM_Z - 0.024, 0.0425], [0, 0, GEM_Z + 0.018, 0.044], [0, 0, GEM_Z + 0.068, 0.007]], 7);
  meshes.push(...kit.attach("staffGem", weapon, shell, shell));
  return { shell, heart };
}
