import type { AttackDefinition } from "@/combat/AttackTypes";
import type { Weapon, WeaponAttacks, WeaponStats } from "./Weapon";

const THRUST: AttackDefinition = {
  id: "rapier_thrust",
  kind: "light",
  damage: 9,
  staminaCost: 9,
  windupSeconds: 0.13,
  activeSeconds: 0.09,
  recoverySeconds: 0.24,
  range: 2.4,
  arcDegrees: 40,
  lungeDistance: 0.4,
  lungeFrom: 0.2,
  force: 12,
  isThrust: true,
  isParryable: true,
};

/** Katana: golpes rápidos en combo, con poco daño por golpe y poco consumo de stamina. */
export class Rapier implements Weapon {
  public readonly type = "rapier" as const;
  public readonly name = "Katana";
  public readonly category = "Arma ligera · Destreza";
  public readonly ultimateName = "Siete cortes";
  public readonly ultimateDescription = "Siete cortes seguidos mientras se avanza";

  public readonly stats: WeaponStats = {
    moveSpeedMultiplier: 1.08,
    attackMoveMultiplier: 0.55,
    reachAssist: 1.2,
    parryDamageLeakRatio: 0,
  };

  public readonly attacks: WeaponAttacks = {
    light: [
      THRUST,
      { ...THRUST, id: "rapier_cut", arcDegrees: 100, isThrust: false },
      {
        ...THRUST,
        id: "rapier_finisher",
        damage: 15,
        staminaCost: 13,
        windupSeconds: 0.2,
        recoverySeconds: 0.42,
        lungeDistance: 0.9,
        force: 22,
      },
    ],
    /** Entra con todo el impulso de la carrera. */
    dash: {
      ...THRUST,
      id: "rapier_dash",
      damage: 13,
      staminaCost: 12,
      windupSeconds: 0.17,
      activeSeconds: 0.13,
      recoverySeconds: 0.34,
      lungeDistance: 2.8,
      lungeFrom: 0,
      force: 20,
    },
    /** Fondo largo: sirve para entrar desde fuera del alcance enemigo. */
    heavy: {
      ...THRUST,
      id: "rapier_lunge",
      kind: "heavy",
      damage: 24,
      staminaCost: 22,
      windupSeconds: 0.34,
      activeSeconds: 0.16,
      recoverySeconds: 0.46,
      lungeDistance: 2.4,
      lungeFrom: 0.8,
      force: 36,
    },
    ultimate: {
      ...THRUST,
      id: "rapier_ultimate",
      kind: "ultimate",
      damage: 12,
      staminaCost: 0,
      windupSeconds: 0.4,
      activeSeconds: 1.05,
      recoverySeconds: 0.5,
      range: 3,
      arcDegrees: 90,
      lungeDistance: 1.6,
      lungeFrom: 1,
      isThrust: false,
      hitCount: 7,
    },
  };
}
