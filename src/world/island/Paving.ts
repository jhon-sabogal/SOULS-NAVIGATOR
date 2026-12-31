import { type Color3, Mesh, type Scene, VertexData } from "@babylonjs/core";
import { createRandom } from "./Noise";

export interface PavingRing {
  /** Radio exterior; el interior es el del anillo anterior. */
  radius: number;
  color: Color3;
  /** Fracción de losas que faltan. */
  missing?: number;
}

/** Junta entre losas, en metros. */
const GAP = 0.07;

/** Suelo circular de losas gastadas, en anillos concéntricos; se pinta como el resto de la isla. */
export function createPaving(scene: Scene, rings: readonly PavingRing[], slabSize: number, seed: number): Mesh {
  const random = createRandom(seed);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let inner = 0;
  for (const { radius, color, missing = 0 } of rings) {
    const count = Math.max(6, Math.round(((inner + radius) * Math.PI) / slabSize));
    const offset = random() * Math.PI;
    for (let i = 0; i < count; i++) {
      if (random() < missing) continue;
      const tone = 0.82 + random() * 0.24;
      // Algunas losas se han hundido un poco.
      const y = -0.05 * random() ** 3;
      const first = positions.length / 3;
      const arc = 3;
      for (let k = 0; k <= arc; k++) {
        const t = k / arc;
        for (const [reach, side] of [[inner + GAP, 0], [radius, 1]]) {
          const margin = GAP / Math.max(0.5, reach);
          const from = offset + (i / count) * Math.PI * 2 + margin / 2;
          const to = offset + ((i + 1) / count) * Math.PI * 2 - margin / 2;
          const angle = from + (to - from) * t;
          positions.push(Math.cos(angle) * reach, y, Math.sin(angle) * reach);
          normals.push(0, 1, 0);
          const shade = tone * (side ? 1 : 0.93);
          colors.push(color.r * shade, color.g * shade, color.b * shade, 1);
        }
        if (k === arc) continue;
        const a = first + k * 2;
        indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
    inner = radius;
  }
  const mesh = new Mesh("paving", scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.colors = colors;
  data.indices = indices;
  // Las demás piezas las llevan, y para unirlas todas deben tener lo mismo.
  data.uvs = new Array((positions.length / 3) * 2).fill(0);
  data.applyToMesh(mesh);
  return mesh;
}
