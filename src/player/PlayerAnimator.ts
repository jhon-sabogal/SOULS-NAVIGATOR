import { type Scene, type ShadowGenerator, TransformNode, Vector3 } from "@babylonjs/core";
import { type Gait, HumanoidAnimator, type Motion } from "@/characters/HumanoidAnimator";
import { HumanoidRig } from "@/characters/HumanoidRig";
import type { ClipKey, StrikeClip } from "@/characters/Pose";
import type { DodgeSystem } from "@/combat/DodgeSystem";
import { GameConfig } from "@/core/GameConfig";
import { DRINK_POTION } from "@/magic/PotionSystem";
import type { WeaponType } from "@/types";
import {
  ATTACK_CLIPS, createBackstep, createDeath, createDrink, createFall, createLanding, createRest, createRoll,
  createStagger, DEATH_DROP_AT, WEAPON_STYLES,
} from "./PlayerClips";
import type { PlayerCombat } from "./PlayerCombat";
import { PlayerEffects } from "./PlayerEffects";
import { createPlayerModel, PLAYER_PROPORTIONS, type PlayerModel } from "./PlayerModel";

export interface PlayerAnimationState {
  combat: PlayerCombat;
  isGrounded: boolean;
  isInCombat: boolean;
  /** Sentado junto a un punto de descanso. */
  isResting: boolean;
  isDead: boolean;
}

/** Movimiento con su propia duración: no lo marca ningún sistema de combate. */
interface Gesture {
  name: "stagger" | "deflect" | "draw" | "fall" | "land" | "rest" | "death";
  id: number;
  keys: readonly ClipKey[];
  seconds: number;
  elapsed: number;
  /** Avance a partir del que vuelve a la guardia; 1 = se queda al final. */
  recoverFrom: number;
}

const STRIDE = { length: 0.25, lift: 0.055, runLift: 0.17, maxCadence: 2.6, sway: 1.6 };
/** Tras la última acción sigue en guardia un rato. */
const ALERT_SECONDS = 3;
const DEFLECT_SECONDS = 0.36;
const DRAW_SECONDS = 0.34;
const REST_SECONDS = 1.1;
const DEATH_SECONDS = 1.9;
/** Los baches no cuentan como caída. */
const FALL_DELAY = 0.14;
const HARD_LANDING_SECONDS = 0.35;

/** Los gestos comunes parten de la guardia de cada arma. */
function createWeaponClips(weapon: WeaponType) {
  const { guard } = WEAPON_STYLES[weapon];
  return { roll: createRoll(guard), backstep: createBackstep(guard), drink: createDrink(guard) };
}

