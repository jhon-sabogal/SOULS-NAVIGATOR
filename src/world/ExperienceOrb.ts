import { Color3, Color4, Mesh, MeshBuilder, ParticleSystem, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { createEnergyMaterial, createLightMaterial } from "@/characters/Materials";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";
import type { Position } from "@/types";
import { createBeam, createBeamMaterial } from "./Beam";

const COLOR = new Color3(0.32, 1, 0.5);
const HALO_SIZE = 1.5;

/** Marca dónde quedó la experiencia perdida al morir: un cristal verde que flota y se ve de lejos. */
export class ExperienceOrb {
  private readonly root: TransformNode;
  private readonly core: Mesh;
  private readonly halo: Mesh;
  private readonly beam: Mesh;
  private readonly wisps: ParticleSystem;
  private time = 0;

  constructor(scene: Scene) {
    this.root = new TransformNode("experienceOrb", scene);
    const dot = createRadialTexture("experienceDotTexture", scene, DOT_STOPS);

    this.core = MeshBuilder.CreatePolyhedron("experienceCore", { type: 1, size: 0.13 }, scene);
    const energy = createEnergyMaterial("experienceCoreMat", scene);
    energy.emissiveColor = new Color3(0.72, 1, 0.8);
    this.core.material = energy;

    this.halo = MeshBuilder.CreatePlane("experienceHalo", { size: 1 }, scene);
    this.halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const light = createLightMaterial("experienceHaloMat", scene);
    light.opacityTexture = dot;
    light.emissiveColor.copyFrom(COLOR);
    this.halo.material = light;

    this.beam = createBeam(
      "experienceBeam", scene, { height: 9, bottom: 0.28, top: 0.03 }, createBeamMaterial("experienceBeamMat", scene, COLOR, 0.3),
    );
    for (const mesh of [this.core, this.halo, this.beam]) {
      mesh.parent = this.root;
      mesh.isPickable = false;
    }

    const wisps = new ParticleSystem("experienceWisps", 60, scene);
    wisps.particleTexture = dot;
    wisps.emitter = new Vector3();
    wisps.createCylinderEmitter(0.45, 0.2, 1, 0.1);
    wisps.blendMode = ParticleSystem.BLENDMODE_ADD;
    wisps.color1 = new Color4(COLOR.r, COLOR.g, COLOR.b, 0.9);
    wisps.color2 = new Color4(0.7, 1, 0.75, 0.7);
    wisps.colorDead = new Color4(0, 0.3, 0.1, 0);
    [wisps.minSize, wisps.maxSize] = [0.03, 0.09];
    [wisps.minLifeTime, wisps.maxLifeTime] = [0.8, 1.6];
    [wisps.minEmitPower, wisps.maxEmitPower] = [0.05, 0.25];
    wisps.gravity = new Vector3(0, 0.8, 0);
    wisps.emitRate = 16;
    wisps.updateSpeed = 1 / 60;
    this.wisps = wisps;
    this.root.setEnabled(false);
  }

  public async prepare(): Promise<void> {
    await Promise.all([this.core, this.halo, this.beam].map((mesh) => mesh.material?.forceCompilationAsync(mesh)));
  }

  /** `position` es null cuando no hay nada que recuperar. */
  public update(dt: number, position: Position | null): void {
    const isVisible = position !== null;
    if (isVisible !== this.root.isEnabled()) {
      this.root.setEnabled(isVisible);
      if (isVisible) this.wisps.start();
      else {
        this.wisps.stop();
        this.wisps.reset();
      }
    }
    if (!position) return;
    this.time += dt;
    const { x, y, z } = position;
    this.root.position.set(x, y + 0.85 + Math.sin(this.time * 2) * 0.1, z);
    (this.wisps.emitter as Vector3).set(x, y + 0.2, z);
    this.core.rotation.y = this.time * 1.7;
    this.core.scaling.set(1, 1.45, 1);
    this.halo.scaling.setAll(HALO_SIZE * (1 + 0.12 * Math.sin(this.time * 3.3)));
  }
}
