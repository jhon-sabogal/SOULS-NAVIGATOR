import { Engine, Vector3 } from "@babylonjs/core";
import { CameraController } from "@/camera/CameraController";
import { LockOnSystem } from "@/camera/LockOnSystem";
import type { CombatEvent } from "@/combat/CombatEvents";
import { CombatSystem } from "@/combat/CombatSystem";
import { Enemy } from "@/enemies/Enemy";
import { TRAINING_ENEMY_PATTERN } from "@/enemies/TrainingEnemyAttacks";
import type { GameAction } from "@/input/GamepadInput";
import { InputManager } from "@/input/InputManager";
import { ProjectileSystem } from "@/magic/ProjectileSystem";
import { Player } from "@/player/Player";
import type { CombatAction } from "@/player/PlayerCombat";
import { WEAPON_ORDER } from "@/player/PlayerWeapons";
import { AudioManager } from "@/systems/AudioManager";
import { CombatFeedback } from "@/systems/CombatFeedback";
import { VFXManager } from "@/systems/VFXManager";
import { HUD } from "@/ui/HUD";
import { GameConfig } from "./GameConfig";
import { SceneManager } from "./SceneManager";
import { TimeController } from "./TimeController";

const COMBAT_ACTIONS: readonly [GameAction, CombatAction][] = [
  ["lightAttack", "light"],
  ["heavyAttack", "heavy"],
  ["electricity", "electricity"],
  ["heal", "heal"],
  ["ultimate", "ultimate"],
  ["parry", "parry"],
  ["dodge", "dodge"],
];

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
  private readonly enemy: Enemy;
  private readonly projectiles: ProjectileSystem;
  private readonly combat: CombatSystem;
  private readonly hud = new HUD();
  private readonly audio = new AudioManager();
  private readonly vfx: VFXManager;
  private readonly feedback: CombatFeedback;
  private playerRespawnTimer = 0;
  private enemyRespawnTimer = 0;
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
    this.enemy = new Enemy(
      "trainingEnemy",
      scene,
      shadowGenerator,
      arena.enemySpawnPoint,
      TRAINING_ENEMY_PATTERN,
    );
    this.vfx = new VFXManager(scene);
    this.feedback = new CombatFeedback(
      this.vfx,
      this.audio,
      this.cameraController,
      this.timeController,
      this.hud,
    );
    const enemies = [this.enemy];
    this.projectiles = new ProjectileSystem(scene, arena.obstacles, enemies);
    this.combat = new CombatSystem(
      this.player,
      enemies,
      this.projectiles,
      this.handleCombatEvent,
    );

    this.onResize = () => this.engine.resize();
    window.addEventListener("resize", this.onResize);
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

  /** Empieza a jugar cuando los shaders están listos: antes, la escena se vería vacía. */
  public async start(): Promise<void> {
    const ready = Promise.all([
      this.sceneManager.scene.whenReadyAsync(),
      this.vfx.prepare(),
      this.lockOn.prepare(),
      this.projectiles.prepare(),
    ]);
    // Si algo no llegara a compilar, es mejor jugar con un defecto visual que no arrancar.
    const timeout = new Promise((resolve) => {
      setTimeout(resolve, GameConfig.rendering.maxLoadingMilliseconds);
    });
    await Promise.race([ready, timeout]);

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
    const { input, player, enemy, cameraController, lockOn } = this;
    const { health } = player.stats;

    input.update(rawDelta);
    if (input.isGamepadActive) this.audio.unlock();

    if (input.wasActionPressed("lockOn")) {
      lockOn.toggleLock(player.position, enemy.health.isDead ? [] : [enemy.body]);
    }
    lockOn.update(player.position);
    const lockTarget = lockOn.getTargetPosition();

    cameraController.updateOrientation(
      rawDelta,
      { look: input.getLookDelta(rawDelta), wheelSteps: input.getWheelSteps() },
      player.position,
      lockTarget,
    );
    this.requestActions();

    player.update(dt, {
      direction: cameraController.toWorldDirection(input.getMoveAxis()),
      isRunning: input.isRunning(),
      faceTarget: lockTarget,
      aimDirection: cameraController.toWorldDirection({ x: 0, y: 1 }),
    });
    enemy.update(dt, health.isDead ? null : player.position);
    this.combat.update(dt);
    this.updateRespawn(dt);

    cameraController.follow(rawDelta, player.position);
    this.vfx.update(rawDelta);
    this.hud.update(rawDelta, player, enemy.isEngaged ? enemy.health : null);

    input.endFrame();
  }

  private requestActions(): void {
    const { input } = this;
    const { combat } = this.player;
    for (const weapon of WEAPON_ORDER) {
      if (input.wasActionPressed(weapon)) combat.weapons.request(weapon);
    }
    if (input.wasActionPressed("nextWeapon")) combat.weapons.requestNext(1);
    if (input.wasActionPressed("previousWeapon")) combat.weapons.requestNext(-1);
    for (const [gameAction, action] of COMBAT_ACTIONS) {
      if (input.wasActionPressed(gameAction)) combat.request(action);
    }
  }

  private readonly handleGamepadConnected = ({ gamepad }: GamepadEvent): void => {
    if (gamepad.mapping === "standard") this.hud.showMessage("Mando conectado", "#f0e9d8", 2);
    else this.hud.showMessage("Este mando no es compatible con el navegador", "#ff6b5e", 4);
  };

  private readonly handleCombatEvent = (event: CombatEvent): void => {
    this.feedback.handle(event);
    if (event.type === "enemyDied") {
      this.lockOn.clear();
      this.enemyRespawnTimer = GameConfig.enemy.respawnSeconds;
    } else if (event.type === "playerDied") {
      this.playerRespawnTimer = GameConfig.combat.playerRespawnSeconds;
    }
  };

  /** Reinicio provisional para poder seguir practicando; la muerte real llega en la etapa 6. */
  private updateRespawn(dt: number): void {
    const { player, enemy } = this;
    if (player.stats.health.isDead) {
      this.playerRespawnTimer -= dt;
      if (this.playerRespawnTimer <= 0) {
        player.respawn();
        this.combat.reset();
        this.lockOn.clear();
        enemy.respawn();
      }
    } else if (enemy.health.isDead) {
      this.enemyRespawnTimer -= dt;
      const isClear =
        Vector3.Distance(player.position, this.sceneManager.arena.enemySpawnPoint) >
        GameConfig.enemy.respawnClearance;
      if (this.enemyRespawnTimer <= 0 && isClear) enemy.respawn();
    }
  }

  public dispose(): void {
    this.hud.dispose();
    this.audio.dispose();
    this.vfx.dispose();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("gamepadconnected", this.handleGamepadConnected);
    this.input.dispose();
    this.cameraController.dispose();
    this.sceneManager.dispose();
    this.engine.dispose();
  }
}