/** Elige y mezcla las animaciones del jugador según lo que haga, y mueve su capa y su arma. */
export class PlayerAnimator {
  private readonly model: PlayerModel;
  private readonly rig: HumanoidRig;
  private readonly animator: HumanoidAnimator;
  private readonly effects: PlayerEffects;
  /** Gira el cuerpo entero al rodar. */
  private readonly tumble: TransformNode;
  private weapon: WeaponType = "greatsword";
  private clips = createWeaponClips("greatsword");
  private gesture: Gesture | null = null;
  private count = 0;
  private variant = 0;
  private lastAttack = "";
  private restTime = Infinity;
  private airTime = 0;
  private staggerSide: 1 | -1 = 1;
  private hasDropped = false;

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    parent: TransformNode,
    onFootstep: (side: "L" | "R") => void,
    /** Toca el suelo tras `airTime` segundos cayendo. */
    private readonly onLanding: (airTime: number) => void,
    getGround: (x: number, z: number) => number,
  ) {
    this.tumble = new TransformNode("playerTumble", scene);
    this.tumble.parent = parent;
    this.rig = new HumanoidRig("player", scene, this.tumble, { height: GameConfig.player.height, ...PLAYER_PROPORTIONS });
    this.model = createPlayerModel(scene, this.rig);
    const { body, cape, flask, weapons } = this.model;
    for (const mesh of [...body, cape.mesh, ...flask, ...Object.values(weapons).flatMap(({ meshes }) => meshes)]) {
      shadowGenerator.addShadowCaster(mesh, false);
    }
    this.animator = new HumanoidAnimator(this.rig, WEAPON_STYLES.greatsword.calm, STRIDE, onFootstep, getGround);
    this.effects = new PlayerEffects(scene, this.rig, this.model);
    this.equip("greatsword");
  }

  public async prepare(): Promise<void> {
    await this.effects.prepare();
  }

  /** Punta del arma: de ahí sale la magia. */
  public get weaponTip(): Vector3 {
    return this.effects.getWeaponTip();
  }

  public update(dt: number, state: PlayerAnimationState, gait: Gait): void {
    const { combat } = state;
    const { attack, dodge, parry, weapons } = combat;
    if (weapons.active.type !== this.weapon) {
      this.equip(weapons.active.type);
      if (!state.isDead) this.play("draw", this.style.draw, DRAW_SECONDS, 0.4);
    }
    this.updateAir(dt, state);
    this.updateRest(state);
    if (attack.justStarted && attack.current) this.chooseVariant(attack.current.id);
    const isActing = attack.current !== null || dodge.kind !== null || parry.isBusy;
    if (isActing || combat.isStaggered || state.isInCombat) this.restTime = 0;
    else this.restTime += dt;
    if (isActing && this.gesture?.name !== "death") this.gesture = null;

    this.updateStance(gait);
    this.advanceGesture(dt);
    const isPlanted = this.isPlanted(state);
    this.animator.update(dt, this.getMotion(combat), { ...gait, isPlanted });
    this.applyRoll(dodge);
    if (this.hasDropped) this.rig.updateDroppedWeapon(dt);
    this.model.cape.update(dt, gait.forward, gait.sideways);
    const drinking = attack.current?.usesPotion && (attack.phase !== "windup" || attack.phaseProgress > 0.2);
    for (const mesh of this.model.flask) mesh.setEnabled(drinking === true && !(attack.phase === "recovery" && attack.phaseProgress > 0.6));
    this.effects.update(dt, combat, state.isDead, this.restTime < ALERT_SECONDS);
  }

  /** Con el mundo en pausa: postura tranquila para el retrato. */
  public updatePortrait(dt: number): void {
    this.animator.setStance(this.style.calm);
    this.animator.update(dt, { id: "portrait", keys: null, at: 0, recovery: 0 }, { forward: 0, sideways: 0, isPlanted: false });
    this.applyRoll(null);
    this.model.cape.update(dt, 0, 0);
    this.effects.hide();
  }

  public playDeflect(): void {
    this.play("deflect", this.style.deflect, DEFLECT_SECONDS, 0.6);
    this.effects.playParry();
  }

  public playStagger(): void {
    this.staggerSide = this.staggerSide === 1 ? -1 : 1;
    this.play("stagger", createStagger(this.style.guard, this.staggerSide), GameConfig.combat.playerStaggerSeconds, 1);
  }

  public playDeath(): void {
    this.play("death", createDeath(this.style.guard), DEATH_SECONDS, 1);
  }

  /** Se tiñe de rojo un instante al recibir un golpe, y de azul suave mientras se cura. */
  public setHurt(isHurt: boolean): void {
    if (isHurt) this.model.material.aura.set(1, 0.12, 0.1, 0.75);
    else this.model.material.aura.set(0.3, 0.66, 1, this.effects.healing * 0.55);
  }

  public reset(): void {
    this.gesture = null;
    this.hasDropped = false;
    this.airTime = 0;
    this.restTime = Infinity;
    this.rig.holdWeapon();
    this.effects.hide();
    this.animator.setStance(this.stance, this.style.run);
    this.animator.snap(this.stance);
    this.applyRoll(null);
  }

  private get style() {
    return WEAPON_STYLES[this.weapon];
  }

  private get stance() {
    return this.restTime < ALERT_SECONDS ? this.style.guard : this.style.calm;
  }

  /** En guardia se mueve sin bajar el arma y con los brazos quietos; solo la recoge para correr de verdad. */
  private updateStance({ forward, sideways }: Gait): void {
    const { stance, style } = this;
    if (stance === style.calm) {
      this.animator.setStance(stance, style.run);
      return;
    }
    const isSprinting = Math.hypot(forward, sideways) > GameConfig.player.walkSpeed * 1.3;
    const isSteady = !isSprinting || style.guardRun !== undefined;
    this.animator.setStance(stance, isSprinting ? (style.guardRun ?? style.run) : null, isSteady ? 0 : 1);
  }

  private equip(weapon: WeaponType): void {
    this.weapon = weapon;
    this.clips = createWeaponClips(weapon);
    for (const [type, { meshes }] of Object.entries(this.model.weapons)) {
      for (const mesh of meshes) mesh.setEnabled(type === weapon);
    }
    this.effects.setWeapon(weapon);
  }

  private play(name: Gesture["name"], keys: readonly ClipKey[], seconds: number, recoverFrom: number): void {
    this.gesture = { name, id: ++this.count, keys, seconds, elapsed: 0, recoverFrom };
  }

  private advanceGesture(dt: number): void {
    const { gesture } = this;
    if (!gesture) return;
    gesture.elapsed += dt;
    if (gesture.name === "death" && !this.hasDropped && gesture.elapsed >= gesture.seconds * DEATH_DROP_AT) {
      this.hasDropped = true;
      this.rig.dropWeapon();
    }
    const holds = gesture.name === "death" || gesture.name === "rest" || gesture.name === "fall";
    if (!holds && gesture.elapsed >= gesture.seconds) this.gesture = null;
  }

  private updateAir(dt: number, { isGrounded, isDead, combat }: PlayerAnimationState): void {
    if (isGrounded || isDead) {
      if (isGrounded && this.airTime > FALL_DELAY) this.onLanding(this.airTime);
      if (this.gesture?.name === "fall") {
        this.gesture = null;
        if (this.airTime > HARD_LANDING_SECONDS) this.play("land", createLanding(this.stance), 0.4, 0.6);
      }
      this.airTime = 0;
      return;
    }
    this.airTime += dt;
    if (this.airTime > FALL_DELAY && !this.gesture && !combat.isBusy) this.play("fall", createFall(this.stance), 0.25, 1);
  }

  private updateRest({ isResting }: PlayerAnimationState): void {
    const isSitting = this.gesture?.name === "rest";
    if (isResting && !isSitting) this.play("rest", createRest(this.style.calm), REST_SECONDS, 1);
    else if (!isResting && isSitting) this.gesture = null;
  }

  /** El mismo ataque encadenado alterna sus variantes. */
  private chooseVariant(id: string): void {
    const isChained = this.lastAttack === id && this.restTime < GameConfig.combat.comboResetSeconds;
    this.variant = isChained ? this.variant + 1 : 0;
    this.lastAttack = id;
    this.count++;
  }

  private isPlanted({ combat, isDead, isResting, isGrounded }: PlayerAnimationState): boolean {
    const { attack, dodge, isStaggered } = combat;
    if (isDead || isResting || isStaggered || dodge.kind) return true;
    if (!isGrounded && this.airTime > FALL_DELAY) return true;
    if (!attack.current?.lungeDistance && attack.current?.kind !== "ultimate") return false;
    return attack.phase === "active" || (attack.phase === "recovery" && attack.phaseProgress < 0.4);
  }

  private getMotion({ attack, dodge, parry }: PlayerCombat): Motion {
    const { gesture, count } = this;
    if (gesture?.name === "death") return this.getGestureMotion(gesture);
    if (dodge.kind) {
      if (dodge.justStarted) this.count++;
      return { id: `dodge${this.count}`, keys: this.clips[dodge.kind], at: dodge.progress, recovery: 0 };
    }
    const clip = attack.current && this.getAttackClip(attack.current.id);
    if (clip) {
      const { phase, phaseProgress } = attack;
      const at = phaseProgress + (phase === "windup" ? 0 : phase === "active" ? 1 : 2);
      const recovery = phase === "recovery" ? (phaseProgress - clip.recoverFrom) / (1 - clip.recoverFrom) : 0;
      return { id: `attack${count}`, keys: clip.keys, at, recovery: Math.max(0, recovery) };
    }
    if (gesture) return this.getGestureMotion(gesture);
    if (parry.isBusy) {
      return { id: `parry${parry.attempts}`, keys: this.style.parry, at: parry.progress, recovery: 0 };
    }
    return { id: "idle", keys: null, at: 0, recovery: 0 };
  }

  private getGestureMotion({ id, name, keys, seconds, elapsed, recoverFrom }: Gesture): Motion {
    const at = Math.min(1, elapsed / seconds);
    const recovery = recoverFrom < 1 ? Math.max(0, (at - recoverFrom) / (1 - recoverFrom)) : 0;
    return { id: `${name}${id}`, keys, at, recovery };
  }

  private getAttackClip(id: string): StrikeClip | null {
    if (id === DRINK_POTION.id) return this.clips.drink;
    const clips = ATTACK_CLIPS[id];
    return clips ? clips[this.variant % clips.length] : null;
  }

  /** Voltereta: el cuerpo hecho un ovillo gira alrededor de su centro sin hundirse en el suelo. */
  private applyRoll(dodge: DodgeSystem | null): void {
    const { rotation, position } = this.tumble;
    if (dodge?.kind !== "roll") {
      rotation.x = 0;
      position.setAll(0);
      return;
    }
    const { height } = GameConfig.player;
    const t = Math.min(1, Math.max(0, (dodge.progress - 0.04) / 0.8));
    const angle = Math.PI * 2 * t * t * (3 - 2 * t);
    // De pie el centro está en la cintura; encogido, mucho más abajo.
    const tuck = Math.sin(Math.min(1, dodge.progress / 0.34) * Math.PI * 0.5) * Math.min(1, Math.max(0, (1 - dodge.progress) / 0.2));
    const centerY = (0.5 - 0.33 * tuck) * height;
    const centerZ = 0.02 * tuck * height;
    const liftedY = centerY + 0.05 * tuck * height;
    rotation.x = angle;
    position.set(
      0,
      liftedY - centerY * Math.cos(angle) + centerZ * Math.sin(angle),
      centerZ - centerY * Math.sin(angle) - centerZ * Math.cos(angle),
    );
  }
}
