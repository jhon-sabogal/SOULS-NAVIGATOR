import { Engine, Vector3 } from "@babylonjs/core";
import { CameraController } from "@/camera/CameraController";
import { LockOnSystem } from "@/camera/LockOnSystem";
import type { CombatEvent } from "@/combat/CombatEvents";
import { CombatSystem } from "@/combat/CombatSystem";
import type { Opponent } from "@/combat/Opponent";
import type { Boss } from "@/enemies/bosses/Boss";
import { BossSystem } from "@/enemies/bosses/BossSystem";
import { EnemyOrbs } from "@/enemies/EnemyOrbs";
import { EnemySystem } from "@/enemies/EnemySystem";
import type { GameAction } from "@/input/GamepadInput";
import { InputManager } from "@/input/InputManager";
import { ProjectileSystem } from "@/magic/ProjectileSystem";
import { Player } from "@/player/Player";
import type { CombatAction } from "@/player/PlayerCombat";
import { WEAPON_ORDER } from "@/player/PlayerWeapons";
import { ProgressionSystem } from "@/progression/ProgressionSystem";
import { AudioManager } from "@/systems/AudioManager";
import { BossFeedback } from "@/systems/BossFeedback";
import { BossMusic } from "@/systems/BossMusic";
import { CombatFeedback } from "@/systems/CombatFeedback";
import { SaveManager } from "@/systems/SaveManager";
import { VFXManager } from "@/systems/VFXManager";
import { HUD } from "@/ui/HUD";
import { RestMenu } from "@/ui/RestMenu";
import type { Checkpoint } from "@/world/Checkpoint";
import { ExperienceOrb } from "@/world/ExperienceOrb";
import { getEnteredZone, type SectorId } from "@/world/island/IslandLayout";
import { GameConfig } from "./GameConfig";
import { SceneManager } from "./SceneManager";
import { TimeController } from "./TimeController";

