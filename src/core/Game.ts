import { Axis, Engine } from "@babylonjs/core";
import { Ambience } from "@/audio/ambience/Ambience";
import { AudioManager } from "@/audio/AudioManager";
import { type MusicCue, MusicDirector } from "@/audio/MusicDirector";
import { MenuCamera } from "@/camera/MenuCamera";
import { PortraitStudio } from "@/camera/PortraitStudio";
import { InputManager } from "@/input/InputManager";
import { Settings } from "@/systems/Settings";
import type { GameState } from "@/types";
import { CharacterMenu } from "@/ui/CharacterMenu";
import { DeathScreen } from "@/ui/DeathScreen";
import { FarewellScreen } from "@/ui/FarewellScreen";
import { MainMenu } from "@/ui/MainMenu";
import type { MenuSound } from "@/ui/MenuList";
import { OptionsMenu } from "@/ui/OptionsMenu";
import { PauseMenu } from "@/ui/PauseMenu";
import { RestMenu } from "@/ui/RestMenu";
import type { Screen } from "@/ui/Screen";
import { ScreenFade } from "@/ui/ScreenFade";
import { VictoryScreen } from "@/ui/VictoryScreen";
import { MENU_MOOD } from "@/world/environment/Moods";
import { GameConfig } from "./GameConfig";
import { GameSession } from "./GameSession";
import { SceneManager } from "./SceneManager";
import { TimeController } from "./TimeController";

/** Una pantalla recién abierta ignora la entrada un instante, para no recoger la pulsación que la abrió. */
const INPUT_GUARD_SECONDS = 0.12;

/** Motor, bucle principal y paso de unas pantallas a otras. La partida en sí está en GameSession. */
export class Game {
  private readonly engine: Engine;
  private readonly settings = new Settings();
  private readonly sceneManager: SceneManager;
  private readonly input: InputManager;
  private readonly audio = new AudioManager();
  private readonly music = new MusicDirector(() => this.audio.graph);
  private readonly ambience: Ambience;
  private readonly timeController = new TimeController();
  private readonly session: GameSession;
  private readonly menuCamera: MenuCamera;
  private readonly studio: PortraitStudio;
  private readonly fade = new ScreenFade();
  private readonly mainMenu: MainMenu;
  private readonly optionsMenu: OptionsMenu;
  private readonly pauseMenu: PauseMenu;
  private readonly characterMenu: CharacterMenu;
  private readonly restMenu: RestMenu;
  private readonly deathScreen: DeathScreen;
  private readonly victoryScreen: VictoryScreen;
  private readonly farewellScreen: FarewellScreen;
  private state: GameState = "menu";
  /** Pantallas abiertas: solo la última se ve y recibe la entrada. */
  private readonly screens: Screen[] = [];
  private screenAge = 0;
  private isTransitioning = false;
  private hasSave = false;
  /** Píxeles de interfaz por píxel dibujado: más es menos nítido y más rápido. */
  private baseScaling = 1;
  private frameCount = 0;
  private frameSeconds = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = this.createEngine(canvas);
    this.sceneManager = new SceneManager(this.engine);
    const { scene, island } = this.sceneManager;
    this.ambience = new Ambience(this.audio, island.heights, island.flames);
    this.input = new InputManager(canvas, this.settings);
    this.session = new GameSession(this.sceneManager, this.input, this.audio, this.timeController, {
      onRest: ({ name }) => this.enterState("resting", this.restMenu, () => this.restMenu.show(name)),
      onDeath: (lost) => this.enterState("dead", this.deathScreen, () => this.deathScreen.show(lost)),
      onVictory: (victory) => this.enterState("victory", this.victoryScreen, () => this.victoryScreen.show(victory)),
    });
    this.menuCamera = new MenuCamera(scene);
    this.studio = new PortraitStudio(scene);
    this.sceneManager.setCameras([this.session.cameraController.camera, this.menuCamera.camera, this.studio.camera]);

