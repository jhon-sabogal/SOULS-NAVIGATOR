import type { Weapon } from "./Weapon";

export class Rapier implements Weapon {
  public readonly type = "rapier" as const;
  public readonly name = "Florete";
  public readonly parryDamageLeakRatio = 0;

  public lightAttack(): void {
    // Etapa 6: estocada rápida y menor consumo de stamina.
  }

  public heavyAttack(): void {
    // Etapa 6: combo / estocada cargada.
  }
}
