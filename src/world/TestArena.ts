import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";

export interface TestArenaRefs {
  root: TransformNode;
  ground: Mesh;
  spawnPoint: Vector3;
  enemySpawnPoint: Vector3;
  shadowCasters: Mesh[];
  /** Volúmenes que tapan la vista de la cámara. */
  obstacles: Mesh[];
  lockOnTargets: Mesh[];
}

/**
 * Crea un escenario provisional de pruebas (arena circular de piedra con cuadrícula de escala,
 * borde perimetral, pilares para sombras/referencia y marcadores de aparición).
 * Será reemplazado por `Island.ts` en la etapa de expansión.
 */
export function buildTestArena(scene: Scene): TestArenaRefs {
  const { radius, pillarCount, pillarRingRadius, pillarHeight, pillarDiameter, borderThickness, borderHeight, textureSize } =
    GameConfig.arena;

  const root = new TransformNode("testArenaRoot", scene);
  const shadowCasters: Mesh[] = [];
  const obstacles: Mesh[] = [];

  // Suelo circular con textura procedural (piedra + anillos de distancia + cuadrícula de referencia)
  const ground = MeshBuilder.CreateCylinder(
    "arenaGround",
    { diameter: radius * 2, height: 0.6, tessellation: 64 },
    scene,
  );
  ground.position.y = -0.3;
  ground.parent = root;
  ground.receiveShadows = true;
  ground.checkCollisions = true;

  const groundMaterial = new StandardMaterial("arenaGroundMat", scene);
  groundMaterial.diffuseTexture = createArenaFloorTexture(scene, textureSize);
  groundMaterial.specularColor = new Color3(0.08, 0.08, 0.1);
  groundMaterial.roughness = 0.92;
  ground.material = groundMaterial;

  // Anillo base de piedra ligeramente más oscuro fuera de la arena para dar volumen
  const baseSlab = MeshBuilder.CreateCylinder(
    "arenaBaseSlab",
    { diameter: (radius + 1.8) * 2, height: 1.6, tessellation: 48 },
    scene,
  );
  baseSlab.position.y = -1.25;
  baseSlab.parent = root;
  baseSlab.receiveShadows = true;

  const stoneMat = createStoneMaterial(scene, "stoneMat", new Color3(0.42, 0.44, 0.46));
  const darkStoneMat = createStoneMaterial(scene, "darkStoneMat", new Color3(0.28, 0.3, 0.34));
  const trimStoneMat = createStoneMaterial(scene, "trimStoneMat", new Color3(0.52, 0.5, 0.45));
  baseSlab.material = darkStoneMat;

  // Borde perimetral bajo (delimita el área de pruebas sin bloquear la cámara)
  const border = MeshBuilder.CreateTorus(
    "arenaBorder",
    {
      diameter: (radius - borderThickness * 0.3) * 2,
      thickness: borderThickness,
      tessellation: 64,
    },
    scene,
  );
  border.position.y = borderHeight * 0.28;
  border.scaling.y = 0.72;
  border.parent = root;
  border.material = darkStoneMat;
  border.receiveShadows = true;
  shadowCasters.push(border);

  createBoundary(scene, root, radius - borderThickness);

  // Pilares monolíticos alrededor de la arena para dar escala y proyectar sombras
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / pillarCount;
    const isBroken = i % 3 === 1;
    const height = isBroken ? pillarHeight * 0.58 : pillarHeight;

    const pillar = MeshBuilder.CreateCylinder(
      `arenaPillar_${i}`,
      {
        diameterTop: pillarDiameter * 0.86,
        diameterBottom: pillarDiameter,
        height,
        tessellation: 8,
      },
      scene,
    );
    pillar.position.set(
      Math.cos(angle) * pillarRingRadius,
      height / 2,
      Math.sin(angle) * pillarRingRadius,
    );
    pillar.rotation.y = angle;
    pillar.parent = root;
    pillar.material = stoneMat;
    pillar.receiveShadows = true;
    shadowCasters.push(pillar);
    obstacles.push(pillar);

    // Pedestal base del pilar
    const pedestal = MeshBuilder.CreateCylinder(
      `arenaPillarBase_${i}`,
      {
        diameterTop: pillarDiameter * 1.18,
        diameterBottom: pillarDiameter * 1.38,
        height: 0.55,
        tessellation: 8,
      },
      scene,
    );
    pedestal.position.set(
      pillar.position.x,
      0.275,
      pillar.position.z,
    );
    pedestal.rotation.y = angle;
    pedestal.parent = root;
    pedestal.material = darkStoneMat;
    pedestal.receiveShadows = true;
    shadowCasters.push(pedestal);

    // Colisionador simple y vertical: evita que el jugador se suba al pedestal
    const pillarCollider = MeshBuilder.CreateCylinder(
      `arenaPillarCollider_${i}`,
      { diameter: pillarDiameter * 1.38, height: 3, tessellation: 12 },
      scene,
    );
    pillarCollider.position.set(pillar.position.x, 1.5, pillar.position.z);
    pillarCollider.parent = root;
    pillarCollider.isVisible = false;
    pillarCollider.checkCollisions = true;

    // Capitel superior solo en pilares intactos
    if (!isBroken) {
      const cap = MeshBuilder.CreateBox(
        `arenaPillarCap_${i}`,
        { width: pillarDiameter * 1.15, height: 0.42, depth: pillarDiameter * 1.15 },
        scene,
      );
      cap.position.set(pillar.position.x, height + 0.21, pillar.position.z);
      cap.rotation.y = angle;
      cap.parent = root;
      cap.material = trimStoneMat;
      cap.receiveShadows = true;
      shadowCasters.push(cap);
    }
  }

  // Referencia de altura humana (~1.8m) y cobertura baja en un lateral para probar escala y cámara
  const refBlock = MeshBuilder.CreateBox(
    "scaleRefBlock",
    { width: 2.2, height: 1.8, depth: 1.2 },
    scene,
  );
  refBlock.position.set(-9.5, 0.9, 6.5);
  refBlock.rotation.y = 0.4;
  refBlock.parent = root;
  refBlock.material = trimStoneMat;
  refBlock.receiveShadows = true;
  refBlock.checkCollisions = true;
  shadowCasters.push(refBlock);
  obstacles.push(refBlock);

  // Escalones bajos de prueba en el borde oeste
  const stepMat = stoneMat;
  for (let i = 0; i < 3; i++) {
    const step = MeshBuilder.CreateBox(
      `testStep_${i}`,
      { width: 3.6 - i * 0.45, height: 0.28, depth: 1.1 - i * 0.12 },
      scene,
    );
    step.position.set(-10.5, 0.14 + i * 0.28, -5.5);
    step.rotation.y = Math.PI / 6;
    step.parent = root;
    step.material = stepMat;
    step.receiveShadows = true;
    step.checkCollisions = true;
    shadowCasters.push(step);
  }

  // Marcador de spawn del jugador (centro-sur)
  const spawnPoint = new Vector3(0, 0, -4);
  const playerMarker = createGroundMarker(
    scene,
    "playerSpawnMarker",
    spawnPoint,
    1.6,
    new Color3(0.32, 0.62, 0.78),
    root,
  );
  void playerMarker;

  // Marcador de spawn del enemigo de prueba (norte, frente al jugador)
  const enemySpawnPoint = new Vector3(0, 0, 5.5);
  const enemyMarker = createGroundMarker(
    scene,
    "enemySpawnMarker",
    enemySpawnPoint,
    2.1,
    new Color3(0.76, 0.32, 0.28),
    root,
  );
  void enemyMarker;

  // Silueta provisional de referencia de altura para validar cámara/iluminación antes de Fase 2
  const dummyPedestal = MeshBuilder.CreateCylinder(
    "dummyTargetStand",
    { diameter: 0.9, height: 0.18, tessellation: 20 },
    scene,
  );
  dummyPedestal.position.set(enemySpawnPoint.x, 0.09, enemySpawnPoint.z);
  dummyPedestal.parent = root;
  dummyPedestal.material = darkStoneMat;
  dummyPedestal.receiveShadows = true;
  shadowCasters.push(dummyPedestal);

  const dummyBody = MeshBuilder.CreateCapsule(
    "dummyTargetPlaceholder",
    { height: 1.9, radius: 0.42, tessellation: 16 },
    scene,
  );
  dummyBody.position.set(enemySpawnPoint.x, 1.13, enemySpawnPoint.z);
  dummyBody.parent = root;
  const dummyMat = new StandardMaterial("dummyMat", scene);
  dummyMat.diffuseColor = new Color3(0.58, 0.34, 0.32);
  dummyMat.specularColor = new Color3(0.18, 0.12, 0.12);
  dummyBody.material = dummyMat;
  dummyBody.receiveShadows = true;
  dummyBody.checkCollisions = true;
  shadowCasters.push(dummyBody);

  return {
    root,
    ground,
    spawnPoint,
    enemySpawnPoint,
    shadowCasters,
    obstacles,
    lockOnTargets: [dummyBody],
  };
}

