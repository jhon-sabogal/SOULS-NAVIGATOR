import type { WeaponType } from "@/types";

export interface Weapon {
  readonly type: WeaponType;
  readonly name: string;
  readonly parryDamageLeakRatio: number;
  lightAttack(): void;
  heavyAttack(): void;
}
