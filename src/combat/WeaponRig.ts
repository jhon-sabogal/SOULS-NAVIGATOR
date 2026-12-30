import {
  Color3,
  MeshBuilder,
  Scalar,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
} from "@babylonjs/core";
import type { AttackRunner } from "./AttackRunner";

interface Pose {
  x: number;
  y: number;
}

const REST: Pose = { x: 0.9, y: 0.7 };
const PARRY: Pose = { x: -0.5, y: -0.9 };
const HORIZONTAL_SWING = { from: { x: 0, y: 1.9 }, to: { x: 0.15, y: -1.3 } };
const OVERHEAD_SWING = { from: { x: -2.2, y: 0 }, to: { x: 0.6, y: 0 } };

/**
 * Espada provisional animada por código según la fase del ataque.
 * Se sustituirá por animaciones de Blender; la lógica de combate no depende de ella.
 */
export class WeaponRig {
  private readonly pivot: TransformNode;

  constructor(
    name: string,
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    parent: TransformNode,
    options: { pivotY: number; length: number; color: Color3 },
  ) {
    this.pivot = new TransformNode(`${name}Pivot`, scene);
    this.pivot.parent = parent;
    this.pivot.position.y = options.pivotY;

    const material = new StandardMaterial(`${name}Mat`, scene);
    material.diffuseColor = options.color;

    const blade = MeshBuilder.CreateBox(
      `${name}Blade`,
      { width: 0.14, height: 0.05, depth: options.length },
      scene,
    );
    blade.position.z = 0.5 + options.length / 2;
    blade.parent = this.pivot;
    blade.material = material;
    blade.isPickable = false;
    shadowGenerator.addShadowCaster(blade, false);

    this.setPose(REST);
  }

  public update(attack: AttackRunner, isParrying = false): void {
    if (!attack.current) {
      this.setPose(isParrying ? PARRY : REST);
      return;
    }
    const swing = attack.current.kind === "light" ? HORIZONTAL_SWING : OVERHEAD_SWING;
    const t = attack.phaseProgress;
    switch (attack.phase) {
      case "windup":
        // Sube rápido y se mantiene arriba: así la preparación se lee con claridad.
        this.blend(REST, swing.from, 1 - (1 - t) ** 3);
        break;
      case "active":
        this.blend(swing.from, swing.to, t);
        break;
      default:
        this.blend(swing.to, REST, t * t);
    }
  }

  private blend(from: Pose, to: Pose, t: number): void {
    this.setPose({ x: Scalar.Lerp(from.x, to.x, t), y: Scalar.Lerp(from.y, to.y, t) });
  }

  private setPose(pose: Pose): void {
    this.pivot.rotation.set(pose.x, pose.y, 0);
  }
}
