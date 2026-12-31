import { Color3, type Scene, type ShadowGenerator, TransformNode, Vector3 } from "@babylonjs/core";
import { CombatLight, PARRYABLE, STUNNED, UNPARRYABLE, VULNERABLE } from "@/characters/CombatLight";
import type { Footing } from "@/characters/Footing";
import { type Gait, HumanoidAnimator, type Motion } from "@/characters/HumanoidAnimator";
import { HumanoidRig } from "@/characters/HumanoidRig";
import type { ClipKey, Pose } from "@/characters/Pose";
import type { TrailSource } from "@/characters/WeaponTrail";
import type { AttackRunner } from "@/combat/AttackRunner";
import { GameConfig } from "@/core/GameConfig";
import { damp } from "@/core/MathUtils";
import type { EnemyState } from "./EnemyAI";
import type { EnemyType } from "./EnemyCatalog";
import { ENEMY_MOVES, type EnemyMoves, type EnemyStrike } from "./EnemyClips";
import { ENEMY_LOOKS, type EnemyLook, type EnemyModel, type EnemyModelFactory } from "./EnemyModels";

export interface EnemyVisualState {
  state: EnemyState;
  attack: AttackRunner;
  /** Segundos que le quedan vulnerable y aturdido. */
  vulnerableTime: number;
  stunTime: number;
  /** Lo que le queda de tambaleo tras perder el equilibrio. */
  recoilTime: number;
  /** De 0 a 1 mientras salta para apartarse; null si no lo hace. */
  hopProgress: number | null;
  /** Segundos desde que murió. */
  deathTime: number;
  isBurning: boolean;
  isHit: boolean;
  /** Agazapado en una emboscada. */
  isHiding: boolean;
}

/** Cuánto se tiñe el cuerpo mientras ataca, de 0 a 1. */
const ATTACK_LIGHT = 0.5;
const NOTICE_SECONDS = 0.7;
const STUN_FALL_SECONDS = 0.35;
/** El orbe del báculo queda un poco antes de la punta. */
const TIP = 0.78;
/** Parte del tambaleo tras la que ya puede volver a la guardia. */
const RECOIL_KEYS = [0.2, 0.55] as const;
/** Tramo de las garras que deja estela, en fracciones de la altura. */
const CLAW = { from: 0.17, to: 0.34 };

/** Cuerpo de un enemigo: esqueleto, modelo, animaciones y los colores que avisan de su estado. */
export class EnemyVisual {
  public readonly rig: HumanoidRig;
  private readonly look: EnemyLook;
  private readonly moves: EnemyMoves;
  private readonly model: EnemyModel;
  /** Apoyado en el suelo o flotando, según el arquetipo. */
  private readonly base: TransformNode;
  private readonly animator: HumanoidAnimator;
  private readonly stance: Pose;
  /** Ojos y vetas. */
  private readonly lightColor = new Color3();
  private readonly combatLight: CombatLight;
  private readonly trails: Record<NonNullable<EnemyStrike["trail"]>, readonly TrailSource[]>;
  private time: number;
  private motionCount = 0;
  private noticeTime = NOTICE_SECONDS;
  private hasDropped = false;
  private wasIncapacitated = false;
  private wasHopping = false;
  private readonly recoil: readonly ClipKey[];

  constructor(
    id: string,
    type: EnemyType,
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    models: EnemyModelFactory,
    /** Centro del cuerpo; el modelo cuelga de él. */
    parent: TransformNode,
    bodyHeight: number,
    footing: Footing,
    /** De 0 a 1, distinto en cada uno: para que no se muevan ni midan todos igual. */
    variation: number,
    onFootstep: (side: "L" | "R") => void,
  ) {
    this.look = ENEMY_LOOKS[type];
    this.moves = ENEMY_MOVES[type];
    this.time = variation * 20;
    this.base = new TransformNode(`${id}Base`, scene);
    this.base.parent = parent;
    this.base.position.y = -bodyHeight / 2;
    this.base.scaling.setAll(0.95 + variation * 0.1);
    this.rig = new HumanoidRig(id, scene, this.base, this.look.proportions);
    this.model = models.create(type, id, this.rig);
    this.combatLight = new CombatLight(this.model.material.aura, ATTACK_LIGHT);
    shadowGenerator.addShadowCaster(this.model.meshes.armor, false);
    this.stance = { ...this.moves.calm };
    // El mismo gesto que tras un parry, pero se rehace enseguida.
    const [hit, bend] = this.moves.vulnerable;
    this.recoil = [
      { ...hit, at: RECOIL_KEYS[0] },
      { ...bend, at: RECOIL_KEYS[1] },
      { at: 1, ease: "smooth", pose: this.moves.guard },
    ];
    const canStand = this.look.hover === 0;
    this.animator = new HumanoidAnimator(
      this.rig, this.moves.calm, this.moves.stride, onFootstep, canStand ? footing.getGround : undefined,
    );

    const { bones } = this.rig;
    const { height } = this.look.proportions;
    const claw = (node: TransformNode): TrailSource => ({
      node, from: CLAW.from * height, to: CLAW.to * height, axis: Vector3.DownReadOnly,
    });
    const [right, left] = [claw(bones.forearmR), claw(bones.forearmL)];
    this.trails = {
      weapon: [{ node: bones.weapon, from: 0.12 * height, to: 0.62 * height }],
      rightClaw: [right],
      leftClaw: [left],
      claws: [right, left],
    };
  }

