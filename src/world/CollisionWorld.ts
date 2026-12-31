import { Vector3 } from "@babylonjs/core";

/** Superficie del terreno. */
export interface GroundSurface {
  getHeight(x: number, z: number): number;
  getGradient(x: number, z: number): { x: number; z: number };
  /** False donde no se puede entrar: mar profundo y sitios de los que no se podría salir. */
  isWalkable(x: number, z: number): boolean;
}

/** Personaje que ocupa sitio. `position` son los pies. */
export interface CharacterBody {
  readonly position: Vector3;
  readonly radius: number;
  readonly height: number;
  /** Si es false, los demás lo atraviesan (muerto o desactivado). */
  readonly isSolid: boolean;
  /** Atraviesa a los demás, por ejemplo en una estocada larga; false si se omite. */
  readonly ignoresBodies?: boolean;
}

/** Cilindro vertical: troncos, columnas y rocas. */
interface Cylinder {
  kind: "cylinder";
  x: number;
  z: number;
  radius: number;
  bottom: number;
  top: number;
}

/** Caja girada solo sobre el eje vertical: muros, escalones, puentes y plataformas. */
interface Box {
  kind: "box";
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  sin: number;
  cos: number;
  bottom: number;
  top: number;
}

type Solid = Cylinder | Box;

const CELL_SIZE = 10;
const STEP_HEIGHT = 0.5;
/** Pendiente máxima que se puede subir: 1 = 45 grados. */
const MAX_SLOPE = 1.15;
const MAX_STEP_LENGTH = 0.25;
const RAY_STEP = 0.5;

/**
 * Física del mundo sin mallas: terreno, sólidos sencillos repartidos en celdas y personajes.
 * Las cimas de los sólidos son suelo si están a la altura de un paso.
 */
export class CollisionWorld {
  private readonly cells = new Map<number, Solid[]>();
  private readonly bodies: CharacterBody[] = [];

  constructor(private readonly ground: GroundSurface) {}

  public addBody(body: CharacterBody): void {
    this.bodies.push(body);
  }

  public addCylinder(x: number, z: number, radius: number, bottom: number, top: number): void {
    this.insert({ kind: "cylinder", x, z, radius, bottom, top }, radius);
  }

  public addBox(options: {
    x: number;
    z: number;
    width: number;
    depth: number;
    bottom: number;
    top: number;
    /** Rotación sobre Y, como en Babylon. */
    yaw?: number;
  }): void {
    const { x, z, width, depth, bottom, top, yaw = 0 } = options;
    this.insert(
      {
        kind: "box",
        x,
        z,
        halfWidth: width / 2,
        halfDepth: depth / 2,
        sin: Math.sin(yaw),
        cos: Math.cos(yaw),
        bottom,
        top,
      },
      Math.hypot(width, depth) / 2,
    );
  }

