import { damp } from "@/core/MathUtils";
import { blendPose, type ClipKey, type KnightPose, sampleClip } from "./KnightPose";
import type { KnightRig } from "./KnightRig";

/** Lo que está haciendo el caballero en este fotograma. */
export interface KnightMotion {
  /** Cambia cada vez que empieza algo nuevo, para partir de la postura que tuviera. */
  id: string;
  /** null para estar en guardia. */
  keys: readonly ClipKey[] | null;
  /** Instante dentro del clip. */
  at: number;
  /** Cuánto ha vuelto ya a la guardia, de 0 a 1. */
  recovery: number;
}

export interface KnightGait {
  /** Velocidad respecto al cuerpo, en m/s. */
  forward: number;
  sideways: number;
  /** Los pies siguen el clip, sin dar pasos (saltos, estocadas). */
  isPlanted: boolean;
}

/** Mitad del recorrido de cada pie y altura del paso, en fracciones de la altura. */
interface Stride {
  length: number;
  lift: number;
  /** Zancadas completas por segundo, como mucho. */
  maxCadence: number;
}

const FLINCH_RATE = 9;

/** Mezcla guardia, golpes, pasos y sacudidas y mueve el esqueleto. */
export class KnightAnimator {
  private readonly current: KnightPose;
  private readonly start: KnightPose;
  private readonly result: KnightPose;
  private motionId = "";
  private time = 0;
  private flinch = 0;
  private stridePhase = 0;
  private strideStrength = 0;

  constructor(
    private readonly rig: KnightRig,
    private stance: KnightPose,
    private readonly stride: Stride,
    /** Un pie acaba de apoyarse. */
    private readonly onFootstep: (side: "L" | "R") => void,
  ) {
    this.current = { ...stance };
    this.start = { ...stance };
    this.result = { ...stance };
    this.rig.apply(stance);
  }

  /** Postura a la que vuelve cuando no hace nada. */
  public setStance(stance: KnightPose): void {
    this.stance = stance;
  }

  public update(dt: number, motion: KnightMotion, gait: KnightGait): void {
    this.time += dt;
    if (motion.id !== this.motionId) {
      this.motionId = motion.id;
      // Las vueltas completas acaban donde empezaron.
      this.current.spin = ((((this.current.spin + 180) % 360) + 360) % 360) - 180;
      Object.assign(this.start, this.current);
    }
    if (motion.keys) {
      sampleClip(motion.keys, this.start, motion.at, this.current);
      if (motion.recovery > 0) {
        const end = { ...this.current };
        const t = motion.recovery * motion.recovery * (3 - 2 * motion.recovery);
        blendPose(end, { ...this.stance, spin: nearestTurn(end.spin) }, t, this.current);
      }
    } else {
      blendPose({ ...this.current }, this.stance, damp(8, dt), this.current);
    }

    this.updateSteps(dt, gait);
    this.flinch *= 1 - damp(FLINCH_RATE, dt);
    Object.assign(this.result, this.current);
    this.addLife(this.result, motion.keys === null);
    this.rig.apply(this.result);
  }

  /** Sacudida al recibir un golpe, sin interrumpir lo que haga. */
  public playFlinch(strength: number): void {
    this.flinch = strength;
  }

  /** Coloca una postura al instante. */
  public snap(pose: KnightPose): void {
    Object.assign(this.current, pose);
    Object.assign(this.start, pose);
    this.motionId = "";
    this.flinch = 0;
    this.strideStrength = 0;
    this.rig.step.left.setAll(0);
    this.rig.step.right.setAll(0);
    this.rig.apply(pose);
  }

  /** Respiración, sacudidas y balanceo al andar. */
  private addLife(pose: KnightPose, isIdle: boolean): void {
    const breath = Math.sin(this.time * 1.9);
    pose.hipY += breath * 0.004;
    pose.gripY += breath * (isIdle ? 0.008 : 0.002);
    pose.offY += breath * 0.006;
    pose.lean -= this.flinch * 12;
    pose.headPitch -= this.flinch * 16;
    pose.twist += this.flinch * 9;
    pose.hipZ -= this.flinch * 0.02;
    const sway = Math.sin(this.stridePhase) * this.strideStrength;
    pose.twist += sway * 5;
    pose.tilt += sway * 2.5;
    pose.hipY -= Math.abs(sway) * this.stride.lift * 0.35;
  }

  private updateSteps(dt: number, { forward, sideways, isPlanted }: KnightGait): void {
    const { height } = this.rig.proportions;
    const speed = isPlanted ? 0 : Math.hypot(forward, sideways);
    const wanted = Math.min(1, speed / (height * 0.5));
    this.strideStrength += (wanted - this.strideStrength) * damp(12, dt);
    const reach = this.stride.length * height * this.strideStrength;
    if (speed > 0.15) {
      // El pie apoyado retrocede a la velocidad a la que avanza el cuerpo.
      const cadence = Math.min(this.stride.maxCadence, speed / Math.max(0.05, reach * 4));
      const before = this.stridePhase;
      this.stridePhase += cadence * Math.PI * 2 * dt;
      this.detectFootfall(before, this.stridePhase);
    }
    const scale = speed > 0.01 ? 1 / speed : 0;
    this.placeFoot(this.rig.step.left, this.stridePhase, reach, forward * scale, sideways * scale);
    this.placeFoot(this.rig.step.right, this.stridePhase + Math.PI, reach, forward * scale, sideways * scale);
  }

  private placeFoot(target: { set(x: number, y: number, z: number): void }, phase: number, reach: number, forward: number, sideways: number): void {
    const swing = -Math.cos(phase) * reach;
    const lift = Math.max(0, Math.sin(phase)) * this.stride.lift * this.rig.proportions.height * this.strideStrength;
    target.set(sideways * swing, lift, forward * swing);
  }

  /** El pie izquierdo se posa al pasar por media vuelta y el derecho, al completarla. */
  private detectFootfall(before: number, after: number): void {
    if (this.strideStrength < 0.3) return;
    const from = Math.floor(before / Math.PI);
    const to = Math.floor(after / Math.PI);
    if (to > from) this.onFootstep(to % 2 === 1 ? "L" : "R");
  }
}

const nearestTurn = (degrees: number): number => Math.round(degrees / 360) * 360;
