import { Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import type { KnightPose } from "./KnightPose";

/** Medidas del cuerpo en fracciones de la altura. */
export interface KnightProportions {
  height: number;
  hipHeight: number;
  hipWidth: number;
  thigh: number;
  shin: number;
  /** Altura del tobillo sobre el suelo. */
  ankle: number;
  /** De la cadera a la cintura, donde gira el torso. */
  waist: number;
  /** Hombros y cuello, respecto a la cintura. */
  shoulderHeight: number;
  shoulderWidth: number;
  upperArm: number;
  forearm: number;
  neckHeight: number;
  neckForward: number;
  /** Separación de las manos en la empuñadura. */
  gripSpacing: number;
}

export const BONES = [
  "pelvis", "torso", "head", "upperArmL", "upperArmR", "forearmL", "forearmR",
  "thighL", "thighR", "shinL", "shinR", "footL", "footR", "sword",
] as const;

export type Bone = (typeof BONES)[number];

const RADIANS = Math.PI / 180;
const SWORD_GRAVITY = 11;

/**
 * Esqueleto de un caballero. Las posturas dicen dónde van las manos, los pies y la hoja, y los codos
 * y rodillas se calculan solos. Los huesos cuelgan todos de `root`, que tiene su origen en los pies:
 * brazos y piernas se extienden hacia -Y y la hoja, hacia +Z.
 */
export class KnightRig {
  public readonly root: TransformNode;
  public readonly bones: Record<Bone, TransformNode>;
  /** Dónde pisan los pies respecto a la postura, para andar; lo rellena el animador. */
  public readonly step = { left: new Vector3(), right: new Vector3() };

  /** La espada va en la mano; al morir la suelta y sigue su propio camino. */
  private isSwordHeld = true;
  private swordFallSpeed = 0;

  constructor(
    name: string,
    scene: Scene,
    parent: TransformNode,
    public readonly proportions: KnightProportions,
  ) {
    this.root = new TransformNode(`${name}Rig`, scene);
    this.root.parent = parent;
    const createBone = (bone: Bone): TransformNode => {
      const node = new TransformNode(`${name}_${bone}`, scene);
      node.parent = this.root;
      node.rotationQuaternion = new Quaternion();
      return node;
    };
    this.bones = Object.fromEntries(BONES.map((bone) => [bone, createBone(bone)])) as Record<Bone, TransformNode>;
  }

  public apply(pose: KnightPose): void {
    const { bones, proportions: size } = this;
    const { height } = size;
    this.root.rotation.y = pose.spin * RADIANS;

    const hips = new Vector3(pose.hipX, size.hipHeight + pose.hipY, pose.hipZ).scaleInPlace(height);
    const { pelvis, torso, head } = bones;
    pelvis.position.copyFrom(hips);
    setRotation(pelvis, pose.twist * 0.35, pose.lean * 0.3, pose.tilt * 0.4);
    pelvis.position.addToRef(rotate(pelvis, 0, size.waist * height, 0), torso.position);
    setRotation(torso, pose.twist, pose.lean, pose.tilt);
    torso.position.addToRef(
      rotate(torso, 0, size.neckHeight * height, size.neckForward * height),
      head.position,
    );
    setRotation(head, pose.twist * 0.35 + pose.headYaw, pose.lean * 0.45 + pose.headPitch, pose.tilt * 0.3);

    this.placeLeg("L", -1, new Vector3(pose.footLX, pose.footLY, pose.footLZ), this.step.left);
    this.placeLeg("R", 1, new Vector3(pose.footRX, pose.footRY, pose.footRZ), this.step.right);
    this.placeArms(pose, hips);
  }

  public holdSword(): void {
    this.isSwordHeld = true;
  }

  public dropSword(): void {
    this.isSwordHeld = false;
    this.swordFallSpeed = 0;
  }

  /** Cae girando hasta quedar tumbada. */
  public updateDroppedSword(dt: number): void {
    const { sword } = this.bones;
    if (!sword.rotationQuaternion) return;
    this.swordFallSpeed += SWORD_GRAVITY * dt;
    const floor = this.proportions.height * 0.015;
    sword.position.y = Math.max(floor, sword.position.y - this.swordFallSpeed * dt);
    const { x: pitch, y: yaw } = sword.rotationQuaternion.toEulerAngles();
    const lying = Quaternion.RotationYawPitchRoll(yaw, 0, Math.PI / 2);
    Quaternion.SlerpToRef(sword.rotationQuaternion, lying, Math.min(1, dt * (Math.abs(pitch) > 0.01 ? 7 : 20)), sword.rotationQuaternion);
  }

  /** La deja clavada en el suelo; `length` es la distancia de la empuñadura a la punta. */
  public plantSword(length: number): void {
    this.isSwordHeld = false;
    this.root.rotation.y = 0;
    this.bones.sword.position.set(0, length * 0.82, 0);
    setRotation(this.bones.sword, 0, 86, 0);
  }

  private placeLeg(side: "L" | "R", sign: number, foot: Vector3, step: Vector3): void {
    const { bones, proportions: size } = this;
    const { height } = size;
    const thigh = bones[`thigh${side}`];
    const shin = bones[`shin${side}`];
    const ankle = bones[`foot${side}`];
    bones.pelvis.position.addToRef(rotate(bones.pelvis, sign * size.hipWidth * height, 0, 0), thigh.position);
    const target = foot.scaleInPlace(height).addInPlace(step);
    const lift = Math.max(0, target.y);
    target.y = size.ankle * height + lift;
    const { joint, end } = solveJoint(thigh.position, target, size.thigh * height, size.shin * height, new Vector3(sign * 0.25, 0.1, 1));
    const front = new Vector3(sign * 0.2, 0, 1);
    alignBone(thigh, joint, front);
    shin.position.copyFrom(joint);
    alignBone(shin, end, front);
    ankle.position.copyFrom(end);
    // Al levantar el pie, la punta cuelga un poco.
    setRotation(ankle, sign * 14, Math.min(40, (lift / height) * 260), 0);
  }

  private placeArms(pose: KnightPose, hips: Vector3): void {
    const { bones, proportions: size } = this;
    const { height } = size;
    const { sword, torso } = bones;
    const angle = pose.armYaw * RADIANS;
    const grip = new Vector3(
      hips.x + Math.sin(angle) * pose.reach * height,
      pose.gripY * height,
      hips.z + Math.cos(angle) * pose.reach * height,
    );
    const hand = this.placeArm("R", 1, grip);
    const free = torso.position.add(rotate(torso, pose.offX * height, pose.offY * height, pose.offZ * height));
    if (!this.isSwordHeld) {
      this.placeArm("L", -1, free);
      return;
    }
    // La espada va donde llega la mano de verdad.
    sword.position.copyFrom(hand);
    setRotation(sword, pose.bladeYaw, pose.bladePitch, pose.bladeRoll);
    const held = sword.position.add(rotate(sword, 0, 0, -size.gripSpacing * height));
    this.placeArm("L", -1, Vector3.Lerp(free, held, pose.twoHanded));
  }

  /** Devuelve dónde queda la mano. */
  private placeArm(side: "L" | "R", sign: number, target: Vector3): Vector3 {
    const { bones, proportions: size } = this;
    const { height } = size;
    const upper = bones[`upperArm${side}`];
    const forearm = bones[`forearm${side}`];
    const { torso } = bones;
    torso.position.addToRef(rotate(torso, sign * size.shoulderWidth * height, size.shoulderHeight * height, 0), upper.position);
    // Los codos apuntan hacia fuera, abajo y atrás.
    const pole = rotate(torso, sign * 0.8, -0.75, -0.55);
    const { joint, end } = solveJoint(upper.position, target, size.upperArm * height, size.forearm * height, pole);
    const front = pole.scale(-1);
    alignBone(upper, joint, front);
    forearm.position.copyFrom(joint);
    alignBone(forearm, end, front);
    return end;
  }
}

function setRotation(node: TransformNode, yaw: number, pitch: number, roll: number): void {
  if (!node.rotationQuaternion) return;
  // Ladearse a la derecha es girar en sentido negativo alrededor de +Z.
  Quaternion.RotationYawPitchRollToRef(yaw * RADIANS, pitch * RADIANS, -roll * RADIANS, node.rotationQuaternion);
}

/** Vector local de un hueso, en el espacio del esqueleto. */
function rotate(node: TransformNode, x: number, y: number, z: number): Vector3 {
  const vector = new Vector3(x, y, z);
  return node.rotationQuaternion ? vector.applyRotationQuaternionInPlace(node.rotationQuaternion) : vector;
}

/** Codo o rodilla de una cadena de dos huesos; si el objetivo queda lejos, la estira hacia él. */
function solveJoint(
  start: Vector3,
  target: Vector3,
  first: number,
  second: number,
  pole: Vector3,
): { joint: Vector3; end: Vector3 } {
  const direction = target.subtract(start);
  const distance = Math.min(first + second - 0.001, Math.max(Math.abs(first - second) + 0.001, direction.length()));
  direction.normalize();
  const along = (first * first + distance * distance - second * second) / (2 * distance);
  const height = Math.sqrt(Math.max(0, first * first - along * along));
  const side = pole.subtract(direction.scale(Vector3.Dot(pole, direction))).normalize();
  return {
    joint: start.add(direction.scale(along)).addInPlace(side.scaleInPlace(height)),
    end: start.add(direction.scale(distance)),
  };
}

/** Orienta un hueso para que su -Y apunte a `end`, con su +Z lo más cerca posible de `front`. */
function alignBone(node: TransformNode, end: Vector3, front: Vector3): void {
  if (!node.rotationQuaternion) return;
  const up = node.position.subtract(end).normalize();
  const forward = front.subtract(up.scale(Vector3.Dot(front, up))).normalize();
  Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(up, forward), up, forward, node.rotationQuaternion);
}
