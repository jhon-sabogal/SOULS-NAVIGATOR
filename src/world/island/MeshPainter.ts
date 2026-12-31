import {
  Color3,
  Mesh,
  MeshBuilder,
  Quaternion,
  Scene,
  StandardMaterial,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";
import { noise2 } from "./Noise";

/** Material mate cuyo color va en los vértices, así cada malla se dibuja de una sola vez. */
export function createPaintedMaterial(name: string, scene: Scene): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.specularColor = Color3.Black();
  return material;
}

/**
 * Colorea una malla entera; `shade` oscurece la parte baja para darle volumen y `sway` es cuánto la
 * mece el viento en la base y en la punta, de 0 a 1.
 */
export function paint(mesh: Mesh, color: Color3, shade = 0.25, sway: readonly [number, number] = [0, 0]): Mesh {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  if (!positions) return mesh;
  const { minimum, maximum } = mesh.getBoundingInfo();
  const height = Math.max(0.001, maximum.y - minimum.y);
  const colors = new Float32Array((positions.length / 3) * 4);
  for (let i = 0; i < positions.length / 3; i++) {
    const altitude = (positions[i * 3 + 1] - minimum.y) / height;
    const level = 1 - shade + shade * altitude;
    const movement = sway[0] + (sway[1] - sway[0]) * altitude;
    colors.set([color.r * level, color.g * level, color.b * level, movement], i * 4);
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  return mesh;
}

/** Une piezas ya coloreadas en una sola malla. */
export function mergePainted(name: string, parts: Mesh[]): Mesh {
  const merged = Mesh.MergeMeshes(parts, true, true);
  if (!merged) throw new Error(`No se pudo construir "${name}".`);
  merged.name = name;
  merged.isPickable = false;
  return merged;
}

/** Roca irregular de caras planas, de 1 metro de radio aproximado. */
export function createRock(
  scene: Scene,
  name: string,
  seed: number,
  color: Color3,
  subdivisions = 2,
  sway: readonly [number, number] = [0, 0],
): Mesh {
  const mesh = MeshBuilder.CreateIcoSphere(name, { radius: 1, subdivisions, flat: false }, scene);
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  if (positions) {
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
      const bump = 0.68 + 0.62 * noise2(x * 1.9 + seed * 7 + y * 1.3, z * 1.9 + y * 2.1 + seed * 3);
      positions[i] = x * bump;
      positions[i + 1] = y * bump;
      positions[i + 2] = z * bump;
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  }
  mesh.convertToFlatShadedMesh();
  mesh.refreshBoundingInfo();
  return paint(mesh, color, 0.35, sway);
}

/** Cilindro cónico entre dos puntos: troncos, ramas y raíces. */
export function createLimb(
  scene: Scene,
  from: Vector3,
  to: Vector3,
  fromRadius: number,
  toRadius: number,
  color: Color3,
  tessellation = 6,
  sway: readonly [number, number] = [0, 0],
): Mesh {
  const axis = to.subtract(from);
  const length = axis.length();
  const mesh = MeshBuilder.CreateCylinder(
    "limb",
    { height: length, diameterBottom: fromRadius * 2, diameterTop: toRadius * 2, tessellation },
    scene,
  );
  mesh.position = from.add(to).scaleInPlace(0.5);
  mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
    Vector3.Up(),
    axis.scaleInPlace(1 / length),
    new Quaternion(),
  );
  return paint(mesh, color, 0.2, sway);
}
