import { Color3, Color4, Mesh, MeshBuilder, type Scene, type StandardMaterial, type TransformNode, Vector3, VertexBuffer, VertexData } from "@babylonjs/core";
import { createLimb, createRock, mergePainted, paint } from "@/world/island/MeshPainter";
import { createRandom } from "@/world/island/Noise";
import { type Layer, type SculptedShape, Sculptor } from "./Sculptor";

export type Point = readonly [number, number, number];
/** Ancho y fondo de una sección horizontal. */
export type Section = readonly [number, number];
/** Color de una pieza; el de las metálicas incluye cuánto reflejan, y el de la piel, -1. */
export type Finish = Color3 | Color4;

/**
 * Taller de armaduras: piezas sencillas de metal gastado que se acumulan y se unen en una malla por
 * hueso. Las medidas van en fracciones de la altura del personaje.
 */
export class ArmorKit {
  private parts: Mesh[] = [];
  private lights: Mesh[] = [];
  private readonly random: () => number;

  constructor(
    private readonly scene: Scene,
    private readonly height: number,
    seed: number,
  ) {
    this.random = createRandom(seed);
  }

  /** Prisma de sección distinta arriba y abajo; `sides` = 4 da una plancha recta. */
  public plate(at: Point, bottom: Section, top: Section, height: number, color: Finish, rotation: Point = [0, 0, 0]): this {
    const mesh = MeshBuilder.CreateBox("plate", { size: 1 }, this.scene);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    const indices = mesh.getIndices();
    if (positions && indices) {
      for (let i = 0; i < positions.length; i += 3) {
        const [width, depth] = positions[i + 1] > 0 ? top : bottom;
        positions[i] *= width * this.height;
        positions[i + 1] *= height * this.height;
        positions[i + 2] *= depth * this.height;
      }
      const normals: number[] = [];
      VertexData.ComputeNormals(positions, indices, normals);
      mesh.setVerticesData(VertexBuffer.PositionKind, positions);
      mesh.setVerticesData(VertexBuffer.NormalKind, normals);
      mesh.refreshBoundingInfo();
    }
    return this.add(mesh, at, rotation, color);
  }

  /** Pieza que envuelve el cuerpo o un miembro, facetada. */
  public drum(at: Point, bottom: Section, top: Section, height: number, color: Finish, sides = 8, rotation: Point = [0, 0, 0]): this {
    const mesh = MeshBuilder.CreateCylinder("drum", { diameter: 1, height: 1, tessellation: sides }, this.scene);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (positions) {
      for (let i = 0; i < positions.length; i += 3) {
        const [width, depth] = positions[i + 1] > 0 ? top : bottom;
        positions[i] *= width * this.height;
        positions[i + 1] *= height * this.height;
        positions[i + 2] *= depth * this.height;
      }
      mesh.setVerticesData(VertexBuffer.PositionKind, positions);
      mesh.refreshBoundingInfo();
    }
    return this.add(mesh, at, rotation, color);
  }

  /** Pieza abombada: hombreras, rodilleras y yelmos. */
  public dome(at: Point, size: Point, color: Finish, rotation: Point = [0, 0, 0]): this {
    const mesh = MeshBuilder.CreateSphere("dome", { diameter: 1, segments: 3 }, this.scene);
    mesh.scaling.set(size[0] * this.height, size[1] * this.height, size[2] * this.height);
    mesh.bakeCurrentTransformIntoVertices();
    return this.add(mesh, at, rotation, color);
  }

  /**
   * Volumen continuo hecho de secciones ovaladas, de abajo arriba: cabezas, torsos y melenas. Cada una es
   * [altura, ancho, fondo, adelanto]; con `sides` par queda una cara plana justo delante. `isSmooth` le quita
   * las aristas: carne en vez de coraza.
   */
  public loft(sections: readonly (readonly [number, number, number, number])[], color: Finish, { sides = 10, isSmooth = false } = {}): this {
    const { height } = this;
    const positions: number[] = [];
    const indices: number[] = [];
    for (const [y, width, depth, z] of sections) {
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2;
        positions.push(((Math.cos(angle) * width) / 2) * height, y * height, (z + (Math.sin(angle) * depth) / 2) * height);
      }
    }
    const last = sections.length - 1;
    for (let ring = 0; ring < last; ring++) {
      for (let i = 0; i < sides; i++) {
        const [a, b] = [ring * sides + i, ring * sides + ((i + 1) % sides)];
        indices.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
    for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i, last * sides, last * sides + i, last * sides + i + 1);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    data.normals = normals;
    // Las demás piezas las llevan, y para unirlas todas deben tener lo mismo.
    data.uvs = new Array((positions.length / 3) * 2).fill(0);
    const mesh = new Mesh("loft", this.scene);
    data.applyToMesh(mesh);
    return this.add(mesh, [0, 0, 0], [0, 0, 0], color, isSmooth);
  }