  /** Desplaza al personaje deslizándolo por paredes, laderas y otros personajes. */
  public moveHorizontally(body: CharacterBody, dx: number, dz: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / MAX_STEP_LENGTH));
    for (let i = 0; i < steps; i++) {
      this.stepTerrain(body, dx / steps, dz / steps);
      this.pushOut(body);
      // Sube escalones y cuestas a cada paso, no solo al final del movimiento.
      const { position } = body;
      position.y = Math.max(position.y, this.getFloor(position.x, position.z, position.y));
    }
  }

  /** True si hay algún sólido a menos de `margin` metros. */
  public isOccupied(x: number, z: number, margin: number): boolean {
    return this.getCell(x, z).some((solid) => {
      if (solid.kind === "cylinder") {
        return Math.hypot(x - solid.x, z - solid.z) < solid.radius + margin;
      }
      const local = toLocal(solid, x, z);
      return (
        Math.abs(local.x) < solid.halfWidth + margin && Math.abs(local.z) < solid.halfDepth + margin
      );
    });
  }

  /** Suelo más alto que hay bajo unos pies, contando lo que se puede subir de un paso. */
  public getFloor(x: number, z: number, feetY: number): number {
    let floor = this.ground.getHeight(x, z);
    for (const solid of this.getCell(x, z)) {
      if (solid.top > floor && solid.top <= feetY + STEP_HEIGHT && contains(solid, x, z)) {
        floor = solid.top;
      }
    }
    return floor;
  }

  /** Primer punto del escenario entre dos puntos, o null si hay vía libre. */
  public raycast(from: Vector3, to: Vector3): Vector3 | null {
    const length = Vector3.Distance(from, to);
    const steps = Math.max(1, Math.ceil(length / RAY_STEP));
    let previous = 0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.isInside(Vector3.Lerp(from, to, t))) {
        previous = t;
        continue;
      }
      let low = previous;
      let high = t;
      for (let j = 0; j < 6; j++) {
        const middle = (low + high) / 2;
        if (this.isInside(Vector3.Lerp(from, to, middle))) high = middle;
        else low = middle;
      }
      return Vector3.Lerp(from, to, low);
    }
    return null;
  }

  private isInside({ x, y, z }: Vector3): boolean {
    if (y < this.ground.getHeight(x, z)) return true;
    return this.getCell(x, z).some(
      (solid) => y > solid.bottom && y < solid.top && contains(solid, x, z),
    );
  }

  private stepTerrain(body: CharacterBody, dx: number, dz: number): void {
    const { position } = body;
    if (!this.isTerrainBlocked(position, dx, dz)) {
      position.x += dx;
      position.z += dz;
      return;
    }
    // Se quita la parte del paso que va contra la ladera o hacia el agua y se desliza con el resto.
    const gradient = this.ground.getGradient(position.x + dx, position.z + dz);
    const slope = Math.hypot(gradient.x, gradient.z);
    if (slope < 0.0001) return;
    const nx = gradient.x / slope;
    const nz = gradient.z / slope;
    const into = dx * nx + dz * nz;
    const slideX = dx - nx * into;
    const slideZ = dz - nz * into;
    for (const [x, z] of [[slideX, slideZ], [dx, 0], [0, dz]]) {
      if (this.isTerrainBlocked(position, x, z)) continue;
      position.x += x;
      position.z += z;
      return;
    }
  }

  private isTerrainBlocked(position: Vector3, dx: number, dz: number): boolean {
    const length = Math.hypot(dx, dz);
    if (length < 0.00001) return false;
    const { ground } = this;
    if (
      !ground.isWalkable(position.x + dx, position.z + dz) &&
      ground.isWalkable(position.x, position.z)
    ) {
      return true;
    }
    const height = ground.getHeight(position.x + dx, position.z + dz);
    return height - position.y > length * MAX_SLOPE + 0.02;
  }

  private pushOut(body: CharacterBody): void {
    const { position, radius, height } = body;
    for (const solid of this.getCell(position.x, position.z)) {
      if (solid.top <= position.y + STEP_HEIGHT || solid.bottom >= position.y + height) continue;
      if (solid.kind === "cylinder") pushFromCircle(position, radius, solid.x, solid.z, solid.radius);
      else pushFromBox(position, radius, solid);
    }
    if (body.ignoresBodies) return;
    for (const other of this.bodies) {
      if (other === body || !other.isSolid) continue;
      if (Math.abs(other.position.y - position.y) > Math.max(height, other.height)) continue;
      pushFromCircle(position, radius, other.position.x, other.position.z, other.radius);
    }
  }

  private insert(solid: Solid, reach: number): void {
    // El margen permite consultar una sola celda aunque el personaje asome a la de al lado.
    const margin = reach + 2;
    const range = (center: number): [number, number] => [
      Math.floor((center - margin) / CELL_SIZE),
      Math.floor((center + margin) / CELL_SIZE),
    ];
    const [minX, maxX] = range(solid.x);
    const [minZ, maxZ] = range(solid.z);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const key = toCellKey(cx, cz);
        const cell = this.cells.get(key);
        if (cell) cell.push(solid);
        else this.cells.set(key, [solid]);
      }
    }
  }

  private getCell(x: number, z: number): readonly Solid[] {
    return this.cells.get(toCellKey(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE))) ?? [];
  }
}

const toCellKey = (cx: number, cz: number): number => cx * 4096 + cz;

/** Coordenadas de un punto respecto a la caja, sin su giro. */
function toLocal(box: Box, x: number, z: number): { x: number; z: number } {
  const dx = x - box.x;
  const dz = z - box.z;
  return { x: dx * box.cos - dz * box.sin, z: dx * box.sin + dz * box.cos };
}

function contains(solid: Solid, x: number, z: number): boolean {
  if (solid.kind === "cylinder") return Math.hypot(x - solid.x, z - solid.z) <= solid.radius;
  const local = toLocal(solid, x, z);
  return Math.abs(local.x) <= solid.halfWidth && Math.abs(local.z) <= solid.halfDepth;
}

function pushFromCircle(
  position: Vector3,
  radius: number,
  x: number,
  z: number,
  otherRadius: number,
): void {
  const dx = position.x - x;
  const dz = position.z - z;
  const reach = radius + otherRadius;
  const distance = Math.hypot(dx, dz);
  if (distance >= reach) return;
  if (distance < 0.0001) {
    position.x += reach;
    return;
  }
  position.x = x + (dx / distance) * reach;
  position.z = z + (dz / distance) * reach;
}

function pushFromBox(position: Vector3, radius: number, box: Box): void {
  const local = toLocal(box, position.x, position.z);
  const nearX = Math.min(box.halfWidth, Math.max(-box.halfWidth, local.x));
  const nearZ = Math.min(box.halfDepth, Math.max(-box.halfDepth, local.z));
  let dx = local.x - nearX;
  let dz = local.z - nearZ;
  const distance = Math.hypot(dx, dz);
  if (distance >= radius) return;
  if (distance > 0.0001) {
    dx = (dx / distance) * (radius - distance);
    dz = (dz / distance) * (radius - distance);
  } else {
    // El centro está dentro: sale por la cara más cercana.
    const outX = box.halfWidth - Math.abs(local.x) + radius;
    const outZ = box.halfDepth - Math.abs(local.z) + radius;
    dx = outX <= outZ ? outX * (local.x < 0 ? -1 : 1) : 0;
    dz = outX <= outZ ? 0 : outZ * (local.z < 0 ? -1 : 1);
  }
  position.x += dx * box.cos + dz * box.sin;
  position.z += -dx * box.sin + dz * box.cos;
}
