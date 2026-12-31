import { Color3, Color4, Constants, type Scene, StandardMaterial } from "@babylonjs/core";
import { MetalPlugin } from "@/world/environment/MetalPlugin";

/** Color de una pieza metálica; `polish` es cuánto refleja el cielo, de 0 a 1. */
export function metal(r: number, g: number, b: number, polish = 1): Color4 {
  return new Color4(r, g, b, polish);
}

/** Piel: ni refleja ni lleva la trama de la tela. */
export function skin({ r, g, b }: Color3): Color4 {
  return new Color4(r, g, b, -1);
}

/** Metal, cuero, tela y piel pintados por vértices, con un brillo contenido. */
export class ArmorMaterial extends StandardMaterial {
  /** Luz que envuelve a quien la lleva; en `a`, su intensidad de 0 a 1. */
  public readonly aura = new Color4(0, 0, 0, 0);

  constructor(name: string, scene: Scene, shine: number) {
    super(name, scene);
    this.specularColor = new Color3(shine, shine, shine * 1.1);
    this.specularPower = 28;
    new MetalPlugin(this, { aura: this.aura });
  }
}

/** Energía opaca que brilla por sí misma: vetas, ojos y cristales. */
export function createEnergyMaterial(name: string, scene: Scene): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  material.fogEnabled = false;
  return material;
}

/** Material que solo suma luz, visible por las dos caras. */
export function createLightMaterial(name: string, scene: Scene): StandardMaterial {
  const material = createEnergyMaterial(name, scene);
  material.backFaceCulling = false;
  material.alphaMode = Constants.ALPHA_ADD;
  material.disableDepthWrite = true;
  return material;
}
