import { type Material, type MaterialDefines, MaterialPluginBase, type UniformBuffer } from "@babylonjs/core";

/** Viento de toda la isla; lo comparten todas las plantas. */
export const wind = { time: 0, strength: 1 };

/** Fuerza de la ráfaga que pasa por un punto, de 0 a 1: la misma que mece allí la hierba. */
export function getGust(x: number, z: number): number {
  const phase = x * 0.06 + z * 0.045 - wind.time * 1.15;
  return Math.min(1, Math.max(0, (0.55 + 0.45 * Math.sin(phase) + 0.3 * Math.sin(phase * 2.7 + 1.3)) / 1.2));
}

/**
 * Mece la vegetación. Lo que se mueve cada vértice va en el alfa de su color: 0 en los troncos y 1
 * en las hojas y las puntas de la hierba.
 */
export class WindPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, "Wind", 200, { WIND: false });
    this._enable(true);
  }

  public override getClassName(): string {
    return "WindPlugin";
  }

  public override prepareDefines(defines: MaterialDefines): void {
    defines.WIND = true;
  }

  public override getUniforms(): { ubo: { name: string; size: number; type: string }[]; vertex: string } {
    return {
      ubo: [{ name: "windState", size: 2, type: "vec2" }],
      vertex: "uniform vec2 windState;",
    };
  }

  public override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.updateFloat2("windState", wind.time, wind.strength);
  }

  public override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== "vertex") return null;
    return {
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#if defined(WIND) && defined(VERTEXCOLOR)
  float windAt = dot(worldPos.xz, vec2(0.06, 0.045)) - windState.x * 1.15;
  // Ráfagas que recorren el campo y, encima, el temblor de las hojas.
  float gust = 0.55 + 0.45 * sin(windAt) + 0.3 * sin(windAt * 2.7 + 1.3);
  float flutter = sin(windState.x * 5.2 + worldPos.x * 2.1 + worldPos.z * 1.7 + positionUpdated.y * 2.0);
  float swing = color.a * windState.y * (0.1 + 0.024 * positionUpdated.y);
  worldPos.xz += vec2(0.8, 0.6) * swing * (gust * 1.25 + flutter * 0.22);
  worldPos.y -= swing * gust * 0.2;
#endif`,
    };
  }
}
