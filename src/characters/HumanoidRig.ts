import { Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import type { Pose } from "./Pose";

/** Medidas del cuerpo en fracciones de la altura. */
export interface Proportions {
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
  /** Lo que sobresale el vientre: por debajo de los hombros, las manos no se acercan más que esto. */
  girth?: number;
}

export const BONES = [
  "pelvis", "torso", "head", "upperArmL", "upperArmR", "forearmL", "forearmR",
  "thighL", "thighR", "shinL", "shinR", "footL", "footR", "weapon",
] as const;

export type Bone = (typeof BONES)[number];

const RADIANS = Math.PI / 180;
const WEAPON_GRAVITY = 11;
/** Grados que gira el cuello a cada lado respecto a los hombros. */
const MAX_NECK_TURN = 72;

/** Lo que el paso añade a la postura de un pie. */
export interface FootStep {
  /** Metros respecto a donde lo pone la postura. */
  offset: Vector3;
  /** Grados que baja la punta. */
  pitch: number;
  /** Altura del suelo bajo el pie respecto al centro del cuerpo, en metros. */
  ground: number;
}

/**
 * Esqueleto humanoide de cualquier tamaño. Las posturas dicen dónde van las manos, los pies y el arma,
 * y los codos y rodillas se calculan solos. Los huesos cuelgan todos de `root`, que tiene su origen en
 * los pies: brazos y piernas se extienden hacia -Y y el arma, hacia +Z.
 */
export class HumanoidRig {
  public readonly root: TransformNode;
  public readonly bones: Record<Bone, TransformNode>;
  /** Pasos al andar; los rellena el animador. */
  public readonly step: { left: FootStep; right: FootStep } = { left: createFootStep(), right: createFootStep() };
  /** Grados que se giran cadera y piernas hacia donde se camina, sin mover el torso. */
  public heading = 0;

  /** Hacia dónde mira, en grados respecto al cuerpo y hacia abajo, y cuánto manda eso sobre la postura, de 0 a 1. */
  public readonly gaze = { yaw: 0, pitch: 0, weight: 0 };

  /** El arma va en la mano; al morir la suelta y sigue su propio camino. */
  private isWeaponHeld = true;
  private weaponFallSpeed = 0;

  constructor(
    name: string,
    scene: Scene,
    parent: TransformNode,
    public readonly proportions: Proportions,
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

  public apply(pose: Pose): void {
    const { bones, proportions: size } = this;
    const { height } = size;
    this.root.rotation.y = pose.spin * RADIANS;

    const hips = new Vector3(pose.hipX, size.hipHeight + pose.hipY, pose.hipZ).scaleInPlace(height);
    // En una cuesta baja la cadera para que el pie de abajo llegue al suelo.
    const drop = Math.min(0, this.step.left.ground, this.step.right.ground);
    hips.y += drop;
    const { pelvis, torso, head } = bones;
    pelvis.position.copyFrom(hips);
    setRotation(pelvis, pose.twist * 0.35 + this.heading * 0.8, pose.lean * 0.3, pose.tilt * 0.4);
    pelvis.position.addToRef(rotate(pelvis, 0, size.waist * height, 0), torso.position);
    setRotation(torso, pose.twist, pose.lean, pose.tilt);
    torso.position.addToRef(
      rotate(torso, 0, size.neckHeight * height, size.neckForward * height),
      head.position,
    );
    const posed = pose.twist * 0.35 + pose.headYaw;
    const posedPitch = pose.lean * 0.45 + pose.headPitch;
    const { yaw, pitch, weight } = this.gaze;
    const watching = Math.max(pose.twist - MAX_NECK_TURN, Math.min(pose.twist + MAX_NECK_TURN, yaw));
    setRotation(head, posed + (watching - posed) * weight, posedPitch + (pitch - posedPitch) * weight, pose.tilt * 0.3);

    this.placeLeg("L", -1, new Vector3(pose.footLX, pose.footLY, pose.footLZ), this.step.left);
    this.placeLeg("R", 1, new Vector3(pose.footRX, pose.footRY, pose.footRZ), this.step.right);
    this.placeArms(pose, hips, drop);
  }

  public holdWeapon(): void {
    this.isWeaponHeld = true;
  }

  public dropWeapon(): void {
    this.isWeaponHeld = false;
    this.weaponFallSpeed = 0;
  }

  /** Cae girando hasta quedar tumbada. */
  public updateDroppedWeapon(dt: number): void {
    const { weapon } = this.bones;
    if (!weapon.rotationQuaternion) return;
    this.weaponFallSpeed += WEAPON_GRAVITY * dt;
    const floor = this.proportions.height * 0.015;
    weapon.position.y = Math.max(floor, weapon.position.y - this.weaponFallSpeed * dt);
    const { x: pitch, y: yaw } = weapon.rotationQuaternion.toEulerAngles();
    const lying = Quaternion.RotationYawPitchRoll(yaw, 0, Math.PI / 2);
    Quaternion.SlerpToRef(weapon.rotationQuaternion, lying, Math.min(1, dt * (Math.abs(pitch) > 0.01 ? 7 : 20)), weapon.rotationQuaternion);
  }

  /** La deja clavada en el suelo; `length` es la distancia de la empuñadura a la punta. */
  public plantWeapon(length: number): void {
    this.isWeaponHeld = false;
    this.root.rotation.y = 0;
    this.bones.weapon.position.set(0, length * 0.82, 0);
    setRotation(this.bones.weapon, 0, 86, 0);
  }

  private placeLeg(side: "L" | "R", sign: number, foot: Vector3, step: FootStep): void {
    const { bones, proportions: size } = this;
    const { height } = size;
    const thigh = bones[`thigh${side}`];
    const shin = bones[`shin${side}`];
    const ankle = bones[`foot${side}`];
    bones.pelvis.position.addToRef(rotate(bones.pelvis, sign * size.hipWidth * height, 0, 0), thigh.position);
    const angle = this.heading * RADIANS;
    const target = turn(foot.scaleInPlace(height), angle).addInPlace(step.offset);
    const lift = Math.max(0, target.y);
    target.y = size.ankle * height + lift + step.ground;
    const pole = turn(new Vector3(sign * 0.25, 0.1, 1), angle);
    const { joint, end } = solveJoint(thigh.position, target, size.thigh * height, size.shin * height, pole);
    const front = turn(new Vector3(sign * 0.2, 0, 1), angle);
    alignBone(thigh, joint, front);
    shin.position.copyFrom(joint);
    alignBone(shin, end, front);
    ankle.position.copyFrom(end);
    // Al levantar el pie en un salto o una patada, la punta cuelga un poco.
    const hang = Math.min(40, Math.max(0, lift - step.offset.y) * (260 / height));
    setRotation(ankle, sign * 14 + this.heading, hang + step.pitch, 0);
  }

  private placeArms(pose: Pose, hips: Vector3, drop: number): void {
    const { bones, proportions: size } = this;
    const { height } = size;
    const { weapon, torso } = bones;
    const angle = pose.armYaw * RADIANS;
    const { girth = 0 } = size;
    // A la altura de los hombros ya no estorba; por debajo, las manos lo rodean.
    const clearance = girth * Math.min(1, Math.max(0, (size.hipHeight + size.waist + size.shoulderHeight - pose.gripY) * 6));
    const reach = Math.max(pose.reach, clearance) * height;
    const grip = new Vector3(
      hips.x + Math.sin(angle) * reach,
      pose.gripY * height + drop,
      hips.z + Math.cos(angle) * reach,
    );
    const hand = this.placeArm("R", 1, grip);
    const free = torso.position.add(rotate(torso, pose.offX * height, pose.offY * height, pose.offZ * height));
    if (!this.isWeaponHeld) {
      this.placeArm("L", -1, free);
      return;
    }
    // El arma va donde llega la mano de verdad.
    weapon.position.copyFrom(hand);
    setRotation(weapon, pose.bladeYaw, pose.bladePitch, pose.bladeRoll);
    const held = weapon.position.add(rotate(weapon, 0, 0, -size.gripSpacing * height));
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

const createFootStep = (): FootStep => ({ offset: new Vector3(), pitch: 0, ground: 0 });

/** Gira un vector alrededor del eje vertical. */
function turn(vector: Vector3, angle: number): Vector3 {
  const { x, z } = vector;
  vector.x = x * Math.cos(angle) + z * Math.sin(angle);
  vector.z = z * Math.cos(angle) - x * Math.sin(angle);
  return vector;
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
