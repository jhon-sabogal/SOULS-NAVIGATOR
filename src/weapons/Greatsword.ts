import type { Weapon } from "./Weapon";

export class Greatsword implements Weapon {
  public readonly type = "greatsword" as const;
  public readonly name = "Espada pesada";
  public readonly parryDamageLeakRatio = 0;

  public lightAttack(): void {
    // Etapa 3: ataque lento, alto daño y consumo de stamina.
  }

  public heavyAttack(): void {
    // Etapa 3: golpe fuerte contundente.
  }
}
