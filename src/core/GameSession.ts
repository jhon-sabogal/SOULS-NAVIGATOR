import { Vector3 } from "@babylonjs/core";
import type { AudioManager } from "@/audio/AudioManager";
import { type MusicCue, ZONE_THEMES } from "@/audio/MusicDirector";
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
import type { InputManager } from "@/input/InputManager";
import { ProjectileSystem } from "@/magic/ProjectileSystem";
import { Player } from "@/player/Player";
import type { CombatAction } from "@/player/PlayerCombat";
import { WEAPON_ORDER } from "@/player/PlayerWeapons";
import { ProgressionSystem } from "@/progression/ProgressionSystem";
import { BossFeedback } from "@/systems/BossFeedback";
import { CombatFeedback } from "@/systems/CombatFeedback";
import { EnemyFeedback } from "@/systems/EnemyFeedback";
import { connectPlayerSteps } from "@/systems/PlayerFeedback";
import { SaveManager } from "@/systems/SaveManager";
import { VFXManager } from "@/systems/VFXManager";
import { HUD } from "@/ui/HUD";
import type { Victory } from "@/ui/VictoryScreen";
import type { Checkpoint } from "@/world/Checkpoint";
import { BOSS_MOODS, ZONE_MOODS } from "@/world/environment/Moods";
import { ExperienceOrb } from "@/world/ExperienceOrb";
import { getEnteredZone, getZoneAt, type SectorId } from "@/world/island/IslandLayout";
import { GameConfig } from "./GameConfig";
import type { SceneManager } from "./SceneManager";
import type { TimeController } from "./TimeController";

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

const NO_MOVE = { x: 0, y: 0 } as const;

export interface SessionCallbacks {
  onRest: (checkpoint: Checkpoint) => void;
  /** `lost` es la experiencia que se ha quedado en el suelo. */
  onDeath: (lost: number) => void;
  /** El jefe ha terminado de caer. */
  onVictory: (victory: Victory) => void;
}

/** La partida en curso: jugador, enemigos, combate, progreso y lo que se puede hacer en la isla. */
export class GameSession {
  public readonly player: Player;
  public readonly progression: ProgressionSystem;
  public readonly cameraController: CameraController;
  public readonly hud: HUD;
  private readonly lockOn: LockOnSystem;
  private readonly enemySystem: EnemySystem;
  private readonly bossSystem: BossSystem;
  /** Enemigos comunes y jefes. */
  private readonly opponents: readonly Opponent[];
  private readonly orbs: EnemyOrbs;
  private readonly projectiles: ProjectileSystem;
  private readonly combat: CombatSystem;
  private readonly vfx: VFXManager;
  private readonly feedback: CombatFeedback;
  private readonly experienceOrb: ExperienceOrb;
  private saveFailed = false;
  private sector: SectorId | null = null;
  /** Jefe vencido cuya pantalla de victoria falta por mostrar. */
  private victory: { boss: Boss; summary: Victory } | null = null;
  /** La pantalla de victoria está abierta. */
  private isCelebrating = false;

