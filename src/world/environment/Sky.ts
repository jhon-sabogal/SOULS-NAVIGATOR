import { type BaseTexture, Mesh, MeshBuilder, type Scene, ShaderMaterial, type Vector3 } from "@babylonjs/core";
import type { Mood } from "./Mood";

/** Capa que ven tanto la cámara del juego como la del retrato del personaje. */
export const SHARED_LAYER = 0x1fffffff;

const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDirection;
void main(void) {
  vDirection = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

/** Las nubes son dos capas de ruido que se deslizan sobre un techo plano, así huyen hacia el horizonte. */
const FRAGMENT = `
precision highp float;
varying vec3 vDirection;
uniform sampler2D noise;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 sunColor;
uniform vec3 sunDirection;
uniform float time;
uniform float clouds;

float getDensity(vec2 uv) {
  float large = texture2D(noise, uv * 0.055 + time * vec2(0.00055, 0.0002)).r;
  float detail = texture2D(noise, uv * 0.16 + time * vec2(0.0013, -0.0003)).g;
  return large * 0.68 + detail * 0.32;
}

void main(void) {
  vec3 direction = normalize(vDirection);
  float altitude = max(direction.y, 0.0);
  vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.52, altitude));

  float facing = max(dot(direction, sunDirection), 0.0);
  float halo = pow(facing, 7.0) * 0.2 + pow(facing, 48.0) * 0.28;
  color = mix(color, sunColor, clamp(halo, 0.0, 1.0));

  vec2 uv = direction.xz / (altitude + 0.16);
  float density = getDensity(uv);
  float threshold = mix(0.66, 0.4, clouds);
  float cover = smoothstep(threshold, threshold + 0.1, density) * smoothstep(0.015, 0.13, altitude);
  // Más claras por el lado del sol y con la panza en sombra.
  float shade = clamp((density - getDensity(uv + sunDirection.xz * 0.55)) * 4.5 + 0.62, 0.0, 1.0);
  vec3 lit = mix(vec3(1.0), sunColor, 0.4) * 1.02;
  vec3 dark = mix(horizon, zenith, 0.34) * 0.92;
  vec3 cloud = mix(dark, lit, shade) + sunColor * pow(facing, 10.0) * 0.18;
  color = mix(color, cloud, cover * 0.94);

  color += sunColor * smoothstep(0.99915, 0.99955, facing) * (1.0 - cover * 0.85);
  // Rompe las franjas del degradado.
  color += (texture2D(noise, gl_FragCoord.xy / 256.0).a - 0.5) * 0.012;
  gl_FragColor = vec4(color, 1.0);
}`;

/** Bóveda del cielo: degradado, sol y nubes en movimiento. */
export class Sky {
  public readonly mesh: Mesh;
  private readonly material: ShaderMaterial;

  constructor(scene: Scene, noise: BaseTexture, diameter: number) {
    this.mesh = MeshBuilder.CreateSphere("skyDome", { diameter, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
    this.mesh.isPickable = false;
    // También se ve detrás del retrato del personaje.
    this.mesh.layerMask = SHARED_LAYER;
    this.mesh.infiniteDistance = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.material = new ShaderMaterial(
      "skyMat",
      scene,
      { vertexSource: VERTEX, fragmentSource: FRAGMENT },
      {
        attributes: ["position"],
        uniforms: ["worldViewProjection", "zenith", "horizon", "sunColor", "sunDirection", "time", "clouds"],
        samplers: ["noise"],
      },
    );
    this.material.setTexture("noise", noise);
    this.material.backFaceCulling = false;
    this.mesh.material = this.material;
  }

  /** `towardsSun` es la dirección en la que está el sol. */
  public update(time: number, mood: Mood, towardsSun: Vector3): void {
    this.material
      .setColor3("zenith", mood.zenith)
      .setColor3("horizon", mood.horizon)
      .setColor3("sunColor", mood.sun)
      .setVector3("sunDirection", towardsSun)
      .setFloat("time", time)
      .setFloat("clouds", mood.clouds);
  }
}
