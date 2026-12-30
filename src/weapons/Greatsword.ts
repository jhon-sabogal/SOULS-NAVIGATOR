import type { Weapon, WeaponAttacks } from "./Weapon";

/** Ataques lentos, alto daño y alto consumo de stamina. */
export class Greatsword implements Weapon {
  public readonly type = "greatsword" as const;
  public readonly name = "Espada pesada";
  public readonly parryDamageLeakRatio = 0;

  public readonly attacks: WeaponAttacks = {
    light: {
      id: "greatsword_light",
      kind: "light",
      damage: 18,
      staminaCost: 20,
      windupSeconds: 0.24,
      activeSeconds: 0.14,
      recoverySeconds: 0.36,
      range: 2.3,
      arcDegrees: 120,
      lungeDistance: 0.4,
      isParryable: true,
    },
    heavy: {
      id: "greatsword_heavy",
      kind: "heavy",
      damage: 38,
      staminaCost: 36,
      windupSeconds: 0.52,
      activeSeconds: 0.14,
      recoverySeconds: 0.6,
      range: 2.5,
      arcDegrees: 70,
      lungeDistance: 0.7,
      isParryable: true,
    },
  };
}
