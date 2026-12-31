import { CHECKPOINT_SITES, ISLAND } from "./IslandLayout";
import { computeHeight } from "./TerrainShape";

/** Pendiente que se da por transitable al buscar salidas; algo menor que la que admite la física. */
const SAFE_SLOPE = 1;

/** Alturas muestreadas en una rejilla. La malla y la física usan los mismos triángulos. */
export class HeightMap {
  /** Vértices por lado. */
  public readonly resolution = Math.round(ISLAND.size / ISLAND.cellSize) + 1;
  private readonly heights = new Float32Array(this.resolution * this.resolution);
  /** 1 en los vértices desde los que se puede volver andando a la playa de inicio. */
  private readonly walkable = new Uint8Array(this.resolution * this.resolution);

  constructor() {
    for (let row = 0; row < this.resolution; row++) {
      for (let column = 0; column < this.resolution; column++) {
        this.heights[row * this.resolution + column] = computeHeight(
          this.toWorld(column),
          this.toWorld(row),
        );
      }
    }
    this.findWalkable();
  }

  /**
   * False en el mar y al pie de los acantilados, de donde no habría forma de volver.
   */
  public isWalkable(x: number, z: number): boolean {
    const column = Math.round((x + ISLAND.size / 2) / ISLAND.cellSize);
    const row = Math.round((z + ISLAND.size / 2) / ISLAND.cellSize);
    if (column < 0 || row < 0 || column >= this.resolution || row >= this.resolution) return false;
    return this.walkable[row * this.resolution + column] === 1;
  }

  /** Recorre el terreno hacia atrás desde el inicio: bajar siempre se puede, subir no. */
  private findWalkable(): void {
    const { resolution, heights, walkable } = this;
    const [start] = CHECKPOINT_SITES;
    const toIndex = (value: number): number =>
      Math.round((value + ISLAND.size / 2) / ISLAND.cellSize);
    const pending = [toIndex(start.z) * resolution + toIndex(start.x)];
    walkable[pending[0]] = 1;
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const row = Math.floor(next / resolution);
      const column = next % resolution;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = row + dr;
          const c = column + dc;
          if (r < 0 || c < 0 || r >= resolution || c >= resolution) continue;
          const index = r * resolution + c;
          const climb = heights[next] - heights[index];
          const reach = Math.hypot(dr, dc) * ISLAND.cellSize * SAFE_SLOPE;
          if (walkable[index] || heights[index] < -ISLAND.wadeDepth || climb > reach) continue;
          walkable[index] = 1;
          pending.push(index);
        }
      }
    }
  }

  /** Coordenada del mundo de una fila o columna. */
  public toWorld(index: number): number {
    return index * ISLAND.cellSize - ISLAND.size / 2;
  }

  public getVertexHeight(column: number, row: number): number {
    return this.heights[row * this.resolution + column];
  }

  /** Altura exacta de la superficie dibujada; fuera de la rejilla, el fondo del mar. */
  public getHeight(x: number, z: number): number {
    const gx = (x + ISLAND.size / 2) / ISLAND.cellSize;
    const gz = (z + ISLAND.size / 2) / ISLAND.cellSize;
    const column = Math.floor(gx);
    const row = Math.floor(gz);
    if (column < 0 || row < 0 || column >= this.resolution - 1 || row >= this.resolution - 1) {
      return ISLAND.seaFloor;
    }
    const u = gx - column;
    const v = gz - row;
    const h00 = this.getVertexHeight(column, row);
    const h11 = this.getVertexHeight(column + 1, row + 1);
    // Cada celda son dos triángulos separados por la diagonal 00-11.
    if (u >= v) {
      const h10 = this.getVertexHeight(column + 1, row);
      return h00 + (h10 - h00) * u + (h11 - h10) * v;
    }
    const h01 = this.getVertexHeight(column, row + 1);
    return h00 + (h11 - h01) * u + (h01 - h00) * v;
  }

  /** Pendiente máxima alrededor de un punto: 1 = 45 grados. */
  public getSlope(x: number, z: number): number {
    const { x: gx, z: gz } = this.getGradient(x, z);
    return Math.hypot(gx, gz);
  }

  /** Dirección de subida; su longitud es la pendiente. */
  public getGradient(x: number, z: number): { x: number; z: number } {
    const d = 0.6;
    return {
      x: (this.getHeight(x + d, z) - this.getHeight(x - d, z)) / (2 * d),
      z: (this.getHeight(x, z + d) - this.getHeight(x, z - d)) / (2 * d),
    };
  }
}
