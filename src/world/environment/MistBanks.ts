import {
  type BaseTexture,
  Color3,
  Constants,
  Mesh,
  MeshBuilder,
  RawTexture,
  type Scene,
  StandardMaterial,
  Texture,
  type Vector3,
} from "@babylonjs/core";
import { fbm, smoothstep } from "../island/Noise";
import type { Mood } from "./Mood";

/** x, altura, z, ancho, alto y opacidad de cada banco. */
const BANKS: readonly (readonly [number, number, number, number, number, number])[] = [
  // Al pie de las grandes cumbres.
  [-18, 46, 84, 92, 24, 0.6],
  [24, 62, 78, 84, 22, 0.55],
  [72, 52, 96, 90, 24, 0.55],
  [-62, 38, 104, 96, 24, 0.6],
  [6, 88, 108, 96, 20, 0.5],
  [110, 34, 100, 84, 22, 0.5],
  [50, 74, 104, 70, 18, 0.45],
  // Valle y sierra occidental.
  [-104, 10, -18, 56, 9, 0.5],
  [-124, 12, 20, 62, 11, 0.55],
  [-84, 9, 26, 50, 8, 0.45],
  [-148, 22, 6, 74, 16, 0.5],
  [-146, 26, 52, 78, 18, 0.5],
  // Entre las ruinas y el centro, y sobre el río.
  [62, 24, -8, 60, 12, 0.4],
  [-48, 13, 40, 56, 10, 0.45],
  [140, 26, -40, 66, 14, 0.4],
  // Tras el claustro y al pie del trono.
  [-122, 22, 108, 70, 14, 0.5],
  [176, 14, 92, 90, 18, 0.45],
];

/** Más cerca que esto se desvanecen: la niebla da profundidad, pero no puede tapar un combate. */
const NEAR_FADE = [34, 74] as const;

/** Bancos de niebla que se deslizan despacio entre las montañas. */
export class MistBanks {
  private readonly material: StandardMaterial;
  private readonly banks: { mesh: Mesh; x: number; z: number; opacity: number; phase: number }[];
  private isEnabled = true;

  constructor(scene: Scene) {
    this.material = new StandardMaterial("mistBankMat", scene);
    this.material.opacityTexture = createMistTexture(scene);
    this.material.diffuseColor = Color3.Black();
    this.material.specularColor = Color3.Black();
    this.material.disableLighting = true;
    this.material.backFaceCulling = false;
    this.material.alphaMode = Constants.ALPHA_COMBINE;
    this.material.disableDepthWrite = true;
    this.banks = BANKS.map(([x, y, z, width, height, opacity], index) => {
      const mesh = MeshBuilder.CreatePlane(`mistBank${index}`, { width, height: height * 1.7 }, scene);
      mesh.billboardMode = Mesh.BILLBOARDMODE_Y;
      mesh.position.set(x, y, z);
      mesh.material = this.material;
      mesh.isPickable = false;
      mesh.applyFog = false;
      return { mesh, x, z, opacity, phase: index * 1.9 };
    });
  }

  public setEnabled(isEnabled: boolean): void {
    this.isEnabled = isEnabled;
    for (const { mesh } of this.banks) mesh.setEnabled(isEnabled);
  }

  public update(time: number, viewer: Vector3, mood: Mood): void {
    if (!this.isEnabled) return;
    Color3.LerpToRef(mood.horizon, Color3.White(), 0.22, this.material.emissiveColor);
    for (const { mesh, x, z, opacity, phase } of this.banks) {
      mesh.position.x = x + Math.sin(time * 0.035 + phase) * 14;
      mesh.position.z = z + Math.cos(time * 0.028 + phase) * 8;
      const distance = Math.hypot(mesh.position.x - viewer.x, mesh.position.z - viewer.z);
      const breath = 0.86 + 0.14 * Math.sin(time * 0.11 + phase * 2);
      mesh.visibility = opacity * breath * smoothstep(NEAR_FADE[0], NEAR_FADE[1], distance);
    }
  }
}

/** Jirón de niebla: ruido que se pierde hacia los bordes. */
function createMistTexture(scene: Scene): BaseTexture {
  const width = 128;
  const height = 64;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x / (width - 1)) * 2 - 1;
      const v = (y / (height - 1)) * 2 - 1;
      const edge = smoothstep(1, 0.25, Math.hypot(u, v * 1.05));
      const wisp = smoothstep(0.24, 0.74, fbm(x * 0.045 + 3, y * 0.11 + 8, 4));
      data.set([255, 255, 255, edge * wisp * 255], (y * width + x) * 4);
    }
  }
  const texture = new RawTexture(data, width, height, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.hasAlpha = true;
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  return texture;
}
