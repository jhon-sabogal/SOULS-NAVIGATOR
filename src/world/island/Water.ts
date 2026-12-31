import {
  type BaseTexture,
  Color3,
  Color4,
  Constants,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  RawTexture,
  Scene,
  ShaderMaterial,
  StandardMaterial,
  Texture,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import type { Mood } from "../environment/Mood";
import type { HeightMap } from "./HeightMap";
import { ISLAND, RIVER, RIVER_HALF_WIDTH, SEA_STACKS } from "./IslandLayout";
import { fbm } from "./Noise";
import { WATER_FRAGMENT, WATER_VERTEX } from "./WaterShader";

/** Lado del mar cercano, que tiene oleaje; más allá solo hay un anillo liso hasta el horizonte. */
const NEAR_SIZE = ISLAND.size + 160;
const FAR_RADIUS = 1500;
const DEPTH_MAP_SIZE = 512;
/** Profundidad en metros que equivale a 1 en el mapa. */
const DEPTH_RANGE = 16;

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
  private readonly materials: readonly ShaderMaterial[];
  private readonly foamTexture: DynamicTexture;
  private readonly mistTexture: DynamicTexture;

  constructor(
    private readonly scene: Scene,
    private readonly heights: HeightMap,
    noise: BaseTexture,
  ) {
    this.foamTexture = createStreakTexture(scene);
    this.mistTexture = createPuffTexture(scene);
    const ripples = createRippleTexture(scene);
    const depth = this.createDepthMap();
    const sea = this.createMaterial("seaMat", [], ripples, noise, depth);
    const river = this.createMaterial("riverMat", ["#define RIVER"], ripples, noise, depth);
    this.materials = [sea, river];

    this.buildNearSea().material = sea;
    this.buildFarSea().material = sea;
    this.buildRiver().material = river;

    const falling = new StandardMaterial("cascadeMat", scene);
    falling.diffuseTexture = this.foamTexture;
    falling.opacityTexture = this.foamTexture;
    falling.emissiveColor = new Color3(0.45, 0.6, 0.65);
    falling.specularColor = Color3.Black();
    falling.backFaceCulling = false;
    for (const cascade of CASCADES) this.buildCascade(cascade, falling);
  }

  /** `time` en segundos; el color y el brillo siguen la luz del momento. */
  public update(time: number, mood: Mood, towardsSun: Vector3): void {
    this.foamTexture.vOffset = time * 0.55;
    const light = mood.ambient.scale(mood.ambientIntensity);
    light.addInPlace(mood.sun.scale(mood.sunIntensity * 0.42));
    for (const material of this.materials) {
      material
        .setFloat("time", time)
        .setFloat("fogDensity", mood.fogDensity)
        .setColor3("zenith", mood.zenith)
        .setColor3("horizon", mood.horizon)
        .setColor3("sunColor", mood.sun.scale(mood.sunIntensity))
        .setColor3("light", light)
        .setVector3("sunDirection", towardsSun);
    }
  }

  private createMaterial(
    name: string,
    defines: string[],
    ripples: BaseTexture,
    noise: BaseTexture,
    depth: BaseTexture,
  ): ShaderMaterial {
    const material = new ShaderMaterial(
      name,
      this.scene,
      { vertexSource: WATER_VERTEX, fragmentSource: WATER_FRAGMENT },
      {
        attributes: ["position", "uv"],
        uniforms: [
          "world", "viewProjection", "cameraPosition", "time", "fogDensity", "zenith", "horizon", "sunColor", "light",
          "sunDirection", "mapSize",
        ],
        samplers: ["ripples", "noise", "depthMap"],
        defines,
        needAlphaBlending: true,
      },
    );
    material.setTexture("ripples", ripples);
    material.setTexture("noise", noise);
    material.setTexture("depthMap", depth);
    material.setFloat("mapSize", NEAR_SIZE);
    material.backFaceCulling = false;
    return material;
  }

  /** Profundidad del agua en cada punto: de ella salen el color, la transparencia y la espuma. */
  private createDepthMap(): RawTexture {
    const data = new Uint8Array(DEPTH_MAP_SIZE * DEPTH_MAP_SIZE);
    for (let row = 0; row < DEPTH_MAP_SIZE; row++) {
      for (let column = 0; column < DEPTH_MAP_SIZE; column++) {
        const x = ((column + 0.5) / DEPTH_MAP_SIZE - 0.5) * NEAR_SIZE;
        const z = ((row + 0.5) / DEPTH_MAP_SIZE - 0.5) * NEAR_SIZE;
        // Agua clara alrededor de las rocas, para que se note que salen del fondo.
        const stack = SEA_STACKS.reduce(
          (best, [sx, sz, radius]) => Math.min(best, Math.hypot(x - sx, z - sz) - radius),
          Infinity,
        );
        const depth = Math.min(-this.heights.getHeight(x, z), Math.max(0, stack + 1) * 0.55);
        data[row * DEPTH_MAP_SIZE + column] = Math.min(1, Math.max(0, depth / DEPTH_RANGE)) * 255;
      }
    }
    return new RawTexture(
      data,
      DEPTH_MAP_SIZE,
      DEPTH_MAP_SIZE,
      Constants.TEXTUREFORMAT_R,
      this.scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    );
  }

  private buildNearSea(): Mesh {
    const mesh = MeshBuilder.CreateGround("sea", { width: NEAR_SIZE, height: NEAR_SIZE, subdivisions: 140 }, this.scene);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  /** Anillo hasta el horizonte; la bruma lo funde con el cielo. */
  private buildFarSea(): Mesh {
    const inner = NEAR_SIZE * 0.47;
    const segments = 72;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      for (const radius of [inner, FAR_RADIUS]) {
        positions.push(Math.cos(angle) * radius, -0.45, Math.sin(angle) * radius);
      }
      if (i === 0) continue;
      const base = i * 2;
      indices.push(base - 2, base - 1, base, base, base - 1, base + 1);
    }
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.uvs = new Array((positions.length / 3) * 2).fill(0);
    const mesh = new Mesh("farSea", this.scene);
    data.applyToMesh(mesh);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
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
    return this.buildRibbon("river", points, RIVER_HALF_WIDTH + 1.1, 7);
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
    const mesh = this.buildRibbon(`cascade_${x}`, points, width / 2, 9);
    mesh.material = material;
    this.createMist(points[points.length - 1], width);
  }

  /** Cinta horizontal a lo largo de una línea. */
  private buildRibbon(
    name: string,
    points: readonly { x: number; y: number; z: number }[],
    halfWidth: number,
    textureLength: number,
  ): Mesh {
    const positions: number[] = [];
    const uvs: number[] = [];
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
    const mesh = new Mesh(name, this.scene);
    data.applyToMesh(mesh);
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
