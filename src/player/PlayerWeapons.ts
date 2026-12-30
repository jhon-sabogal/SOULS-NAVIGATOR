import type { WeaponType } from "@/types";

export class PlayerWeapons {
  private activeWeapon: WeaponType = "greatsword";

  public switchWeapon(weapon: WeaponType): void {
    this.activeWeapon = weapon;
  }

  public getActiveWeapon(): WeaponType {
    return this.activeWeapon;
  }
}
