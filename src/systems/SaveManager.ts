import type { SaveData } from "@/types";

const DB_NAME = "souls-navigator-db";
const STORE_NAME = "saves";

/**
 * Persistencia local del progreso en el navegador mediante IndexedDB.
 */
export class SaveManager {
  public readonly dbName = DB_NAME;
  public readonly storeName = STORE_NAME;

  public async save(_slot: string, _data: SaveData): Promise<void> {
    // Etapa 6: implementar escritura en IndexedDB.
  }

  public async load(_slot: string): Promise<SaveData | null> {
    // Etapa 6: implementar lectura desde IndexedDB.
    return null;
  }
}