/** Muro invisible alrededor de la arena para que el jugador no pueda caerse. */
function createBoundary(scene: Scene, parent: TransformNode, innerRadius: number): void {
  const segments = 32;
  const thickness = 1;
  const centerRadius = innerRadius + thickness / 2;
  const width = 2 * (innerRadius + thickness) * Math.tan(Math.PI / segments);

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const wall = MeshBuilder.CreateBox(
      `arenaBoundary_${i}`,
      { width, height: 6, depth: thickness },
      scene,
    );
    wall.position.set(Math.sin(angle) * centerRadius, 3, Math.cos(angle) * centerRadius);
    wall.rotation.y = angle;
    wall.parent = parent;
    wall.isVisible = false;
    wall.checkCollisions = true;
  }
}

function createStoneMaterial(scene: Scene, name: string, color: Color3): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = color;
  material.specularColor = new Color3(0.08, 0.08, 0.09);
  material.roughness = 0.9;
  return material;
}

function createGroundMarker(
  scene: Scene,
  name: string,
  position: Vector3,
  diameter: number,
  color: Color3,
  parent: TransformNode,
): Mesh {
  const ring = MeshBuilder.CreateTorus(
    name,
    { diameter, thickness: 0.08, tessellation: 32 },
    scene,
  );
  ring.position.set(position.x, 0.025, position.z);
  ring.scaling.y = 0.25;
  ring.parent = parent;

  const mat = new StandardMaterial(`${name}Mat`, scene);
  mat.diffuseColor = color;
  mat.emissiveColor = color.scale(0.35);
  mat.specularColor = Color3.Black();
  ring.material = mat;
  return ring;
}

