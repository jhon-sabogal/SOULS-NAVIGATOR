import { type Camera, Constants, Effect, PostProcess, type Scene, Texture } from "@babylonjs/core";

/** Lado de la imagen difuminada respecto a la pantalla. */
const BLUR_RATIO = 0.25;
const STRENGTH = 0.55;

/**
 * Solo desprende luz lo que tiene un color vivo y muy brillante, o un destello blanco puro: ni las
 * nubes ni la arena deslumbran, y los ataques se siguen leyendo.
 */
const EXTRACT = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 texel;

vec3 getLight(vec2 uv) {
  vec3 color = texture2D(textureSampler, uv).rgb;
  float high = max(color.r, max(color.g, color.b));
  float low = min(color.r, min(color.g, color.b));
  float energy = smoothstep(0.88, 1.0, high) * smoothstep(0.24, 0.55, high - low);
  float flash = smoothstep(0.97, 1.0, low) * 0.7;
  return color * max(energy, flash);
}

void main(void) {
  // Cuatro muestras: con una sola, las chispas pequeñas parpadearían.
  gl_FragColor = vec4((getLight(vUV + texel) + getLight(vUV - texel)
    + getLight(vUV + texel * vec2(1.0, -1.0)) + getLight(vUV + texel * vec2(-1.0, 1.0))) * 0.25, 1.0);
}`;

const BLUR = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 texel;

void main(void) {
  vec3 sum = texture2D(textureSampler, vUV).rgb * 0.1964;
  sum += (texture2D(textureSampler, vUV + texel * 1.41).rgb + texture2D(textureSampler, vUV - texel * 1.41).rgb) * 0.2969;
  sum += (texture2D(textureSampler, vUV + texel * 3.29).rgb + texture2D(textureSampler, vUV - texel * 3.29).rgb) * 0.0945;
  sum += (texture2D(textureSampler, vUV + texel * 5.18).rgb + texture2D(textureSampler, vUV - texel * 5.18).rgb) * 0.0104;
  gl_FragColor = vec4(sum, 1.0);
}`;

const MERGE = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D original;
uniform float strength;

void main(void) {
  vec3 glow = texture2D(textureSampler, vUV).rgb * strength;
  vec3 color = texture2D(original, vUV).rgb;
  // Aclara sin quemar: lo que ya es claro apenas cambia.
  gl_FragColor = vec4(color + glow * (1.0 - color * 0.75), 1.0);
}`;

/** Halo alrededor de lo que emite luz: magia, fuegos, vetas y destellos. */
export class Bloom {
  private readonly passes: readonly PostProcess[];
  private isEnabled = false;

  constructor(
    scene: Scene,
    private readonly cameras: readonly Camera[],
  ) {
    Effect.ShadersStore.glowExtractFragmentShader = EXTRACT;
    Effect.ShadersStore.glowBlurFragmentShader = BLUR;
    Effect.ShadersStore.glowMergeFragmentShader = MERGE;
    const engine = scene.getEngine();
    const create = (name: string, shader: string, uniforms: string[], samplers: string[], ratio: number): PostProcess =>
      new PostProcess(
        name, shader, uniforms, samplers, ratio, null, Texture.BILINEAR_SAMPLINGMODE, engine, false, null,
        Constants.TEXTURETYPE_UNSIGNED_BYTE,
      );

    const extract = create("glowExtract", "glowExtract", ["texel"], [], 1);
    // La escena ya no se dibuja sobre el lienzo: el suavizado de bordes hay que pedirlo aquí.
    extract.samples = 4;
    extract.onApplyObservable.add((effect) => effect.setFloat2("texel", 1 / extract.width, 1 / extract.height));
    const blurs = [[1, 0], [0, 1], [2.2, 0], [0, 2.2]].map(([x, y], index) => {
      const blur = create(`glowBlur${index}`, "glowBlur", ["texel"], [], BLUR_RATIO);
      blur.onApplyObservable.add((effect) => effect.setFloat2("texel", x / blur.width, y / blur.height));
      return blur;
    });
    const merge = create("glowMerge", "glowMerge", ["strength"], ["original"], BLUR_RATIO);
    merge.onApplyObservable.add((effect) => {
      effect.setTextureFromPostProcess("original", extract);
      effect.setFloat("strength", STRENGTH);
    });
    this.passes = [extract, ...blurs, merge];
  }

  public setEnabled(isEnabled: boolean): void {
    if (this.isEnabled === isEnabled) return;
    this.isEnabled = isEnabled;
    for (const camera of this.cameras) {
      for (const pass of this.passes) {
        if (isEnabled) camera.attachPostProcess(pass);
        else camera.detachPostProcess(pass);
      }
    }
  }
}
