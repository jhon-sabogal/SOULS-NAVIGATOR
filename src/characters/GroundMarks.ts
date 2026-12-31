import { Mesh, type Scene, VertexData } from "@babylonjs/core";
import { createRandom } from "@/world/island/Noise";

/** Las señales flotan un poco sobre las losas para no mezclarse con ellas. */
export const MARK_HEIGHT = 0.05;

/** Anillos concéntricos de radio 1; cada parada es [radio, altura, opacidad]. */
export function createRings(name: string, scene: Scene, stops: readonly (readonly [number, number, number])[]): Mesh {
  const sides = 72;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  stops.forEach(([radius, y, alpha], ring) => {
    for (let i = 0; i <= sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      colors.push(1, 1, 1, alpha);
      if (ring === 0 || i === sides) continue;
      const a = (ring - 1) * (sides + 1) + i;
      const b = ring * (sides + 1) + i;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  return createFlatMesh(name, scene, positions, colors, indices);
}

/** Franja de 1 m de media anchura y 1 m de largo hacia +Z, con los bordes marcados. */
export function createLane(name: string, scene: Scene): Mesh {
  const across: [number, number][] = [[-1, 0.9], [-0.86, 0.25], [0, 0.12], [0.86, 0.25], [1, 0.9]];
  const along: [number, number][] = [[0, 0.2], [0.12, 1], [0.8, 0.85], [1, 0]];
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  along.forEach(([z, fade], row) => {
    across.forEach(([x, alpha], column) => {
      positions.push(x, 0, z);
      colors.push(1, 1, 1, alpha * fade);
      if (row === 0 || column === 0) return;
      const b = row * across.length + column;
      const a = b - across.length;
      indices.push(a - 1, a, b - 1, a, b, b - 1);
    });
  });
  return createFlatMesh(name, scene, positions, colors, indices);
}

/** Grietas quebradas que salen del centro y llegan hasta 1 m, con ramas. */
export function createCracks(name: string, scene: Scene, seed: number): Mesh {
  const random = createRandom(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const addSegment = (ax: number, az: number, bx: number, bz: number, fromWidth: number, toWidth: number, alpha: number): void => {
    const length = Math.hypot(bx - ax, bz - az) || 1;
    const nx = -(bz - az) / length;
    const nz = (bx - ax) / length;
    const first = positions.length / 3;
    positions.push(
      ax + nx * fromWidth, 0, az + nz * fromWidth, ax - nx * fromWidth, 0, az - nz * fromWidth,
      bx + nx * toWidth, 0, bz + nz * toWidth, bx - nx * toWidth, 0, bz - nz * toWidth,
    );
    for (let i = 0; i < 4; i++) colors.push(1, 1, 1, alpha);
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  };
  const grow = (x: number, z: number, angle: number, length: number, width: number, depth: number): void => {
    const pieces = 5;
    let direction = angle;
    for (let i = 0; i < pieces; i++) {
      direction += (random() - 0.5) * 0.9;
      const step = length / pieces;
      const nextX = x + Math.cos(direction) * step;
      const nextZ = z + Math.sin(direction) * step;
      const fade = 1 - i / pieces;
      addSegment(x, z, nextX, nextZ, width * fade, width * (fade - 1 / pieces), 0.35 + 0.65 * fade);
      if (depth > 0 && random() < 0.55) {
        grow(nextX, nextZ, direction + (random() < 0.5 ? -0.8 : 0.8), length * 0.4, width * 0.55 * fade, depth - 1);
      }
      x = nextX;
      z = nextZ;
    }
  };
  const arms = 11;
  for (let i = 0; i < arms; i++) grow(0, 0, ((i + random() * 0.6) / arms) * Math.PI * 2, 0.7 + random() * 0.3, 0.02, 1);
  return createFlatMesh(name, scene, positions, colors, indices);
}

/** Grieta quebrada de 1 m hacia +Z, con astillas a los lados. El ancho va ya en metros: se estira solo a lo largo. */
export function createRift(name: string, scene: Scene, seed: number, halfWidth: number): Mesh {
  const random = createRandom(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const addSegment = (ax: number, az: number, bx: number, bz: number, fromWidth: number, toWidth: number, alpha: number): void => {
    const first = positions.length / 3;
    positions.push(ax - fromWidth, 0, az, ax + fromWidth, 0, az, bx - toWidth, 0, bz, bx + toWidth, 0, bz);
    for (let i = 0; i < 4; i++) colors.push(1, 1, 1, alpha);
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  };
  const pieces = 22;
  let x = 0;
  for (let i = 0; i < pieces; i++) {
    const z = i / pieces;
    const next = i === pieces - 1 ? 0 : (random() - 0.5) * halfWidth * 0.8;
    addSegment(x, z, next, (i + 1) / pieces, 0.13, 0.13, 1);
    for (const side of [-1, 1]) {
      if (random() < 0.35) continue;
      const reach = side * halfWidth * (0.55 + random() * 0.5);
      addSegment(x, z, x + reach, z + (0.3 + random() * 0.7) / pieces, 0.09, 0.01, 0.7);
    }
    x = next;
  }
  return createFlatMesh(name, scene, positions, colors, indices);
}

/** Cresta de astillas de 1 m a cada lado y 1 m de alto, inclinadas hacia +Z, que se apagan hacia la punta. */
export function createCrest(name: string, scene: Scene, seed: number): Mesh {
  const random = createRandom(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const spikes = 9;
  for (const [z, size] of [[0, 1], [-0.55, 0.62], [-1.05, 0.34]]) {
    for (let i = 0; i < spikes; i++) {
      const x = (i / (spikes - 1)) * 2 - 1;
      const height = size * (1 - Math.abs(x) * 0.5) * (0.65 + random() * 0.35);
      const width = 0.1 + random() * 0.08;
      const first = positions.length / 3;
      positions.push(x - width, 0, z, x + width, 0, z, x * 1.12 + (random() - 0.5) * 0.12, height, z + 0.4 * height);
      colors.push(1, 1, 1, 0.9, 1, 1, 1, 0.9, 1, 1, 1, 0);
      indices.push(first, first + 1, first + 2);
    }
  }
  return createFlatMesh(name, scene, positions, colors, indices);
}

function createFlatMesh(name: string, scene: Scene, positions: number[], colors: number[], indices: number[]): Mesh {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.hasVertexAlpha = true;
  mesh.setEnabled(false);
  return mesh;
}
