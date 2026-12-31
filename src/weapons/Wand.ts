import { GameConfig } from "@/core/GameConfig";
import { SPELLS } from "@/magic/Spells";
import type { Weapon, WeaponAttacks, WeaponStats } from "./Weapon";

/** Hechizos a distancia y curación. Su parry deja pasar parte del daño. */
export class Wand implements Weapon {
  public readonly type = "wand" as const;
  public readonly name = "Bastón mágico";
  public readonly category = "Raíz antigua y piedra azul · Magia";
  public readonly ultimateName = "Tormenta arcana";
  public readonly ultimateDescription = "Una ráfaga de proyectiles que persiguen al enemigo";

  public readonly stats: WeaponStats = {
    moveSpeedMultiplier: 1,
    attackMoveMultiplier: 0.6,
    reachAssist: 0,
    parryDamageLeakRatio: GameConfig.combat.wandParryDamageLeakRatio,
  };

  public readonly attacks: WeaponAttacks = {
    light: [SPELLS.projectile.cast],
    heavy: SPELLS.fire.cast,
    electricity: SPELLS.electricity.cast,
    heal: SPELLS.heal.cast,
    /** Ráfaga de proyectiles que persiguen al enemigo. */
    ultimate: {
      ...SPELLS.projectile.cast,
      id: "wand_ultimate",
      kind: "ultimate",
      damage: 10,
      staminaCost: 0,
      windupSeconds: 0.5,
      activeSeconds: 1,
      recoverySeconds: 0.5,
      hitCount: 8,
    },
  };
}