    const play = (sound: MenuSound): void => this.audio.play(sound);
    const openOptions = (): void => this.push(this.optionsMenu, () => this.optionsMenu.open());
    this.mainMenu = new MainMenu(
      {
        onNewGame: () => this.startGame(true),
        onContinue: () => this.startGame(false),
        onOptions: openOptions,
        onQuit: () => this.quit(),
        onSelect: (index) => this.menuCamera.setOption(index),
      },
      play,
    );
    this.optionsMenu = new OptionsMenu(this.settings, this.input, () => this.pop(), play);
    this.pauseMenu = new PauseMenu(
      {
        onResume: () => this.resume(),
        onCharacter: () => this.openCharacter(),
        onOptions: openOptions,
        onQuit: () => this.returnToMenu(),
      },
      play,
    );
    this.characterMenu = new CharacterMenu(
      this.session.player,
      this.session.progression,
      { onUpgrade: () => this.audio.play("levelUp"), onClose: () => this.closeCharacter() },
      play,
    );
    this.restMenu = new RestMenu(
      { onCharacter: () => this.openCharacter(), onLeave: () => this.resume() },
      play,
    );
    this.deathScreen = new DeathScreen(
      { onRetry: () => this.retry(), onQuit: () => this.returnToMenu() },
      play,
    );
    this.victoryScreen = new VictoryScreen(
      { onContinue: () => this.resume(), onQuit: () => this.returnToMenu() },
      play,
    );
    this.farewellScreen = new FarewellScreen(() => this.pop());

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("gamepadconnected", this.handleGamepadConnected);
    if (import.meta.env.DEV) {
      const glVersion = this.engine.webGLVersion >= 2 ? "WebGL 2" : "WebGL 1";
      console.info(`[Souls Navigator] Motor iniciado (${glVersion}).`);
    }
  }

  private createEngine(canvas: HTMLCanvasElement): Engine {
    const cfg = GameConfig.rendering;
    const engine = new Engine(
      canvas,
      cfg.antialias,
      {
        stencil: cfg.stencil,
        preserveDrawingBuffer: cfg.preserveDrawingBuffer,
        powerPreference: cfg.powerPreference,
      },
      cfg.adaptToDeviceRatio,
    );

    if (!engine.getRenderingCanvas()) {
      throw new Error("No se pudo inicializar el motor WebGL de Babylon.js.");
    }

    return engine;
  }

  /** Muestra el menú cuando los shaders están listos: antes, la escena se vería vacía. */
  public async start(): Promise<void> {
    this.settings.subscribe((values) => {
      const { quality, bloom, cameraShake } = values;
      this.audio.setVolumes({
        master: values.masterVolume,
        music: values.musicVolume,
        effects: values.effectsVolume,
        ambience: values.ambienceVolume,
      });
      this.sceneManager.setQuality(quality, bloom);
      this.session.cameraController.isShakeEnabled = cameraShake;
      const ratio = Math.min(window.devicePixelRatio, GameConfig.quality[quality].maxPixelRatio);
      this.baseScaling = 1 / ratio;
      this.engine.setHardwareScalingLevel(this.baseScaling);
    });
    this.menuCamera.activate();
    this.sceneManager.atmosphere.snapTo(MENU_MOOD);
    this.updateMenuScene(0);
    const ready = Promise.all([this.sceneManager.scene.whenReadyAsync(), this.session.prepare()]);
    // Si algo no llegara a compilar, es mejor jugar con un defecto visual que no arrancar.
    const timeout = new Promise((resolve) => {
      setTimeout(resolve, GameConfig.rendering.maxLoadingMilliseconds);
    });
    // Se espera siempre a la partida: empezar sin ella acabaría sobrescribiéndola.
    const loaded = this.session.load();
    await Promise.race([ready, timeout]);
    this.hasSave = await loaded;
    this.session.hide();
    this.showMainMenu();

    this.engine.runRenderLoop(() => {
      const rawDelta = Math.min(this.engine.getDeltaTime() / 1000, GameConfig.rendering.maxDeltaSeconds);
      const dt = this.timeController.update(rawDelta);
      this.update(dt, rawDelta);
      this.adjustResolution();
      this.sceneManager.render();
    });
    const loader = document.getElementById("loading");
    loader?.classList.add("done");
    setTimeout(() => loader?.remove(), 1500);
  }

  /** `dt` respeta el hitstop y la cámara lenta; `rawDelta` es tiempo real. */
  private update(dt: number, rawDelta: number): void {
    const { input, session, state } = this;
    input.update(rawDelta);
    if (input.isGamepadActive) this.audio.unlock();

    this.screenAge += rawDelta;
    const screen = this.screens.at(-1);
    if (this.isTransitioning) {
      // Fundido en marcha: nada que decidir.
    } else if (screen) {
      if (this.screenAge > INPUT_GUARD_SECONDS) screen.update(input, rawDelta);
    } else if (input.wasActionPressed("pause") || input.wasInterrupted) {
      this.pause();
    } else if (input.wasActionPressed("character")) {
      this.state = "paused";
      this.openCharacter();
    }

    if (state === "menu") {
      this.updateMenuScene(rawDelta);
    } else if (state !== "paused") {
      // La tecla que cierra una pantalla no debe llegar también al combate.
      session.update(dt, rawDelta, !screen && this.screens.length === 0, state === "resting");
    }
    if (screen === this.characterMenu) {
      session.player.pose(rawDelta);
      this.studio.update(rawDelta);
    }
    this.updateAudio(rawDelta);
    input.endFrame();
  }

  private updateAudio(rawDelta: number): void {
    const { audio, session, state } = this;
    const camera = this.sceneManager.scene.activeCamera;
    if (!camera) return;
    // Se oye desde el personaje; en el menú, desde la cámara.
    const position = state === "menu" ? camera.globalPosition : session.player.position;
    audio.setListener(position, camera.getDirection(Axis.X));
    this.music.update(this.getMusicCue());
    this.ambience.update(rawDelta, {
      position,
      isInCombat: state !== "menu" && session.isInCombat,
      isInDuel: state !== "menu" && session.isInDuel,
      isPaused: state === "paused",
    });
  }

  private getMusicCue(): MusicCue {
    if (this.state === "menu") return { theme: "menu" };
    const cue = this.session.musicCue;
    // En las opciones se oye tal cual, para poder ajustar su volumen.
    const isVeiled = this.state === "paused" && this.screens.at(-1) !== this.optionsMenu;
    return isVeiled ? { ...cue, veil: "pause" } : cue;
  }

  private updateMenuScene(rawDelta: number): void {
    const { menuCamera, sceneManager } = this;
    menuCamera.update(rawDelta, this.input.pointerOffset);
    sceneManager.update(rawDelta, menuCamera.viewpoint, MENU_MOOD, 1);
  }

  // --- Paso de unas pantallas a otras --------------------------------------------------------------

  /** Abre una pantalla sobre las demás; `show` la prepara y la hace visible. */
  private push(screen: Screen, show: () => void): void {
    this.screens.at(-1)?.close();
    this.screens.push(screen);
    this.screenAge = 0;
    show();
    this.input.enterMenu();
  }

  /** Cierra la de arriba y vuelve a la anterior. */
  private pop(): void {
    this.screens.pop()?.close();
    this.screens.at(-1)?.open();
    this.screenAge = 0;
  }

  private closeScreens(): void {
    for (const screen of this.screens) screen.close();
    this.screens.length = 0;
  }

  private enterState(state: GameState, screen: Screen, show: () => void): void {
    this.state = state;
    this.session.hud.setVisible(false);
    this.push(screen, show);
  }

  /** Devuelve el control al jugador. */
  private resume(): void {
    if (this.state === "victory") this.session.endVictory();
    this.closeScreens();
    this.state = "playing";
    this.session.hud.setVisible(true);
    this.input.exitMenu();
  }

  /** Cambia de escena con un fundido; el control vuelve en cuanto empieza a verse. */
  private async transition(change: () => void): Promise<void> {
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    await this.fade.cover();
    this.timeController.reset();
    change();
    this.isTransitioning = false;
    await this.fade.reveal();
  }

  private showMainMenu(): void {
    this.closeScreens();
    this.state = "menu";
    this.menuCamera.activate();
    this.push(this.mainMenu, () => this.mainMenu.show(this.hasSave ? this.session.describe() : null));
  }

  private startGame(isNew: boolean): void {
    void this.transition(() => {
      if (isNew) this.session.progression.startOver();
      this.hasSave = true;
      this.useGameCamera();
      this.session.enter();
      this.resume();
    });
  }

  private pause(): void {
    this.enterState("paused", this.pauseMenu, () => this.pauseMenu.show());
  }

  private retry(): void {
    void this.transition(() => {
      this.session.restart();
      this.resume();
    });
  }

  private returnToMenu(): void {
    void this.transition(() => {
      this.session.leave();
      this.showMainMenu();
    });
  }

  private quit(): void {
    window.close();
    // Los navegadores solo cierran las pestañas que abrió un programa: si sigue aquí, se despide.
    setTimeout(() => this.push(this.farewellScreen, () => this.farewellScreen.show(this.hasSave)), 150);
  }

  private openCharacter(): void {
    const { player, hud } = this.session;
    hud.setVisible(false);
    this.studio.open(player.body, player.position, player.facing);
    this.push(this.characterMenu, () => this.characterMenu.open());
  }

  private closeCharacter(): void {
    this.studio.close();
    this.useGameCamera();
    this.pop();
    // Se había abierto con su tecla, sin pasar por la pausa.
    if (this.screens.length === 0) this.resume();
  }

  private useGameCamera(): void {
    this.sceneManager.scene.activeCamera = this.session.cameraController.camera;
  }

  // --- Motor ---------------------------------------------------------------------------------------

  /** Si el equipo no llega a una fluidez razonable, baja la resolución de dibujo por pasos. */
  private adjustResolution(): void {
    const { minFps, qualityCheckSeconds, scalingStep, maxScaling } = GameConfig.rendering;
    const seconds = this.engine.getDeltaTime() / 1000;
    // Un parón largo es un cambio de pestaña, no falta de potencia.
    if (seconds > 0.3 || !this.settings.values.adaptiveResolution) return;
    this.frameCount++;
    this.frameSeconds += seconds;
    if (this.frameSeconds < qualityCheckSeconds) return;
    const fps = this.frameCount / this.frameSeconds;
    this.frameCount = 0;
    this.frameSeconds = 0;
    const scaling = this.engine.getHardwareScalingLevel();
    if (fps < minFps && scaling < maxScaling) {
      this.engine.setHardwareScalingLevel(Math.min(maxScaling, scaling + scalingStep));
    }
  }

  private readonly handleResize = (): void => this.engine.resize();

  private readonly handleGamepadConnected = ({ gamepad }: GamepadEvent): void => {
    const { hud } = this.session;
    if (gamepad.mapping === "standard") hud.showMessage("Mando conectado", "#f0e9d8", 2);
    else hud.showMessage("Este mando no es compatible con el navegador", "#ff6b5e", 4);
  };

  public dispose(): void {
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("gamepadconnected", this.handleGamepadConnected);
    for (const screen of [
      this.mainMenu,
      this.optionsMenu,
      this.pauseMenu,
      this.characterMenu,
      this.restMenu,
      this.deathScreen,
      this.victoryScreen,
      this.farewellScreen,
    ]) {
      screen.dispose();
    }
    this.fade.dispose();
    this.session.dispose();
    this.ambience.dispose();
    this.audio.dispose();
    this.input.dispose();
    this.sceneManager.dispose();
    this.engine.dispose();
  }
}
