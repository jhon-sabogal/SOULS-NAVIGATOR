import { GameConfig } from "@/core/GameConfig";
import type { Weapon } from "./Weapon";

export class Wand implements Weapon {
  public readonly type = "wand" as const;
  public readonly name = "Varita mágica";
  public readonly parryDamageLeakRatio = GameConfig.combat.wandParryDamageLeakRatio;
  // Etapa 6: hechizos a distancia y curación (ver SpellSystem).
  public readonly attacks = null;
}
