import {
  Color3,
  Constants,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
  VertexBuffer,
  VertexData,
  Color4,
} from "@babylonjs/core";
import type { HeightMap } from "./HeightMap";
import { ISLAND, RIVER, RIVER_HALF_WIDTH, SEA_STACKS } from "./IslandLayout";
import { fbm, smoothstep } from "./Noise";

const SHORE = new Color3(0.42, 0.93, 0.87);
const SHALLOW = new Color3(0.1, 0.7, 0.78);
const DEEP = new Color3(0.04, 0.27, 0.52);
const FAR_RADIUS = 1500;

interface Cascade {
  /** Arranque y dirección de caída. */
  x: number;
  z: number;
  directionX: number;
  directionZ: number;
  length: number;
  width: number;
}

/** Cascadas pegadas a la ladera: siguen el relieve desde el arranque. */
const CASCADES: readonly Cascade[] = [
  { x: -12, z: 122, directionX: -0.3, directionZ: -0.95, length: 41, width: 7 },
  { x: 58, z: 128, directionX: -0.25, directionZ: -0.97, length: 34, width: 5 },
  { x: 160, z: -62, directionX: 1, directionZ: -0.12, length: 46, width: 6 },
  { x: -172, z: 24, directionX: -1, directionZ: 0.1, length: 40, width: 6 },
];

/** Océano, río y cascadas. */
export class Water {
  private readonly surfaceTexture: DynamicTexture;
  private readonly foamTexture: DynamicTexture;
  private readonly mistTexture: DynamicTexture;
  private time = 0;

  constructor(
    private readonly scene: Scene,
    private readonly heights: HeightMap,
  ) {
    this.surfaceTexture = createRippleTexture(scene);
    this.surfaceTexture.level = 0.4;
    this.foamTexture = createStreakTexture(scene);
    this.mistTexture = createPuffTexture(scene);
    const surface = this.createSurfaceMaterial();
    this.buildNearSea().material = surface;
    this.buildFarSea();
    this.buildRiver().material = surface;

    const falling = new StandardMaterial("cascadeMat", scene);
    falling.diffuseTexture = this.foamTexture;
    falling.opacityTexture = this.foamTexture;
    falling.emissiveColor = new Color3(0.45, 0.6, 0.65);
    falling.specularColor = Color3.Black();
    falling.backFaceCulling = false;
    for (const cascade of CASCADES) this.buildCascade(cascade, falling);
  }

  public update(dt: number): void {
    this.time += dt;
    this.surfaceTexture.uOffset = this.time * 0.012;
    this.surfaceTexture.vOffset = this.time * 0.019;
    this.foamTexture.vOffset = this.time * 0.55;
  }

  private createSurfaceMaterial(): StandardMaterial {
    const material = new StandardMaterial("waterMat", this.scene);
    material.bumpTexture = this.surfaceTexture;
    material.specularColor = new Color3(0.55, 0.55, 0.5);
    material.specularPower = 90;
    material.backFaceCulling = false;
    return material;
  }

  /** Rejilla con el color y la transparencia según la profundidad. */
  private buildNearSea(): Mesh {
    const size = ISLAND.size + 160;
    const mesh = MeshBuilder.CreateGround(
      "sea",
      { width: size, height: size, subdivisions: 110 },
      this.scene,
    );
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
    const colors: number[] = [];
    const uvs: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const z = positions[i + 2];
      const depth = -this.heights.getHeight(x, z);
      const offshore = smoothstep(200, 330, Math.hypot(x, z));
      let color = Color3.Lerp(SHORE, SHALLOW, smoothstep(0, 3.5, depth));
      color = Color3.Lerp(color, DEEP, Math.max(smoothstep(4, 14, depth) * 0.85, offshore));
      // Agua clara alrededor de las rocas, para que se note que salen del fondo.
      const stackDistance = SEA_STACKS.reduce(
        (best, [sx, sz, radius]) => Math.min(best, Math.hypot(x - sx, z - sz) - radius),
        Infinity,
      );
      color = Color3.Lerp(SHORE, color, smoothstep(-2, 13, stackDistance));
      colors.push(color.r, color.g, color.b, 0.55 + 0.45 * smoothstep(0, 6, depth));
      uvs.push(x / 14, z / 14);
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, colors);
    mesh.setVerticesData(VertexBuffer.UVKind, uvs);
    mesh.hasVertexAlpha = true;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  /** Anillo hasta el horizonte; la niebla lo funde con el cielo. */
  private buildFarSea(): void {
    const mesh = MeshBuilder.CreateDisc("farSea", { radius: FAR_RADIUS, tessellation: 64 }, this.scene);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = -0.6;
    const material = new StandardMaterial("farSeaMat", this.scene);
    material.diffuseColor = DEEP;
    material.specularColor = new Color3(0.12, 0.12, 0.12);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
  }

