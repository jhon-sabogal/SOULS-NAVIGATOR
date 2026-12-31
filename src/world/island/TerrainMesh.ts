import { Color3, Mesh, Scene, StandardMaterial, Vector3, VertexData } from "@babylonjs/core";
import type { HeightMap } from "./HeightMap";
import { getPathDistance, getZoneAt, ISLAND, PATH_HALF_WIDTH, type SectorId } from "./IslandLayout";
import { hash2, noise2, smoothstep } from "./Noise";

const CHUNKS_PER_SIDE = 8;

const SAND = new Color3(0.96, 0.86, 0.62);
const WET_SAND = new Color3(0.5, 0.72, 0.66);
const DIRT = new Color3(0.83, 0.68, 0.45);
const ROCK = new Color3(0.56, 0.5, 0.56);
const WARM_ROCK = new Color3(0.72, 0.56, 0.48);
const SNOW = new Color3(0.95, 0.97, 1);

/** Tono de la hierba de cada sector, para reconocerlo de un vistazo. */
const GRASS: Record<SectorId, Color3> = {
  coast: new Color3(0.6, 0.8, 0.36),
  plains: new Color3(0.52, 0.8, 0.27),
  farm: new Color3(0.66, 0.76, 0.27),
  valley: new Color3(0.2, 0.62, 0.32),
  swiftArena: new Color3(0.3, 0.56, 0.42),
  ruins: new Color3(0.5, 0.7, 0.32),
  colossusArena: new Color3(0.6, 0.62, 0.36),
  mountain: new Color3(0.42, 0.66, 0.46),
};

/** Malla del terreno en bloques, para que la cámara solo dibuje los que ve. Caras planas. */
export function buildTerrainMeshes(
  scene: Scene,
  heights: HeightMap,
  material: StandardMaterial,
): Mesh[] {
  const cells = heights.resolution - 1;
  const perChunk = Math.ceil(cells / CHUNKS_PER_SIDE);
  const meshes: Mesh[] = [];
  for (let row = 0; row < cells; row += perChunk) {
    for (let column = 0; column < cells; column += perChunk) {
      const mesh = buildChunk(
        scene,
        heights,
        column,
        row,
        Math.min(cells, column + perChunk),
        Math.min(cells, row + perChunk),
      );
      mesh.material = material;
      mesh.receiveShadows = true;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      meshes.push(mesh);
    }
  }
  return meshes;
}

function buildChunk(
  scene: Scene,
  heights: HeightMap,
  minColumn: number,
  minRow: number,
  maxColumn: number,
  maxRow: number,
): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const vertex = (column: number, row: number): Vector3 =>
    new Vector3(
      heights.toWorld(column),
      heights.getVertexHeight(column, row),
      heights.toWorld(row),
    );
  const addTriangle = (a: Vector3, b: Vector3, c: Vector3): void => {
    const normal = Vector3.Cross(b.subtract(a), c.subtract(a)).normalize();
    const center = a.add(b).addInPlace(c).scaleInPlace(1 / 3);
    const color = getSurfaceColor(center, normal.y);
    for (const point of [a, c, b]) {
      indices.push(positions.length / 3);
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(color.r, color.g, color.b, 1);
    }
  };

  for (let row = minRow; row < maxRow; row++) {
    for (let column = minColumn; column < maxColumn; column++) {
      const p00 = vertex(column, row);
      const p10 = vertex(column + 1, row);
      const p01 = vertex(column, row + 1);
      const p11 = vertex(column + 1, row + 1);
      addTriangle(p00, p11, p10);
      addTriangle(p00, p01, p11);
    }
  }

  const mesh = new Mesh(`terrain_${minColumn}_${minRow}`, scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.colors = colors;
  data.indices = indices;
  data.applyToMesh(mesh);
  return mesh;
}

function getSurfaceColor({ x, y, z }: Vector3, flatness: number): Color3 {
  const jitter = hash2(Math.round(x / ISLAND.cellSize), Math.round(z / ISLAND.cellSize));
  const patch = noise2(x * 0.05, z * 0.05);

  let color = GRASS[getZoneAt(x, z).id].clone();
  color = Color3.Lerp(color, new Color3(0.72, 0.82, 0.3), patch * 0.3);
  // Arriba la hierba se vuelve musgo frío y desaparece.
  color = Color3.Lerp(color, new Color3(0.45, 0.6, 0.5), smoothstep(30, 60, y));
  color = Color3.Lerp(SAND, color, smoothstep(2.8, 5, y + patch * 1.2));
  color = Color3.Lerp(WET_SAND, color, smoothstep(-2, 0.4, y));

  const path = 1 - smoothstep(PATH_HALF_WIDTH - 1, PATH_HALF_WIDTH + 1.2, getPathDistance(x, z));
  if (y > 0.4) color = Color3.Lerp(color, DIRT, path * 0.85);

  const rock = Color3.Lerp(ROCK, WARM_ROCK, noise2(x * 0.02 + 3, y * 0.09));
  color = Color3.Lerp(rock, color, smoothstep(0.66, 0.82, flatness));
  const snow = smoothstep(88, 112, y + patch * 16) * smoothstep(0.4, 0.62, flatness);
  color = Color3.Lerp(color, SNOW, snow);
  return color.scale(0.95 + jitter * 0.07);
}
