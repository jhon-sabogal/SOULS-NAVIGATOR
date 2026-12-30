import type { SpellType } from "@/types";

export class SpellSystem {
  private activeSpell: SpellType = "projectile";

  public selectSpell(spell: SpellType): void {
    this.activeSpell = spell;
  }

  public getActiveSpell(): SpellType {
    return this.activeSpell;
  }

  // Etapa 6: proyectil mágico, fuego, electricidad y curación con enfriamientos y consumo de stamina.
}