  private buildRiver(): Mesh {
    const points: { x: number; y: number; z: number }[] = [];
    for (let i = 1; i < RIVER.length; i++) {
      const a = RIVER[i - 1];
      const b = RIVER[i];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3);
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const t = j / steps;
        points.push({
          x: a.x + (b.x - a.x) * t,
          y: a.height + (b.height - a.height) * t,
          z: a.z + (b.z - a.z) * t,
        });
      }
    }
    return this.buildRibbon("river", points, RIVER_HALF_WIDTH + 1.1, 7, () => [0.3, 0.86, 0.88, 0.72]);
  }

  private buildCascade(cascade: Cascade, material: StandardMaterial): void {
    const { x, z, directionX, directionZ, length, width } = cascade;
    const points: { x: number; y: number; z: number }[] = [];
    for (let travelled = 0; travelled <= length; travelled += 1.5) {
      const px = x + directionX * travelled;
      const pz = z + directionZ * travelled;
      const y = this.heights.getHeight(px, pz) + 0.9;
      points.push({ x: px, y: Math.max(0.1, y), z: pz });
      // Las que caen al mar terminan en la superficie.
      if (y <= 0.1) break;
    }
    const mesh = this.buildRibbon(`cascade_${x}`, points, width / 2, 9, () => [1, 1, 1, 1]);
    mesh.material = material;
    this.createMist(points[points.length - 1], width);
  }

  /** Cinta horizontal a lo largo de una línea. */
  private buildRibbon(
    name: string,
    points: readonly { x: number; y: number; z: number }[],
    halfWidth: number,
    textureLength: number,
    getColor: (index: number) => [number, number, number, number],
  ): Mesh {
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let travelled = 0;
    points.forEach((point, index) => {
      const previous = points[Math.max(0, index - 1)];
      const next = points[Math.min(points.length - 1, index + 1)];
      const length = Math.hypot(next.x - previous.x, next.z - previous.z) || 1;
      const sideX = (-(next.z - previous.z) / length) * halfWidth;
      const sideZ = ((next.x - previous.x) / length) * halfWidth;
      if (index > 0) {
        travelled += Math.hypot(point.x - previous.x, point.y - previous.y, point.z - previous.z);
      }
      for (const side of [-1, 1]) {
        positions.push(point.x + sideX * side, point.y, point.z + sideZ * side);
        uvs.push(side < 0 ? 0 : 1, travelled / textureLength);
        colors.push(...getColor(index));
      }
      if (index === 0) return;
      const base = index * 2;
      indices.push(base - 2, base - 1, base, base, base - 1, base + 1);
    });
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = normals.map((value, i) => (i % 3 === 1 ? Math.abs(value) : value));
    data.uvs = uvs;
    data.colors = colors;
    const mesh = new Mesh(name, this.scene);
    data.applyToMesh(mesh);
    mesh.hasVertexAlpha = true;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  private createMist(position: { x: number; y: number; z: number }, width: number): void {
    const mist = new ParticleSystem("cascadeMist", 40, this.scene);
    mist.particleTexture = this.mistTexture;
    mist.emitter = new Vector3(position.x, position.y + 0.5, position.z);
    mist.createBoxEmitter(
      new Vector3(-0.5, 1, -0.5),
      new Vector3(0.5, 2, 0.5),
      new Vector3(-width / 2, 0, -width / 2),
      new Vector3(width / 2, 0.5, width / 2),
    );
    mist.blendMode = Constants.ALPHA_COMBINE;
    mist.minSize = 2.5;
    mist.maxSize = 5;
    mist.minLifeTime = 1.4;
    mist.maxLifeTime = 2.6;
    mist.emitRate = 14;
    mist.color1 = new Color4(1, 1, 1, 0.22);
    mist.color2 = new Color4(0.85, 0.97, 1, 0.16);
    mist.colorDead = new Color4(1, 1, 1, 0);
    mist.start();
  }
}

/** Mapa de relieve de pequeñas olas, repetible sin costuras. */
function createRippleTexture(scene: Scene): DynamicTexture {
  const size = 128;
  const texture = new DynamicTexture("rippleTexture", size, scene, true);
  const context = texture.getContext() as CanvasRenderingContext2D;
  const image = context.createImageData(size, size);
  // Se recorre un toro para que los bordes coincidan.
  const height = (px: number, py: number): number => {
    const a = (px / size) * Math.PI * 2;
    const b = (py / size) * Math.PI * 2;
    return fbm(Math.cos(a) * 1.8 + Math.cos(b) * 1.3 + 7, Math.sin(a) * 1.8 + Math.sin(b) * 1.3 + 3, 3);
  };
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (height(px + 1, py) - height(px - 1, py)) * 9;
      const dy = (height(px, py + 1) - height(px, py - 1)) * 9;
      const length = Math.hypot(dx, dy, 1);
      image.data.set(
        [(-dx / length) * 127 + 128, (-dy / length) * 127 + 128, (1 / length) * 127 + 128, 255],
        (py * size + px) * 4,
      );
    }
  }
  context.putImageData(image, 0, 0);
  // Por defecto las texturas dinámicas no se repiten.
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.update();
  return texture;
}

/** Vetas verticales de espuma para el agua que cae. */
function createStreakTexture(scene: Scene): DynamicTexture {
  const size = 128;
  const texture = new DynamicTexture("cascadeTexture", size, scene, true);
  texture.hasAlpha = true;
  const context = texture.getContext() as CanvasRenderingContext2D;
  context.fillStyle = "rgba(150, 225, 240, 0.62)";
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const x = (i * 53) % size;
    const y = (i * 89) % size;
    const length = 30 + ((i * 37) % 60);
    context.fillStyle = `rgba(255, 255, 255, ${0.3 + (i % 5) * 0.12})`;
    // Se dibuja dos veces para que la veta continúe al repetirse la textura.
    context.fillRect(x, y, 2 + (i % 3), length);
    context.fillRect(x, y - size, 2 + (i % 3), length);
  }
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.update();
  return texture;
}

function createPuffTexture(scene: Scene): DynamicTexture {
  const size = 64;
  const texture = new DynamicTexture("mistTexture", size, scene, false);
  texture.hasAlpha = true;
  const context = texture.getContext() as CanvasRenderingContext2D;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  texture.update();
  return texture;
}
