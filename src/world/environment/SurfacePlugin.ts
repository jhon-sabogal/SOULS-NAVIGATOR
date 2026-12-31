import {
  type BaseTexture,
  type Material,
  type MaterialDefines,
  MaterialPluginBase,
  type UniformBuffer,
} from "@babylonjs/core";

/** `terrain`: hierba moteada y roca con estratos. `stone`: sillares gastados, con grietas y musgo. */
export type SurfaceKind = "terrain" | "stone";

/**
 * Textura las superficies pintadas sin necesidad de coordenadas: proyecta el ruido desde los tres
 * ejes. Rompe la repetición de las montañas y envejece las ruinas.
 */
export class SurfacePlugin extends MaterialPluginBase {
  private isDetailed = true;

  constructor(
    material: Material,
    private readonly noise: BaseTexture,
    private readonly kind: SurfaceKind,
  ) {
    super(material, "Surface", 210, { SURFACE: false, SURFACE_STONE: false });
    this._enable(true);
  }

  public override getClassName(): string {
    return "SurfacePlugin";
  }

  /** En calidad baja se quedan los colores planos. */
  public setDetailed(isDetailed: boolean): void {
    if (this.isDetailed === isDetailed) return;
    this.isDetailed = isDetailed;
    this.markAllDefinesAsDirty();
  }

  public override prepareDefines(defines: MaterialDefines): void {
    defines.SURFACE = this.isDetailed;
    defines.SURFACE_STONE = this.kind === "stone";
  }

  public override getSamplers(samplers: string[]): void {
    samplers.push("surfaceNoise");
  }

  public override getActiveTextures(activeTextures: BaseTexture[]): void {
    activeTextures.push(this.noise);
  }

  public override isReadyForSubMesh(): boolean {
    return this.noise.isReady();
  }

  public override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    if (this.isDetailed) uniformBuffer.setTexture("surfaceNoise", this.noise);
  }

  public override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef SURFACE
uniform sampler2D surfaceNoise;
vec4 sampleSurface(vec3 point, vec3 weights) {
  return texture2D(surfaceNoise, point.xz) * weights.y + texture2D(surfaceNoise, point.xy) * weights.z
    + texture2D(surfaceNoise, point.zy) * weights.x;
}
#endif`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#ifdef SURFACE
  vec3 surfaceWeights = abs(normalW);
  surfaceWeights /= surfaceWeights.x + surfaceWeights.y + surfaceWeights.z;
  vec4 coarse = sampleSurface(vPositionW * 0.028, surfaceWeights);
  vec4 fine = sampleSurface(vPositionW * 0.19, surfaceWeights);
  // De lejos el grano fino solo produciría centelleo.
  float closeness = 1.0 - smoothstep(25.0, 110.0, distance(vEyePosition.xyz, vPositionW));
  #ifdef SURFACE_STONE
    float worn = 0.8 + 0.42 * coarse.r;
    float crack = smoothstep(0.5, 0.92, fine.b) * closeness;
    float stain = texture2D(surfaceNoise, vec2((vPositionW.x + vPositionW.z) * 0.13, vPositionW.y * 0.022)).g;
    baseColor.rgb *= worn * (0.86 + 0.28 * mix(0.5, fine.a, closeness));
    baseColor.rgb *= 1.0 - (1.0 - surfaceWeights.y) * smoothstep(0.5, 0.78, stain) * 0.34;
    baseColor.rgb *= 1.0 - crack * 0.42;
    float moss = smoothstep(0.52, 0.7, coarse.g * 0.62 + fine.r * 0.38) * smoothstep(0.25, 0.9, normalW.y);
    baseColor.rgb = mix(baseColor.rgb, vec3(0.33, 0.48, 0.2) * (0.7 + 0.6 * fine.a), moss * 0.5);
  #else
    float steep = 1.0 - smoothstep(0.62, 0.8, normalW.y);
    // Estratos casi horizontales, ondulados, y grietas entre ellos.
    float strata = texture2D(surfaceNoise, vec2(coarse.r * 0.5 + vPositionW.x * 0.002, vPositionW.y * 0.034 + coarse.g * 0.22)).g;
    vec3 rock = baseColor.rgb * (0.66 + 0.68 * strata) * (0.9 + 0.2 * fine.r);
    rock = mix(rock, rock * vec3(1.13, 0.98, 0.86), smoothstep(0.45, 0.65, coarse.r));
    rock *= 1.0 - smoothstep(0.55, 0.95, fine.b) * 0.32 * closeness;
    vec3 lawn = baseColor.rgb * (0.82 + 0.36 * coarse.g) * mix(1.0, 0.84 + 0.32 * fine.a, closeness);
    lawn = mix(lawn, lawn * vec3(1.12, 1.03, 0.74), smoothstep(0.5, 0.72, coarse.r) * 0.6);
    baseColor.rgb = mix(lawn, rock, steep);
  #endif
#endif`,
    };
  }
}
