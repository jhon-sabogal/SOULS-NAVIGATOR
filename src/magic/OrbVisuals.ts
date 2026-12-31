import {
  type Color3, Color4, Mesh, MeshBuilder, ParticleSystem, type Scene, type StandardMaterial, TransformNode, Vector3, VertexBuffer,
} from "@babylonjs/core";
import { createEnergyMaterial, createLightMaterial } from "@/characters/Materials";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";

export interface OrbStyle {
  /** Centro, casi blanco, y la luz que lo rodea. */
  core: Color3;
  glow: Color3;
  /** Diámetro del centro, en metros. */
  size: number;
  /** Motas por segundo que va dejando cada uno. */
  sparks: number;
}

/** Metros de vuelo en que se junta con su trayectoria real, si se vio salir de otro sitio. */
const MERGE_DISTANCE = 3;
/** Largo de la cola, en diámetros. */
const TAIL_LENGTH = 5;

/** Uno de los proyectiles: centro que gira, halo y una cola hacia el lugar de donde viene. */
export class OrbVisual {
  private readonly root: TransformNode;
  private readonly offset = new Vector3();
  private readonly start = new Vector3();
  private age = 0;

  constructor(
    private readonly core: Mesh,
    private readonly tail: Mesh,
    halo: Mesh,
    private readonly size: number,
  ) {
    this.root = new TransformNode(`${core.name}Root`, core.getScene());
    for (const mesh of [core, tail, halo]) mesh.parent = this.root;
    halo.scaling.setAll(size * 3.1);
    this.root.setEnabled(false);
  }

  public get isVisible(): boolean {
    return this.root.isEnabled(false);
  }

  public get position(): Vector3 {
    return this.root.position;
  }

  /** `visibleFrom` es la punta del arma, aunque el vuelo se calcule desde el cuerpo. */
  public show(origin: Vector3, visibleFrom: Vector3): void {
    visibleFrom.subtractToRef(origin, this.offset);
    this.start.copyFrom(origin);
    this.root.position.copyFrom(visibleFrom);
    this.age = 0;
    this.tail.scaling.setAll(0.001);
    this.root.setEnabled(true);
  }

  public move(dt: number, position: Vector3, direction: Vector3): void {
    const { root, core, tail, size, offset } = this;
    const { x, y, z } = direction;
    this.age += dt;
    // Espera en la punta a que el vuelo real la alcance: si no, se le vería retroceder.
    const travelled = Vector3.Distance(position, this.start);
    const ahead = Math.max(0, Vector3.Dot(offset, direction));
    const apart = Math.max(0, 1 - travelled / MERGE_DISTANCE) ** 2;
    root.position
      .copyFrom(position)
      .addInPlace(direction.scale(Math.max(0, ahead - travelled)))
      .addInPlace(offset.subtract(direction.scale(ahead)).scaleInPlace(apart));
    core.rotation.y += dt * 9;
    core.rotation.x += dt * 5;
    const pulse = Math.min(1, 0.55 + this.age * 5) * (1 + 0.14 * Math.sin(this.age * 38));
    core.scaling.setAll(size * pulse);
    tail.rotation.set(-Math.asin(Math.max(-1, Math.min(1, y))), Math.atan2(x, z), 0);
    tail.scaling.set(size * 1.15, size * 1.15, Math.max(0.001, Math.min(travelled - ahead, size * TAIL_LENGTH)));
  }

  public hide(): void {
    this.root.setEnabled(false);
  }
}

/** Proyectiles luminosos de un mismo tipo. Se crean al inicio y se reutilizan. */
export class OrbVisuals {
  public readonly orbs: readonly OrbVisual[];
  private readonly parts: readonly Mesh[];
  private readonly sparks: ParticleSystem;
  private readonly visible: OrbVisual[] = [];

