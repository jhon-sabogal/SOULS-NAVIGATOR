import type { WeaponType } from "@/types";
import { Greatsword } from "@/weapons/Greatsword";
import { Rapier } from "@/weapons/Rapier";
import { Wand } from "@/weapons/Wand";
import type { Weapon } from "@/weapons/Weapon";

export class PlayerWeapons {
  private readonly weapons: Record<WeaponType, Weapon> = {
    greatsword: new Greatsword(),
    rapier: new Rapier(),
    wand: new Wand(),
  };
  private activeType: WeaponType = "greatsword";

  public get active(): Weapon {
    return this.weapons[this.activeType];
  }

  // Etapa 6: conectar a las teclas 1/2/3 cuando las tres armas tengan ataques.
  public switchWeapon(weapon: WeaponType): void {
    this.activeType = weapon;
  }
}