const COMBAT_ACTIONS: readonly [GameAction, CombatAction][] = [
  ["lightAttack", "light"],
  ["heavyAttack", "heavy"],
  ["electricity", "electricity"],
  ["heal", "heal"],
  ["potion", "potion"],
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
  private readonly enemySystem: EnemySystem;
  private readonly bossSystem: BossSystem;
  /** Enemigos comunes y jefes. */
  private readonly opponents: readonly Opponent[];
  private readonly orbs: EnemyOrbs;
  private readonly projectiles: ProjectileSystem;
  private readonly combat: CombatSystem;
  private readonly hud = new HUD();
  private readonly audio = new AudioManager();
  private readonly music = new BossMusic(() => this.audio.graph);
  private readonly vfx: VFXManager;
  private readonly feedback: CombatFeedback;
  private readonly progression: ProgressionSystem;
  private readonly restMenu: RestMenu;
  private readonly experienceOrb: ExperienceOrb;
  private saveFailed = false;
  private playerRespawnTimer = 0;
  private sector: SectorId | null = null;
  private frameCount = 0;
  private frameSeconds = 0;
  private readonly timeController = new TimeController();
  private readonly onResize: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = this.createEngine(canvas);
    this.sceneManager = new SceneManager(this.engine);

    const { scene, shadowGenerator, island } = this.sceneManager;
    const { collision, heights } = island;
    this.input = new InputManager(canvas);
    this.player = new Player(
      scene,
      shadowGenerator,
      collision,
      island.getCheckpoint(null).spawnPoint,
    );
    this.cameraController = new CameraController(scene, this.player.position, collision);
    this.lockOn = new LockOnSystem(scene);
    this.enemySystem = new EnemySystem(scene, shadowGenerator, collision, (x, z) =>
      heights.getHeight(x, z),
    );
    this.vfx = new VFXManager(scene);
    this.feedback = new CombatFeedback(
      this.vfx,
      this.audio,
      this.cameraController,
      this.timeController,
      this.hud,
    );
    const bossFeedback = new BossFeedback(
      this.vfx,
      this.audio,
      this.music,
      this.cameraController,
      this.timeController,
      () => this.player.position,
    );
    this.bossSystem = new BossSystem(scene, shadowGenerator, collision, bossFeedback.handle);
    const enemies = [...this.enemySystem.enemies, ...this.bossSystem.bosses];
    this.opponents = enemies;
    this.projectiles = new ProjectileSystem(scene, collision, enemies);
    this.orbs = new EnemyOrbs(scene, collision);
    this.combat = new CombatSystem(
      this.player,
      enemies,
      this.projectiles,
      this.orbs,
      this.handleCombatEvent,
    );

    this.progression = new ProgressionSystem(
      this.player.stats,
      new SaveManager(),
      this.handleSaveError,
    );
    this.restMenu = new RestMenu(this.progression, {
      onUpgrade: () => this.audio.play("levelUp"),
      onRefused: () => this.audio.play("refused"),
      onClose: () => this.input.exitMenu(),
    });
    this.experienceOrb = new ExperienceOrb(scene);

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
    this.sceneManager.updateShadows(this.player.position);
    const ready = Promise.all([
      this.sceneManager.scene.whenReadyAsync(),
      this.vfx.prepare(),
      this.lockOn.prepare(),
      this.projectiles.prepare(),
      this.orbs.prepare(),
      this.experienceOrb.prepare(),
      this.bossSystem.prepare(),
    ]);
    // Si algo no llegara a compilar, es mejor jugar con un defecto visual que no arrancar.
    const timeout = new Promise((resolve) => {
      setTimeout(resolve, GameConfig.rendering.maxLoadingMilliseconds);
    });
    // Se espera siempre a la partida: empezar sin ella acabaría sobrescribiéndola.
    const loaded = this.progression.load().catch((error: unknown) => {
      this.handleSaveError(error);
      return false;
    });
    await Promise.race([ready, timeout]);
    if (await loaded) this.hud.showMessage("Partida cargada", "#f0e9d8", 2);
    const { defeatedBosses } = this.progression;
    this.bossSystem.setConquered(defeatedBosses);
    this.player.combat.potions.setBonus(defeatedBosses.size);
    this.placePlayerAtCheckpoint();

    this.engine.runRenderLoop(() => {
      const rawDelta = Math.min(
        this.engine.getDeltaTime() / 1000,
        GameConfig.rendering.maxDeltaSeconds,
      );
      const dt = this.timeController.update(rawDelta);
      this.update(dt, rawDelta);
      this.adjustQuality();
      this.sceneManager.render();
    });
  }

  private placePlayerAtCheckpoint(): void {
    const { island } = this.sceneManager;
    this.player.setSpawnPoint(island.getCheckpoint(this.progression.checkpointId).spawnPoint);
    this.player.respawn();
    this.cameraController.snapTo(this.player.position);
  }

  /** Si el equipo no llega a una fluidez razonable, baja la resolución de dibujo por pasos. */
  private adjustQuality(): void {
    const { minFps, qualityCheckSeconds, scalingStep, maxScaling } = GameConfig.rendering;
    const seconds = this.engine.getDeltaTime() / 1000;
    // Un parón largo es un cambio de pestaña, no falta de potencia.
    if (seconds > 0.3) return;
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

  /** `dt` respeta el hitstop; `rawDelta` es tiempo real, para que la cámara nunca se congele. */
  private update(dt: number, rawDelta: number): void {
    const { input, player, enemySystem, bossSystem, cameraController, lockOn } = this;
    const { health } = player.stats;

    input.update(rawDelta);
    if (input.isGamepadActive) this.audio.unlock();

    // Con el menú abierto el juego queda en pausa.
    if (this.restMenu.isOpen) {
      this.restMenu.update(input);
      this.updateHUD(rawDelta);
      input.endFrame();
      return;
    }

    const boss = bossSystem.active;
    lockOn.setBossRange(boss !== null);
    cameraController.setFraming(boss && GameConfig.boss.framing[boss.definition.id]);
    if (input.wasActionPressed("lockOn")) {
      const alive = this.opponents.filter(({ health: { isDead } }) => !isDead);
      lockOn.toggleLock(
        player.position,
        alive.map(({ body }) => body).filter((body) => body.isEnabled()),
      );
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
    bossSystem.confine(player.position);
    // Los enemigos comunes no interrumpen el duelo con un jefe.
    enemySystem.update(dt, player.position, !health.isDead && !boss);
    bossSystem.update(dt, player.position, !health.isDead, player.combat.attack.phase === "windup");
    this.combat.update(dt);
    this.updateRespawn(dt);
    this.updateWorld(dt);

    cameraController.follow(rawDelta, player.position);
    this.sceneManager.updateShadows(player.position);
    this.sceneManager.updateGloom(rawDelta, boss ? GameConfig.boss.gloom : 0);
    this.music.update();
    this.vfx.update(rawDelta);
    this.updateHUD(rawDelta);

    input.endFrame();
  }

  private updateHUD(rawDelta: number): void {
    const { player, progression } = this;
    const enemy = this.getLockedEnemy() ?? this.enemySystem.getNearestEngaged(player.position);
    this.hud.update(rawDelta, player, progression, enemy, this.bossSystem.active);
  }

  private getLockedEnemy(): Opponent | null {
    const target = this.lockOn.getTarget();
    return this.opponents.find(({ body }) => body === target) ?? null;
  }

  private announceSector(): void {
    const { x, z } = this.player.position;
    const zone = getEnteredZone(x, z);
    if (!zone || zone.id === this.sector) return;
    this.sector = zone.id;
    this.hud.showSector(zone.name);
  }

  /** Isla, puntos de descanso y experiencia perdida. */
  private updateWorld(dt: number): void {
    const { player, progression, hud } = this;
    const { island } = this.sceneManager;
    island.update(dt, player.position);
    this.announceSector();

    if (!player.stats.health.isDead) {
      const recovered = progression.tryRecover(player.position);
      if (recovered > 0) {
        this.audio.play("experience");
        this.vfx.playImpact("heal", player.position.add(new Vector3(0, 1, 0)));
        hud.showMessage(`Experiencia recuperada: ${recovered}`, "#9dffb5", 2);
      }
    }
    this.experienceOrb.update(dt, progression.death.dropped?.position ?? null);

    const checkpoint = player.stats.health.isDead
      ? undefined
      : island.checkpoints.find((candidate) => candidate.isInReach(player.position));
    const challenge = player.stats.health.isDead
      ? null
      : this.bossSystem.getChallenge(player.position);
    if (checkpoint) hud.setPrompt("G / botón A: descansar");
    else hud.setPrompt(challenge && `G / botón A: volver a desafiar al ${challenge.name}`);
    if (!this.input.wasActionPressed("interact")) return;
    if (checkpoint) this.rest(checkpoint);
    else challenge?.awaken();
  }

  private rest(checkpoint: Checkpoint): void {
    const { player, enemySystem, bossSystem, hud } = this;
    if (enemySystem.isAnyEngaged || bossSystem.active) {
      this.audio.play("refused");
      hud.showMessage("No puedes descansar en combate", "#cfc7b4");
      return;
    }
    player.rest();
    this.combat.reset();
    this.lockOn.clear();
    enemySystem.respawnAll();
    bossSystem.resetAll();
    player.setSpawnPoint(checkpoint.spawnPoint);
    this.progression.checkpointId = checkpoint.id;
    this.progression.save();
    this.audio.play("rest");
    hud.setPrompt(null);
    this.input.enterMenu();
    this.restMenu.open();
  }

  private readonly handleSaveError = (error: unknown): void => {
    console.error("No se pudo acceder a la partida guardada:", error);
    if (this.saveFailed) return;
    this.saveFailed = true;
    this.hud.showMessage("No se puede guardar la partida en este navegador", "#ff6b5e", 5);
  };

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
    if (event.type === "enemyDied" && event.enemy) {
      if (event.enemy === this.getLockedEnemy()) this.lockNextEnemy();
      const { name, experience } = event.enemy;
      this.progression.gain(experience);
      const boss = this.bossSystem.bosses.find(({ id }) => id === event.enemy?.id);
      if (boss) this.celebrateVictory(boss);
      else this.hud.showMessage(`${name} derrotado · +${experience} de experiencia`, "#ffd98a", 2.5);
    } else if (event.type === "playerDied") {
      this.playerRespawnTimer = GameConfig.combat.playerRespawnSeconds;
      this.music.stop(2);
      this.progression.loseExperience(this.player.position);
    }
  };

  /** La primera victoria sobre cada jefe da, además, una poción más para siempre. */
  private celebrateVictory({ id, name, experience }: Boss): void {
    const { progression, player, hud } = this;
    const isFirst = progression.recordVictory(id);
    player.combat.potions.setBonus(progression.defeatedBosses.size);
    const reward = isFirst ? " y una poción más" : "";
    hud.showMessage(`${name} vencido · +${experience} de experiencia${reward}`, "#ffd98a", 6);
  }

  /** Al caer el objetivo fijado, pasa al siguiente que esté combatiendo. */
  private lockNextEnemy(): void {
    this.lockOn.clear();
    const next = this.enemySystem.getNearestEngaged(this.player.position);
    if (next) this.lockOn.toggleLock(this.player.position, [next.body]);
  }

  /** El jugador vuelve al último punto de descanso y todos los enemigos reaparecen. */
  private updateRespawn(dt: number): void {
    const { player } = this;
    if (!player.stats.health.isDead) return;
    this.playerRespawnTimer -= dt;
    if (this.playerRespawnTimer > 0) return;
    player.respawn();
    this.cameraController.snapTo(player.position);
    this.combat.reset();
    this.lockOn.clear();
    this.enemySystem.respawnAll();
    this.bossSystem.resetAll();
  }

  public dispose(): void {
    this.music.stop(0);
    this.hud.dispose();
    this.restMenu.dispose();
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