  constructor(
    name: string,
    scene: Scene,
    private readonly style: OrbStyle,
    count: number,
  ) {
    const { core, glow, size } = style;
    const coreMesh = MeshBuilder.CreatePolyhedron(`${name}Core`, { type: 1, size: 0.42 }, scene);
    coreMesh.material = createEnergyMaterial(`${name}CoreMat`, scene);
    (coreMesh.material as StandardMaterial).emissiveColor.copyFrom(core);

    const dot = createRadialTexture(`${name}DotTexture`, scene, DOT_STOPS);
    // Más tenue en el centro, para que no lave el color del núcleo a pleno sol.
    const ring = createRadialTexture(`${name}HaloTexture`, scene, [[0, 0.1], [0.26, 0.55], [0.5, 0.22], [1, 0]]);
    const halo = MeshBuilder.CreatePlane(`${name}Halo`, { size: 1 }, scene);
    halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const haloMaterial = createLightMaterial(`${name}HaloMat`, scene);
    haloMaterial.opacityTexture = ring;
    haloMaterial.emissiveColor.copyFrom(glow);
    halo.material = haloMaterial;

    const tail = createTail(`${name}Tail`, scene);
    const tailMaterial = createLightMaterial(`${name}TailMat`, scene);
    tailMaterial.emissiveColor.copyFrom(glow).scaleInPlace(0.45);
    tail.material = tailMaterial;

    this.parts = [coreMesh, tail, halo];
    for (const mesh of this.parts) {
      mesh.isPickable = false;
      mesh.setEnabled(false);
    }
    const copy = (mesh: Mesh, i: number): Mesh => {
      const clone = mesh.clone(`${mesh.name}${i}`);
      clone.setEnabled(true);
      return clone;
    };
    this.orbs = Array.from({ length: count }, (_, i) => new OrbVisual(copy(coreMesh, i), copy(tail, i), copy(halo, i), size));

    this.sparks = new ParticleSystem(`${name}Sparks`, 220, scene);
    this.sparks.particleTexture = dot;
    this.sparks.emitter = Vector3.Zero();
    this.sparks.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.sparks.color1 = new Color4(glow.r, glow.g, glow.b, 0.9);
    this.sparks.color2 = new Color4(core.r, core.g, core.b, 0.9);
    this.sparks.colorDead = new Color4(glow.r * 0.4, glow.g * 0.2, glow.b * 0.3, 0);
    this.sparks.minSize = size * 0.18;
    this.sparks.maxSize = size * 0.6;
    this.sparks.minLifeTime = 0.16;
    this.sparks.maxLifeTime = 0.45;
    this.sparks.minEmitPower = 0.1;
    this.sparks.maxEmitPower = 0.7;
    this.sparks.gravity = new Vector3(0, 1.2, 0);
    this.sparks.emitRate = 0;
    // Un solo sistema para todos: cada mota nace en uno de los que están en vuelo.
    this.sparks.startPositionFunction = (_matrix, position) => {
      const orb = this.visible[Math.floor(Math.random() * this.visible.length)];
      if (!orb) return;
      const spread = (): number => (Math.random() - 0.5) * size;
      position.copyFrom(orb.position).addInPlaceFromFloats(spread(), spread(), spread());
    };
    this.sparks.start();
  }

  /** Compila los shaders por adelantado, para que el primero se vea. */
  public async prepare(): Promise<void> {
    await Promise.all(this.parts.map((mesh) => mesh.material?.forceCompilationAsync(mesh)));
  }

  /** Llamar una vez por fotograma, tras mover los proyectiles. */
  public update(): void {
    this.visible.length = 0;
    for (const orb of this.orbs) if (orb.isVisible) this.visible.push(orb);
    this.sparks.emitRate = this.visible.length * this.style.sparks;
  }
}

/** Cono de 1 m hacia -Z que se desvanece hacia la punta. */
function createTail(name: string, scene: Scene): Mesh {
  const mesh = MeshBuilder.CreateCylinder(name, { height: 1, diameterTop: 0, diameterBottom: 1, tessellation: 10, cap: Mesh.NO_CAP }, scene);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = -0.5;
  mesh.bakeCurrentTransformIntoVertices();
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
  const colors: number[] = [];
  for (let i = 0; i < positions.length; i += 3) colors.push(1, 1, 1, Math.max(0, 1 + positions[i + 2]) * 0.7);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  mesh.hasVertexAlpha = true;
  return mesh;
}
