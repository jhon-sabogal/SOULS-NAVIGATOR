import {
  Color3,
  Color4,
  Constants,
  type DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { LightningBolt } from "./LightningBolt";
import { createRadialTexture, DOT_STOPS } from "./RadialTexture";

export type ImpactKind =
  | "hit"
  | "crush"
  | "slash"
  | "critical"
  | "parry"
  | "heavyParry"
  | "deflect"
  | "protected"
  | "burst"
  | "hurt"
  | "arcane"
  | "fire"
  | "burn"
  | "lightning"
  | "heal"
  | "potion"
  | "ultimate";

interface ImpactStyle {
  sparks: number;
  speed: number;
  size: number;
  color: Color4;
  flashSize: number;
  ringSize: number;
}

const STYLES: Record<ImpactKind, ImpactStyle> = {
  hit: { sparks: 22, speed: 5, size: 0.07, color: new Color4(1, 0.65, 0.25, 1), flashSize: 0.9, ringSize: 0 },
  crush: { sparks: 75, speed: 10, size: 0.12, color: new Color4(1, 0.72, 0.4, 1), flashSize: 1.9, ringSize: 2.6 },
  slash: { sparks: 24, speed: 6, size: 0.065, color: new Color4(0.55, 0.28, 1, 1), flashSize: 0.8, ringSize: 0 },
  critical: { sparks: 55, speed: 8, size: 0.1, color: new Color4(1, 0.8, 0.35, 1), flashSize: 1.6, ringSize: 2.2 },
  parry: { sparks: 90, speed: 10, size: 0.09, color: new Color4(0.65, 0.88, 1, 1), flashSize: 2.2, ringSize: 3.4 },
  heavyParry: { sparks: 170, speed: 14, size: 0.15, color: new Color4(0.75, 0.9, 1, 1), flashSize: 4.4, ringSize: 7 },
  deflect: { sparks: 40, speed: 9, size: 0.08, color: new Color4(1, 0.86, 0.5, 1), flashSize: 1.3, ringSize: 0 },
  protected: { sparks: 10, speed: 4, size: 0.07, color: new Color4(0.8, 0.4, 1, 1), flashSize: 0.7, ringSize: 0 },
  burst: { sparks: 180, speed: 15, size: 0.16, color: new Color4(1, 0.35, 0.95, 1), flashSize: 6, ringSize: 14 },
  hurt: { sparks: 26, speed: 4, size: 0.09, color: new Color4(1, 0.15, 0.1, 1), flashSize: 0.9, ringSize: 0 },
  arcane: { sparks: 26, speed: 5, size: 0.08, color: new Color4(0.22, 0.48, 1, 1), flashSize: 1, ringSize: 0 },
  fire: { sparks: 110, speed: 9, size: 0.16, color: new Color4(1, 0.42, 0.08, 1), flashSize: 3.6, ringSize: 4.4 },
  burn: { sparks: 12, speed: 3, size: 0.09, color: new Color4(1, 0.42, 0.08, 1), flashSize: 0, ringSize: 0 },
  lightning: { sparks: 45, speed: 8, size: 0.07, color: new Color4(0.86, 0.93, 1, 1), flashSize: 1.6, ringSize: 0 },
  heal: { sparks: 45, speed: 4, size: 0.09, color: new Color4(0.36, 0.7, 1, 1), flashSize: 2, ringSize: 2.6 },
  potion: { sparks: 45, speed: 4, size: 0.09, color: new Color4(0.45, 1, 0.55, 1), flashSize: 2, ringSize: 2.6 },
  ultimate: { sparks: 180, speed: 15, size: 0.16, color: new Color4(0.78, 0.9, 1, 1), flashSize: 3.4, ringSize: 0 },
};

const FLASH_SECONDS = 0.12;
const RING_SECONDS = 0.35;

/** Un destello o anillo que crece y se desvanece mirando a la cámara. */
interface Burst {
  mesh: Mesh;
  material: StandardMaterial;
  size: number;
  duration: number;
  elapsed: number;
}

/**
 * Chispas, destellos y anillos de impacto. Todo se crea al inicio y se reutiliza,
 * para que no haya tirones durante el combate.
 */
export class VFXManager {
  private readonly sparks: Record<ImpactKind, ParticleSystem>;
  private readonly flash: Burst;
  private readonly ring: Burst;
  private readonly bolt: LightningBolt;

  constructor(private readonly scene: Scene) {
    const dot = createRadialTexture("vfxDotTexture", scene, DOT_STOPS);
    const ring = createRadialTexture("vfxRingTexture", scene, [
      [0, 0],
      [0.72, 0],
      [0.86, 1],
      [1, 0],
    ]);

    this.sparks = {
      hit: this.createSparks("hit", dot),
      crush: this.createSparks("crush", dot),
      slash: this.createSparks("slash", dot),
      critical: this.createSparks("critical", dot),
      parry: this.createSparks("parry", dot),
      heavyParry: this.createSparks("heavyParry", dot),
      deflect: this.createSparks("deflect", dot),
      protected: this.createSparks("protected", dot),
      burst: this.createSparks("burst", dot),
      hurt: this.createSparks("hurt", dot),
      arcane: this.createSparks("arcane", dot),
      fire: this.createSparks("fire", dot),
      burn: this.createSparks("burn", dot),
      lightning: this.createSparks("lightning", dot),
      heal: this.createSparks("heal", dot),
      potion: this.createSparks("potion", dot),
      ultimate: this.createSparks("ultimate", dot),
    };
    this.bolt = new LightningBolt(scene);
    this.flash = this.createBurst("vfxFlash", dot, FLASH_SECONDS);
    this.ring = this.createBurst("vfxRing", ring, RING_SECONDS);
  }

  /** Compila los shaders por adelantado; si no, el primer impacto saldría sin destello. */
  public async prepare(): Promise<void> {
    await Promise.all([
      ...[this.flash, this.ring].map(({ mesh, material }) => material.forceCompilationAsync(mesh)),
      this.bolt.prepare(),
    ]);
  }

  public playImpact(kind: ImpactKind, position: Vector3): void {
    const style = STYLES[kind];
    const system = this.sparks[kind];
    (system.emitter as Vector3).copyFrom(position);
    system.manualEmitCount = style.sparks;

    if (style.flashSize > 0) this.startBurst(this.flash, position, style.flashSize, style.color);
    if (style.ringSize > 0) this.startBurst(this.ring, position, style.ringSize, style.color);
  }

  /** Un destello solo, sin chispas. */
  public playFlash(position: Vector3, { r, g, b }: Color3, size: number): void {
    this.startBurst(this.flash, position, size, new Color4(r, g, b, 1));
  }

  public playLightning(from: Vector3, to: Vector3): void {
    this.bolt.play(from, to);
    this.playImpact("lightning", to);
  }

  /** Usa tiempo real: los efectos siguen vivos durante la ralentización. */
  public update(rawDelta: number): void {
    this.updateBurst(this.flash, rawDelta);
    this.updateBurst(this.ring, rawDelta);
    this.bolt.update(rawDelta);
  }

  public dispose(): void {
    this.bolt.dispose();
    for (const system of Object.values(this.sparks)) system.dispose(false);
    for (const burst of [this.flash, this.ring]) burst.mesh.dispose(false, true);
  }

  private createSparks(kind: ImpactKind, texture: DynamicTexture): ParticleSystem {
    const { color, size, speed } = STYLES[kind];
    const system = new ParticleSystem(`vfxSparks_${kind}`, 200, this.scene);
    system.particleTexture = texture;
    system.emitter = Vector3.Zero();
    system.createSphereEmitter(0.1);
    system.blendMode = ParticleSystem.BLENDMODE_ADD;
    // Partículas alargadas en su dirección de vuelo, como chispas.
    system.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    system.minScaleX = 0.5;
    system.maxScaleX = 0.8;
    system.minScaleY = 2.5;
    system.maxScaleY = 5;
    system.minSize = size * 0.5;
    system.maxSize = size;
    system.minLifeTime = 0.15;
    system.maxLifeTime = 0.45;
    system.minEmitPower = speed * 0.4;
    system.maxEmitPower = speed;
    system.gravity = new Vector3(0, -14, 0);
    system.color1 = color;
    system.color2 = new Color4(1, 1, 1, 1);
    system.colorDead = new Color4(color.r * 0.3, color.g * 0.3, color.b * 0.3, 0);
    // Solo emite cuando playImpact asigna manualEmitCount.
    system.manualEmitCount = 0;
    system.start();
    return system;
  }

  private createBurst(name: string, texture: DynamicTexture, duration: number): Burst {
    const mesh = MeshBuilder.CreatePlane(name, { size: 1 }, this.scene);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.isPickable = false;

    const material = new StandardMaterial(`${name}Mat`, this.scene);
    material.opacityTexture = texture;
    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.disableLighting = true;
    material.backFaceCulling = false;
    material.fogEnabled = false;
    material.alphaMode = Constants.ALPHA_ADD;
    mesh.material = material;
    mesh.setEnabled(false);

    return { mesh, material, size: 0, duration, elapsed: duration };
  }

  private startBurst(burst: Burst, position: Vector3, size: number, color: Color4): void {
    burst.mesh.position.copyFrom(position);
    burst.material.emissiveColor.set(color.r, color.g, color.b);
    burst.size = size;
    burst.elapsed = 0;
    this.updateBurst(burst, 0);
    burst.mesh.setEnabled(true);
  }

  private updateBurst(burst: Burst, dt: number): void {
    if (burst.elapsed >= burst.duration) return;
    burst.elapsed += dt;
    const t = Math.min(1, burst.elapsed / burst.duration);
    burst.mesh.scaling.setAll(burst.size * (0.35 + 0.65 * (1 - (1 - t) ** 2)));
    burst.material.alpha = 1 - t;
    if (t >= 1) burst.mesh.setEnabled(false);
  }
}
