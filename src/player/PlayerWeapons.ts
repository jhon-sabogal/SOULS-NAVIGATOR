import type { WeaponType } from "@/types";
import { Greatsword } from "@/weapons/Greatsword";
import { Rapier } from "@/weapons/Rapier";
import { Wand } from "@/weapons/Wand";
import type { Weapon } from "@/weapons/Weapon";

export const WEAPON_ORDER: readonly WeaponType[] = ["greatsword", "rapier", "wand"];

export class PlayerWeapons {
  private readonly weapons: Record<WeaponType, Weapon> = {
    greatsword: new Greatsword(),
    rapier: new Rapier(),
    wand: new Wand(),
  };
  private activeType: WeaponType = "greatsword";
  private pendingType: WeaponType | null = null;
  private switched = false;

  public get active(): Weapon {
    return this.weapons[this.activeType];
  }

  /** La que se llevará en cuanto se aplique el cambio pendiente. */
  public get requested(): WeaponType {
    return this.pendingType ?? this.activeType;
  }

  public get(type: WeaponType): Weapon {
    return this.weapons[type];
  }

  /** True solo en el fotograma en que cambia el arma. */
  public get justSwitched(): boolean {
    return this.switched;
  }

  /** Pide un cambio, que se aplica en cuanto termine la acción en curso. */
  public request(weapon: WeaponType): void {
    this.pendingType = weapon;
  }

  /** Pide la siguiente arma (1) o la anterior (-1). */
  public requestNext(step: 1 | -1): void {
    const from = WEAPON_ORDER.indexOf(this.requested);
    this.request(WEAPON_ORDER[(from + step + WEAPON_ORDER.length) % WEAPON_ORDER.length]);
  }

  /** Aplica el cambio pendiente si se puede actuar. */
  public update(canSwitch: boolean): void {
    this.switched = false;
    if (!this.pendingType || !canSwitch) return;
    this.switched = this.pendingType !== this.activeType;
    this.activeType = this.pendingType;
    this.pendingType = null;
  }

  public cancelPending(): void {
    this.pendingType = null;
    this.switched = false;
  }
}
