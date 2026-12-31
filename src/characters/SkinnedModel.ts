import { Bone, BoundingInfo, Mesh, type Scene, Skeleton, type StandardMaterial, Vector3, VertexBuffer } from "@babylonjs/core";
import { mergePainted } from "@/world/island/MeshPainter";
import type { ArmorKit } from "./ArmorKit";
import { type Bone as BoneName, BONES, type HumanoidRig } from "./HumanoidRig";

/**
 * Molde de un personaje: las piezas de todos los huesos unidas en una malla, y las que brillan, en
 * otra. Cada copia comparte la geometría y se dibuja de una sola vez.
 */
export class SkinnedModel {
  private readonly armor: Mesh[] = [];
  private readonly lights: Mesh[] = [];
  private molds: { armor: Mesh; lights: Mesh } | null = null;

  constructor(
    private readonly name: string,
    private readonly scene: Scene,
  ) {}

  /** Recoge las piezas acumuladas en el taller; se moverán con ese hueso. */
  public attach(kit: ArmorKit, bone: BoneName): void {
    const { parts, lights } = kit.take();
    for (const mesh of [...parts, ...lights]) assignBone(mesh, BONES.indexOf(bone));
    this.armor.push(...parts);
    this.lights.push(...lights);
  }

  /** Crea una copia que sigue a este esqueleto. */
  public create(id: string, rig: HumanoidRig, armor: StandardMaterial, lights: StandardMaterial): { armor: Mesh; lights: Mesh } {
    this.molds ??= { armor: this.merge("Armor", this.armor), lights: this.merge("Lights", this.lights) };
    const skeleton = new Skeleton(`${id}Skeleton`, id, this.scene);
    // Los vértices ya están en el espacio de su hueso, así que no hace falta postura de partida.
    for (const name of BONES) new Bone(name, skeleton).linkTransformNode(rig.bones[name]);
    const reach = rig.proportions.height;
    const copy = (mold: Mesh, suffix: string, material: StandardMaterial): Mesh => {
      const mesh = mold.clone(`${id}${suffix}`, rig.root);
      mesh.skeleton = skeleton;
      mesh.material = material;
      mesh.isPickable = false;
      // La caja que calcularía Babylon es la de las piezas sin colocar.
      mesh.setBoundingInfo(new BoundingInfo(new Vector3(-reach, -reach * 0.3, -reach), new Vector3(reach, reach * 1.5, reach)));
      mesh.setEnabled(true);
      return mesh;
    };
    const model = { armor: copy(this.molds.armor, "Armor", armor), lights: copy(this.molds.lights, "Lights", lights) };
    model.armor.receiveShadows = true;
    return model;
  }

  private merge(suffix: string, parts: Mesh[]): Mesh {
    const mesh = mergePainted(`${this.name}${suffix}`, parts);
    mesh.setEnabled(false);
    return mesh;
  }
}

function assignBone(mesh: Mesh, index: number): void {
  const count = mesh.getTotalVertices();
  const indices = new Float32Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    indices[i * 4] = index;
    weights[i * 4] = 1;
  }
  mesh.setVerticesData(VertexBuffer.MatricesIndicesKind, indices);
  mesh.setVerticesData(VertexBuffer.MatricesWeightsKind, weights);
}
