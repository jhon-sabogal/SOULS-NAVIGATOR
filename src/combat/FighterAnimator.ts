import { Scalar, Scene, TransformNode } from "@babylonjs/core";
import { damp } from "@/core/MathUtils";
import type { AttackRunner } from "./AttackRunner";
import type { AttackAnimation, AttackDefinition } from "./AttackTypes";
import type { DodgeSystem } from "./DodgeSystem";
import type { ParryPhase } from "./ParrySystem";

/** Ángulos en radianes. El arma gira respecto al cuerpo. */
interface Pose {
  /** Arma: positivo baja la punta, negativo la levanta. */
  weaponPitch: number;
  /** Arma: positivo a la derecha, negativo a la izquierda. */
  weaponYaw: number;
  /** Cuerpo: positivo se inclina hacia delante. */
  lean: number;
  /** Cuerpo: positivo gira el torso a la derecha. */
  twist: number;
  /** Arma: metros que se adelanta (o se retrasa, si es negativo). */
  reach: number;
}

const pose = (
  weaponPitch: number,
  weaponYaw: number,
  lean: number,
  twist: number,
  reach = 0,
): Pose => ({
  weaponPitch,
  weaponYaw,
  lean,
  twist,
  reach,
});

const REST = pose(0.9, 0.7, 0, 0);
const PARRY_GUARD = pose(-0.5, -0.9, -0.06, 0.25);
const PARRY_DEFLECT = pose(-0.9, 1.1, 0.12, -0.4);
const PARRY_MISSED = pose(1.1, -0.5, 0.16, 0.15);
const STAGGER = pose(1.1, 1.3, -0.35, 0.35);
const BACKSTEP = pose(0.7, 0.4, 0.22, 0);
const SWINGS: Record<AttackAnimation, { from: Pose; to: Pose }> = {
  slash: { from: pose(0, 1.45, -0.06, 0.5), to: pose(0.15, -0.95, 0.16, -0.45) },
  overhead: { from: pose(-2.2, 0, -0.22, 0), to: pose(0.6, 0, 0.34, 0) },
  thrust: { from: pose(0, 0.15, -0.08, 0.55, -0.55), to: pose(0, 0.1, 0.26, -0.3, 0.6) },
  drink: { from: pose(1.2, 1.2, -0.3, 0.1), to: pose(1.2, 1.2, -0.38, 0.1) },
  cast: { from: pose(-1.5, 0.3, -0.12, 0.2), to: pose(-0.05, 0, 0.14, -0.1, 0.25) },
};

const DEFLECT_SECONDS = 0.22;
const FLINCH_LEAN = 0.22;
/** Cuánto se encoge el cuerpo a mitad de la voltereta. */
const ROLL_TUCK = 0.35;

export interface FighterAnimationState {
  attack: AttackRunner;
  parryPhase: ParryPhase | null;
  isStaggered: boolean;
  /** null si el personaje no puede esquivar. */
  dodge: DodgeSystem | null;
}

/**
 * Animación provisional por código del cuerpo y del arma, compartida por jugador y enemigos.
 * Se sustituirá por animaciones de Blender; la lógica de combate no depende de ella.
 */
export class FighterAnimator {
  /** Nodo con origen en los pies del que cuelgan las mallas del cuerpo. */
  public readonly root: TransformNode;
  /** Nodo del que cuelga el modelo del arma, con el filo hacia +Z. */
  public readonly weaponMount: TransformNode;
  private readonly current: Pose = { ...REST };
  private deflectTime = 0;
  private flinch = 0;

  constructor(
    name: string,
    scene: Scene,
    parent: TransformNode,
    private readonly options: {
      feetY: number;
      bodyHeight: number;
      bodyRadius: number;
      weaponHeight: number;
    },
  ) {
    this.root = new TransformNode(`${name}Pose`, scene);
    this.root.parent = parent;
    this.root.position.y = options.feetY;

    this.weaponMount = new TransformNode(`${name}WeaponPivot`, scene);
    this.weaponMount.parent = this.root;
    this.weaponMount.position.y = options.weaponHeight;

    this.applyPose();
  }

