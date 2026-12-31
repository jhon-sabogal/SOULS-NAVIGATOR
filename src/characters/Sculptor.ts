import { Color3, Color4, Mesh, type Scene, VertexBuffer, VertexData } from "@babylonjs/core";
import { fbm } from "@/world/island/Noise";
import type { Finish, Point } from "./ArmorKit";

/** Altura y separación del centro, vistas de frente. */
type Spot = readonly [number, number];

/**
 * Anillo del volumen, de abajo arriba: altura, media anchura, y hasta dónde llega por delante y por detrás.
 * Si el último queda a la vista, tiene que ser casi un punto.
 */
export type Ring = readonly [y: number, half: number, front: number, back: number];

/** Empuja la superficie alrededor de un punto del frente, o de una línea si lleva `to`. */
export interface Brush {
  at: Spot;
  to?: Spot;
  radius: number | Spot;
  push: Point;
  /** Solo en el lado del punto; si no, se repite en el otro. */
  isSingle?: boolean;
}

/** Tiñe la superficie; con `hardness` cercana a 1, el borde queda marcado. */
export interface Stain {
  at: Spot;
  to?: Spot;
  radius: number | Spot;
  color: Color3;
  strength?: number;
  hardness?: number;
  isSingle?: boolean;
}

export interface SculptedShape {
  sections: readonly Ring[];
  /** 2 da un frente redondo; más, uno cuadrado. */
  squareness: number;
  tone: Finish;
  brushes?: readonly Brush[];
  stains?: readonly Stain[];
  detail?: Detail;
}

/** Cuántos anillos lleva y en cuántos puntos se parte cada uno por delante y por detrás. */
interface Detail {
  rows: number;
  front: number;
  back: number;
}

/** Lo que va ceñido encima, como el pelo o un peto: una cáscara que solo asoma donde tiene grosor. */
export interface Layer {
  /** Grosor en un punto del cuerpo; por debajo de cero no hay nada. */
  getThickness(at: Point): number;
  getColor(at: Point, strand: number): Finish;
  /** Cuánto sobresalen los mechones, los pliegues o los golpes. */
  relief?: number;
  /** De 0 a 1, qué mechón pasa por un punto; si se omite, van de la frente a la nuca. */
  getStrand?(at: Point): number;
}

const FINE: Detail = { rows: 62, front: 34, back: 16 };
/** Lo que se hunde una capa donde no tiene que verse. */
const SUNK = 0.5;

/**
 * Esculpe cabezas y cuerpos en una malla continua: un volumen por anillos sobre el que se modelan cejas,
 * nariz, pliegues o vientre con pinceladas, como en arcilla. El frente mira a +Z y las medidas van en la
 * unidad que convenga; en las caras, centímetros con el mentón en 0.
 */
export class Sculptor {
  private readonly points: Point[] = [];
  private readonly detail: Detail;
  private readonly columns: number;

  constructor(
    private readonly scene: Scene,
    private readonly shape: SculptedShape,
  ) {
    this.detail = shape.detail ?? FINE;
    this.columns = this.detail.front + this.detail.back;
    for (let row = 0; row <= this.detail.rows; row++) {
      const y = this.getRowHeight(row);
      for (let column = 0; column < this.columns; column++) this.points.push(this.model(this.getBase(y, column)));
    }
  }

  /** Punto de la superficie visto de frente; `out` lo separa hacia delante. */
  public at(x: number, y: number, out = 0): Point {
    const { shape } = this;
    const [, half, front] = getSection(shape.sections, y);
    const side = Math.min(1, Math.abs(x) / half);
    const z = front * (1 - side ** shape.squareness) ** (1 / shape.squareness);
    const [px, py, pz] = this.model([x, y, z]);
    return [px, py, pz + out];
  }

  public createBody(): Mesh {
    const { tone, stains = [] } = this.shape;
    const colors = this.points.map((_, index) => {
      const base = this.getBase(this.getRowHeight(Math.floor(index / this.columns)), index % this.columns);
      const color = new Color3(tone.r, tone.g, tone.b);
      for (const stain of stains) {
        const weight = getWeight(stain, base);
        const { hardness = 0, strength = 1 } = stain;
        const amount = Math.min(1, weight / (1 - hardness * 0.95)) * strength;
        if (amount > 0) Color3.LerpToRef(color, stain.color, amount, color);
      }
      return withFinish(color, tone);
    });
    return this.build("sculptedBody", this.points, colors, () => true);
  }

  public createLayer({ getThickness, getColor, getStrand = getCombedStrand, relief = 0 }: Layer): Mesh {
    const thickness: number[] = [];
    const colors: Color4[] = [];
    const points = this.points.map((point, index): Point => {
      const [x, y, z] = point;
      const strand = getStrand(point);
      const amount = getThickness(point);
      thickness.push(amount);
      const color = getColor(point, strand);
      colors.push(withFinish(color, color));
      const out = amount > 0 ? amount + (strand - 0.5) * 2 * relief * Math.min(1, amount) : Math.max(-SUNK, amount * 0.6);
      const [nx, ny, nz] = this.getNormal(index);
      return [x + nx * out, y + ny * out, z + nz * out];
    });
    return this.build("sculptedLayer", points, colors, (index) => thickness[index] > -0.6);
  }

  private getRowHeight(row: number): number {
    const { sections } = this.shape;
    const bottom = sections[0][0];
    return bottom + ((sections[sections.length - 1][0] - bottom) * row) / this.detail.rows;
  }

