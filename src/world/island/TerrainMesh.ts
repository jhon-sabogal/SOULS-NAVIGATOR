import { Color3, type Material, Mesh, Scene, Vector3, VertexData } from "@babylonjs/core";
import type { HeightMap } from "./HeightMap";
import { getPathDistance, getZoneAt, ISLAND, isOnIslet, PATH_HALF_WIDTH, type SectorId } from "./IslandLayout";
import { hash2, noise2, smoothstep } from "./Noise";

const CHUNKS_PER_SIDE = 8;

const SAND = new Color3(0.86, 0.75, 0.56);
const WET_SAND = new Color3(0.5, 0.6, 0.52);
const DIRT = new Color3(0.72, 0.58, 0.4);
/** Playas y caminos del islote, casi blancos. */
const CORAL_SAND = new Color3(0.96, 0.88, 0.7);
const PALE_GRAVEL = new Color3(0.84, 0.77, 0.63);
const ROCK = new Color3(0.56, 0.5, 0.56);
const WARM_ROCK = new Color3(0.72, 0.56, 0.48);
const SNOW = new Color3(0.95, 0.97, 1);

/** Tono de la hierba de cada sector, para reconocerlo de un vistazo. */
const GRASS: Record<SectorId, Color3> = {
  coast: new Color3(0.5, 0.7, 0.32),
  plains: new Color3(0.46, 0.73, 0.25),
  farm: new Color3(0.6, 0.68, 0.26),
  valley: new Color3(0.2, 0.62, 0.32),
  cloister: new Color3(0.3, 0.56, 0.42),
  swiftArena: new Color3(0.4, 0.56, 0.26),
  ruins: new Color3(0.5, 0.7, 0.32),
  colossusArena: new Color3(0.6, 0.62, 0.36),
  mountain: new Color3(0.42, 0.66, 0.46),
};

/** Malla del terreno en bloques, para que la cámara solo dibuje los que ve. Caras planas. */
export function buildTerrainMeshes(
  scene: Scene,
  heights: HeightMap,
  material: Material,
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

  const vertex = (column: number, row: number): Corner => {
    const point = new Vector3(
      heights.toWorld(column),
      heights.getVertexHeight(column, row),
      heights.toWorld(row),
    );
    return { point, color: coverSlope(getGroundColor(point), point, getFlatness(heights, column, row)) };
  };
  const addTriangle = (a: Corner, b: Corner, c: Corner): void => {
    const normal = Vector3.Cross(b.point.subtract(a.point), c.point.subtract(a.point)).normalize();
    const center = a.point.add(b.point).addInPlace(c.point).scaleInPlace(1 / 3);
    const shade = 0.95 + hash2(Math.round(center.x / ISLAND.cellSize), Math.round(center.z / ISLAND.cellSize)) * 0.07;
    for (const { point, color } of [a, c, b]) {
      indices.push(positions.length / 3);
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(color.r * shade, color.g * shade, color.b * shade, 1);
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

/** Todo el color se calcula por vértice: así los suelos se funden entre sí en vez de cortarse en triángulos. */
interface Corner {
  point: Vector3;
  color: Color3;
}

/** 1 en llano y 0 en una pared vertical. */
function getFlatness(heights: HeightMap, column: number, row: number): number {
  const last = heights.resolution - 1;
  const getRise = (columnStep: number, rowStep: number): number => {
    const from = { column: Math.max(0, column - columnStep), row: Math.max(0, row - rowStep) };
    const to = { column: Math.min(last, column + columnStep), row: Math.min(last, row + rowStep) };
    const run = (to.column - from.column + to.row - from.row) * ISLAND.cellSize;
    return (heights.getVertexHeight(to.column, to.row) - heights.getVertexHeight(from.column, from.row)) / run;
  };
  return 1 / Math.hypot(1, getRise(1, 0), getRise(0, 1));
}

/** Arena, hierba y caminos. */
function getGroundColor({ x, y, z }: Vector3): Color3 {
  const patch = noise2(x * 0.05, z * 0.05);
  const isTropical = isOnIslet(x, z);

  let color = GRASS[getZoneAt(x, z).id].clone();
  color = Color3.Lerp(color, new Color3(0.64, 0.74, 0.28), patch * 0.3);
  // Arriba la hierba se vuelve musgo frío y desaparece.
  color = Color3.Lerp(color, new Color3(0.45, 0.6, 0.5), smoothstep(30, 60, y));
  color = Color3.Lerp(isTropical ? CORAL_SAND : SAND, color, smoothstep(2.8, 5, y + patch * 1.2));
  color = Color3.Lerp(WET_SAND, color, smoothstep(-2, 0.4, y));

  const path = 1 - smoothstep(PATH_HALF_WIDTH - 1, PATH_HALF_WIDTH + 1.2, getPathDistance(x, z));
  return y > 0.4 ? Color3.Lerp(color, isTropical ? PALE_GRAVEL : DIRT, path * 0.85) : color;
}

/** La roca asoma donde el terreno se empina y la nieve cuaja donde es alto y llano. */
function coverSlope(ground: Color3, { x, y, z }: Vector3, flatness: number): Color3 {
  const patch = noise2(x * 0.05, z * 0.05);
  const rock = Color3.Lerp(ROCK, WARM_ROCK, noise2(x * 0.02 + 3, y * 0.09));
  const color = Color3.Lerp(rock, ground, smoothstep(0.66, 0.82, flatness));
  const snow = smoothstep(88, 112, y + patch * 16) * smoothstep(0.4, 0.62, flatness);
  return Color3.Lerp(color, SNOW, snow);
}