  constructor(
    private readonly sceneManager: SceneManager,
    private readonly input: InputManager,
    private readonly audio: AudioManager,
    time: TimeController,
    private readonly callbacks: SessionCallbacks,
  ) {
    const { scene, shadowGenerator, island } = sceneManager;
    const { collision, heights } = island;
    this.hud = new HUD(input);
    this.player = new Player(scene, shadowGenerator, collision, island.getCheckpoint(null).spawnPoint);
    this.cameraController = new CameraController(scene, this.player.position, collision);
    this.lockOn = new LockOnSystem(scene);
    connectPlayerSteps(this.player, audio, heights);
    const enemyFeedback = new EnemyFeedback(audio, this.cameraController, () => this.player.position);
    this.enemySystem = new EnemySystem(
      scene, shadowGenerator, collision, (x, z) => heights.getHeight(x, z), enemyFeedback.handle,
    );
    this.vfx = new VFXManager(scene);
    this.feedback = new CombatFeedback(this.vfx, audio, this.cameraController, time, this.hud);
    const bossFeedback = new BossFeedback(
      this.vfx,
      audio,
      this.cameraController,
      time,
      () => this.player.position,
    );
    this.bossSystem = new BossSystem(scene, shadowGenerator, collision, bossFeedback.handle);
    this.opponents = [...this.enemySystem.enemies, ...this.bossSystem.bosses];
    this.projectiles = new ProjectileSystem(scene, collision, this.opponents);
    this.orbs = new EnemyOrbs(scene, collision, (position) => audio.play("bladeRelease", { position }));
    this.combat = new CombatSystem(
      this.player,
      this.opponents,
      this.projectiles,
      this.orbs,
      this.handleCombatEvent,
    );
    this.progression = new ProgressionSystem(this.player.stats, new SaveManager(), this.handleSaveError);
    this.experienceOrb = new ExperienceOrb(scene);
  }

  /** Compila los shaders por adelantado, para que nada aparezca tarde la primera vez. */
  public async prepare(): Promise<void> {
    await Promise.all([
      this.player.prepare(),
      this.vfx.prepare(),
      this.lockOn.prepare(),
      this.projectiles.prepare(),
      this.orbs.prepare(),
      this.experienceOrb.prepare(),
      this.enemySystem.prepare(),
      this.bossSystem.prepare(),
    ]);
  }

  /** Recupera la partida guardada; devuelve false si no había ninguna o no se pudo leer. */
  public load(): Promise<boolean> {
    return this.progression.load().catch((error: unknown) => {
      this.handleSaveError(error);
      return false;
    });
  }

  /** Resumen de la partida para el menú principal. */
  public describe(): string {
    const { levels, checkpointId } = this.progression;
    return `Nivel ${levels.level} · ${this.sceneManager.island.getCheckpoint(checkpointId).name}`;
  }

  public get isInCombat(): boolean {
    return this.enemySystem.isAnyEngaged || this.bossSystem.active !== null;
  }

  /** Combate contra un jefe. */
  public get isInDuel(): boolean {
    return this.bossSystem.active !== null;
  }

  /** Qué música toca ahora. */
  public get musicCue(): MusicCue {
    const { player } = this;
    const boss = this.bossSystem.active;
    if (player.stats.health.isDead) return { theme: "death" };
    if (this.isCelebrating) return { theme: "victory" };
    // Entre el último golpe y la victoria, silencio: solo se oye caer al jefe.
    if (this.victory) return { theme: null };
    if (boss) {
      const { phase } = boss;
      // Se transforma con la música ahogada, que estalla a la vez que su energía.
      const isTransforming = boss.mode === "transition" && phase === 1;
      return { theme: boss.definition.id, phase, veil: isTransforming ? "wall" : undefined };
    }
    const { x, z } = player.position;
    return { theme: ZONE_THEMES[getZoneAt(x, z).id], isInCombat: this.enemySystem.isAnyEngaged };
  }

  /** Entra en la isla por el último punto de descanso, con todo el mundo en su sitio. */
  public enter(): void {
    const { player, progression, bossSystem } = this;
    const { island } = this.sceneManager;
    bossSystem.setConquered(progression.defeatedBosses);
    player.combat.potions.setBonus(progression.defeatedBosses.size);
    player.setSpawnPoint(island.getCheckpoint(progression.checkpointId).spawnPoint);
    player.setVisible(true);
    this.sector = null;
    this.restart();
  }

  /** El jugador vuelve al último punto de descanso; enemigos y jefes empiezan de cero. */
  public restart(): void {
    this.victory = null;
    this.isCelebrating = false;
    this.player.respawn();
    this.cameraController.snapTo(this.player.position);
    this.resetWorld();
    this.hud.reset();
    const { x, z } = this.player.position;
    this.sceneManager.atmosphere.snapTo(ZONE_MOODS[getZoneAt(x, z).id]);
  }

