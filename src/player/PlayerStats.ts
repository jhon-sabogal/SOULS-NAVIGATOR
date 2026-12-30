import { HealthSystem } from "@/combat/HealthSystem";
import { StaminaSystem } from "@/combat/StaminaSystem";
import { GameConfig } from "@/core/GameConfig";

export class PlayerStats {
  public readonly health = new HealthSystem(GameConfig.player.maxHealth);
  public readonly stamina = new StaminaSystem(GameConfig.player.maxStamina);

  public reset(): void {
    this.health.reset();
    this.stamina.reset();
  }
}
