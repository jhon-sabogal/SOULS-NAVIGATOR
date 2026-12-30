import { GameConfig } from "@/core/GameConfig";
import type { Weapon } from "./Weapon";

export class Wand implements Weapon {
  public readonly type = "wand" as const;
  public readonly name = "Varita mágica";
  public readonly parryDamageLeakRatio = GameConfig.combat.wandParryDamageLeakRatio;

  public lightAttack(): void {
    // Etapa 6: lanzar hechizo equipado (ver SpellSystem).
  }

  public heavyAttack(): void {
    // Etapa 6: hechizo potenciado o curación mágica.
  }
}