  /** Guarda y deja la isla vacía, para el menú principal. */
  public leave(): void {
    this.progression.save();
    this.hide();
  }

  /** Quita de la isla todo lo que pertenece a la partida. */
  public hide(): void {
    this.victory = null;
    this.isCelebrating = false;
    this.lockOn.clear();
    this.combat.reset();
    this.enemySystem.respawnAll();
    this.enemySystem.hide();
    this.bossSystem.hide();
    this.player.setVisible(false);
    this.experienceOrb.update(0, null);
    this.hud.setVisible(false);
  }

  /**
   * `dt` respeta el hitstop; `rawDelta` es tiempo real, para que la cámara nunca se congele.
   * Sin `hasControl` el mundo sigue, pero el jugador no recibe órdenes; `isResting` lo deja a salvo.
   */
  public update(dt: number, rawDelta: number, hasControl: boolean, isResting = false): void {
    const { input, player, enemySystem, bossSystem, cameraController, lockOn } = this;
    const { health } = player.stats;
    const boss = bossSystem.active;
    lockOn.setBossRange(boss !== null);
    cameraController.setFraming(boss && GameConfig.boss.framing[boss.definition.id]);
    if (hasControl && input.wasActionPressed("lockOn")) this.toggleLock();
    lockOn.update(player.position);
    const lockTarget = lockOn.getTargetPosition();

    cameraController.updateOrientation(
      rawDelta,
      {
        look: hasControl ? input.getLookDelta(rawDelta) : NO_MOVE,
        wheelSteps: hasControl ? input.getWheelSteps() : 0,
      },
      player.position,
      lockTarget,
    );
    if (hasControl) this.requestActions();

    const direction = cameraController.toWorldDirection(hasControl ? input.getMoveAxis() : NO_MOVE);
    player.update(dt, {
      direction,
      isRunning: hasControl && input.isRunning(),
      isInCombat: this.isInCombat,
      isResting,
      faceTarget: lockTarget,
      aimDirection: cameraController.toWorldDirection({ x: 0, y: 1 }),
      swingTarget: this.getLockedEnemy() ?? this.findSwingTarget(direction),
    });
    bossSystem.confine(player.position);
    bossSystem.clearCorpses(player.position, dt);
    // Los enemigos comunes no interrumpen el duelo con un jefe, la victoria ni el descanso.
    const isSafe = isResting || boss !== null || this.victory !== null || this.isCelebrating;
    const { threat, isHealing, isStaggered } = player.combat;
    const view = { position: player.position, isAlive: !health.isDead, threat, isHealing, isStaggered };
    enemySystem.update(dt, { ...view, isAlive: view.isAlive && !isSafe });
    bossSystem.update(dt, view);
    this.combat.update(dt);
    this.updateWorld(dt, rawDelta, hasControl);

    cameraController.follow(rawDelta, player.position);
    this.vfx.update(rawDelta);
    this.updateHUD(rawDelta);
    this.announceVictory(rawDelta);
  }

  /** Cierra la victoria: la cámara vuelve al jugador y el cuerpo del jefe se deshace. */
  public endVictory(): void {
    this.isCelebrating = false;
    this.cameraController.setCinematic(null);
    for (const boss of this.bossSystem.bosses) boss.holdsCorpse = false;
  }

  public dispose(): void {
    this.hud.dispose();
    this.vfx.dispose();
    this.cameraController.dispose();
  }

  private toggleLock(): void {
    const targets = this.opponents.filter(({ health, body }) => !health.isDead && body.isEnabled());
    this.lockOn.toggleLock(
      this.player.position,
      targets.map(({ body }) => body),
    );
  }