  /** Modela lo que va dentro de `build` a otra escala y en otro sitio. */
  public scaled(scale: number, at: Point, build: (kit: ArmorKit) => void): this {
    const inner = new ArmorKit(this.scene, this.height * scale, Math.floor(this.random() * 1000) + 1);
    build(inner);
    const { parts, lights } = inner.take();
    for (const mesh of [...parts, ...lights]) mesh.position.addInPlaceFromFloats(at[0] * this.height, at[1] * this.height, at[2] * this.height);
    this.parts.push(...parts);
    this.lights.push(...lights);
    return this;
  }

  /** Cabeza o cuerpo esculpido, con lo que lleve ceñido; devuelve el escultor para colocar cosas encima. */
  public sculpt(shape: SculptedShape, ...layers: readonly Layer[]): Sculptor {
    const sculptor = new Sculptor(this.scene, shape);
    for (const mesh of [sculptor.createBody(), ...layers.map((layer) => sculptor.createLayer(layer))]) {
      mesh.scaling.setAll(this.height);
      mesh.bakeCurrentTransformIntoVertices();
      this.parts.push(mesh);
    }
    return sculptor;
  }

  /** Pedrusco irregular; `size` es su radio en cada eje. */
  public rock(at: Point, size: Point, seed: number, color: Finish): this {
    const mesh = createRock(this.scene, "rock", seed, Color3.White(), 1);
    mesh.scaling.set(size[0] * this.height, size[1] * this.height, size[2] * this.height);
    mesh.bakeCurrentTransformIntoVertices();
    return this.add(mesh, at, [0, 0, 0], color);
  }

  /** Cadena de tramos cónicos: miembros, plumas, cuernos y pinchos. */
  public limb(points: readonly (readonly [number, number, number, number])[], color: Finish, sides = 6): this {
    for (let i = 1; i < points.length; i++) {
      this.parts.push(this.createSegment(points[i - 1], points[i], color, sides));
    }
    return this;
  }

  /** Hoja a lo largo de +Z, ancha en Y y fina en X; cada tramo es [z, ancho, desplazamiento]. */
  public blade(stations: readonly (readonly [number, number, number])[], thickness: number, color: Finish): this {
    for (let i = 1; i < stations.length; i++) {
      const [fromZ, fromWidth, fromShift] = stations[i - 1];
      const [toZ, toWidth, toShift] = stations[i];
      const mesh = MeshBuilder.CreateCylinder("blade", { diameter: 1, height: 1, tessellation: 4 }, this.scene);
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      if (positions) {
        for (let k = 0; k < positions.length; k += 3) {
          const isEnd = positions[k + 1] > 0;
          const width = isEnd ? toWidth : fromWidth;
          const [x, z] = [positions[k], positions[k + 2]];
          // Sección romboidal: las esquinas del prisma caen sobre los filos y las caras.
          positions[k] = x * thickness * this.height * Math.min(1, width / Math.max(fromWidth, toWidth) + 0.15);
          positions[k + 1] = (z * width + (isEnd ? toShift : fromShift)) * this.height;
          positions[k + 2] = (isEnd ? toZ : fromZ) * this.height;
        }
        mesh.setVerticesData(VertexBuffer.PositionKind, positions);
        mesh.refreshBoundingInfo();
      }
      this.add(mesh, [0, 0, 0], [0, 0, 0], color);
    }
    return this;
  }

