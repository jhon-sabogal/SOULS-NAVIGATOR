import { type BindableAction, DEFAULT_KEYS, type KeyBindings } from "@/input/Bindings";

export type QualityLevel = "low" | "medium" | "high";

export interface SettingsData {
  quality: QualityLevel;
  /** Baja la resolución sola cuando el equipo no llega a una fluidez razonable. */
  adaptiveResolution: boolean;
  /** Resplandor alrededor de lo que emite luz. */
  bloom: boolean;
  /** Volúmenes de 0 a 1. */
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  ambienceVolume: number;
  /** Factores sobre la sensibilidad de serie. */
  mouseSensitivity: number;
  gamepadSensitivity: number;
  invertY: boolean;
  cameraShake: boolean;
  keys: KeyBindings;
}

const DEFAULTS: SettingsData = {
  quality: "high",
  adaptiveResolution: true,
  bloom: true,
  masterVolume: 0.8,
  musicVolume: 0.7,
  effectsVolume: 0.85,
  ambienceVolume: 0.75,
  mouseSensitivity: 1,
  gamepadSensitivity: 1,
  invertY: false,
  cameraShake: true,
  keys: { ...DEFAULT_KEYS },
};

const STORAGE_KEY = "souls-navigator-settings";

type Listener = (values: Readonly<SettingsData>) => void;

/** Ajustes del jugador; se guardan en el navegador, aparte de la partida. */
export class Settings {
  private data: SettingsData = read();
  private readonly listeners = new Set<Listener>();

  public get values(): Readonly<SettingsData> {
    return this.data;
  }

  public set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void {
    this.data = { ...this.data, [key]: value };
    this.commit();
  }

  /** Asigna una tecla; si la usaba otra acción, se las intercambian. */
  public bind(action: BindableAction, code: string): void {
    const keys = { ...this.data.keys };
    const other = (Object.keys(keys) as BindableAction[]).find((name) => keys[name] === code);
    if (other) keys[other] = keys[action];
    keys[action] = code;
    this.set("keys", keys);
  }

  public resetKeys(): void {
    this.set("keys", { ...DEFAULT_KEYS });
  }

  /** Llama a `listener` ahora y con cada cambio. */
  public subscribe(listener: Listener): void {
    this.listeners.add(listener);
    listener(this.data);
  }

  private commit(): void {
    for (const listener of this.listeners) listener(this.data);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Sin almacenamiento, los ajustes duran lo que la visita.
    }
  }
}

/** Parte de los valores de serie y toma de lo guardado solo lo que tenga sentido. */
function read(): SettingsData {
  const data: SettingsData = { ...DEFAULTS, keys: { ...DEFAULT_KEYS } };
  let stored: Record<string, unknown>;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, unknown>;
  } catch {
    return data;
  }
  if (typeof stored !== "object" || stored === null) return data;

  if (stored.quality === "low" || stored.quality === "medium" || stored.quality === "high") {
    data.quality = stored.quality;
  }
  for (const key of ["adaptiveResolution", "bloom", "invertY", "cameraShake"] as const) {
    const value = stored[key];
    if (typeof value === "boolean") data[key] = value;
  }
  for (const key of ["masterVolume", "musicVolume", "effectsVolume", "ambienceVolume"] as const) {
    data[key] = toRange(stored[key], 0, 1, data[key]);
  }
  for (const key of ["mouseSensitivity", "gamepadSensitivity"] as const) {
    data[key] = toRange(stored[key], 0.2, 3, data[key]);
  }
  const keys = stored.keys as Record<string, unknown> | undefined;
  for (const action of Object.keys(DEFAULT_KEYS) as BindableAction[]) {
    const code = keys?.[action];
    if (typeof code === "string" && code !== "") data.keys[action] = code;
  }
  return data;
}

function toRange(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
