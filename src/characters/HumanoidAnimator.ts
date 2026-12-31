import { Scalar } from "@babylonjs/core";
import { damp } from "@/core/MathUtils";
import type { FootStep, HumanoidRig } from "./HumanoidRig";
import { blendPose, type ClipKey, type Pose, sampleClip } from "./Pose";

/** Lo que está haciendo el personaje en este fotograma. */
export interface Motion {
  /** Cambia cada vez que empieza algo nuevo, para partir de la postura que tuviera. */
  id: string;
  /** null para estar en guardia. */
  keys: readonly ClipKey[] | null;
  /** Instante dentro del clip. */
  at: number;
  /** Cuánto ha vuelto ya a la guardia, de 0 a 1. */
  recovery: number;
}

export interface Gait {
  /** Velocidad respecto al cuerpo, en m/s. */
  forward: number;
  sideways: number;
  /** Los pies siguen el clip, sin dar pasos (saltos, estocadas). */
  isPlanted: boolean;
  /** Giro del cuerpo hacia la derecha, en radianes por segundo; 0 si se omite. */
  turn?: number;
}

export interface Stride {
  /** Lo que se adelanta cada pie como mucho y altura del paso, en fracciones de la altura. */
  length: number;
  lift: number;
  /** Altura del paso al correr; la de andar si se omite. */
  runLift?: number;
  /** Zancadas completas por segundo, como mucho. */
  maxCadence: number;
  /** Grados que se balancea el tronco al andar. */
  sway: number;
}

const FLINCH_RATE = 9;
const GRAVITY = 9.8;
const DEGREES = 180 / Math.PI;
/** Parte de la zancada en que cada pie está apoyado, al andar y al correr. */
const WALK_DUTY = 0.62;
const RUN_DUTY = 0.36;
/** Lo que se levanta el talón al empujar, en fracciones de la altura. */
const HEEL_LIFT = 0.028;
/** Desnivel que salvan los pies, en fracciones de la altura. */
const MAX_UNEVENNESS = 0.16;

/** Mezcla guardia, golpes, pasos y sacudidas y mueve el esqueleto. */
export class HumanoidAnimator {
  private readonly current: Pose;
  private readonly start: Pose;
  private readonly result: Pose;
  private readonly target: Pose;
  private runStance: Pose | null = null;
  /** Cuánto acompañan los brazos a los pasos, de 0 a 1, y a cuánto va. */
  private armSwing = 1;
  private wantedArmSwing = 1;
  private motionId = "";
  private time = 0;
  private flinch = 0;
  /** Zancadas dadas; el pie izquierdo se posa en los enteros y el derecho, a mitad de camino. */
  private cycle = 0;
  /** 0 parado, 1 en marcha. */
  private strength = 0;
  /** 0 andando, 1 corriendo. */
  private running = 0;
  private directionX = 0;
  private directionZ = 1;
  private lastForward = 0;
  private surge = 0;
  private bank = 0;

  constructor(
    private readonly rig: HumanoidRig,
    private stance: Pose,
    private readonly stride: Stride,
    /** Un pie acaba de apoyarse. */
    private readonly onFootstep: (side: "L" | "R") => void,
    /** Altura del suelo bajo un punto del esqueleto respecto a su centro; plano si se omite. */
    private readonly getGround?: (x: number, z: number) => number,
  ) {
    this.current = { ...stance };
    this.start = { ...stance };
    this.result = { ...stance };
    this.target = { ...stance };
    this.rig.apply(stance);
  }

  /**
   * Postura a la que vuelve cuando no hace nada y, si es distinta, la que lleva al correr. Con
   * `armSwing` a 0 los brazos se quedan quietos en ella aunque dé pasos.
   */
  public setStance(stance: Pose, runStance: Pose | null = null, armSwing = 1): void {
    this.stance = stance;
    this.runStance = runStance;
    this.wantedArmSwing = armSwing;
  }

