import { GameConfig } from "@/core/GameConfig";
import { createEmptyPoints } from "@/progression/Attributes";
import type { AttributePoints, AttributeType, DroppedExperience, SaveData } from "@/types";

const DB_NAME = "souls-navigator-db";
const DB_VERSION = 1;
const STORE_NAME = "saves";
const SLOT = "main";

/** Guarda la partida en el navegador mediante IndexedDB, en un único hueco. */
export class SaveManager {
  private database: Promise<IDBDatabase> | null = null;

  /** IndexedDB respeta el orden de las escrituras: siempre queda la última. */
  public async save(data: SaveData): Promise<void> {
    const database = await this.open();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(STORE_NAME).put(data, SLOT);
    });
  }

  /** null si no hay partida guardada o no se puede entender. */
  public async load(): Promise<SaveData | null> {
    const database = await this.open();
    const stored = await new Promise<unknown>((resolve, reject) => {
      const request = database.transaction(STORE_NAME).objectStore(STORE_NAME).get(SLOT);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return parseSave(stored);
  }

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((error: unknown) => {
      // Permite reintentarlo en el siguiente guardado.
      this.database = null;
      throw error;
    });
    return this.database;
  }
}

/** Un guardado dañado no debe impedir jugar: se corrige lo posible y, si no, se descarta. */
function parseSave(value: unknown): SaveData | null {
  if (!isRecord(value) || ![1, 2, 3, 4].includes(value.version as number)) return null;
  const dropped = parseDropped(value.droppedExperience);
  // Las partidas de la versión 1 son de la arena de pruebas: lo que quedó allí se devuelve.
  const isFromArena = value.version === 1;
  return {
    version: 4,
    experience: toCount(value.experience) + (isFromArena ? (dropped?.amount ?? 0) : 0),
    attributes: parseAttributes(value.attributes),
    droppedExperience: isFromArena ? null : dropped,
    checkpointId: typeof value.checkpointId === "string" ? value.checkpointId : null,
    // Hasta la versión 2 no había jefes.
    defeatedBosses: parseNames(value.defeatedBosses),
    updatedAt: toCount(value.updatedAt),
  };
}

function parseNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((name): name is string => typeof name === "string"))];
}

/** Hasta la versión 3 solo había vida y stamina: los demás atributos empiezan en 0. */
function parseAttributes(value: unknown): AttributePoints {
  const { maxPointsPerAttribute } = GameConfig.progression;
  const stored = isRecord(value) ? value : {};
  const points = createEmptyPoints();
  for (const attribute of Object.keys(points) as AttributeType[]) {
    points[attribute] = Math.min(maxPointsPerAttribute, toCount(stored[attribute]));
  }
  return points;
}

function parseDropped(value: unknown): DroppedExperience | null {
  if (!isRecord(value) || !isRecord(value.position)) return null;
  const amount = toCount(value.amount);
  const { x, y, z } = value.position;
  if (amount === 0 || !isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(z)) return null;
  return { amount, position: { x, y, z } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function toCount(value: unknown): number {
  return isFiniteNumber(value) ? Math.max(0, Math.floor(value)) : 0;
}
