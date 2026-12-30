import type { Weapon } from "./Weapon";

export class Rapier implements Weapon {
  public readonly type = "rapier" as const;
  public readonly name = "Florete";
  public readonly parryDamageLeakRatio = 0;
  // Etapa 6: estocadas rápidas, combos y menor consumo de stamina.
  public readonly attacks = null;
}
