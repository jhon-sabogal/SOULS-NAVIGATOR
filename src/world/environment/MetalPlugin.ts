import {
  type BaseTexture,
  Color3,
  Color4,
  type Material,
  type MaterialDefines,
  MaterialPluginBase,
  type UniformBuffer,
  Vector3,
} from "@babylonjs/core";
import type { Mood } from "./Mood";

/** Lo que se refleja en el metal: el cielo, el suelo y el sol del momento. Lo comparten todas las armaduras. */
const surroundings = {
  zenith: new Color3(),
  horizon: new Color3(),
  ground: new Color3(),
  sun: new Color3(),
  towardsSun: Vector3.Up(),
  noise: null as BaseTexture | null,
};

export function setMetalNoise(noise: BaseTexture): void {
  surroundings.noise = noise;
}

export function reflectMood({ zenith, horizon, ground, sun, sunIntensity, ambientIntensity }: Mood, towardsSun: Vector3): void {
  zenith.scaleToRef(0.5 + ambientIntensity * 0.6, surroundings.zenith);
  horizon.scaleToRef(0.45 + ambientIntensity * 0.75, surroundings.horizon);
  ground.scaleToRef(ambientIntensity * 0.75, surroundings.ground);
  sun.scaleToRef(sunIntensity, surroundings.sun);
  surroundings.towardsSun.copyFrom(towardsSun);
}

/**
 * Metal gastado: refleja el cielo con el tono de la pieza y tiene mugre y arañazos. Cuánto refleja
 * cada pieza va en la transparencia de sus vértices, así la tela y el cuero no brillan; en negativo es
 * piel, que además es lisa.
 */
export class MetalPlugin extends MaterialPluginBase {
  /** Con cardenillo, como el bronce que lleva siglos a la intemperie. */
  private readonly isAncient: boolean;
  private readonly aura: Color4;

  constructor(material: Material, { isAncient = false, aura = new Color4(0, 0, 0, 0) } = {}) {
    super(material, "Metal", 220, { METAL: false, METAL_ANCIENT: false });
    this.isAncient = isAncient;
    this.aura = aura;
    this._enable(true);
  }

  public override getClassName(): string {
    return "MetalPlugin";
  }

  public override prepareDefines(defines: MaterialDefines): void {
    defines.METAL = true;
    defines.METAL_ANCIENT = this.isAncient;
  }

  public override getSamplers(samplers: string[]): void {
    samplers.push("metalNoise");
  }

  public override isReadyForSubMesh(): boolean {
    return surroundings.noise?.isReady() ?? false;
  }

  public override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    const names = ["metalZenith", "metalHorizon", "metalGround", "metalSun", "metalSunDirection"];
    return {
      ubo: [...names.map((name) => ({ name, size: 3, type: "vec3" })), { name: "metalAura", size: 4, type: "vec4" }],
      fragment: [...names.map((name) => `uniform vec3 ${name};`), "uniform vec4 metalAura;"].join("\n"),
    };
  }

  public override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.updateColor3("metalZenith", surroundings.zenith);
    uniformBuffer.updateColor3("metalHorizon", surroundings.horizon);
    uniformBuffer.updateColor3("metalGround", surroundings.ground);
    uniformBuffer.updateColor3("metalSun", surroundings.sun);
    uniformBuffer.updateVector3("metalSunDirection", surroundings.towardsSun);
    uniformBuffer.updateDirectColor4("metalAura", this.aura);
    if (surroundings.noise) uniformBuffer.setTexture("metalNoise", surroundings.noise);
  }

  public override getCustomCode(shaderType: string): Record<string, string> {
    if (shaderType === "vertex") {
      return {
        CUSTOM_VERTEX_DEFINITIONS: "varying vec4 vMetalPoint;",
        // Sin huesos ni giros: los arañazos acompañan a la pieza.
        CUSTOM_VERTEX_MAIN_END: `
#ifdef VERTEXCOLOR
  vMetalPoint = vec4(position, color.a);
#endif`,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
varying vec4 vMetalPoint;
uniform sampler2D metalNoise;`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#if defined(METAL) && defined(VERTEXCOLOR)
  vec2 metalUv = vMetalPoint.xy * 1.3 + vMetalPoint.zx * vec2(0.9, 0.5);
  float grime = texture2D(metalNoise, metalUv * 0.55).g;
  float scratches = texture2D(metalNoise, metalUv * vec2(2.6, 0.32)).a;
  float shine = max(vMetalPoint.w, 0.0);
  // La tela y el cuero solo tienen una trama suave.
  float weave = mix(0.86 + 0.28 * scratches, 1.0, step(vMetalPoint.w, -0.5));
  baseColor.rgb *= mix(weave, (0.62 + 0.72 * grime) * weave, shine);
  float polish = shine * smoothstep(0.18, 0.66, grime * 0.55 + scratches * 0.45);
  #ifdef METAL_ANCIENT
    float patina = smoothstep(0.44, 0.62, texture2D(metalNoise, metalUv * 0.38 + 0.4).r) * shine;
    baseColor.rgb = mix(baseColor.rgb, vec3(0.27, 0.52, 0.45) * (0.7 + 0.5 * scratches), patina * 0.8);
    polish *= 1.0 - patina * 0.8;
  #endif
#endif`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
#if defined(METAL) && defined(VERTEXCOLOR)
  vec3 mirrored = reflect(-viewDirectionW, normalW);
  vec3 seen = mix(metalGround, metalHorizon, smoothstep(-0.4, 0.04, mirrored.y));
  seen = mix(seen, metalZenith, smoothstep(0.08, 0.75, mirrored.y));
  float sunward = max(dot(mirrored, metalSunDirection), 0.0);
  seen += metalSun * (pow(sunward, 5.0) * 0.3 + pow(sunward, 36.0) * 0.9);
  float rim = pow(1.0 - max(dot(normalW, viewDirectionW), 0.0), 3.0);
  vec3 tint = mix(min(baseColor.rgb * 1.7, vec3(1.0)), vec3(1.0), rim * 0.7);
  color.rgb = mix(color.rgb, color.rgb * 0.5 + seen * tint, polish * (0.42 + 0.4 * rim));
  // El aura es más viva en el contorno y deja ver la armadura.
  float outline = pow(1.0 - max(dot(normalW, viewDirectionW), 0.0), 1.3);
  color.rgb = mix(color.rgb, metalAura.rgb, metalAura.a * (0.3 + 0.7 * outline));
#endif`,
    };
  }
}
