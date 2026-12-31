import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
} from "@babylonjs/core";
import type { WeaponType } from "@/types";

interface Part {
  mesh: Mesh;
  color: Color3;
  glow?: Color3;
}

const STEEL = new Color3(0.7, 0.72, 0.76);
const LEATHER = new Color3(0.32, 0.22, 0.15);
const BRASS = new Color3(0.75, 0.6, 0.28);

/** Hoja con el filo hacia +Z, que empieza a medio metro del eje de giro. */
export function createBlade(
  name: string,
  scene: Scene,
  shadowGenerator: ShadowGenerator,
  parent: TransformNode,
  { length, color }: { length: number; color: Color3 },
): TransformNode {
  const mesh = MeshBuilder.CreateBox(
    `${name}Blade`,
    { width: 0.14, height: 0.05, depth: length },
    scene,
  );
  mesh.position.z = 0.5 + length / 2;
  return assemble(`${name}Weapon`, scene, shadowGenerator, parent, [{ mesh, color }]);
}

/** Modelos provisionales de las tres armas del jugador. */
export function createPlayerWeaponModels(
  scene: Scene,
  shadowGenerator: ShadowGenerator,
  parent: TransformNode,
): Record<WeaponType, TransformNode> {
  const box = (name: string, width: number, height: number, depth: number, z: number): Mesh => {
    const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.position.z = z;
    return mesh;
  };
  const build = (name: string, parts: Part[]): TransformNode =>
    assemble(name, scene, shadowGenerator, parent, parts);

  const crystal = MeshBuilder.CreatePolyhedron("wandCrystal", { type: 1, size: 0.09 }, scene);
  crystal.position.z = 1.18;

  return {
    greatsword: build("greatsword", [
      { mesh: box("greatswordBlade", 0.2, 0.06, 1.5, 1.25), color: STEEL },
      { mesh: box("greatswordGuard", 0.5, 0.08, 0.08, 0.48), color: LEATHER },
      { mesh: box("greatswordGrip", 0.06, 0.06, 0.3, 0.32), color: LEATHER },
    ]),
    rapier: build("rapier", [
      { mesh: box("rapierBlade", 0.045, 0.045, 1.55, 1.27), color: new Color3(0.82, 0.86, 0.92) },
      { mesh: box("rapierGuard", 0.22, 0.22, 0.05, 0.48), color: BRASS },
      { mesh: box("rapierGrip", 0.05, 0.05, 0.2, 0.36), color: LEATHER },
    ]),
    wand: build("wand", [
      { mesh: box("wandStick", 0.05, 0.05, 0.7, 0.75), color: LEATHER },
      { mesh: crystal, color: new Color3(0.4, 0.6, 0.9), glow: new Color3(0.3, 0.5, 0.95) },
    ]),
  };
}

function assemble(
  name: string,
  scene: Scene,
  shadowGenerator: ShadowGenerator,
  parent: TransformNode,
  parts: Part[],
): TransformNode {
  const root = new TransformNode(name, scene);
  root.parent = parent;
  for (const { mesh, color, glow } of parts) {
    const material = new StandardMaterial(`${mesh.name}Mat`, scene);
    material.diffuseColor = color;
    if (glow) material.emissiveColor = glow;
    mesh.material = material;
    mesh.parent = root;
    mesh.isPickable = false;
    shadowGenerator.addShadowCaster(mesh, false);
  }
  return root;
}