  public update(dt: number, state: FighterAnimationState): void {
    this.deflectTime = Math.max(0, this.deflectTime - dt);
    this.flinch *= 1 - damp(12, dt);

    const dodge = state.dodge?.kind ?? null;
    if (dodge) this.approach(dodge === "roll" ? REST : BACKSTEP, damp(25, dt));
    else if (state.attack.current) this.animateAttack(dt, state.attack);
    else if (state.isStaggered) this.approach(STAGGER, damp(18, dt));
    else if (this.deflectTime > 0) this.approach(PARRY_DEFLECT, damp(40, dt));
    else if (state.parryPhase === "window") this.approach(PARRY_GUARD, damp(45, dt));
    else if (state.parryPhase === "recovery") this.approach(PARRY_MISSED, damp(16, dt));
    else this.approach(REST, damp(12, dt));

    this.applyPose();
    if (state.dodge && dodge === "roll") this.applyRoll(state.dodge.progress);
  }

  /** Desvío del arma rival tras un parry exitoso. */
  public playDeflect(): void {
    this.deflectTime = DEFLECT_SECONDS;
  }

  /** Sacudida breve al recibir un golpe, sin interrumpir la animación en curso. */
  public playFlinch(): void {
    this.flinch = FLINCH_LEAN;
  }

  public reset(): void {
    Object.assign(this.current, REST);
    this.deflectTime = 0;
    this.flinch = 0;
    this.applyPose();
  }

  private animateAttack(dt: number, attack: AttackRunner): void {
    const definition = attack.current;
    if (!definition) return;
    const swing = SWINGS[this.getAnimation(definition)];
    const t = attack.phaseProgress;
    switch (attack.phase) {
      case "windup":
        // Parte de la postura en que esté y llega arriba antes de golpear: la preparación se lee bien.
        this.approach(swing.from, damp(5 / definition.windupSeconds, dt));
        break;
      case "active":
        this.animateSwing(swing, t, definition.hitCount ?? 1);
        break;
      default:
        this.blend(swing.to, REST, t * t);
    }
  }

  private animateSwing(swing: { from: Pose; to: Pose }, progress: number, hitCount: number): void {
    if (hitCount === 1) {
      // Acelera al salir y frena al final, para que el tajo tenga peso.
      this.blend(swing.from, swing.to, Math.min(1, progress * progress * (3 - 2 * progress)));
      return;
    }
    // Ráfaga: va y vuelve en cada golpe.
    const hitProgress = (progress * hitCount) % 1;
    this.blend(swing.from, swing.to, Math.sin(hitProgress * Math.PI));
  }

  private getAnimation({ animation, kind }: AttackDefinition): AttackAnimation {
    return animation ?? (kind === "light" ? "slash" : "overhead");
  }

  private approach(target: Pose, t: number): void {
    this.blend({ ...this.current }, target, t);
  }

  private blend(from: Pose, to: Pose, t: number): void {
    this.current.weaponPitch = Scalar.Lerp(from.weaponPitch, to.weaponPitch, t);
    this.current.weaponYaw = Scalar.Lerp(from.weaponYaw, to.weaponYaw, t);
    this.current.lean = Scalar.Lerp(from.lean, to.lean, t);
    this.current.twist = Scalar.Lerp(from.twist, to.twist, t);
    this.current.reach = Scalar.Lerp(from.reach, to.reach, t);
  }

  private applyPose(): void {
    const { weaponPitch, weaponYaw, lean, twist, reach } = this.current;
    this.weaponMount.rotation.set(weaponPitch, weaponYaw, 0);
    this.weaponMount.position.z = reach;
    this.root.rotation.set(lean - this.flinch, twist, 0);
    this.root.position.set(0, this.options.feetY, 0);
    this.root.scaling.y = 1;
  }

  /** Voltereta completa alrededor del centro del cuerpo, encogido y sin hundirse en el suelo. */
  private applyRoll(progress: number): void {
    const { feetY, bodyHeight, bodyRadius } = this.options;
    const angle = progress * Math.PI * 2;
    const stretch = 1 - ROLL_TUCK * Math.sin(progress * Math.PI);
    const halfHeight = (bodyHeight / 2) * stretch;
    const centerY = Math.max(0, halfHeight - bodyRadius) * Math.abs(Math.cos(angle)) + bodyRadius;

    this.root.rotation.set(angle, 0, 0);
    this.root.scaling.y = stretch;
    // El nodo tiene su origen en los pies: se desplaza para que el giro sea sobre el centro.
    this.root.position.set(
      0,
      feetY + centerY - Math.cos(angle) * halfHeight,
      -Math.sin(angle) * halfHeight,
    );
  }
}
