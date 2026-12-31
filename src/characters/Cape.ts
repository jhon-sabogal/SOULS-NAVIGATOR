import { Color3, Mesh, type Scene, StandardMaterial, Vector3, VertexBuffer, VertexData } from "@babylonjs/core";
import { damp } from "@/core/MathUtils";
import type { HumanoidRig } from "./HumanoidRig";

interface CapeShape {
  /** Media anchura en los hombros y abajo, en fracciones de la altura. */
  width: number;
  bottomWidth: number;
  length: number;
  /** Separación por detrás del torso. */
  back: number;
  color: Color3;
  /** Ribete de abajo; si se omite, los bajos están hechos jirones. */
  hem?: Color3;
}

const COLUMNS = 7;
const ROWS = 7;
/** Dónde queda cada fila de una capa con ribete, de 0 a 1: dos casi juntas separan los colores. */
const HEMMED_ROWS = [0, 0.24, 0.48, 0.72, 0.93, 0.935, 1];
/** Largo de cada tira de una capa hecha jirones. */
const TATTERS = [0.82, 1, 0.7, 0.94, 0.62, 1, 0.86];

/** Capa que cuelga de los hombros y se agita con el movimiento. */
export class Cape {
  public readonly mesh: Mesh;
  private readonly positions = new Float32Array(COLUMNS * ROWS * 3);
  private readonly normals = new Float32Array(COLUMNS * ROWS * 3);
  private readonly indices: number[] = [];
  private readonly wind = new Vector3();
  private time = 0;

  constructor(
    name: string,
    scene: Scene,
    private readonly rig: HumanoidRig,
    private readonly shape: CapeShape,
  ) {
    const colors: number[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const shade = (0.62 + 0.38 * (1 - row / (ROWS - 1))) * (column % 2 ? 0.86 : 1);
        const { r, g, b } = shape.hem && row >= ROWS - 2 ? shape.hem : shape.color.scale(shade);
        colors.push(r, g, b, 1);
        if (row === ROWS - 1 || column === COLUMNS - 1) continue;
        const index = row * COLUMNS + column;
        this.indices.push(index, index + 1, index + COLUMNS, index + 1, index + COLUMNS + 1, index + COLUMNS);
      }
    }
    this.mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.colors = colors;
    data.indices = this.indices;
    data.applyToMesh(this.mesh, true);
    this.mesh.parent = rig.root;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    const material = new StandardMaterial(`${name}Mat`, scene);
    material.specularColor = Color3.Black();
    material.backFaceCulling = false;
    material.twoSidedLighting = true;
    this.mesh.material = material;
  }

  /** `forward` y `sideways` son la velocidad del cuerpo en m/s. */
  public update(dt: number, forward: number, sideways: number): void {
    this.time += dt;
    const { height } = this.rig.proportions;
    const t = damp(7, dt);
    this.wind.x += (-sideways * 0.16 - this.wind.x) * t;
    this.wind.z += (-Math.max(-2, forward) * 0.16 - this.wind.z) * t;

    const { torso } = this.rig.bones;
    const { shoulderHeight } = this.rig.proportions;
    const { width, bottomWidth, length, back, hem } = this.shape;
    const point = new Vector3();
    for (let column = 0; column < COLUMNS; column++) {
      const side = (column / (COLUMNS - 1)) * 2 - 1;
      point.set(side * width * height, (shoulderHeight + 0.02) * height, -back * height * (1 - 0.35 * side * side));
      if (torso.rotationQuaternion) point.applyRotationQuaternionInPlace(torso.rotationQuaternion);
      point.addInPlace(torso.position);
      for (let row = 0; row < ROWS; row++) {
        if (row > 0) {
          const depth = hem ? HEMMED_ROWS[row] : row / (ROWS - 1);
          const above = hem ? HEMMED_ROWS[row - 1] : (row - 1) / (ROWS - 1);
          const wave = Math.sin(this.time * 2.6 - depth * 5.1 + column * 0.7) * (0.05 + 0.1 * depth);
          const step = (depth - above) * length * height * (row > ROWS - 3 && !hem ? TATTERS[column] : 1);
          const x = this.wind.x * depth + wave * 0.5 + (side * (bottomWidth - width)) / length;
          const z = -0.12 + this.wind.z * (0.4 + depth) + wave;
          const scale = step / Math.hypot(x, 1, z);
          point.x += x * scale;
          point.y = Math.max(0.02 * height, point.y - scale);
          point.z += z * scale;
        }
        this.positions.set([point.x, point.y, point.z], (row * COLUMNS + column) * 3);
      }
    }
    VertexData.ComputeNormals(this.positions, this.indices, this.normals);
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, this.normals);
  }
}
