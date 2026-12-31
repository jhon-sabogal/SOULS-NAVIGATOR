import {
  AbstractMesh,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  Vector3,
} from "@babylonjs/core";
import { Island } from "@/world/Island";
import { fbm, smoothstep } from "@/world/island/Noise";
import { GameConfig } from "./GameConfig";
import { damp } from "./MathUtils";

/** Colores del ambiente en los combates contra jefes. */
const GLOOM = {
  ambient: new Color3(0.66, 0.62, 0.95),
  sun: new Color3(1, 0.74, 0.6),
  fog: new Color3(0.38, 0.38, 0.52),
};

const toColor = ({ r, g, b }: { r: number; g: number; b: number }): Color3 => new Color3(r, g, b);

/**
 * Crea y gestiona la escena de Babylon.js: cielo, bruma, iluminación, sombras e isla.
 */
export class SceneManager {
  public readonly scene: Scene;
  public readonly shadowGenerator: ShadowGenerator;
  public readonly island: Island;
  private readonly sun: DirectionalLight;
  private hemi!: HemisphericLight;
  private sky!: RawTexture;
  private gloom = 0;
  private readonly staticCasters: ReadonlySet<AbstractMesh>;
  private readonly shadowCenter = new Vector3(Infinity, 0, 0);

  constructor(engine: Engine) {
    this.scene = new Scene(engine);
    // Babylon cancela los eventos "mousedown" del canvas; toda la entrada pasa por InputManager.
    this.scene.detachControl();
    this.setupAtmosphere();
    this.setupSkyDome();
    this.sun = this.setupLighting();
    this.shadowGenerator = this.setupShadows();
    this.island = new Island(this.scene);
    this.staticCasters = new Set(this.island.shadowCasters);
  }

  private setupAtmosphere(): void {
    const { skyHorizonColor, fogDensity } = GameConfig.scene;
    this.scene.clearColor = Color4.FromColor3(toColor(skyHorizonColor));
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor = toColor(skyHorizonColor);
    this.scene.fogDensity = fogDensity;
  }

  private setupSkyDome(): void {
    const skyDome = MeshBuilder.CreateSphere(
      "skyDome",
      { diameter: GameConfig.scene.skyDiameter, segments: 24, sideOrientation: Mesh.BACKSIDE },
      this.scene,
    );
    skyDome.isPickable = false;
    skyDome.infiniteDistance = true;

    const skyMaterial = new StandardMaterial("skyDomeMat", this.scene);
    this.sky = this.createSkyTexture();
    skyMaterial.emissiveTexture = this.sky;
    skyMaterial.diffuseColor = Color3.Black();
    skyMaterial.specularColor = Color3.Black();
    skyMaterial.disableLighting = true;
    skyMaterial.fogEnabled = false;
    skyDome.material = skyMaterial;
  }

  /** Degradado con nubes de bordes definidos. */
  private createSkyTexture(): RawTexture {
    const width = 1024;
    const height = 512;
    const top = toColor(GameConfig.scene.skyTopColor);
    const horizon = toColor(GameConfig.scene.skyHorizonColor);
    const data = new Uint8Array(width * height * 3);
    for (let row = 0; row < height; row++) {
      // La primera fila es el cenit. 0 en el horizonte, 1 en lo más alto; por debajo es liso.
      const altitude = Math.max(0, 1 - (row / (height - 1)) * 2);
      const base = Color3.Lerp(horizon, top, smoothstep(0, 0.5, altitude));
      const band = smoothstep(0.03, 0.12, altitude) * (1 - smoothstep(0.4, 0.75, altitude));
      for (let column = 0; column < width; column++) {
        let cloud = 0;
        if (band > 0) {
          // Se recorre un círculo para que los extremos de la textura coincidan.
          const angle = (column / width) * Math.PI * 2;
          const density = fbm(Math.cos(angle) * 3.4 + 20, Math.sin(angle) * 3.4 + altitude * 9 + 20, 4);
          cloud = smoothstep(0.52, 0.62, density) * band * 0.9;
        }
        const index = (row * width + column) * 3;
        data[index] = (base.r + (1 - base.r) * cloud) * 255;
        data[index + 1] = (base.g + (0.98 - base.g) * cloud) * 255;
        data[index + 2] = (base.b + (0.97 - base.b) * cloud) * 255;
      }
    }
    return RawTexture.CreateRGBTexture(
      data,
      width,
      height,
      this.scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    );
  }