  public get weaponTip(): Vector3 {
    const { weapon } = this.rig.bones;
    const [{ to }] = this.trails.weapon;
    return Vector3.TransformCoordinates(new Vector3(0, 0, to * TIP), weapon.computeWorldMatrix(true));
  }

  /** Cómo se mueve el ataque en curso, si hay alguno. */
  public getStrike(attack: AttackRunner): EnemyStrike | null {
    return attack.current ? (this.moves.strikes[attack.current.id] ?? null) : null;
  }

  public getTrailSources(strike: EnemyStrike): readonly TrailSource[] {
    return strike.trail ? this.trails[strike.trail] : [];
  }

  public update(dt: number, state: EnemyVisualState, gait: Gait): void {
    this.time += dt;
    this.noticeTime += dt;
    const isIncapacitated = state.vulnerableTime > 0 || state.stunTime > 0 || state.recoilTime > 0;
    const isHopping = state.hopProgress !== null;
    const hasChanged = isIncapacitated !== this.wasIncapacitated || isHopping !== this.wasHopping;
    if (state.attack.justStarted || hasChanged) this.motionCount++;
    this.wasIncapacitated = isIncapacitated;
    this.wasHopping = isHopping;

    this.updateStance(state, gait);
    // Mientras prepara el golpe entra dando pasos; al descargarlo, los pies siguen el clip.
    const isLunging = Boolean(state.attack.current?.lungeDistance) && state.attack.phase !== "windup";
    const isPlanted = this.look.hover > 0 || isLunging || isHopping || isIncapacitated || state.state === "dead";
    this.animator.update(dt, this.getMotion(state), { ...gait, isPlanted });
    this.updateFall(dt, state);
    this.updateColors(dt, state);
    // Aunque no esté en pantalla, su sombra puede verse.
    this.model.meshes.armor.skeleton?.prepare(true);
  }

  public playFlinch(): void {
    this.animator.playFlinch(this.look.proportions.height > 3 ? 0.5 : 1);
  }

  /** Acaba de descubrir al jugador. */
  public playNotice(): void {
    this.noticeTime = 0;
    this.motionCount++;
  }

  public reset(isHiding: boolean): void {
    this.hasDropped = false;
    this.wasIncapacitated = false;
    this.wasHopping = false;
    this.noticeTime = NOTICE_SECONDS;
    this.rig.holdWeapon();
    Object.assign(this.stance, isHiding ? this.moves.hidden : this.moves.calm);
    this.animator.setStance(this.stance);
    this.animator.snap(this.stance);
    this.rig.root.position.y = this.look.hover;
    this.combatLight.clear();
    this.lightColor.copyFrom(this.look.lightGlow);
    this.model.material.emissiveColor.copyFrom(this.look.bodyGlow);
    this.model.energy.emissiveColor.copyFrom(this.lightColor);
  }

  /** En su puesto mira a su alrededor; en combate se pone en guardia o corre. */
  private updateStance({ state, isHiding }: EnemyVisualState, { forward }: Gait): void {
    const { calm, guard, hidden, chase } = this.moves;
    if (state === "idle") {
      Object.assign(this.stance, isHiding ? hidden : calm);
      if (!isHiding) this.stance.headYaw += Math.sin(this.time * 0.55) * Math.sin(this.time * 0.23 + 1) * 34;
      this.animator.setStance(this.stance);
      return;
    }
    // Flotando no hay pasos que marquen la carrera, así que se decide por la velocidad.
    if (this.look.hover > 0) this.animator.setStance(forward > 1.2 ? chase : guard);
    else this.animator.setStance(guard, chase);
  }