  public update(dt: number, motion: Motion, gait: Gait): void {
    this.time += dt;
    if (motion.id !== this.motionId) {
      this.motionId = motion.id;
      // Las vueltas completas acaban donde empezaron.
      this.current.spin = ((((this.current.spin + 180) % 360) + 360) % 360) - 180;
      Object.assign(this.start, this.current);
    }
    this.updateTarget();
    this.armSwing += (this.wantedArmSwing - this.armSwing) * damp(9, dt);
    if (motion.keys) {
      sampleClip(motion.keys, this.start, motion.at, this.current);
      if (motion.recovery > 0) {
        const end = { ...this.current };
        const t = motion.recovery * motion.recovery * (3 - 2 * motion.recovery);
        blendPose(end, { ...this.target, spin: nearestTurn(end.spin) }, t, this.current);
      }
    } else {
      blendPose({ ...this.current }, this.target, damp(9, dt), this.current);
    }

    this.updateSteps(dt, gait);
    this.updateInertia(dt, gait);
    this.updateGround(dt);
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
  public snap(pose: Pose): void {
    Object.assign(this.current, pose);
    Object.assign(this.start, pose);
    this.motionId = "";
    this.flinch = 0;
    this.strength = 0;
    this.running = 0;
    this.surge = 0;
    this.bank = 0;
    this.lastForward = 0;
    this.rig.heading = 0;
    for (const step of [this.rig.step.left, this.rig.step.right]) {
      step.offset.setAll(0);
      step.pitch = 0;
      step.ground = 0;
    }
    this.rig.apply(pose);
  }

  /** La guardia, que en marcha junta los pies y se inclina para correr. */
  private updateTarget(): void {
    const effort = this.strength * this.running;
    if (this.runStance) blendPose(this.stance, this.runStance, effort, this.target);
    else Object.assign(this.target, this.stance);
    const gather = 1 - this.strength * 0.8;
    this.target.footLZ *= gather;
    this.target.footRZ *= gather;
  }

  /** Respiración, sacudidas y balanceo al andar. */
  private addLife(pose: Pose, isIdle: boolean): void {
    const breath = Math.sin(this.time * 1.9);
    pose.hipY += breath * 0.004;
    pose.gripY += breath * (isIdle ? 0.008 : 0.002);
    pose.offY += breath * 0.006;
    pose.lean += this.surge - this.flinch * 12;
    pose.headPitch -= this.flinch * 16;
    pose.twist += this.flinch * 9;
    pose.hipZ -= this.flinch * 0.02;
    pose.tilt += this.bank;

    const { strength, running, stride, armSwing } = this;
    if (strength < 0.01) return;
    const angle = this.cycle * Math.PI * 2;
    const half = this.getDuty() * Math.PI;
    /** 1 con el pie izquierdo delante; -1 con el derecho. */
    const lead = Math.cos(angle) * strength;
    /** 1 con todo el peso en el pie izquierdo. */
    const weight = Math.cos(angle - half) * strength;
    // Andando, el cuerpo sube al pasar sobre el pie; corriendo, baja al caer sobre él.
    pose.hipY -= Math.cos(2 * (angle - half)) * Scalar.Lerp(-0.006, 0.013, running) * strength;
    pose.hipY -= 0.026 * running * strength;
    pose.hipX -= weight * 0.012 * (1 - running * 0.6);
    pose.twist -= lead * Scalar.Lerp(4, 8, running);
    pose.tilt -= weight * stride.sway;
    pose.offZ -= lead * Scalar.Lerp(0.04, 0.11, running) * armSwing;
    pose.offY += Math.abs(lead) * 0.02 * running * armSwing;
    pose.armYaw -= lead * 9 * (1 - pose.twoHanded) * armSwing;
  }

  private getDuty(): number {
    return Scalar.Lerp(WALK_DUTY, RUN_DUTY, this.running);
  }

  private updateSteps(dt: number, { forward, sideways, isPlanted, turn = 0 }: Gait): void {
    const { stride, rig } = this;
    const { height, thigh, shin } = rig.proportions;
    const leg = (thigh + shin) * height;
    const speed = isPlanted ? 0 : Math.hypot(forward, sideways);
    // Al girar en el sitio también levanta los pies.
    const swivel = isPlanted ? 0 : Math.min(0.5, Math.abs(turn) * 0.15);
    const wanted = Math.min(1, Math.max(speed / (height * 0.5), swivel));
    this.strength += (wanted - this.strength) * damp(12, dt);
    const pace = speed / Math.sqrt(GRAVITY * leg);
    this.running += (Scalar.Clamp((pace - 0.55) / 0.9) - this.running) * damp(7, dt);

    if (speed > 0.15) {
      const t = damp(14, dt);
      this.directionX += (sideways / speed - this.directionX) * t;
      this.directionZ += (forward / speed - this.directionZ) * t;
    }
    this.updateHeading(dt, forward, sideways, speed);

    // Mientras está apoyado, cada pie retrocede justo lo que avanza el cuerpo: así no patina.
    const longest = stride.length * 2 * height * (1 - 0.35 * Math.abs(this.directionX));
    const natural = 0.27 * Math.sqrt(GRAVITY / leg) * (1 + 0.6 * this.running);
    const travel = speed * this.getDuty();
    const cadence = Math.min(stride.maxCadence, Math.max(natural, travel / longest));
    const span = Math.min(longest * 1.3, travel / cadence);
    if (speed > 0.15 || swivel > 0.1) {
      const before = this.cycle;
      this.cycle += cadence * dt;
      this.detectFootfall(before, this.cycle);
    }
    this.placeFoot(rig.step.left, this.cycle, span);
    this.placeFoot(rig.step.right, this.cycle + 0.5, span);
  }

  /** Al andar de lado, la cadera y las piernas acompañan a la dirección de la marcha. */
  private updateHeading(dt: number, forward: number, sideways: number, speed: number): void {
    let wanted = 0;
    if (speed > 0.3) {
      const angle = Math.atan2(sideways, forward) * DEGREES;
      wanted = (Math.abs(angle) > 100 ? angle - Math.sign(angle) * 180 : angle) * 0.5;
    }
    this.rig.heading += (wanted - this.rig.heading) * damp(9, dt);
  }

  private placeFoot(step: FootStep, phase: number, span: number): void {
    const { stride, strength, running } = this;
    const { height } = this.rig.proportions;
    const duty = this.getDuty();
    const t = phase - Math.floor(phase);
    let along: number;
    let lift: number;
    let pitch: number;
    if (t < duty) {
      const u = t / duty;
      // Al final del apoyo empuja con la punta.
      const push = Math.max(0, (u - 0.6) / 0.4) ** 2;
      along = span * (0.5 - u);
      lift = push * HEEL_LIFT;
      pitch = push * 32 - Math.max(0, 1 - u * 7) * 10;
    } else {
      const u = (t - duty) / (1 - duty);
      const slope = (-span * (1 - duty)) / duty;
      const stepLift = Scalar.Lerp(stride.lift, stride.runLift ?? stride.lift, running);
      along = Scalar.Hermite(-span / 2, slope, span / 2, slope, u);
      lift = HEEL_LIFT * (1 - u) ** 3 + stepLift * Math.sin(Math.PI * u ** 0.8);
      pitch = 32 * (1 - u) ** 2 + 60 * running * Math.sin(Math.PI * Math.min(1, u * 1.4)) - 10 * u * u;
    }
    // Al frenar, el pie que quedaba lejos vuelve a su sitio por el aire.
    const settle = (Math.abs(along) / Math.max(0.01, height)) * strength * (1 - strength);
    step.offset.set(
      this.directionX * along * strength,
      (lift * strength + settle * 0.7) * height,
      this.directionZ * along * strength,
    );
    step.pitch = pitch * strength;
  }

  /** Se echa hacia delante al arrancar, hacia atrás al frenar y hacia dentro en las curvas. */
  private updateInertia(dt: number, { forward, isPlanted, turn = 0 }: Gait): void {
    if (dt <= 0) return;
    const acceleration = isPlanted ? 0 : (forward - this.lastForward) / dt;
    this.lastForward = forward;
    this.surge += (Scalar.Clamp(acceleration * 0.35, -9, 9) - this.surge) * damp(7, dt);
    const lean = isPlanted ? 0 : Scalar.Clamp(turn * Math.abs(forward) * 0.5, -11, 11);
    this.bank += (lean - this.bank) * damp(7, dt);
  }

  private updateGround(dt: number): void {
    const { getGround, rig } = this;
    if (!getGround) return;
    const limit = MAX_UNEVENNESS * rig.proportions.height;
    for (const [step, foot] of [[rig.step.left, rig.bones.footL], [rig.step.right, rig.bones.footR]] as const) {
      const height = getGround(foot.position.x, foot.position.z);
      // Más allá es un borde: el pie se queda en el aire.
      const wanted = Math.abs(height) > limit * 1.8 ? 0 : Scalar.Clamp(height, -limit, limit);
      step.ground += (wanted - step.ground) * damp(18, dt);
    }
  }

  private detectFootfall(before: number, after: number): void {
    if (this.strength < 0.3) return;
    if (Math.floor(after) > Math.floor(before)) this.onFootstep("L");
    if (Math.floor(after + 0.5) > Math.floor(before + 0.5)) this.onFootstep("R");
  }
}

const nearestTurn = (degrees: number): number => Math.round(degrees / 360) * 360;
