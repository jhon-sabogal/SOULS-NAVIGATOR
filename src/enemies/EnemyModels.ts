import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { createLimb, createRock, mergePainted, paint } from "@/world/island/MeshPainter";
import type { EnemyType } from "./EnemyCatalog";

export interface EnemyModel {
  meshes: Mesh[];
  /** Pierna izquierda y derecha, que se balancean al andar; vacío si flota. */
  legs: TransformNode[];
  /** Metros que flota sobre el suelo. */
  hover: number;
  /** Brillo propio en reposo. */
  baseGlow: Color3;
}

interface ModelParents {
  body: TransformNode;
  weapon: TransformNode;
}

type Point = readonly [number, number, number];

/** Modelos por código de cada arquetipo: origen en los pies y mirando a +Z. */
export function createEnemyModel(
  type: EnemyType,
  id: string,
  scene: Scene,
  material: StandardMaterial,
  parents: ModelParents,
): EnemyModel {
  const limb = (from: Point, to: Point, fromRadius: number, toRadius: number, color: Color3): Mesh =>
    createLimb(scene, new Vector3(...from), new Vector3(...to), fromRadius, toRadius, color, 7);
  const rock = (at: Point, size: Point, seed: number, color: Color3): Mesh => {
    const mesh = createRock(scene, "part", seed, color, 1);
    mesh.position.set(...at);
    mesh.scaling.set(...size);
    return mesh;
  };
  const ball = (at: Point, size: Point, color: Color3): Mesh => {
    const mesh = MeshBuilder.CreateSphere("part", { diameter: 1, segments: 6 }, scene);
    mesh.position.set(...at);
    mesh.scaling.set(...size);
    return paint(mesh, color);
  };
  const box = (at: Point, size: Point, color: Color3, tilt = 0): Mesh => {
    const mesh = MeshBuilder.CreateBox("part", { width: size[0], height: size[1], depth: size[2] }, scene);
    mesh.position.set(...at);
    mesh.rotation.x = tilt;
    return paint(mesh, color);
  };
  const attach = (name: string, parent: TransformNode, parts: Mesh[]): Mesh => {
    const mesh = mergePainted(`${id}${name}`, parts);
    mesh.parent = parent;
    mesh.material = material;
    mesh.receiveShadows = true;
    return mesh;
  };
  /** Pierna que gira desde la cadera; las piezas se dan respecto a ella. */
  const createLegs = (hipX: number, hipY: number, build: () => Mesh[]): { nodes: TransformNode[]; meshes: Mesh[] } => {
    const nodes: TransformNode[] = [];
    const meshes: Mesh[] = [];
    for (const side of [-1, 1]) {
      const node = new TransformNode(`${id}Leg${side}`, scene);
      node.parent = parents.body;
      node.position.set(hipX * side, hipY, 0);
      nodes.push(node);
      meshes.push(attach(`LegMesh${side}`, node, build()));
    }
    return { nodes, meshes };
  };
  const none = new Color3(0, 0, 0);

  switch (type) {
    case "stalker": {
      const skin = new Color3(0.2, 0.55, 0.5);
      const dark = new Color3(0.13, 0.3, 0.36);
      const eye = new Color3(1, 0.85, 0.3);
      const legs = createLegs(0.17, 0.95, () => [
        limb([0, 0, 0], [0, -0.42, 0.24], 0.12, 0.08, skin),
        limb([0, -0.42, 0.24], [0, -0.78, -0.12], 0.08, 0.05, dark),
        limb([0, -0.78, -0.12], [0, -0.92, 0.2], 0.05, 0.07, dark),
      ]);
      const body = attach("Body", parents.body, [
        limb([0, 0.9, -0.05], [0, 1.48, 0.22], 0.17, 0.27, skin),
        ball([0, 1.72, 0.46], [0.27, 0.32, 0.46], skin),
        limb([0.1, 1.8, 0.34], [0.26, 2.2, -0.12], 0.06, 0.01, dark),
        limb([-0.1, 1.8, 0.34], [-0.26, 2.2, -0.12], 0.06, 0.01, dark),
        ball([0.1, 1.75, 0.65], [0.08, 0.06, 0.08], eye),
        ball([-0.1, 1.75, 0.65], [0.08, 0.06, 0.08], eye),
        // Brazo izquierdo, muy largo.
        limb([-0.26, 1.45, 0.2], [-0.52, 1, 0.24], 0.08, 0.06, skin),
        limb([-0.52, 1, 0.24], [-0.44, 0.55, 0.6], 0.06, 0.05, dark),
        limb([0, 0.95, -0.1], [0, 0.7, -0.85], 0.09, 0.02, dark),
      ]);
      const claws = attach("Weapon", parents.weapon, [
        limb([0.2, 0.25, 0.05], [0.16, 0, 0.75], 0.08, 0.06, skin),
        ...[-0.13, 0, 0.13].map((x) => limb([0.16 + x, 0, 0.7], [0.16 + x * 1.6, 0.02, 1.45], 0.045, 0.005, new Color3(0.92, 0.9, 0.8))),
      ]);
      return { meshes: [body, claws, ...legs.meshes], legs: legs.nodes, hover: 0, baseGlow: none };
    }

    case "guardian": {
      const armor = new Color3(0.72, 0.56, 0.3);
      const cloth = new Color3(0.5, 0.18, 0.2);
      const steel = new Color3(0.62, 0.64, 0.7);
      const legs = createLegs(0.2, 0.92, () => [
        limb([0, 0, 0], [0, -0.45, 0.04], 0.16, 0.13, cloth),
        limb([0, -0.42, 0.04], [0, -0.86, 0], 0.15, 0.13, armor),
        box([0, -0.86, 0.08], [0.22, 0.14, 0.4], steel),
      ]);
      const body = attach("Body", parents.body, [
        limb([0, 0.82, 0], [0, 1.22, 0], 0.3, 0.27, cloth),
        ball([0, 1.5, 0], [1.02, 0.82, 0.68], armor),
        ball([-0.56, 1.76, 0], [0.5, 0.42, 0.5], steel),
        ball([0.56, 1.76, 0], [0.5, 0.42, 0.5], steel),
        ball([0, 2.04, 0.06], [0.32, 0.42, 0.36], steel),
        box([0, 2.05, 0.23], [0.24, 0.05, 0.06], new Color3(0.1, 0.08, 0.1)),
        box([0, 2.32, -0.04], [0.06, 0.32, 0.5], cloth, -0.25),
        limb([-0.62, 1.66, 0], [-0.72, 1.18, 0.1], 0.13, 0.1, cloth),
        limb([-0.72, 1.2, 0.1], [-0.6, 0.86, 0.34], 0.14, 0.12, armor),
        box([0, 0.72, -0.24], [0.62, 0.95, 0.06], cloth, 0.12),
      ]);
      const sword = attach("Weapon", parents.weapon, [
        limb([0.4, 0.3, -0.1], [0.08, 0, 0.4], 0.12, 0.1, armor),
        box([0, 0, 0.52], [0.5, 0.09, 0.09], armor),
        box([0, 0, 1.35], [0.2, 0.05, 1.6], steel),
      ]);
      return { meshes: [body, sword, ...legs.meshes], legs: legs.nodes, hover: 0, baseGlow: none };
    }

    case "colossus": {
      const stone = new Color3(0.52, 0.48, 0.52);
      const moss = new Color3(0.38, 0.62, 0.26);
      const legs = createLegs(0.48, 0.95, () => [
        rock([0, -0.3, 0], [0.42, 0.55, 0.42], 3, stone),
        rock([0, -0.74, 0.08], [0.5, 0.26, 0.58], 6, stone.scale(0.85)),
      ]);
      const body = attach("Body", parents.body, [
        rock([0, 1.75, -0.05], [1.2, 1.15, 0.92], 1, stone),
        rock([0, 2.4, -0.28], [1.12, 0.62, 0.8], 4, moss),
        rock([0, 2.72, 0.42], [0.42, 0.42, 0.42], 7, stone.scale(1.15)),
        ball([0.14, 2.76, 0.76], [0.13, 0.1, 0.13], new Color3(0.5, 1, 0.8)),
        ball([-0.14, 2.76, 0.76], [0.13, 0.1, 0.13], new Color3(0.5, 1, 0.8)),
        rock([-1.15, 2.05, 0.05], [0.5, 0.52, 0.5], 9, stone),
        rock([-1.32, 1.35, 0.2], [0.36, 0.62, 0.38], 12, stone.scale(0.9)),
        rock([-1.3, 0.75, 0.42], [0.48, 0.44, 0.5], 15, stone),
        rock([1.05, 2.1, 0], [0.55, 0.52, 0.55], 11, moss.scale(0.9)),
        // Un arbolillo que le ha crecido a la espalda.
        limb([-0.35, 2.75, -0.45], [-0.55, 3.45, -0.6], 0.08, 0.04, new Color3(0.42, 0.3, 0.22)),
        rock([-0.58, 3.6, -0.6], [0.42, 0.34, 0.42], 17, new Color3(0.92, 0.55, 0.3)),
      ]);
      const club = attach("Weapon", parents.weapon, [
        limb([0.85, 0.35, -0.1], [0.15, 0, 0.75], 0.32, 0.26, stone),
        limb([0.1, 0, 0.5], [0, 0, 2.2], 0.15, 0.3, new Color3(0.45, 0.32, 0.24)),
        rock([0, 0, 2.45], [0.6, 0.55, 0.75], 19, stone.scale(0.85)),
      ]);
      return { meshes: [body, club, ...legs.meshes], legs: legs.nodes, hover: 0, baseGlow: none };
    }

    case "spectre": {
      const veil = new Color3(0.5, 0.4, 0.95);
      const light = new Color3(0.75, 0.95, 1);
      const robe = MeshBuilder.CreateCylinder("part", { height: 1.3, diameterTop: 0.5, diameterBottom: 1, tessellation: 7 }, scene);
      robe.convertToFlatShadedMesh();
      robe.position.y = 0.85;
      const halo = MeshBuilder.CreateTorus("part", { diameter: 1, thickness: 0.06, tessellation: 18 }, scene);
      halo.position.set(0, 1.95, -0.16);
      halo.rotation.x = Math.PI / 2;
      const gem = MeshBuilder.CreatePolyhedron("part", { type: 1, size: 0.2 }, scene);
      gem.position.set(0, 1.4, 0.28);
      gem.scaling.y = 1.5;
      const body = attach("Body", parents.body, [
        paint(robe, veil, 0.6),
        ball([0, 1.5, 0], [0.66, 0.55, 0.5], veil),
        ball([0, 1.95, 0.04], [0.32, 0.42, 0.34], light),
        paint(halo, new Color3(1, 0.9, 0.55), 0),
        paint(gem, light, 0),
        limb([-0.3, 1.55, 0], [-0.66, 1.2, 0.3], 0.1, 0.05, veil),
        limb([-0.66, 1.2, 0.3], [-0.6, 1.42, 0.68], 0.06, 0.02, light),
      ]);
      const orb = MeshBuilder.CreatePolyhedron("part", { type: 1, size: 0.17 }, scene);
      orb.position.z = 1.15;
      const staff = attach("Weapon", parents.weapon, [
        limb([0.3, 0.3, 0], [0.05, 0, 0.45], 0.1, 0.05, veil),
        limb([0, 0, 0.1], [0, 0, 1.05], 0.035, 0.045, new Color3(0.9, 0.8, 0.5)),
        paint(orb, light, 0),
      ]);
      return { meshes: [body, staff], legs: [], hover: 0.35, baseGlow: new Color3(0.36, 0.33, 0.55) };
    }
  }
}
