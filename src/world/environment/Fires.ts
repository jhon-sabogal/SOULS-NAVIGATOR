import {
  type BaseTexture,
  type Color3,
  Color4,
  Constants,
  Mesh,
  ParticleSystem,
  PointLight,
  type Scene,
  ShaderMaterial,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";

/** Fuego eterno o cristal luminoso; su color es el de la región. */
export interface Fire {
  /** Base de la llama, o centro del cristal. */
  position: Vector3;
  color: Color3;
  /** Altura de la llama en metros. */
  size: number;
  /** Los cristales solo tienen halo. */
  isCrystal?: boolean;
  /** Altura del suelo que ilumina; sin ella no hay charco de luz. */
  ground?: number;
}

/** Luces reales: van siempre a los fuegos más cercanos al jugador, así su número no depende de la isla. */
const LAMP_COUNT = 2;
/** Rapidez con que una luz se apaga antes de cambiar de fuego y se enciende en el siguiente. */
const LAMP_RATE = 2.2;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec2 uv2;
attribute vec4 color;
uniform mat4 view;
uniform mat4 projection;
uniform float time;
uniform float fogDensity;
varying vec2 vCorner;
varying vec4 vFire;
varying float vKind;
varying float vHaze;

void main(void) {
  float size = uv2.x;
  float flicker = 1.0 + 0.05 * sin(time * 8.3 + color.a * 40.0) + 0.04 * sin(time * 19.7 + color.a * 90.0);
  vec4 center = view * vec4(position, 1.0);
  float away = length(center.xyz);
  vec4 corner = center;
  if (uv2.y < 0.5) {
    corner.xy += uv * size * flicker;
  } else if (uv2.y < 1.5) {
    // La llama gira hacia la cámara, pero siempre sube.
    vec3 up = (view * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vec3 side = normalize(cross(up, center.xyz));
    corner.xyz += side * uv.x * size * 0.52 + up * (uv.y * 0.5 + 0.44) * size * 1.25;
  } else {
    corner = view * vec4(position + vec3(uv.x, 0.0, uv.y) * size * flicker, 1.0);
  }
  gl_Position = projection * corner;
  // Los halos se dibujan un poco por delante: si no, el suelo y las piedras los cortarían en seco.
  if (uv2.y < 0.5 || uv2.y > 1.5) {
    float nearer = uv2.y < 0.5 ? min(0.85, size * 0.45 / away) : min(0.5, 0.35 / away);
    vec4 moved = projection * vec4(corner.xyz * (1.0 - nearer), 1.0);
    gl_Position.z = moved.z / moved.w * gl_Position.w;
  }
  vCorner = uv;
  vFire = color;
  vKind = uv2.y;
  vHaze = exp(-away * away * fogDensity * fogDensity);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vCorner;
varying vec4 vFire;
varying float vKind;
varying float vHaze;
uniform float time;
uniform sampler2D noise;

void main(void) {
  // Con alfa 0 el color se suma a la imagen.
  if (vKind < 0.5) {
    float glow = max(0.0, 1.0 - length(vCorner));
    gl_FragColor = vec4(vFire.rgb * (glow * glow * 0.3 + pow(glow, 6.0) * 0.5) * vHaze, 0.0);
    return;
  }
  if (vKind > 1.5) {
    float pool = max(0.0, 1.0 - length(vCorner));
    gl_FragColor = vec4(vFire.rgb * pool * pool * 0.22 * vHaze, 0.0);
    return;
  }
  float height = vCorner.y * 0.5 + 0.5;
  float seed = vFire.a * 7.0;
  float lick = texture2D(noise, vec2(vCorner.x * 0.16 + seed, height * 0.26 - time * 0.42)).g - 0.5;
  float detail = texture2D(noise, vec2(vCorner.x * 0.34 - seed, height * 0.5 - time * 0.75)).r - 0.5;
  float across = abs(vCorner.x + (lick * 1.7 + detail * 0.7) * height);
  // Ancha abajo y acabada en punta.
  float width = 0.62 * sqrt(max(0.0, height * 5.0 * (1.0 - height))) * (1.0 - height * 0.72) + 0.02;
  float body = 1.0 - across / width + detail * 0.5 * height;
  float edge = fwidth(body) * 1.2;
  float outer = smoothstep(0.02, 0.02 + edge, body) * step(0.02, height);
  float middle = smoothstep(0.3 + height * 0.35, 0.3 + height * 0.35 + edge, body);
  float core = smoothstep(0.58 + height * 0.7, 0.58 + height * 0.7 + edge, body);
  vec3 flame = mix(vFire.rgb * 0.8, mix(vFire.rgb, vec3(1.0), 0.26), middle);
  flame = mix(flame, mix(vFire.rgb, vec3(1.0), 0.82), core);
  float alpha = outer * (0.9 - height * 0.25) * vHaze;
  gl_FragColor = vec4(flame * alpha, alpha * 0.86);
}`;

interface Lamp {
  light: PointLight;
  fire: Fire | null;
  /** De 0 a 1: cuánto se ha encendido. */
  level: number;
}

/** Todos los fuegos de la isla: llamas, halos y charcos de luz en un solo dibujo, y las luces que dan. */
export class Fires {
  private readonly material: ShaderMaterial;
  private readonly lamps: readonly Lamp[];
  private readonly sparks: ParticleSystem;
  private isLit = true;

  constructor(
    scene: Scene,
    noise: BaseTexture,
    private readonly fires: readonly Fire[],
  ) {
    this.material = new ShaderMaterial(
      "firesMat",
      scene,
      { vertexSource: VERTEX, fragmentSource: FRAGMENT },
      {
        attributes: ["position", "uv", "uv2", "color"],
        uniforms: ["view", "projection", "time", "fogDensity"],
        samplers: ["noise"],
        needAlphaBlending: true,
      },
    );
    this.material.setTexture("noise", noise);
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    const mesh = createQuads(scene, fires);
    mesh.material = this.material;

    this.lamps = Array.from({ length: LAMP_COUNT }, (_, index) => {
      const light = new PointLight(`fireLight${index}`, Vector3.Zero(), scene);
      light.intensity = 0;
      return { light, fire: null, level: 0 };
    });
    this.sparks = createSparks(scene);
  }

  /** En calidad baja las llamas se ven, pero no iluminan. */
  public setLit(isLit: boolean): void {
    this.isLit = isLit;
    for (const { light } of this.lamps) light.setEnabled(isLit);
    if (isLit) this.sparks.start();
    else this.sparks.stop();
  }

  public update(dt: number, time: number, viewer: Vector3, fogDensity: number): void {
    this.material.setFloat("time", time % 3600).setFloat("fogDensity", fogDensity);
    if (!this.isLit) return;
    const nearest = this.findNearest(viewer);
    for (const [index, lamp] of this.lamps.entries()) {
      const isWanted = lamp.fire !== null && nearest.includes(lamp.fire);
      lamp.level = Math.min(1, Math.max(0, lamp.level + (isWanted ? dt : -dt) * LAMP_RATE));
      if (!isWanted && lamp.level === 0) {
        this.move(lamp, nearest.find((fire) => this.lamps.every((other) => other.fire !== fire)) ?? null);
      }
      if (!lamp.fire) continue;
      const flicker = 1 + 0.06 * Math.sin(time * 8.3 + index * 2) + 0.05 * Math.sin(time * 19.7 + index);
      lamp.light.intensity = lamp.level * flicker * 0.85;
    }
    const hearth = nearest.find((fire) => !fire.isCrystal);
    if (hearth) {
      const { position, color, size } = hearth;
      (this.sparks.emitter as Vector3).set(position.x, position.y + size * 0.35, position.z);
      this.sparks.color1.set(color.r, color.g, color.b, 1);
      this.sparks.color2.set(0.5 + color.r / 2, 0.5 + color.g / 2, 0.5 + color.b / 2, 1);
      this.sparks.emitRate = 5 + size * 5;
    }
  }

  private move(lamp: Lamp, fire: Fire | null): void {
    lamp.fire = fire;
    if (!fire) return;
    lamp.light.position.copyFrom(fire.position);
    lamp.light.position.y += fire.size * (fire.isCrystal ? 0 : 0.7);
    lamp.light.diffuse.copyFrom(fire.color);
    lamp.light.specular.copyFrom(fire.color);
    lamp.light.range = 5 + fire.size * 7;
  }

  /** Los que más se notan desde donde está el jugador. */
  private findNearest(viewer: Vector3): Fire[] {
    const reach = (fire: Fire): number => Vector3.Distance(fire.position, viewer) / (1 + fire.size);
    const best: Fire[] = [];
    for (const fire of this.fires) {
      const index = best.findIndex((other) => reach(fire) < reach(other));
      if (index >= 0) best.splice(index, 0, fire);
      else if (best.length < LAMP_COUNT) best.push(fire);
      if (best.length > LAMP_COUNT) best.pop();
    }
    return best;
  }
}

/** Cada fuego son tres cuadrados: halo, llama y charco de luz en el suelo. */
function createQuads(scene: Scene, fires: readonly Fire[]): Mesh {
  const data = new VertexData();
  const positions: number[] = [];
  const uvs: number[] = [];
  const uvs2: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number, { color }: Fire, seed: number, size: number, kind: number): void => {
    const first = positions.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, y, z);
      uvs.push(u, v);
      uvs2.push(size, kind);
      colors.push(color.r, color.g, color.b, seed);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  fires.forEach((fire, index) => {
    const { position: { x, y, z }, size, isCrystal = false, ground } = fire;
    const seed = (index * 0.37) % 1;
    if (ground !== undefined) add(x, ground + 0.06, z, fire, seed, 1.4 + size * 2.4, 2);
    if (!isCrystal) add(x, y, z, fire, seed, size, 1);
    add(x, y + (isCrystal ? 0 : size * 0.5), z, fire, seed, size * (isCrystal ? 3.2 : 2.4), 0);
  });
  data.positions = positions;
  data.uvs = uvs;
  data.uvs2 = uvs2;
  data.colors = colors;
  data.indices = indices;
  const mesh = new Mesh("fires", scene);
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.freezeWorldMatrix();
  return mesh;
}

/** Pavesas que suben del fuego más cercano. */
function createSparks(scene: Scene): ParticleSystem {
  const system = new ParticleSystem("fireSparks", 60, scene);
  system.particleTexture = createRadialTexture("fireSparkTexture", scene, DOT_STOPS);
  system.emitter = Vector3.Zero();
  system.createCylinderEmitter(0.25, 0.1, 1, 0.2);
  system.blendMode = ParticleSystem.BLENDMODE_ADD;
  system.gravity.set(0.25, 1.1, 0.2);
  system.minEmitPower = 0.15;
  system.maxEmitPower = 0.6;
  system.minLifeTime = 0.9;
  system.maxLifeTime = 2.2;
  system.minSize = 0.03;
  system.maxSize = 0.08;
  system.colorDead = new Color4(0, 0, 0, 0);
  system.updateSpeed = 1 / 60;
  return system;
}
