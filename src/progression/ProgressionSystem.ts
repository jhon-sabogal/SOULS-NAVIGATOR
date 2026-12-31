import type { PlayerStats } from "@/player/PlayerStats";
import type { SaveManager } from "@/systems/SaveManager";
import type { AttributeType, Position, SaveData } from "@/types";
import { computeStats, createEmptyPoints } from "./Attributes";
import { DeathSystem } from "./DeathSystem";
import { ExperienceSystem } from "./ExperienceSystem";
import { LevelSystem } from "./LevelSystem";

/** Une experiencia, niveles y muerte, aplica las mejoras al jugador y guarda cada cambio. */
export class ProgressionSystem {
  public readonly experience = new ExperienceSystem();
  public readonly levels = new LevelSystem();
  public readonly death = new DeathSystem();
  /** Último punto de descanso usado. */
  public checkpointId: string | null = null;
  private readonly conquered = new Set<string>();

  constructor(
    private readonly stats: PlayerStats,
    private readonly saves: SaveManager,
    private readonly onSaveError: (error: unknown) => void,
  ) {}

  public get defeatedBosses(): ReadonlySet<string> {
    return this.conquered;
  }

  /** Recupera la partida guardada; devuelve false si no había ninguna. */
  public async load(): Promise<boolean> {
    const data = await this.saves.load();
    if (data) this.restore(data);
    return data !== null;
  }

  /** Empieza desde cero y sustituye a la partida guardada. */
  public startOver(): void {
    this.restore({
      experience: 0,
      attributes: createEmptyPoints(),
      droppedExperience: null,
      checkpointId: null,
      defeatedBosses: [],
    });
    this.save();
  }

  private restore(data: Omit<SaveData, "version" | "updatedAt">): void {
    this.experience.set(data.experience);
    this.levels.set(data.attributes);
    this.death.set(data.droppedExperience);
    this.checkpointId = data.checkpointId;
    this.conquered.clear();
    for (const id of data.defeatedBosses) this.conquered.add(id);
    this.applyStats();
    this.stats.reset();
  }

  public gain(amount: number): void {
    this.experience.add(amount);
    this.save();
  }

  /** Anota la victoria sobre un jefe; devuelve false si ya se le había vencido. */
  public recordVictory(bossId: string): boolean {
    if (this.conquered.has(bossId)) return false;
    this.conquered.add(bossId);
    this.save();
    return true;
  }

  public canUpgrade(attribute: AttributeType): boolean {
    return (
      !this.levels.isMaxed(attribute) && this.experience.current >= this.levels.nextLevelCost
    );
  }

  /** Sube un nivel mejorando el atributo elegido; devuelve false si no se puede. */
  public upgrade(attribute: AttributeType): boolean {
    if (!this.canUpgrade(attribute) || !this.experience.trySpend(this.levels.nextLevelCost)) {
      return false;
    }
    this.levels.set(this.levels.getRaised(attribute));
    this.applyStats();
    this.save();
    return true;
  }

  /** Deja en el suelo toda la experiencia sin gastar y devuelve cuánta era. */
  public loseExperience(position: Position): number {
    const amount = this.experience.current;
    this.death.drop(amount, position);
    this.experience.set(0);
    this.save();
    return amount;
  }

  /** Recoge la experiencia perdida si está al alcance y devuelve cuánta era; 0 si no la hay. */
  public tryRecover(position: Position): number {
    const amount = this.death.tryRecover(position);
    if (amount > 0) this.gain(amount);
    return amount;
  }

  public save(): void {
    this.saves
      .save({
        version: 4,
        experience: this.experience.current,
        attributes: { ...this.levels.attributes },
        droppedExperience: this.death.dropped,
        checkpointId: this.checkpointId,
        defeatedBosses: [...this.conquered],
        updatedAt: Date.now(),
      })
      .catch(this.onSaveError);
  }

  private applyStats(): void {
    this.stats.apply(computeStats(this.levels.attributes));
  }
}