  /**
   * Plancha a lo largo de +Z, con su propio perfil: cada tramo es [z, canto de abajo, canto de arriba]
   * y `thickness`, el grosor en cada canto. Sirve para hojas rectas, curvas o melladas.
   */
  public slab(stations: readonly Point[], thickness: Section, color: Finish, x = 0): this {
    for (let i = 1; i < stations.length; i++) {
      const mesh = MeshBuilder.CreateBox("slab", { size: 1 }, this.scene);
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      const indices = mesh.getIndices();
      if (positions && indices) {
        for (let k = 0; k < positions.length; k += 3) {
          const [z, low, high] = stations[positions[k + 2] > 0 ? i : i - 1];
          const isHigh = positions[k + 1] > 0;
          positions[k] = (positions[k] * thickness[isHigh ? 1 : 0] + x) * this.height;
          positions[k + 1] = (isHigh ? high : low) * this.height;
          positions[k + 2] = z * this.height;
        }
        const normals: number[] = [];
        VertexData.ComputeNormals(positions, indices, normals);
        mesh.setVerticesData(VertexBuffer.PositionKind, positions);
        mesh.setVerticesData(VertexBuffer.NormalKind, normals);
        mesh.refreshBoundingInfo();
      }
      this.add(mesh, [0, 0, 0], [0, 0, 0], color);
    }
    return this;
  }

  /** Grieta o rendija por la que asoma la energía. */
  public glow(points: readonly Point[], width: number): this {
    for (let i = 1; i < points.length; i++) {
      const from = [...points[i - 1], width] as const;
      const to = [...points[i], i === points.length - 1 ? width * 0.3 : width] as const;
      this.lights.push(this.createSegment(from, to, Color3.White(), 4));
    }
    return this;
  }

  /** Cristal o farol tallado: como `limb`, pero hecho de energía. */
  public crystal(points: readonly (readonly [number, number, number, number])[], sides = 4): this {
    for (let i = 1; i < points.length; i++) {
      this.lights.push(this.createSegment(points[i - 1], points[i], Color3.White(), sides));
    }
    return this;
  }

  /** Entrega las piezas sueltas y deja el taller vacío. */
  public take(): { parts: Mesh[]; lights: Mesh[] } {
    const { parts, lights } = this;
    this.parts = [];
    this.lights = [];
    return { parts, lights };
  }

  /** Une lo acumulado y lo cuelga de un hueso; devuelve la armadura y, si las hay, las luces. */
  public attach(name: string, bone: TransformNode, armor: StandardMaterial, energy: StandardMaterial): Mesh[] {
    const meshes: Mesh[] = [];
    const { parts, lights } = this.take();
    const finish = (parts: Mesh[], suffix: string, material: StandardMaterial): void => {
      if (parts.length === 0) return;
      const mesh = mergePainted(`${name}${suffix}`, parts);
      mesh.parent = bone;
      mesh.material = material;
      meshes.push(mesh);
    };
    finish(parts, "", armor);
    if (meshes[0]) meshes[0].receiveShadows = true;
    finish(lights, "Glow", energy);
    return meshes;
  }

  private add(mesh: Mesh, at: Point, rotation: Point, color: Finish, isSmooth = false): this {
    mesh.position.set(at[0] * this.height, at[1] * this.height, at[2] * this.height);
    mesh.rotation.set(...rotation);
    this.parts.push(this.wear(mesh, color, isSmooth));
    return this;
  }

  private createSegment(
    from: readonly [number, number, number, number],
    to: readonly [number, number, number, number],
    color: Finish,
    sides: number,
  ): Mesh {
    const { height } = this;
    const mesh = createLimb(
      this.scene,
      new Vector3(from[0], from[1], from[2]).scaleInPlace(height),
      new Vector3(to[0], to[1], to[2]).scaleInPlace(height),
      from[3] * height,
      to[3] * height,
      Color3.White(),
      sides,
    );
    return this.wear(mesh, color);
  }

  /** Metal viejo: cada cara tiene un tono algo distinto y las partes bajas están más sucias. */
  private wear(mesh: Mesh, color: Finish, isSmooth = false): Mesh {
    const polish = color instanceof Color4 ? Math.min(1, color.a) : 0;
    if (!isSmooth) mesh.convertToFlatShadedMesh();
    paint(mesh, new Color3(color.r, color.g, color.b), isSmooth ? 0.12 : 0.3, [polish, polish]);
    if (isSmooth) return mesh;
    const colors = mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) return mesh;
    for (let vertex = 0; vertex < colors.length / 4; vertex += 3) {
      const tone = polish < 0 ? 0.95 + this.random() * 0.08 : 0.84 + this.random() * 0.26;
      for (let k = 0; k < 3; k++) {
        for (let channel = 0; channel < 3; channel++) colors[(vertex + k) * 4 + channel] *= tone;
      }
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, colors);
    return mesh;
  }
}