  private getBase(y: number, column: number): Point {
    const { sections, squareness } = this.shape;
    const [, half, front, back] = getSection(sections, y);
    const { front: frontCount, back: backCount } = this.detail;
    const isFront = column < frontCount;
    const turn = isFront ? (column / frontCount) * 2 - 1 : 1 - ((column - frontCount) / backCount) * 2;
    // Más puntos en el centro del frente que en un reparto por ángulos.
    const side = isFront ? 0.45 * turn + 0.55 * Math.sin((turn * Math.PI) / 2) : Math.sin((turn * Math.PI) / 2);
    const exponent = isFront ? squareness : 2;
    const depth = Math.max(0, 1 - Math.abs(side) ** exponent) ** (1 / exponent);
    return [side * half, y, (isFront ? front : back) * depth];
  }

  private model(base: Point): Point {
    const point: [number, number, number] = [...base];
    for (const brush of this.shape.brushes ?? []) {
      const weight = getWeight(brush, base);
      if (weight <= 0) continue;
      const mirror = brush.isSingle || base[0] * brush.at[0] >= 0 ? 1 : -1;
      point[0] += brush.push[0] * weight * (brush.at[0] === 0 ? Math.sign(base[0]) : mirror);
      point[1] += brush.push[1] * weight;
      point[2] += brush.push[2] * weight;
    }
    return point;
  }

  private getNormal(index: number): Point {
    const { columns, detail: { rows } } = this;
    const row = Math.floor(index / columns);
    if (row >= rows - 1) return [0, 1, 0];
    const column = index % columns;
    const pick = (r: number, c: number): Point =>
      this.points[Math.min(rows, Math.max(0, r)) * columns + ((c + columns) % columns)];
    const [ax, ay, az] = subtract(pick(row, column + 1), pick(row, column - 1));
    const [bx, by, bz] = subtract(pick(row + 1, column), pick(row - 1, column));
    const normal: Point = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const length = Math.hypot(...normal) || 1;
    return [normal[0] / length, normal[1] / length, normal[2] / length];
  }

  private build(name: string, points: readonly Point[], colors: readonly Color4[], isKept: (index: number) => boolean): Mesh {
    const { columns, detail: { rows } } = this;
    const indices: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const next = (column + 1) % columns;
        const [a, b, c, d] = [row * columns + column, row * columns + next, (row + 1) * columns + next, (row + 1) * columns + column];
        if (![a, b, c, d].some(isKept)) continue;
        indices.push(a, c, b, a, d, c);
      }
    }
    const positions = points.flat();
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = normals;
    data.uvs = new Array(points.length * 2).fill(0);
    const mesh = new Mesh(name, this.scene);
    data.applyToMesh(mesh);
    mesh.setVerticesData(VertexBuffer.ColorKind, colors.flatMap((color) => color.asArray()));
    return mesh;
  }
}

const subtract = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** El acabado va en la transparencia de los vértices: piel, tela o metal. */
const withFinish = ({ r, g, b }: Color3 | Color4, finish: Finish): Color4 => new Color4(r, g, b, finish instanceof Color4 ? finish.a : 0);

/** Pelo peinado de la frente a la nuca, que por los lados cae un poco. */
function getCombedStrand([x, y, z]: Point): number {
  const around = Math.atan2(y - 11 + z * 0.35, x) * 9;
  return fbm(around * 1.15 + 60, z * 0.17 + 40, 3);
}

/** Curva suave entre los anillos dados. */
function getSection(sections: readonly Ring[], y: number): Ring {
  let index = 1;
  while (index < sections.length - 1 && y > sections[index][0]) index++;
  const [before, from, to, after] = [
    sections[Math.max(0, index - 2)], sections[index - 1], sections[index], sections[Math.min(sections.length - 1, index + 1)],
  ];
  const t = Math.min(1, Math.max(0, (y - from[0]) / (to[0] - from[0])));
  const mix = (k: 1 | 2 | 3): number => {
    // Pendientes según los vecinos, para que los anillos juntos no se pasen de largo.
    const span = to[0] - from[0];
    const slopeFrom = ((to[k] - before[k]) / Math.max(0.001, to[0] - before[0])) * span;
    const slopeTo = ((after[k] - from[k]) / Math.max(0.001, after[0] - from[0])) * span;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * from[k] + (t3 - 2 * t2 + t) * slopeFrom + (3 * t2 - 2 * t3) * to[k] + (t3 - t2) * slopeTo;
  };
  return [y, Math.max(0.05, mix(1)), mix(2), mix(3)];
}

/** Cuánto afecta una pincelada a un punto del frente, de 0 a 1. La espalda no se toca. */
function getWeight({ at, to, radius, isSingle }: Pick<Brush, "at" | "to" | "radius" | "isSingle">, [x, y, z]: Point): number {
  if (z <= 0) return 0;
  const [rx, ry] = typeof radius === "number" ? [radius, radius] : radius;
  const measure = (px: number): number => {
    let [tx, ty] = at;
    if (to) {
      const [dx, dy] = [(to[0] - at[0]) / rx, (to[1] - at[1]) / ry];
      const along = Math.min(1, Math.max(0, (((px - at[0]) / rx) * dx + ((y - at[1]) / ry) * dy) / (dx * dx + dy * dy)));
      tx += (to[0] - at[0]) * along;
      ty += (to[1] - at[1]) * along;
    }
    return ((px - tx) / rx) ** 2 + ((y - ty) / ry) ** 2;
  };
  const distance = isSingle ? measure(x) : Math.min(measure(x), measure(-x));
  if (distance >= 1) return 0;
  return (1 - distance) ** 2 * Math.min(1, z / 2);
}
