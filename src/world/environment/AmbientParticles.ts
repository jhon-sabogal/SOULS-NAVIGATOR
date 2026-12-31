import { Color4, ParticleSystem, type Scene, Vector3 } from "@babylonjs/core";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";
import type { SectorId } from "../island/IslandLayout";

interface AirStyle {
  colors: readonly [Color4, Color4];
  /** Caída (negativa) o subida, en m/s². */
  gravity: number;
  size: readonly [number, number];
  /** Partículas por segundo. */
  rate: number;
}

const color = (r: number, g: number, b: number, a: number): Color4 => new Color4(r, g, b, a);

/** Polen, luciérnagas, ceniza o nieve: lo que flota en el aire de cada zona. */
const AIR: Record<SectorId, AirStyle> = {
  coast: { colors: [color(1, 1, 1, 0.5), color(0.8, 0.95, 1, 0.35)], gravity: 0, size: [0.02, 0.05], rate: 14 },
  plains: { colors: [color(1, 0.95, 0.65, 0.75), color(1, 1, 0.85, 0.5)], gravity: 0.03, size: [0.03, 0.06], rate: 22 },
  farm: { colors: [color(1, 0.82, 0.4, 0.8), color(1, 0.95, 0.7, 0.5)], gravity: 0.05, size: [0.03, 0.07], rate: 24 },
  valley: { colors: [color(0.6, 1, 0.65, 0.9), color(0.5, 0.95, 1, 0.7)], gravity: 0.04, size: [0.04, 0.09], rate: 30 },
  swiftArena: { colors: [color(1, 0.86, 0.5, 0.8), color(0.85, 1, 0.7, 0.45)], gravity: 0.02, size: [0.025, 0.06], rate: 24 },
  cloister: { colors: [color(0.85, 0.5, 1, 0.8), color(1, 0.75, 0.95, 0.5)], gravity: 0.09, size: [0.03, 0.07], rate: 22 },
  ruins: { colors: [color(1, 0.92, 0.75, 0.5), color(0.5, 0.95, 1, 0.7)], gravity: 0.02, size: [0.025, 0.06], rate: 22 },
  colossusArena: { colors: [color(1, 0.55, 0.25, 0.85), color(1, 0.8, 0.5, 0.5)], gravity: 0.14, size: [0.03, 0.07], rate: 22 },
  mountain: { colors: [color(1, 1, 1, 0.8), color(0.86, 0.95, 1, 0.6)], gravity: -0.12, size: [0.03, 0.07], rate: 34 },
};

/** Partículas que flotan alrededor de la cámara; cambian con la zona. */
export class AmbientParticles {
  private readonly system: ParticleSystem;
  private readonly center = new Vector3();
  private zone: SectorId | null = null;
  private density = 1;

  constructor(scene: Scene) {
    const system = new ParticleSystem("airParticles", 260, scene);
    system.particleTexture = createRadialTexture("airTexture", scene, DOT_STOPS);
    system.emitter = this.center;
    system.createBoxEmitter(new Vector3(0.35, 0.08, 0.3), new Vector3(0.9, -0.05, 0.7), new Vector3(-15, -2.5, -15), new Vector3(15, 7, 15));
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.minLifeTime = 4;
    system.maxLifeTime = 7.5;
    system.minEmitPower = 0.25;
    system.maxEmitPower = 0.9;
    // Aparecen y se apagan poco a poco.
    system.addColorGradient(0, color(1, 1, 1, 0));
    system.addColorGradient(0.25, color(1, 1, 1, 1));
    system.addColorGradient(0.75, color(1, 1, 1, 1));
    system.addColorGradient(1, color(1, 1, 1, 0));
    system.updateSpeed = 1 / 60;
    this.system = system;
  }

  /** Cantidad respecto a la normal; 0 las quita. */
  public setDensity(density: number): void {
    this.density = density;
    this.zone = null;
    if (density > 0) this.system.start();
    else this.system.stop();
  }

  public update(viewer: Vector3, zone: SectorId): void {
    this.center.copyFrom(viewer);
    if (zone === this.zone) return;
    this.zone = zone;
    const { colors, gravity, size, rate } = AIR[zone];
    const { system } = this;
    for (const gradient of system.getColorGradients() ?? []) {
      const alpha = gradient.gradient === 0 || gradient.gradient === 1 ? 0 : 1;
      gradient.color1 = new Color4(colors[0].r, colors[0].g, colors[0].b, colors[0].a * alpha);
      gradient.color2 = new Color4(colors[1].r, colors[1].g, colors[1].b, colors[1].a * alpha);
    }
    system.gravity.set(0, gravity, 0);
    [system.minSize, system.maxSize] = size;
    system.emitRate = rate * this.density;
  }
}
