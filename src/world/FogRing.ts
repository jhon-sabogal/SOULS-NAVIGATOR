import { Color3, Constants, Mesh, type Scene, StandardMaterial, Vector3, VertexData } from "@babylonjs/core";
import { damp } from "@/core/MathUtils";
import { noise2 } from "./island/Noise";

const SIDES = 96;
const LEVELS = 5;

/** Muro circular de niebla que encierra el combate contra un jefe. */
export class FogRing {
  private readonly layers: Mesh[];
  private readonly material: StandardMaterial;
  private strength = 0;
  private time = 0;

  constructor(name: string, scene: Scene, center: Vector3, radius: number, height: number) {
    this.material = new StandardMaterial(`${name}Mat`, scene);
    this.material.diffuseColor = Color3.Black();
    this.material.specularColor = Color3.Black();
    this.material.emissiveColor = new Color3(0.62, 0.5, 0.82);
    this.material.disableLighting = true;
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.alphaMode = Constants.ALPHA_ADD;
    this.layers = [0, 1].map((layer) => {
      const mesh = createWall(`${name}${layer}`, scene, radius + layer * 0.5, height * (1 - layer * 0.25), layer * 37);
      mesh.position.copyFrom(center);
      mesh.material = this.material;
      mesh.setEnabled(false);
      return mesh;
    });
  }

  public async prepare(): Promise<void> {
    // Estirada, como al alzarse: Babylon usa otra variante del shader.
    this.layers[0].scaling.y = 0.5;
    this.layers[0].computeWorldMatrix(true);
    await this.material.forceCompilationAsync(this.layers[0]);
  }

  public update(dt: number, isRaised: boolean): void {
    this.time += dt;
    this.strength += ((isRaised ? 1 : 0) - this.strength) * damp(isRaised ? 3 : 1.6, dt);
    const isVisible = this.strength > 0.02;
    this.layers.forEach((mesh, layer) => {
      mesh.setEnabled(isVisible);
      mesh.rotation.y = this.time * (layer ? -0.05 : 0.035);
      mesh.scaling.y = Math.max(0.01, this.strength);
      mesh.visibility = this.strength * (0.85 + 0.15 * Math.sin(this.time * 1.7 + layer * 2));
    });
  }
}

function createWall(name: string, scene: Scene, radius: number, height: number, seed: number): Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= SIDES; i++) {
    const angle = (i / SIDES) * Math.PI * 2;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const crest = 0.65 + 0.7 * noise2(x * 5 + seed, z * 5 + seed);
    for (let level = 0; level < LEVELS; level++) {
      const t = level / (LEVELS - 1);
      positions.push(x * radius, t * height * crest, z * radius);
      const wisp = 0.55 + 0.9 * noise2(x * 9 + t * 3 + seed, z * 9 - t * 2);
      colors.push(1, 1, 1, Math.max(0, 0.3 * (1 - t) ** 1.3 * wisp));
      if (i === 0 || level === 0) continue;
      const b = i * LEVELS + level;
      const a = b - LEVELS;
      indices.push(a - 1, a, b - 1, a, b, b - 1);
    }
  }
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  return mesh;
}
