import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { GameConfig } from "./GameConfig";
import { buildTestArena, type TestArenaRefs } from "@/world/TestArena";

/**
 * Crea y gestiona la escena de Babylon.js: atmósfera, iluminación, sombras y arena provisional.
 */
export class SceneManager {
  public readonly scene: Scene;
  public readonly shadowGenerator: ShadowGenerator;
  public readonly arena: TestArenaRefs;

  constructor(engine: Engine) {
    this.scene = new Scene(engine);
    this.scene.collisionsEnabled = true;
    // Babylon cancela los eventos "mousedown" del canvas; toda la entrada pasa por InputManager.
    this.scene.detachControl();
    this.setupAtmosphere();
    this.setupSkyDome();
    this.shadowGenerator = this.setupLighting();
    this.arena = this.setupArena();
  }

  private setupAtmosphere(): void {
    const { clearColor, fogColor, fogDensity, ambientColor } = GameConfig.scene;
    this.scene.clearColor = new Color4(clearColor.r, clearColor.g, clearColor.b, clearColor.a);
    this.scene.ambientColor = new Color3(ambientColor.r, ambientColor.g, ambientColor.b);

    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogColor = new Color3(fogColor.r, fogColor.g, fogColor.b);
    this.scene.fogDensity = fogDensity;
  }

  private setupSkyDome(): void {
    const { skyTopColor, skyHorizonColor, skyBottomColor } = GameConfig.scene;

    const skyDome = MeshBuilder.CreateSphere(
      "skyDome",
      { diameter: 220, segments: 24, sideOrientation: Mesh.DOUBLESIDE },
      this.scene,
    );
    skyDome.isPickable = false;
    skyDome.infiniteDistance = true;

    const skyTexture = new DynamicTexture("skyGradientTexture", { width: 4, height: 512 }, this.scene, false);
    const ctx = skyTexture.getContext();
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, skyTopColor);
    gradient.addColorStop(0.5, skyHorizonColor);
    gradient.addColorStop(0.58, skyHorizonColor);
    gradient.addColorStop(1, skyBottomColor);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 512);
    skyTexture.update();

    const skyMaterial = new StandardMaterial("skyDomeMat", this.scene);
    skyMaterial.emissiveTexture = skyTexture;
    skyMaterial.diffuseColor = Color3.Black();
    skyMaterial.specularColor = Color3.Black();
    skyMaterial.backFaceCulling = false;
    skyMaterial.disableLighting = true;
    skyMaterial.fogEnabled = false;
    skyDome.material = skyMaterial;
  }

  private setupLighting(): ShadowGenerator {
    const cfg = GameConfig.lighting;

    // Luz hemisférica: relleno suave desde el cielo y rebote cálido desde el suelo
    const hemiLight = new HemisphericLight(
      "hemiLight",
      new Vector3(cfg.hemiDirection.x, cfg.hemiDirection.y, cfg.hemiDirection.z),
      this.scene,
    );
    hemiLight.intensity = cfg.hemiIntensity;
    hemiLight.diffuse = new Color3(cfg.hemiDiffuse.r, cfg.hemiDiffuse.g, cfg.hemiDiffuse.b);
    hemiLight.groundColor = new Color3(cfg.hemiGround.r, cfg.hemiGround.g, cfg.hemiGround.b);

    // Luz direccional principal (sol bajo estilizado) que proyecta sombras
    const sunLight = new DirectionalLight(
      "sunLight",
      new Vector3(cfg.sunDirection.x, cfg.sunDirection.y, cfg.sunDirection.z).normalize(),
      this.scene,
    );
    sunLight.position = new Vector3(cfg.sunPosition.x, cfg.sunPosition.y, cfg.sunPosition.z);
    sunLight.intensity = cfg.sunIntensity;
    sunLight.diffuse = new Color3(cfg.sunDiffuse.r, cfg.sunDiffuse.g, cfg.sunDiffuse.b);
    sunLight.specular = new Color3(cfg.sunSpecular.r, cfg.sunSpecular.g, cfg.sunSpecular.b);

    const shadowGenerator = new ShadowGenerator(cfg.shadowMapSize, sunLight);
    shadowGenerator.usePercentageCloserFiltering = true;
    shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadowGenerator.setDarkness(cfg.shadowDarkness);
    shadowGenerator.bias = cfg.shadowBias;
    shadowGenerator.normalBias = cfg.shadowNormalBias;

    return shadowGenerator;
  }

  private setupArena(): TestArenaRefs {
    const arena = buildTestArena(this.scene);
    for (const caster of arena.shadowCasters) {
      this.shadowGenerator.addShadowCaster(caster, false);
    }
    return arena;
  }

  public render(): void {
    this.scene.render();
  }

  public dispose(): void {
    this.scene.dispose();
  }
}