  /** Sin objetivo fijado, los golpes buscan al rival más cercano hacia donde se apunta. */
  private findSwingTarget(direction: Vector3): Opponent | null {
    const { position, facing } = this.player;
    const { distance: reach, angleDegrees } = GameConfig.combat.swingAssist;
    const aim = direction.lengthSquared() > 0.01 ? Math.atan2(direction.x, direction.z) : facing;
    let best: Opponent | null = null;
    let bestScore = Infinity;
    for (const enemy of this.opponents) {
      if (enemy.health.isDead || !enemy.body.isEnabled()) continue;
      const x = enemy.position.x - position.x;
      const z = enemy.position.z - position.z;
      const distance = Math.hypot(x, z) - enemy.radius;
      const offset = Math.atan2(x, z) - aim;
      const angle = Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset)));
      const score = distance + angle * 1.5;
      if (distance > reach || angle > (angleDegrees * Math.PI) / 180 || score >= bestScore) continue;
      best = enemy;
      bestScore = score;
    }
    return best;
  }

  private getLockedEnemy(): Opponent | null {
    const target = this.lockOn.getTarget();
    return this.opponents.find(({ body }) => body === target) ?? null;
  }

  private updateHUD(rawDelta: number): void {
    const { player, progression } = this;
    this.hud.update(rawDelta, {
      player,
      experience: progression.experience.current,
      enemy: this.getLockedEnemy() ?? this.enemySystem.getNearestEngaged(player.position),
      boss: this.bossSystem.active,
      isInCombat: this.isInCombat,
    });
  }

  /** Isla, luz, puntos de descanso y experiencia perdida. */
  private updateWorld(dt: number, rawDelta: number, hasControl: boolean): void {
    const { player, progression, bossSystem } = this;
    const { x, z } = player.position;
    const boss = bossSystem.active;
    const { zoneRate, bossRate } = GameConfig.lighting;
    const mood = boss ? BOSS_MOODS[boss.definition.id][boss.phase] : ZONE_MOODS[getZoneAt(x, z).id];
    // En tiempo real cuando el mundo avanza; el hitstop también detiene las olas.
    this.sceneManager.update(dt, player.position, mood, boss ? bossRate : zoneRate);
    this.experienceOrb.update(rawDelta, progression.death.dropped?.position ?? null);
    if (player.stats.health.isDead || !hasControl) {
      this.hud.setPrompt(null);
      return;
    }
    this.announceSector();
    this.recoverExperience();

    const checkpoint = this.sceneManager.island.checkpoints.find((site) => site.isInReach(player.position));
    const challenge = checkpoint ? null : bossSystem.getChallenge(player.position);
    if (checkpoint) this.hud.setPrompt("interact", "Descansar");
    else if (challenge) this.hud.setPrompt("interact", `Volver a desafiar al ${challenge.name}`);
    else this.hud.setPrompt(null);
    if (!this.input.wasActionPressed("interact")) return;
    if (checkpoint) this.rest(checkpoint);
    else challenge?.awaken();
  }

  private announceSector(): void {
    const { x, z } = this.player.position;
    const zone = getEnteredZone(x, z);
    if (!zone || zone.id === this.sector) return;
    this.sector = zone.id;
    this.hud.showSector(zone.name);
  }

  private recoverExperience(): void {
    const { player, progression, hud } = this;
    const recovered = progression.tryRecover(player.position);
    if (recovered === 0) return;
    this.audio.play("experience");
    this.vfx.playImpact("heal", player.position.add(new Vector3(0, 1, 0)));
    hud.showMessage("Experiencia recuperada", "#9dffb5", 2);
    hud.showGain(recovered);
  }

  private rest(checkpoint: Checkpoint): void {
    const { player, progression, hud } = this;
    if (this.isInCombat) {
      this.audio.play("refused");
      hud.showMessage("No puedes descansar en combate", "#cfc7b4");
      return;
    }
    player.rest();
    this.resetWorld();
    player.setSpawnPoint(checkpoint.spawnPoint);
    progression.checkpointId = checkpoint.id;
    progression.save();
    this.audio.play("rest");
    hud.setPrompt(null);
    this.callbacks.onRest(checkpoint);
  }

  private resetWorld(): void {
    this.combat.reset();
    this.lockOn.clear();
    this.enemySystem.respawnAll();
    this.bossSystem.resetAll();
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

  private readonly handleSaveError = (error: unknown): void => {
    console.error("No se pudo acceder a la partida guardada:", error);
    if (this.saveFailed) return;
    this.saveFailed = true;
    this.hud.showMessage("No se puede guardar la partida en este navegador", "#ff6b5e", 5);
  };

  private readonly handleCombatEvent = (event: CombatEvent): void => {
    this.feedback.handle(event);
    if (event.type === "enemyDied" && event.enemy) this.rewardKill(event.enemy);
    else if (event.type === "playerDied") this.loseFight();
  };

  private rewardKill(enemy: Opponent): void {
    const { progression, hud, player } = this;
    if (enemy === this.getLockedEnemy()) this.lockNextEnemy();
    const { name, experience } = enemy;
    progression.gain(experience);
    hud.showGain(experience);
    const boss = this.bossSystem.bosses.find(({ id }) => id === enemy.id);
    if (!boss) return;
    // La primera victoria sobre cada jefe da, además, una poción más para siempre.
    const isFirst = progression.recordVictory(boss.id);
    player.combat.potions.setBonus(progression.defeatedBosses.size);
    const rewards = isFirst ? ["Una poción más para siempre"] : [];
    this.victory = { boss, summary: { bossName: name, experience, rewards } };
  }

  /** Al caer el objetivo fijado, pasa al siguiente que esté combatiendo. */
  private lockNextEnemy(): void {
    this.lockOn.clear();
    const next = this.enemySystem.getNearestEngaged(this.player.position);
    if (next) this.lockOn.toggleLock(this.player.position, [next.body]);
  }

  private loseFight(): void {
    const { player, progression } = this;
    this.lockOn.clear();
    const { alpha, radius } = this.cameraController.camera;
    this.cameraController.setCinematic({
      focus: player.position.add(new Vector3(0, 0.6, 0)),
      alpha: alpha + 0.5,
      beta: 0.86,
      distance: Math.max(8, radius + 2.5),
      drift: 0.05,
      rate: 0.9,
    });
    this.callbacks.onDeath(progression.loseExperience(player.position));
  }

  /** Espera a que el jefe termine de caer; si el jugador cayó a la vez, manda la derrota. */
  private announceVictory(rawDelta: number): void {
    if (!this.victory || rawDelta <= 0) return;
    const { boss, summary } = this.victory;
    if (this.player.stats.health.isDead || !boss.hasFallen) return;
    this.victory = null;
    this.isCelebrating = true;
    boss.holdsCorpse = true;
    this.frameVictory(boss);
    this.callbacks.onVictory(summary);
  }

  /** El personaje en primer plano y, tras él, el cuerpo del jefe. */
  private frameVictory(boss: Boss): void {
    const { position } = this.player;
    const { camera } = this.cameraController;
    const body = boss.corpseCenter;
    const x = position.x - body.x;
    const z = position.z - body.z;
    const distance = Math.hypot(x, z);
    // Encima del cuerpo no hay una dirección clara: se conserva la de la cámara.
    const alpha = distance > 1 ? Math.atan2(z, x) : camera.alpha;
    const focus = Vector3.Lerp(position, body, Math.min(0.42, 2.4 / Math.max(1, distance)));
    this.cameraController.setCinematic({
      focus: focus.addInPlaceFromFloats(0, 0.35, 0),
      alpha: alpha + 0.38,
      beta: 1.34,
      distance: 4.6 + Math.min(4, distance * 0.35) + (boss.isMassive ? 2.4 : 0),
      drift: 0.012,
      rate: 1.3,
    });
  }
}
