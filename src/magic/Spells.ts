import { Color3 } from "@babylonjs/core";
import type { AttackDefinition } from "@/combat/AttackTypes";
import type { SpellType } from "@/types";

export interface SpellDefinition {
  name: string;
  /** Empieza a contar al salir el hechizo: si interrumpen el lanzamiento, no se gasta. */
  cooldownSeconds: number;
  /** Color de su luz. */
  light: Color3;
  /** El lanzamiento, que se ejecuta como cualquier otro ataque. */
  cast: AttackDefinition;
}

const CAST = {
  activeSeconds: 0.08,
  arcDegrees: 50,
  isParryable: true,
} as const;

/** El alcance es menor que la distancia a la que un enemigo abandona el combate. */
export const SPELLS: Record<SpellType, SpellDefinition> = {
  projectile: {
    name: "Proyectil",
    cooldownSeconds: 0.8,
    light: new Color3(0.14, 0.4, 1),
    cast: {
      ...CAST,
      id: "spell_projectile",
      spell: "projectile",
      kind: "light",
      damage: 8,
      staminaCost: 15,
      windupSeconds: 0.28,
      recoverySeconds: 0.4,
      range: 14,
      force: 10,
    },
  },
  fire: {
    name: "Fuego",
    cooldownSeconds: 9,
    light: new Color3(1, 0.45, 0.1),
    cast: {
      ...CAST,
      id: "spell_fire",
      spell: "fire",
      kind: "heavy",
      damage: 25,
      staminaCost: 34,
      windupSeconds: 0.55,
      recoverySeconds: 0.5,
      range: 12,
      force: 45,
    },
  },
  electricity: {
    name: "Electricidad",
    cooldownSeconds: 12,
    light: new Color3(0.88, 0.94, 1),
    cast: {
      ...CAST,
      id: "spell_electricity",
      spell: "electricity",
      kind: "heavy",
      damage: 16,
      staminaCost: 28,
      windupSeconds: 0.38,
      recoverySeconds: 0.45,
      range: 9,
      force: 30,
      stunSeconds: 0.8,
    },
  },
  heal: {
    name: "Curación",
    cooldownSeconds: 20,
    light: new Color3(0.3, 0.66, 1),
    cast: {
      ...CAST,
      id: "spell_heal",
      spell: "heal",
      kind: "light",
      damage: 0,
      staminaCost: 30,
      windupSeconds: 0.9,
      recoverySeconds: 0.4,
      range: 0,
    },
  },
};
