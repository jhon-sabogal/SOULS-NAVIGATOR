import {
  AbstractMesh,
  type Camera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Scene,
  ShadowGenerator,
  Vector3,
} from "@babylonjs/core";
import type { QualityLevel } from "@/systems/Settings";
import { AmbientParticles } from "@/world/environment/AmbientParticles";
import { Atmosphere } from "@/world/environment/Atmosphere";
import { Bloom } from "@/world/environment/Bloom";
import { setMetalNoise } from "@/world/environment/MetalPlugin";
import { MistBanks } from "@/world/environment/MistBanks";
import type { Mood } from "@/world/environment/Mood";
import { createNoiseTexture } from "@/world/environment/NoiseTexture";
import { Sky } from "@/world/environment/Sky";
import { Island } from "@/world/Island";
import { getZoneAt } from "@/world/island/IslandLayout";
import { GameConfig } from "./GameConfig";

/** Crea y gestiona la escena de Babylon.js: cielo, bruma, iluminación, sombras e isla. */
export class SceneManager {
  public readonly scene: Scene;
  public readonly shadowGenerator: ShadowGenerator;
  public readonly island: Island;
  public readonly atmosphere: Atmosphere;
  private readonly sun: DirectionalLight;
  private readonly mist: MistBanks;
  private readonly particles: AmbientParticles;
  private readonly staticCasters: ReadonlySet<AbstractMesh>;
  private bloom: Bloom | null = null;
  private readonly shadowCenter = new Vector3(Infinity, 0, 0);
  private shadowAreaSize: number = GameConfig.quality.high.shadowAreaSize;

  constructor(engine: Engine) {
    this.scene = new Scene(engine);
    // Babylon cancela los eventos "mousedown" del canvas; toda la entrada pasa por InputManager.
    this.scene.detachControl();
    this.scene.clearColor = Color4.FromColor3(Color3.Black());
    this.scene.fogMode = Scene.FOGMODE_EXP2;

    const noise = createNoiseTexture(this.scene);
    setMetalNoise(noise);
    const { hemiDirection: up, sunDirection } = GameConfig.lighting;
    // Relleno suave desde el cielo y rebote desde el suelo.
    const ambient = new HemisphericLight("hemiLight", new Vector3(up.x, up.y, up.z), this.scene);
    ambient.specular = Color3.Black();
    this.sun = new DirectionalLight(
      "sunLight",
      new Vector3(sunDirection.x, sunDirection.y, sunDirection.z).normalize(),
      this.scene,
    );
    this.shadowGenerator = this.setupShadows();
    const sky = new Sky(this.scene, noise, GameConfig.scene.skyDiameter);
    this.atmosphere = new Atmosphere(this.scene, ambient, this.sun, this.shadowGenerator, sky);
    this.island = new Island(this.scene, noise);
    this.mist = new MistBanks(this.scene);
    this.particles = new AmbientParticles(this.scene);
    this.staticCasters = new Set(this.island.shadowCasters);
  }

  /** Las sombras cubren un cuadrado de tamaño fijo que acompaña al jugador. */
  private setupShadows(): ShadowGenerator {
    const cfg = GameConfig.lighting;
    this.sun.autoCalcShadowZBounds = false;
    this.sun.shadowMinZ = 1;
    this.sun.shadowMaxZ = cfg.sunDistance * 2.2;

    const shadowGenerator = new ShadowGenerator(GameConfig.quality.high.shadowMapSize, this.sun);
    shadowGenerator.usePercentageCloserFiltering = true;
    shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadowGenerator.bias = cfg.shadowBias;
    shadowGenerator.normalBias = cfg.shadowNormalBias;
    // Se desvanecen hacia el borde de la zona en lugar de cortarse.
    shadowGenerator.frustumEdgeFalloff = 0.4;
    return shadowGenerator;
  }

  /** Las cámaras cuya imagen tendrá resplandor. */
  public setCameras(cameras: readonly Camera[]): void {
    this.bloom = new Bloom(this.scene, cameras);
  }

  public setQuality(level: QualityLevel, hasBloom: boolean): void {
    const quality = GameConfig.quality[level];
    this.shadowAreaSize = quality.shadowAreaSize;
    this.sun.shadowFrustumSize = quality.shadowAreaSize;
    if (this.shadowGenerator.mapSize !== quality.shadowMapSize) {
      this.shadowGenerator.mapSize = quality.shadowMapSize;
    }
    // Obliga a volver a elegir qué cae dentro de la zona con sombras.
    this.shadowCenter.x = Infinity;
    this.island.setQuality(quality.vegetationReach, quality.hasSurfaceDetail, quality.hasFireLight);
    this.particles.setDensity(quality.particles);
    this.mist.setEnabled(quality.hasMist);
    this.bloom?.setEnabled(hasBloom);
  }

  /** `viewer` es el jugador o, en el menú, la cámara. `rate` es la rapidez con que cambia la luz. */
  public update(dt: number, viewer: Vector3, mood: Mood, rate: number): void {
    const { atmosphere } = this;
    atmosphere.update(dt, mood, rate);
    this.island.update(dt, viewer, atmosphere);
    this.mist.update(atmosphere.time, this.scene.activeCamera?.globalPosition ?? viewer, atmosphere.mood);
    this.particles.update(viewer, getZoneAt(viewer.x, viewer.z).id);
    this.updateShadows(viewer);
  }

  /** Recoloca el sol a saltos, para que las sombras no tiemblen, y elige qué cae dentro. */
  public updateShadows(focus: Vector3): void {
    const cfg = GameConfig.lighting;
    if (Vector3.Distance(focus, this.shadowCenter) < cfg.shadowUpdateDistance) return;
    this.shadowCenter.copyFrom(focus);
    this.sun.position = focus.subtract(this.sun.direction.scale(cfg.sunDistance));

    const map = this.shadowGenerator.getShadowMap();
    if (!map) return;
    const characters = (map.renderList ?? []).filter((mesh) => !this.staticCasters.has(mesh));
    const nearby = [...this.staticCasters].filter((mesh) => {
      const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
      return Vector3.Distance(centerWorld, focus) - radiusWorld < this.shadowAreaSize * 0.7;
    });
    map.renderList = [...characters, ...nearby];
  }

  public render(): void {
    this.scene.render();
  }

  public dispose(): void {
    this.scene.dispose();
  }
}
