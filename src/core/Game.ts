import { Engine } from "@babylonjs/core";
import { CameraController } from "@/camera/CameraController";
import { LockOnSystem } from "@/camera/LockOnSystem";
import { InputManager } from "@/input/InputManager";
import { Player } from "@/player/Player";
import { GameConfig } from "./GameConfig";
import { SceneManager } from "./SceneManager";
import { TimeController } from "./TimeController";

/**
 * Orquestador principal del ciclo de juego y configuración del motor 3D.
 */
export class Game {
  private readonly engine: Engine;
  private readonly sceneManager: SceneManager;
  private readonly input: InputManager;
  private readonly player: Player;
  private readonly cameraController: CameraController;
  private readonly lockOn: LockOnSystem;
  private readonly timeController = new TimeController();
  private readonly onResize: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = this.createEngine(canvas);
    this.sceneManager = new SceneManager(this.engine);

    const { scene, shadowGenerator, arena } = this.sceneManager;
    this.input = new InputManager(canvas);
    this.player = new Player(scene, shadowGenerator, arena.spawnPoint);
    this.cameraController = new CameraController(scene, this.player.position, arena.obstacles);
    this.lockOn = new LockOnSystem(scene);

    this.onResize = () => this.engine.resize();
    window.addEventListener("resize", this.onResize);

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

  public start(): void {
    this.engine.runRenderLoop(() => {
      const rawDelta = Math.min(
        this.engine.getDeltaTime() / 1000,
        GameConfig.rendering.maxDeltaSeconds,
      );
      const dt = this.timeController.update(rawDelta);
      this.update(dt, rawDelta);
      this.sceneManager.render();
    });
  }

  /** `dt` respeta el hitstop; `rawDelta` es tiempo real, para que la cámara nunca se congele. */
  private update(dt: number, rawDelta: number): void {
    const { input, player, cameraController, lockOn } = this;

    if (input.wasButtonPressed(1)) {
      lockOn.toggleLock(player.position, this.sceneManager.arena.lockOnTargets);
    }
    lockOn.update(player.position);
    const lockTarget = lockOn.getTargetPosition();

    cameraController.updateOrientation(
      rawDelta,
      { look: input.getLookDelta(), wheelSteps: input.getWheelSteps() },
      player.position,
      lockTarget,
    );
    player.update(dt, {
      direction: cameraController.toWorldDirection(input.getMoveAxis()),
      isRunning: input.isRunning(),
      faceTarget: lockTarget,
    });
    cameraController.follow(rawDelta, player.position);

    input.endFrame();
  }

  public dispose(): void {
    window.removeEventListener("resize", this.onResize);
    this.input.dispose();
    this.cameraController.dispose();
    this.sceneManager.dispose();
    this.engine.dispose();
  }
}