function createArenaFloorTexture(scene: Scene, size: number): DynamicTexture {
  const texture = new DynamicTexture("arenaFloorTexture", { width: size, height: size }, scene, true);
  const ctx = texture.getContext();
  const center = size / 2;

  // Base de piedra fría ligeramente desaturada
  ctx.fillStyle = "#525861";
  ctx.fillRect(0, 0, size, size);

  // Variación sutil de textura (moteado orgánico determinista)
  for (let i = 0; i < 1800; i++) {
    const px = (i * 197) % size;
    const py = (i * 353 + ((i * 17) % 97)) % size;
    const r = 2 + (i % 7);
    const shade = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cuadrícula de referencia espacial (aprox. 2m por celda)
  const cells = 22;
  const step = size / cells;
  ctx.strokeStyle = "rgba(25, 29, 36, 0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    const pos = i * step;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Anillos concéntricos de distancia (facilitan leer alcance de ataques y esquivas)
  const ringRatios = [0.16, 0.34, 0.52, 0.72, 0.9];
  for (let i = 0; i < ringRatios.length; i++) {
    ctx.strokeStyle = i === 1 || i === 4 ? "rgba(218, 206, 178, 0.42)" : "rgba(28, 32, 40, 0.38)";
    ctx.lineWidth = i === 4 ? 6 : 3;
    ctx.beginPath();
    ctx.arc(center, center, (size / 2) * ringRatios[i], 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ejes cardinales suaves (rosa de los vientos minimalista)
  ctx.strokeStyle = "rgba(218, 206, 178, 0.24)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(center, size * 0.08);
  ctx.lineTo(center, size * 0.92);
  ctx.moveTo(size * 0.08, center);
  ctx.lineTo(size * 0.92, center);
  ctx.stroke();

  texture.update();
  return texture;
}