  private setupLighting(): DirectionalLight {
    const cfg = GameConfig.lighting;

    // Luz hemisférica: relleno suave desde el cielo y rebote cálido desde el suelo
    const { x, y, z } = cfg.hemiDirection;
    const hemiLight = new HemisphericLight("hemiLight", new Vector3(x, y, z), this.scene);
    hemiLight.intensity = cfg.hemiIntensity;
    hemiLight.diffuse = toColor(cfg.hemiDiffuse);
    hemiLight.specular = Color3.Black();
    hemiLight.groundColor = toColor(cfg.hemiGround);
    this.hemi = hemiLight;

    const { sunDirection } = cfg;
    const sun = new DirectionalLight(
      "sunLight",
      new Vector3(sunDirection.x, sunDirection.y, sunDirection.z).normalize(),
      this.scene,
    );
    sun.intensity = cfg.sunIntensity;
    sun.diffuse = toColor(cfg.sunDiffuse);
    sun.specular = toColor(cfg.sunSpecular);
    return sun;
  }

  /** Las sombras cubren un cuadrado de tamaño fijo que acompaña al jugador. */
  private setupShadows(): ShadowGenerator {
    const cfg = GameConfig.lighting;
    this.sun.shadowFrustumSize = cfg.shadowAreaSize;
    this.sun.autoCalcShadowZBounds = false;
    this.sun.shadowMinZ = 1;
    this.sun.shadowMaxZ = cfg.sunDistance * 2.2;

    const shadowGenerator = new ShadowGenerator(cfg.shadowMapSize, this.sun);
    shadowGenerator.usePercentageCloserFiltering = true;
    shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadowGenerator.setDarkness(cfg.shadowDarkness);
    shadowGenerator.bias = cfg.shadowBias;
    shadowGenerator.normalBias = cfg.shadowNormalBias;
    // Se desvanecen hacia el borde de la zona en lugar de cortarse.
    shadowGenerator.frustumEdgeFalloff = 0.4;
    return shadowGenerator;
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
      return Vector3.Distance(centerWorld, focus) - radiusWorld < cfg.shadowAreaSize * 0.7;
    });
    map.renderList = [...characters, ...nearby];
  }

  /**
   * Oscurece el ambiente durante un combate contra un jefe, para que destaquen su silueta y los
   * avisos luminosos. `target` va de 0 (día normal) a 1.
   */
  public updateGloom(dt: number, target: number): void {
    const previous = this.gloom;
    this.gloom += (target - this.gloom) * damp(1.4, dt);
    if (Math.abs(this.gloom - target) < 0.002) this.gloom = target;
    if (this.gloom === previous) return;
    const { hemiIntensity, sunIntensity, hemiDiffuse, sunDiffuse } = GameConfig.lighting;
    const { gloom } = this;
    this.hemi.intensity = hemiIntensity * (1 - 0.36 * gloom);
    this.sun.intensity = sunIntensity * (1 - 0.18 * gloom);
    Color3.LerpToRef(toColor(hemiDiffuse), GLOOM.ambient, gloom, this.hemi.diffuse);
    Color3.LerpToRef(toColor(sunDiffuse), GLOOM.sun, gloom, this.sun.diffuse);
    Color3.LerpToRef(toColor(GameConfig.scene.skyHorizonColor), GLOOM.fog, gloom, this.scene.fogColor);
    this.sky.level = 1 - 0.55 * gloom;
  }

  public render(): void {
    this.scene.render();
  }

  public dispose(): void {
    this.scene.dispose();
  }
}