  private getMotion(visualState: EnemyVisualState): Motion {
    const { state, attack, vulnerableTime, stunTime, recoilTime, hopProgress, deathTime } = visualState;
    const { moves, motionCount } = this;
    if (state === "dead") {
      return { id: "death", keys: moves.death, at: Math.min(1, deathTime / GameConfig.enemy.deathFallSeconds), recovery: 0 };
    }
    if (vulnerableTime > 0) {
      const at = 1 - vulnerableTime / GameConfig.combat.vulnerableSeconds;
      return { id: `vulnerable${motionCount}`, keys: moves.vulnerable, at, recovery: 0 };
    }
    if (stunTime > 0) {
      const at = Math.min(1, stunTime / STUN_FALL_SECONDS);
      return { id: `stunned${motionCount}`, keys: moves.stunned, at: 1, recovery: 1 - at };
    }
    if (recoilTime > 0) {
      const at = 1 - recoilTime / GameConfig.enemy.recoilSeconds;
      return { id: `recoil${motionCount}`, keys: this.recoil, at, recovery: 0 };
    }
    if (hopProgress !== null) return { id: `hop${motionCount}`, keys: moves.hop, at: hopProgress, recovery: 0 };
    const strike = this.getStrike(attack);
    if (strike) {
      const { phase, phaseProgress } = attack;
      const at = phaseProgress + (phase === "windup" ? 0 : phase === "active" ? 1 : 2);
      const recovery = phase === "recovery" ? (phaseProgress - strike.recoverFrom) / (1 - strike.recoverFrom) : 0;
      return { id: `strike${motionCount}`, keys: strike.keys, at, recovery: Math.max(0, recovery) };
    }
    if (this.noticeTime < NOTICE_SECONDS) {
      const at = this.noticeTime / NOTICE_SECONDS;
      return { id: `notice${motionCount}`, keys: moves.notice, at, recovery: Math.max(0, (at - 0.7) / 0.3) };
    }
    return { id: "idle", keys: null, at: 0, recovery: 0 };
  }

  /** Al morir suelta el arma y, tras un momento en el suelo, la isla lo reclama. */
  private updateFall(dt: number, { state, deathTime }: EnemyVisualState): void {
    const { hover, proportions } = this.look;
    const { root } = this.rig;
    if (state !== "dead") {
      root.position.y = hover > 0 ? hover + Math.sin(this.time * 1.8) * 0.09 : 0;
      return;
    }
    const { deathFallSeconds, corpseSeconds, vanishSeconds } = GameConfig.enemy;
    if (!this.hasDropped && deathTime >= deathFallSeconds * this.moves.dropAt) {
      this.hasDropped = true;
      this.rig.dropWeapon();
    }
    if (this.hasDropped) this.rig.updateDroppedWeapon(dt);
    const fall = Math.min(1, deathTime / deathFallSeconds);
    const vanish = Math.max(0, (deathTime - corpseSeconds + vanishSeconds) / vanishSeconds);
    root.position.y = hover * (1 - fall * fall) - vanish * vanish * proportions.height * 0.3;
  }

  private updateColors(dt: number, { state, attack, vulnerableTime, stunTime, isBurning, isHit, deathTime }: EnemyVisualState): void {
    const { bodyGlow, lightGlow } = this.look;
    const { material, energy } = this.model;
    const isDead = state === "dead";
    const isVulnerable = vulnerableTime > 0;
    const isStunned = stunTime > 0;
    this.combatLight.update(dt, {
      attack: isDead ? null : attack,
      isVulnerable: isVulnerable && !isDead,
      isStunned: isStunned && !isDead,
      isBurning,
      isHit,
    });

    let light = lightGlow;
    let rate = 14;
    if (isDead) {
      // Los ojos se apagan a tirones.
      const life = Math.max(0, 1 - deathTime / (GameConfig.enemy.deathFallSeconds * 1.2));
      light = lightGlow.scale(life * (0.6 + 0.4 * Math.sin(deathTime * 34)));
      bodyGlow.scaleToRef(life, material.emissiveColor);
    } else if (isVulnerable) light = VULNERABLE;
    else if (isStunned) light = STUNNED;
    else if (attack.current && attack.phase !== "recovery") {
      const charge = attack.phase === "windup" ? attack.phaseProgress : 1;
      light = Color3.Lerp(lightGlow, attack.current.isParryable ? PARRYABLE : UNPARRYABLE, Math.min(1, charge * 2));
      rate = 40;
    }
    Color3.LerpToRef(this.lightColor, light, damp(rate, dt), this.lightColor);
    energy.emissiveColor.copyFrom(this.lightColor);
  }
}
