import { type Color3, Mesh, MeshBuilder, type Scene, type StandardMaterial, VertexBuffer } from "@babylonjs/core";
import { createLightMaterial } from "@/characters/Materials";

export function createBeamMaterial(name: string, scene: Scene, color: Color3, alpha: number): StandardMaterial {
  const material = createLightMaterial(name, scene);
  material.emissiveColor.copyFrom(color);
  material.alpha = alpha;
  // La niebla también la apaga con la distancia.
  material.fogEnabled = true;
  return material;
}

/** Columna de luz que nace de la nada y se pierde en el cielo. Su posición es la de la base. */
export function createBeam(
  name: string,
  scene: Scene,
  { height, bottom, top }: { height: number; bottom: number; top: number },
  material: StandardMaterial,
): Mesh {
  const beam = MeshBuilder.CreateCylinder(
    name,
    { height, diameterBottom: bottom, diameterTop: top, tessellation: 8, subdivisions: 10, cap: Mesh.NO_CAP },
    scene,
  );
  beam.position.y = height / 2;
  beam.bakeCurrentTransformIntoVertices();
  const positions = beam.getVerticesData(VertexBuffer.PositionKind) ?? [];
  const colors: number[] = [];
  for (let i = 1; i < positions.length; i += 3) {
    const altitude = positions[i] / height;
    const level = Math.min(1, altitude / 0.18) * Math.max(0, 1 - altitude) ** 0.7;
    colors.push(level, level, level, 1);
  }
  beam.setVerticesData(VertexBuffer.ColorKind, colors);
  beam.material = material;
  beam.isPickable = false;
  return beam;
}
