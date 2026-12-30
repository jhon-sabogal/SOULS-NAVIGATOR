import type { AttackDefinition } from "@/combat/AttackTypes";
import type { WeaponType } from "@/types";

export interface WeaponAttacks {
  light: AttackDefinition;
  heavy: AttackDefinition;
}

export interface Weapon {
  readonly type: WeaponType;
  readonly name: string;
  /** Fracción del daño que atraviesa un parry exitoso. */
  readonly parryDamageLeakRatio: number;
  /** null mientras el arma no esté implementada (etapa 6). */
  readonly attacks: WeaponAttacks | null;
}
