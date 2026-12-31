import type { AttackDefinition } from "@/combat/AttackTypes";
import type { WeaponType } from "@/types";

export interface WeaponAttacks {
  /** Combo de ataques normales: cada uno sigue al anterior si se encadenan. */
  light: readonly AttackDefinition[];
  /** Ataque normal a la carrera o al salir de rodar; el primero del combo si se omite. */
  dash?: AttackDefinition;
  heavy: AttackDefinition;
  ultimate: AttackDefinition;
  /** Hechizos con tecla propia; solo los tiene el bastón. */
  electricity?: AttackDefinition;
  heal?: AttackDefinition;
}

export interface WeaponStats {
  /** Factor sobre la velocidad de movimiento. */
  moveSpeedMultiplier: number;
  /** Factor adicional mientras se ataca. */
  attackMoveMultiplier: number;
  /** Metros que alarga el paso de un golpe, como mucho, si al rival le faltaba poco para estar a tiro. */
  reachAssist: number;
  /** Fracción del daño que atraviesa un parry exitoso. */
  parryDamageLeakRatio: number;
}

export interface Weapon {
  readonly type: WeaponType;
  readonly name: string;
  /** Tipo de arma y atributo que la mejora. */
  readonly category: string;
  readonly ultimateName: string;
  readonly ultimateDescription: string;
  readonly stats: WeaponStats;
  readonly attacks: WeaponAttacks;
}
