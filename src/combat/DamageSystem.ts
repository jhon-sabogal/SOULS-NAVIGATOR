import type { DamageInfo } from "@/types";

export class DamageSystem {
  public computeDamage(info: DamageInfo): number {
    return Math.max(0, info.amount);
  }
}
