import type { Weapon, WeaponAttacks, WeaponStats } from "./Weapon";

/** Una plancha de dos metros: ataques lentos, daño enorme y alto consumo de stamina. */
export class Greatsword implements Weapon {
  public readonly type = "greatsword" as const;
  public readonly name = "Espada pesada";
  public readonly category = "Arma pesada · Fuerza";
  public readonly ultimateName = "Juicio de piedra";
  public readonly ultimateDescription = "Un salto y un golpe que parte el suelo: daña y aturde a todos los que estén cerca";

  public readonly stats: WeaponStats = {
    moveSpeedMultiplier: 1,
    attackMoveMultiplier: 0.15,
    parryDamageLeakRatio: 0,
  };

  public readonly attacks: WeaponAttacks = {
    light: [
      {
        id: "greatsword_light",
        kind: "light",
        damage: 26,
        staminaCost: 26,
        windupSeconds: 0.36,
        activeSeconds: 0.14,
        recoverySeconds: 0.48,
        range: 2.4,
        arcDegrees: 120,
        lungeDistance: 0.4,
        isParryable: true,
      },
    ],
    heavy: {
      id: "greatsword_heavy",
      kind: "heavy",
      damage: 54,
      staminaCost: 44,
      windupSeconds: 0.7,
      activeSeconds: 0.14,
      recoverySeconds: 0.75,
      range: 2.6,
      arcDegrees: 70,
      lungeDistance: 0.7,
      isParryable: true,
    },
    /** Golpe al suelo que alcanza y aturde a todo lo que haya alrededor. */
    ultimate: {
      id: "greatsword_ultimate",
      kind: "ultimate",
      damage: 110,
      staminaCost: 0,
      windupSeconds: 0.95,
      activeSeconds: 0.16,
      recoverySeconds: 0.7,
      range: 5,
      arcDegrees: 360,
      stunSeconds: 1.2,
      isParryable: true,
    },
  };
}
